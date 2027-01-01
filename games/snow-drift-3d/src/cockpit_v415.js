// SNOW DRIFT 3D — V4.15 공용 리그 탈피: 차종/차급별 전용 1인칭 콕핏 빌더
//  · V4.15 샘플(k_suv_luxury · VALKEN V-X5 Dom 럭셔리 SUV): 와이드 듀얼 디스플레이(실시간 계기판 + 인포테인먼트),
//    월넛 우드 베니어, 에스프레소 가죽 + 스티치, 아이보리 헤드라이너, 기어 노브 콘솔, 앰비언트 스트립, VALKEN 엠블럼 핸들.
//  · 계기판은 실제 주행 상태(속도/RPM/기어/ABS/브레이크/모드/지역)와 연동된다(updateCluster).
//  · 다른 차급 테마는 OK 후 이 빌더에 테마를 추가해 48종으로 확장한다.

import { makeLeatherNormalTexture, makeWoodTexture, makeWheelEmblemTexture } from './car_finish_v415.js';

function rr(x, X, Y, W, H, R) { x.beginPath(); x.moveTo(X + R, Y); x.arcTo(X + W, Y, X + W, Y + H, R); x.arcTo(X + W, Y + H, X, Y + H, R); x.arcTo(X, Y + H, X, Y, R); x.arcTo(X, Y, X + W, Y, R); x.closePath(); }

// ──────────────────────────────────────────────────────────────────────────── live digital cluster (1024×480)
function makeClusterScreen(THREE, opts) {
  const W = 1024, H = 480;
  const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
  const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: true });
  const state = { last: '', boxes: [], data: null };
  const brand = opts.brand || 'VALKEN', model = opts.model || '';
  const accent = opts.accent || '#c9a45c';

  function draw(info) {
    const x = canvas.getContext('2d');
    const kmh = Math.max(0, Math.round(info.kmh || 0));
    const rpmN = Math.max(0, Math.min(1.15, info.rpm == null ? 0.1 : info.rpm));
    const redline = opts.redline || 6400;
    const gearLabel = String(info.gearLabel || 'P');
    const gearTxt = gearLabel === 'D' ? `D${info.gear || 1}` : gearLabel;
    const abs = !!info.abs, braking = !!info.braking, slipping = !!info.slip;
    // background
    x.clearRect(0, 0, W, H);
    const bg = x.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#070a10'); bg.addColorStop(0.55, '#0b1018'); bg.addColorStop(1, '#05070b');
    rr(x, 0, 0, W, H, 34); x.fillStyle = bg; x.fill();
    // soft glow field
    const gl = x.createRadialGradient(W * 0.46, H * 0.52, 20, W * 0.46, H * 0.52, 330); gl.addColorStop(0, 'rgba(80,130,190,0.16)'); gl.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = gl; x.fillRect(0, 0, W, H);
    x.strokeStyle = 'rgba(201,164,92,0.55)'; x.lineWidth = 3; rr(x, 8, 8, W - 16, H - 16, 28); x.stroke();

    // header
    x.textBaseline = 'middle'; x.textAlign = 'left';
    x.fillStyle = '#e9edf4'; x.font = '800 30px "Inter","Arial",sans-serif'; x.fillText(brand, 40, 44);
    x.fillStyle = 'rgba(201,164,92,0.95)'; x.font = '700 20px "Inter","Arial",sans-serif'; x.fillText(model, 186, 47);
    x.textAlign = 'right'; x.fillStyle = 'rgba(210,220,235,0.85)'; x.font = '600 22px "Inter","Arial",sans-serif';
    x.fillText(info.clock || '17:45', W - 42, 44);
    x.textAlign = 'left';

    // RPM arc (left): sweep from 140° to 400° (260°)
    const cx = 168, cy = 262, R = 122;
    const a0 = (140 * Math.PI) / 180, a1 = (400 * Math.PI) / 180;
    x.lineWidth = 20; x.lineCap = 'round';
    x.strokeStyle = 'rgba(255,255,255,0.10)'; x.beginPath(); x.arc(cx, cy, R, a0, a1); x.stroke();
    const redFrac = Math.max(0.7, Math.min(0.95, (0.86 * 7800) / Math.max(3000, redline)));
    const aRed = a0 + (a1 - a0) * redFrac;
    x.strokeStyle = 'rgba(255,60,48,0.55)'; x.beginPath(); x.arc(cx, cy, R, aRed, a1); x.stroke();
    const aVal = a0 + (a1 - a0) * Math.max(0, Math.min(1.08, rpmN / 1.0));
    const grad = x.createLinearGradient(cx - R, cy, cx + R, cy); grad.addColorStop(0, '#e8ecf4'); grad.addColorStop(0.72, '#f6f7fa'); grad.addColorStop(1, '#ff4d3d');
    x.strokeStyle = grad; x.beginPath(); x.arc(cx, cy, R, a0, Math.min(a1, aVal)); x.stroke();
    // ticks + rpm digits (×1000)
    for (let i = 0; i <= 8; i++) {
      const a = a0 + (a1 - a0) * (i / 8); const tx = cx + Math.cos(a) * (R + 30), ty = cy + Math.sin(a) * (R + 30);
      x.fillStyle = i >= 7 ? '#ff6a5a' : 'rgba(225,232,245,0.86)'; x.font = '700 22px "Inter","Arial",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(String(i), tx, ty);
    }
    x.textAlign = 'center'; x.fillStyle = 'rgba(190,200,215,0.7)'; x.font = '600 16px "Inter","Arial",sans-serif'; x.fillText('x1000 r/min', cx, cy + 64);
    x.fillStyle = '#f5f7fb'; x.font = '800 40px "Inter","Arial",sans-serif'; x.fillText(String(Math.round(rpmN * redline)), cx, cy + 96);

    // speed (big)
    x.textAlign = 'right'; x.textBaseline = 'alphabetic'; x.fillStyle = '#ffffff'; x.font = '900 178px "Inter","Arial",sans-serif';
    x.fillText(String(kmh), 620, 300);
    x.textAlign = 'left'; x.fillStyle = 'rgba(220,230,245,0.78)'; x.font = '700 30px "Inter","Arial",sans-serif'; x.fillText('km/h', 634, 298);

    // gear box (right)
    rr(x, 800, 120, 176, 128, 22); x.fillStyle = 'rgba(255,255,255,0.06)'; x.fill(); x.strokeStyle = 'rgba(201,164,92,0.65)'; x.lineWidth = 3; x.stroke();
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = accent; x.font = '900 86px "Inter","Arial",sans-serif'; x.fillText(gearTxt, 888, 186);
    // efficiency / throttle bar
    const thr = Math.max(0, Math.min(1, info.throttle || 0));
    x.fillStyle = 'rgba(255,255,255,0.10)'; rr(x, 800, 268, 176, 14, 6); x.fill();
    x.fillStyle = 'rgba(120,200,150,0.9)'; rr(x, 800, 268, Math.max(6, 176 * thr), 14, 6); x.fill();
    x.fillStyle = 'rgba(200,210,225,0.65)'; x.font = '600 16px "Inter","Arial",sans-serif'; x.textAlign = 'left'; x.fillText('POWER', 800, 300);
    // fuel + temp bars
    x.fillStyle = 'rgba(255,255,255,0.12)'; rr(x, 800, 330, 84, 10, 5); x.fill(); x.fillStyle = 'rgba(201,164,92,0.9)'; rr(x, 800, 330, 84 * Math.max(0.05, Math.min(1, info.fuel == null ? 0.72 : info.fuel)), 10, 5); x.fill();
    x.fillStyle = 'rgba(255,255,255,0.12)'; rr(x, 892, 330, 84, 10, 5); x.fill(); x.fillStyle = info.coolantHot ? '#ff4d3d' : 'rgba(110,180,230,0.9)'; rr(x, 892, 330, 84 * Math.max(0.08, Math.min(1, info.coolant == null ? 0.5 : info.coolant)), 10, 5); x.fill();

    // indicator row (bottom) — ABS / TC / BRAKE / READY / LIGHTS — actually lit from state
    const ind = [
      { t: 'ABS', on: abs, col: '#ffb020' },
      { t: 'TC', on: slipping || abs, col: '#ffb020' },
      { t: 'BRAKE', on: braking, col: '#ff4d3d' },
      { t: 'READY', on: true, col: '#9fe6b0' },
    ];
    let ix = 40;
    for (const it of ind) {
      x.font = '800 22px "Inter","Arial",sans-serif'; const wTxt = x.measureText(it.t).width + 26;
      rr(x, ix, 392, wTxt, 40, 12); x.fillStyle = it.on ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.035)'; x.fill();
      x.strokeStyle = it.on ? it.col : 'rgba(255,255,255,0.14)'; x.lineWidth = 2.4; x.stroke();
      x.fillStyle = it.on ? it.col : 'rgba(255,255,255,0.24)'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(it.t, ix + wTxt / 2, 413);
      ix += wTxt + 12;
    }
    // footer: drive mode / zone
    x.textAlign = 'right'; x.fillStyle = 'rgba(210,220,235,0.8)'; x.font = '700 22px "Inter","Arial",sans-serif';
    const foot = [info.sub || '', info.mode || 'MANUAL'].filter(Boolean).join(' · ');
    x.fillText(foot, W - 42, 413);
  }
  draw({ kmh: 0, rpm: 0.1, gearLabel: 'P', mode: 'MANUAL', sub: '', throttle: 0, abs: false, braking: false });

  return {
    canvas, tex, mat, state,
    update(info) {
      const key = [info.kmh, Math.round((info.rpm || 0) * 200), info.gearLabel, info.gear, info.mode, info.sub, info.abs ? 1 : 0, info.braking ? 1 : 0, info.slip ? 1 : 0, Math.round((info.throttle || 0) * 20), info.clock || ''].join('|');
      if (key === state.last && state.data) return false;
      state.last = key; state.data = { ...info };
      draw(info); tex.needsUpdate = true; return true;
    },
    // test hook: which indicator cells are lit for the last drawn frame
    litIndicators() { const d = state.data || {}; return { ABS: !!d.abs, TC: !!(d.slip || d.abs), BRAKE: !!d.braking, READY: true }; },
  };
}

// ──────────────────────────────────────────────────────────────────────────── infotainment wallpaper (768×456, drawn once)
function makeInfotainmentScreen(THREE, opts) {
  const W = 768, H = 456;
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  const bg = x.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#0a1626'); bg.addColorStop(0.5, '#10233c'); bg.addColorStop(1, '#060b14');
  x.fillStyle = bg; x.fillRect(0, 0, W, H);
  // map-ish route graphic
  x.strokeStyle = 'rgba(120,160,210,0.22)'; x.lineWidth = 2;
  for (let i = 0; i < 9; i++) { x.beginPath(); x.moveTo(30 + i * 85, 0); x.bezierCurveTo(60 + i * 85, 150, -20 + i * 85, 300, 40 + i * 85, H); x.stroke(); }
  for (let i = 0; i < 6; i++) { x.beginPath(); x.moveTo(0, 80 + i * 70); x.bezierCurveTo(220, 50 + i * 70, 480, 120 + i * 70, W, 70 + i * 70); x.stroke(); }
  x.strokeStyle = '#e2c27a'; x.lineWidth = 7; x.lineCap = 'round'; x.shadowColor = '#e2c27a'; x.shadowBlur = 16;
  x.beginPath(); x.moveTo(90, 380); x.bezierCurveTo(190, 300, 250, 340, 330, 250); x.bezierCurveTo(420, 150, 520, 220, 660, 110); x.stroke(); x.shadowBlur = 0;
  x.fillStyle = '#e2c27a'; x.beginPath(); x.arc(660, 110, 11, 0, Math.PI * 2); x.fill(); x.fillStyle = '#ffffff'; x.beginPath(); x.arc(90, 380, 9, 0, Math.PI * 2); x.fill();
  // header
  x.fillStyle = 'rgba(6,10,18,0.72)'; rr(x, 22, 20, W - 44, 74, 18); x.fill();
  x.fillStyle = '#f1f4f9'; x.font = '800 34px "Inter","Arial",sans-serif'; x.textBaseline = 'middle'; x.textAlign = 'left'; x.fillText(opts.brand || 'VALKEN', 46, 58);
  x.fillStyle = 'rgba(226,194,122,0.95)'; x.font = '700 22px "Inter","Arial",sans-serif'; x.fillText((opts.model || '') + '  ·  NAVIGATION', 214, 60);
  x.textAlign = 'right'; x.fillStyle = 'rgba(235,240,248,0.9)'; x.font = '700 26px "Inter","Arial",sans-serif'; x.fillText('17:45', W - 46, 58);
  // climate + media tiles
  x.fillStyle = 'rgba(8,14,24,0.76)'; rr(x, 24, H - 112, 300, 86, 16); x.fill();
  x.fillStyle = 'rgba(200,212,228,0.72)'; x.font = '600 18px "Inter","Arial",sans-serif'; x.textAlign = 'left'; x.fillText('CLIMATE', 44, H - 88);
  x.fillStyle = '#ffffff'; x.font = '800 40px "Inter","Arial",sans-serif'; x.fillText('22.5°', 44, H - 52); x.fillText('22.5°', 168, H - 52);
  x.fillStyle = 'rgba(8,14,24,0.76)'; rr(x, W - 324, H - 112, 300, 86, 16); x.fill();
  x.fillStyle = 'rgba(200,212,228,0.72)'; x.font = '600 18px "Inter","Arial",sans-serif'; x.fillText('MEDIA · LO-FI', W - 304, H - 88);
  x.fillStyle = '#f1f4f9'; x.font = '700 26px "Inter","Arial",sans-serif'; x.fillText('SNOW DRIFT RADIO', W - 304, H - 52);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return { canvas: c, tex, mat: new THREE.MeshBasicMaterial({ map: tex, toneMapped: true }) };
}

// ──────────────────────────────────────────────────────────────────────────── luxury SUV cabin (VALKEN V-X5 Dom)
export function buildCockpitV415(THREE, params) {
  const { eye, cw, steerCenter, steerAxis } = params;
  const rig = new THREE.Group(); rig.name = 'cockpit_v415';
  const stats = { theme: params.theme || 'luxury_suv', meshes: 0, leds: 0, screens: 2, mats: 0 };
  const add = (mesh) => { rig.add(mesh); if (mesh.isMesh) stats.meshes++; return mesh; };
  const box = (w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); return add(m); };

  // ---- shared procedural textures / PBR materials
  const grain = makeLeatherNormalTexture(THREE, 256, 4152); grain.repeat.set(4, 4);
  const woodTex = makeWoodTexture(THREE, 512, 128, 4153); woodTex.repeat.set(2.4, 1.0);
  const emblemTex = makeWheelEmblemTexture(THREE, 'VALKEN');
  const M = {};
  M.leather = new THREE.MeshPhysicalMaterial({ color: 0x241b15, roughness: 0.62, metalness: 0.0, normalMap: grain, normalScale: new THREE.Vector2(0.45, 0.45), clearcoat: 0.06, clearcoatRoughness: 0.6, envMapIntensity: 0.28, sheen: 0.06, sheenRoughness: 0.7, sheenColor: new THREE.Color(0x4a3a2a) });
  M.leatherSoft = new THREE.MeshStandardMaterial({ color: 0x120f0d, roughness: 0.74, metalness: 0.0, normalMap: grain, normalScale: new THREE.Vector2(0.4, 0.4), envMapIntensity: 0.35 });
  M.leatherTan = new THREE.MeshPhysicalMaterial({ color: 0x4a3323, roughness: 0.62, metalness: 0.0, normalMap: grain, normalScale: new THREE.Vector2(0.45, 0.45), clearcoat: 0.05, clearcoatRoughness: 0.6, envMapIntensity: 0.3 });
  M.stitch = new THREE.MeshStandardMaterial({ color: 0xc9a45c, roughness: 0.82, metalness: 0.0, envMapIntensity: 0.2 });
  M.wood = new THREE.MeshPhysicalMaterial({ map: woodTex, color: 0xb8a48f, roughness: 0.38, metalness: 0.0, clearcoat: 0.35, clearcoatRoughness: 0.20, envMapIntensity: 0.30 });
  M.alu = new THREE.MeshStandardMaterial({ color: 0x767b84, roughness: 0.36, metalness: 0.85, envMapIntensity: 0.65 });
  M.chrome = new THREE.MeshStandardMaterial({ color: 0xaeb3ba, roughness: 0.16, metalness: 1.0, envMapIntensity: 1.0 });
  M.bezel = new THREE.MeshPhysicalMaterial({ color: 0x060708, roughness: 0.10, metalness: 0.45, clearcoat: 1.0, clearcoatRoughness: 0.06, envMapIntensity: 1.1 });
  M.headliner = new THREE.MeshStandardMaterial({ color: 0xa8a292, roughness: 0.96, metalness: 0.0, envMapIntensity: 0.10 });
  M.headlinerShade = new THREE.MeshStandardMaterial({ color: 0x918b7c, roughness: 0.96, metalness: 0.0, envMapIntensity: 0.08 });
  M.carpet = new THREE.MeshStandardMaterial({ color: 0x0d0d0f, roughness: 1.0, metalness: 0.0, envMapIntensity: 0.12 });
  M.rubber = new THREE.MeshStandardMaterial({ color: 0x0a0a0b, roughness: 0.86, metalness: 0.02, envMapIntensity: 0.25 });
  M.grilleMat = new THREE.MeshStandardMaterial({ color: 0x1d1f22, roughness: 0.48, metalness: 0.75, envMapIntensity: 0.9 });
  M.satin = new THREE.MeshStandardMaterial({ color: 0x3d4046, roughness: 0.34, metalness: 0.9, envMapIntensity: 1.1 });
  M.dashTop = new THREE.MeshStandardMaterial({ color: 0x1a1410, roughness: 0.94, metalness: 0.0, normalMap: grain, normalScale: new THREE.Vector2(0.35, 0.35), envMapIntensity: 0.05 });
  M.ambient = new THREE.MeshBasicMaterial({ color: 0xffb46a, toneMapped: true });
  M.warmLamp = new THREE.MeshBasicMaterial({ color: 0xfff1d6, toneMapped: true });
  stats.mats = Object.keys(M).length;

  const dashTopY = eye.y - 0.185;       // 1.065
  const dashZ = eye.z - 0.80;           // -1.15 (front of dash)
  const rearZ = eye.z - 0.535;          // -0.885 (driver-facing face, just ahead of the wheel plane)
  const half = cw / 2;                  // 0.9375

  // ---- dash body: leather top, wood veneer band, aluminum inlay, stitched seams, lower pad
  box(cw, 0.055, 0.345, M.dashTop, 0, dashTopY - 0.0275, (dashZ + rearZ) / 2 - 0.025);
  box(cw, 0.095, 0.030, M.wood, 0, dashTopY - 0.100, rearZ + 0.010);                       // walnut band
  box(cw, 0.007, 0.011, M.alu, 0, dashTopY - 0.049, rearZ + 0.014);                        // brushed inlay above wood
  box(cw * 0.96, 0.145, 0.055, M.leatherSoft, 0, dashTopY - 0.215, rearZ + 0.016);         // lower dash pad
  box(cw * 0.99, 0.085, 0.095, M.leatherSoft, 0, dashTopY - 0.325, rearZ - 0.012);         // knee bolster
  // double saddle stitching along the dash lip
  box(cw * 0.945, 0.0040, 0.005, M.stitch, 0, dashTopY - 0.032, rearZ + 0.022);
  box(cw * 0.945, 0.0040, 0.005, M.stitch, 0, dashTopY - 0.160, rearZ + 0.026);
  // ambient light line under the wood veneer + footwell glow
  box(cw * 0.955, 0.0050, 0.006, M.ambient, 0, dashTopY - 0.155, rearZ + 0.024);
  box(0.40, 0.0050, 0.006, M.ambient, -half * 0.46, dashTopY - 0.355, rearZ + 0.006);
  box(0.40, 0.0050, 0.006, M.ambient, half * 0.46, dashTopY - 0.355, rearZ + 0.006);
  // passenger-side grab handle (machined aluminum bar on the dash)
  { const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.42, 14), M.alu); bar.rotation.z = Math.PI / 2; bar.position.set(0.64, dashTopY - 0.104, rearZ + 0.042); add(bar);
    for (const sx of [-1, 1]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.045, 10), M.alu); post.rotation.x = Math.PI / 2; post.position.set(0.64 + sx * 0.18, dashTopY - 0.104, rearZ + 0.020); add(post); } }
  // center + driver-side vents: satin metal bezels with dark slats
  const vent = (vx, vy) => {
    box(0.150, 0.060, 0.024, M.satin, vx, vy, rearZ + 0.020);
    box(0.132, 0.043, 0.010, M.leatherSoft, vx, vy, rearZ + 0.030);
    for (let i = -1; i <= 1; i++) box(0.124, 0.005, 0.012, M.grilleMat, vx, vy + i * 0.012, rearZ + 0.032);
  };
  vent(-0.71, dashTopY - 0.098); vent(-0.52, dashTopY - 0.098); vent(0.29, dashTopY - 0.098); vent(0.48, dashTopY - 0.098);

  // ---- wide dual display: live cluster (floats above the dash behind the wheel) + centre infotainment
  const cluster = makeClusterScreen(THREE, { brand: 'VALKEN', model: 'V-X5 Dom', redline: 6400, accent: '#c9a45c' });
  {
    const n = new THREE.Vector3(0, 0.42, 0.907).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
    const cpos = new THREE.Vector3(steerCenter.x, dashTopY + 0.054, dashZ + 0.155);
    const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.500, 0.228, 0.020), M.bezel); bezel.position.copy(cpos).addScaledVector(n, -0.011); bezel.quaternion.copy(q); add(bezel);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.462, 0.200), cluster.mat); scr.position.copy(cpos).addScaledVector(n, 0.002); scr.quaternion.copy(q); scr.name = 'v415_cluster'; add(scr);
    cluster.plane = scr;
  }
  const info = makeInfotainmentScreen(THREE, { brand: 'VALKEN', model: 'V-X5 Dom' });
  {
    const n = new THREE.Vector3(0, 0.28, 0.96).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
    const cpos = new THREE.Vector3(0.055, dashTopY + 0.056, rearZ + 0.012);
    const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.335, 0.200, 0.018), M.bezel); bezel.position.copy(cpos).addScaledVector(n, -0.010); bezel.quaternion.copy(q); add(bezel);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.308, 0.183), info.mat); scr.position.copy(cpos).addScaledVector(n, 0.002); scr.quaternion.copy(q); scr.name = 'v415_infotainment'; add(scr);
  }

  // ---- steering wheel (leather · brushed spokes · VALKEN hub)
  const wheel = new THREE.Group(); wheel.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), steerAxis);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.186, 0.0215, 16, 56), M.leather); rim.name = 'v415_wheel_rim'; wheel.add(rim);
  { const mk = new THREE.Mesh(new THREE.BoxGeometry(0.030, 0.012, 0.030), M.leatherTan); mk.position.set(0, 0.186, 0.014); wheel.add(mk); }
  for (const sx of [-1, 1]) {
    const sp = new THREE.Mesh(new THREE.BoxGeometry(0.150, 0.034, 0.020), M.alu); sp.position.set(sx * 0.104, -0.004, 0.004); sp.rotation.z = sx * 0.10; wheel.add(sp);
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.070, 0.022, 0.012), M.leatherTan); pad.position.set(sx * 0.070, -0.004, 0.016); wheel.add(pad);
  }
  { const lo = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.150, 0.020), M.alu); lo.position.set(0, -0.104, 0.004); wheel.add(lo); }
  { const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.070, 0.040, 28), M.leather); hub.rotation.x = Math.PI / 2; hub.position.z = 0.006; wheel.add(hub);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.006, 8, 32), M.chrome); ring.position.z = 0.027; wheel.add(ring);
    const cap = new THREE.Mesh(new THREE.CircleGeometry(0.044, 28), new THREE.MeshStandardMaterial({ map: emblemTex, roughness: 0.30, metalness: 0.5, envMapIntensity: 1.1 })); cap.position.z = 0.0285; cap.name = 'v415_wheel_emblem'; wheel.add(cap); }
  { const col = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.078, 0.24, 16), M.leatherSoft); col.rotation.x = Math.PI / 2; col.position.set(0, 0, -0.15); wheel.add(col); }
  rig.add(wheel);

  // ---- centre console: leather tunnel · walnut top · gear selector · rotary dial · cupholders · armrest
  const conX = 0.11, conTop = eye.y - 0.36;     // ~0.89
  box(0.56, 0.22, 1.06, M.leather, conX, conTop - 0.12, -0.47);
  box(0.50, 0.016, 0.78, M.wood, conX, conTop + 0.011, -0.55);
  box(0.44, 0.085, 0.42, M.leather, conX, conTop + 0.058, -0.05);
  box(0.40, 0.004, 0.006, M.stitch, conX, conTop + 0.102, 0.0);
  box(0.40, 0.004, 0.006, M.stitch, conX, conTop + 0.102, -0.10);
  { box(0.115, 0.020, 0.28, M.alu, conX, conTop + 0.030, -0.63);
    const boot = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.050, 0.05, 18), M.leatherSoft); boot.position.set(conX, conTop + 0.056, -0.63); add(boot);
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.040, 0.044, 0.070, 22), M.leather); knob.position.set(conX, conTop + 0.110, -0.63); add(knob);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.010, 22), M.alu); cap.position.set(conX, conTop + 0.150, -0.63); add(cap);
    const gate = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.005, 0.15), new THREE.MeshBasicMaterial({ color: 0xe2c27a, toneMapped: true })); gate.position.set(conX + 0.05, conTop + 0.042, -0.63); add(gate);
  }
  { const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.030, 24), M.alu); dial.position.set(conX, conTop + 0.034, -0.48); add(dial);
    const dcap = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.030, 0.012, 24), M.bezel); dcap.position.set(conX, conTop + 0.054, -0.48); add(dcap); }
  for (const dx of [-0.145, 0.115]) { const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.014, 22), M.chrome); ring.position.set(conX + dx, conTop + 0.024, -0.37); add(ring);
    const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.037, 0.037, 0.016, 22), M.rubber); hole.position.set(conX + dx, conTop + 0.025, -0.37); add(hole); }
  { const sb = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.014, 22), M.alu); sb.position.set(conX - 0.17, conTop + 0.028, -0.72); add(sb);
    const led = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.0035, 8, 24), M.ambient); led.rotation.x = Math.PI / 2; led.position.set(conX - 0.17, conTop + 0.036, -0.72); add(led); }
  box(0.10, 0.010, 0.20, M.bezel, conX + 0.185, conTop + 0.024, -0.64);
  for (let i = 0; i < 3; i++) box(0.026, 0.005, 0.026, i === 0 ? M.warmLamp : M.alu, conX + 0.185, conTop + 0.032, -0.70 + i * 0.055);

  // ---- door cards (leather · walnut insert · armrest · handle · speaker · ambient strip · side glass)
  const sideGlassMat = new THREE.MeshPhysicalMaterial({ color: 0x0c1219, metalness: 0.25, roughness: 0.08, transparent: true, opacity: 0.14, depthWrite: false, envMapIntensity: 0.8, clearcoat: 0.5, clearcoatRoughness: 0.06, side: THREE.DoubleSide });
  for (const sx of [-1, 1]) {
    const dx = sx * (half - 0.028);
    box(0.05, 0.44, 1.34, M.leather, dx, eye.y - 0.26, -0.30);
    box(0.014, 0.062, 0.95, M.wood, dx - sx * 0.030, eye.y - 0.135, -0.32);
    box(0.016, 0.010, 0.95, M.alu, dx - sx * 0.030, eye.y - 0.098, -0.32);
    box(0.075, 0.060, 0.58, M.leatherTan, dx - sx * 0.045, eye.y - 0.335, -0.25);
    box(0.020, 0.018, 0.17, M.chrome, dx - sx * 0.040, eye.y - 0.112, -0.74);
    box(0.006, 0.006, 1.06, M.ambient, dx - sx * 0.032, eye.y - 0.168, -0.32);
    const spk = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.074, 0.012, 26), M.grilleMat); spk.rotation.z = Math.PI / 2; spk.position.set(dx - sx * 0.030, eye.y - 0.30, -0.88); add(spk);
    const spkR = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.006, 8, 28), M.alu); spkR.rotation.y = Math.PI / 2; spkR.position.set(dx - sx * 0.036, eye.y - 0.30, -0.88); add(spkR);
    box(0.075, 0.032, 1.30, M.dashTop, dx, eye.y - 0.03, -0.30);
    const wg = new THREE.Mesh(new THREE.PlaneGeometry(1.26, 0.44), sideGlassMat); wg.rotation.y = sx * Math.PI / 2; wg.position.set(sx * (half - 0.006), eye.y + 0.22, -0.30); add(wg);
  }

  // ---- A-pillars (dark leather) · ivory headliner · header · sun visors · overhead console · roof
  const wBotZ = dashZ - 0.01, wTopZ = eye.z - 0.39, wBotY = dashTopY + 0.02, wTopY = eye.y + 0.355;
  const beam = (x1, y1, z1, x2, y2, z2, r, mat) => {
    const p1 = new THREE.Vector3(x1, y1, z1), d = new THREE.Vector3(x2 - x1, y2 - y1, z2 - z1); const len = d.length();
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.12, len, 12), mat);
    m.position.copy(p1).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()); return add(m);
  };
  for (const sx of [-1, 1]) beam(sx * half * 0.985, wBotY, wBotZ, sx * half * 0.90, wTopY, wTopZ, 0.033, M.leatherSoft);
  box(cw * 0.95, 0.042, 0.105, M.headliner, 0, wTopY + 0.026, wTopZ + 0.052);
  box(cw * 0.94, 0.004, 0.004, M.stitch, 0, wTopY + 0.004, wTopZ + 0.045);
  box(cw * 0.99, 0.040, 1.40, M.headliner, 0, wTopY + 0.092, wTopZ + 0.76);
  for (const vx of [-0.44, 0.40]) box(0.34, 0.014, 0.12, M.headlinerShade, vx, wTopY + 0.006, wTopZ - 0.035, 0.06);
  box(0.22, 0.026, 0.085, M.bezel, 0.0, wTopY - 0.006, wTopZ + 0.070);
  for (const lx of [-0.060, 0.060]) { const ml = new THREE.Mesh(new THREE.CircleGeometry(0.014, 18), M.warmLamp); ml.rotation.x = Math.PI / 2; ml.position.set(lx, wTopY - 0.021, wTopZ + 0.070); add(ml); }
  const windMat = new THREE.MeshPhysicalMaterial({ color: 0x0c1219, metalness: 0.18, roughness: 0.08, transparent: true, opacity: 0.10, depthWrite: false, envMapIntensity: 0.55, clearcoat: 0.4, clearcoatRoughness: 0.09, side: THREE.DoubleSide });
  { const dy = wTopY - wBotY, dz = wTopZ - wBotZ, wlen = Math.hypot(dy, dz);
    const wind = new THREE.Mesh(new THREE.PlaneGeometry(cw * 0.93, wlen), windMat); wind.position.set(0, (wBotY + wTopY) / 2, (wBotZ + wTopZ) / 2); wind.rotation.x = Math.atan2(dz, dy); add(wind); }

  // ---- seats (semi-aniline leather with contrast piping)
  for (const [sx2, sw] of [[-0.40, 0.52], [0.43, 0.52]]) {
    box(sw, 0.70, 0.17, M.leatherTan, sx2, eye.y - 0.28, 0.26, 0.10);
    box(sw * 0.60, 0.20, 0.12, M.leatherTan, sx2, eye.y + 0.22, 0.285, 0.06);
    box(sw * 0.54, 0.19, 0.10, M.leather, sx2, eye.y + 0.20, 0.245, 0.06);
    box(sw * 0.80, 0.012, 0.012, M.stitch, sx2, eye.y - 0.02, 0.168);
  }
  // floor carpet under the dash so nothing shows through below
  box(cw * 0.98, 0.03, 1.5, M.carpet, 0, eye.y - 0.52, -0.45);

  // ---- ambient light control (garage '실내 앰비언트' color follows through)
  function setAmbient(hex) {
    if (hex === undefined || hex === null) return;
    M.ambient.color.setHex(hex).multiplyScalar(0.62);
    M.warmLamp.color.setHex(0xfff1d6);
  }
  function updateCluster(infoData) { return cluster.update(infoData); }

  stats.ledStripMats = [M.ambient, M.warmLamp].length;
  return { rig, wheel, windMat, sideGlassMat, cluster, infotainment: info, setAmbient, updateCluster, stats, M };
}
