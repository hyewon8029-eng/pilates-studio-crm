// SNOW DRIFT 3D V3.5 — job-role NPCs & city/rest-stop pedestrians.
// Lightweight box/sphere characters with shared geometries and per-role materials (Lambert — no PBR cost).
// Every NPC stays on the sidewalk / rest deck (never steps onto the carriageway), pauses and steps back
// when the player's car gets close, and only updates transforms while within streaming range of the player.
import * as THREE from 'three';

export const NPC_ROLES = {
  mechanic: { name: '정비사', emoji: '', body: 0x1f4e8c, hat: 0xff7a2a, line: '차 상태 좋아 보이는데? 튜닝 파츠는 상점에 다 있어요!', action: '튜닝 상점 열기' },
  dealer: { name: '카 딜러', emoji: '', body: 0x1b1b22, hat: 0xf2f5f8, line: '오늘 새 차 입고됐어요. 상점에서 구경하세요!', action: '차종 상점 열기' },
  gas: { name: '주유원', emoji: '', body: 0x1f5fa8, hat: 0xff7a2a, line: '만땅 넣어 드릴까요? 정차하면 보너스를 드려요!', action: '주유하고 +2만 원 받기' },
  barista: { name: '바리스타', emoji: '', body: 0x5a3b22, hat: 0x2e8b57, line: '따뜻한 커피 한 잔 드세요!', action: '커피 받고 +3만 원 받기' },
  police: { name: '경찰관', emoji: '', body: 0x1d2f5c, hat: 0x4a8cff, line: '순찰 근무 같이 뛰어 볼래요? 폴리스 크루저는 대여해 드립니다.', action: '순찰 미션 시작' },
  doctor: { name: '의사', emoji: '', body: 0xf2f5f8, hat: 0x6fb7ff, line: '긴급 이송이 필요해요! 구급차는 대여해 드립니다.', action: ' 구급 미션 시작' },
  firefighter: { name: '소방관', emoji: '', body: 0x9e2a22, hat: 0xffc23c, line: '출동 대기 중입니다. 소방차 한 번 몰아 보실래요?', action: '소방 미션 시작' },
  racer: { name: '테스트 드라이버', emoji: '', body: 0xc81e1e, hat: 0x151515, line: '타임어택 한 판 어때요? 레이스카 대여해 드릴게요.', action: ' 타임어택 시작' },
  realtor: { name: '부동산 중개인', emoji: '', body: 0x6a4a2a, hat: 0x2f6b4e, line: '이 근처 매물 다 있어요. 마음에 드는 집 보여 드릴게요!', action: '인근 매물 보기' },
  dispatcher: { name: '물류 관제사', emoji: '', body: 0x2c3a48, hat: 0x8fb6d6, line: '물류 허브는 항상 바빠요. 화물 트럭 한 대 도와주실래요?', action: '화물 미션 시작' },
  pilot: { name: '공항 운영관', emoji: '', body: 0x1f2b38, hat: 0x7fc8e8, line: '셔틀 승객들이 기다리고 있어요. 터미널 셔틀 한 번 돌아 주세요.', action: '공항 셔틀 시작' },
  concierge: { name: 'VIP 컨시어지', emoji: '', body: 0x1c1e24, hat: 0xc8a96a, line: '오늘 VIP 의전이 잡혀 있습니다. 리무진 운전 부탁드려요.', action: 'VIP 리무진 시작' },
  rental: { name: '렌터카 매니저', emoji: '', body: 0x2a2d36, hat: 0xb8a8e0, line: '탁송 기사님이 필요해요. 고객에게 차 한 대 인도해 주세요.', action: '렌터카 탁송 시작' },
  photographer: { name: '사진가', emoji: '', body: 0x2a2733, hat: 0xd8c8ff, line: '명소 촬영 포인트를 같이 돌아 볼래요?', action: '명소 촬영 시작' },
  dj: { name: '클럽 매니저', emoji: '', body: 0x231c33, hat: 0x9e7dff, line: '오늘 밤 라인업 장비가 아직 안 왔어요! 긴급 배송 부탁해요.', action: 'DJ 배송 시작' },
  snowplow: { name: '제설 반장', emoji: '', body: 0x2f3a44, hat: 0xdce8f5, line: '설산 도로가 막혔어요. 제설차 출동 준비됐습니다.', action: '제설 미션 시작' },
  coastguard: { name: '해안 순찰대원', emoji: '', body: 0x1f3a48, hat: 0x4fc3d9, line: '해안 초소 순찰 같이 돌아 주시겠어요?', action: '해안 순찰 시작' },
  pitcrew: { name: '피트 크루', emoji: '', body: 0x2a2228, hat: 0xff4a6a, line: '서킷 타임어택 슬롯이 비었어요. 한 바퀴 돌아 보실래요?', action: '타임어택 시작' },
  citizen: { name: '시민', emoji: '', body: 0x6c7a89, hat: 0x2e3a46, line: '안녕하세요! 오늘 길 어때요?', action: ' 인사하기' },
  commuter: { name: '여행객', emoji: '', body: 0x7a6c5c, hat: 0x3a2e24, line: '여기 경치 정말 좋네요!', action: ' 인사하기' },
};

const CITIZEN_BODY = [0x5b7c99, 0x8a6d5a, 0x4f7a5b, 0x7a5b8a, 0x9a6b3f, 0x456b8a];
const CITIZEN_HAT = [0x26303c, 0x3a2e24, 0x1f3a2a, 0x2e2440, 0x402c14, 0x203040];

export function buildNpcCrew(scene, track, world) {
  // ---- shared geometry (one set for every NPC) + Lambert materials per role/colour
  // V4.0 humanoid rig: capsule limbs + rounded torso + sphere head (no blocky boxes)
  const legGeo = new THREE.CapsuleGeometry(0.066, 0.36, 4, 8); legGeo.translate(0, -0.25, 0);
  const armGeo = new THREE.CapsuleGeometry(0.05, 0.30, 4, 8); armGeo.translate(0, -0.20, 0);
  const GEO = {
    leg: legGeo,
    body: new THREE.CapsuleGeometry(0.175, 0.32, 5, 10),
    arm: armGeo,
    head: new THREE.SphereGeometry(0.145, 12, 9),
    hat: new THREE.CylinderGeometry(0.148, 0.156, 0.105, 12),  // snug cap on the head sphere
    brim: new THREE.BoxGeometry(0.26, 0.022, 0.15),            // thin 22 mm brim
  };
  const matCache = new Map();
  const mat = (color) => {
    if (!matCache.has(color)) {
      // Lambert is cheap; a light self-emissive matching the colour keeps the crew readable at night/sunset
      matCache.set(color, new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 0.22 }));
    }
    return matCache.get(color);
  };
  const skin = (() => { const m = new THREE.MeshLambertMaterial({ color: 0xd8a986, emissive: 0x4a3324, emissiveIntensity: 0.35 }); matCache.set('skin', m); return m; })();

  const list = [];
  let idx = 0;

  function makeNpc(o) {
    const role = NPC_ROLES[o.role] || NPC_ROLES.citizen;
    const g = new THREE.Group(); g.name = 'npc_' + o.role + '_' + idx;
    const bodyC = o.body != null ? o.body : role.body;
    const hatC = o.hat != null ? o.hat : role.hat;
    const legL = new THREE.Mesh(GEO.leg, mat(0x1d232c)); legL.position.set(-0.09, 0.54, 0); g.add(legL);
    const legR = new THREE.Mesh(GEO.leg, mat(0x1d232c)); legR.position.set(0.09, 0.54, 0); g.add(legR);
    const torso = new THREE.Mesh(GEO.body, mat(bodyC)); torso.position.set(0, 0.86, 0); torso.scale.set(1.1, 1, 0.74); g.add(torso);
    const armL = new THREE.Mesh(GEO.arm, mat(bodyC)); armL.position.set(-0.235, 1.08, 0); g.add(armL);
    const armR = new THREE.Mesh(GEO.arm, mat(bodyC)); armR.position.set(0.235, 1.08, 0); g.add(armR);
    const head = new THREE.Mesh(GEO.head, skin); head.position.set(0, 1.30, 0); g.add(head);
    const hat = new THREE.Mesh(GEO.hat, mat(hatC)); hat.position.set(0, 1.405, 0); g.add(hat);
    const brim = new THREE.Mesh(GEO.brim, mat(hatC)); brim.position.set(0, 1.372, 0.145); g.add(brim);
    g.visible = false;
    scene.add(g);
    const npc = {
      id: idx++, role: o.role, name: role.name, emoji: role.emoji, line: role.line, action: role.action,
      s: o.s, s0: o.s0 != null ? o.s0 : o.s, s1: o.s1 != null ? o.s1 : o.s,
      dir: o.dir || 1, speed: o.speed || 0, lat: o.lat, baseLat: o.lat, outSign: Math.sign(o.lat) || 1,
      walk: !!o.walk, phase: idx * 0.7, avoid: 0, moving: false, y: 0,
      group: g, parts: { legL, legR, armL, armR, torso, head }, building: o.building || null, index: idx,
    };
    list.push(npc);
    return npc;
  }

  // ---- 1) role NPCs standing in front of every job building
  for (const slot of (world.civicSlots || [])) {
    makeNpc({ role: slot.role, s: slot.s + 0.4, lat: slot.side * 10.7, building: slot.id });
  }
  // a test driver hangs around the dealership forecourt
  const dealer = (world.civicSlots || []).find((c) => c.id === 'dealer');
  if (dealer) makeNpc({ role: 'racer', s: dealer.s + 5.6, lat: dealer.side * 11.9 });
  // V3.6: real-estate agents — one at the dealership forecourt + one in each property cluster
  if (dealer) makeNpc({ role: 'realtor', s: dealer.s - 6.4, lat: dealer.side * 11.4 });
  const chunkLenReal = world.chunkLen;
  // V4.2.1: one realtor in each zone's residential stretch (alpine · rest · coast · city)
  for (const [ci, off, side] of [[3, 66, 1], [24, 209, -1], [43, 186, -1], [70, 144, 1]]) {
    makeNpc({ role: 'realtor', s: ci * chunkLenReal + off + 4, lat: side * 10.6 });
  }
  // V4.2.1: pump attendants at the 5 standalone fuel stations (role 'gas' → interactNpc refuels)
  for (const fs of (world.fuelSlots || [])) {
    makeNpc({ role: 'gas', s: fs.s + 0.4, lat: fs.side * 10.7, building: fs.id });
  }

  // ---- 2) walking citizens on the city sidewalks (both sides, 2 per city chunk — V4.2.1: chunks 59–74)
  const chunkLen = world.chunkLen;
  for (let ci = 59; ci <= 74; ci++) {
    const s0 = ci * chunkLen;
    for (let k = 0; k < 2; k++) {
      const side = (ci + k) % 2 === 0 ? 1 : -1;
      const center = s0 + (k === 0 ? 55 : 215);
      const range = 12;
      const lat = side * (9.0 + ((ci + k) % 3) * 0.8);
      const ciIdx = (ci * 2 + k) % CITIZEN_BODY.length;
      makeNpc({
        role: 'citizen', s: center, s0: center - range, s1: center + range, dir: (ci + k) % 2 ? 1 : -1,
        speed: 1.25 + ((ci * 7 + k * 3) % 5) * 0.09, lat, walk: true,
        body: CITIZEN_BODY[ciIdx], hat: CITIZEN_HAT[ciIdx],
      });
    }
  }
  // ---- 2-b) V4.19 crosswalk safety pedestrians (separate list so the sidewalk NPC guarantee |lat| ≥ 8.5 stays intact).
  //           They wait at the kerb, cross when the road is clear, and freeze → dash back to the nearest kerb
  //           when a car (player or traffic) approaches the zebra crossing fast.
  const crossers = [];
  const crossStats = { count: 0, crossed: 0, dodges: 0, waits: 0 };
  const crossLog = [];
  const pushCrossLog = (kind, data) => { crossLog.push({ t: +(ctxTimeNow || 0), kind, ...data }); if (crossLog.length > 120) crossLog.shift(); };
  let ctxTimeNow = 0;
  const crossMat = (c) => mat(c);
  function makeCrosser(cx) {
    const g = new THREE.Group(); g.name = 'v419cross_' + crossers.length;
    const legL = new THREE.Mesh(GEO.leg, mat(0x1d232c)); legL.position.set(-0.09, 0.54, 0); g.add(legL);
    const legR = new THREE.Mesh(GEO.leg, mat(0x1d232c)); legR.position.set(0.09, 0.54, 0); g.add(legR);
    const torso = new THREE.Mesh(GEO.body, crossMat(cx.body)); torso.position.set(0, 0.86, 0); torso.scale.set(1.1, 1, 0.74); g.add(torso);
    const armL = new THREE.Mesh(GEO.arm, crossMat(cx.body)); armL.position.set(-0.235, 1.08, 0); g.add(armL);
    const armR = new THREE.Mesh(GEO.arm, crossMat(cx.body)); armR.position.set(0.235, 1.08, 0); g.add(armR);
    const head = new THREE.Mesh(GEO.head, skin); head.position.set(0, 1.30, 0); g.add(head);
    const hat = new THREE.Mesh(GEO.hat, crossMat(cx.hat)); hat.position.set(0, 1.405, 0); g.add(hat);
    g.visible = false; scene.add(g);
    const c = {
      id: crossers.length, s: cx.s, lat: cx.side * 9.9, kerb: cx.side, target: -cx.side, state: 'wait', waitT: 0, phase: crossers.length * 0.9,
      speed: 1.35, freezeT: 0, heading: -cx.side, group: g, parts: { legL, legR, armL, armR, torso }, dodges: 0, crossings: 0, lastDodge: null, visible: false,
    };
    crossers.push(c);
    return c;
  }
  {
    const chunkLenC = world.chunkLen || 400;
    let n = 0;
    for (let ci = 59; ci <= 74; ci++) {
      const s0 = ci * chunkLenC;
      for (let k = 0; k < 3; k++) {
        const sc = s0 + 58 + k * 128;
        if (sc >= s0 + chunkLenC - 18) continue;
        if ((ci * 3 + k) % 2 !== 1) continue;   // one crosser on every other zebra crossing
        const side = (ci + k) % 2 === 0 ? 1 : -1;
        const idxC = (ci + n) % CITIZEN_BODY.length; n += 1;
        makeCrosser({ s: sc, side, body: CITIZEN_BODY[idxC], hat: CITIZEN_HAT[idxC] });
      }
    }
  }
  crossStats.count = crossers.length;
  function crossDanger(c, ctx) {
    // returns the nearest approaching vehicle distance (m) or Infinity
    let near = Infinity;
    const carsAt = (ss, v, lat) => {
      // vehicle moving along +s: dangerous when it is approaching the crossing (behind or on it) and fast
      const ds = wrapDelta(c.s, ss);          // + = crossing ahead of the vehicle
      const reach = 9 + Math.max(0, v) * 1.25;
      if (ds > -4.5 && ds < reach && Math.abs(lat) < 7.5) near = Math.min(near, Math.max(0, ds));
    };
    if (ctx.playing && ctx.appMode === 'drive') carsAt(ctx.carS, Math.abs(ctx.carSpeed || 0), ctx.carLat != null ? ctx.carLat : 0);
    const tr = ctx.traffic;
    if (tr) for (const t of tr) if (t.active) carsAt(t.s, Math.abs(t.v || 0), t.lat);
    return near;
  }
  function updateCrossers(dt, ctx) {
    for (const c of crossers) {
      const dsF = wrapDelta(c.s, ctx.focusS);
      const vis = Math.abs(dsF) < 165;
      if (c.group.visible !== vis) c.group.visible = vis;
      if (c.visible !== vis) c.visible = vis;
      if (!vis) continue;
      const danger = crossDanger(c, ctx);
      let moving = false;
      if (c.state === 'wait') {
        c.waitT += dt;
        // step out only after the kerb is clear for a moment
        if (danger === Infinity && c.waitT > 1.1) { c.state = 'cross'; c.waitT = 0; c.freezeT = 0; pushCrossLog('crossStart', { id: c.id, s: Math.round(c.s), lat: +c.lat.toFixed(1) }); }
        if (danger !== Infinity) c.waitT = Math.min(c.waitT, 0.6);
      } else if (c.state === 'cross') {
        // on the carriageway: a fast-approaching car → freeze briefly, then dash back to the nearest kerb
        if (danger !== Infinity && Math.abs(c.lat) < 8.6) {
          if (c.freezeT <= 0) {
            c.state = 'freeze'; c.freezeT = 0.22; c.dodges += 1; crossStats.dodges += 1;
            c.lastDodge = { t: +(ctx.time || 0), danger: +danger.toFixed(1), lat: +c.lat.toFixed(1), s: Math.round(c.s) };
            pushCrossLog('freeze', { id: c.id, danger: +danger.toFixed(1), lat: +c.lat.toFixed(1) });
          }
        } else {
          const dir = c.target - c.lat;
          const step = c.speed * dt;
          if (Math.abs(dir) <= step) {
            c.lat = c.target * 9.9; c.state = 'wait'; c.waitT = 0; c.kerb = -c.kerb; c.target = -c.target; c.crossings += 1; crossStats.crossed += 1;
            pushCrossLog('crossed', { id: c.id, s: Math.round(c.s), lat: +c.lat.toFixed(1) });
          } else { c.lat += Math.sign(dir) * step; c.phase += dt * 5.6; moving = true; }
        }
      } else if (c.state === 'freeze') {
        c.freezeT -= dt;
        if (c.freezeT <= 0) { c.state = 'retreat'; pushCrossLog('retreat', { id: c.id, lat: +c.lat.toFixed(1), to: Math.sign(c.lat) || 1 }); }
      } else if (c.state === 'retreat') {
        // dash back to the nearest kerb (never linger on the crossing)
        const to = (Math.sign(c.lat) || 1) * 9.9;
        const dir = to - c.lat;
        const step = 3.3 * dt;
        if (Math.abs(dir) <= step) { c.lat = to; c.state = 'wait'; c.waitT = 0; c.kerb = Math.sign(to) || 1; c.target = -c.kerb; c.phase += 0; }
        else { c.lat += Math.sign(dir) * step; c.phase += dt * 8.6; moving = true; }
      }
      // walking only while on the crossing (|lat| < 9.9): rotate to face the crossing direction
      const dirLat = (c.state === 'retreat') ? Math.sign(c.lat || 1) : Math.sign(c.target);
      const swing = moving ? Math.sin(c.phase) : 0;
      c.parts.legL.rotation.x = swing * 0.6; c.parts.legR.rotation.x = -swing * 0.6;
      c.parts.armL.rotation.x = -swing * 0.45; c.parts.armR.rotation.x = swing * 0.45;
      const f = track.sample(c.s, _f);
      const y = world.groundY(c.s, c.lat);
      c.group.position.set(f.px + f.rx * c.lat, y + (moving ? Math.abs(Math.sin(c.phase)) * 0.03 : 0), f.pz + f.rz * c.lat);
      c.group.rotation.y = f.yaw + (dirLat > 0 ? Math.PI / 2 : -Math.PI / 2);
    }
  }
  function crossState() {
    return { stats: { ...crossStats, waiting: crossers.filter((c) => c.state === 'wait').length, crossing: crossers.filter((c) => c.state === 'cross' || c.state === 'freeze' || c.state === 'retreat').length }, logLen: crossLog.length,
      crossers: crossers.map((c) => ({ id: c.id, s: Math.round(c.s), lat: +c.lat.toFixed(2), state: c.state, visible: c.visible, dodges: c.dodges, crossings: c.crossings, lastDodge: c.lastDodge })) };
  }
  function crossForce(id, lat) {
    const c = crossers[id]; if (!c) return null;
    if (lat != null) { c.lat = lat; c.state = Math.abs(lat) < 8.8 ? 'cross' : 'wait'; c.waitT = 0; c.freezeT = 0; c.target = lat > 0 ? -1 : 1; }
    return { id: c.id, s: Math.round(c.s), lat: c.lat, state: c.state };
  }

  // ---- 3) strollers on the rest-stop deck
  const ps = world.parkS0 || 0;
  makeNpc({ role: 'commuter', s: ps + 118, s0: ps + 113, s1: ps + 124, dir: 1, speed: 1.15, lat: 23.6, walk: true });
  makeNpc({ role: 'commuter', s: ps + 137, s0: ps + 131, s1: ps + 144, dir: -1, speed: 1.1, lat: 21.2, walk: true, body: 0x6b7c8e, hat: 0x2a3540 });
  makeNpc({ role: 'commuter', s: ps + 153, s0: ps + 147, s1: ps + 159, dir: 1, speed: 1.2, lat: 24.6, walk: true, body: 0x8a6d5a, hat: 0x3a2e24 });

  const wrapDelta = (a, b) => { const L = track.L; let d = (a - b) % L; if (d > L / 2) d -= L; if (d < -L / 2) d += L; return d; };
  const _f = {};

  // ctx: { time, appMode, playing, carS, carLat, focusS }
  function update(dt, ctx) {
    ctxTimeNow = ctx.time || 0;
    for (const n of list) {
      const dsF = wrapDelta(n.s, ctx.focusS);
      // V4.13: walking citizens keep the 165 m horizon; standing role NPCs (interaction is ~4 m) only appear within 70 m
      const vis = Math.abs(dsF) < (n.walk ? 165 : 70);
      if (n.group.visible !== vis) n.group.visible = vis;
      if (!vis) continue;
      // car avoidance: stop walking and step back toward the buildings when the car is close.
      // V4.19: predicted approach — the faster the car, the earlier the pedestrian reacts (look-ahead ∝ speed); a very
      // close fast car also makes the step-back faster (dodge reflex).
      const dsCar = wrapDelta(n.s, ctx.carS);
      const carV = Math.abs(ctx.carSpeed || 0);
      const approaching = carV > 0.5 && ((ctx.carSpeed >= 0 && dsCar > -2) || (ctx.carSpeed < 0 && dsCar < 2));
      const look = Math.max(15, 15 + (approaching ? Math.max(0, carV - 4) * 1.45 : 0));
      const lateralClose = Math.abs(n.lat - ctx.carLat) < 9.5;
      const nearCar = ctx.playing && ctx.appMode === 'drive' && Math.abs(dsCar) < look && lateralClose;
      const urgent = nearCar && approaching && Math.abs(dsCar) < Math.max(5, carV * 1.1);
      const target = nearCar ? 1 : 0;
      n.avoid += (target - n.avoid) * Math.min(1, dt * (urgent ? 10 : 5));
      if (n.avoid < 0.02) n.avoid = nearCar ? n.avoid : 0;
      let moving = false;
      if (n.walk) {
        if (n.avoid < 0.35) {
          n.s += n.dir * n.speed * dt;
          if (n.s > n.s1) { n.s = n.s1; n.dir = -1; }
          else if (n.s < n.s0) { n.s = n.s0; n.dir = 1; }
          moving = true;
        }
        n.phase += dt * 5.4 * (moving ? 1 : 0);
      }
      n.moving = moving;
      const swing = moving ? Math.sin(n.phase) : 0;
      n.parts.legL.rotation.x = swing * 0.55; n.parts.legR.rotation.x = -swing * 0.55;
      n.parts.armL.rotation.x = -swing * 0.42; n.parts.armR.rotation.x = swing * 0.42;
      const latNow = n.baseLat + n.outSign * n.avoid * 1.7;
      n.lat = latNow;
      const f = track.sample(n.s, _f);
      const y = world.groundY(n.s, latNow);
      n.y = y;
      const bob = moving ? Math.abs(Math.sin(n.phase)) * 0.03 : Math.sin(ctx.time * 1.8 + n.index) * 0.008;
      n.group.position.set(f.px + f.rx * latNow, y + bob, f.pz + f.rz * latNow);
      if (n.walk) n.group.rotation.y = f.yaw + (n.dir > 0 ? Math.PI : 0);
      else n.group.rotation.y = f.yaw + (n.outSign > 0 ? -Math.PI / 2 : Math.PI / 2);
      n.parts.torso.scale.y = 1 + Math.sin(ctx.time * 2.1 + n.index) * 0.015;
    }
    // V4.19: crosswalk pedestrians (separate list)
    updateCrossers(dt, ctx);
  }

  // nearest NPC to a point on foot (walk coordinates s / lat)
  function nearestWalker(walkS, walkLat, maxDist = 4.2) {
    let best = null, bestD = maxDist;
    for (const n of list) {
      const ds = wrapDelta(n.s, walkS), dl = walkLat - n.lat;
      const d = Math.hypot(ds, dl);
      if (d < bestD) { bestD = d; best = n; }
    }
    return best ? { npc: best, dist: +bestD.toFixed(2) } : null;
  }
  function snapshot() {
    return list.map((n) => ({ id: n.id, role: n.role, name: n.name, s: Math.round(n.s), lat: +n.lat.toFixed(2), baseLat: +n.baseLat.toFixed(2), walk: n.walk, moving: n.moving, visible: n.group.visible, y: +n.y.toFixed(2) }));
  }
  return { list, update, nearestWalker, snapshot, roles: NPC_ROLES, crossers, crossState, crossLog: () => crossLog.slice(), crossForce };
}
