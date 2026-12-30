// SNOW DRIFT 3D V4.1 — FSD-style auto drive visuals.
// ① real-time ice-blue path ribbon in 3D ahead of the car (follows the lane, bends on an overtake)
// ② perception layer: 1px wireframe boxes around nearby traffic / police / pedestrians / traffic lights /
//    speed cameras + a floor ring under the nearest lead vehicle
// ③ status feed for the HUD badge: lead distance, 신호 대기 / 추월 중 / 감속 중 / 주행
// ④ minimalist vector view canvas (dark slate · white lanes · grey vehicle silhouettes · blue path).
import * as THREE from 'three';

const EDGE_GEO = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1));
const RING_GEO = new THREE.RingGeometry(0.9, 1.0, 32);
RING_GEO.rotateX(-Math.PI / 2);

export function createFsd(scene, opts) {
  const track = opts.track;
  const L = track.L;
  const LANES = opts.lanes;
  const wrapDelta = (a, b) => { let d = (a - b) % L; if (d > L / 2) d -= L; if (d < -L / 2) d += L; return d; };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  // ---------------- ① path ribbon
  const N = 32, RANGE = 52;
  const rPos = new Float32Array((N + 1) * 2 * 3);
  const rCol = new Float32Array((N + 1) * 2 * 3);
  const rIdx = [];
  for (let i = 0; i < N; i++) { const a = i * 2, b = a + 1, c = a + 2, d = a + 3; rIdx.push(a, b, c, b, d, c); }
  const ribbonGeo = new THREE.BufferGeometry();
  ribbonGeo.setAttribute('position', new THREE.BufferAttribute(rPos, 3));
  ribbonGeo.setAttribute('color', new THREE.BufferAttribute(rCol, 3));
  ribbonGeo.setIndex(rIdx);
  const ribbonMat = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide });
  const ribbon = new THREE.Mesh(ribbonGeo, ribbonMat);
  ribbon.name = 'fsdRibbon'; ribbon.frustumCulled = false; ribbon.renderOrder = 3; ribbon.visible = false;
  scene.add(ribbon);

  // ---------------- ② perception pools (wireframe boxes + floor rings)
  const PERC_MAX = 22;
  const boxes = [];
  for (let i = 0; i < PERC_MAX; i++) {
    const m = new THREE.LineBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.6, toneMapped: false, fog: false, depthWrite: false });
    const l = new THREE.LineSegments(EDGE_GEO, m); l.visible = false; l.frustumCulled = false; l.renderOrder = 4; scene.add(l); boxes.push(l);
  }
  const rings = [];
  for (let i = 0; i < 3; i++) {
    const m = new THREE.MeshBasicMaterial({ color: 0x58c8ff, transparent: true, opacity: 0.75, toneMapped: false, fog: false, depthWrite: false, side: THREE.DoubleSide });
    const r = new THREE.Mesh(RING_GEO, m); r.visible = false; r.frustumCulled = false; r.renderOrder = 4; scene.add(r); rings.push(r);
  }

  const state = {
    on: false, status: '주행', leadGap: null, leadLabel: '', signals: 0, cameras: 0, vehicles: 0, pedestrians: 0, police: 0,
    ribbonVisible: false, ribbonSegs: N, vectorOn: false, stopTarget: null,
    // vector-view snapshot (updated every frame)
    marks: [], pathPts: [], lane: 1, speed: 0, profile: 'NORMAL', signalDot: null, leadBox: null, brake: false,
  };
  const _f = {};
  const tmpP = new THREE.Vector3();

  function laneWorld(s, lat, out) {
    const f = track.sample(s, _f);
    out.x = f.px + f.rx * lat; out.z = f.pz + f.rz * lat; out.rx = f.rx; out.rz = f.rz; out.yaw = f.yaw;
    return out;
  }

  // ctx: { on, profile, s, lat, speed, autoLane, autoBlink, time, braking, laneChangeT, trafficPool, policePool, npcList, trafficLights, speedCameras, walk, interior }
  function update(dt, ctx) {
    const on = !!ctx.on && !ctx.walk && !ctx.interior;
    state.on = on;
    ribbon.visible = on;
    state.ribbonVisible = on;
    if (!on) {
      for (const b of boxes) b.visible = false;
      for (const r of rings) r.visible = false;
      state.vehicles = 0; state.pedestrians = 0; state.police = 0; state.signals = 0; state.cameras = 0; state.leadGap = null; state.leadLabel = '';
      state.status = '대기'; state.marks.length = 0; state.pathPts.length = 0;
      return;
    }
    const s = ctx.s, lat = ctx.lat, lane = ctx.autoLane;
    const targetLat = LANES[lane];

    // ---------------- ribbon points ahead
    let p = null;
    const blade = ctx.blink || 0;
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const ds = Math.pow(t, 1.45) * RANGE;
      const sI = s + ds;
      // lane blend: current lateral → lane centre, plus an early shift toward the next lane when an
      // overtake is signalled (the predicted trajectory bends sideways before the car does).
      let la = lerp(lat, targetLat, sstep(0, 14, ds));
      if (blade !== 0 && ds > 4) la += blade * 3.6 * sstep(6, 24, ds) * 0.55;
      laneWorld(sI, la, tmpP);
      const w = lerp(0.34, 0.16, t);
      const y = 0.075 + 0.015 * Math.sin(t * 6 + ctx.time * 4);
      rPos[i * 6 + 0] = tmpP.x - tmpP.rx * w; rPos[i * 6 + 1] = y; rPos[i * 6 + 2] = tmpP.z - tmpP.rz * w;
      rPos[i * 6 + 3] = tmpP.x + tmpP.rx * w; rPos[i * 6 + 4] = y; rPos[i * 6 + 5] = tmpP.z + tmpP.rz * w;
      // ice-blue, fading with distance
      const fade = (1 - t) * 0.9 + 0.1;
      for (const o of [0, 3]) { rCol[i * 6 + o] = 0.46 * fade; rCol[i * 6 + o + 1] = 0.86 * fade; rCol[i * 6 + o + 2] = 1.0 * fade; }
      if (i % 2 === 0) state.pathPts.push({ x: tmpP.x, z: tmpP.z, ds, la });
    }
    // keep only the newest path pts for the vector view
    while (state.pathPts.length > (N / 2 + 1) * 2) state.pathPts.shift();
    ribbonGeo.attributes.position.needsUpdate = true;
    ribbonGeo.attributes.color.needsUpdate = true;
    ribbonMat.opacity = 0.82 + 0.08 * Math.sin(ctx.time * 3.2);

    // ---------------- perception boxes
    let bi = 0, ri = 0;
    state.marks.length = 0;
    state.vehicles = 0; state.pedestrians = 0; state.police = 0; state.signals = 0; state.cameras = 0;
    let leadGap = null, leadLa = 0;
    const place = (kind, lat0, s0, w, hgt, len, color, sinceS) => {
      if (bi >= PERC_MAX) return;
      laneWorld(s0, lat0, tmpP);
      const b = boxes[bi++];
      b.visible = true; b.position.set(tmpP.x, hgt / 2 + 0.05, tmpP.z);
      b.rotation.set(0, tmpP.yaw, 0); b.scale.set(w, hgt, len);
      b.material.color.setHex(color); b.material.opacity = kind === 'lead' ? 0.95 : 0.55;
      if (kind === 'lead' && ri < rings.length) {
        const r = rings[ri++]; r.visible = true; r.position.set(tmpP.x, 0.06, tmpP.z); r.material.color.setHex(0x58c8ff);
        const pu = 1 + 0.06 * Math.sin(ctx.time * 5); r.scale.set(1.9 * pu, 1, 3.0 * pu);
      }
      const dRel = wrapDelta(s0, s);
      state.marks.push({ kind, ds: dRel, lat: lat0 - lat, w, color });
    };
    for (const t of (ctx.trafficPool || [])) {
      if (!t.active) continue;
      const ds = wrapDelta(t.s, s);
      if (ds < -10 || ds > 44) continue;
      const inLane = Math.abs(t.lat - targetLat) < 1.8;
      const gap = ds - (2.25 + t.halfLen);
      let kind = 'car';
      if (inLane && ds > 1 && (leadGap == null || gap < leadGap)) { leadGap = gap; leadLa = t.lat; kind = 'lead'; }
      place(kind, t.lat, t.s, 2.05, 1.55, 2.25 + t.halfLen, kind === 'lead' ? 0x8fe0ff : 0x9fd8ff);
      state.vehicles++;
    }
    for (const pc of (ctx.policePool || [])) {
      if (!pc || !pc.active) continue;
      const ds = wrapDelta(pc.s, s);
      if (ds < -16 || ds > 44) continue;
      place('police', pc.lat, pc.s, 2.1, 1.7, 4.4, (Math.floor(ctx.time * 4) % 2) ? 0xff4a4a : 0x4a8cff);
      state.police++;
    }
    for (const n of (ctx.npcList || [])) {
      if (!n.group.visible) continue;
      const ds = wrapDelta(n.s, s);
      if (ds < -10 || ds > 30) continue;
      place('ped', n.lat, n.s, 0.55, 1.72, 0.55, 0xfff2d8);
      state.pedestrians++;
    }
    let nearestTl = null, nearestTlDs = 1e9;
    for (const tl of (ctx.trafficLights || [])) {
      const ds = wrapDelta(tl.crossS, s);
      if (ds < -4 || ds > 46) continue;
      const col = tl.state === 'red' ? 0xff3a2a : tl.state === 'yellow' ? 0xffc21a : 0x38ff7a;
      place('signal', tl.side * 3.3, tl.s, 1.1, 1.5, 0.8, col);
      state.signals++;
      if (ds > 2 && ds < nearestTlDs) { nearestTlDs = ds; nearestTl = tl; }
    }
    for (const cam of (ctx.speedCameras || [])) {
      const ds = wrapDelta(cam.s, s);
      if (ds < -4 || ds > 60) continue;
      const f0 = track.sample(cam.s, _f);
      const cl = cam.side * 7.2;
      laneWorld(cam.s, cl, tmpP);
      if (bi < PERC_MAX) { const b = boxes[bi++]; b.visible = true; b.position.set(tmpP.x, 4.6, tmpP.z); b.rotation.set(0, tmpP.yaw, 0); b.scale.set(1.2, 1.0, 1.2); b.material.color.setHex(0xffb347); b.material.opacity = 0.6; }
      state.marks.push({ kind: 'camera', ds, lat: cl - lat, w: 1.2, color: '#ffb347' });
      state.cameras++;
    }
    for (let i = bi; i < PERC_MAX; i++) boxes[i].visible = false;
    for (let i = ri; i < rings.length; i++) rings[i].visible = false;

    // ---------------- ③ status
    state.leadGap = leadGap;
    state.leadLabel = leadGap != null ? `앞차 ${Math.max(0, leadGap).toFixed(1)} m` : '';
    state.leadBox = leadGap != null ? { ds: leadGap } : null;
    const brake = !!ctx.braking;
    state.brake = brake;
    if (ctx.signalHold) state.status = '신호 대기';
    else if (ctx.blink) state.status = '추월 중';
    else if (brake) state.status = '감속 중';
    else state.status = '주행';
    state.lane = lane; state.speed = ctx.speed; state.profile = ctx.profile;
    state.signalDot = nearestTl ? { ds: nearestTlDs, state: nearestTl.state } : null;
    // vector view repaint
    if (state.vectorOn && ctx.canvas2d) drawVector(ctx.canvas2d, ctx.vw, ctx.vh, state, leadLa, ctx);
  }

  // ---------------- ④ minimalist FSD vector view (canvas 2D)
  function drawVector(c, W, H, st, leadLa, ctx) {
    c.clearRect(0, 0, W, H);
    c.fillStyle = 'rgba(13, 16, 22, 0.94)'; c.fillRect(0, 0, W, H);
    // header
    c.fillStyle = 'rgba(255,255,255,0.55)'; c.font = '600 10px Inter, sans-serif'; c.textAlign = 'left'; c.textBaseline = 'top';
    c.fillText(`FSD · ${st.profile}`, 14, 12);
    c.textAlign = 'right'; c.fillStyle = 'rgba(255,255,255,0.85)'; c.font = '600 16px Inter, sans-serif';
    c.fillText(`${Math.round(Math.abs(st.speed) * 3.6)} km/h`, W - 14, 10);
    c.textAlign = 'left'; c.font = '500 10px "Noto Sans KR", sans-serif';
    c.fillStyle = st.status === '신호 대기' ? '#ff6a5a' : st.status === '감속 중' ? '#ffc21a' : st.status === '추월 중' ? '#58c8ff' : 'rgba(255,255,255,0.55)';
    c.fillText(st.status, 14, 28);
    // road geometry: perspective trapezoid with ego at bottom centre
    const egoX = W / 2, egoY = H - 26;
    const horizonY = 26;
    const roadHalf0 = W * 0.42, roadHalf1 = W * 0.055;
    const curve = (ds) => (ctx.curveK || 0) * ds * ds * 26 + (leadLa - ctx.lat) * 0; // bends with the current curvature
    const px = (lat, ds) => { const t = clamp(ds / 46, 0, 1); const y = lerp(egoY, horizonY + 16, Math.pow(t, 0.62)); const half = lerp(roadHalf0, roadHalf1, Math.pow(t, 0.62)); return [egoX + (lat / 5.4) * half + curve(ds) * (W / 380), y, half]; };
    const laneHalf = 1.8;
    // road surface
    c.beginPath(); let a0 = px(-5.4, 0), a1 = px(-5.4, 46), a2 = px(5.4, 46), a3 = px(5.4, 0);
    c.moveTo(a0[0], a0[1]); c.lineTo(a1[0], a1[1]); c.lineTo(a2[0], a2[1]); c.lineTo(a3[0], a3[1]); c.closePath();
    c.fillStyle = 'rgba(120, 140, 170, 0.06)'; c.fill();
    // lane lines (4 lines: edges + two dashes)
    const line = (lat, color, width, dash) => {
      c.beginPath(); let first = true;
      for (let d = 0; d <= 46; d += 2) { const q = px(lat, d); if (first) { c.moveTo(q[0], q[1]); first = false; } else c.lineTo(q[0], q[1]); }
      c.strokeStyle = color; c.lineWidth = width; c.setLineDash(dash || []); c.stroke(); c.setLineDash([]);
    };
    line(-5.4, 'rgba(255,255,255,0.5)', 1.4); line(5.4, 'rgba(255,255,255,0.5)', 1.4);
    line(-laneHalf, 'rgba(255,255,255,0.32)', 1.1, [6, 8]); line(laneHalf, 'rgba(255,255,255,0.32)', 1.1, [6, 8]);
    // blue predicted path ribbon
    c.beginPath();
    for (let d = 0; d <= 46; d += 2) {
      const t = d / 46; const la = lerp(ctx.lat, LANES[st.lane], clamp(d / 14, 0, 1)) + (ctx.blink ? ctx.blink * 3.6 * clamp((d - 6) / 18, 0, 1) * 0.55 : 0);
      const q = px(la, d); if (d === 0) c.moveTo(q[0], q[1]); else c.lineTo(q[0], q[1]);
    }
    c.strokeStyle = '#58c8ff'; c.lineWidth = 3; c.lineCap = 'round'; c.stroke();
    c.strokeStyle = 'rgba(88,200,255,0.25)'; c.lineWidth = 9; c.stroke();
    // perception marks: cars as grey rounded silhouettes, peds as dots, signals as rings
    for (const m of st.marks) {
      if (m.ds < -6 || m.ds > 44) continue;
      const q = px(m.lat, Math.max(0, m.ds));
      const t = clamp(m.ds / 46, 0, 1);
      if (m.kind === 'ped') {
        c.beginPath(); c.arc(q[0], q[1] - 3, lerp(3.4, 1.4, t), 0, 6.283); c.fillStyle = 'rgba(255,244,220,0.85)'; c.fill();
        continue;
      }
      if (m.kind === 'signal') {
        c.beginPath(); c.arc(q[0], q[1], lerp(5, 2.5, t), 0, 6.283); c.strokeStyle = m.color; c.lineWidth = 2; c.stroke();
        continue;
      }
      if (m.kind === 'camera') {
        c.strokeStyle = '#ffb347'; c.lineWidth = 1.4; c.strokeRect(q[0] - 4, q[1] - 8, 8, 8); continue;
      }
      const wv = lerp(18, 5, t), hv = lerp(9, 3, t);
      c.fillStyle = m.kind === 'lead' ? 'rgba(160, 225, 255, 0.88)' : m.kind === 'police' ? 'rgba(255, 110, 110, 0.85)' : 'rgba(170, 178, 190, 0.78)';
      const rx = q[0] - wv / 2, ry = q[1] - hv;
      c.beginPath(); c.roundRect(rx, ry, wv, hv, 2); c.fill();
      if (m.kind === 'lead') { c.strokeStyle = 'rgba(88,200,255,0.9)'; c.lineWidth = 1.2; c.strokeRect(rx - 2, ry - 2, wv + 4, hv + 4); }
    }
    // ego car (white arrow / rounded body)
    c.fillStyle = '#f4f7fb';
    c.beginPath(); c.roundRect(egoX - 11, egoY - 22, 22, 30, 5); c.fill();
    c.fillStyle = '#0d1016'; c.beginPath(); c.roundRect(egoX - 8, egoY - 16, 16, 9, 2); c.fill();
    c.fillStyle = ctx.braking ? '#ff5a3c' : 'rgba(88,200,255,0.9)'; c.fillRect(egoX - 9, egoY + 6, 5, 3); c.fillRect(egoX + 4, egoY + 6, 5, 3);
    // lead distance label
    if (st.leadLabel) {
      c.textAlign = 'center'; c.fillStyle = 'rgba(255,255,255,0.75)'; c.font = '500 10px "Noto Sans KR", sans-serif';
      c.fillText(st.leadLabel, egoX, horizonY + 2);
      c.textAlign = 'left';
    }
  }

  function setVector(on) { state.vectorOn = !!on; return state.vectorOn; }

  return { ribbon, boxes, rings, state, update, setVector, drawVector };
}
