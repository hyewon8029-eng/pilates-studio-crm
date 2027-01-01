// SNOW DRIFT 3D — V4.19 · 0원 오프라인 한국 도로 주행·상황 AI (traffic brain, no server / no API).
//
//  ① 차선 변경 · 끼어들기 · 양보 · 비상등
//     · 깜빡이(방향지시등) 점등 1.15 s → 옆 차선 간격 재확인 → 부드러운 차선 변경 (실패 시 취소)
//     · 느린 앞차 → 옆 차선 추월 신호 / 플레이어 옆에서 간격 확인 후 끼어들기
//     · 플레이어가 뒤에서 빠르게 접근하거나 경적(KeyI)을 울리면 우측 깜빡이 → 우측 차선 양보
//     · 하드 브레이킹(감속 > 4.2 m/s²) → 브레이크등 + 비상등 2.6 s, 뒤차가 앞차의 제동등을 보고
//       연쇄 제동(차간거리 유지) → 후방 차량까지 브레이크등·비상등이 차례로 켜진다 (IDM car-following)
//  ② 차량등은 InstancedMesh 1개(드로우콜 +1): 후면 좌/우 브레이크등(적) · 후면 좌/우 방향지시등/비상등(황)
//  ③ 모든 이벤트는 시각·s·차량 인덱스와 함께 링 버퍼 로그에 남는다 (실측 검증용).
import * as THREE from 'three';
import { makeGlowTexture } from './textures.js';

export const ROAD_AI = {
  LANES: [-3.6, 0, 3.6],
  LOOK_AHEAD: 72,
  SAME_LANE: 1.78,
  LANE_W: 3.6,
  A_MAX: 2.1, B_COMF: 2.6, T_GAP: 1.15, S0: 5.5,
  V_CAP_MUL: 1.18,
  SIGNAL_SEC: 1.15,         // 깜빡이 점등 후 실제 차선 이동까지
  SIGNAL_YIELD_SEC: 0.85,
  LANE_RATE: 1.55,          // m/s lateral lane-change speed
  CUTIN_RATE: 1.25,
  YIELD_CLOSE: 7.0,         // m/s closing speed from behind
  YIELD_MIN_V: 7.0,         // m/s — stopped / crawling cars cannot yield
  YIELD_RANGE: 44,
  HORN_MEMORY: 1.8,
  HARD_BRAKE: 4.2,          // m/s² → hazard
  CHAIN_GAP: 26,
  CHAIN_MIN_DECEL: 3.4,
  HAZARD_SEC: 2.6,
  COOLDOWN_SEC: 7,
  LOG_MAX: 400,
  LAMPS_PER_CAR: 4,
};

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const r2 = (v) => Math.round(v * 100) / 100;

function nearestLane(lat, lanes) {
  let bi = 1, bd = 1e9;
  for (let i = 0; i < lanes.length; i++) { const d = Math.abs(lanes[i] - lat); if (d < bd) { bd = d; bi = i; } }
  return bi;
}

export function createRoadAI(cfg) {
  const { trafficPool, state, track, worldContent } = cfg;
  const lanes = cfg.lanes || ROAD_AI.LANES;
  const getL = cfg.getL;
  const wrapDelta = cfg.wrapDelta || ((a, b) => { const L = getL(); let d = (a - b) % L; if (d > L / 2) d -= L; if (d < -L / 2) d += L; return d; });

  // ---- lamp FX: one InstancedMesh (4 instances per pool car: brakeL, brakeR, blinkerL, blinkerR)
  const maxCars = Math.max(1, trafficPool.length);
  const count = maxCars * ROAD_AI.LAMPS_PER_CAR;
  const lampGeo = new THREE.PlaneGeometry(0.62, 0.62);
  const lampGlow = makeGlowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0.22)');
  const lampMat = new THREE.MeshBasicMaterial({ map: lampGlow, color: 0xffffff, toneMapped: false, transparent: true, opacity: 0.96, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const lamps = new THREE.InstancedMesh(lampGeo, lampMat, count);
  lamps.name = 'v419TrafficLamps'; lamps.frustumCulled = false; lamps.renderOrder = 4;
  lamps.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const zeroM = new THREE.Matrix4().makeScale(0, 0, 0);
  const initCol = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) lamps.setMatrixAt(i, zeroM);
  lamps.instanceColor = new THREE.InstancedBufferAttribute(initCol, 3);
  lamps.instanceColor.setUsage(THREE.DynamicDrawUsage);
  for (let i = 0; i < count; i++) lamps.setColorAt(i, new THREE.Color(0, 0, 0));
  lamps.instanceMatrix.needsUpdate = true; lamps.instanceColor.needsUpdate = true;
  worldContent.add(lamps);
  const dummy = new THREE.Object3D();

  const log = [];
  const stats = { laneChanges: 0, signals: 0, cancels: 0, cutIns: 0, yields: 0, hardBrakes: 0, chainBrakes: 0, hazards: 0, hornYields: 0 };
  const counts = {};
  function record(kind, data = {}) {
    const e = { t: r2(state.time), kind, ...data };
    log.push(e); if (log.length > ROAD_AI.LOG_MAX) log.shift();
    counts[kind] = (counts[kind] || 0) + 1;
    if (cfg.onEvent) { try { cfg.onEvent(e); } catch (err) { /* */ } }
  }

  function initBrain(car) {
    const v0 = clamp(Math.max(0.4, car.v != null ? car.v : 25), 0.4, 40);
    car.ai = {
      v0, targetLat: car.lat, mode: 'cruise', blinker: 0, blinkerT: 0, reason: '', cooldown: 0.9 + Math.random() * 2.2,
      hazardT: 0, brakeLight: false, decelGuage: 0, hazard: false, gap: null, leaderV: null, leaderBrake: false, leaderKind: null,
      prevV: car.v, lane: nearestLane(car.lat, lanes), changes: 0, cuts: 0, yields: 0, hardBrakes: 0, chainBrakes: 0, braking: false, cutIn: 0,
    };
    car.halfLen = car.halfLen || 2.4;
    return car.ai;
  }
  function onSpawn(car) { car.ai = null; return initBrain(car); }
  function reset() {
    for (const t of trafficPool) t.ai = null;
    log.length = 0;
    for (const k in stats) stats[k] = 0;
    for (const k in counts) delete counts[k];
  }

  // deterministic-ish lane decision: seeded hash from car index & time so captures are reproducible enough
  function laneSafety(t, targetLat, cars, player) {
    // is the target lane free around us? check both traffic and the player
    const v = t.v;
    const check = (o, oLat, oV, oHalf) => {
      const ds = wrapDelta(o.s, t.s);                  // + = o ahead of t
      const gap = ds - (t.halfLen + oHalf);
      if (Math.abs(oLat - targetLat) > ROAD_AI.SAME_LANE) return null;
      if (gap >= 0 && gap < 6 + v * 0.45) return { ok: false, who: 'ahead', gap };          // too close in front
      if (gap < 0 && gap > -(6 + oV * 0.55)) return { ok: false, who: 'behind', gap };       // blind spot just behind
      return null;
    };
    for (const o of cars) {
      if (o === t) continue;
      const oLat = (o.ai && (o.ai.mode === 'change' || o.ai.mode === 'signal')) ? o.ai.targetLat : o.lat;
      const r = check(o, oLat, o.v, o.halfLen || 2.4);
      if (r) return r;
    }
    const rp = check(player, player.lat, player.v, player.halfLen);
    if (rp) return rp;
    return { ok: true, gap: null };
  }

  let prevHornT = -99;
  function update(dt, opts = {}) {
    if (!(dt > 0)) return;
    const L = getL();
    const cars = [];
    for (const t of trafficPool) if (t.active) cars.push(t);
    const player = {
      isPlayer: true, s: state.s, lat: state.lat, v: Math.max(0, Math.abs(state.speed)), halfLen: (cfg.getPlayerHalfLen ? cfg.getPlayerHalfLen() : 2.35),
      braking: !!state.braking, decel: state.braking ? 5 : 0, hazard: !!state.hazard,
    };
    const hornT = state.hornT != null ? state.hornT : -99;
    const hornFresh = state.time - hornT < ROAD_AI.HORN_MEMORY && hornT !== prevHornT;
    if (hornFresh) prevHornT = hornT;
    const hornRecent = state.time - hornT < ROAD_AI.HORN_MEMORY;

    for (let ci = 0; ci < cars.length; ci++) {
      const t = cars[ci];
      const ai = t.ai && t.ai.v0 ? t.ai : initBrain(t);
      const vOld = t.v;

      // ---------------- 1) leader search (same lane · adjacent car moving into our lane · the player)
      let leader = null, gap = Infinity, leaderV = null, leaderBrake = false, leaderDecel = 0;
      const consider = (o, oLat, oV, oHalf, oBrake, oDecel, kind) => {
        const ds = wrapDelta(o.s, t.s);
        if (ds <= 0.5 || ds > ROAD_AI.LOOK_AHEAD) return;
        if (Math.abs(oLat - t.lat) > ROAD_AI.SAME_LANE) return;
        const g = ds - (t.halfLen + oHalf);
        if (g < gap) { gap = g; leader = o; leaderV = oV; leaderBrake = !!oBrake; leaderDecel = oDecel || 0; ai.leaderKind = kind; }
      };
      for (const o of cars) {
        if (o === t) continue;
        const oAi = o.ai;
        const oV = o.v, oHalf = o.halfLen || 2.4, oBrk = oAi && oAi.brakeLight, oDec = oAi ? oAi.decel : 0;
        consider(o, o.lat, oV, oHalf, oBrk, oDec, 'car');                       // where the car is now
        if (oAi && oAi.targetLat != null && Math.abs(oAi.targetLat - o.lat) > 0.3) consider(o, oAi.targetLat, oV, oHalf, oBrk, oDec, 'car');   // and where it is heading (signal/change)
      }
      consider(player, player.lat, player.v, player.halfLen, player.braking, player.decel, 'player');

      // ---------------- 2) IDM car-following (+ chain reaction on a hard-braking leader)
      const v = Math.max(0, t.v);
      const v0 = Math.max(0.4, ai.v0);
      let acc = ROAD_AI.A_MAX * (1 - Math.pow(clamp(v / v0, 0, 1.4), 4));
      let chain = false;
      if (leader) {
        const g = Math.max(0.4, gap);
        const dv = v - (leaderV != null ? leaderV : v);
        const sStar = ROAD_AI.S0 + Math.max(0, v * ROAD_AI.T_GAP + (v * dv) / (2 * Math.sqrt(ROAD_AI.A_MAX * ROAD_AI.B_COMF)));
        const free = ROAD_AI.A_MAX * (1 - Math.pow(clamp(v / v0, 0, 1.4), 4));
        acc = Math.min(acc, free - ROAD_AI.A_MAX * Math.pow(sStar / g, 2));
        if (leaderBrake && gap < ROAD_AI.CHAIN_GAP) {
          // the leader's brake lights are on → brake harder than the plain IDM gap term (chain reaction)
          const hard = -(ROAD_AI.CHAIN_MIN_DECEL + (1 - clamp(gap / ROAD_AI.CHAIN_GAP, 0, 1)) * 5.2 + Math.min(2.5, leaderDecel * 0.35));
          if (hard < acc) { acc = hard; chain = true; }
        }
      }
      acc = clamp(acc, -10.5, ROAD_AI.A_MAX);

      // ---------------- 3) decision layer: yield right / overtake signal / cut-in
      const behindGap = wrapDelta(t.s, state.s);       // + = this car ahead of the player
      const closing = player.v - v;
      const laneIdx = nearestLane(t.lat, lanes);
      const playerLaneIdx = nearestLane(state.lat, lanes);
      const nearPlayerLane = Math.abs(state.lat - t.lat) < 2.6;
      ai.cooldown = Math.max(0, ai.cooldown - dt);

      if (ai.mode === 'cruise') {
        // (a) yield to the right: fast player behind in our lane, or a horn nearby (always immediate — not gated by cooldown)
        const fastBehind = v > ROAD_AI.YIELD_MIN_V && behindGap > 6 && behindGap < ROAD_AI.YIELD_RANGE && closing > ROAD_AI.YIELD_CLOSE && nearPlayerLane;
        const horned = hornRecent && behindGap > -6 && behindGap < 48 && Math.abs(state.lat - t.lat) < 5.2;
        if ((fastBehind || horned) && laneIdx < lanes.length - 1) {
          const tgt = lanes[Math.min(lanes.length - 1, laneIdx + 1)];
          ai.mode = 'signal'; ai.blinker = 1; ai.targetLat = tgt; ai.blinkerT = ROAD_AI.SIGNAL_YIELD_SEC; ai.reason = horned && !fastBehind ? 'horn' : 'yield';
          ai.laneFrom = t.lat; stats.signals += 1; stats.yields += 1; if (horned && !fastBehind) stats.hornYields += 1; ai.yields += 1;
          record('signal', { idx: ci, car: t.kind, why: ai.reason, side: 'R', lane: laneIdx, targetLat: r2(tgt), s: Math.round(t.s), gapBehind: Math.round(behindGap), closing: r2(closing), horn: horned });
        } else if ((fastBehind || horned) && laneIdx === lanes.length - 1) {
          // already in the right lane → ease off to let the player pass
          ai.yields += 1; stats.yields += 1; ai.cooldown = 2.5;
          record('yieldHold', { idx: ci, car: t.kind, why: horned ? 'horn' : 'yield', s: Math.round(t.s), gapBehind: Math.round(behindGap), closing: r2(closing) });
        } else if (ai.cooldown <= 0) {
          // (b) cut-in: adjacent lane, the player is right behind/alongside and there is room in front of them
          const sideToPlayer = Math.abs(state.lat - t.lat) > 2.2 && Math.abs(state.lat - t.lat) < 5.4;
          const roomAhead = behindGap > 9 && behindGap < 34;
          const cutChance = sideToPlayer && roomAhead && nearPlayerLane === false;
          if (cutChance && Math.random() < 0.45 * dt) {
            const tgt = lanes[playerLaneIdx];
            const safe = laneSafety(t, tgt, cars, player);
            if (safe.ok) {
              ai.mode = 'signal'; ai.blinker = (tgt > t.lat ? 1 : -1); ai.targetLat = tgt; ai.blinkerT = ROAD_AI.SIGNAL_SEC; ai.reason = 'cutin';
              ai.laneFrom = t.lat; stats.signals += 1;
              record('signal', { idx: ci, car: t.kind, why: 'cutin', side: ai.blinker > 0 ? 'R' : 'L', targetLat: r2(tgt), s: Math.round(t.s), gapAhead: Math.round(behindGap) });
            }
          } else if (leader && leaderV != null && leaderV < v0 - 2.5 && gap < 34) {
            // (c) overtake: slow leader ahead → signal into the freer adjacent lane
            const dirs = laneIdx <= 0 ? [1] : (laneIdx >= lanes.length - 1 ? [-1] : (Math.random() < 0.5 ? [-1, 1] : [1, -1]));
            for (const d of dirs) {
              const li = laneIdx + d; if (li < 0 || li >= lanes.length) continue;
              const tgt = lanes[li];
              const safe = laneSafety(t, tgt, cars, player);
              if (!safe.ok) continue;
              ai.mode = 'signal'; ai.blinker = d; ai.targetLat = tgt; ai.blinkerT = ROAD_AI.SIGNAL_SEC; ai.reason = 'overtake';
              ai.laneFrom = t.lat; stats.signals += 1;
              record('signal', { idx: ci, car: t.kind, why: 'overtake', side: d > 0 ? 'R' : 'L', targetLat: r2(tgt), s: Math.round(t.s), gapLead: Math.round(gap) });
              break;
            }
          }
        }
      } else if (ai.mode === 'signal') {
        ai.blinkerT -= dt;
        if (ai.blinkerT <= 0) {
          const safe = laneSafety(t, ai.targetLat, cars, player);
          if (safe.ok) {
            ai.mode = 'change';
            ai.changes += 1; stats.laneChanges += 1;
            if (ai.reason === 'cutin') { ai.cuts += 1; stats.cutIns += 1; }
            record('laneChange', { idx: ci, car: t.kind, why: ai.reason, side: ai.blinker > 0 ? 'R' : 'L', fromLat: r2(t.lat), targetLat: r2(ai.targetLat), s: Math.round(t.s), v: r2(t.v) });
          } else {
            ai.mode = 'cruise'; ai.blinker = 0; ai.cooldown = 3.0; stats.cancels += 1;
            record('signalCancel', { idx: ci, car: t.kind, why: ai.reason, who: safe.who || null });
          }
        }
      } else if (ai.mode === 'change') {
        const diff = ai.targetLat - t.lat;
        const rate = (ai.reason === 'cutin' ? ROAD_AI.CUTIN_RATE : ROAD_AI.LANE_RATE) * dt;
        t.lat += clamp(diff, -rate, rate);
        if (Math.abs(ai.targetLat - t.lat) < 0.1) {
          t.lat = ai.targetLat; ai.mode = 'cruise'; ai.blinker = 0; ai.cooldown = ROAD_AI.COOLDOWN_SEC;
          record('laneDone', { idx: ci, car: t.kind, why: ai.reason, lat: r2(t.lat), s: Math.round(t.s) });
        }
      }

      // ---------------- 4) integrate speed, brake/hazard lights
      const vNew = clamp(v + acc * dt, 0, v0 * ROAD_AI.V_CAP_MUL);
      const decel = (vOld - vNew) / dt;                  // + = decelerating
      t.v = vNew;
      ai.decel = decel;
      ai.prevV = vNew;
      ai.gap = leader ? gap : null; ai.leaderV = leaderV; ai.leaderBrake = leaderBrake;

      const wantsBrake = decel > 0.45 || (leader && gap < 12 && vNew < v) || (vNew < 0.4 && v > 0.4);
      ai.brakeLight = !!wantsBrake;
      ai.braking = decel > 1.0;
      if (decel > ROAD_AI.HARD_BRAKE) {
        if (ai.hazardT < 0.4) {
          ai.hardBrakes += 1; stats.hardBrakes += 1;
          record('hardBrake', { idx: ci, car: t.kind, decel: r2(decel), gap: leader ? r2(gap) : null, leader: ai.leaderKind, s: Math.round(t.s), v: r2(vNew) });
        }
        ai.hazardT = Math.max(ai.hazardT, ROAD_AI.HAZARD_SEC);
      }
      if (chain && decel > 1.6) {
        if (!ai._chainT || state.time - ai._chainT > 1.2) {
          ai._chainT = state.time; ai.chainBrakes += 1; stats.chainBrakes += 1;
          record('chainBrake', { idx: ci, car: t.kind, decel: r2(decel), gap: leader ? r2(gap) : null, leader: ai.leaderKind, s: Math.round(t.s), v: r2(vNew) });
        }
        if (decel > ROAD_AI.CHAIN_MIN_DECEL) ai.hazardT = Math.max(ai.hazardT, 1.6);
      }
      if (ai.hazardT > 0) { ai.hazardT = Math.max(0, ai.hazardT - dt); }
      ai.hazard = ai.hazardT > 0;
      if (ai.hazard && !ai._hazLogged) { ai._hazLogged = true; stats.hazards += 1; record('hazard', { idx: ci, car: t.kind, s: Math.round(t.s), v: r2(vNew) }); }
      if (!ai.hazard) ai._hazLogged = false;

      // safety: keep the car within the carriageway
      const lim = cfg.latLimits || 5.2;
      t.lat = clamp(t.lat, -lim, lim);
    }
  }

  // place the 4 lamp sprites of every active car (brake red · blinker/hazard amber) — 1 draw call
  const col = new THREE.Color();
  function renderLamps() {
    const t = state.time;
    const blinkOn = (t * 2.6) % 1 < 0.5;
    for (let ci = 0; ci < trafficPool.length; ci++) {
      const car = trafficPool[ci];
      const base = ci * ROAD_AI.LAMPS_PER_CAR;
      if (!car || !car.active || !car.ai) { for (let k = 0; k < ROAD_AI.LAMPS_PER_CAR; k++) { lamps.setMatrixAt(base + k, zeroM); } continue; }
      const ai = car.ai;
      const m = car.mesh;
      const yaw = m.rotation.y;
      const fx = Math.sin(yaw), fz = Math.cos(yaw);      // local +z (rear) in world space
      const rx = Math.cos(yaw), rz = -Math.sin(yaw);     // local +x (right) in world space
      const zR = (car.halfLen || 2.4) + 0.03;
      const place = (k, lx, ly, lz, on, r, g, b, size) => {
        const wx = m.position.x + fx * lz + rx * lx;
        const wy = ly;
        const wz = m.position.z + fz * lz + rz * lx;
        dummy.position.set(wx, wy, wz); dummy.rotation.set(0, yaw, 0); dummy.scale.set(on ? size : 0.0001, on ? size : 0.0001, 1);
        dummy.updateMatrix(); lamps.setMatrixAt(base + k, dummy.matrix);
        col.setRGB(on ? r : 0, on ? g : 0, on ? b : 0); lamps.setColorAt(base + k, col);
      };
      const brake = ai.brakeLight || ai.hazard;
      const bLvl = brake ? (ai.decel > 4 ? 3.2 : 2.3) : 0.0;      // HDR → night bloom glow
      place(0, -0.60, 0.80, zR, brake, 1.0 * bLvl, 0.16 * bLvl, 0.08 * bLvl, 0.9);
      place(1, 0.60, 0.80, zR, brake, 1.0 * bLvl, 0.16 * bLvl, 0.08 * bLvl, 0.9);
      const blinkL = (ai.blinker < 0) || ai.hazard;
      const blinkR = (ai.blinker > 0) || ai.hazard;
      const aOn = blinkOn;
      const aLvl = aOn ? 1.0 : 0.045;
      place(2, -0.84, 0.84, zR - 0.02, blinkL, 2.9 * aLvl, 1.45 * aLvl, 0.16 * aLvl, 0.72);
      place(3, 0.84, 0.84, zR - 0.02, blinkR, 2.9 * aLvl, 1.45 * aLvl, 0.16 * aLvl, 0.72);
      // when blinking and "off" phase: keep the lamp dark
      if (!aOn) {
        if (blinkL) { lamps.setColorAt(base + 2, col.setRGB(0, 0, 0)); }
        if (blinkR) { lamps.setColorAt(base + 3, col.setRGB(0, 0, 0)); }
      }
    }
    lamps.instanceMatrix.needsUpdate = true;
    if (lamps.instanceColor) lamps.instanceColor.needsUpdate = true;
  }

  function carState(ci) {
    const car = trafficPool[ci]; if (!car) return null;
    const a = car.ai || {};
    return { idx: ci, kind: car.kind, active: !!car.active, s: Math.round(car.s), ds: Math.round(wrapDelta(car.s, state.s)), lat: r2(car.lat), v: r2(car.v), v0: a.v0,
      mode: a.mode || 'cruise', blinker: a.blinker || 0, reason: a.reason || '', brakeLight: !!a.brakeLight, hazard: !!a.hazard, hazardT: a.hazardT != null ? r2(a.hazardT) : 0,
      decel: a.decel != null ? r2(a.decel) : 0, gap: a.gap != null ? r2(a.gap) : null, leader: a.leaderKind || null, targetLat: a.targetLat != null ? r2(a.targetLat) : null,
      changes: a.changes || 0, cuts: a.cuts || 0, yields: a.yields || 0, hardBrakes: a.hardBrakes || 0, chainBrakes: a.chainBrakes || 0 };
  }
  function stateSnap() {
    const cars = []; for (let i = 0; i < trafficPool.length; i++) if (trafficPool[i] && trafficPool[i].active) cars.push(carState(i));
    return { cars, counts: { ...counts }, stats: { ...stats }, logLen: log.length, lamps: lamps.count, lampName: lamps.name, horn: r2(state.time - (state.hornT != null ? state.hornT : -99)) };
  }

  // debug: force a car to start signalling into targetLat (capture / verification only)
  function forceSignal(ci, targetLat, why = 'cutin') {
    const t = trafficPool[ci]; if (!t || !t.active) return null;
    const ai = t.ai && t.ai.v0 != null ? t.ai : initBrain(t);
    ai.mode = 'signal'; ai.blinker = targetLat > t.lat ? 1 : -1; ai.targetLat = targetLat; ai.blinkerT = ROAD_AI.SIGNAL_SEC; ai.reason = why; ai.laneFrom = t.lat;
    stats.signals += 1; record('signal', { idx: ci, car: t.kind, why, side: ai.blinker > 0 ? 'R' : 'L', targetLat: r2(targetLat), s: Math.round(t.s), forced: true });
    return carState(ci);
  }

  return {
    update, renderLamps, onSpawn, reset, state: stateSnap, carState, forceSignal,
    log: () => log.slice(), stats: () => ({ ...stats }), lamps,
    constants: ROAD_AI,
  };
}
