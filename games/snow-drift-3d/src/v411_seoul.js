// SNOW DRIFT 3D — V4.11 · 서울 야간 빗길 고가도로(내부순환로풍) · 젖은 노면 라이트 스트릭 · 암행순찰차 · 미니멀 루트 맵
//
// 이 모듈은 main.js가 소유한 상태/렌더러를 건드리지 않고, ctx 콜백으로만 연결된다.
//   ① 노면 옆 스트리밍 연출: 콘크리트/투명 방음벽 · 나트륨 가로등(발광 + 글로우 + 노면 웜 풀) · 오버헤드 안내 표지판
//      (서울 구간 = 고속도로 진입 11,200–12,000 · 터널 출구 고속도로 14,400–16,000 · 도심 고가 23,600–30,000)
//   ② 젖은 노면 반사 스트릭: 앞차 테일램프 · 내 차 브레이크등 · 나트륨 가로등 · 암행순찰차 경광등을
//      하나의 InstancedMesh(가산 합성)로 노면에 그린다 (노면 평면 반사 위에 얹어 물광을 선명하게).
//   ③ 터널 구간(12,000–14,400 m) 천장등 글로우 보강.
//   ④ 암행순찰차: 일반 세단 외관으로 트래픽에 섞여 주행 → 과속(120 km/h+) 또는 근접 칼치기 시
//      숨김 그릴·후면 청·적 LED 점등 + 경광등 플래시 + 경고 HUD + addWanted(1) → 기존 추격/벌금(formatKRW) 연동.
//   ⑤ 근접 회피(칼치기) 콤보 + 한국 원화 보상.
//   ⑥ 상단 미니멀 루트 맵: 30 km 루프 실루엣 SVG + 현재 위치 점 + 구간명 + 주행 km.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';
import { makeGlowTexture, mulberry32 } from './textures.js';

// 서울 야간 빗길 밤 팔레트 (TIME_VIS.night 대신 이 프리셋에서만 사용)
export const SEOUL_NIGHT = {
  sunColor: 0x8ea6d8, sunInt: 0.52,
  hemiSky: 0x24324e, hemiGnd: 0x070a10, hemiInt: 0.40,
  fog: 0x070c16, fogD: 0.00098,
  env: 0.90, skyInt: 0.46, skyTint: [0.80, 0.92, 1.12],
  sunDir: [-0.30, 0.50, 0.55], lightK: 1.0, lamp: 1.0,
};

export const V411_RULES = {
  UNDERCOVER_SPEED_KMH: 120,
  UNDERCOVER_SPEED_SEC: 1.0,
  UNDERCOVER_RANGE_AHEAD: 110,
  UNDERCOVER_RANGE_BEHIND: 70,
  NEAR_MISS_MARGIN: 0.85,    // 어깨가 닿을 듯한 거리 = 플레이어 차량 충돌 반폭 + 0.85 m (차종별 자동)
  NEAR_MISS_MIN_KMH: 80,
  NEAR_MISS_REL: 6,
  NEAR_MISS_WINDOW: 4.0,
  NEAR_MISS_BASE: 5000,
  NEAR_MISS_MAX_COMBO: 5,
  ALERT_BANNER_SEC: 5.0,
  COOLDOWN_SEC: 18,
};

// 서울 구간(방음벽·나트륨 가로등·암행순찰차가 사는 곳): [시작 s, 끝 s)
export const SEOUL_RANGES = [[11200, 12000], [14400, 16000], [23600, 30000]];
export const SEOUL_BORE = [12000, 14400];
export const SEOUL_ZONE_START = 23860;

export function isSeoulRange(s) {
  const ss = ((s % 30000) + 30000) % 30000;
  for (const [a, b] of SEOUL_RANGES) if (ss >= a && ss < b) return true;
  return false;
}
export function seoulSegmentName(s) {
  const ss = ((s % 30000) + 30000) % 30000;
  if (ss >= SEOUL_BORE[0] && ss < SEOUL_BORE[1]) return '터널 구간';
  if (ss >= 11200 && ss < 12000) return '고속도로 진입';
  if (ss >= 14400 && ss < 16000) return '고속도로 합류';
  if (ss >= 23600) return '도심 고가';
  if (ss >= 16000) return '해안 구간';
  return '산악 구간';
}

const SEG = 200;            // 스트리밍 조각 길이 (m)
const BEHIND = 400, AHEAD = 800;
const MAX_STREAK = 84;

// ------------------------------------------------------------------ canvas textures
function canvas2d(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function texFrom(c, { repeat = true, srgb = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping; }
  t.anisotropy = 4;
  return t;
}

// 콘크리트 방음벽 한 패널(4 m × 3.95 m) — 판넬 이음새 + 빗줄 얼룩 + 거친 골재
function makeNoiseWallTexture() {
  const W = 256, H = 384, c = canvas2d(W, H), x = c.getContext('2d');
  const rnd = mulberry32(4111);
  x.fillStyle = '#8b8e94'; x.fillRect(0, 0, W, H);
  // large soft mottling
  for (let i = 0; i < 90; i++) {
    const gx = rnd() * W, gy = rnd() * H, r = 18 + rnd() * 60;
    const g = x.createRadialGradient(gx, gy, 0, gx, gy, r);
    const v = rnd();
    g.addColorStop(0, v > 0.5 ? 'rgba(176,178,184,0.10)' : 'rgba(52,55,62,0.12)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(gx - r, gy - r, r * 2, r * 2);
  }
  // aggregate speckle
  for (let i = 0; i < 2600; i++) {
    const v = 90 + Math.floor(rnd() * 110);
    x.fillStyle = `rgba(${v},${v + 2},${v + 6},${0.10 + rnd() * 0.16})`;
    x.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 1.6, 1 + rnd() * 1.6);
  }
  // vertical rain-streak stains (darker, from top)
  for (let i = 0; i < 26; i++) {
    const sx = rnd() * W, len = 40 + rnd() * 190, wdt = 1 + rnd() * 3;
    const g = x.createLinearGradient(0, 0, 0, len);
    g.addColorStop(0, 'rgba(28,32,40,0.34)'); g.addColorStop(1, 'rgba(28,32,40,0)');
    x.fillStyle = g; x.fillRect(sx, 0, wdt, len);
  }
  // panel joints: vertical seams at both edges + horizontal seam at 46 %
  x.fillStyle = 'rgba(26,29,35,0.85)'; x.fillRect(0, 0, 3, H); x.fillRect(W - 3, 0, 3, H);
  x.fillRect(0, Math.floor(H * 0.46), W, 3);
  x.fillStyle = 'rgba(210,214,220,0.22)'; x.fillRect(3, 0, 2, H); x.fillRect(W - 5, 0, 2, H);
  // bolt recesses on the seam columns
  x.fillStyle = 'rgba(24,26,32,0.7)';
  for (let k = 0; k < 4; k++) { x.beginPath(); x.arc(12, 34 + k * 100, 2.6, 0, 6.3); x.fill(); x.beginPath(); x.arc(W - 12, 34 + k * 100, 2.6, 0, 6.3); x.fill(); }
  // damp bottom band
  const gb = x.createLinearGradient(0, H - 90, 0, H);
  gb.addColorStop(0, 'rgba(18,22,30,0)'); gb.addColorStop(1, 'rgba(18,22,30,0.42)');
  x.fillStyle = gb; x.fillRect(0, H - 90, W, 90);
  return texFrom(c);
}

// 젖은 노면 라이트 스트릭 (위 = 광원 쪽 밝음 → 아래로 잦아드는 세로 번짐)
function makeStreakTexture() {
  const W = 64, H = 256, c = canvas2d(W, H), x = c.getContext('2d');
  const img = x.createImageData(W, H);
  for (let y = 0; y < H; y++) {
    const fy = y / (H - 1);
    for (let i = 0; i < W; i++) {
      const fx = (i / (W - 1) - 0.5) * 2;
      const a = Math.exp(-fx * fx * 5.2) * Math.pow(1 - fy, 1.35) * Math.min(1, fy * 10 + 0.35);
      const p = (y * W + i) * 4;
      img.data[p] = 255; img.data[p + 1] = 255; img.data[p + 2] = 255; img.data[p + 3] = Math.max(0, Math.min(255, a * 255));
    }
  }
  x.putImageData(img, 0, 0);
  return texFrom(c, { repeat: false });
}

// 가로등 노면 웜 풀 (타원형 가산 글로우)
function makePoolTexture() {
  const S = 128, c = canvas2d(S, S), x = c.getContext('2d');
  const g = x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(255,196,120,0.90)'); g.addColorStop(0.35, 'rgba(255,150,70,0.42)'); g.addColorStop(0.7, 'rgba(255,120,50,0.12)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, S, S);
  return texFrom(c, { repeat: false });
}

const SIGN_TEXTS = [
  ['서울 순환도로', '도심 방면 · 2.4 km'],
  ['서울 순환도로', '한강 · 도심 5.2 km'],
  ['도심 고가', '출구 800 m'],
  ['서울 순환도로', '터널 1.2 km'],
  ['고속도로 합류', '순환도로 진입'],
];
function makeSignTexture(lines) {
  const W = 512, H = 192, c = canvas2d(W, H), x = c.getContext('2d');
  x.fillStyle = '#0d4f33'; x.fillRect(0, 0, W, H);
  x.strokeStyle = '#e9efe9'; x.lineWidth = 6; x.strokeRect(7, 7, W - 14, H - 14);
  x.fillStyle = '#f4f8f3';
  x.textBaseline = 'middle';
  x.font = '700 60px "Noto Sans KR", "Malgun Gothic", "Apple SD Gothic Neo", sans-serif';
  x.fillText(lines[0], 42, 76);
  x.font = '600 34px "Noto Sans KR", "Malgun Gothic", "Apple SD Gothic Neo", sans-serif';
  x.fillStyle = '#cfe6da';
  x.fillText(lines[1], 44, 140);
  // forward arrow
  x.fillStyle = '#f4f8f3';
  x.beginPath(); x.moveTo(W - 74, 52); x.lineTo(W - 40, 52); x.lineTo(W - 40, 34); x.lineTo(W - 18, 66); x.lineTo(W - 40, 98); x.lineTo(W - 40, 80); x.lineTo(W - 74, 80); x.closePath(); x.fill();
  return texFrom(c, { repeat: false });
}

// ------------------------------------------------------------------ geometry helpers
function pushRibbon(acc, track, sA, sB, lat, y0, y1, uScale, v0, v1, step = 2) {
  const rows = Math.max(2, Math.round((sB - sA) / step) + 1);
  const base = acc.pos.length / 3;
  const f = {};
  for (let r = 0; r < rows; r++) {
    const s = sA + (sB - sA) * (r / (rows - 1));
    track.sample(s, f);
    const x = f.px + f.rx * lat, z = f.pz + f.rz * lat;
    acc.pos.push(x, y0, z, x, y1, z);
    acc.uv.push(s * uScale, v0, s * uScale, v1);
  }
  for (let r = 0; r < rows - 1; r++) {
    const a = base + r * 2, b = a + 1, c = a + 2, d = a + 3;
    acc.idx.push(a, b, c, b, d, c);
  }
}
function ribbonGeometry(acc) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(acc.pos), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(acc.uv), 2));
  g.setIndex(acc.idx);
  g.computeVertexNormals();
  return g;
}
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _sv = new THREE.Vector3();
const _yAxis = new THREE.Vector3(0, 1, 0);
function boxAt(x, y, z, yaw, sx, sy, sz) {
  const g = new THREE.BoxGeometry(1, 1, 1);
  _q.setFromAxisAngle(_yAxis, yaw);
  _m4.compose(_v.set(x, y, z), _q, _sv.set(sx, sy, sz));
  g.applyMatrix4(_m4);
  return g;
}
// 평면을 도로 위에 눕히기: 폭 X · 길이 Z
function groundQuadAt(x, y, z, yaw, sx, sz) {
  const g = new THREE.PlaneGeometry(1, 1);
  g.rotateX(-Math.PI / 2);
  _q.setFromAxisAngle(_yAxis, yaw);
  _m4.compose(_v.set(x, y, z), _q, _sv.set(sx, 1, sz));
  g.applyMatrix4(_m4);
  return g;
}
function mergeOrNull(list) {
  if (!list.length) return null;
  const m = mergeGeometries(list, false);
  list.forEach((g) => g.dispose());
  return m;
}

// ------------------------------------------------------------------ module
export function createSeoulNight(ctx) {
  const { track, worldContent, state, createTraffic } = ctx;
  const L = () => ctx.getL();
  const glowTex = makeGlowTexture('rgba(255,214,150,1)', 'rgba(255,120,60,0.35)');
  const whiteGlowTex = makeGlowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0.25)');
  const wallTex = makeNoiseWallTexture();
  const streakTex = makeStreakTexture();
  const poolTex = makePoolTexture();
  const signTexs = SIGN_TEXTS.map(makeSignTexture);
  // V4.11 CC0 1k concrete (Poly Haven concrete_wall_007) — 방음벽·콘크리트 기단. 없으면 절차적 캔버스로 폴백.
  const ccWall = ctx.tex && ctx.tex.concreteWall ? ctx.tex.concreteWall : null;
  const ccWallN = ctx.tex && ctx.tex.concreteWallN ? ctx.tex.concreteWallN : null;
  const ccWallArm = ctx.tex && ctx.tex.concreteWallArm ? ctx.tex.concreteWallArm : null;

  // shared materials (한 번만 생성 · 세그먼트가 공유)
  const matConcrete = new THREE.MeshStandardMaterial({
    map: ccWall || wallTex, normalMap: ccWallN || null, normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: ccWallArm || null, aoMap: ccWallArm || null, aoMapIntensity: 0.75,
    color: ccWall ? 0xb6bac2 : 0xa4a9b2, roughness: ccWall ? 1.0 : 0.52, metalness: ccWall ? 0.04 : 0.06, envMapIntensity: 0.7, side: THREE.DoubleSide,
  });
  const matAcrylic = new THREE.MeshStandardMaterial({ color: 0x9cbad6, transparent: true, opacity: 0.24, roughness: 0.12, metalness: 0.30, envMapIntensity: 1.1, side: THREE.DoubleSide, depthWrite: false });
  const matMetal = new THREE.MeshStandardMaterial({ color: 0x525964, roughness: 0.36, metalness: 0.78, envMapIntensity: 0.9 });
  const matLampHDR = new THREE.MeshBasicMaterial({ toneMapped: false });
  matLampHDR.color.setRGB(2.7, 1.38, 0.52);
  const matEdgeHDR = new THREE.MeshBasicMaterial({ toneMapped: false });
  matEdgeHDR.color.setRGB(1.35, 0.80, 0.36);
  const matGlowPts = new THREE.PointsMaterial({ map: glowTex, color: 0xffa653, size: 2.45, sizeAttenuation: true, transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending, depthWrite: false, fog: true });
  const matPool = new THREE.MeshBasicMaterial({ map: poolTex, color: 0xffa050, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false });
  const matSign = signTexs.map((t) => new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide, fog: true }));

  const overlayRoot = new THREE.Group(); overlayRoot.name = 'v411SeoulOverlay';
  worldContent.add(overlayRoot);
  // V4.11: two real sodium point lights follow the nearest lamp heads (lights the barriers, wet road and car body in orange)
  // Always visible (intensity 0 when off) so toggling the preset never changes the scene's light count → no shader recompiles
  const sodiumLights = [0, 1].map(() => { const l = new THREE.PointLight(0xffa14d, 0, 46, 1.62); l.visible = true; overlayRoot.add(l); return l; });
  const segs = new Map();     // segIdx -> { group, lamps: [{s, lat}] }
  let curSegIdx = -1;
  let tunnelGlow = null, tunnelGlowKey = -1;

  // ---- wet-road light streaks (InstancedMesh 1 draw call)
  const streakMat = new THREE.MeshBasicMaterial({ map: streakTex, color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false });
  const streakGeo = new THREE.PlaneGeometry(1, 1); streakGeo.rotateX(-Math.PI / 2);
  const streaks = new THREE.InstancedMesh(streakGeo, streakMat, MAX_STREAK);
  streaks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  streaks.frustumCulled = false; streaks.renderOrder = 3; streaks.layers.set(1);
  streaks.count = 0;
  streaks.setColorAt(0, new THREE.Color(0, 0, 0));   // instanceColor 버퍼 생성
  streaks.instanceColor.setUsage(THREE.DynamicDrawUsage);
  worldContent.add(streaks);
  const _col = new THREE.Color();
  let streakCount = 0;
  // V4.11: ahead-traffic tail-lamp glow (one Points draw call) — red-orange lamps that read in the dark rain
  const TAIL_MAX = 64;
  const tailPos = new Float32Array(TAIL_MAX * 3);
  const tailGeo = new THREE.BufferGeometry();
  tailGeo.setAttribute('position', new THREE.BufferAttribute(tailPos, 3));
  const tailMat = new THREE.PointsMaterial({ map: glowTex, color: 0xff3a1a, size: 1.05, sizeAttenuation: true, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, fog: true });
  const tailGlow = new THREE.Points(tailGeo, tailMat);
  tailGlow.frustumCulled = false; tailGlow.renderOrder = 2; tailGlow.visible = false;
  worldContent.add(tailGlow);
  let tailCount = 0;
  function pushStreak(sSource, lat, len, wid, r, g, b, bright) {
    if (streakCount >= MAX_STREAK) return;
    const sc = sSource - len * 0.5;
    track.sample(sc, _fS);
    const x = _fS.px + _fS.rx * lat, z = _fS.pz + _fS.rz * lat;
    _q.setFromAxisAngle(_yAxis, _fS.yaw);
    _m4.compose(_v.set(x, 0.036, z), _q, _sv.set(wid, 1, len));
    streaks.setMatrixAt(streakCount, _m4);
    _col.setRGB(r * bright, g * bright, b * bright);
    streaks.setColorAt(streakCount, _col);
    streakCount++;
  }
  const _fS = {};

  // ---- route map DOM
  const route = { wrap: null, path: null, dot: null, name: null, sub: null, seg: null, map: null, t: 0, lastSeg: '', introT: null };
  function initRouteMap() {
    route.wrap = document.getElementById('v411Route');
    route.path = document.getElementById('v411RoutePath');
    route.dot = document.getElementById('v411RouteDot');
    route.name = document.getElementById('v411RouteName');
    route.sub = document.getElementById('v411RouteSub');
    route.seg = document.getElementById('v411RouteSeg');
    if (!route.wrap || !route.path) return;
    const W = 150, H = 86, pad = 8;
    let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
    const pts = [];
    const LL = L();
    for (let s = 0; s < LL; s += 90) { const f = track.sample(s, {}); pts.push([f.px, f.pz]); minX = Math.min(minX, f.px); maxX = Math.max(maxX, f.px); minZ = Math.min(minZ, f.pz); maxZ = Math.max(maxZ, f.pz); }
    const sc = Math.min((W - pad * 2) / (maxX - minX), (H - pad * 2) / (maxZ - minZ));
    const ox = (W - (maxX - minX) * sc) / 2 - minX * sc, oz = (H - (maxZ - minZ) * sc) / 2 - minZ * sc;
    route.map = { sc, ox, oz, W, H };
    let d = '';
    for (let i = 0; i < pts.length; i++) d += (i ? 'L' : 'M') + (pts[i][0] * sc + ox).toFixed(1) + ' ' + (pts[i][1] * sc + oz).toFixed(1);
    d += 'Z';
    route.path.setAttribute('d', d);
    if (route.name) route.name.textContent = '서울 순환도로';
    if (route.sub) route.sub.textContent = `${(LL / 1000).toFixed(1)} km · 서울 도심 한 바퀴`;
    route.lastSeg = '';
  }
  function updateRouteMap(force) {
    if (!route.map || !route.dot) return;
    const f = track.sample(state.s, _fS);
    route.dot.setAttribute('cx', (f.px * route.map.sc + route.map.ox).toFixed(1));
    route.dot.setAttribute('cy', (f.pz * route.map.sc + route.map.oz).toFixed(1));
    if (route.seg) {
      const segName = seoulSegmentName(state.s);
      const txt = `${segName} · 주행 ${(state.dist / 1000).toFixed(1)} km`;
      if (force || txt !== route.lastSeg) { route.lastSeg = txt; route.seg.textContent = txt; }
    }
  }

  // ---- HUD alarm/combo DOM
  const hud = { alarm: null, alarmSub: null, combo: null, comboTxt: null, comboReward: null, alarmSig: '', comboT: 0 };
  function initHudDom() {
    hud.alarm = document.getElementById('v411Alarm');
    hud.alarmSub = document.getElementById('v411AlarmSub');
    hud.combo = document.getElementById('v411Combo');
    hud.comboTxt = document.getElementById('v411ComboTxt');
    hud.comboReward = document.getElementById('v411ComboReward');
  }

  // ---- undercover police sedan
  const uc = {
    active: false, mesh: null, mode: 'cruise', s: 0, lat: 0, v: 26, prevDs: null,
    leds: null, sprites: null, light: null, speedT: 0, alertT: 0, cooldown: 0, reason: '',
    triggers: 0, lastTrigger: null, flashes: 0, spawns: 0,
    // V4.19 smart intercept state machine: warn → overtake → block ↔ pincer (then release on wanted 0)
    phase: 'cruise', phaseT: 0, targetV: 0, blockDist: null, overtakes: 0, blocks: 0, pincers: 0, phaseLog: [], lastPhase: null,
    stats: { triggers: 0, speedTriggers: 0, nearMissTriggers: 0, escapes: 0 },
  };
  function ucPhaseLog(p) {
    uc.phaseLog.push({ t: +state.time.toFixed(2), phase: p, ds: Math.round(((uc.s - state.s) % L() + L() * 1.5) % L() - L() * 0.5), lat: +uc.lat.toFixed(2), v: +uc.v.toFixed(1), wanted: state.wanted || 0 });
    if (uc.phaseLog.length > 60) uc.phaseLog.shift();
    uc.lastPhase = p;
  }
  function ucSetPhase(p) {
    if (uc.phase === p) return;
    uc.phase = p; uc.phaseT = 0;
    if (p === 'overtake') uc.overtakes += 1; else if (p === 'block') uc.blocks += 1; else if (p === 'pincer') uc.pincers += 1;
    ucPhaseLog(p);
  }
  const stats = { nearMisses: 0, bestCombo: 0, combo: 0, lastMissT: -99, rewards: 0, streakPeak: 0, segBuilds: 0, lastReward: null, lastNearMiss: null };
  function buildUndercover() {
    const g = createTraffic('sedan', 6);
    g.visible = false;
    g.name = 'v411Undercover';
    const bb = new THREE.Box3().setFromObject(g);
    const topY = bb.max.y, rearZ = bb.max.z, frontZ = bb.min.z;
    const redM = new THREE.MeshBasicMaterial({ color: 0x120404, toneMapped: false });
    const blueM = new THREE.MeshBasicMaterial({ color: 0x040818, toneMapped: false });
    const ledGeo = new THREE.BoxGeometry(0.44, 0.085, 0.05);
    const mk = (mat, x, y, z) => { const m = new THREE.Mesh(ledGeo, mat); m.position.set(x, y, z); m.castShadow = false; g.add(m); return m; };
    // 리어(트렁크 상단)와 그릴(프론트)에 숨겨진 LED — 평상시엔 꺼져 있어 일반 세단으로 보인다
    const rearL = mk(redM, -0.44, topY * 0.58, rearZ + 0.02), rearR = mk(blueM, 0.44, topY * 0.58, rearZ + 0.02);
    const frontL = mk(redM, -0.44, topY * 0.40, frontZ - 0.02), frontR = mk(blueM, 0.44, topY * 0.40, frontZ - 0.02);
    const mkSprite = (hex) => { const m = new THREE.SpriteMaterial({ map: whiteGlowTex, color: hex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }); const sp = new THREE.Sprite(m); sp.scale.set(1.9, 1.9, 1); return sp; };
    const sRearL = mkSprite(0xff2a1a); sRearL.position.set(-0.44, topY * 0.56, rearZ + 0.12);
    const sRearR = mkSprite(0x2a5cff); sRearR.position.set(0.44, topY * 0.56, rearZ + 0.12);
    const sFrontL = mkSprite(0xff2a1a); sFrontL.position.set(-0.44, topY * 0.40, frontZ - 0.12);
    const sFrontR = mkSprite(0x2a5cff); sFrontR.position.set(0.44, topY * 0.40, frontZ - 0.12);
    g.add(sRearL, sRearR, sFrontL, sFrontR);
    const light = new THREE.PointLight(0xff2a1a, 0, 24, 1.8); light.position.set(0, topY + 0.4, 0);
    // V4.11: light lives directly under overlayRoot (always in the scene, intensity 0 when idle) → hiding the sedan never changes the light count
    overlayRoot.add(light);
    g.traverse((o) => { if (o.isMesh) o.layers.set(0); });
    g.layers.set(0);
    worldContent.add(g);
    uc.mesh = g; uc.leds = { redM, blueM, rearL, rearR, frontL, frontR }; uc.sprites = { sRearL, sRearR, sFrontL, sFrontR }; uc.light = light;
    uc.bb = { topY, rearZ, frontZ };
  }
  function setUcVisible(on) { if (uc.mesh) uc.mesh.visible = !!on; if (!on && uc.light) { uc.light.intensity = 0; uc.mesh.visible = false; } }
  function ucRespawnAhead(minAhead = 60, maxAhead = 150) {
    const LL = L();
    const lanes = [-3.6, 0, 3.6].filter((l) => Math.abs(l - state.lat) > 1.4);
    const lane = lanes[Math.floor(Math.random() * lanes.length)] ?? 0;
    uc.s = (((state.s + minAhead + Math.random() * (maxAhead - minAhead)) % LL) + LL) % LL;
    uc.lat = lane; uc.v = 25 + Math.random() * 4;
    uc.mode = 'cruise'; uc.speedT = 0; uc.alertT = 0; uc.prevDs = null; uc.spawns++; uc.phase = 'cruise'; uc.phaseT = 0; uc.targetV = 0; uc.blockDist = null;
    if (uc.mesh) uc.mesh.visible = true;
    uc.active = true;
  }
  function ucTrigger(reason, kind) {
    if (uc.mode !== 'cruise' || uc.cooldown > 0) return false;
    uc.mode = 'alert'; uc.alertT = 0; uc.reason = reason; uc.triggers++; uc.stats.triggers++;
    uc.phase = 'cruise'; uc.phaseT = 0; uc.overtakes = 0; uc.blocks = 0; uc.pincers = 0; uc.blockDist = null; uc.targetV = 0; uc.phaseLog.length = 0; ucSetPhase('warn');
    if (kind === 'speed') uc.stats.speedTriggers++; else if (kind === 'nearmiss') uc.stats.nearMissTriggers++;
    uc.lastTrigger = { reason, kind: kind || 'speed', t: +state.time.toFixed(2), s: Math.round(state.s), kmh: Math.round(Math.abs(state.speed) * 3.6) };
    const fine = ctx.getFine ? ctx.getFine(1) : 0;
    ctx.addWanted(1, `암행순찰차 · ${reason}`);
    ctx.audio.click(180);
    return true;
  }
  function ucSetLeds(on, time) {
    if (!uc.leds) return;
    if (!on) {
      uc.leds.redM.color.setRGB(0.07, 0.016, 0.016); uc.leds.blueM.color.setRGB(0.016, 0.03, 0.09);
      uc.sprites.sRearL.material.opacity = 0; uc.sprites.sRearR.material.opacity = 0;
      uc.sprites.sFrontL.material.opacity = 0; uc.sprites.sFrontR.material.opacity = 0;
      uc.light.intensity = 0;
      return;
    }
    const ph = (time * 6.4) % 2, onRed = ph < 1;
    const lvl = 0.68 + 0.32 * Math.abs(Math.sin(time * 17));
    // 양쪽 색을 모두 유지하되 지금 켜지는 쪽이 밝게 번쩍인다 (한 프레임에도 청·적 LED가 모두 보이도록)
    if (onRed) { uc.leds.redM.color.setRGB(0.20 + 5.2 * lvl, 0.06 + 0.34 * lvl, 0.03 + 0.16 * lvl); uc.leds.blueM.color.setRGB(0.06 + 0.20 * lvl, 0.14 + 0.55 * lvl, 0.10 + 2.4 * lvl); }
    else { uc.leds.blueM.color.setRGB(0.10 + 0.36 * lvl, 0.20 + 1.04 * lvl, 0.10 + 5.8 * lvl); uc.leds.redM.color.setRGB(0.06 + 2.3 * lvl, 0.03 + 0.16 * lvl, 0.02 + 0.08 * lvl); }
    uc.sprites.sRearL.material.opacity = onRed ? 0.95 * lvl : 0.34;
    uc.sprites.sFrontL.material.opacity = onRed ? 0.85 * lvl : 0.26;
    uc.sprites.sRearR.material.opacity = onRed ? 0.34 : 0.95 * lvl;
    uc.sprites.sFrontR.material.opacity = onRed ? 0.26 : 0.85 * lvl;
    uc.light.color.setHex(onRed ? 0xff2a1a : 0x2a5cff);
    uc.light.intensity = 6.5 * lvl;
  }

  // ---- segment builder
  // V4.14: 서울 빗길 1km 히어로 구간(23,800~24,800)은 기존 리본 방음벽·상자 가로등·타원 빛 풀을 그리지 않는다
  // (src/hero_seoul.js 의 실제 GLB 점포·3D 가로등·한글 네온이 이 구간을 대체한다).
  const HERO_RANGE = [23800, 24800];
  // V4.14: 터널 입구(12,000) 부근은 히어로 터널 키트(LED·제트팬)와 기존 터널 조명이 담당 — 기존 나트륨 풀/가로등 오버레이 제외
  const TUNNEL_CLEAR = [11830, 12420];
  function allowedIntervals(gs0, gs1) {
    const out = [];
    for (const [a, b] of SEOUL_RANGES) {
      let s0 = Math.max(gs0, a), s1 = Math.min(gs1, b);
      if (s1 - s0 <= 6) continue;
      const pieces = [[s0, s1]];
      for (const [ha, hb] of [HERO_RANGE, TUNNEL_CLEAR]) {
        const next = [];
        for (const [p0, p1] of pieces) {
          if (p1 <= ha || p0 >= hb) { next.push([p0, p1]); continue; }
          if (p0 < ha) next.push([p0, ha]);
          if (p1 > hb) next.push([hb, p1]);
        }
        pieces.length = 0; pieces.push(...next);
      }
      for (const [p0, p1] of pieces) if (p1 - p0 > 6) out.push([p0, p1]);
    }
    return out;
  }
  function buildSegment(segIdx) {
    const gs0 = segIdx * SEG, gs1 = gs0 + SEG;
    const ivs = allowedIntervals(gs0, gs1);
    if (!ivs.length) return null;
    const group = new THREE.Group(); group.name = 'v411seg_' + segIdx;
    const lamps = [];
    const conc = { pos: [], uv: [], idx: [] };
    const acryl = { pos: [], uv: [], idx: [] };
    const metalList = [], emisList = [], edgeList = [], poolList = [], glowPts = [];
    for (const [a, b] of ivs) {
      // 우측: 콘크리트 방음벽 (지면 아래 ~ 3.75 m)
      pushRibbon(conc, track, a, b, 8.86, -0.3, 3.75, 1 / 4, 0, 1, 2);
      // 좌측: 낮은 콘크리트 기단 + 투명 아크릴 방음판
      pushRibbon(conc, track, a, b, -8.86, -0.3, 1.0, 1 / 4, 0, 0.34, 2);
      pushRibbon(acryl, track, a, b, -8.86, 1.0, 3.75, 1 / 4, 0, 1, 2);
      // 좌측 방음판 프레임: 4 m 간격 포스트 + 상·하단 레일
      for (let s = Math.ceil(a / 4) * 4; s < b; s += 4) {
        track.sample(s, _fS);
        metalList.push(boxAt(_fS.px + _fS.rx * -8.86, 2.4, _fS.pz + _fS.rz * -8.86, _fS.yaw, 0.13, 2.75, 0.15));
      }
      for (let s = a; s < b; s += 40) {
        const s2 = Math.min(b, s + 40); if (s2 - s < 4) break;
        const mid = (s + s2) / 2; track.sample(mid, _fS);
        metalList.push(boxAt(_fS.px + _fS.rx * -8.86, 3.75, _fS.pz + _fS.rz * -8.86, _fS.yaw, 0.14, 0.10, s2 - s));
        metalList.push(boxAt(_fS.px + _fS.rx * -8.86, 1.02, _fS.pz + _fS.rz * -8.86, _fS.yaw, 0.14, 0.10, s2 - s));
      }
      // 우측 콘크리트 벽 상단 앵커등(작은 웜 화점) 8 m 간격
      for (let s = Math.ceil((a + 4) / 8) * 8; s < b; s += 8) {
        track.sample(s, _fS);
        edgeList.push(boxAt(_fS.px + _fS.rx * 8.80, 3.78, _fS.pz + _fS.rz * 8.80, _fS.yaw, 0.16, 0.07, 0.42));
      }
      // 나트륨 가로등: 44 m 간격, 좌우 교차. 기둥 + 암 + 발광 헤드 + 글로우 + 노면 웜 풀
      for (let s = Math.ceil((a + 10) / 44) * 44; s < b; s += 44) {
        const side = (Math.round(s / 44) % 2 === 0) ? 1 : -1;
        track.sample(s, _fS);
        const px = _fS.px, pz = _fS.pz, rx = _fS.rx, rz = _fS.rz, yaw = _fS.yaw;
        const poleLat = side * 8.32;
        metalList.push(boxAt(px + rx * poleLat, 4.3, pz + rz * poleLat, yaw, 0.17, 8.7, 0.17));
        metalList.push(boxAt(px + rx * poleLat, 0.45, pz + rz * poleLat, yaw, 0.36, 0.9, 0.36));
        // 암(arm): 기둥 상단에서 도로 쪽으로 2.9 m
        metalList.push(boxAt(px + rx * (side * 6.86), 8.46, pz + rz * (side * 6.86), yaw, 3.05, 0.11, 0.12));
        const headLat = side * 5.35;
        emisList.push(boxAt(px + rx * headLat, 8.34, pz + rz * headLat, yaw, 1.05, 0.10, 0.34));
        glowPts.push(px + rx * headLat, 8.18, pz + rz * headLat);
        // 노면 웜 풀 (도로 안쪽으로 절반쯤)
        const poolLat = side * 3.6;
        poolList.push(groundQuadAt(px + rx * poolLat, 0.04, pz + rz * poolLat, yaw, 11.5, 16));
        lamps.push({ s, lat: headLat, side });
      }
      // 오버헤드 안내 표지판 게이트: 400 m 마다 (조각당 최대 1개)
      const gantryS = Math.floor(a / 400) * 400 + 200;
      if (gantryS >= a + 30 && gantryS < b - 30) {
        track.sample(gantryS, _fS);
        const px = _fS.px, pz = _fS.pz, rx = _fS.rx, rz = _fS.rz, yaw = _fS.yaw;
        for (const side of [-1, 1]) {
          metalList.push(boxAt(px + rx * side * 8.4, 3.2, pz + rz * side * 8.4, yaw, 0.26, 6.9, 0.26));
        }
        metalList.push(boxAt(px, 6.55, pz, yaw, 17.1, 0.28, 0.28));
        metalList.push(boxAt(px, 5.5, pz, yaw, 17.1, 0.14, 0.18));
        const signIdx = ((Math.floor(gantryS / 400) % signTexs.length) + signTexs.length) % signTexs.length;
        // PlaneGeometry 의 앞면(+Z)은 rotation.y = yaw 일 때 뒤따라오는 차량(진행 반대 방향)을 향한다
        const panel = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 2.5), matSign[signIdx]);
        panel.position.set(px, 5.6, pz); panel.rotation.y = yaw;
        group.add(panel);
      }
    }
    const gConc = ribbonGeometry(conc); group.add(new THREE.Mesh(gConc, matConcrete));
    const gAcryl = ribbonGeometry(acryl); group.add(new THREE.Mesh(gAcryl, matAcrylic));
    const gm = mergeOrNull(metalList); if (gm) { const mm = new THREE.Mesh(gm, matMetal); mm.frustumCulled = false; group.add(mm); }
    const ge = mergeOrNull(emisList); if (ge) { const me = new THREE.Mesh(ge, matLampHDR); me.frustumCulled = false; group.add(me); }
    const gedge = mergeOrNull(edgeList); if (gedge) { const me = new THREE.Mesh(gedge, matEdgeHDR); me.frustumCulled = false; group.add(me); }
    const gp = mergeOrNull(poolList); if (gp) { const mp = new THREE.Mesh(gp, matPool); mp.frustumCulled = false; mp.renderOrder = 1; mp.layers.set(1); group.add(mp); }
    if (glowPts.length) {
      const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(glowPts), 3));
      const pts = new THREE.Points(pg, matGlowPts); pts.frustumCulled = false; pts.renderOrder = 2;
      group.add(pts);
    }
    overlayRoot.add(group);
    return { group, lamps };
  }
  function clearSegments() {
    for (const [, rec] of segs) { overlayRoot.remove(rec.group); rec.group.traverse((o) => { if (o.isMesh && o.geometry && !o.geometry.userData.sharedGeo) { /* geometry disposed below by list */ } }); rec.group.traverse((o) => { if ((o.isMesh || o.isPoints) && o.geometry) o.geometry.dispose(); }); }
    segs.clear(); curSegIdx = -1;
  }
  function updateSegments(s, force) {
    const LL = L();
    const segIdx = Math.floor((((s % LL) + LL) % LL) / SEG);
    if (!force && segIdx === curSegIdx) return;
    curSegIdx = segIdx;
    const want = new Set();
    for (let i = -Math.ceil(BEHIND / SEG); i <= Math.ceil(AHEAD / SEG); i++) {
      let gi = segIdx + i;
      if (gi < 0 || gi * SEG >= LL) continue;
      want.add(gi);
      if (!segs.has(gi)) {
        const rec = buildSegment(gi);
        if (rec) { segs.set(gi, rec); stats.segBuilds++; }
        else segs.set(gi, { group: new THREE.Group(), lamps: [], empty: true });
      }
    }
    for (const [gi, rec] of [...segs]) {
      if (!want.has(gi)) { overlayRoot.remove(rec.group); rec.group.traverse((o) => { if ((o.isMesh || o.isPoints) && o.geometry && o !== streaks) o.geometry.dispose(); }); segs.delete(gi); }
    }
  }
  function collectLamps(s) {
    const out = [];
    const LL = L();
    for (const [gi, rec] of segs) {
      for (const l of rec.lamps) {
        const ds = ((l.s - s) % LL + LL * 1.5) % LL - LL * 0.5;
        if (ds > -25 && ds < 150) out.push({ ds, s: l.s, lat: l.lat });
      }
    }
    return out;
  }

  // ---- tunnel ceiling glow (보어 12,000–14,400 m)
  const matTunnelGlow = new THREE.PointsMaterial({ map: glowTex, color: 0xffd9a4, size: 2.6, sizeAttenuation: true, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, fog: true });
  function updateTunnelGlow(s) {
    const LL = L();
    const ss = ((s % LL) + LL) % LL;
    const near = ss > SEOUL_BORE[0] - 200 && ss < SEOUL_BORE[1] + 200;
    if (!near) { if (tunnelGlow) { overlayRoot.remove(tunnelGlow); tunnelGlow.geometry.dispose(); tunnelGlow = null; tunnelGlowKey = -1; } return; }
    const key = Math.floor(ss / 40);
    if (key === tunnelGlowKey && tunnelGlow) return;
    tunnelGlowKey = key;
    const pts = [];
    const a = Math.max(SEOUL_BORE[0], ss - 120), b = Math.min(SEOUL_BORE[1], ss + 320);
    for (let sl = Math.ceil(a / 11) * 11; sl < b; sl += 11) {
      track.sample(sl, _fS);
      for (const lat of [-2.6, 2.6]) pts.push(_fS.px + _fS.rx * lat, 6.5, _fS.pz + _fS.rz * lat);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pts), 3));
    const np = new THREE.Points(g, matTunnelGlow); np.frustumCulled = false; np.renderOrder = 2;
    if (tunnelGlow) { overlayRoot.remove(tunnelGlow); tunnelGlow.geometry.dispose(); }
    tunnelGlow = np; overlayRoot.add(np);
  }

  // ---- main update
  function nearLatNow() { return (ctx.getNearLat ? ctx.getNearLat() : 1.0) + V411_RULES.NEAR_MISS_MARGIN; }
  // V4.11: build the undercover sedan (and its always-present PointLight) at boot so the scene's light count never changes
  // when the preset is toggled → three.js does not recompile every material program (keeps SwiftShader / mobile stable).
  try { buildUndercover(); setUcVisible(false); ucSetLeds(false, 0); } catch (e) { /* defer to first activation */ }
  let active = false;
  function setActive(on, opts = {}) {
    on = !!on;
    if (on === active) { if (on && opts.force) { updateSegments(state.s, true); } return; }
    active = on;
    if (on) {
      if (!uc.mesh) buildUndercover();
      initRouteMap(); initHudDom(); updateRouteMap(true);
      document.body.classList.add('seoul-mode');
      // V4.18: course banner expands for 3 s on start, then auto-collapses to a slim badge
      if (route.wrap) {
        route.wrap.classList.add('intro'); route.wrap.classList.remove('slim');
        if (route.introT) clearTimeout(route.introT);
        route.introT = setTimeout(() => { route.introT = null; if (route.wrap) { route.wrap.classList.remove('intro'); route.wrap.classList.add('slim'); } }, 3000);
      }
      updateSegments(state.s, true);
    } else {
      clearSegments(); updateTunnelGlow(-9999);
      if (tunnelGlow) { overlayRoot.remove(tunnelGlow); tunnelGlow.geometry.dispose(); tunnelGlow = null; tunnelGlowKey = -1; }
      uc.active = false; uc.mode = 'cruise'; uc.alertT = 0; uc.cooldown = 0; uc.speedT = 0; uc.prevDs = null; uc.phase = 'cruise'; uc.phaseT = 0; uc.targetV = 0; uc.blockDist = null;
      setUcVisible(false); ucSetLeds(false, 0);
      for (const l of sodiumLights) l.intensity = 0;
      hideAlarm(); hideCombo();
      document.body.classList.remove('seoul-mode');
      if (route.introT) { clearTimeout(route.introT); route.introT = null; }
      if (route.wrap) route.wrap.classList.remove('intro', 'slim');
      streakCount = 0; streaks.count = 0;
      tailCount = 0; tailGlow.visible = false; tailGeo.setDrawRange(0, 0);
    }
  }

  function showAlarm(reason) {
    if (!hud.alarm) return;
    hud.alarm.classList.add('on'); hud.alarm.classList.remove('compact');
    const fine = ctx.getFine ? ctx.getFine(state.wanted || 1) : 0;
    if (hud.alarmSub) hud.alarmSub.textContent = `${reason} · 벌금 ${ctx.formatKRW(fine)}`;
  }
  function hideAlarm() {
    if (!hud.alarm) return;
    hud.alarm.classList.remove('on', 'compact', 'chase');
    hud.alarmSig = '';
  }
  function hideCombo() { if (hud.combo) hud.combo.classList.remove('on'); }

  function triggerNearMiss(car, isUc) {
    const combo = (state.time - stats.lastMissT <= V411_RULES.NEAR_MISS_WINDOW) ? Math.min(V411_RULES.NEAR_MISS_MAX_COMBO, stats.combo + 1) : 1;
    stats.combo = combo; stats.lastMissT = state.time; stats.nearMisses++;
    if (combo > stats.bestCombo) stats.bestCombo = combo;
    const reward = V411_RULES.NEAR_MISS_BASE * combo;
    stats.rewards += reward;
    stats.lastReward = reward;
    stats.lastNearMiss = { t: +state.time.toFixed(2), combo, reward, lat: +state.lat.toFixed(2), carLat: +car.lat.toFixed(2), kmh: Math.round(Math.abs(state.speed) * 3.6) };
    ctx.gainCoins(reward, 'bonus');
    if (hud.combo) {
      hud.combo.classList.remove('on'); void hud.combo.offsetWidth; hud.combo.classList.add('on');
      if (hud.comboTxt) hud.comboTxt.textContent = `칼치기 ×${combo}`;
      if (hud.comboReward) hud.comboReward.textContent = `+${ctx.formatKRW(reward)}`;
      hud.comboT = state.time;
    }
    state.fovKick = Math.max(state.fovKick || 0, 0.5);
  }

  function update(dt, paused) {
    if (!active) return;
    const LL = L();
    // ① 스트리밍 연출 + 터널 글로우
    if (!paused) { updateSegments(state.s, false); updateTunnelGlow(state.s); }

    // ② 루트 맵 (4 Hz)
    route.t += dt;
    if (route.t >= 0.25 || paused) { route.t = 0; updateRouteMap(false); }

    // ③ 암행순찰차
    if (!uc.mesh) buildUndercover();
    const kmh = Math.abs(state.speed) * 3.6;
    const playing = state.mode === 'playing' && state.appMode === 'drive';
    // V4.11: near-miss window follows the player car's own collision half-width (911 1.95 m · sedan ~1.0 m + 0.85 m)
    const nearLat = nearLatNow();
    if (uc.cooldown > 0) uc.cooldown = Math.max(0, uc.cooldown - dt);
    if (!uc.active && playing) ucRespawnAhead();
    if (uc.active && uc.mesh) {
      const ds = ((uc.s - state.s) % LL + LL * 1.5) % LL - LL * 0.5;
      if (uc.mode === 'cruise') {
        // 트래픽에 섞여 흐르는 일반 세단
        const targetV = 26 + Math.sin(state.time * 0.31 + 1.7) * 1.6;
        uc.v += (targetV - uc.v) * Math.min(1, dt * 0.8);
        uc.s = (((uc.s + uc.v * dt) % LL) + LL) % LL;
        if (ds < -260 || ds > 760) ucRespawnAhead(60, 150);
        // 감지: 과속 120 km/h+ 지속 (이미 수배 중이어도 암행순찰차는 별도로 단속한다)
        if (playing && uc.cooldown <= 0 && ds > -V411_RULES.UNDERCOVER_RANGE_BEHIND && ds < V411_RULES.UNDERCOVER_RANGE_AHEAD && kmh >= V411_RULES.UNDERCOVER_SPEED_KMH) uc.speedT += dt;
        else uc.speedT = Math.max(0, uc.speedT - dt * 2.0);
        if (uc.speedT >= V411_RULES.UNDERCOVER_SPEED_SEC) { uc.speedT = 0; ucTrigger(`과속 ${Math.round(kmh)} km/h`, 'speed'); }
      } else {
        // 발각 → V4.19 스마트 차단 기동: warn → overtake (앞지르기) → block (앞지르기 차단) ↔ pincer (측면 압박)
        uc.alertT += dt; uc.phaseT += dt;
        const pv = Math.abs(state.speed);
        const clampLat = (v) => Math.max(-5.2, Math.min(5.2, v));
        const gapErrTo = (targetS) => ((targetS - uc.s) % LL + LL * 1.5) % LL - LL * 0.5;   // + = move ahead
        let targetV = 30;
        if (uc.phase === 'warn') {
          targetV = Math.max(24, pv);
          if (uc.phaseT >= 0.9) ucSetPhase(ds > 6 ? 'block' : 'overtake');
        } else if (uc.phase === 'overtake') {
          // 옆 차선으로 빠져나가 가속 → 플레이어를 앞지르고 앞으로 끼어든다
          const passSide = state.lat <= 0 ? 1 : -1;
          const passLat = clampLat(state.lat + passSide * 3.6);
          if (ds < 2.0) uc.lat += (passLat - uc.lat) * Math.min(1, dt * 1.9);
          else uc.lat += (state.lat - uc.lat) * Math.min(1, dt * 2.2);
          targetV = ds < 11 ? Math.min(62, pv + 11) : Math.max(24, pv - 1.5);
          if ((ds >= 11 && Math.abs(uc.lat - state.lat) < 1.0) || uc.phaseT > 12) ucSetPhase('block');
        } else if (uc.phase === 'block') {
          // 플레이어 바로 앞에서 속도를 맞추고 10~14 m 차간을 유지 — 플레이어가 옆으로 빠지면 측면 압박
          const gapA = gapErrTo(state.s + 11.5);
          targetV = Math.max(0, Math.min(62, pv + gapA * 0.95));
          uc.lat += (state.lat - uc.lat) * Math.min(1, dt * 2.6);
          uc.blockDist = ds;
          if (Math.abs(state.lat - uc.lat) > 1.2 && ds < 22) ucSetPhase('pincer');
          else if (ds < -50) ucSetPhase('overtake');
        } else if (uc.phase === 'pincer') {
          // 플레이어 옆에 나란히 붙어 차선 가장자리로 압박
          const side = Math.sign(uc.lat - state.lat) || (state.lat <= 0 ? 1 : -1);
          const gapA = gapErrTo(state.s + 1.5);
          targetV = Math.max(0, Math.min(62, pv + gapA * 1.2));
          const pressLat = clampLat(state.lat + side * 2.35);
          uc.lat += (pressLat - uc.lat) * Math.min(1, dt * 2.4);
          if (uc.phaseT > 4.2 || ds > 8) ucSetPhase('block');
        }
        uc.targetV = targetV;
        uc.v += (targetV - uc.v) * Math.min(1, dt * (uc.phase === 'overtake' ? 1.5 : 2.0));
        uc.v = Math.max(0, uc.v);
        uc.s = (((uc.s + uc.v * dt) % LL) + LL) % LL;
        uc.lat = clampLat(uc.lat);
        if (state.wanted === 0 && uc.alertT > 1.2) {
          uc.mode = 'cruise'; uc.cooldown = V411_RULES.COOLDOWN_SEC; uc.stats.escapes++; uc.reason = '';
          uc.phase = 'cruise'; uc.phaseT = 0; uc.targetV = 0; uc.blockDist = null; ucPhaseLog('release');
        }
      }
      // 근접 칼치기 감지 (플레이어가 암행순찰차 옆을 스칠 때)
      if (uc.mode === 'cruise' && playing && uc.cooldown <= 0 && uc.prevDs !== null && uc.prevDs > 0 && ds <= 0) {
        const gap = Math.abs(state.lat - uc.lat);
        if (gap < nearLat && kmh >= V411_RULES.NEAR_MISS_MIN_KMH && (Math.abs(state.speed) - uc.v) > 4) ucTrigger('근접 칼치기', 'nearmiss');
      }
      uc.prevDs = ds;
      // LED·경광등
      const alarmOn = uc.mode !== 'cruise';
      ucSetLeds(alarmOn, state.time);
      if (alarmOn) uc.flashes++;
      // 트랜스폼
      track.sample(uc.s, _fS);
      uc.mesh.position.set(_fS.px + _fS.rx * uc.lat, 0.015, _fS.pz + _fS.rz * uc.lat);
      uc.mesh.rotation.y = _fS.yaw;
      if (uc.light) uc.light.position.set(uc.mesh.position.x, (uc.bb ? uc.bb.topY : 1.85) + 0.4, uc.mesh.position.z);
    } else if (uc.mesh) {
      uc.mesh.visible = false;
    }

    // ③-b 경고 HUD
    if (hud.alarm) {
      if (uc.mode !== 'cruise') {
        if (uc.alertT < V411_RULES.ALERT_BANNER_SEC) {
          hud.alarm.classList.add('on'); hud.alarm.classList.remove('compact', 'chase');
          const fine = ctx.getFine ? ctx.getFine(state.wanted || 1) : 0;
          const sig = 'a|' + uc.reason + '|' + fine;
          if (hud.alarmSub && sig !== hud.alarmSig) { hud.alarmSig = sig; hud.alarmSub.textContent = `${uc.reason} · 벌금 ${ctx.formatKRW(fine)}`; }
        } else {
          hud.alarm.classList.add('on', 'compact', 'chase');
          const fine = ctx.getFine ? ctx.getFine(state.wanted || 1) : 0;
          const phLabel = uc.phase === 'block' ? '차단 기동' : uc.phase === 'pincer' ? '측면 압박' : uc.phase === 'overtake' ? '앞지르기 추격' : '추격 중';
          const sig = 'c|' + state.wanted + '|' + fine + '|' + phLabel;
          if (hud.alarmSub && sig !== hud.alarmSig) { hud.alarmSig = sig; hud.alarmSub.textContent = `${phLabel} · 수배 ${state.wanted}성 · 벌금 ${ctx.formatKRW(fine)}`; }
        }
      } else if (hud.alarm.classList.contains('on')) hideAlarm();
    }

    // ④ 근접 회피(칼치기) 콤보 — 일반 트래픽
    const cars = ctx.getTraffic ? ctx.getTraffic() : [];
    if (playing && !paused) {
      for (const t of cars) {
        if (!t.active) { t._v411PrevDs = null; continue; }
        const ds = ((t.s - state.s) % LL + LL * 1.5) % LL - LL * 0.5;
        const pds = t._v411PrevDs;
        t._v411PrevDs = ds;
        if (pds === null) continue;
        if (pds > 0 && ds <= 0 && (state.hitCd || 0) <= 0) {
          const gap = Math.abs(state.lat - t.lat);
          const rel = Math.abs(state.speed) - t.v;
          if (gap < nearLat && gap > 0.4 && kmh >= V411_RULES.NEAR_MISS_MIN_KMH && rel > V411_RULES.NEAR_MISS_REL) triggerNearMiss(t, false);
        }
      }
    }
    if (hud.combo && hud.combo.classList.contains('on') && state.time - hud.comboT > 2.4) hideCombo();
    // 콤보 창이 지나면 콤보 초기화
    if (state.time - stats.lastMissT > V411_RULES.NEAR_MISS_WINDOW && stats.combo > 0) stats.combo = 0;

    // ⑤-a 앞차 테일램프 발광점 (Points 1 draw call)
    const k = state.seoulK != null ? state.seoulK : 1;
    tailCount = 0;
    {
      const yT = 0.82;
      for (const t of cars) {
        if (!t.active) continue;
        const ds = ((t.s - state.s) % LL + LL * 1.5) % LL - LL * 0.5;
        if (ds < -22 || ds > 165 || tailCount + 2 > TAIL_MAX) continue;
        track.sample(t.s - (t.halfLen + 0.16), _fS);
        for (const side of [-0.62, 0.62]) {
          const lat = t.lat + side;
          tailPos[tailCount * 3] = _fS.px + _fS.rx * lat; tailPos[tailCount * 3 + 1] = yT; tailPos[tailCount * 3 + 2] = _fS.pz + _fS.rz * lat;
          tailCount++;
        }
      }
      if (uc.active && uc.mesh && uc.mesh.visible) {
        const dsU = ((uc.s - state.s) % LL + LL * 1.5) % LL - LL * 0.5;
        if (dsU > -22 && dsU < 165 && tailCount + 2 <= TAIL_MAX) {
          track.sample(uc.s - ((uc.bb ? uc.bb.rearZ : 2.5) + 0.18), _fS);
          for (const side of [-0.6, 0.6]) {
            const lat = uc.lat + side;
            tailPos[tailCount * 3] = _fS.px + _fS.rx * lat; tailPos[tailCount * 3 + 1] = yT; tailPos[tailCount * 3 + 2] = _fS.pz + _fS.rz * lat;
            tailCount++;
          }
        }
      }
      tailGeo.setDrawRange(0, tailCount);
      tailGeo.attributes.position.needsUpdate = true;
      tailGlow.visible = tailCount > 0 && k > 0.05;
    }
    // ⑤ 젖은 노면 스트릭
    streakCount = 0;
    const fade = (ds) => Math.max(0.18, Math.min(1, 1 - (ds - 40) / 110));
    // 일반 트래픽 테일램프
    for (const t of cars) {
      if (!t.active) continue;
      const ds = ((t.s - state.s) % LL + LL * 1.5) % LL - LL * 0.5;
      if (ds < -18 || ds > 150) continue;
      const b = 0.60 * fade(ds) * k;
      pushStreak(t.s - 2.35, t.lat - 0.62, 4.8, 0.54, 1.0, 0.17, 0.07, b);
      pushStreak(t.s - 2.35, t.lat + 0.62, 4.8, 0.54, 1.0, 0.17, 0.07, b);
    }
    // 암행순찰차 경광등 (플래시 중)
    if (uc.active && uc.mode !== 'cruise') {
      const ph = (state.time * 6.4) % 2, onRed = ph < 1;
      const lvl = 0.5 + 0.5 * Math.abs(Math.sin(state.time * 17));
      const ds = ((uc.s - state.s) % LL + LL * 1.5) % LL - LL * 0.5;
      if (ds > -25 && ds < 150) {
        if (onRed) { pushStreak(uc.s - 2.3, uc.lat - 0.44, 7.5, 0.80, 1.0, 0.16, 0.08, 1.15 * lvl * k); pushStreak(uc.s - 2.3, uc.lat - 0.44, 3.2, 2.0, 1.0, 0.12, 0.05, 0.42 * lvl * k); }
        else { pushStreak(uc.s - 2.3, uc.lat + 0.44, 7.5, 0.80, 0.18, 0.42, 1.0, 1.15 * lvl * k); pushStreak(uc.s - 2.3, uc.lat + 0.44, 3.2, 2.0, 0.12, 0.32, 1.0, 0.42 * lvl * k); }
      }
    }
    // 내 차 테일/브레이크등
    {
      const braking = state.braking || state.gear === 'P' || state.appMode !== 'drive';
      const b = braking ? 1.05 : 0.40;
      const len = braking ? 5.8 : 3.0;
      pushStreak(state.s - 2.25, state.lat - 0.62, len, 0.60, 1.0, 0.13, 0.06, b * k);
      pushStreak(state.s - 2.25, state.lat + 0.62, len, 0.60, 1.0, 0.13, 0.06, b * k);
    }
    // 나트륨 가로등 반사 기둥 + 실제 포인트 라이트 2개(가장 가까운 등)
    {
      const lampsNow = collectLamps(state.s);
      if (lampsNow.length) {
        lampsNow.sort((a, b) => Math.abs(a.ds - 24) - Math.abs(b.ds - 24));
        for (let i = 0; i < sodiumLights.length; i++) {
          const l = sodiumLights[i], rec = lampsNow[i];
          if (rec && Math.abs(rec.ds) < 140 && k > 0.05) {
            track.sample(rec.s, _fS);
            l.position.set(_fS.px + _fS.rx * rec.lat, 7.7, _fS.pz + _fS.rz * rec.lat);
            l.intensity = 26 * k;
          } else { l.intensity = 0; }
        }
        if (!paused) {
          for (const l of lampsNow) {
            const b = 0.30 * Math.max(0.18, Math.min(1, 1 - (l.ds - 50) / 120)) * k;
            pushStreak(l.s, Math.max(-5.2, Math.min(5.2, l.lat * 0.62)), 8.5, 1.55, 1.0, 0.56, 0.22, b);
          }
        }
      } else { for (const l of sodiumLights) l.intensity = 0; }
    }
    stats.streakPeak = Math.max(stats.streakPeak, streakCount);
    streaks.count = streakCount;
    streaks.instanceMatrix.needsUpdate = true;
    if (streaks.instanceColor) streaks.instanceColor.needsUpdate = true;
  }

  function reset() {
    stats.nearMisses = 0; stats.bestCombo = 0; stats.combo = 0; stats.lastMissT = -99; stats.rewards = 0; stats.lastReward = null; stats.lastNearMiss = null;
    uc.active = false; uc.mode = 'cruise'; uc.cooldown = 0; uc.speedT = 0; uc.alertT = 0; uc.triggers = 0; uc.lastTrigger = null; uc.prevDs = null; uc.phase = 'cruise'; uc.phaseT = 0; uc.targetV = 0; uc.blockDist = null; uc.overtakes = 0; uc.blocks = 0; uc.pincers = 0; uc.phaseLog.length = 0;
    uc.stats = { triggers: 0, speedTriggers: 0, nearMissTriggers: 0, escapes: 0 };
    setUcVisible(false); ucSetLeds(false, 0); hideAlarm(); hideCombo();
    streakCount = 0; streaks.count = 0;
  }

  return {
    setActive, update, reset,
    get active() { return active; },
    get stats() { return stats; },
    get undercover() { return uc; },
    debug: {
      state() {
        const rect = (id) => { const el = document.getElementById(id); if (!el) return null; const r = el.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; };
        return {
          active, k: +(state.seoulK || 0).toFixed(3), segments: [...segs.keys()].sort((a, b) => a - b), segmentCount: [...segs.values()].filter((r) => !r.empty).length,
          lamps: collectLamps(state.s).length, streakCount, streakPeak: stats.streakPeak, segBuilds: stats.segBuilds, tailCount,
          cc0: { wall: !!ccWall, wallN: !!ccWallN, wallArm: !!ccWallArm, asphaltArm: !!(ctx.tex && ctx.tex.asphaltArm) }, nearLat: +nearLatNow().toFixed(2),
          led: uc.leds ? { on: uc.mode !== 'cruise', red: uc.leds.redM.color.toArray().map((x) => +x.toFixed(2)), blue: uc.leds.blueM.color.toArray().map((x) => +x.toFixed(2)), rearOpacity: +uc.sprites.sRearL.material.opacity.toFixed(2), lightKind: uc.light.intensity > 0.05 } : null,
          tunnelGlow: !!tunnelGlow,
          undercover: { active: uc.active, mode: uc.mode, phase: uc.phase, phaseT: +uc.phaseT.toFixed(2), targetV: +uc.targetV.toFixed(1), blockDist: uc.blockDist != null ? Math.round(uc.blockDist) : null, overtakes: uc.overtakes, blocks: uc.blocks, pincers: uc.pincers, phaseLog: uc.phaseLog.map((e) => ({ ...e })), s: Math.round(uc.s), lat: +uc.lat.toFixed(2), v: +uc.v.toFixed(1), ds: Math.round(((uc.s - state.s) % L() + L() * 1.5) % L() - L() * 0.5), visible: !!(uc.mesh && uc.mesh.visible), ledsOn: uc.mode !== 'cruise', flashes: uc.flashes, reason: uc.reason, cooldown: +uc.cooldown.toFixed(1), triggers: uc.triggers, stats: { ...uc.stats }, lastTrigger: uc.lastTrigger },
          nearMiss: { count: stats.nearMisses, combo: stats.combo, bestCombo: stats.bestCombo, rewards: stats.rewards, lastReward: stats.lastReward, last: stats.lastNearMiss },
          route: { visible: document.body.classList.contains('seoul-mode'), rect: rect('v411Route'), name: route.name ? route.name.textContent : '', sub: route.sub ? route.sub.textContent : '', seg: route.seg ? route.seg.textContent : '', pathLen: route.path ? route.path.getAttribute('d').length : 0, dot: route.dot ? [route.dot.getAttribute('cx'), route.dot.getAttribute('cy')] : null },
          alarm: { on: !!(hud.alarm && hud.alarm.classList.contains('on')), compact: !!(hud.alarm && hud.alarm.classList.contains('compact')), text: hud.alarm ? hud.alarm.textContent : '', rect: rect('v411Alarm') },
          comboHud: { on: !!(hud.combo && hud.combo.classList.contains('on')), text: hud.combo ? hud.combo.textContent : '', rect: rect('v411Combo') },
          bodyClass: document.body.classList.contains('seoul-mode'),
        };
      },
      // 테스트/캡처용: 암행순찰차를 원하는 위치에 배치
      placeUndercover(o = {}) {
        if (!uc.mesh) buildUndercover();
        uc.active = true; uc.mode = o.mode || 'cruise'; uc.reason = o.reason || '';
        uc.s = (((state.s + (o.ds != null ? o.ds : 40)) % L()) + L()) % L();
        uc.lat = o.lat != null ? o.lat : 0; uc.v = o.v != null ? o.v : 26; uc.prevDs = null; uc.speedT = 0; uc.alertT = 0; uc.cooldown = 0;
        uc.mesh.visible = true;
        return { s: uc.s, lat: uc.lat, mode: uc.mode };
      },
      forceTrigger(reason = '과속 단속', kind = 'speed') { return ucTrigger(reason, kind); },
      reset,
    },
  };
}
