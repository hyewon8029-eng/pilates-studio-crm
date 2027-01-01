// SNOW DRIFT 3D V4.1.2 — per-job unique mechanics (25 jobs).
//
// Every job gets its own mechanicType: real 3D world props built at the job's targets, a live state machine
// (gauges, minigames, physics hooks, AI actors, 3D interactions), a dark-luxury HUD via job_ui.js and a
// bonus / penalty settled into the job reward when the mission completes. Nothing here is decoration-only:
// each mechanic is driven by update(dt) while the job is active and fully disposed on abort / completion.
import * as THREE from 'three';
import { formatKRW } from './currency.js';

// id → { type, label, tag } — the registration table the job panel and functest read.
export const JOB_MECHANICS = {
  taxi:        { type: 'taxi_meter',         label: '실시간 택시 미터기',      tag: 'METER' },
  limo:        { type: 'vip_comfort',        label: 'VIP 승차감 게이지',       tag: 'COMFORT' },
  courier:     { type: 'courier_delivery',   label: '신속 배달 · 파손 방지',   tag: 'DELIVERY' },
  truck:       { type: 'truck_load',         label: '적재 · 하차 게이지',      tag: 'LOAD' },
  bus:         { type: 'bus_stops',          label: '정류장 정확 정차 · 도어', tag: 'STOP' },
  airport:     { type: 'airport_shuttle',    label: '정시 출발 · 수하물',      tag: 'SHUTTLE' },
  tow:         { type: 'tow_hitch',          label: '와이어 연결 · 실제 견인', tag: 'TOW' },
  camper:      { type: 'camper_scenic',      label: '경관 체크 · 캠프 전개',   tag: 'SCENIC' },
  rental:      { type: 'rental_inspect',     label: '4방향 점검 · 무흠결 인도',tag: 'INSPECT' },
  dump:        { type: 'dump_load',          label: '적재 · 베드 틸트',        tag: 'TILT' },
  police:      { type: 'police_radar',       label: '과속 단속 레이더',        tag: 'RADAR' },
  chase:       { type: 'chase_ai',           label: '이동 도주 차량 추격 · 차단', tag: 'PIT' },
  paramedic:   { type: 'paramedic_vital',    label: '골든타임 · 바이탈 · 사이렌', tag: 'VITAL' },
  fire:        { type: 'fire_hose',          label: '화재 진압 · 물대포',      tag: 'HOSE' },
  cleaner:     { type: 'cleaner_collect',    label: '쓰레기 수거 압착',        tag: 'COLLECT' },
  snowplow:    { type: 'snowplow_piles',     label: '실제 눈더미 제설',        tag: 'PLOW' },
  coastguard:  { type: 'coast_sonar',        label: '수색 레이더 · 조난 신호', tag: 'SONAR' },
  mechanic:    { type: 'mechanic_wrench',    label: '렌치 토크 타이밍',        tag: 'WRENCH' },
  dealer:      { type: 'dealer_testdrive',   label: '시승 어필 3미션',         tag: 'APPEAL' },
  barista:     { type: 'barista_extract',    label: '에스프레소 압력 타이밍',  tag: 'EXTRACT' },
  realtor:     { type: 'realtor_tour',       label: '매물 하이라이트 · 클로징',tag: 'TOUR' },
  photographer:{ type: 'photo_viewfinder',   label: '뷰파인더 프레이밍 촬영',  tag: 'VIEWFINDER' },
  foodtruck:   { type: 'foodtruck_orders',   label: '주문 큐 서빙',            tag: 'ORDERS' },
  dj:          { type: 'dj_beat',            label: '장비 설치 · 비트 리듬',   tag: 'BEAT' },
  racer:       { type: 'racer_timeattack',   label: '정밀 타임어택 · 섹터',    tag: 'TIMEATTACK' },
};

export const RACER_BEST_KEY = 'snowdrift3d.racer.best.v2';

export function createJobMechanics(env) {
  const { scene, track, L, state, ui, audio, toast, fmtNum, wrapDelta } = env;
  const _f = {};
  function wrapS(s) { return ((s % L) + L) % L; }
  function at(s, lat, y = 0) {
    const f = track.sample(s, _f);
    return { x: f.px + f.rx * lat, y, z: f.pz + f.rz * lat, yaw: f.yaw, tx: f.tx, tz: f.tz, rx: f.rx, rz: f.rz, px: f.px, pz: f.pz };
  }
  function smat(color, o = {}) {
    return new THREE.MeshStandardMaterial({
      color, roughness: o.rough != null ? o.rough : 0.6, metalness: o.metal != null ? o.metal : 0.2,
      emissive: o.emissive != null ? o.emissive : 0x000000, emissiveIntensity: o.ei != null ? o.ei : 1,
      transparent: !!o.transparent, opacity: o.opacity != null ? o.opacity : 1, side: o.side || THREE.FrontSide, depthWrite: o.depthWrite !== false,
    });
  }
  function bmat(color, o = {}) {
    return new THREE.MeshBasicMaterial({
      color, transparent: o.opacity != null, opacity: o.opacity != null ? o.opacity : 1, side: o.side || THREE.FrontSide,
      depthWrite: o.depthWrite !== false, blending: o.additive ? THREE.AdditiveBlending : THREE.NormalBlending, fog: o.fog !== false, toneMapped: false,
    });
  }
  function disposeObj(obj) {
    if (!obj) return;
    obj.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) { const mats = Array.isArray(o.material) ? o.material : [o.material]; for (const mt of mats) { if (mt && mt.dispose) mt.dispose(); } }
    });
    if (obj.parent) obj.parent.remove(obj);
    if (obj.clear) obj.clear();
  }
  function emit(x, y, z, vx, vy, vz, life, size, r, g, b, grow = 2.4, fade = 1.4, peak = 1) {
    env.emit(x, y, z, vx, vy, vz, life, size, r, g, b, grow, fade, peak);
  }
  // Job glow effects are emissive / additive glow meshes, NOT Three.js lights: adding or removing a real light
  // would change the scene light count and force every shader program in the game to recompile mid-job.
  let H = null;   // shared prop builders
  H = { at, smat, bmat, makeBoxCar, makePerson, addRing, makeCarrier, heavyPhysics, emit, disposeObj };

  // box car used for broken-down / suspect / burning vehicles (low-poly, read from afar)
  function makeBoxCar(bodyColor = 0x2a2e36, roofColor = 0x14161a, opts = {}) {
    const g = new THREE.Group();
    const W = 1.84, Lg = 4.3;
    const body = new THREE.Mesh(new THREE.BoxGeometry(W, 0.62, Lg), smat(bodyColor, { rough: opts.rough != null ? opts.rough : 0.42, metal: opts.metal != null ? opts.metal : 0.55 }));
    body.position.y = 0.62; g.add(body);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(W * 0.86, 0.52, Lg * 0.46), smat(roofColor, { rough: 0.3, metal: 0.4 }));
    cabin.position.set(0, 1.17, -0.12); g.add(cabin);
    const wheelGeo = new THREE.CylinderGeometry(0.33, 0.33, 0.24, 12); wheelGeo.rotateZ(Math.PI / 2);
    const wm = smat(0x0b0c0e, { rough: 0.9, metal: 0.1 });
    const wheelPos = [[-0.9, -1.35], [0.9, -1.35], [-0.9, 1.35], [0.9, 1.35]];
    for (let i = 0; i < wheelPos.length; i++) { const w = new THREE.Mesh(i === 0 ? wheelGeo : wheelGeo, wm); w.position.set(wheelPos[i][0], 0.33, wheelPos[i][1]); g.add(w); }
    const headM = bmat(0xfff2cf), tailM = bmat(0xff2a1a);
    for (const sx of [-0.62, 0.62]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.13, 0.05), headM); hl.position.set(sx, 0.66, -Lg / 2 - 0.02); g.add(hl);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.11, 0.05), tailM); tl.position.set(sx, 0.7, Lg / 2 + 0.02); g.add(tl);
    }
    g.userData.len = Lg;
    return g;
  }

  // simple standing / sitting person built from capsules (driver passenger, VIP, patient)
  function makePerson(top = 0x2a3140, bottom = 0x15171d, skin = 0xd8a986, scale = 1) {
    const g = new THREE.Group();
    const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.15, 0.84, 10), smat(bottom, { rough: 0.85, metal: 0.05 }));
    legs.position.y = 0.42; g.add(legs);
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.42, 4, 10), smat(top, { rough: 0.8, metal: 0.05 }));
    torso.position.y = 1.13; g.add(torso);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.135, 12, 9), smat(skin, { rough: 0.7, metal: 0.02 }));
    head.position.y = 1.62; g.add(head);
    g.scale.setScalar(scale);
    return g;
  }

  function addRing(parent, x, z, y, r0, r1, color, opacity = 0.7) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 36), bmat(color, { opacity, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(x, y, z);
    parent.add(ring);
    return ring;
  }

  // attach group that follows the player's car each frame (cargo on the roof / bed)
  function makeCarrier(M, y = 1.5) {
    const g = new THREE.Group(); g.name = 'carrier';
    M.group.add(g);
    M.updaters.push(() => {
      const cg = env.getCar().group;
      g.position.set(cg.position.x, cg.position.y + y, cg.position.z);
      g.rotation.y = cg.rotation.y;
    });
    return g;
  }

  // ---- physics hook helper: heavier vehicle (truck / dump / towed load) — real inertia & longer braking
  function heavyPhysics(k) {
    const st = state;
    if (st.gear !== 'D' || st.auto) return;
    if (st.throttle > 0 && st.speed > 0.05) st.speed = Math.max(0, st.speed - 1.9 * k * (1 / 60));
    if (st.braking && st.speed > 0.05) st.speed += 5.6 * k * (1 / 60);
  }

  function lapStr(t) { return `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`; }
  function fmtLap(t) { return lapStr(t); }

  // ==================================================================================================
  // 25 mechanics
  // ==================================================================================================
  const MAKERS = {};

  // 1. TAXI — passenger NPC boards, live meter (distance + waiting), satisfaction, tip on drop-off
  MAKERS.taxi = (M, E) => {
    let pass = null, ring = null, onboard = false, fare = 0, sat = 100, distM = 0, waitT = 0, tip = 0;
    const t0 = M.targets[0]; const pp = at(t0.s, t0.lat + 1.7, 0.02);
    pass = makePerson(0x232a36, 0x111318, 0xd8a986, 1.0); pass.position.set(pp.x, 0.02, pp.z); pass.rotation.y = pp.yaw + Math.PI * 0.5; M.group.add(pass);
    ring = addRing(M.group, pp.x, pp.z, 0.07, 1.0, 1.24, 0xe3c98e, 0.75);
    const api = {
      onLeg() { M.legTime = 0; },
      update(dt) {
        if (ring) ring.rotation.z += dt * 1.4;
        const t = M.targets[M.leg]; if (!t) return;
        const ds = E.wrapDelta(state.s, t.s), dlat = state.lat - t.lat; const dist = Math.hypot(ds, dlat);
        const sp = Math.abs(state.speed);
        if (onboard && M.leg === 1) {
          distM += sp * dt;
          if (sp < 1.0) { waitT += dt; fare += dt * 45; } else fare += sp * dt * 12;
          if (M.harshBrake) { sat = Math.max(0, sat - 6); ui.setSub('급제동 — 승객 만족도 하락'); }
          if (M.harshAccel) sat = Math.max(0, sat - 4);
          if (M.harshCorner) sat = Math.max(0, sat - 3);
          if (sp * 3.6 > 145) sat = Math.max(0, sat - dt * 1.2);
          if (!M.harshBrake && !M.harshAccel && !M.harshCorner) sat = Math.min(100, sat + dt * 0.8);
        }
        const arrived = dist < 14;
        ui.setVal(onboard ? '택시 미터기' : '승객 픽업', onboard ? `${fmtNum(Math.round(fare))}원` : (arrived ? '도착' : `${Math.round(dist)}m`));
        ui.setGauge({ label: '승객 만족도', text: `${Math.round(sat)}%`, value: sat / 100, tone: sat < 40 ? 'red' : sat < 70 ? 'gold' : 'cyan' });
        if (!onboard && M.leg === 0) {
          ui.setSub(arrived ? '승객이 기다립니다 — Q 탑승' : `${t.label} · 승객 대기 중 (${Math.round(dist)}m)`);
          ui.setBtn({ label: '승객 탑승', mode: arrived ? 'press' : 'hide', enabled: arrived });
        } else if (onboard && M.leg === 1) {
          const stopped = sp < 1.5;
          ui.setSub(arrived ? (stopped ? '목적지 도착 — Q 하차 정산' : '정차 후 Q 하차 정산') : `목적지 ${Math.round(dist)}m · 주행 ${(distM / 1000).toFixed(2)} km · 대기 ${waitT.toFixed(1)}초`);
          ui.setBtn({ label: '하차 정산', mode: arrived ? 'press' : 'hide', enabled: arrived && stopped });
        } else { ui.setBtn({ mode: 'hide' }); }
      },
      action() {
        const t = M.targets[M.leg]; if (!t) return false;
        const dist = Math.hypot(E.wrapDelta(state.s, t.s), state.lat - t.lat);
        if (M.leg === 0) {
          if (dist >= 14) return false;
          onboard = true; if (pass) pass.visible = false; if (ring) ring.visible = false;
          fare = 3800; sat = 100; distM = 0; waitT = 0;
          E.toast('승객 탑승 — 미터기 시작 (기본요금 3,800원)', 1.6); audio.click(620);
          M.legDone = true; return true;
        }
        if (M.leg === 1) {
          if (dist >= 14 || Math.abs(state.speed) >= 1.5) return false;
          tip = Math.round(fare * 0.12 * (sat / 100) / 10) * 10;
          M.final = { bonus: tip, penalty: 0, grade: sat >= 90 ? 'S' : sat >= 75 ? 'A' : sat >= 55 ? 'B' : 'C', notes: `미터기 ${fmtNum(Math.round(fare))}원 · 만족도 ${Math.round(sat)}% · 팁 ${fmtNum(tip)}원` };
          E.toast(`하차 완료 — 미터기 ${fmtNum(Math.round(fare))}원 · 팁 +${formatKRW(tip)}`, 1.8); audio.chime();
          M.legDone = true; return true;
        }
        return false;
      },
      state() { return { onboard, fare: Math.round(fare), satisfaction: Math.round(sat), tip, distM: +distM.toFixed(1), waitT: +waitT.toFixed(1), passengerVisible: !!(pass && pass.visible) }; },
      solve() {
        const t = M.targets[M.leg];
        state.s = wrapS(t.s); state.lat = t.lat; state.speed = 0; state.latVel = 0; E.advance(0.08);
        if (M.leg === 0) { api.action(); E.advance(0.08); return { ok: M.legDone }; }
        state.speed = 14; E.advance(2.0); state.speed = 0; E.advance(0.5);
        state.s = wrapS(t.s); state.lat = t.lat; state.speed = 0; E.advance(0.08);
        api.action(); E.advance(0.08);
        return { ok: M.legDone, tip };
      },
    };
    return api;
  };

  // 2. LIMO — VIP comfort gauge (lateral G / harsh accel / harsh brake / collision), S/A/B/C tip grade
  MAKERS.limo = (M, E) => {
    let vip = null, ring = null, onboard = false, comfort = 100, grade = '', tip = 0, lastHitT = -9;
    const t0 = M.targets[0]; const pp = at(t0.s, t0.lat + 1.7, 0.02);
    vip = makePerson(0x15171c, 0x0d0e12, 0xd8a986, 1.02); vip.position.set(pp.x, 0.02, pp.z); vip.rotation.y = pp.yaw + Math.PI * 0.5;
    const gold = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.5, 0.02), bmat(0xe3c98e)); gold.position.set(0, 1.18, 0.2); vip.add(gold); M.group.add(vip);
    ring = addRing(M.group, pp.x, pp.z, 0.07, 1.0, 1.24, 0xc8a96a, 0.75);
    const api = {
      onLeg() { M.legTime = 0; },
      onCollide() { if (onboard && M.leg === 1) { comfort = Math.max(0, comfort - 20); lastHitT = M.time; } },
      update(dt) {
        if (ring) ring.rotation.z -= dt * 1.2;
        const t = M.targets[M.leg]; if (!t) return;
        const ds = E.wrapDelta(state.s, t.s), dlat = state.lat - t.lat; const dist = Math.hypot(ds, dlat);
        if (onboard && M.leg === 1) {
          if (M.harshBrake) { comfort = Math.max(0, comfort - 14); lastHitT = M.time; ui.setSub('급제동 — VIP 승차감 하락'); }
          if (M.harshAccel) { comfort = Math.max(0, comfort - 7); lastHitT = M.time; }
          if (M.harshCorner) { comfort = Math.max(0, comfort - Math.min(18, (Math.abs(M.latAcc) - 10) * 1.6)); lastHitT = M.time; }
          if (M.kmh > 150) { comfort = Math.max(0, comfort - dt * 3); lastHitT = M.time; }
          if (M.time - lastHitT > 1.2) comfort = Math.min(100, comfort + dt * 3.2);
        }
        const arrived = dist < 14;
        ui.setVal(onboard ? 'VIP 승차감' : 'VIP 픽업', onboard ? `${Math.round(comfort)}` : (arrived ? '도착' : `${Math.round(dist)}m`));
        ui.setGauge({ label: '승차감 게이지', text: `${Math.round(comfort)} / 100`, value: comfort / 100, tone: comfort < 45 ? 'red' : comfort < 75 ? 'gold' : 'cyan' });
        if (!onboard && M.leg === 0) {
          ui.setSub(arrived ? 'VIP가 기다립니다 — Q 탑승' : `${t.label} · VIP 대기 중 (${Math.round(dist)}m)`);
          ui.setBtn({ label: 'VIP 탑승', mode: arrived ? 'press' : 'hide', enabled: arrived });
        } else if (onboard && M.leg === 1) {
          const stopped = Math.abs(state.speed) < 1.5;
          ui.setSub(arrived ? (stopped ? '연회장 도착 — Q 배웅' : '정차 후 Q 배웅') : `연회장 ${Math.round(dist)}m · 부드러운 주행 유지 (급가속·급제동·급코너 금지)`);
          ui.setBtn({ label: 'VIP 배웅', mode: arrived ? 'press' : 'hide', enabled: arrived && stopped });
        } else ui.setBtn({ mode: 'hide' });
      },
      action() {
        const t = M.targets[M.leg]; if (!t) return false;
        const dist = Math.hypot(E.wrapDelta(state.s, t.s), state.lat - t.lat);
        if (M.leg === 0) {
          if (dist >= 14) return false;
          onboard = true; if (vip) vip.visible = false; if (ring) ring.visible = false; comfort = 100;
          E.toast('VIP 탑승 — 매끄러운 주행으로 승차감을 유지하세요', 1.6); audio.click(520);
          M.legDone = true; return true;
        }
        if (M.leg === 1) {
          if (dist >= 14 || Math.abs(state.speed) >= 1.5) return false;
          comfort = Math.min(100, comfort + 0.01);
          grade = comfort >= 90 ? 'S' : comfort >= 75 ? 'A' : comfort >= 55 ? 'B' : 'C';
          tip = { S: 220000, A: 140000, B: 70000, C: 0 }[grade];
          M.final = { bonus: tip, penalty: 0, grade, notes: `승차감 ${Math.round(comfort)} · 등급 ${grade} · 팁 ${formatKRW(tip)}` };
          E.toast(`VIP 배웅 — 등급 ${grade} · 팁 +${formatKRW(tip)}`, 1.8); audio.chime();
          M.legDone = true; return true;
        }
        return false;
      },
      state() { return { onboard, comfort: Math.round(comfort), grade, tip }; },
      solve() {
        const t = M.targets[M.leg];
        state.s = wrapS(t.s); state.lat = t.lat; state.speed = 0; state.latVel = 0; E.advance(0.08);
        if (M.leg === 0) { api.action(); E.advance(0.08); return { ok: M.legDone }; }
        E.advance(0.2);
        state.s = wrapS(t.s); state.lat = t.lat; state.speed = 0; E.advance(0.08);
        api.action(); E.advance(0.08);
        return { ok: M.legDone, grade, tip };
      },
    };
    return api;
  };

  // 3. COURIER — roof parcels, hold to load, integrity drops on collisions, speedy-delivery bonus
  MAKERS.courier = (M, E) => {
    let load = 0, holding = false, integrity = 100, loaded = false, legTime = 0;
    const carrier = makeCarrier(M, 1.52);
    const pm = smat(0x2f5a7a, { rough: 0.7, metal: 0.1 }); const pm2 = smat(0xc8a96a, { rough: 0.6, metal: 0.2 });
    const box1 = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.42, 0.9), pm); box1.position.set(0, 0.22, 0.25); carrier.add(box1);
    const box2 = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.3, 0.66), pm2); box2.position.set(0.02, 0.58, 0.22); box2.rotation.y = 0.16; carrier.add(box2);
    const tape = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.04, 0.1), bmat(0xe3c98e)); tape.position.set(0, 0.44, 0.25); carrier.add(tape);
    carrier.visible = false;
    const api = {
      onLeg(leg) { legTime = 0; if (leg === 1) M.legTime = 0; },
      onCollide() { if (loaded && M.leg === 1) { integrity = Math.max(0, integrity - 22); E.toast(`화물 파손! 무결성 ${Math.round(integrity)}%`, 1.3); } },
      update(dt) {
        const t = M.targets[M.leg]; if (!t) return;
        const ds = E.wrapDelta(state.s, t.s), dlat = state.lat - t.lat; const dist = Math.hypot(ds, dlat);
        const arrived = dist < 14;
        if (M.leg === 0) {
          if (holding && arrived) load = Math.min(100, load + dt * 50);
          if (load >= 100 && !loaded) { loaded = true; carrier.visible = true; E.toast('화물 적재 완료 — 파손 주의!', 1.4); audio.chime(); M.legDone = true; }
          ui.setVal('화물 적재', `${Math.round(load)}%`);
          ui.setGauge({ label: '적재 게이지', text: `${Math.round(load)}%`, value: load / 100, tone: 'cyan' });
          ui.setSub(arrived && !loaded ? '물품 창고 도착 — Q 길게 눌러 적재' : `${t.label} (${Math.round(dist)}m)`);
          ui.setBtn({ label: '화물 적재 (홀드)', mode: arrived && !loaded ? 'hold' : 'hide', enabled: arrived, active: holding && arrived });
        } else {
          const elapsed = M.legTime;
          const timely = Math.max(0, Math.round((80 - Math.max(0, elapsed - 22) * 4) * 1000));
          ui.setVal('화물 무결성', `${Math.round(integrity)}%`);
          ui.setGauge({ label: '파손 방지', text: `${Math.round(integrity)}%`, value: integrity / 100, tone: integrity < 60 ? 'red' : 'cyan' });
          ui.setSub(arrived ? '납품처 도착 — 정차 후 Q 전달' : `경과 ${elapsed.toFixed(1)}초 · 신속 보너스 ${formatKRW(timely)} · 충돌 시 파손`);
          ui.setBtn({ label: '화물 전달', mode: arrived ? 'press' : 'hide', enabled: arrived && Math.abs(state.speed) < 1.5 });
        }
      },
      hold(on) { holding = !!on; return true; },
      action() {
        if (M.leg !== 1) return false;
        const t = M.targets[1]; const dist = Math.hypot(E.wrapDelta(state.s, t.s), state.lat - t.lat);
        if (dist >= 14 || Math.abs(state.speed) >= 1.5) return false;
        const timely = Math.max(0, Math.round((80 - Math.max(0, M.legTime - 22) * 4) * 1000));
        const intact = Math.round(integrity / 100 * 60000);
        M.final = { bonus: timely + intact, penalty: 0, grade: integrity >= 100 ? 'S' : integrity >= 60 ? 'B' : 'C', notes: `신속 +${formatKRW(timely)} · 무결성 +${formatKRW(intact)} (${Math.round(integrity)}%)` };
        E.toast(`배달 완료 — 신속 +${formatKRW(timely)} · 무결성 +${formatKRW(intact)}`, 1.8); audio.chime();
        carrier.visible = false;
        M.legDone = true; return true;
      },
      state() { return { load: Math.round(load), loaded, integrity: Math.round(integrity), holding }; },
      solve() {
        const t = M.targets[M.leg];
        state.s = wrapS(t.s); state.lat = t.lat; state.speed = 0; state.latVel = 0; E.advance(0.08);
        if (M.leg === 0) { api.hold(true); E.advance(2.2); api.hold(false); E.advance(0.05); return { ok: M.legDone, load }; }
        api.action(); E.advance(0.08);
        return { ok: M.legDone, integrity };
      },
    };
    return api;
  };

  // 4. TRUCK — hold-to-load gauge + real heavy-vehicle inertia physics + unload at the warehouse
  MAKERS.truck = (M, E) => {
    let load = 0, holding = false;
    const carrier = makeCarrier(M, 1.25);
    const crates = new THREE.Group(); carrier.add(crates);
    for (let i = 0; i < 6; i++) {
      const c = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.7, 1.25), smat(i % 2 ? 0x3a4654 : 0x4b5866, { rough: 0.8, metal: 0.15 }));
      c.position.set((i % 2 ? 0.55 : -0.55), 0.35 + Math.floor(i / 2) * 0.72, -1.2 + (i % 3) * 1.2); crates.add(c);
    }
    crates.visible = false;
    const api = {
      physics() { heavyPhysics(load / 100); },
      onLeg() { load = M.leg === 1 ? load : 0; holding = false; if (M.leg === 1) crates.visible = true; },
      update(dt) {
        const t = M.targets[M.leg]; if (!t) return;
        const ds = E.wrapDelta(state.s, t.s), dlat = state.lat - t.lat; const dist = Math.hypot(ds, dlat);
        const arrived = dist < 14; const stopped = Math.abs(state.speed) < 1.2;
        if (M.leg === 0) {
          if (holding && arrived) { load = Math.min(100, load + dt * 42); if (load >= 100 && !crates.visible) { crates.visible = true; E.toast('화물 적재 완료 — 무거운 적재 상태', 1.5); audio.chime(); } }
          if (load >= 100) { load = 100; M.legDone = true; }
          ui.setVal('화물 적재', `${Math.round(load)}%`);
          ui.setGauge({ label: '적재 게이지', text: `${Math.round(load)}%`, value: load / 100, tone: 'cyan' });
          ui.setSub(arrived && load < 100 ? '적재장 도착 — Q 길게 눌러 적재' : `${t.label} (${Math.round(dist)}m)`);
          ui.setBtn({ label: '화물 적재 (홀드)', mode: arrived && load < 100 ? 'hold' : 'hide', enabled: arrived, active: holding && arrived });
        } else {
          if (holding && arrived && stopped) { load = Math.max(0, load - dt * 42); if (load <= 0) { crates.visible = false; if (M.leg === M.targets.length - 1) M.final = { bonus: 0, penalty: 0, grade: '', notes: '화물 하차 완료 · 적재 관성 주행' }; M.legDone = true; } }
          ui.setVal('화물 하차', `${Math.round(100 - load)}%`);
          ui.setGauge({ label: '하차 게이지', text: `${Math.round(100 - load)}%`, value: (100 - load) / 100, tone: 'gold' });
          ui.setSub(arrived ? (stopped ? '물류창고 도착 — Q 길게 눌러 하차' : '정차 후 하차') : `물류창고 ${Math.round(dist)}m · 적재 ${Math.round(load)}% (가속·제동 둔화)`);
          ui.setBtn({ label: '화물 하차 (홀드)', mode: arrived ? 'hold' : 'hide', enabled: arrived && stopped, active: holding && arrived && stopped });
        }
      },
      hold(on) { holding = !!on; return true; },
      state() { return { load: Math.round(load), holding, cratesVisible: crates.visible }; },
      solve() {
        const t = M.targets[M.leg];
        state.s = wrapS(t.s); state.lat = t.lat; state.speed = 0; state.latVel = 0; E.advance(0.08);
        api.hold(true); E.advance(2.6); api.hold(false); E.advance(0.05);
        return { ok: M.legDone, load };
      },
    };
    return api;
  };

  // 5. BUS — three bus stops: ±3 m precise stop zone + door boarding timing + passenger tally
  MAKERS.bus = (M, E) => {
    const stops = [];
    let boarding = false, boardT = 0, passengers = 0, perfectStops = 0, stopPassengers = [];
    M.targets.forEach((t, i) => {
      const sp = at(t.s, t.lat + 2.4, 0.02); const g = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.7, 8), smat(0x2a3038, { rough: 0.5, metal: 0.7 })); pole.position.y = 1.35; g.add(pole);
      const sign = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.5, 0.09), smat(0x18242e, { rough: 0.4, metal: 0.3, emissive: 0x1e6f8a, ei: 0.8 })); sign.position.y = 2.55; sign.rotation.y = sp.yaw; g.add(sign);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 2.2), smat(0x20262e, { rough: 0.5, metal: 0.5 })); roof.position.set(0, 2.45, 0.9); g.add(roof);
      const bench = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.1, 1.6), smat(0x30363f, { rough: 0.7, metal: 0.3 })); bench.position.set(0, 0.46, 0.9); g.add(bench);
      g.position.set(sp.x, 0, sp.z); g.rotation.y = sp.yaw + Math.PI; M.group.add(g);
      const zf = at(t.s, t.lat, 0.05); const ring = addRing(M.group, zf.x, zf.z, 0.06, 2.85, 3.0, 0x3aa0ff, 0.8); ring.visible = false;
      const waiters = [];
      for (let k = 0; k < 3; k++) { const wp = at(t.s + 2 + k * 1.1, t.lat + 1.4, 0.02); const w = makePerson(k % 2 ? 0x4a5568 : 0x5b5f6e, 0x1a1d24, 0xd8a986, 0.96); w.position.set(wp.x, 0.02, wp.z); w.rotation.y = wp.yaw + Math.PI * 0.5; M.group.add(w); waiters.push(w); }
      stops.push({ s: t.s, lat: t.lat, ring, waiters, total: 6 + i * 2, used: false });
    });
    const api = {
      onLeg(leg) { boarding = false; boardT = 0; },
      update(dt) {
        const t = M.targets[M.leg]; if (!t) return; const st = stops[M.leg];
        const ds = E.wrapDelta(state.s, t.s), dlat = state.lat - t.lat; const dist = Math.hypot(ds, dlat);
        const sp = Math.abs(state.speed);
        const aligned = Math.abs(ds) <= 3.0 && Math.abs(dlat) <= 4.4 && sp < 0.6;
        st.ring.visible = true; st.ring.material.opacity = aligned ? 0.95 : 0.35;
        if (boarding) {
          boardT += dt; const k = Math.min(3, Math.floor(boardT / 0.55));
          for (let i = 0; i < k; i++) st.waiters[i].visible = false;
          if (boardT >= 1.75) {
            boarding = false; passengers += st.total; st.used = true; st.waiters.forEach((w) => { w.visible = false; });
            if (Math.abs(ds) <= 1.2) perfectStops++;
            E.toast(`승객 ${st.total}명 탑승 (누적 ${passengers}명) — 출발!`, 1.5); audio.chime();
            if (M.leg === M.targets.length - 1) M.final = { bonus: perfectStops * 30000, penalty: 0, grade: perfectStops === 3 ? 'S' : 'A', notes: `정류장 3곳 · 탑승 ${passengers}명 · 정확 정차 ${perfectStops}/3 (+${formatKRW(perfectStops * 30000)})` };
            M.legDone = true;
          }
        }
        if (!st.used && sp > 6) {} // drove past without stopping: allowed to come back
        ui.setVal('탑승 인원', `${passengers}명`);
        ui.setGauge({ label: '도어 개폐', text: boarding ? `${Math.round(boardT / 1.75 * 100)}%` : aligned ? '정차 OK' : `${Math.abs(ds).toFixed(1)} m`, value: boarding ? boardT / 1.75 : aligned ? 1 : 0, tone: aligned ? 'cyan' : 'gold' });
        ui.setSub(aligned ? '정차 존 정확 (±3m) — Q 문 열고 승차' : (Math.abs(ds) <= 12 ? `정차 존까지 ${Math.abs(ds).toFixed(1)} m — ±3m 안에 정차` : `정류장 ${M.leg + 1}/3 · ${Math.round(dist)}m`));
        ui.setBtn({ label: boarding ? '승차 중…' : '도어 열기', mode: aligned && !boarding && !st.used ? 'press' : 'hide', enabled: aligned && !boarding });
      },
      action() {
        const st = stops[M.leg]; const t = M.targets[M.leg];
        const ds = E.wrapDelta(state.s, t.s), dlat = state.lat - t.lat;
        if (st.used || boarding) return false;
        if (!(Math.abs(ds) <= 3.0 && Math.abs(dlat) <= 4.4 && Math.abs(state.speed) < 0.6)) { E.toast('정차 존(±3m)에 맞춰 정차하세요', 1.2); return false; }
        boarding = true; boardT = 0; audio.click(420); return true;
      },
      state() { return { boarding, boardT: +boardT.toFixed(2), passengers, perfectStops, stopsUsed: stops.map((s) => s.used) }; },
      solve() {
        const t = M.targets[M.leg];
        state.s = wrapS(t.s); state.lat = t.lat; state.speed = 0; state.latVel = 0; E.advance(0.1);
        api.action(); E.advance(2.0); E.advance(0.05);
        return { ok: M.legDone, passengers, perfectStops };
      },
    };
    return api;
  };

  // 6. AIRPORT SHUTTLE — on-time departure countdown + baggage load + terminal passenger drop-off
  MAKERS.airport = (M, E) => {
    let cd = -1, bag = 0, holding = false, onTime = true, departed = false, pax = 8, bagLoaded = false, visited = false;
    const carrier = makeCarrier(M, 1.45);
    const bags = new THREE.Group(); carrier.add(bags);
    for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.3, 0.44), smat(i === 1 ? 0x7a5a3a : 0x2c3440, { rough: 0.8, metal: 0.1 })); b.position.set(-0.5 + i * 0.5, 0.2 + (i === 1 ? 0.3 : 0), 0.3); bags.add(b); }
    bags.visible = false;
    const api = {
      onLeg(leg) { holding = false; if (leg === 1) { cd = -1; } },
      update(dt) {
        const t = M.targets[M.leg]; if (!t) return;
        const ds = E.wrapDelta(state.s, t.s), dlat = state.lat - t.lat; const dist = Math.hypot(ds, dlat);
        const arrived = dist < 14, stopped = Math.abs(state.speed) < 1.2, sp = Math.abs(state.speed);
        if (M.leg === 0) {
          if (cd < 0 && arrived && stopped) { cd = 12.0; E.toast('터미널 정차 — 12초 안에 수하물 적재 후 정시 출발!', 1.6); }
          if (cd > 0) { cd -= dt; if (cd <= 0) { cd = 0; if (!departed) { onTime = false; E.toast('출발 지연 — 정시 보너스 상실', 1.4); audio.click(220); } } }
          if (cd >= 0 && arrived && stopped) visited = true;
          if (holding && arrived && stopped && cd > 0) { bag = Math.min(100, bag + dt * 67); if (bag >= 100 && !bagLoaded) { bagLoaded = true; bags.visible = true; E.toast('수하물 적재 완료 — 출발하세요!', 1.4); audio.chime(); } }
          if (visited && sp > 6) { departed = true; M.legDone = true; E.toast(onTime ? '정시 출발 달성! +12만 원' : '출발 — 터미널 게이트로', 1.5); }
          ui.setVal('수하물 적재', `${Math.round(bag)}%`);
          ui.setGauge({ label: cd >= 0 ? '정시 출발 카운트다운' : '수하물 적재', text: cd >= 0 ? `${cd.toFixed(1)}초` : `${Math.round(bag)}%`, value: cd >= 0 ? cd / 12 : bag / 100, tone: cd >= 0 && cd < 4 ? 'red' : 'cyan' });
          ui.setSub(cd > 0 && arrived ? 'Q 길게 눌러 수하물 적재 → 가속해 출발' : (arrived && cd === 0 ? '지연 출발 — 바로 출발하세요' : `${t.label} (${Math.round(dist)}m)`));
          ui.setBtn({ label: '수하물 적재 (홀드)', mode: cd > 0 && arrived ? 'hold' : 'hide', enabled: cd > 0 && arrived && bag < 100, active: holding && arrived });
        } else {
          ui.setVal('탑승객', `${pax}명`);
          ui.setGauge({ label: '승객 하차', text: onTime ? '정시 운행 중' : '지연 운행', value: onTime ? 1 : 0.4, tone: onTime ? 'cyan' : 'gold' });
          ui.setSub(arrived ? (stopped ? '게이트 도착 — Q 승객 일괄 하차' : '정차 후 하차') : `${t.label} (${Math.round(dist)}m)`);
          ui.setBtn({ label: '승객 하차 정산', mode: arrived ? 'press' : 'hide', enabled: arrived && stopped });
        }
      },
      hold(on) { holding = !!on; return true; },
      action() {
        if (M.leg !== 1) return false;
        const t = M.targets[1]; const dist = Math.hypot(E.wrapDelta(state.s, t.s), state.lat - t.lat);
        if (dist >= 14 || Math.abs(state.speed) >= 1.5) return false;
        const bonus = (onTime ? 120000 : 0) + (bagLoaded ? 30000 : 0);
        M.final = { bonus, penalty: 0, grade: onTime ? 'S' : 'B', notes: `${pax}명 하차 · ${onTime ? '정시 출발 +12만 원' : '지연'}${bagLoaded ? ' · 수하물 +3만 원' : ''}` };
        E.toast(`승객 ${pax}명 하차 완료 — 보너스 +${formatKRW(bonus)}`, 1.8); audio.chime(); bags.visible = false;
        M.legDone = true; return true;
      },
      state() { return { cd: +Math.max(0, cd).toFixed(2), bag: Math.round(bag), bagLoaded, onTime, departed, pax }; },
      solve() {
        const t = M.targets[M.leg];
        state.s = wrapS(t.s); state.lat = t.lat; state.speed = 0; state.latVel = 0; E.advance(0.1);
        if (M.leg === 0) { api.hold(true); E.advance(1.8); api.hold(false); E.advance(0.05); state.speed = 8; E.advance(0.1); state.speed = 0; E.advance(0.05); return { ok: M.legDone, onTime }; }
        api.action(); E.advance(0.08);
        return { ok: M.legDone, bonus: M.final && M.final.bonus };
      },
    };
    return api;
  };

  // 7. TOW — broken-down car (triangles + hazard blinkers) → hitch with a real wire → towed car follows the truck
  MAKERS.tow = (M, E) => {
    let hitched = false, collisionsAtHitch = 0, towBonus = 0;
    const t0 = M.targets[0]; const b0 = at(t0.s + 1.0, t0.lat - 2.6, 0.02);
    const broken = makeBoxCar(0x3a3f47, 0x1a1d22, { rough: 0.55 });
    broken.position.set(b0.x, 0.02, b0.z); broken.rotation.y = b0.yaw; M.group.add(broken);
    const lampM = bmat(0xffb020); const lamps = [];
    for (const sx of [-0.6, 0.6]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.1), bmat(0xff8a1a)); l.position.set(sx, 1.05, 0.9); broken.add(l); lamps.push(l); }
    const tri = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.6, 3), bmat(0xff7a1a)); tri.position.set(0, 0.3, -2.9); tri.rotation.x = -Math.PI / 2; broken.add(tri);
    const ring = addRing(broken, 0, 0, 0.04, 2.6, 2.85, 0xe0a23a, 0.7);
    let bs = wrapS(t0.s + 1.0), bl = t0.lat - 2.6;
    // tow wire: unit cylinder (origin at base) stretched between the two cars
    const wireGeo = new THREE.CylinderGeometry(0.045, 0.045, 1, 6); wireGeo.translate(0, 0.5, 0);
    const wire = new THREE.Mesh(wireGeo, smat(0x101214, { rough: 0.6, metal: 0.8 })); wire.visible = false; M.group.add(wire);
    const up = new THREE.Vector3(), dir = new THREE.Vector3(), p1 = new THREE.Vector3(), p2 = new THREE.Vector3();
    function placeWire() {
      const a = at(state.s - 2.7, state.lat, 0.78); const bb = at(bs + 1.95, bl, 0.74);
      p1.set(a.x, a.y, a.z); p2.set(bb.x, bb.y, bb.z); dir.subVectors(p2, p1); const len = dir.length();
      wire.position.copy(p1); wire.quaternion.setFromUnitVectors(up.set(0, 1, 0), dir.normalize()); wire.scale.set(1, Math.max(0.01, len), 1);
    }
    function placeBroken() { const p = at(bs, bl, 0.02); broken.position.set(p.x, 0.02, p.z); broken.rotation.y = p.yaw; }
    const api = {
      physics() { if (hitched) heavyPhysics(0.45); },
      onLeg(leg) { M.legTime = 0; },
      update(dt) {
        const t = M.targets[M.leg]; if (!t) return;
        const blink = Math.floor(M.time * 4) % 2 === 0;
        for (const l of lamps) l.visible = blink;
        if (ring) ring.rotation.z += dt * 1.2;
        let dist, btn = { mode: 'hide' }, sub = '', val = '', gauge = null;
        if (M.leg === 0) {
          dist = Math.hypot(E.wrapDelta(state.s, bs), state.lat - bl);
          const close = dist < 10 && Math.abs(state.speed) < 2.5;
          val = '고장 차량 접근'; gauge = { label: '견인 연결 거리', text: `${dist.toFixed(1)} m`, value: Math.max(0, 1 - dist / 40), tone: dist < 10 ? 'cyan' : 'gold' };
          sub = close ? '고장 차량 옆 — Q 와이어 연결' : `삼각대·비상등 차량 ${dist.toFixed(1)}m — 10m 안에 정차`;
          btn = { label: '와이어 연결', mode: close ? 'press' : 'hide', enabled: close };
        } else {
          dist = Math.hypot(E.wrapDelta(state.s, t.s), state.lat - t.lat);
          if (hitched) {
            const targetS = state.s - 6.2; const k = Math.min(1, dt * 3.4);
            bs = wrapS(bs + E.wrapDelta(targetS, bs) * k); bl += (state.lat - bl) * k;
            placeBroken(); placeWire();
            const arrived = dist < 16, stopped = Math.abs(state.speed) < 1.5;
            val = '견인 중'; gauge = { label: '정비소까지', text: `${Math.round(dist)} m`, value: Math.max(0, 1 - dist / 300), tone: 'cyan' };
            sub = arrived ? (stopped ? '정비소 도착 — Q 분리 인계' : '정차 후 분리 인계') : `고장 차량이 뒤따릅니다 · 정비소 ${Math.round(dist)}m`;
            btn = { label: '분리 인계', mode: arrived ? 'press' : 'hide', enabled: arrived && stopped };
          } else { val = '견인'; sub = '연결 해제 상태'; }
        }
        ui.setVal(val, gauge ? gauge.text : '');
        ui.setGauge(gauge);
        ui.setSub(sub);
        ui.setBtn(btn);
      },
      action() {
        const t = M.targets[M.leg];
        if (M.leg === 0) {
          const dist = Math.hypot(E.wrapDelta(state.s, bs), state.lat - bl);
          if (dist >= 10 || Math.abs(state.speed) >= 2.5) return false;
          hitched = true; wire.visible = true; collisionsAtHitch = M.collisions;
          placeWire(); E.toast('와이어 연결 완료 — 고장 차량을 정비소로 견인하세요', 1.6); audio.click(420);
          M.legDone = true; return true;
        }
        if (M.leg === 1) {
          const dist = Math.hypot(E.wrapDelta(state.s, t.s), state.lat - t.lat);
          if (dist >= 16 || Math.abs(state.speed) >= 1.5) return false;
          hitched = false; wire.visible = false; const drop = at(state.s + 3.2, 4.6, 0.02); bs = wrapS(state.s + 3.2); bl = 4.6; placeBroken();
          towBonus = (M.collisions <= collisionsAtHitch ? 40000 : 0) + 30000;
          M.final = { bonus: towBonus, penalty: 0, grade: M.collisions <= collisionsAtHitch ? 'S' : 'B', notes: `견인 인계 · 무사고 ${M.collisions <= collisionsAtHitch ? '+4만 원' : '충돌'} · 기본 +3만 원` };
          E.toast(`분리 인계 완료 — 견인 보너스 +${formatKRW(towBonus)}`, 1.8); audio.chime();
          M.legDone = true; return true;
        }
        return false;
      },
      state() { return { hitched, bs: Math.round(bs), bl: +bl.toFixed(2), wireVisible: wire.visible, gap: +E.wrapDelta(state.s, bs).toFixed(2), brokenPos: broken.position.toArray().map((x) => +x.toFixed(1)) }; },
      solve() {
        const t = M.targets[M.leg];
        if (M.leg === 0) { state.s = wrapS(bs - 3); state.lat = bl; state.speed = 0; state.latVel = 0; E.advance(0.1); api.action(); E.advance(0.1); return { ok: M.legDone, hitched }; }
        // tow for a while: drive forward 90 m
        state.s = wrapS(state.s + 90); E.advance(1.2);
        state.s = wrapS(t.s); state.lat = t.lat; state.speed = 0; E.advance(1.6);
        api.action(); E.advance(0.1);
        return { ok: M.legDone, gap: +E.wrapDelta(state.s, bs).toFixed(2), bonus: towBonus };
      },
    };
    return api;
  };

  // 8. CAMPER — gear load, 40–70 km/h scenic-zone score, awning + campfire deploy at the campsite
  MAKERS.camper = (M, E) => {
    let gear = 0, holding = false, scenic = 0, deployed = false, deployT = 0, inZone = false;
    const camp = at(M.targets[1].s + 3, M.targets[1].lat + 4.2, 0.02);
    const campG = new THREE.Group(); campG.position.set(camp.x, 0.02, camp.z); campG.rotation.y = camp.yaw; campG.visible = false; M.group.add(campG);
    const awning = new THREE.Group(); campG.add(awning);
    const can = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.06, 2.4), smat(0x5a6b4e, { rough: 0.85, metal: 0.05 })); can.position.set(0, 2.25, 1.1); can.rotation.x = 0.12; awning.add(can);
    const poleM = smat(0x9aa0a8, { rough: 0.4, metal: 0.8 });
    for (const sx of [-1.5, 1.5]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.25, 6), poleM); p.position.set(sx, 1.12, 2.2); awning.add(p); }
    const logs = new THREE.Group(); campG.add(logs);
    const logM = smat(0x4a3423, { rough: 0.9, metal: 0.02 });
    for (let i = 0; i < 3; i++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.9, 7), logM); l.rotation.z = Math.PI / 2; l.rotation.y = i * Math.PI / 3; l.position.set(0, 0.12 + i * 0.06, 0); logs.add(l); }
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; const st = new THREE.Mesh(new THREE.IcosahedronGeometry(0.14, 0), smat(0x5d6066, { rough: 0.9 })); st.position.set(Math.cos(a) * 0.5, 0.1, Math.sin(a) * 0.5); logs.add(st); }
    const fxGlowMat = bmat(0xff7a2a, { opacity: 0, additive: true, depthWrite: false, fog: false });
    const fireGlowBall = new THREE.Mesh(new THREE.SphereGeometry(1.0, 12, 8), fxGlowMat); fireGlowBall.position.set(0, 0.55, 0); campG.add(fireGlowBall);
    const firePoolMat = bmat(0xff7a2a, { opacity: 0, additive: true, depthWrite: false, fog: false, side: THREE.DoubleSide });
    const firePool = new THREE.Mesh(new THREE.CircleGeometry(4.6, 20), firePoolMat); firePool.rotation.x = -Math.PI / 2; firePool.position.y = 0.06; campG.add(firePool);
    let fireGlow = 0;
    const api = {
      onLeg(leg) { holding = false; },
      update(dt) {
        const t = M.targets[M.leg]; if (!t) return;
        const ds = E.wrapDelta(state.s, t.s), dlat = state.lat - t.lat; const dist = Math.hypot(ds, dlat);
        const arrived = dist < 14, stopped = Math.abs(state.speed) < 1.2;
        if (M.leg === 0) {
          if (holding && arrived) gear = Math.min(100, gear + dt * 83);
          if (gear >= 100) M.legDone = true;
          ui.setVal('캠핑 장비', `${Math.round(gear)}%`);
          ui.setGauge({ label: '장비 적재', text: `${Math.round(gear)}%`, value: gear / 100, tone: 'cyan' });
          ui.setSub(arrived && gear < 100 ? '캠핑지 출발점 — Q 길게 눌러 장비 적재' : `${t.label} (${Math.round(dist)}m)`);
          ui.setBtn({ label: '장비 적재 (홀드)', mode: arrived && gear < 100 ? 'hold' : 'hide', enabled: arrived, active: holding && arrived });
        } else {
          inZone = M.kmh >= 40 && M.kmh <= 70;
          if (!deployed) {
            if (inZone) scenic = Math.min(100, scenic + dt * 10);
            else if (M.kmh > 70) scenic = Math.max(0, scenic - dt * 6);
            if (arrived && stopped) { /* ready to deploy */ }
            ui.setVal('경관 스코어', `${Math.round(scenic)}`);
            ui.setGauge({ label: '경관 체크 40~70 km/h', text: `${Math.round(M.kmh)} km/h`, value: scenic / 100, tone: inZone ? 'cyan' : 'gold' });
            ui.setSub(arrived ? (stopped ? '캠핑지 도착 — Q 캠프 전개 (어닝·캠프파이어)' : '정차 후 캠프 전개') : (inZone ? '경관 구간 유지 중 — 40~70 km/h' : '속도 40~70 km/h 유지 시 경관 점수 상승'));
            ui.setBtn({ label: '캠프 전개', mode: arrived ? 'press' : 'hide', enabled: arrived && stopped });
          } else {
            deployT = Math.min(1, deployT + dt / 1.2);
            awning.scale.setScalar(0.4 + 0.6 * deployT); awning.position.y = (1 - deployT) * 1.2;
            fireGlow = (8 + Math.sin(M.time * 17) * 3) * deployT; fxGlowMat.opacity = 0.30 * deployT * (0.85 + 0.15 * Math.sin(M.time * 13)); firePoolMat.opacity = 0.24 * deployT * (0.85 + 0.15 * Math.sin(M.time * 11));
            if (deployT >= 1 && Math.random() < 0.7) {
              emit(camp.x + (Math.random() - 0.5) * 0.3, 0.3, camp.z + (Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.3, 1.6 + Math.random(), (Math.random() - 0.5) * 0.3, 0.45 + Math.random() * 0.3, 0.22 + Math.random() * 0.12, 1.0, 0.55, 0.18, 2.0, 1.4, 0.9);
            }
            if (deployT >= 1) M.legDone = true;
          }
        }
      },
      hold(on) { holding = !!on; return true; },
      action() {
        if (M.leg !== 1 || deployed) return false;
        const t = M.targets[1]; const dist = Math.hypot(E.wrapDelta(state.s, t.s), state.lat - t.lat);
        if (dist >= 14 || Math.abs(state.speed) >= 1.2) return false;
        deployed = true; deployT = 0; campG.visible = true; audio.click(520);
        const bonus = Math.round(scenic * 1000);
        M.final = { bonus, penalty: 0, grade: scenic >= 80 ? 'S' : scenic >= 55 ? 'A' : scenic >= 30 ? 'B' : 'C', notes: `경관 스코어 ${Math.round(scenic)} · 어닝·캠프파이어 전개` };
        E.toast(`캠프 전개 완료 — 어닝·캠프파이어 · 경관 +${formatKRW(bonus)}`, 1.8); audio.chime();
        return true;
      },
      state() { return { gear: Math.round(gear), scenic: Math.round(scenic), inZone, deployed, deployT: +deployT.toFixed(2), fireIntensity: +fireGlow.toFixed(1), campVisible: campG.visible }; },
      solve() {
        const t = M.targets[M.leg];
        state.s = wrapS(t.s); state.lat = t.lat; state.speed = 0; state.latVel = 0; E.advance(0.08);
        if (M.leg === 0) { api.hold(true); E.advance(1.4); api.hold(false); E.advance(0.05); return { ok: M.legDone }; }
        for (let i = 0; i < 25; i++) { state.speed = 15; E.advance(0.1); }
        state.speed = 0; E.advance(0.4);
        state.s = wrapS(t.s); state.lat = t.lat; state.speed = 0; E.advance(0.1);
        api.action(); E.advance(1.4);
        return { ok: M.legDone, bonus: M.final && M.final.bonus };
      },
    };
    return api;
  };

  // 9. RENTAL — 4-direction inspection before hand-over + damage-free guarantee (repair cost deducted live)
  MAKERS.rental = (M, E) => {
    const ids = ['front', 'rear', 'left', 'right']; const names = { front: '전면', rear: '후면', left: '좌측', right: '우측' };
    const checks = { front: false, rear: false, left: false, right: false };
    let startHealth = state.health, inspected = false;
    const carrier = makeCarrier(M, 0); const marks = {};
    const pos = { front: [-1.0, 0.55, -2.3], rear: [1.0, 0.55, 2.3], left: [-1.35, 0.55, 0], right: [1.35, 0.55, 0] };
    for (const id of ids) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), bmat(0x333a44, { opacity: 0.55 })); m.position.set(...pos[id]); carrier.add(m); marks[id] = m; }
    const api = {
      onLeg(leg) { if (leg === 1) startHealth = state.health; },
      update(dt) {
        const t = M.targets[M.leg]; if (!t) return;
        const ds = E.wrapDelta(state.s, t.s), dlat = state.lat - t.lat; const dist = Math.hypot(ds, dlat);
        const arrived = dist < 14, stopped = Math.abs(state.speed) < 1.2;
        const pulse = 0.55 + 0.35 * Math.sin(M.time * 6);
        for (const id of ids) { const m = marks[id]; const on = checks[id]; m.material.color.setHex(on ? 0x7fc6c0 : 0x333a44); m.material.opacity = on ? 1 : pulse; }
        if (M.leg === 0) {
          const done = ids.filter((id) => checks[id]).length;
          ui.setVal('차량 점검', `${done} / 4`);
          ui.setGauge({ label: '4방향 무흠결 점검', text: `${done}/4`, value: done / 4, tone: 'cyan' });
          ui.setSub(arrived ? '점검 항목을 눌러 4방향 점검 (Q로 순서대로)' : `렌터카 센터 — 차량 인수 (${Math.round(dist)}m)`);
          ui.setChips(arrived && !inspected ? ids.map((id) => ({ id, label: names[id], done: checks[id] })) : []);
          ui.setBtn({ label: '다음 방향 점검', mode: arrived && !inspected ? 'press' : 'hide', enabled: arrived && !inspected });
        } else {
          const dmg = Math.max(0, startHealth - state.health); const fee = Math.round(dmg * 2500);
          ui.setVal('차량 손상', `${dmg.toFixed(0)}% · 수리비 ${formatKRW(fee)}`);
          ui.setGauge({ label: '무흠결(Damage-Free) 인도', text: `차체 ${Math.round(state.health)}%`, value: state.health / 100, tone: dmg > 0.5 ? 'red' : 'cyan' });
          ui.setChips([]);
          ui.setSub(arrived ? (stopped ? '고객 도착 — Q 차량 인도' : '정차 후 차량 인도') : `고객까지 ${Math.round(dist)}m · 긁히면 수리비 ${formatKRW(fee)} 실시간 차감`);
          ui.setBtn({ label: '차량 인도', mode: arrived ? 'press' : 'hide', enabled: arrived && stopped });
        }
      },
      chip(id) {
        if (M.leg !== 0 || inspected || !(id in checks)) return false;
        const t = M.targets[0]; const dist = Math.hypot(E.wrapDelta(state.s, t.s), state.lat - t.lat);
        if (dist >= 14) return false;
        if (checks[id]) return false;
        checks[id] = true; audio.click(620);
        if (ids.every((k) => checks[k])) { inspected = true; E.toast('4방향 점검 완료 — 무흠결 인도 준비!', 1.5); M.legDone = true; }
        return true;
      },
      action() {
        if (M.leg === 0) {
          const next = ids.find((id) => !checks[id]); if (!next) return false; return api.chip(next);
        }
        const t = M.targets[1]; const dist = Math.hypot(E.wrapDelta(state.s, t.s), state.lat - t.lat);
        if (dist >= 14 || Math.abs(state.speed) >= 1.5) return false;
        const dmg = Math.max(0, startHealth - state.health); const fee = Math.round(dmg * 2500);
        const bonus = dmg < 0.5 ? 90000 : 0;
        M.final = { bonus, penalty: fee, grade: dmg < 0.5 ? 'S' : dmg < 8 ? 'B' : 'C', notes: `무흠결 ${dmg < 0.5 ? '인도 +9만 원' : `손상 ${dmg.toFixed(0)}% 수리비 -${formatKRW(fee)}`}` };
        E.toast(dmg < 0.5 ? `무흠결 인도 완료! +9만 원` : `인도 완료 — 수리비 ${formatKRW(fee)} 차감`, 1.8); audio.chime();
        carrier.visible = false;
        M.legDone = true; return true;
      },
      state() { return { checks: { ...checks }, inspected, startHealth: +startHealth.toFixed(1), health: +state.health.toFixed(1), dmg: +Math.max(0, startHealth - state.health).toFixed(1), fee: Math.round(Math.max(0, startHealth - state.health) * 2500) }; },
      solve() {
        const t = M.targets[M.leg];
        state.s = wrapS(t.s); state.lat = t.lat; state.speed = 0; state.latVel = 0; E.advance(0.08);
        if (M.leg === 0) { for (const id of ids) { api.chip(id); E.advance(0.03); } return { ok: M.legDone, inspected }; }
        api.action(); E.advance(0.08);
        return { ok: M.legDone, bonus: M.final && M.final.bonus, penalty: M.final && M.final.penalty };
      },
    };
    return api;
  };

  // 10. DUMP TRUCK — gravel load gauge + heavy inertia + dump-bed tilt with gravel / dust burst
  MAKERS.dump = (M, E) => {
    let load = 0, holding = false, tilting = false, tilt = 0, tilted = false;
    const carrier = makeCarrier(M, 1.82);
    const mound = new THREE.Mesh(new THREE.SphereGeometry(0.95, 12, 8), smat(0x857b6e, { rough: 1.0, metal: 0.02 }));
    mound.scale.set(0.95, 0.4, 1.55); mound.position.set(0, 0.1, 0.35); carrier.add(mound); mound.visible = false;
    const api = {
      physics() { heavyPhysics(load / 100 * 0.9); },
      onLeg(leg) { holding = false; if (leg === 1) mound.visible = true; },
      update(dt) {
        const t = M.targets[M.leg]; if (!t) return;
        const ds = E.wrapDelta(state.s, t.s), dlat = state.lat - t.lat; const dist = Math.hypot(ds, dlat);
        const arrived = dist < 14, stopped = Math.abs(state.speed) < 1.2;
        if (M.leg === 0) {
          if (holding && arrived) { load = Math.min(100, load + dt * 45); mound.visible = load > 1; const s = 0.35 + 0.65 * (load / 100); mound.scale.set(0.95 * s, 0.4 * s, 1.55 * s); }
          if (load >= 100) M.legDone = true;
          ui.setVal('자갈 적재', `${Math.round(load)}%`);
          ui.setGauge({ label: '적재 게이지', text: `${Math.round(load)}%`, value: load / 100, tone: 'cyan' });
          ui.setSub(arrived && load < 100 ? '채석장 도착 — Q 길게 눌러 자갈 적재' : `${t.label} (${Math.round(dist)}m)`);
          ui.setBtn({ label: '자갈 적재 (홀드)', mode: arrived && load < 100 ? 'hold' : 'hide', enabled: arrived, active: holding && arrived });
        } else {
          if (tilting && !tilted) {
            tilt = Math.min(100, tilt + dt * 62.5);
            mound.rotation.x = (tilt / 100) * 1.05; mound.position.z = 0.35 + (tilt / 100) * 1.1; mound.position.y = 0.1 - (tilt / 100) * 0.35;
            const cp = at(state.s - 2.4, state.lat, 1.3);
            for (let i = 0; i < 3; i++) emit(cp.x + (Math.random() - 0.5) * 1.2, cp.y + Math.random() * 0.4, cp.z + (Math.random() - 0.5) * 1.2, (Math.random() - 0.5) * 1.5 - Math.sin(cp.yaw) * 2.5, -0.5 + Math.random() * 1.5, (Math.random() - 0.5) * 1.5 - Math.cos(cp.yaw) * 2.5, 0.7 + Math.random() * 0.4, 0.16 + Math.random() * 0.1, 0.52, 0.47, 0.4, 2.2, 1.2, 0.9);
            if (tilt >= 100) { tilted = true; mound.visible = false; E.toast('덤프 베드 틸트 완료 — 자갈 하차!', 1.6); audio.chime(); M.legDone = true; }
          }
          ui.setVal('베드 틸트', `${Math.round(tilt)}%`);
          ui.setGauge({ label: '덤프 하차', text: `${Math.round(tilt)}%`, value: tilt / 100, tone: 'gold' });
          ui.setSub(arrived ? (stopped ? (tilting ? '베드 틸트 중…' : '공사 현장 도착 — Q 덤프 베드 틸트') : '정차 후 틸트') : `공사 현장 ${Math.round(dist)}m · 적재 ${Math.round(load)}%`);
          ui.setBtn({ label: '덤프 베드 틸트', mode: arrived && !tilting ? 'press' : 'hide', enabled: arrived && stopped });
        }
      },
      hold(on) { holding = !!on; return true; },
      action() {
        if (M.leg !== 1 || tilting) return false;
        const t = M.targets[1]; const dist = Math.hypot(E.wrapDelta(state.s, t.s), state.lat - t.lat);
        if (dist >= 14 || Math.abs(state.speed) >= 1.2) return false;
        tilting = true; audio.click(380);
        return true;
      },
      state() { return { load: Math.round(load), tilting, tilt: Math.round(tilt), tilted, moundVisible: mound.visible, tiltRad: +mound.rotation.x.toFixed(3) }; },
      solve() {
        const t = M.targets[M.leg];
        state.s = wrapS(t.s); state.lat = t.lat; state.speed = 0; state.latVel = 0; E.advance(0.08);
        if (M.leg === 0) { api.hold(true); E.advance(2.4); api.hold(false); E.advance(0.05); return { ok: M.legDone, load }; }
        api.action(); E.advance(1.9); E.advance(0.05);
        return { ok: M.legDone, tilt };
      },
    };
    return api;
  };

  // 11. POLICE — speed radar scan on a moving violator → close in and flash the lights to issue a ticket (x3)
  MAKERS.police = (M, E) => {
    let viol = null, scan = 0, scanned = false, caught = false, tickets = 0, copSirenT = 0, lastViol = null;
    const markerM = bmat(0xff3a2a);
    function spawnViolator(leg) {
      if (viol) { viol.g.visible = false; }
      const t = M.targets[leg]; const s0 = wrapS(t.s + 60);
      const g = makeBoxCar(leg % 2 ? 0x4a2a2e : 0x2e3440, 0x15171c, { rough: 0.4 });
      const p = at(s0, 1.9, 0.02); g.position.set(p.x, 0.02, p.z); g.rotation.y = p.yaw;
      const mk = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), markerM); mk.position.set(0, 2.75, 0); g.add(mk);
      const r = addRing(g, 0, 0, 0.05, 2.4, 2.65, 0xff3a2a, 0.8);
      M.group.add(g);
      viol = { g, mk, ring: r, s: s0, lat: 1.9, v: 14, caught: false };
    }
    spawnViolator(0);
    const api = {
      onLeg(leg) { scan = 0; scanned = false; caught = false; lastViol = viol; spawnViolator(leg); },
      update(dt) {
        const t = M.targets[M.leg]; if (!t || !viol) return;
        const gap = E.wrapDelta(viol.s, state.s);
        if (viol.caught) { viol.v = Math.max(0, viol.v - 30 * dt); viol.lat += (4.7 - viol.lat) * Math.min(1, dt * 1.6); }
        else { viol.v = gap > 150 ? 8 : gap < 30 ? 24 : 14; viol.lat += (1.9 + Math.sin(M.time * 0.7) * 0.35 - viol.lat) * Math.min(1, dt * 2); }
        viol.s = wrapS(viol.s + viol.v * dt);
        const p = at(viol.s, viol.lat, 0.02); viol.g.position.set(p.x, 0.02, p.z); viol.g.rotation.y = p.yaw;
        viol.ring.rotation.z += dt * 1.5; viol.mk.rotation.y = M.time * 3; viol.mk.position.y = 2.7 + Math.sin(M.time * 4) * 0.15;
        viol.ring.material.color.setHex(viol.caught ? 0x58c8ff : 0xff3a2a); markerM.color.setHex(viol.caught ? 0x58c8ff : 0xff3a2a);
        const dist = Math.abs(gap);
        if (!scanned && !viol.caught && dist < 70 && Math.abs(state.speed) > 4) {
          scan = Math.min(100, scan + dt * 45);
          if (scan >= 100) { scanned = true; E.toast('레이더 스캔 완료 — 위반 차량 포착! 근접해 정지 신호', 1.7); audio.click(680); }
        }
        if (copSirenT > 0) { copSirenT -= dt; if (copSirenT <= 0) state.jobSiren = false; }
        const canStop = scanned && !viol.caught && dist < 14;
        ui.setVal('과속 단속', viol.caught ? `딱지 ${tickets}/3 발부` : scanned ? '위반 차량 포착' : `스캔 ${Math.round(scan)}%`);
        ui.setGauge({ label: '레이더 스캔', text: scanned ? 'LOCK-ON' : `${Math.round(scan)}%`, value: scanned ? 1 : scan / 100, tone: scanned ? 'cyan' : 'gold' });
        ui.setSub(viol.caught ? '딱지 발부 완료 — 다음 순찰 구간으로' : !scanned ? `위반 차량 탐지 ${dist.toFixed(0)}m — 70m 안에서 스캔` : `포착! 14m 안에서 정지 신호 필요 (${dist.toFixed(0)}m)`);
        ui.setBtn({ label: '정지 신호 · 딱지 발부', mode: canStop ? 'press' : 'hide', enabled: canStop });
      },
      action() {
        if (!viol || viol.caught) return false;
        if (!scanned) { E.toast('레이더 스캔 중… 위반 차량에 70m 안으로 접근하세요', 1.3); return false; }
        const dist = Math.abs(E.wrapDelta(viol.s, state.s));
        if (dist >= 14) { E.toast('위반 차량에 더 가까이', 1.2); return false; }
        viol.caught = true; caught = true; tickets++; copSirenT = 1.3; state.jobSiren = true; audio.click(720);
        E.toast(`정지 신호 — 딱지 발부 (${tickets}/3)`, 1.6);
        if (M.leg === M.targets.length - 1) M.final = { bonus: tickets * 30000, penalty: 0, grade: tickets >= 3 ? 'S' : 'A', notes: `과속 단속 ${tickets}건 · 딱지 발부 (+${formatKRW(tickets * 30000)})` };
        M.legDone = true; return true;
      },
      dispose() { state.jobSiren = false; },
      state() { return { tickets, scan: Math.round(scan), scanned, caught, violS: viol ? Math.round(viol.s) : -1, violV: viol ? +viol.v.toFixed(1) : 0, gap: viol ? Math.round(E.wrapDelta(viol.s, state.s)) : 0, violCaught: !!(viol && viol.caught) }; },
      solve() {
        const t = M.targets[M.leg];
        state.s = wrapS(t.s); state.lat = 1.9; state.speed = 0; state.latVel = 0; E.advance(0.08);
        // approach: stay in radar range while driving so the scan fills
        let g = 0; while (!scanned && g++ < 80) { state.s = wrapS(viol.s - 40); state.lat = 1.9; state.speed = 12; E.advance(0.1); }
        state.s = wrapS(viol.s - 8); state.lat = viol.lat; state.speed = 6; E.advance(0.05);
        api.action(); E.advance(0.15);
        return { ok: M.legDone, tickets, scanned };
      },
    };
    return api;
  };

  // 12. HIGHWAY CHASE — a real moving suspect AI car; block it side-by-side to fill the PIT gauge and stop it
  MAKERS.chase = (M, E) => {
    const t0 = M.targets[0]; const sus = { s: wrapS(t0.s + 40), lat: 1.5, v: 20 };
    const g = makeBoxCar(0x2c3038, 0x121418, { rough: 0.35, metal: 0.65 });
    const mk = new THREE.Mesh(new THREE.OctahedronGeometry(0.4, 0), bmat(0xff5a5a)); mk.position.set(0, 2.7, 0); g.add(mk);
    const ring = addRing(g, 0, 0, 0.05, 2.4, 2.65, 0xff5a5a, 0.8);
    const barR = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.12, 0.24), bmat(0xff2a1a)); barR.position.set(-0.28, 1.5, -0.1); g.add(barR);
    const barB = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.12, 0.24), bmat(0x2a5cff)); barB.position.set(0.28, 1.5, -0.1); g.add(barB);
    M.group.add(g);
    let block = 0, caught = false, stopped = false;
    const api = {
      onLeg(leg) { block = 0; caught = false; stopped = false; M.legTime = 0; },
      update(dt) {
        const gap = E.wrapDelta(sus.s, state.s);
        if (!caught) {
          const targetV = Math.max(8, Math.min(40, 24 + (gap - 12) * 0.45));
          sus.v += (targetV - sus.v) * Math.min(1, dt * 1.4);
          sus.lat = 1.5 + Math.sin(M.time * 0.9) * 1.3;
          sus.s = wrapS(sus.s + sus.v * dt);
          const t = M.targets[M.leg];
          if (M.leg === 0) {
            if (Math.abs(gap) < 18) { M.legDone = true; E.toast('도주 차량 발견 — 나란히 붙어 측면 차단!', 1.6); audio.click(620); }
          } else {
            const near = gap > -5 && gap < 14 && Math.abs(state.lat - sus.lat) < 3.3 && Math.abs(state.speed) > 12;
            block = near ? Math.min(100, block + dt * 36) : Math.max(0, block - dt * 14);
            if (near && Math.random() < 0.5) { const p = at(sus.s - 1.8, sus.lat, 0.6); E.sparks(p.x, p.y, p.z, 2, 0.6); }
            if (block >= 100 && !caught) { caught = true; E.toast('차단 성공 — 도주 차량 강제 정차!', 1.8); audio.chime(); }
          }
        } else {
          sus.v = Math.max(0, sus.v - 26 * dt);
          sus.s = wrapS(sus.s + sus.v * dt);
          if (sus.v < 0.4 && !stopped) { stopped = true; if (Math.random() < 0.6) { const p = at(sus.s, sus.lat, 0.8); emit(p.x, p.y, p.z, (Math.random() - 0.5) * 2, 1 + Math.random(), (Math.random() - 0.5) * 2, 0.9, 0.4, 0.5, 0.52, 0.56, 2.2, 1.4, 0.7); } if (M.leg === 1) { M.final = { bonus: 120000, penalty: 0, grade: M.legTime <= 34 ? 'S' : M.legTime <= 48 ? 'A' : 'B', notes: `측면 차단 체포 · ${M.legTime.toFixed(1)}초` }; M.legDone = true; } }
          else if (M.leg === 1) { const p = at(sus.s, sus.lat, 0.6); emit(p.x, p.y, p.z, (Math.random() - 0.5), 0.6, (Math.random() - 0.5), 0.8, 0.45, 0.35, 0.36, 0.4, 2.2, 1.4, 0.8); }
        }
        const p = at(sus.s, sus.lat, 0.02); g.position.set(p.x, 0.02, p.z); g.rotation.y = p.yaw + (caught ? 0 : Math.sin(M.time * 0.9) * 0.06);
        ring.rotation.z += dt * 1.5; mk.rotation.y = M.time * 3;
        const blink = Math.floor(M.time * 6) % 2 === 0; barR.visible = blink; barB.visible = !blink;
        const dist = Math.abs(gap);
        ui.setVal('도주 차량 추격', caught ? (stopped ? '체포 완료' : '강제 정차 중…') : M.leg === 0 ? `발견 ${dist.toFixed(0)}m` : `차단 ${Math.round(block)}%`);
        ui.setGauge({ label: M.leg === 0 ? '도주 차량 접근' : '측면 차단(PIT) 게이지', text: M.leg === 0 ? `${dist.toFixed(0)} m · 도주 ${(sus.v * 3.6).toFixed(0)} km/h` : `${Math.round(block)}%`, value: M.leg === 0 ? Math.max(0, 1 - dist / 120) : block / 100, tone: M.leg === 0 ? 'gold' : block > 60 ? 'cyan' : 'red' });
        ui.setSub(caught ? '도주 차량 정지 — 체포 완료' : M.leg === 0 ? '도주 차량과 18m 이내로 접근' : '나란히 붙어(±3m) 측면 차단 유지 — 게이지 100%');
        ui.setBtn({ mode: 'hide' });
      },
      state() { return { block: Math.round(block), caught, stopped, susS: Math.round(sus.s), susV: +sus.v.toFixed(1), susLat: +sus.lat.toFixed(2), gap: Math.round(E.wrapDelta(sus.s, state.s)), suspectPos: g.position.toArray().map((x) => +x.toFixed(1)) }; },
      solve() {
        if (M.leg === 0) {
          state.s = wrapS(sus.s - 10); state.lat = sus.lat; state.speed = 20; state.latVel = 0; E.advance(0.1);
          return { ok: M.legDone, susV: +sus.v.toFixed(1) };
        }
        for (let i = 0; i < 90 && !M.legDone; i++) {
          state.s = wrapS(sus.s - 8); state.lat = sus.lat; state.speed = 26; state.latVel = 0; E.advance(0.06);
        }
        E.advance(1.6);
        return { ok: M.legDone, caught, block };
      },
    };
    return api;
  };

  // 13. PARAMEDIC — golden hour + patient vitals (rough driving decays it) + siren toggle (traffic yields) + ER handover
  MAKERS.paramedic = (M, E) => {
    const GOLDEN = 70; let vitals = 100, onboard = false, sirenOn = false, lastHitT = -9, yielded = [];
    const pt = at(M.targets[0].s, M.targets[0].lat + 1.8, 0.02);
    const patient = makePerson(0xb9c2cc, 0x2a3340, 0xd8a986, 1.0); patient.position.set(pt.x, 0.02, pt.z); patient.rotation.y = pt.yaw + Math.PI * 0.5; patient.rotation.z = Math.PI / 2 * 0; M.group.add(patient);
    const er = at(M.targets[1].s, M.targets[1].lat + 3.2, 0.02); const erG = new THREE.Group(); erG.position.set(er.x, 0, er.z);
    const erPole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.2, 8), smat(0x2a3038, { rough: 0.5, metal: 0.7 })); erPole.position.y = 1.6; erG.add(erPole);
    const erSign = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.42, 0.12), smat(0x3a1414, { rough: 0.4, emissive: 0xff2a2a, ei: 1.4 })); erSign.position.y = 3.0; erG.add(erSign);
    const erGlowMat = bmat(0xff3a3a, { opacity: 0.32, additive: true, depthWrite: false, fog: false });
    const erGlow = new THREE.Mesh(new THREE.SphereGeometry(1.5, 12, 8), erGlowMat); erGlow.position.set(0, 2.7, 0); erG.add(erGlow); M.group.add(erG);
    const api = {
      onLeg(leg) { lastHitT = M.time; },
      onCollide() { if (onboard) { vitals = Math.max(0, vitals - 15); lastHitT = M.time; } },
      update(dt) {
        const t = M.targets[M.leg]; if (!t) return;
        const ds = E.wrapDelta(state.s, t.s), dlat = state.lat - t.lat; const dist = Math.hypot(ds, dlat);
        const arrived = dist < 14, stopped = Math.abs(state.speed) < 1.5;
        const golden = Math.max(0, GOLDEN - M.time);
        if (onboard) {
          vitals = Math.max(0, vitals - dt * 0.35);
          if (M.harshBrake) { vitals = Math.max(0, vitals - 6); lastHitT = M.time; }
          if (M.harshCorner) { vitals = Math.max(0, vitals - 4); lastHitT = M.time; }
          if (M.harshAccel) { vitals = Math.max(0, vitals - 2); lastHitT = M.time; }
          if (M.time - lastHitT > 1.5) vitals = Math.min(100, vitals + dt * 0.14);
        }
        state.jobSiren = sirenOn;
        // traffic yields to the siren: slow down & drift to the shoulder
        for (const c of E.getTraffic()) {
          if (!c.active) continue;
          const d = E.wrapDelta(c.s, state.s);
          if (sirenOn && d > 1 && d < 65) {
            if (c.__jobV == null) c.__jobV = c.v;
            c.v = Math.min(c.v, c.__jobV * 0.3); c.__jobY = true;
          } else if (c.__jobY) { if (c.__jobV != null) c.v = c.__jobV; c.__jobV = null; c.__jobY = false; }
        }
        const chips = [{ id: 'siren', label: `사이렌 ${sirenOn ? 'ON' : 'OFF'}`, on: sirenOn }];
        ui.setVal(onboard ? '환자 바이탈' : '긴급 출동', `${Math.round(vitals)}%`);
        ui.setGauge({ label: `골든타임 ${golden.toFixed(0)}초 · 바이탈`, text: `${Math.round(vitals)}%`, value: vitals / 100, tone: vitals < 40 ? 'red' : vitals < 70 ? 'gold' : 'cyan' });
        ui.setChips(onboard && !arrived ? chips : []);
        if (M.leg === 0) {
          ui.setSub(arrived ? '현장 도착 — Q 환자 인수' : `긴급 출동 지점 ${Math.round(dist)}m · 골든타임 ${golden.toFixed(0)}초`);
          ui.setBtn({ label: '환자 인수', mode: arrived ? 'press' : 'hide', enabled: arrived && stopped });
        } else {
          ui.setSub(arrived ? (stopped ? '병원 응급실 도착 — Q 인계' : '정차 후 응급실 인계') : `병원 응급실 ${Math.round(dist)}m · 사이렌 ON 시 주변 차량 양보`);
          ui.setBtn({ label: '응급실 인계', mode: arrived ? 'press' : 'hide', enabled: arrived && stopped });
        }
      },
      chip(id) { if (id !== 'siren') return false; sirenOn = !sirenOn; state.jobSiren = sirenOn; E.setSiren(sirenOn); audio.click(sirenOn ? 720 : 380); E.toast(`사이렌 ${sirenOn ? 'ON — 주변 차량 양보' : 'OFF'}`, 1.2); return true; },
      action() {
        const t = M.targets[M.leg];
        const dist = Math.hypot(E.wrapDelta(state.s, t.s), state.lat - t.lat);
        if (dist >= 14 || Math.abs(state.speed) >= 1.5) return false;
        if (M.leg === 0) { onboard = true; patient.visible = false; E.toast('환자 인수 — 병원으로 긴급 이송!', 1.6); audio.click(620); M.legDone = true; return true; }
        const golden = Math.max(0, GOLDEN - M.time);
        const bonus = (vitals >= 70 ? 120000 : vitals >= 40 ? 60000 : 0) + (golden > 10 ? 60000 : 0);
        const penalty = vitals < 40 ? 40000 : 0;
        M.final = { bonus, penalty, grade: vitals >= 85 ? 'S' : vitals >= 70 ? 'A' : vitals >= 40 ? 'B' : 'C', notes: `바이탈 ${Math.round(vitals)}% · 골든타임 ${golden.toFixed(0)}초 남음` };
        sirenOn = false; state.jobSiren = false; E.setSiren(false);
        E.toast(`응급실 인계 완료 — 바이탈 ${Math.round(vitals)}%`, 1.8); audio.chime();
        M.legDone = true; return true;
      },
      dispose() { state.jobSiren = false; for (const c of E.getTraffic()) { if (c.__jobY) { if (c.__jobV != null) c.v = c.__jobV; c.__jobV = null; c.__jobY = false; } } },
      state() { return { vitals: Math.round(vitals), onboard, sirenOn, golden: +Math.max(0, GOLDEN - M.time).toFixed(1), patientVisible: patient.visible, erGlow: +erGlowMat.opacity.toFixed(2) }; },
      solve() {
        const t = M.targets[M.leg];
        state.s = wrapS(t.s); state.lat = t.lat; state.speed = 0; state.latVel = 0; E.advance(0.08);
        if (M.leg === 0) { api.action(); E.advance(0.08); return { ok: M.legDone }; }
        api.action(); E.advance(0.08);
        return { ok: M.legDone, bonus: M.final && M.final.bonus };
      },
    };
    return api;
  };

  // 14. FIRE — a real 3D blaze (flames + smoke + red light) on a wreck; hold the water cannon to put it out
  MAKERS.fire = (M, E) => {
    const t = M.targets[0]; const fp = at(t.s, t.lat - 1.2, 0.02);
    let hp = 100, holding = false, out = false, nozzleAcc = 0, inRange = false;
    const wreck = makeBoxCar(0x1a1512, 0x0b0a09, { rough: 0.95, metal: 0.15 }); wreck.position.set(fp.x, 0.02, fp.z); wreck.rotation.y = fp.yaw; M.group.add(wreck);
    const flameMat = bmat(0xff7a1a, { opacity: 0.85, additive: true, side: THREE.DoubleSide });
    const flameMat2 = bmat(0xffd36a, { opacity: 0.9, additive: true, side: THREE.DoubleSide });
    const flames = [];
    const fpos = [[0, 1.5, -1.15, 1.15, 2.0], [0.4, 1.45, -0.35, 1.3, 2.5], [-0.35, 1.4, 0.5, 1.25, 2.2], [0.1, 1.55, 1.25, 1.2, 1.9], [0, 1.6, 0.1, 0.9, 2.9]];
    for (let i = 0; i < fpos.length; i++) {
      const c = new THREE.Mesh(new THREE.ConeGeometry(0.62 * fpos[i][3], fpos[i][4] * 1.25, 8, 1, true), i === 4 ? flameMat2 : (i % 2 ? flameMat2 : flameMat));
      c.position.set(fpos[i][0], fpos[i][1], fpos[i][2]); c.rotation.x = -0.08 * i; wreck.add(c); flames.push(c);
    }
    const glowMat = bmat(0xff5a1a, { opacity: 0.3, additive: true, depthWrite: false, fog: false });
    const glowBall = new THREE.Mesh(new THREE.SphereGeometry(1.7, 14, 10), glowMat); glowBall.position.set(fp.x, 1.9, fp.z); M.group.add(glowBall);
    const poolMat = bmat(0xff6a2a, { opacity: 0.25, additive: true, depthWrite: false, fog: false, side: THREE.DoubleSide });
    const pool = new THREE.Mesh(new THREE.CircleGeometry(5.2, 24), poolMat); pool.rotation.x = -Math.PI / 2; pool.position.set(fp.x, 0.07, fp.z); M.group.add(pool);
    let fireGlow = 40;
    const glow = addRing(M.group, fp.x, fp.z, 0.08, 1.4, 2.2, 0xff5a1a, 0.55);
    const api = {
      onLeg() {},
      update(dt) {
        const dist = Math.hypot(E.wrapDelta(state.s, t.s), state.lat - t.lat); inRange = dist < 26;
        if (!out) {
          const flick = 0.85 + Math.sin(M.time * 23) * 0.12 + Math.sin(M.time * 37) * 0.06;
          for (let i = 0; i < flames.length; i++) { const c = flames[i]; const sc = 0.5 + 0.5 * (hp / 100); c.scale.set(sc * (0.9 + 0.15 * Math.sin(M.time * 19 + i)), sc * (0.95 + 0.25 * flick), sc); c.rotation.y = M.time * (1.3 + i * 0.2); }
          fireGlow = (10 + 30 * (hp / 100)) * flick;
          glowMat.opacity = Math.min(0.36, 0.05 + 0.2 * (hp / 100)) * flick;
          poolMat.opacity = Math.min(0.26, 0.04 + 0.16 * (hp / 100)) * flick;
          glowBall.scale.setScalar(0.7 + 0.5 * (hp / 100) + 0.06 * Math.sin(M.time * 21));
          glow.material.opacity = 0.25 + 0.3 * (hp / 100);
          if (Math.random() < 0.75) { const a = Math.random() * 6.28, r = Math.random() * 0.9; emit(fp.x + Math.cos(a) * r, 1.2 + Math.random() * 1.2, fp.z + Math.sin(a) * r, (Math.random() - 0.5) * 0.5, 1.6 + Math.random() * 1.4, (Math.random() - 0.5) * 0.5, 0.45 + Math.random() * 0.3, 0.3 + Math.random() * 0.2, 1.0, 0.48 + Math.random() * 0.2, 0.12, 1.6, 1.3, 0.85); }
          if (Math.random() < 0.35) emit(fp.x + (Math.random() - 0.5) * 0.8, 2.4, fp.z + (Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 0.6, 2.2 + Math.random(), (Math.random() - 0.5) * 0.6, 1.6 + Math.random() * 0.6, 0.55, 0.16, 0.16, 0.17, 2.6, 1.3, 0.55);
          if (holding && inRange) {
            hp = Math.max(0, hp - dt * 24 * (dist < 20 ? 1 : 0.6));
            nozzleAcc += dt * 110;
            const cp = at(state.s, state.lat, 0.95); const n = at(state.s + 2.5, state.lat, 0.95);   // water leaves the front bumper
            const dx = fp.x - n.x, dz = fp.z - n.z; const dl = Math.hypot(dx, dz) || 1;
            while (nozzleAcc >= 1) {
              nozzleAcc -= 1;
              emit(n.x + (Math.random() - 0.5) * 0.2, n.y + (Math.random() - 0.5) * 0.22, n.z + (Math.random() - 0.5) * 0.2, dx / dl * 30 + (Math.random() - 0.5) * 3.2, 2.0 + Math.random() * 1.8, dz / dl * 30 + (Math.random() - 0.5) * 3.2, Math.min(0.9, dl / 30), 0.34 + Math.random() * 0.18, 0.26, 0.62, 1.0, 1.5, 1.0, 0.95);
            }
            if (Math.random() < 0.7) emit(fp.x + (Math.random() - 0.5) * 1.2, 1.4 + Math.random() * 0.8, fp.z + (Math.random() - 0.5) * 1.2, (Math.random() - 0.5) * 0.8, 1.8 + Math.random(), (Math.random() - 0.5) * 0.8, 0.9 + Math.random() * 0.4, 0.42 + Math.random() * 0.2, 0.55, 0.68, 0.8, 2.4, 1.3, 0.6);
            if (hp <= 0) { out = true; for (const c of flames) c.visible = false; glowBall.visible = false; poolMat.opacity = 0.05; fireGlow = 0; glow.material.opacity = 0.12; E.toast('화재 진압 완료!', 1.6); audio.chime();
              M.final = { bonus: 80000, penalty: 0, grade: 'S', notes: '화재 잔존 0% · 물대포 진압' }; M.legDone = true; }
          }
        } else { fireGlow = 0; }
        ui.setVal('화재 잔존율', `${Math.round(hp)}%`);
        ui.setGauge({ label: '진압 게이지', text: out ? '진압 완료' : `${Math.round(100 - hp)}%`, value: (100 - hp) / 100, tone: out ? 'cyan' : 'red' });
        ui.setSub(out ? '화재 진압 완료 — 수증기·잔불 정리' : (inRange ? '물대포 홀드(Q) — 불길을 향해 분사' : `화재 현장 ${Math.round(dist)}m · 접근 필요`));
        ui.setBtn({ label: out ? '진압 완료' : '물대포 분사 (홀드)', mode: !out && inRange ? 'hold' : 'hide', enabled: !out && inRange, active: holding && inRange && !out });
      },
      hold(on) { holding = !!on; if (holding && !inRange) E.toast('화재 현장에 더 가까이', 1.1); return true; },
      state() { return { fireHP: Math.round(hp), out, holding, inRange, flamesVisible: flames.filter((c) => c.visible).length, fireLight: +fireGlow.toFixed(1), glowOpacity: +glowMat.opacity.toFixed(2), flameScale: +flames[0].scale.y.toFixed(2) }; },
      solve() {
        state.s = wrapS(t.s); state.lat = t.lat; state.speed = 0; state.latVel = 0; E.advance(0.1);
        api.hold(true); E.advance(4.6); api.hold(false); E.advance(0.1);
        return { ok: M.legDone, fireHP: Math.round(hp) };
      },
    };
    return api;
  };

  // 15. CLEANER — 9 road-side trash piles / bins across 3 areas; hold to collect & compact
  MAKERS.cleaner = (M, E) => {
    const piles = []; let holding = false, pileProg = 0, candidate = null, collected = 0;
    const fracs = [-72, -12, 58];
    for (let k = 0; k < 3; k++) for (let i = 0; i < 3; i++) {
      const t = M.targets[k]; const s = wrapS(t.s + fracs[i]); const lat = 4.7 - i * 0.45;
      const p = at(s, lat, 0.02); const g = new THREE.Group(); g.position.set(p.x, 0.02, p.z); g.rotation.y = p.yaw;
      const bin = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.3, 0.95, 10), smat(0x2c3a44, { rough: 0.55, metal: 0.4, emissive: 0x0e4652, ei: 0.5 })); bin.position.set(0.55, 0.48, 0); g.add(bin);
      for (let b = 0; b < 3; b++) { const bag = new THREE.Mesh(new THREE.IcosahedronGeometry(0.36, 0), smat(b % 2 ? 0x39424e : 0x2a313a, { rough: 0.85, metal: 0.05 })); bag.position.set(-0.55 + b * 0.5, 0.3, (b % 2 ? 0.3 : -0.25)); bag.scale.y = 0.85; bag.rotation.y = b; g.add(bag); }
      const ring = addRing(g, 0, 0, 0.05, 1.3, 1.52, 0x5fe0b8, 0.7);
      M.group.add(g);
      piles.push({ leg: k, s, lat, g, ring, cleared: false, anim: -1, x: p.x, z: p.z });
    }
    const api = {
      onLeg() { holding = false; pileProg = 0; },
      update(dt) {
        const t = M.targets[M.leg]; if (!t) return; const dist = Math.hypot(E.wrapDelta(state.s, t.s), state.lat - t.lat);
        let best = null, bestD = 1e9;
        for (const p of piles) {
          if (p.cleared) { if (p.anim >= 0) { p.anim += dt; const k = Math.max(0, 1 - p.anim / 0.35); p.g.scale.setScalar(k); if (p.anim >= 0.35) { p.g.visible = false; p.anim = -1; } } continue; }
          p.ring.rotation.z += dt * 1.4;
          if (p.leg !== M.leg) continue;
          const d = Math.hypot(E.wrapDelta(state.s, p.s), state.lat - p.lat);
          if (d < 6.5 && d < bestD) { best = p; bestD = d; }
        }
        candidate = best;
        const slow = Math.abs(state.speed) < 4;
        if (holding && candidate && slow) {
          pileProg += dt;
          if (pileProg >= 0.75) {
            pileProg = 0; const p = candidate; p.cleared = true; p.anim = 0; collected++; p.ring.visible = false;
            emit(p.x, 0.6, p.z, (Math.random() - 0.5) * 1.6, 1.3 + Math.random(), (Math.random() - 0.5) * 1.6, 0.8, 0.34, 0.42, 0.45, 0.48, 2.2, 1.3, 0.7);
            audio.click(520 + collected * 30); E.toast(`수거 완료 ${collected}/9 — 압착 적재`, 1.1);
            const left = piles.filter((q) => q.leg === M.leg && !q.cleared).length;
            if (left === 0) { if (M.leg === M.targets.length - 1) M.final = { bonus: collected >= 9 ? 60000 : 0, penalty: 0, grade: collected >= 9 ? 'S' : 'A', notes: `쓰레기 ${collected}/9 수거` }; M.legDone = true; E.toast('구간 정비 완료 — 도로 청결!', 1.5); }
          }
        } else if (!holding) pileProg = 0;
        const legLeft = piles.filter((q) => q.leg === M.leg && !q.cleared).length;
        const arrivedT = dist < 12;
        if (arrivedT && legLeft > 0) {
          ui.setSub(`남은 쓰레기 ${legLeft}개 — Q 수거 압착 (또는 Q 구간 마감)`);
          ui.setBtn({ label: `구간 마감 (남은 ${legLeft}개)`, mode: 'press', enabled: true });
        } else if (candidate && slow) {
          ui.setSub('쓰레기 더미 — Q 길게 눌러 수거 압착');
          ui.setBtn({ label: '수거 압착 (홀드)', mode: 'hold', enabled: true, active: holding });
        } else {
          ui.setSub(`정비 구간 ${M.leg + 1}/3 · ${Math.round(dist)}m · 남은 쓰레기 ${legLeft}개`);
          ui.setBtn({ mode: 'hide' });
        }
        ui.setVal('수거 적재율', `${Math.round(collected / 9 * 100)}%`);
        ui.setGauge({ label: '도로 정비', text: `${collected} / 9개 수거`, value: collected / 9, tone: 'cyan' });
      },
      hold(on) { holding = !!on; return true; },
      action() {
        const t = M.targets[M.leg]; const dist = Math.hypot(E.wrapDelta(state.s, t.s), state.lat - t.lat);
        if (dist >= 12) return false; const left = piles.filter((q) => q.leg === M.leg && !q.cleared).length;
        if (left <= 0) return false;
        if (M.leg === M.targets.length - 1) M.final = { bonus: collected >= 9 ? 60000 : 0, penalty: 0, grade: collected >= 9 ? 'S' : 'B', notes: `쓰레기 ${collected}/9 수거 · 미수거 ${left}개` };
        E.toast(`구간 마감 — 남은 쓰레기 ${left}개는 미수거`, 1.4); M.legDone = true; return true;
      },
      state() { return { piles: piles.length, collected, cleanPct: Math.round(collected / 9 * 100), pileProg: +pileProg.toFixed(2), holding, candidate: candidate ? piles.indexOf(candidate) : -1, pilesVisible: piles.filter((p) => !p.cleared).length, pileList: piles.map((p) => ({ leg: p.leg, s: Math.round(p.s), lat: +p.lat.toFixed(2), cleared: p.cleared, visible: p.g.visible })) }; },
      solve() {
        const t = M.targets[M.leg];
        const mine = piles.filter((p) => p.leg === M.leg && !p.cleared);
        for (const p of mine) { state.s = wrapS(p.s); state.lat = p.lat; state.speed = 0; state.latVel = 0; E.advance(0.08); api.hold(true); E.advance(0.85); api.hold(false); E.advance(0.08); }
        E.advance(0.4);
        return { ok: M.legDone, collected };
      },
    };
    return api;
  };

  // 16. SNOWPLOW — 12 real snow drifts on the alpine road; the blade physically clears them with a powder burst
  MAKERS.snowplow = (M, E) => {
    const piles = []; let cleared = 0;
    const fracs = [0.16, 0.32, 0.48, 0.62, 0.77, 0.91], lats = [-1.7, 1.5, -0.5, 1.8, -1.2, 0.4];
    function buildLeg(k) {
      const t = M.targets[k]; const s0 = k === 0 ? M.startS : M.targets[k - 1].s;
      for (let i = 0; i < 6; i++) {
        const s = wrapS(s0 + t.dist * fracs[i]); const lat = lats[i];
        const p = at(s, lat, 0.05); const g = new THREE.Group(); g.position.set(p.x, 0.05, p.z); g.rotation.y = p.yaw;
        const mound = new THREE.Mesh(new THREE.SphereGeometry(1.55, 12, 7), smat(0xdfe9f4, { rough: 0.95, metal: 0.0, emissive: 0x52627a, ei: 0.45 })); mound.scale.set(1, 0.42, 1); mound.position.y = 0.05; g.add(mound);
        const rim = new THREE.Mesh(new THREE.RingGeometry(1.32, 1.82, 20), smat(0x5f7291, { rough: 0.9, metal: 0.0, emissive: 0x2c3d57, ei: 0.7 })); rim.rotation.x = -Math.PI / 2; rim.position.y = 0.02; g.add(rim);
        const pole = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.4, 0.1), smat(0xff8a1a, { rough: 0.5, emissive: 0xff7a1a, ei: 1.0 })); pole.position.set(1.05, 0.7, 0); g.add(pole);
        M.group.add(g);
        piles.push({ leg: k, s, lat, g, mound, cleared: false, anim: -1, x: p.x, z: p.z });
      }
    }
    buildLeg(0); buildLeg(1);
    const api = {
      onLeg(leg) { M.legTime = 0; },
      update(dt) {
        const t = M.targets[M.leg]; if (!t) return; const dist = Math.hypot(E.wrapDelta(state.s, t.s), state.lat - t.lat);
        const sp = Math.abs(state.speed);
        for (const p of piles) {
          if (p.cleared) { if (p.anim >= 0) { p.anim += dt; const k = Math.max(0, 1 - p.anim / 0.32); p.g.scale.setScalar(k); p.g.position.y = 0.05 - (1 - k) * 0.2; if (p.anim >= 0.32) { p.g.visible = false; p.anim = -1; } } continue; }
          if (p.leg !== M.leg) continue;
          const ds = Math.abs(E.wrapDelta(state.s, p.s));
          if (ds < 2.5 && Math.abs(state.lat - p.lat) < 2.7 && sp > 2.5) {
            p.cleared = true; p.anim = 0; cleared++;
            for (let i = 0; i < 14; i++) emit(p.x + (Math.random() - 0.5) * 1.6, 0.35 + Math.random() * 0.4, p.z + (Math.random() - 0.5) * 1.6, (Math.random() - 0.5) * 3.5, 1.2 + Math.random() * 2.6, (Math.random() - 0.5) * 3.5, 0.5 + Math.random() * 0.45, 0.3 + Math.random() * 0.28, 0.95, 0.97, 1.0, 2.4, 1.3, 0.85);
            audio.click(340 + (cleared % 6) * 35); E.toast(`눈더미 제거 ${cleared}/12 — 도로 청결 ${Math.round(cleared / 12 * 100)}%`, 1.0);
            if (cleared >= 12) { if (M.leg === M.targets.length - 1) M.final = { bonus: 100000, penalty: 0, grade: 'S', notes: '도로 청결 100% · 눈더미 12/12 제거' }; M.legDone = true; E.toast('제설 구간 완료!', 1.4); }
            else if (piles.filter((q) => q.leg === M.leg && !q.cleared).length === 0) { M.legDone = true; E.toast('구간 도로 확보 완료!', 1.4); }
          }
        }
        const leftLeg = piles.filter((q) => q.leg === M.leg && !q.cleared).length;
        const arrivedT = dist < 12;
        if (arrivedT && leftLeg > 0) { ui.setSub(`남은 눈더미 ${leftLeg}개 — 되돌아가 밀어내거나 Q로 구간 마감`); ui.setBtn({ label: `구간 마감 (남은 ${leftLeg}개)`, mode: 'press', enabled: true }); }
        else { ui.setSub(leftLeg === 0 ? '도로 확보 — 다음 제설 구간' : `제설 구간 ${M.leg + 1}/2 · 남은 눈더미 ${leftLeg}개 · ${Math.round(dist)}m`); ui.setBtn({ mode: 'hide' }); }
        ui.setVal('도로 청결도', `${Math.round(cleared / 12 * 100)}%`);
        ui.setGauge({ label: '제설 블레이드', text: `${cleared} / 12개 제거`, value: cleared / 12, tone: 'cyan' });
      },
      action() {
        const t = M.targets[M.leg]; if (Math.hypot(E.wrapDelta(state.s, t.s), state.lat - t.lat) >= 12) return false;
        const left = piles.filter((q) => q.leg === M.leg && !q.cleared).length; if (left <= 0) return false;
        if (M.leg === M.targets.length - 1) M.final = { bonus: Math.round(cleared / 12 * 100000), penalty: 0, grade: cleared >= 10 ? 'A' : 'B', notes: `도로 청결 ${Math.round(cleared / 12 * 100)}% · 남은 눈더미 ${left}개` };
        E.toast(`구간 마감 — 남은 눈더미 ${left}개`, 1.3); M.legDone = true; return true;
      },
      state() { return { piles: piles.length, cleared, cleanPct: Math.round(cleared / 12 * 100), pilesLeft: piles.filter((p) => !p.cleared).length, pilesVisible: piles.filter((p) => !p.cleared).length, pileList: piles.map((p) => ({ leg: p.leg, s: Math.round(p.s), lat: +p.lat.toFixed(2), cleared: p.cleared, visible: p.g.visible })) }; },
      solve() {
        const mine = piles.filter((p) => p.leg === M.leg && !p.cleared);
        for (const p of mine) { state.s = wrapS(p.s); state.lat = p.lat; state.speed = 7; state.latVel = 0; E.advance(0.08); }
        state.speed = 0; E.advance(0.45);
        return { ok: M.legDone, cleared };
      },
    };
    return api;
  };

  // 17. COAST GUARD — 3 outposts; hold the search radar to reveal a distress buoy in the sea, then capture the signal
  MAKERS.coastguard = (M, E) => {
    let scanned = false, scan = 0, holding = false, found = false, foundCount = 0, buoys = [], correct = null, beam = null, legG = null;
    function buildLeg(k) {
      if (legG) { disposeObj(legG); }
      legG = new THREE.Group(); M.group.add(legG); buoys = []; scanned = false; scan = 0; found = false; holding = false; beam = null;
      const t = M.targets[k]; const offs = [-50, 12, 58];
      const ci = k % 3;
      for (let i = 0; i < 3; i++) {
        const s = wrapS(t.s + offs[i]); const p = at(s, -24 + (i - 1) * 3, 0.1);
        const g = new THREE.Group(); g.position.set(p.x, 0.1, p.z);
        const b1 = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.5, 0.85, 10), smat(0xd9503f, { rough: 0.5, metal: 0.2, emissive: 0x5a140c, ei: 0.6 })); b1.position.y = 0.42; g.add(b1);
        const b2 = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 0.5, 10), smat(0xf1efe6, { rough: 0.5, metal: 0.2 })); b2.position.y = 1.05; g.add(b2);
        const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.5, 6), smat(0x2a3038, { rough: 0.5, metal: 0.8 })); mast.position.y = 1.95; g.add(mast);
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), bmat(0x4fc3d9)); lamp.position.y = 2.75; g.add(lamp);
        legG.add(g); buoys.push({ s, g, lamp });
      }
      correct = buoys[ci];
      const bp = at(correct.s, -24 + (ci - 1) * 3, 0.1);
      // sonar search ring around the outpost + reveal beam over the correct buoy
      const ringP = at(t.s, t.lat, 0.08); const sr = addRing(legG, ringP.x, ringP.z, 0.08, 4.5, 4.75, 0x4fc3d9, 0.55); sr.visible = false; legG.userData.ring = sr;
      const beamMat = bmat(0x4fc3d9, { opacity: 0.22, additive: true, side: THREE.DoubleSide, depthWrite: false });
      beam = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 36, 14, 1, true), beamMat); beam.position.set(bp.x, 18, bp.z); beam.visible = false; legG.add(beam);
      legG.userData.beam = beam; legG.userData.lamp = correct.lamp;
    }
    buildLeg(0);
    const api = {
      onLeg(leg) { buildLeg(leg); },
      update(dt) {
        const t = M.targets[M.leg]; if (!t) return; const dsT = E.wrapDelta(state.s, t.s), distT = Math.hypot(dsT, state.lat - t.lat);
        const arrivedOutpost = distT < 16; const ring = legG.userData.ring;
        ring.visible = true; ring.rotation.z += dt * 1.6; ring.material.opacity = arrivedOutpost ? 0.45 + 0.3 * Math.sin(M.time * 5) : 0.2;
        if (!scanned) {
          if (holding && arrivedOutpost) { scan += dt * 60; if (scan >= 100) { scanned = true; scan = 100; beam.visible = true; E.toast('조난 신호 포착 — 방위 확인 후 접근!', 1.7); audio.click(680); } }
        } else if (beam) {
          beam.rotation.y += dt * 0.8; beam.material.opacity = 0.2 + 0.12 * Math.sin(M.time * 4); if (correct.lamp.material.color) correct.lamp.material.color.setHex(found ? 0x58ff9a : 0xffc21a);
        }
        if (beam && scanned) beam.visible = true;
        const bp = scanned ? at(correct.s, -24 + ((M.leg % 3) - 1) * 3, 0.1) : null;
        const bdist = bp ? Math.hypot(E.wrapDelta(state.s, correct.s), state.lat - (-24)) : 999; const bds = bp ? E.wrapDelta(correct.s, state.s) : 0;
        const nearBuoy = scanned && !found && Math.abs(bds) < 12 && state.lat < -1.0;
        ui.setVal('수색 레이더', found ? '구조 신호 포착' : scanned ? '신호 탐지' : `스캔 ${Math.round(scan)}%`);
        ui.setGauge({ label: '수색 스캔', text: scanned ? 'SIGNAL LOCK' : `${Math.round(scan)}%`, value: scanned ? 1 : scan / 100, tone: scanned ? 'cyan' : 'gold' });
        ui.setSub(found ? '구조 요청 전송 완료 — 다음 초소' : !scanned ? (arrivedOutpost ? '해안 초소 도착 — Q 길게 눌러 수색 레이더' : `해안 초소 ${M.leg + 1}/3 · ${Math.round(distT)}m`) : (nearBuoy ? '신호 위치 도착 — Q 포착' : `신호 방위: ${bds > 0 ? '전방' : '후방'} ${Math.abs(Math.round(bds))}m · 해안 쪽으로 접근`));
        ui.setBtn({ label: found ? '포착 완료' : scanned ? '구조 신호 포착' : '수색 레이더 (홀드)', mode: found ? 'hide' : scanned ? (nearBuoy ? 'press' : 'hide') : (arrivedOutpost ? 'hold' : 'hide'), enabled: !found, active: holding && arrivedOutpost && !scanned });
      },
      hold(on) { holding = !!on; return true; },
      action() {
        if (!scanned || found) return false;
        const bds = E.wrapDelta(correct.s, state.s);
        if (!(Math.abs(bds) < 12 && state.lat < -1.0)) { E.toast('조난 신호 위치로 해안 쪽 접근하세요', 1.3); return false; }
        found = true; foundCount++; correct.lamp.material.color.setHex(0x58ff9a); beam.material.color.setHex(0x58ff9a);
        E.toast(`구조 신호 포착 (${foundCount}/3) — 구조 요청 전송`, 1.7); audio.chime();
        if (M.leg === M.targets.length - 1) M.final = { bonus: foundCount * 20000, penalty: 0, grade: 'S', notes: `해안 초소 3곳 예찰 · 조난 신호 ${foundCount}건 포착` };
        M.legDone = true; return true;
      },
      dispose() { if (legG) { disposeObj(legG); legG = null; } },
      state() { return { scanned, scan: Math.round(scan), found, foundCount, holding, buoys: buoys.length, beamVisible: !!(beam && beam.visible), buoyS: correct ? Math.round(correct.s) : -1 }; },
      solve() {
        const t = M.targets[M.leg];
        state.s = wrapS(t.s); state.lat = t.lat; state.speed = 0; state.latVel = 0; E.advance(0.1);
        api.hold(true); E.advance(1.8); api.hold(false); E.advance(0.1);
        state.s = wrapS(correct.s); state.lat = -3.5; state.speed = 0; E.advance(0.1);
        api.action(); E.advance(0.1);
        return { ok: M.legDone, scanned, foundCount };
      },
    };
    return api;
  };

  // 18. MECHANIC — timing wrench minigame (tap in the green zone x3) on a smoking broken car; 2 call-outs
  MAKERS.mechanic = (M, E) => {
    let hits = 0, misses = 0, totalMisses = 0, repaired = false, brokenCar = null, steamAcc = 0;
    const bands = [[0.40, 0.56], [0.52, 0.68], [0.34, 0.50]];
    function placeCar(leg) {
      if (brokenCar) disposeObj(brokenCar);
      const t = M.targets[leg]; const p = at(t.s + 1.5, t.lat + 2.2, 0.02);
      brokenCar = makeBoxCar(0x30343c, 0x181b20, { rough: 0.55 }); brokenCar.position.set(p.x, 0.02, p.z); brokenCar.rotation.y = p.yaw; M.group.add(brokenCar);
      hits = 0; misses = 0; repaired = false; M.legTime = 0; steamAcc = 0;
    }
    placeCar(0);
    function needleNow() { const ph = (M.legTime * 0.9) % 1; return ph < 0.5 ? ph * 2 : 2 - ph * 2; }
    const api = {
      onLeg(leg) { placeCar(leg); },
      update(dt) {
        const t = M.targets[M.leg]; if (!t || !brokenCar) return; const dist = Math.hypot(E.wrapDelta(state.s, t.s), state.lat - t.lat);
        const arrived = dist < 14;
        if (!repaired) {
          steamAcc += dt; if (steamAcc > 0.12) { steamAcc = 0; const bp = at(t.s + 1.5, t.lat + 2.2, 1.0); emit(bp.x + (Math.random() - 0.5) * 0.4, 1.1, bp.z + (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.3, 1.2 + Math.random(), (Math.random() - 0.5) * 0.3, 1.0, 0.34, 0.32, 0.33, 0.36, 2.4, 1.3, 0.5); }
        }
        const needle = needleNow(); const band = bands[Math.min(hits, 2)];
        ui.setVal('토크 렌치', `${hits} / 3`);
        ui.setGauge({ label: '수리 진행', text: repaired ? '복구 완료' : `${hits}/3 · 빗나감 ${misses}`, value: hits / 3, tone: repaired ? 'cyan' : 'gold' });
        ui.setChips([]);
        if (arrived && !repaired) { ui.setMini({ on: true, needle, band }); ui.setSub(repaired ? '' : '그린존에서 Q 탭 — 토크 렌치 정확히 3회'); ui.setBtn({ label: '토크 렌치 타격', mode: 'press', enabled: true }); }
        else { ui.setMini(null); ui.setSub(repaired ? '복구 완료 — 다음 출장지' : `출장 점검 ${M.leg + 1}/2 · ${Math.round(dist)}m`); ui.setBtn({ mode: 'hide' }); }
      },
      action() {
        if (repaired) return false;
        const t = M.targets[M.leg]; if (Math.hypot(E.wrapDelta(state.s, t.s), state.lat - t.lat) >= 14) return false;
        const needle = needleNow(); const band = bands[Math.min(hits, 2)];
        if (needle >= band[0] && needle <= band[1]) {
          hits++; audio.click(640 + hits * 50);
          const bp = at(t.s + 1.5, t.lat + 2.2, 0.9); E.sparks(bp.x, bp.y, bp.z, 8, 0.7);
          if (hits >= 3) { repaired = true; E.toast('수리 완료 — 엔진 정상 복구!', 1.6); audio.chime(); if (M.leg === M.targets.length - 1) M.final = { bonus: totalMisses === 0 ? 60000 : 0, penalty: 0, grade: totalMisses === 0 ? 'S' : 'A', notes: `출장 수리 2곳 · 렌치 토크 성공 ${hits}/3 · 빗나감 ${totalMisses}` }; M.legDone = true; }
          else E.toast(`토크 체결 성공 (${hits}/3)`, 1.0);
        } else { misses++; totalMisses++; audio.click(220); E.toast('빗나감 — 타이밍 재시도', 1.0); }
        return true;
      },
      solve() {
        const t = M.targets[M.leg];
        state.s = wrapS(t.s); state.lat = t.lat; state.speed = 0; state.latVel = 0; E.advance(0.08);
        let guard = 0;
        while (!M.legDone && guard++ < 1200) {
          const band = bands[Math.min(hits, 2)]; const n = needleNow();
          if (n >= band[0] + 0.03 && n <= band[1] - 0.02) { api.action(); E.advance(0.01); } else E.advance(0.008);
        }
        return { ok: M.legDone, hits, misses };
      },
      state() { return { hits, misses, totalMisses, repaired, needle: +needleNow().toFixed(3), band: bands[Math.min(hits, 2)].slice(), brokenCar: !!brokenCar }; },
    };
    return api;
  };

  // 19. DEALER — test-drive appeal gauge: 0→100 sprint, 3 s smooth cornering, silent smooth stop; S/A/B/C
  MAKERS.dealer = (M, E) => {
    let appeal = 50, accelDone = false, cornerDone = false, cornerT = 0, cruiseDone = false, lastPen = -9, grade = '', bonus = 0;
    const api = {
      onLeg() { lastPen = M.time; },
      onCollide() { if (M.time - lastPen > 0.8) { appeal = Math.max(0, appeal - 15); lastPen = M.time; } },
      update(dt) {
        const t = M.targets[0]; const dist = Math.hypot(E.wrapDelta(state.s, t.s), state.lat - t.lat);
        const arrived = dist < 14, stopped = Math.abs(state.speed) < 1.2;
        if (M.kmh >= 100 && !accelDone) { accelDone = true; appeal = Math.min(100, appeal + 20); E.toast('0→100 가속 어필 달성! +20', 1.2); audio.click(660); }
        const smoothSteer = Math.abs(state.steerVis) > 0.08 && Math.abs(state.steerVis) < 0.85 && Math.abs(state.latVel) < 4.0;
        if (!cornerDone && M.kmh >= 30 && M.kmh <= 85 && smoothSteer) { cornerT += dt; if (cornerT >= 2.8) { cornerDone = true; appeal = Math.min(100, appeal + 15); E.toast('부드러운 코너 어필 달성! +15', 1.2); audio.click(660); } }
        else if (!cornerDone && !smoothSteer) cornerT = Math.max(0, cornerT - dt * 0.5);
        if (M.time - lastPen > 0.8) {
          if (M.harshBrake) { appeal = Math.max(0, appeal - 10); lastPen = M.time; }
          else if (M.harshAccel) { appeal = Math.max(0, appeal - 6); lastPen = M.time; }
          else if (M.harshCorner) { appeal = Math.max(0, appeal - 8); lastPen = M.time; }
        }
        if (arrived && stopped && !cruiseDone) { if (M.time - M.lastHarshT > 2.5) { cruiseDone = true; appeal = Math.min(100, appeal + 15); E.toast('정숙 정차 어필 달성! +15', 1.2); audio.click(660); } }
        ui.setVal('시승 어필', `${Math.round(appeal)}`);
        ui.setGauge({ label: '고객 어필 게이지', text: `${Math.round(appeal)} / 100`, value: appeal / 100, tone: appeal < 40 ? 'red' : appeal < 70 ? 'gold' : 'cyan' });
        ui.setChips([{ id: 'accel', label: '가속 0→100', done: accelDone }, { id: 'corner', label: '코너 3초', done: cornerDone }, { id: 'stop', label: '정숙 정차', done: cruiseDone }]);
        ui.setSub(arrived ? (stopped ? '고객 도착 — Q 인도' : '정차 후 인도 (정숙 정차 미션)') : `시승 코스 ${Math.round(dist)}m · 급가속·급제동·급코너는 어필 하락`);
        ui.setBtn({ label: '고객 인도', mode: arrived ? 'press' : 'hide', enabled: arrived && stopped });
      },
      action() {
        const t = M.targets[0]; const dist = Math.hypot(E.wrapDelta(state.s, t.s), state.lat - t.lat); if (dist >= 14 || Math.abs(state.speed) >= 1.2) return false;
        grade = appeal >= 90 ? 'S' : appeal >= 75 ? 'A' : appeal >= 60 ? 'B' : 'C';
        bonus = { S: 200000, A: 130000, B: 70000, C: 0 }[grade];
        M.final = { bonus, penalty: 0, grade, notes: `시승 어필 ${Math.round(appeal)} · 등급 ${grade}` };
        E.toast(`시승 인도 완료 — 등급 ${grade} · 보너스 +${formatKRW(bonus)}`, 1.8); audio.chime(); M.legDone = true; return true;
      },
      state() { return { appeal: Math.round(appeal), accelDone, cornerDone, cornerT: +cornerT.toFixed(2), cruiseDone, grade, bonus }; },
      solve() {
        const t = M.targets[0];
        state.s = wrapS(t.s - 260); state.lat = -4; state.speed = 34; state.latVel = 0; E.advance(0.45);
        if (E.setSteer) E.setSteer(0.3); for (let i = 0; i < 34; i++) { state.speed = 12; E.advance(0.1); } if (E.setSteer) E.setSteer(0); E.advance(0.1);
        for (let i = 0; i < 16; i++) { state.speed = Math.max(0, 12 * (1 - (i + 1) / 16)); E.advance(0.1); }
        state.s = wrapS(t.s); state.lat = t.lat; state.speed = 0; E.advance(2.7);
        api.action(); E.advance(0.08);
        return { ok: M.legDone, appeal: Math.round(appeal), grade, bonus };
      },
    };
    return api;
  };

  // 20. BARISTA — espresso extraction timing (pressure needle → stop in the green zone) + hot-delivery temperature
  MAKERS.barista = (M, E) => {
    const GZ = [7.4, 8.6]; let pressure = 0, running = false, overflows = 0, perfects = 0, shots = 0, fails = 0, steamAcc = 0;
    const api = {
      onLeg() { pressure = 0; running = false; },
      update(dt) {
        const t = M.targets[M.leg]; if (!t) return; const dist = Math.hypot(E.wrapDelta(state.s, t.s), state.lat - t.lat);
        const arrived = dist < 14, stopped = Math.abs(state.speed) < 1.5;
        const temp = Math.max(0, 100 - 0.5 * M.time);
        if (arrived && stopped) {
          if (!running && shots <= M.leg) { running = true; pressure = 0; }
          if (running) {
            pressure += dt * 5.0;
            if (pressure >= 10.5) { pressure = 0; overflows++; E.toast('오버 추출 — 압력 리셋', 1.1); audio.click(210); }
          }
        }
        if (running) { steamAcc += dt; if (steamAcc > 0.09) { steamAcc = 0; const cp = at(state.s, state.lat, 1.2); emit(cp.x + (Math.random() - 0.5) * 0.5, 1.15, cp.z + (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.3, 1.0 + Math.random() * 0.6, (Math.random() - 0.5) * 0.3, 0.9, 0.22, 0.9, 0.9, 0.92, 2.4, 1.3, 0.5); } }
        const needle = Math.min(1, pressure / 10.5);
        ui.setVal('에스프레소 압력', `${pressure.toFixed(1)} bar`);
        ui.setGauge({ label: '커피 온도(식기 전 배달)', text: `${Math.round(temp)}%`, value: temp / 100, tone: temp < 40 ? 'red' : temp < 65 ? 'gold' : 'cyan' });
        if (running) { ui.setMini({ on: true, needle, band: [GZ[0] / 10.5, GZ[1] / 10.5] }); ui.setSub('그린존 7.4~8.6 bar — Q 눌러 추출 정지'); ui.setBtn({ label: '추출 정지', mode: 'press', enabled: true }); }
        else { ui.setMini(null); ui.setSub(arrived ? (stopped ? '추출 준비 중…' : '정차 후 추출') : `배달지 ${M.leg + 1}/2 · ${Math.round(dist)}m · 식기 전 배달 온도 ${Math.round(temp)}%`); ui.setBtn({ mode: 'hide' }); }
      },
      action() {
        if (!running) return false;
        if (pressure >= GZ[0] && pressure <= GZ[1]) {
          const perfect = pressure >= 7.8 && pressure <= 8.3; if (perfect) perfects++;
          shots++; running = false; pressure = 0; audio.espresso();
          E.toast(perfect ? '골드 크레마 추출! (퍼펙트)' : '에스프레소 추출 성공', 1.6);
          if (shots >= M.leg + 1) {
            if (M.leg === M.targets.length - 1) {
              const temp = Math.max(0, 100 - 0.5 * M.time);
              const bonus = perfects * 30000 + (temp >= 50 ? 70000 : 0);
              M.final = { bonus, penalty: 0, grade: perfects === shots ? 'S' : 'A', notes: `퍼펙트 ${perfects}/${shots} · 온도 ${Math.round(temp)}%` };
            }
            M.legDone = true;
          }
        } else { fails++; pressure = 0; audio.click(220); E.toast('추출 실패 — 그린존 7.4~8.6 bar에서 정지', 1.3); }
        return true;
      },
      state() { return { pressure: +pressure.toFixed(2), running, overflows, fails, perfects, shots, temp: Math.round(Math.max(0, 100 - 0.5 * M.time)) }; },
      solve() {
        const t = M.targets[M.leg];
        state.s = wrapS(t.s); state.lat = t.lat; state.speed = 0; state.latVel = 0; E.advance(0.15);
        let guard = 0; while (running && guard++ < 200) { if (pressure >= 8.0) { api.action(); break; } E.advance(0.02); }
        E.advance(0.08);
        return { ok: M.legDone, perfects, shots };
      },
    };
    return api;
  };

  // 21. REALTOR — tour 3 real properties from properties.js; check 3 value points, close the deal
  MAKERS.realtor = (M, E) => {
    const ids = ['site', 'light', 'price'], names = { site: '입지', light: '채광', price: '가격' };
    let prop = null, checked = { site: false, light: false, price: false }, totems = [], closed = 0, legPropName = '';
    function buildLeg(leg) {
      for (const tt of totems) disposeObj(tt.g); totems = [];
      const t = M.targets[leg]; const list = E.getProperties(); let best = null, bd = 1e9;
      for (const p of list) { const d = Math.abs(E.wrapDelta(p.s, t.s)); if (d < bd) { bd = d; best = p; } }
      prop = best; checked = { site: false, light: false, price: false }; M.legTime = 0;
      legPropName = prop ? prop.name : '매물';
      const lat = prop ? (prop.latFront >= 0 ? Math.min(8.8, prop.latFront * 0.55) : Math.max(-8.8, prop.latFront * 0.55)) : t.lat;
      for (let i = 0; i < 3; i++) {
        const p = at((prop ? prop.s : t.s) + [-9, 0, 9][i], lat, 0.02);
        const g = new THREE.Group(); g.position.set(p.x, 0.02, p.z);
        const pole = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.4, 0.16), smat(0x1c2028, { rough: 0.45, metal: 0.5, emissive: 0xc8a96a, ei: 0.15 })); pole.position.y = 1.2; g.add(pole);
        const top = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), bmat(0x6a5220)); top.position.y = 2.62; g.add(top);
        M.group.add(g); totems.push({ g, pole, top });
      }
    }
    buildLeg(0);
    const api = {
      onLeg(leg) { buildLeg(leg); },
      update(dt) {
        const t = M.targets[M.leg]; if (!t) return; const ds = E.wrapDelta(state.s, t.s); const dist = Math.hypot(ds, state.lat - t.lat);
        const arrived = dist < 14;
        for (let i = 0; i < 3; i++) { const on = checked[ids[i]]; const tf = totems[i]; if (tf) { tf.pole.material.emissiveIntensity = on ? 2.6 : 0.15; tf.top.material.color.setHex(on ? 0xf2dda8 : 0x6a5220); tf.top.rotation.y += dt * (on ? 3 : 0.6); } }
        const done = ids.filter((id) => checked[id]).length;
        if (arrived) ui.setChips(ids.map((id) => ({ id, label: names[id], done: checked[id] }))); else ui.setChips([]);
        ui.setVal('매물 투어', `${M.leg + 1}/3 · ${legPropName}`);
        ui.setGauge({ label: '가치 포인트', text: `${done} / 3`, value: done / 3, tone: done === 3 ? 'cyan' : 'gold' });
        ui.setSub(arrived ? (done === 3 ? '가치 포인트 3/3 — Q 계약 클로징' : `매물 하이라이트를 체크하세요 (${prop ? prop.templateName : ''} · 시세 ${prop ? formatKRW(prop.price) : '-'})`) : `매물 ${prop ? prop.name : ''} · ${Math.round(dist)}m`);
        ui.setBtn({ label: '계약 클로징', mode: arrived && done === 3 ? 'press' : 'hide', enabled: arrived && done === 3 });
      },
      chip(id) {
        const t = M.targets[M.leg]; if (Math.hypot(E.wrapDelta(state.s, t.s), state.lat - t.lat) >= 14) return false;
        if (!(id in checked) || checked[id]) return false;
        checked[id] = true; audio.click(600); return true;
      },
      action() {
        const t = M.targets[M.leg]; if (Math.hypot(E.wrapDelta(state.s, t.s), state.lat - t.lat) >= 14) return false;
        if (!ids.every((id) => checked[id])) { E.toast('가치 포인트 3개를 먼저 체크하세요', 1.2); return false; }
        closed++; E.toast(`계약 클로징! ${legPropName} — 커미션 +${formatKRW(15000)}`, 1.6); audio.chime();
        if (M.leg === M.targets.length - 1) M.final = { bonus: closed * 15000, penalty: 0, grade: closed === 3 ? 'S' : 'A', notes: `매물 3곳 투어 · 클로징 ${closed}건` };
        M.legDone = true; return true;
      },
      dispose() { for (const tt of totems) disposeObj(tt.g); totems = []; },
      state() { return { propId: prop ? prop.id : null, propName: legPropName, checked: { ...checked }, closed, totems: totems.length }; },
      solve() {
        const t = M.targets[M.leg];
        state.s = wrapS(t.s); state.lat = t.lat; state.speed = 0; state.latVel = 0; E.advance(0.1);
        for (const id of ids) { api.chip(id); E.advance(0.03); }
        api.action(); E.advance(0.08);
        return { ok: M.legDone, closed, prop: legPropName };
      },
    };
    return api;
  };

  // 22. PHOTOGRAPHER — viewfinder framing mode: reticle drifts, line it up on the golden-ratio subject, shutter a real canvas snapshot
  MAKERS.photographer = (M, E) => {
    const SUBJ = [[0.382, 0.382], [0.618, 0.382], [0.382, 0.618]];
    let vfOn = false, subject = { x: 0.382, y: 0.382 }, reticle = { x: 0.5, y: 0.5 }, score = 0, shots = [], marker = null, markerRing = null;
    function buildLeg(leg) {
      if (marker) disposeObj(marker); if (markerRing) disposeObj(markerRing);
      const t = M.targets[leg]; const p = at(t.s, t.lat + 2.5, 3.4);
      marker = new THREE.Mesh(new THREE.OctahedronGeometry(0.7, 0), smat(0xd8c8ff, { rough: 0.25, metal: 0.5, emissive: 0x8f78e0, ei: 1.6 })); marker.position.set(p.x, p.y, p.z); M.group.add(marker);
      markerRing = addRing(M.group, p.x, p.z, 0.08, 2.6, 2.85, 0xd8c8ff, 0.6);
      vfOn = false; subject = { x: SUBJ[leg % 3][0], y: SUBJ[leg % 3][1] }; M.legTime = 0;
    }
    buildLeg(0);
    const api = {
      onLeg(leg) { buildLeg(leg); },
      update(dt) {
        const t = M.targets[M.leg]; if (!t) return; const dist = Math.hypot(E.wrapDelta(state.s, t.s), state.lat - t.lat);
        const arrived = dist < 14 && Math.abs(state.speed) < 1.5;
        if (marker) { marker.rotation.y += dt * 1.4; marker.position.y = 3.4 + Math.sin(M.time * 2.2) * 0.25; }
        if (markerRing) markerRing.rotation.z += dt;
        if (arrived && !vfOn) { vfOn = true; M.legTime = 0; }
        if (vfOn) {
          const k = M.leg; const tt = M.time;
          reticle = { x: 0.5 + 0.34 * Math.sin(tt * 1.9 + k * 1.3), y: 0.5 + 0.28 * Math.sin(tt * 2.7 + k * 0.7 + 1.0) };
          const d = Math.hypot(reticle.x - subject.x, reticle.y - subject.y);
          score = Math.round(Math.max(0, Math.min(1, 1 - d / 0.55)) * 100);
          ui.setViewfinder({ on: true, reticle, subject, score, hot: d < 0.09 });
          ui.setVal('프레이밍 스코어', `${score}`);
          ui.setGauge({ label: '촬영', text: `${shots.length} / 3`, value: shots.length / 3, tone: 'cyan' });
          ui.setSub('십자선을 피사체(황금비율)에 겹쳐 Q 셔터');
          ui.setBtn({ label: '셔터', mode: 'press', enabled: true });
        } else {
          ui.setViewfinder(null);
          ui.setVal('촬영지', `${M.leg + 1}/3 · ${shots.length > 0 ? `${shots[shots.length - 1].score}점` : '대기'}`);
          ui.setGauge({ label: '촬영', text: `${shots.length} / 3`, value: shots.length / 3, tone: 'cyan' });
          ui.setSub(`촬영지 ${M.leg + 1}/3 · ${Math.round(dist)}m — 정차하면 뷰파인더 진입`);
          ui.setBtn({ mode: 'hide' });
        }
      },
      action() {
        if (!vfOn) return false;
        const dataUrl = M.noCapture ? 'data:image/png;base64,' : E.captureCanvas(!!M.lightCap); const bytes = Math.round((dataUrl.length - dataUrl.indexOf(',') - 1) * 0.75);
        shots.push({ score, bytes, png: dataUrl.startsWith('data:image/png') });
        ui.flash(); audio.shutter(); vfOn = false; ui.setViewfinder(null);
        E.toast(`셔터! 프레이밍 ${score}점`, 1.4);
        if (shots.length >= M.leg + 1) {
          if (M.leg === M.targets.length - 1) { const total = shots.reduce((a, b) => a + b.score, 0); M.final = { bonus: Math.round(total * 200), penalty: 0, grade: total >= 250 ? 'S' : total >= 180 ? 'A' : 'B', notes: `프레이밍 ${shots.map((s2) => s2.score).join('/')} · 스냅샷 ${shots[shots.length - 1].bytes}B` }; }
          M.legDone = true;
        }
        return true;
      },
      dispose() { if (marker) { disposeObj(marker); marker = null; } if (markerRing) { disposeObj(markerRing); markerRing = null; } },
      state() { return { vfOn, reticle: { x: +reticle.x.toFixed(3), y: +reticle.y.toFixed(3) }, subject: { ...subject }, score, shots: shots.map((s2) => ({ score: s2.score, bytes: s2.bytes, png: s2.png })), snapshotPng: shots.length ? shots[shots.length - 1].png : false }; },
      solve() {
        const t = M.targets[M.leg];
        state.s = wrapS(t.s); state.lat = t.lat; state.speed = 0; state.latVel = 0; E.advance(0.12);
        let guard = 0; while (vfOn && guard++ < 400) { if (score >= 70) break; E.advance(0.04); }
        M.noCapture = true; api.action(); M.noCapture = false; E.advance(0.08);
        return { ok: M.legDone, score: shots.length ? shots[shots.length - 1].score : 0 };
      },
    };
    return api;
  };

  // 23. FOOD TRUCK — 3-order queue per night market: tap the 3 ingredients in the shown order
  MAKERS.foodtruck = (M, E) => {
    const ING = { bun: '번', patty: '패티', sauce: '소스' };
    const SEQ = [['bun', 'patty', 'sauce'], ['patty', 'bun', 'sauce'], ['bun', 'sauce', 'patty'], ['sauce', 'bun', 'patty'], ['patty', 'sauce', 'bun'], ['bun', 'patty', 'sauce']];
    let orders = [], orderIdx = 0, step = 0, errors = 0, doneOrders = 0, sales = 0, active = false;
    function resetLeg(leg) { orders = [0, 1, 2].map((i) => SEQ[(leg * 3 + i) % 6].slice()); orderIdx = 0; step = 0; active = false; }
    resetLeg(0);
    const api = {
      onLeg(leg) { resetLeg(leg); },
      update(dt) {
        const t = M.targets[M.leg]; if (!t) return; const dist = Math.hypot(E.wrapDelta(state.s, t.s), state.lat - t.lat);
        active = dist < 14 && Math.abs(state.speed) < 1.5;
        const need = orders[orderIdx] ? orders[orderIdx][step] : null;
        if (active) ui.setChips(Object.keys(ING).map((id) => ({ id, label: ING[id], next: id === need }))); else ui.setChips([]);
        ui.setVal('야시장 매출', `${fmtNum(sales)}원`);
        ui.setGauge({ label: '주문 큐', text: `${orderIdx} / 3 완료`, value: (orderIdx + step / 3) / 3, tone: 'gold' });
        ui.setSub(active ? (need ? `주문 ${orderIdx + 1}: ${orders[orderIdx].map((id) => ING[id]).join(' → ')} (다음: ${ING[need]})` : '주문 완료') : `야시장 ${M.leg + 1}/2 · ${Math.round(dist)}m`);
        ui.setBtn({ mode: 'hide' });
      },
      chip(id) {
        if (!active || !ING[id] || orderIdx >= 3) return false;
        const need = orders[orderIdx][step];
        if (id === need) {
          step++; audio.click(600 + step * 50);
          if (step >= 3) { orderIdx++; doneOrders++; sales += 8000; step = 0; E.toast(`주문 완료 — 매출 +8,000원 (${orderIdx}/3)`, 1.1); audio.chime();
            if (orderIdx >= 3) { if (M.leg === M.targets.length - 1) M.final = { bonus: doneOrders * 20000, penalty: 0, grade: 'S', notes: `야시장 2곳 · 주문 ${doneOrders}건 · 매출 ${fmtNum(sales)}원` }; M.legDone = true; E.toast('주문 큐 완료!', 1.4); } }
        } else { errors++; step = 0; audio.click(220); E.toast('주문 오류 — 처음부터 다시', 1.1); }
        return true;
      },
      state() { return { orders: orders.length, orderIdx, step, errors, doneOrders, sales, active, need: orders[orderIdx] ? orders[orderIdx][step] : null }; },
      solve() {
        const t = M.targets[M.leg];
        state.s = wrapS(t.s); state.lat = t.lat; state.speed = 0; state.latVel = 0; E.advance(0.1);
        let guard = 0;
        while (!M.legDone && guard++ < 30) { const need = orders[orderIdx] ? orders[orderIdx][step] : null; if (!need) break; api.chip(need); E.advance(0.02); }
        E.advance(0.05);
        return { ok: M.legDone, doneOrders, sales };
      },
    };
    return api;
  };

  // 24. DJ — install the rig at the lounge, then hit 8 beats (120 BPM) on time; venue lights pulse with the beat
  MAKERS.dj = (M, E) => {
    const BEATS = 8, STEP = 0.5;
    let stage = 0, install = 0, beatT = 0, beatIdx = 0, perfect = 0, good = 0, miss = 0, response = 0, bonusSum = 0, venue = null, lights = [], beams = [], crowdAcc = 0, lightLevel = 0;
    function buildLeg(leg) {
      if (venue) disposeObj(venue); lights = []; beams = []; stage = 0; install = 0; beatT = 0; beatIdx = 0; perfect = 0; good = 0; miss = 0; response = 0; crowdAcc = 0; lightLevel = 0;
      const t = M.targets[leg]; const p = at(t.s, t.lat + 3.0, 0.02);
      venue = new THREE.Group(); venue.position.set(p.x, 0.02, p.z); venue.rotation.y = p.yaw;
      const stageBox = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.5, 2.6), smat(0x1a1c22, { rough: 0.5, metal: 0.4 })); stageBox.position.y = 0.25; venue.add(stageBox);
      const booth = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.9, 0.8), smat(0x101218, { rough: 0.4, metal: 0.5, emissive: 0xa07dff, ei: 0.25 })); booth.position.set(0, 0.95, 0); venue.add(booth);
      for (const [hex, x] of [[0xa07dff, -1.7], [0x58c8ff, 1.7]]) {
        const b = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.42, 9, 10, 1, true), bmat(hex, { opacity: 0.16, additive: true, side: THREE.DoubleSide, depthWrite: false })); b.position.set(x, 4.5, 0); b.rotation.z = -x * 0.12; venue.add(b); beams.push(b);
        const gl = new THREE.Mesh(new THREE.SphereGeometry(0.7, 10, 8), bmat(hex, { opacity: 0.25, additive: true, depthWrite: false, fog: false })); gl.position.set(x, 1.4, 0); venue.add(gl); lights.push(gl);
      }
      venue.visible = false; M.group.add(venue); M.legTime = 0;
    }
    buildLeg(0);
    function finishLeg() {
      if (stage === 3) return;
      const b = response >= 80 ? 100000 : response >= 55 ? 60000 : response >= 30 ? 30000 : 0; bonusSum += b; stage = 3;
      E.toast(`공연 완료 — 관중 호응 ${Math.round(response)}% (+${formatKRW(b)})`, 1.6); audio.chime();
      if (M.leg === M.targets.length - 1) M.final = { bonus: bonusSum, penalty: 0, grade: response >= 80 ? 'S' : response >= 55 ? 'A' : response >= 30 ? 'B' : 'C', notes: `퍼펙트 ${perfect} · 굿 ${good} · 미스 ${miss}` };
      M.legDone = true;
    }
    const api = {
      onLeg(leg) { buildLeg(leg); },
      update(dt) {
        const t = M.targets[M.leg]; if (!t) return; const dist = Math.hypot(E.wrapDelta(state.s, t.s), state.lat - t.lat);
        const arrived = dist < 14 && Math.abs(state.speed) < 1.5;
        let needle = 0; const band = [0.72, 1.0];
        if (stage === 0) {
          ui.setVal('DJ 장비 설치', arrived ? '설치 대기' : `${Math.round(dist)}m`);
          ui.setGauge({ label: '라운지 도착', text: `라운지 ${M.leg + 1}/2`, value: 0, tone: 'gold' });
          ui.setSub(arrived ? '라운지 도착 — Q 장비 설치' : `라운지 ${M.leg + 1}/2 · ${Math.round(dist)}m`);
          ui.setBtn({ label: '장비 설치', mode: arrived ? 'press' : 'hide', enabled: arrived });
        } else if (stage === 1) {
          install += dt / 1.1; if (install >= 1) { install = 1; stage = 2; beatT = 0; beatIdx = 0; venue.visible = true; E.toast('장비 설치 완료 — 비트에 맞춰 Q!', 1.4); audio.click(620); }
          ui.setVal('장비 설치', `${Math.round(install * 100)}%`);
          ui.setGauge({ label: '설치 진행', text: `${Math.round(install * 100)}%`, value: install, tone: 'cyan' });
          ui.setSub('스피커·조명 싱크 연결 중…'); ui.setBtn({ mode: 'hide' });
        } else if (stage === 2) {
          beatT += dt;
          const nextBeat = (beatIdx + 1) * STEP;
          if (beatT > nextBeat + 0.17) { miss++; beatIdx++; response = Math.max(0, response - 4); audio.click(180); if (beatIdx >= BEATS) finishLeg(); }
          if (stage === 3) { ui.setMini(null); return; }
          const ph = beatT / STEP; const dp = Math.abs(Math.cos(ph * Math.PI)); needle = Math.pow(dp, 5);
          const pulse = needle;
          lightLevel = 6 + 40 * pulse;
          for (let i = 0; i < lights.length; i++) lights[i].material.opacity = 0.08 + 0.42 * pulse;
          for (let i = 0; i < beams.length; i++) beams[i].material.opacity = 0.1 + 0.3 * pulse;
          crowdAcc += dt; if (crowdAcc > 0.09) { crowdAcc = 0; if (pulse > 0.5) { const vp = at(t.s, t.lat + 3.0, 1.8); emit(vp.x + (Math.random() - 0.5) * 3, 1.5 + Math.random() * 1.5, vp.z + (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 1.2, 1.2 + Math.random() * 1.5, (Math.random() - 0.5) * 1.2, 0.6, 0.16, 0.75, 0.6, 1.0, 1.8, 1.3, 0.8); } }
          ui.setVal('비트', `${beatIdx} / ${BEATS}`);
          ui.setGauge({ label: '관중 호응', text: `${Math.round(response)}`, value: response / 100, tone: response < 35 ? 'red' : response < 65 ? 'gold' : 'cyan' });
          ui.setMini({ on: true, needle, band });
          ui.setSub(`퍼펙트 ${perfect} · 굿 ${good} · 미스 ${miss} — 비트에 Q`);
          ui.setBtn({ label: '비트 탭', mode: 'press', enabled: true });
        } else {
          ui.setMini(null); ui.setSub('라운지 공연 완료 — 다음 라운지'); ui.setBtn({ mode: 'hide' });
          lightLevel = Math.max(0, lightLevel - dt * 30);
          for (let i = 0; i < lights.length; i++) lights[i].material.opacity = Math.max(0.02, lights[i].material.opacity - dt * 0.5);
        }
      },
      action() {
        if (stage === 0) { stage = 1; install = 0; audio.click(520); E.toast('장비 설치 시작…', 1.0); return true; }
        if (stage !== 2) return false;
        const nextBeat = (beatIdx + 1) * STEP; const d = Math.abs(beatT - nextBeat);
        if (d <= 0.085) { perfect++; beatIdx++; response = Math.min(100, response + 12); audio.click(720); }
        else if (d <= 0.17) { good++; beatIdx++; response = Math.min(100, response + 7); audio.click(640); }
        else { audio.click(220); E.toast('비트 아웃', 0.7); return true; }
        const vp = at(M.targets[M.leg].s, M.targets[M.leg].lat + 3.0, 2.0); emit(vp.x, vp.y, vp.z, (Math.random() - 0.5) * 2, 2 + Math.random() * 2, (Math.random() - 0.5) * 2, 0.6, 0.2, 1.0, 0.85, 0.5, 2, 1.3, 1);
        if (beatIdx >= BEATS) finishLeg();
        return true;
      },
      dispose() { state.jobSiren = false; if (venue) { disposeObj(venue); venue = null; } },
      state() { return { stage, install: +install.toFixed(2), beatT: +beatT.toFixed(3), beatIdx, perfect, good, miss, response: Math.round(response), bonusSum, lightIntensity: +lightLevel.toFixed(1), venueVisible: !!(venue && venue.visible) }; },
      solve() {
        const t = M.targets[M.leg];
        state.s = wrapS(t.s); state.lat = t.lat; state.speed = 0; state.latVel = 0; E.advance(0.12);
        api.action(); E.advance(1.2);
        let guard = 0;
        while (stage === 2 && guard++ < 700) { const nextBeat = (beatIdx + 1) * STEP; if (beatT >= nextBeat - 0.03) api.action(); else E.advance(0.016); }
        E.advance(0.08);
        return { ok: M.legDone, response: Math.round(response), perfect, good, miss };
      },
    };
    return api;
  };

  // 25. RACER — precise time attack: 3-2-1 countdown, S1/S2/S3 sector splits with deltas, personal best (localStorage), S/A/B/C
  MAKERS.racer = (M, E) => {
    const DIST = 1400, SECS = [0.35 * DIST, 0.7 * DIST, DIST];
    let countdown = 3.0, racing = false, raceT = 0, splits = [null, null, null], deltas = [null, null, null], maxKmh = 0, lastBeep = 4, prevProg = 0, finish = null;
    function loadBest() { try { const raw = localStorage.getItem(RACER_BEST_KEY); return raw ? JSON.parse(raw) : null; } catch (e) { return null; } }
    function progNow() { let p = ((state.s - M.startS) % L + L) % L; if (p > 2200) p -= L; return p; }
    const api = {
      physics() { if (countdown > 0) state.speed = 0; },
      onLeg() { M.legTime = 0; },
      update(dt) {
        const best = loadBest();
        if (countdown > 0) {
          countdown -= dt; const beepAt = Math.ceil(countdown);
          if (beepAt < lastBeep && beepAt >= 1) { lastBeep = beepAt; audio.click(520); }
          if (countdown <= 0) { countdown = 0; racing = true; raceT = 0; lastBeep = 0; E.toast('GO! 타임어택 시작', 1.0); audio.click(820); }
          ui.setVal('카운트다운', countdown > 0 ? `${Math.ceil(countdown)}` : 'GO');
          ui.setGauge({ label: '타임어택', text: best ? `베스트 ${fmtLap(best.lap)}` : '기록 없음', value: 0, tone: 'gold' });
          ui.setSub('3 · 2 · 1 — 출발 신호 후 1.4 km 질주 (섹터 S1·S2·S3)');
          ui.setBtn({ mode: 'hide' });
          return;
        }
        if (racing && !finish) {
          raceT += dt; if (M.kmh > maxKmh) maxKmh = M.kmh;
          const prog = progNow(); if (prog > prevProg) prevProg = prog;
          for (let i = 0; i < 3; i++) { if (splits[i] == null && prevProg >= SECS[i]) { splits[i] = raceT; deltas[i] = best && best.splits && best.splits[i] != null ? raceT - best.splits[i] : null; audio.click(700 + i * 40); } }
          if (prevProg >= DIST) {
            const total = raceT; const avgKph = DIST / total * 3.6;
            const grade = total <= 36 ? 'S' : total <= 40 ? 'A' : total <= 45 ? 'B' : 'C';
            const record = !best || total < best.lap;
            const bonus = { S: 200000, A: 120000, B: 60000, C: 0 }[grade];
            if (record) { try { localStorage.setItem(RACER_BEST_KEY, JSON.stringify({ lap: +total.toFixed(3), splits: splits.map((x) => (x == null ? null : +x.toFixed(3))), avgKph: +avgKph.toFixed(1), maxKmh: +maxKmh.toFixed(1), grade, at: Date.now() })); } catch (e) { /* storage may be unavailable */ } }
            finish = { total, avgKph, maxKmh, grade, bonus, record };
            M.final = { bonus, penalty: 0, grade, notes: `랩 ${fmtLap(total)} · 평속 ${avgKph.toFixed(0)} km/h · 최고 ${maxKmh.toFixed(0)} km/h${record ? ' · 신기록!' : ''}` };
            E.toast(`타임어택 완료 — ${fmtLap(total)} · 등급 ${grade}${record ? ' · 신기록!' : ''}`, 2.0); audio.chime();
            M.legDone = true;
          }
        }
        const dstr = deltas.map((d, i) => splits[i] == null ? `S${i + 1} —` : `S${i + 1} ${splits[i].toFixed(2)}${d == null ? '' : ` (${d >= 0 ? '+' : ''}${d.toFixed(2)})`}`).join(' · ');
        ui.setVal('랩타임', finish ? fmtLap(finish.total) : fmtLap(raceT));
        ui.setGauge({ label: '구간 진행', text: dstr, value: Math.max(0, Math.min(1, prevProg / DIST)), tone: 'red' });
        ui.setSub(finish ? `평속 ${finish.avgKph.toFixed(0)} · 최고 ${finish.maxKmh.toFixed(0)} km/h · 등급 ${finish.grade}${finish.record ? ' · 신기록' : ''}` : `평속 ${raceT > 0.5 ? (prevProg / raceT * 3.6).toFixed(0) : 0} km/h · 최고 ${maxKmh.toFixed(0)} km/h · 베스트 ${best ? fmtLap(best.lap) : '—'}`);
        ui.setBtn({ mode: 'hide' });
      },
      state() { const best = loadBest(); return { countdown: +Math.max(0, countdown).toFixed(2), racing, raceT: +raceT.toFixed(3), splits: splits.map((x) => (x == null ? null : +x.toFixed(3))), deltas: deltas.map((x) => (x == null ? null : +x.toFixed(3))), maxKmh: +maxKmh.toFixed(1), finish, best }; },
      solve() {
        let guard = 0; while (countdown > 0 && guard++ < 400) E.advance(0.05);
        for (let i = 0; i < 3; i++) { state.s = wrapS(M.startS + SECS[i] + 1.0); state.lat = 0; state.speed = 0; state.latVel = 0; E.advance(0.05); }
        E.advance(0.06);
        return { ok: M.legDone, finish, splits };
      },
    };
    return api;
  };

  // ==================================================================================================
  // active mechanic state machine
  // ==================================================================================================
  let m = null;
  const stats = { created: 0, disposed: 0, liveGroups: 0, updates: 0 };

  function start(def, targets) {
    stop();
    const spec = JOB_MECHANICS[def.id]; if (!spec) return null;
    const M = {
      id: def.id, type: spec.type, label: spec.label, def, targets, leg: 0, legDone: false, final: null, time: 0, legTime: 0,
      prevSpeed: Math.abs(state.speed), prevLatVel: state.latVel, prevStateTime: state.time, lastCollideT: state.lastCollide ? state.lastCollide.t : -1,
      lastHarshT: -99, lastHarshTime: -99, collisions: 0, harsh: 0, acc: 0, latAcc: 0, kmh: Math.abs(state.speed) * 3.6, evT: { brake: -9, accel: -9, corner: -9 },
      harshBrake: false, harshAccel: false, harshCorner: false, updaters: [], group: new THREE.Group(), startS: wraps(targets[0].s - targets[0].dist),
    };
    M.group.name = 'jobMech_' + def.id;
    scene.add(M.group);
    stats.liveGroups++; stats.created++;
    const maker = MAKERS[def.id];
    if (!maker) { disposeObj(M.group); scene.remove(M.group); stats.liveGroups--; return null; }
    m = M;
    M.api = maker(M, { state, ui, audio, toast, fmtNum, wrapDelta, advance: (sec) => env.advance(sec), captureCanvas: env.captureCanvas, setSteer: env.setSteer, sparks: env.sparks, getTraffic: env.getTraffic, getProperties: env.getProperties, setSiren: env.setSiren, keys: env.keys, car: env.getCar() }, H);
    ui.open(spec.label, spec.tag || spec.type.toUpperCase());
    if (M.api.onLeg) M.api.onLeg(0);
    return { type: spec.type, label: spec.label, leg: 0 };
  }
  function wraps(s) { return ((s % L) + L) % L; }

  function stop() {
    if (!m) return;
    const M = m; m = null;
    try { if (M.api && M.api.dispose) M.api.dispose(); } catch (e) { /* ignore disposal error */ }
    disposeObj(M.group);
    stats.liveGroups--; stats.disposed++;
    ui.close();
    state.jobSiren = false;
    if (env.getSiren && env.getSiren()) env.setSiren(false);
  }

  function update(dt) {
    const M = m; if (!M) return; stats.updates++;
    M.time += dt; M.legTime += dt;
    const tGap = state.time - M.prevStateTime; M.prevStateTime = state.time;
    const contiguous = tGap > 0 && tGap < 0.2;
    // new collision since last frame
    if (state.lastCollide && state.lastCollide.t !== M.lastCollideT) {
      M.lastCollideT = state.lastCollide.t; M.collisions++;
      if (M.api.onCollide) M.api.onCollide();
    }
    const sp = state.speed;
    M.acc = contiguous ? (sp - M.prevSpeed) / Math.max(dt, 1e-4) : 0;
    M.latAcc = contiguous ? (state.latVel - M.prevLatVel) / Math.max(dt, 1e-4) : 0;
    // harsh-driving events fire once per onset (0.6 s per kind cooldown), not every frame of a long brake
    const rawBrake = M.acc < -8 && M.acc > -45 && M.prevSpeed > 2.5 && !!state.braking;
    const rawAccel = M.acc > 6 && M.acc < 30 && state.throttle > 0.5;
    const rawCorner = Math.abs(M.latAcc) > 20 && Math.abs(sp) > 10;
    M.harshBrake = rawBrake && M.time - M.evT.brake > 0.6; if (M.harshBrake) M.evT.brake = M.time;
    M.harshAccel = rawAccel && M.time - M.evT.accel > 0.6; if (M.harshAccel) M.evT.accel = M.time;
    M.harshCorner = rawCorner && M.time - M.evT.corner > 0.6; if (M.harshCorner) M.evT.corner = M.time;
    if (M.harshBrake || M.harshAccel || M.harshCorner) { M.lastHarshT = M.time; M.lastHarshTime = M.time; M.harsh++; }
    M.kmh = Math.abs(sp) * 3.6;
    M.prevSpeed = sp; M.prevLatVel = state.latVel;
    for (const u of M.updaters) u(dt);
    if (M.api.update) M.api.update(dt);
  }
  function physics(dt) { const M = m; if (M && M.api && M.api.physics) M.api.physics(dt); }
  function consumeLeg() { const M = m; if (M && M.legDone) { M.legDone = false; return true; } return false; }
  function onLeg(leg) { const M = m; if (!M) return; M.leg = leg; M.legTime = 0; if (M.api.onLeg) M.api.onLeg(leg); }
  function result() { const M = m; return M ? (M.final || { bonus: 0, penalty: 0, grade: '', notes: '' }) : null; }
  function action() { const M = m; if (!M || !M.api.action) return false; try { return M.api.action() !== false; } catch (e) { return false; } }
  function hold(on) { const M = m; if (!M || !M.api.hold) return false; return M.api.hold(!!on) !== false; }
  function chip(id) { const M = m; if (!M || !M.api.chip) return false; return M.api.chip(id) !== false; }
  function solve() { const M = m; if (!M || !M.api.solve) return { ok: false }; return M.api.solve(); }
  function keyDown() {
    const M = m; if (!M) return false;
    const b = ui.state().btn; if (!b || b.mode === 'hide') return false;
    if (b.mode === 'hold') hold(true); else action();
    return true;
  }
  function keyUp() { const M = m; if (!M) return false; const b = ui.state().btn; if (b && b.mode === 'hold') hold(false); return true; }
  function stateSnap() {
    const M = m; if (!M) return { active: false, liveGroups: stats.liveGroups, created: stats.created, disposed: stats.disposed };
    let s = {}; try { s = M.api.state ? M.api.state() : {}; } catch (e) { s = {}; }
    return Object.assign({ active: true, id: M.id, type: M.type, label: M.label, leg: M.leg, time: +M.time.toFixed(2), legTime: +M.legTime.toFixed(2), kmh: +M.kmh.toFixed(1), collisions: M.collisions, harsh: M.harsh, final: M.final, liveGroups: stats.liveGroups, created: stats.created, disposed: stats.disposed }, s);
  }
  function bindUI() {
    if (!ui || !ui.bind) return;
    ui.bind({ press: () => action(), hold: (on) => hold(on), chip: (id) => chip(id) });
  }
  bindUI();

  return {
    meta: JOB_MECHANICS, start, stop, update, physics, consumeLeg, onLeg, result, action, hold, chip, solve, keyDown, keyUp, state: stateSnap, stats: () => ({ ...stats }),
  };
}
