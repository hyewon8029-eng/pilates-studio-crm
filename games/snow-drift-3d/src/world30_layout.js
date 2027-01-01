// SNOW DRIFT 3D — V4.1.3 (roadmap V4.1.4) · 30 km streaming world · ZONING LAYOUT MODULE (staging)
// =====================================================================================================
// 75 chunks × 400 m = 30,000 m closed loop (150~200 km/h → 9~12 min per lap), 5 zones:
//   ALPINE  6.8 km (chunks  0–16)  설산 알파인        — 설산 패스 · 제설 기지 · 산악 구조소 · 샬레
//   REST    4.4 km (chunks 17–27)  산악 휴게소·캠핑   — 대형 휴게소 · 주유소 · 서킷 피트 · 캠핑장 · 전원주택
//   TUNNEL  4.8 km (chunks 28–39)  터널·고속도로      — 고속도로 1.2 km + 터널 2.4 km + 1.2 km · 톨게이트 · 대피소 · 단속 카메라 (주거·상가 0)
//   COAST   7.6 km (chunks 40–58)  해안선·선착장      — 해안 순찰대 · 선착장 · 등대 · 야시장 · 오션뷰 빌라
//   CITY    6.4 km (chunks 59–74)  네온 도심·상업지구  — 직업 건물 13동 · 상가 거리 · 아파트/펜트하우스
//
// Deterministic (seeded) generator: every facility is placed from (chunk, offset, side) anchors into a world-space
// OBB footprint and checked against the carriageway (ROAD_W = 14 → half 7 m + 4 m clearance) and against every
// previously placed footprint (√SAT separation ≥ 3 m).  `overlapAudit()` re-checks the finished layout from scratch.
//
// Pure ES module — NO three.js / DOM dependency so it runs in the browser bridge page (and in node).
// Mirrors the V4.1.1 data contracts in src/world.js (CIVIC_SLOTS fields) and src/properties.js (PROP_TEMPLATES,
// THEMES, property def fields) so src/world.js + src/properties.js can swap to it (see INTEGRATION.md).

export const WORLD30 = Object.freeze({
  version: 'world30-staging-1',
  seed: 30075,
  nch: 75,
  chunkLen: 400,
  L: 30000,          // 75 × 400 = 30,000 m exactly
  ds: 1,             // arc-length table spacing (m) → M = 30,000 samples
  roadHalf: 7.0,     // textures.js ROAD_W = 14 → carriageway half width 7 m
  roadClear: 4.0,    // min clearance from carriageway edge to any roadside building (m)
  nicheClear: 0.15,  // tunnel-wall emergency shelter alcove sits in the kerb (lat 7.2 → 0.2 m past the carriageway)
  buildingGap: 3.0,  // min separation between any two footprints (m)
  front: 13.15,      // civic front distance used by src/world.js buildCivicForChunk (kept for drop-in)
  tunnelPortalIn: 12000,   // s of the tunnel bore entrance  (chunk 30 start)
  tunnelPortalOut: 14400,  // s of the tunnel bore exit      (chunk 36 start)
  tunnelTollS: 11700,
  coastTollS: 16030,
});

// ------------------------------------------------------------------ zones (contiguous in s, wrap CITY → ALPINE)
export const ZONES = Object.freeze([
  { id: 'alpine', name: '설산 알파인 패스', short: '알파인', en: 'ALPINE PASS',       km: 6.8, chunks: 17, start: 0,  end: 17, s0: 0,     s1: 6800,  color: '#5b8fd6' },
  { id: 'rest',   name: '산악 휴게소 · 캠핑', short: '휴게소', en: 'REST STOP & CAMPING', km: 4.4, chunks: 11, start: 17, end: 28, s0: 6800,  s1: 11200, color: '#4f9e63' },
  { id: 'tunnel', name: '터널 · 고속도로',   short: '터널',  en: 'TUNNEL HIGHWAY',    km: 4.8, chunks: 12, start: 28, end: 40, s0: 11200, s1: 16000, color: '#8a8f98' },
  { id: 'coast',  name: '해안선 · 선착장',   short: '해안',  en: 'COASTLINE & PIER',  km: 7.6, chunks: 19, start: 40, end: 59, s0: 16000, s1: 23600, color: '#e08a3c' },
  { id: 'city',   name: '네온 도심 · 상업지구', short: '도심', en: 'NEON CITY',       km: 6.4, chunks: 16, start: 59, end: 75, s0: 23600, s1: 30000, color: '#9a6fd6' },
]);

export const ZONE_BY_ID = Object.freeze(Object.fromEntries(ZONES.map((z) => [z.id, z])));

// tunnel zone sub-segments (highway A 28–30 · bore 30–36 · highway B 36–40)
export const TUNNEL_SEGMENTS = Object.freeze({
  highwayIn:  { s0: 11200, s1: 12000, chunks: [28, 30] },
  bore:       { s0: 12000, s1: 14400, chunks: [30, 36] },
  highwayOut: { s0: 14400, s1: 16000, chunks: [36, 40] },
});

export function zoneOfS(s) {
  const w = ((s % WORLD30.L) + WORLD30.L) % WORLD30.L;
  for (const z of ZONES) if (w >= z.s0 && w < z.s1) return z;
  return ZONES[0];
}
export function chunkOfS(s) { return Math.floor((((s % WORLD30.L) + WORLD30.L) % WORLD30.L) / WORLD30.chunkLen) % WORLD30.nch; }
export function zoneOfChunk(ci) { ci = ((ci % WORLD30.nch) + WORLD30.nch) % WORLD30.nch; return zoneOfS(ci * WORLD30.chunkLen); }

// ------------------------------------------------------------------ deterministic PRNG (mulberry32, same as textures.js)
export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ------------------------------------------------------------------ 30 km centerline (closed, star-shaped polar curve)
// r(θ) = R0 · [ 1 + Σ base_k sin(kθ+p_k) + env(θ) · Σ hi_k sin(kθ+p_k) ]
//   · base harmonics 2·3·4  → the overall belt shape (large sweeping bends, tunnel zone is nearly straight)
//   · hi  harmonics 5·7·9   → the corner character (alpine / rest / coast sweepers, 7→9 corners)
//   · env(θ) = 1 − Σ depth·exp(−(Δθ/width)²)  → smooth "straightens" the high harmonics inside the tunnel zone
//     (θ ≈ 2.85 rad) and softens them in the city zone (θ ≈ 5.6 rad) so the tunnel highway reads as a crisp 2.4 km bore
//     and the downtown reads as a wide urban sweep.
// Because r(θ) > 0 for every θ, the polar curve is star-shaped around the origin → provably simple (no self-crossing).
// The dense polyline is then rescaled to EXACTLY 30,000 m and resampled at 1 m arc-length spacing (M = 30,000).
export const TRACK_SHAPE = Object.freeze({
  R0: 4700,
  base: [[2, 0.14, 5.1], [3, 0.06, 2.7], [4, 0.02, 3.3]],
  hi: [[5, 0.030, 1.0], [7, 0.050, 2.2], [9, 0.022, 0.4]],
  notch: [[2.85, 0.42, 0.92], [5.6, 0.35, 0.9]],   // [θ centre, width rad, depth]
});

export function radiusAtTheta(th) {
  let r = 1;
  for (const [k, a, p] of TRACK_SHAPE.base) r += a * Math.sin(k * th + p);
  let env = 1;
  for (const [c, w, d] of TRACK_SHAPE.notch) {
    let dth = th - c;
    dth = ((dth + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
    env -= d * Math.exp(-(dth / w) * (dth / w));
  }
  let hi = 0;
  for (const [k, a, p] of TRACK_SHAPE.hi) hi += a * Math.sin(k * th + p);
  return (r + env * hi) * TRACK_SHAPE.R0;
}

const _f = {};
export function makeTrack30() {
  const { L, ds } = WORLD30;
  const M = Math.floor(L / ds);               // 30,000
  const K = 120000;                           // dense polar samples (~0.25 m apart before scaling)
  const rawX = new Float64Array(K), rawZ = new Float64Array(K), cum = new Float64Array(K + 1);
  for (let i = 0; i < K; i++) {
    const th = (i / K) * Math.PI * 2;
    const r = radiusAtTheta(th);
    rawX[i] = Math.cos(th) * r; rawZ[i] = Math.sin(th) * r;
  }
  for (let i = 0; i < K; i++) {
    const j = (i + 1) % K;
    cum[i + 1] = cum[i] + Math.hypot(rawX[j] - rawX[i], rawZ[j] - rawZ[i]);
  }
  const sc = L / cum[K];                      // uniform scale → polyline length == exactly 30,000 m
  const px = new Float64Array(M), pz = new Float64Array(M);
  let seg = 0;
  for (let m = 0; m < M; m++) {
    const target = (m * ds) / sc;             // raw arc-length coordinate
    while (seg < K - 1 && cum[seg + 1] < target) seg++;
    const f = (target - cum[seg]) / (cum[seg + 1] - cum[seg] || 1);
    const j = (seg + 1) % K;
    px[m] = (rawX[seg] + f * (rawX[j] - rawX[seg])) * sc;
    pz[m] = (rawZ[seg] + f * (rawZ[j] - rawZ[seg])) * sc;
  }
  const tx = new Float64Array(M), tz = new Float64Array(M), rx = new Float64Array(M), rz = new Float64Array(M);
  const yaw = new Float64Array(M), curv = new Float64Array(M);
  for (let i = 0; i < M; i++) {
    const a = (i - 1 + M) % M, b = (i + 1) % M;
    let ux = px[b] - px[a], uz = pz[b] - pz[a];
    const l = Math.hypot(ux, uz) || 1; ux /= l; uz /= l;
    tx[i] = ux; tz[i] = uz; rx[i] = -uz; rz[i] = ux; yaw[i] = Math.atan2(-ux, -uz);
  }
  for (let i = 0; i < M; i++) {
    const a = (i - 1 + M) % M, b = (i + 1) % M;
    curv[i] = ((tx[b] - tx[a]) * rx[i] + (tz[b] - tz[a]) * rz[i]) / (2 * ds);   // same sign convention as src/world.js buildTrack
  }

  function sample(s, out = {}) {
    let f = (s / ds) % M; if (f < 0) f += M;
    const i0 = Math.floor(f) % M, i1 = (i0 + 1) % M, t = f - Math.floor(f);
    out.px = px[i0] + (px[i1] - px[i0]) * t;
    out.pz = pz[i0] + (pz[i1] - pz[i0]) * t;
    let ux = tx[i0] + (tx[i1] - tx[i0]) * t, uz = tz[i0] + (tz[i1] - tz[i0]) * t;
    const l = Math.hypot(ux, uz) || 1; ux /= l; uz /= l;
    out.tx = ux; out.tz = uz; out.rx = -uz; out.rz = ux;
    out.k = curv[i0] + (curv[i1] - curv[i0]) * t;
    out.yaw = Math.atan2(-ux, -uz);
    return out;
  }
  function place(s, lat, y, out) {
    const f = sample(s, _f);
    out.set(f.px + f.rx * lat, y, f.pz + f.rz * lat);
    return out;
  }
  function pointAt(s, lat = 0) {
    const f = sample(s, {});
    return { x: f.px + f.rx * lat, z: f.pz + f.rz * lat };
  }
  return { L, M, ds, px, pz, tx, tz, rx, rz, yaw, curv, sample, place, pointAt };
}

// ------------------------------------------------------------------ track verification statistics
export function trackStats(track) {
  const { L, M, ds, px, pz, curv, sample } = track;
  let tableLen = 0, stepMin = Infinity, stepMax = 0;
  const segLens = new Float64Array(M);
  for (let i = 0; i < M; i++) {
    const j = (i + 1) % M;
    const d = Math.hypot(px[j] - px[i], pz[j] - pz[i]);
    segLens[i] = d; tableLen += d; if (d < stepMin) stepMin = d; if (d > stepMax) stepMax = d;
  }
  const a = sample(0, {}), b = sample(L, {});
  const closedError = Math.hypot(a.px - b.px, a.pz - b.pz);
  // residual: walk from the last table point along its tangent by ds → does it land on point 0?
  const fLast = sample(L - ds, {});
  const closureResidual = Math.hypot(fLast.px + fLast.tx * ds - a.px, fLast.pz + fLast.tz * ds - a.pz);
  let minR = Infinity, minRs = 0, sumAbs = 0, maxAbs = 0;
  for (let i = 0; i < M; i++) {
    const k = Math.abs(curv[i]); sumAbs += k; if (k > maxAbs) maxAbs = k;
    if (k > 1e-12) { const r = 1 / k; if (r < minR) { minR = r; minRs = i; } }
  }
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (let i = 0; i < M; i++) { if (px[i] < x0) x0 = px[i]; if (px[i] > x1) x1 = px[i]; if (pz[i] < z0) z0 = pz[i]; if (pz[i] > z1) z1 = pz[i]; }
  const zones = ZONES.map((z) => {
    let mn = Infinity, sa = 0, n = 0;
    for (let i = Math.floor(z.s0); i < Math.floor(z.s1); i++) {
      const k = Math.abs(curv[i]); sa += k; n++; if (k > 1e-12 && 1 / k < mn) mn = 1 / k;
    }
    return { id: z.id, meanRadius: n / sa, minRadius: mn };
  });
  return { L, M, ds, tableLength: tableLen, closedError, closureResidual, stepMin, stepMax, minRadius: minR, minRadiusAtS: minRs, meanRadius: M / sumAbs, maxAbsCurvature: maxAbs, bbox: { x0, x1, z0, z1 }, zones };
}

// ------------------------------------------------------------------ OBB footprint helpers (2-D, world space)
// A footprint is an oriented rectangle: centre (cx,cz), tangent axis u = (ux,uz) (along s), right axis v = (vx,vz) (lateral),
// half extents hu (along road) and hv (lateral). Same orientation rule as src/world.js (local X = lateral, local −Z = +s).
export function makeObb(track, s, side, latFront, depth, len) {
  // latFront is SIGNED (negative = left of travel, positive = right); the body extends `depth` further to `side`
  const f = track.sample(s, {});
  const latC = latFront + side * (depth / 2);
  return {
    s, side, latFront, depth, len,
    cx: f.px + f.rx * latC, cz: f.pz + f.rz * latC,
    ux: f.tx, uz: f.tz, vx: f.rx, vz: f.rz,
    hu: len / 2, hv: depth / 2,
  };
}

// separating-axis gap: > 0 → separated (by at least that much along the best axis), ≤ 0 → overlapping / touching
export function obbSeparation(a, b) {
  const dx = b.cx - a.cx, dz = b.cz - a.cz;
  let maxGap = -Infinity;
  const axes = [[a.ux, a.uz], [a.vx, a.vz], [b.ux, b.uz], [b.vx, b.vz]];
  for (let i = 0; i < 4; i++) {
    const ax = axes[i][0], az = axes[i][1];
    const dist = Math.abs(dx * ax + dz * az);
    const ra = a.hu * Math.abs(a.ux * ax + a.uz * az) + a.hv * Math.abs(a.vx * ax + a.vz * az);
    const rb = b.hu * Math.abs(b.ux * ax + b.uz * az) + b.hv * Math.abs(b.vx * ax + b.vz * az);
    const gap = dist - ra - rb;
    if (gap > maxGap) maxGap = gap;
  }
  return maxGap;
}

export function obbPointDistance(obb, x, z) {
  const dx = x - obb.cx, dz = z - obb.cz;
  const lu = Math.abs(dx * obb.ux + dz * obb.uz) - obb.hu;
  const lv = Math.abs(dx * obb.vx + dz * obb.vz) - obb.hv;
  return Math.hypot(Math.max(0, lu), Math.max(0, lv));
}

// min distance (m) from the road centerline to the footprint — sampled at 1 m along s around the footprint
export function obbRoadDistance(track, obb, reach = 16) {
  let dmin = Infinity;
  const s0 = obb.s - obb.hu - reach, s1 = obb.s + obb.hu + reach;
  for (let s = s0; s <= s1; s += 1) {
    const f = track.sample(s, _f);
    const d = obbPointDistance(obb, f.px, f.pz);
    if (d < dmin) dmin = d;
  }
  return dmin;
}

// ------------------------------------------------------------------ mirrored game data (src/world.js · src/properties.js, V4.1.1)
// 17 job buildings — ids / dims / names / roles / actions / colours copied 1:1 from CIVIC_SLOTS.
export const CIVIC_META = Object.freeze({
  cafe:       { len: 18, depth: 9,  h: 5.4, name: '카페 · 편의점',     en: 'CAFE & MART',          role: 'barista',     action: 'shop-cafe',         tpl: 'cafe',     job: null,        color: 0x2a2f32, accent: 0xC8A96A },
  tuning:     { len: 20, depth: 10, h: 6.0, name: '정비소 · 튜닝샵',   en: 'TUNING GARAGE',        role: 'mechanic',    action: 'shop-tuning',       tpl: 'garage',   job: null,        color: 0x25292f, accent: 0xD08A3E },
  dealer:     { len: 22, depth: 12, h: 7.2, name: '자동차 전시장',     en: 'CAR DEALERSHIP',       role: 'dealer',      action: 'shop-cars',         tpl: 'showroom', job: null,        color: 0x1e252d, accent: 0x9FC3D6 },
  police:     { len: 16, depth: 9,  h: 5.8, name: '경찰서',            en: 'POLICE STATION',       role: 'police',      action: 'job-police',        tpl: 'public',   job: 'police',    color: 0x222c3d, accent: 0x6E8FC7 },
  gas:        { len: 16, depth: 8,  h: 4.4, name: '주유소',            en: 'GAS STATION',          role: 'gas',         action: 'fuel',              tpl: 'hub',      job: null,        color: 0x2a2c30, accent: 0xD9B877 },
  hospital:   { len: 18, depth: 10, h: 7.4, name: '병원',              en: 'HOSPITAL',             role: 'doctor',      action: 'job-paramedic',     tpl: 'public',   job: 'paramedic', color: 0xb9c0c8, accent: 0xD9503F },
  fire:       { len: 18, depth: 10, h: 6.2, name: '소방서',            en: 'FIRE STATION',         role: 'firefighter', action: 'job-fire',          tpl: 'garage',   job: 'fire',      color: 0x4a2622, accent: 0xE0A23A },
  logistics:  { len: 22, depth: 12, h: 7.0, name: '물류 허브',         en: 'LOGISTICS HUB',        role: 'dispatcher',  action: 'job-logistics',     tpl: 'hub',      job: 'truck',     color: 0x2b3138, accent: 0x8FB6D6 },
  airport:    { len: 20, depth: 10, h: 6.4, name: '공항 셔틀 터미널',  en: 'AIRPORT TERMINAL',     role: 'pilot',       action: 'job-airport',       tpl: 'hub',      job: 'airport',   color: 0x232a34, accent: 0x7FC8E8 },
  vip:        { len: 18, depth: 10, h: 5.6, name: 'VIP 라운지',        en: 'VIP LOUNGE',           role: 'concierge',   action: 'job-limo',          tpl: 'showroom', job: 'limo',      color: 0x1c1e24, accent: 0xC8A96A },
  rental:     { len: 18, depth: 10, h: 5.4, name: '렌터카 센터',       en: 'RENTAL CENTER',        role: 'rental',      action: 'job-rental',        tpl: 'showroom', job: 'rental',    color: 0x22262c, accent: 0xB8A8E0 },
  photo:      { len: 16, depth: 9,  h: 5.2, name: '포토 스튜디오',     en: 'PHOTO STUDIO',         role: 'photographer', action: 'job-photographer', tpl: 'office',   job: 'photographer', color: 0x1f2228, accent: 0xD8C8FF },
  club:       { len: 20, depth: 12, h: 6.2, name: '클럽 · DJ 라운지',  en: 'CLUB LOUNGE',          role: 'dj',          action: 'job-dj',            tpl: 'cafe',     job: 'dj',        color: 0x181a20, accent: 0x9E7DFF },
  realty:     { len: 16, depth: 9,  h: 5.0, name: '부동산 사무소',     en: 'REALTY OFFICE',        role: 'realtor',     action: 'property',          tpl: 'office',   job: 'realtor',   color: 0x282523, accent: 0xC8A96A },
  snowplow:   { len: 20, depth: 10, h: 6.0, name: '알파인 제설 기지',  en: 'ALPINE PLOW BASE',     role: 'snowplow',    action: 'job-snowplow',      tpl: 'garage',   job: 'snowplow',  color: 0x2a3038, accent: 0xDCE8F5 },
  coastguard: { len: 18, depth: 9,  h: 5.6, name: '해안 순찰대',       en: 'COAST GUARD',          role: 'coastguard',  action: 'job-coastguard',    tpl: 'public',   job: 'coastguard', color: 0x20303a, accent: 0x4FC3D9 },
  circuit:    { len: 22, depth: 11, h: 6.6, name: '서킷 피트',         en: 'CIRCUIT PIT',          role: 'pitcrew',     action: 'job-racer',         tpl: 'garage',   job: 'racer',     color: 0x22242a, accent: 0xFF4A6A },
});

// zone landmark facilities (new in the 30 km world — pad-built in the integrator, footprints audited here)
export const LANDMARK_META = Object.freeze({
  rescue:     { len: 18, depth: 10, h: 5.4,  front: 13.4, name: '산악 구조소',     en: 'MOUNTAIN RESCUE',       color: 0x243243, accent: 0xE05A47 },
  viewpoint:  { len: 20, depth: 9,  h: 5.0,  front: 13.6, name: '전망 휴게소',     en: 'VIEWPOINT REST',        color: 0x2b2f2a, accent: 0xC8A96A },
  reststop:   { len: 44, depth: 14, h: 6.8,  front: 22.0, name: '대형 휴게소',     en: 'REST STOP PLAZA',       color: 0x2a2c30, accent: 0xD9B877 },
  campsite:   { len: 64, depth: 26, h: 3.2,  front: 15.0, name: '캠핑장',          en: 'CAMPGROUND',            color: 0x263a2a, accent: 0x7FC86A },
  portal:     { len: 20, depth: 10, h: 5.6,  front: 13.5, name: '터널 관리동',     en: 'TUNNEL CONTROL',        color: 0x2a2f36, accent: 0xFFB347 },
  shelter:    { len: 9,  depth: 2.5, h: 3.0, front: 7.2,  name: '비상 대피소',     en: 'EMERGENCY SHELTER',     color: 0x3a3f45, accent: 0x5FD4FF, niche: true },
  pier:       { len: 26, depth: 46, h: 1.2,  front: 11.0, name: '선착장',          en: 'PIER & MARINA',         color: 0x4a4034, accent: 0x5FD4FF },
  lighthouse: { len: 8,  depth: 8,  h: 18.0, front: 16.0, name: '등대',            en: 'LIGHTHOUSE',            color: 0xd8dde3, accent: 0xE0503F },
  market:     { len: 34, depth: 12, h: 4.2,  front: 14.0, name: '해안 야시장',     en: 'NIGHT MARKET',          color: 0x3a2a22, accent: 0xFFAA4A },
});

export const FUEL_META = Object.freeze({ len: 24, depth: 11, h: 5.2, front: 13.5 });

// property templates mirrored from src/properties.js PROP_TEMPLATES (w along road, d lateral, h height, base price)
export const PROP_TEMPLATES = Object.freeze({
  studio:    { name: '원룸·오피스텔', en: 'STUDIO',          w: 6.6, d: 5.4,  h: 3.4,  base: 1000 },
  townhouse: { name: '타운하우스',    en: 'TOWNHOUSE',       w: 7.2, d: 6.6,  h: 6.4,  base: 2600 },
  house:     { name: '단독주택',      en: 'DETACHED HOUSE',  w: 8.6, d: 7.2,  h: 3.9,  base: 3400 },
  chalet:    { name: '산장 샬레',     en: 'ALPINE CHALET',   w: 9.6, d: 7.6,  h: 5.6,  base: 4200 },
  villa:     { name: '해안 빌라',     en: 'COAST VILLA',     w: 9.2, d: 7.8,  h: 6.8,  base: 5800 },
  apartment: { name: '도심 아파트',   en: 'CITY APARTMENT',  w: 7.4, d: 10.5, h: 15.0, base: 6500 },
  penthouse: { name: '펜트하우스',    en: 'PENTHOUSE',       w: 8.6, d: 11.5, h: 24.0, base: 9200 },
});
const THEMES = [
  { id: 'nordic', wall: 0xe9e5dd, accent: 0x8a6a4c, roof: 0x2f3338, floor: 0x9a7e60, sofa: 0xcfc4b2, bed: 0xefeae0 },
  { id: 'pine',   wall: 0xcfc8bb, accent: 0x4c5a4a, roof: 0x2a2f2c, floor: 0x8a6c4c, sofa: 0x9aa08c, bed: 0xe6e2d6 },
  { id: 'sunset', wall: 0xe6d6c2, accent: 0xb0763c, roof: 0x3a3430, floor: 0xa07c54, sofa: 0xc4a58a, bed: 0xf0e6d6 },
  { id: 'marine', wall: 0xdfe4e6, accent: 0x5c7a88, roof: 0x2c343c, floor: 0x9c8466, sofa: 0x8fa3ac, bed: 0xeaf0f2 },
  { id: 'neon',   wall: 0x3a3e45, accent: 0xc8a96a, roof: 0x202328, floor: 0x54585e, sofa: 0x8a8f98, bed: 0xd8d4ce },
  { id: 'sakura', wall: 0xece2e0, accent: 0x9a6a72, roof: 0x3f3a3c, floor: 0xb08a6e, sofa: 0xc9b0ae, bed: 0xf4ecea },
  { id: 'amber',  wall: 0xe6dcc6, accent: 0xb8862e, roof: 0x35302a, floor: 0x9a7448, sofa: 0xbfa77e, bed: 0xf2ead8 },
  { id: 'slate',  wall: 0xa9b0b6, accent: 0x5a6f82, roof: 0x2a2e34, floor: 0x6f7680, sofa: 0x8e98a2, bed: 0xdce2e6 },
];
const BIOME_NAMES = { alpine: ['설산 알파인 패스', 1.00], rest: ['산악 휴게소', 1.08], tunnel: ['터널·고속도로', 0.86], coast: ['노을 해안도로', 1.28], city: ['네온 도심', 1.42] };
const BIOME_PREFIX = {
  alpine: ['설산', '알파인', '스노우', '프로스트', '글레이셔', '아이스'],
  rest:   ['숲속', '휴게소', '전망대', '숲가', '숲나루', '데크'],
  coast:  ['해안', '노을', '바다', '선셋', '파도', '해변'],
  city:   ['네온', '도심', '다운타운', '시티', '미드타운', '스카이'],
};
const TYPE_WORD = { studio: '스튜디오', townhouse: '타운하우스', house: '하우스', chalet: '샬레', villa: '빌라', apartment: '아파트', penthouse: '펜트하우스' };

// ------------------------------------------------------------------ placement requests (anchors → solved s)
// 17 job buildings by zone character:
//   ALPINE 1 · REST 2 · TUNNEL 0 (infrastructure only) · COAST 1 · CITY 13
export const CIVIC_REQUESTS = Object.freeze([
  { id: 'snowplow',   ci: 5,  off: 110, side: -1 },   // alpine    s =  2110
  { id: 'gas',        ci: 19, off: 120, side: 1  },   // rest      s =  7720 (rest-stop fuel)
  { id: 'circuit',    ci: 26, off: 120, side: -1 },   // rest      s = 10520 (winding circuit pit)
  { id: 'coastguard', ci: 45, off: 120, side: -1 },   // coast     s = 18120 (landward)
  { id: 'logistics',  ci: 59, off: 220, side: 1  },   // city      s = 23820 (city gate / highway exit)
  { id: 'cafe',       ci: 60, off: 90,  side: 1  },
  { id: 'realty',     ci: 60, off: 290, side: -1 },
  { id: 'tuning',     ci: 61, off: 110, side: -1 },
  { id: 'dealer',     ci: 62, off: 100, side: 1  },
  { id: 'photo',      ci: 62, off: 300, side: -1 },
  { id: 'police',     ci: 63, off: 110, side: -1 },
  { id: 'hospital',   ci: 64, off: 110, side: 1  },
  { id: 'fire',       ci: 65, off: 110, side: -1 },
  { id: 'rental',     ci: 66, off: 110, side: 1  },
  { id: 'vip',        ci: 67, off: 110, side: -1 },
  { id: 'club',       ci: 68, off: 110, side: 1  },
  { id: 'airport',    ci: 69, off: 110, side: -1 },
]);

export const LANDMARK_REQUESTS = Object.freeze([
  { kind: 'rescue',     ci: 11, off: 140, side: 1  },                 // alpine
  { kind: 'viewpoint',  ci: 14, off: 90,  side: 1  },                 // alpine
  { kind: 'reststop',   ci: 18, off: 140, side: 1  },                 // rest
  { kind: 'campsite',   ci: 22, off: 200, side: -1 },                 // rest
  { kind: 'portal',     ci: 29, off: 320, side: -1, name: '터널 입구 관리동', en: 'TUNNEL CONTROL · IN'  },   // s 11920
  { kind: 'portal',     ci: 36, off: 60,  side: 1,  name: '터널 출구 관리동', en: 'TUNNEL CONTROL · OUT' },   // s 14460
  { kind: 'shelter',    ci: 31, off: 200, side: 1  },                 // tunnel bore s 12600
  { kind: 'shelter',    ci: 33, off: 200, side: -1 },                 // tunnel bore s 13400
  { kind: 'shelter',    ci: 35, off: 200, side: 1  },                 // tunnel bore s 14200
  { kind: 'pier',       ci: 47, off: 200, side: 1  },                 // coast (seaward, +lat)
  { kind: 'lighthouse', ci: 52, off: 120, side: -1 },                 // coast (landward cliff)
  { kind: 'market',     ci: 56, off: 200, side: -1 },                 // coast
]);

export const FUEL_REQUESTS = Object.freeze([
  { ci: 8,  off: 230, side: 1,  name: '알파인 주유소', en: 'ALPINE FUEL' },
  { ci: 24, off: 200, side: -1, name: '휴게소 주유소', en: 'REST FUEL' },
  { ci: 37, off: 200, side: -1, name: '고속도로 주유소', en: 'HIGHWAY FUEL' },
  { ci: 50, off: 200, side: -1, name: '해안 주유소', en: 'COAST FUEL' },
  { ci: 73, off: 200, side: 1,  name: '도심 주유소', en: 'CITY FUEL' },
]);

export const TOLL_REQUESTS = Object.freeze([
  { id: 'toll-tunnel', s: 11700, name: '산악 터널 톨게이트', en: 'TUNNEL TOLL · HI-PASS', fee: 3000, accent: 0xffb347 },
  { id: 'toll-coast',  s: 16030, name: '해안도로 톨게이트', en: 'COAST TOLL · HI-PASS',  fee: 5000, accent: 0x5fd4ff },
]);

export const CAMERA_REQUESTS = Object.freeze([
  { ci: 2,  off: 220, side: 1,  limit: 70 },   // alpine
  { ci: 12, off: 140, side: -1, limit: 70 },   // alpine
  { ci: 21, off: 180, side: 1,  limit: 70 },   // rest
  { ci: 28, off: 180, side: 1,  limit: 90 },   // highway in
  { ci: 32, off: 220, side: 1,  limit: 90 },   // tunnel bore
  { ci: 38, off: 200, side: -1, limit: 90 },   // highway out
  { ci: 43, off: 250, side: 1,  limit: 80 },   // coast
  { ci: 54, off: 200, side: -1, limit: 80 },   // coast
  { ci: 62, off: 260, side: 1,  limit: 60 },   // city
  { ci: 70, off: 200, side: -1, limit: 60 },   // city
]);

// property plans — 76 homes across the 4 residential zones (tunnel/highway: 0 residences per zoning rule)
export const PROP_PLANS = Object.freeze({
  alpine: { count: 20, chunks: [0, 17],  templates: ['chalet', 'chalet', 'house', 'chalet', 'house', 'townhouse'], front: [12.6, 0.8], sides: (ci, k) => ((ci * 3 + k) % 2 === 0 ? 1 : -1) },
  rest:   { count: 16, chunks: [17, 28], templates: ['house', 'chalet', 'townhouse', 'house', 'townhouse', 'studio'], front: [12.7, 0.8], sides: (ci, k) => ((ci + k) % 2 === 0 ? 1 : -1) },
  coast:  { count: 22, chunks: [40, 59], templates: ['villa', 'villa', 'house', 'villa', 'townhouse', 'villa'], front: [12.8, 1.4], sides: () => -1 },
  city:   { count: 18, chunks: [59, 75], templates: ['apartment', 'penthouse', 'apartment', 'townhouse', 'apartment', 'penthouse'], front: [13.15, 0.0], sides: (ci, k) => ((ci + k) % 2 === 0 ? 1 : -1), cityFront: true },
});
const PROP_OFF_RANGES = [[26, 64], [150, 90], [290, 80]];   // [min, span] of the 3 candidate offsets inside a 400 m chunk

// ------------------------------------------------------------------ solver helpers
function roadClearanceReq(kind, meta) {
  return (kind === 'landmark' && meta && meta.niche) ? WORLD30.nicheClear : WORLD30.roadClear;
}

function resolveAnchored(track, placed, req) {
  // search ±maxShift along s in 6 m steps (deterministic order: 0, +6, −6, +12, −12 …) until the footprint is clean
  const zone = req.zone || zoneOfS(req.s);
  const maxShift = req.maxShift ?? 72;
  for (let k = 0; k <= maxShift; k += 6) {
    const signs = k === 0 ? [0] : [1, -1];
    for (const sg of signs) {
      const s = req.s + sg * k;
      if (s < zone.s0 + 14 || s > zone.s1 - 14) continue;
      const obb = makeObb(track, s, req.side, req.latFront, req.depth, req.len);
      if (obbRoadDistance(track, obb) - WORLD30.roadHalf < req.roadClearReq) continue;
      let ok = true;
      for (let i = 0; i < placed.length; i++) if (obbSeparation(obb, placed[i].obb) < WORLD30.buildingGap) { ok = false; break; }
      if (ok) return { s, obb };
    }
  }
  return null;
}

function candidateClean(track, placed, cand) {
  const obb = makeObb(track, cand.s, cand.side, cand.latFront, cand.depth, cand.len);
  if (obbRoadDistance(track, obb) - WORLD30.roadHalf < WORLD30.roadClear) return null;
  for (let i = 0; i < placed.length; i++) if (obbSeparation(obb, placed[i].obb) < WORLD30.buildingGap) return null;
  return obb;
}

function shuffledOrder(n, rnd) {
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; }
  return a;
}

// ------------------------------------------------------------------ main generator
export function generateWorld30Layout(opts = {}) {
  const seed = opts.seed ?? WORLD30.seed;
  const track = opts.track || makeTrack30();
  const rnd = mulberry32(seed);
  const CH = WORLD30.chunkLen;
  const placed = [];          // { id, kind, zone, ci, s, side, latFront, depth, len, roadClearReq, obb }
  const civic = [], properties = [], fuel = [], landmarks = [], tolls = [], cameras = [];
  const problems = [];

  // ---- 1) 17 job buildings (civic slots)
  for (const rq of CIVIC_REQUESTS) {
    const meta = CIVIC_META[rq.id];
    const s0 = rq.ci * CH + rq.off;
    const zone = zoneOfS(s0);
    const latFront = rq.side * WORLD30.front;           // ±13.15 — identical to buildCivicForChunk `front`
    const res = resolveAnchored(track, placed, { s: s0, side: rq.side, latFront, depth: meta.depth, len: meta.len, roadClearReq: WORLD30.roadClear, zone });
    if (!res) { problems.push('civic:' + rq.id); continue; }
    const rec = {
      id: rq.id, kind: 'civic', zone: zone.id, ci: chunkOfS(res.s), s: res.s, side: rq.side, lat: rq.side * 11.0, latFront,
      len: meta.len, depth: meta.depth, h: meta.h, name: meta.name, en: meta.en, role: meta.role, action: meta.action,
      tpl: meta.tpl, job: meta.job, color: meta.color, accent: meta.accent,
    };
    civic.push(rec);
    placed.push({ id: 'civic:' + rq.id, kind: 'civic', zone: zone.id, ci: rec.ci, s: rec.s, side: rq.side, latFront, depth: meta.depth, len: meta.len, roadClearReq: WORLD30.roadClear, obb: res.obb });
  }

  // ---- 2) zone landmarks
  for (const rq of LANDMARK_REQUESTS) {
    const meta = LANDMARK_META[rq.kind];
    const s0 = rq.ci * CH + rq.off;
    const zone = zoneOfS(s0);
    const rc = roadClearanceReq('landmark', meta);
    const latFront = rq.side * meta.front;
    const res = resolveAnchored(track, placed, { s: s0, side: rq.side, latFront, depth: meta.depth, len: meta.len, roadClearReq: rc, zone });
    if (!res) { problems.push('landmark:' + rq.kind + '@' + s0); continue; }
    const rec = {
      id: 'lm-' + rq.kind + '-' + String(landmarks.length + 1).padStart(2, '0'), kind: rq.kind, zone: zone.id, ci: chunkOfS(res.s), s: res.s, side: rq.side,
      latFront, len: meta.len, depth: meta.depth, h: meta.h,
      name: rq.name || meta.name, en: rq.en || meta.en, color: meta.color, accent: meta.accent, niche: !!meta.niche,
    };
    landmarks.push(rec);
    placed.push({ id: 'landmark:' + rec.id, kind: 'landmark', zone: zone.id, ci: rec.ci, s: rec.s, side: rq.side, latFront, depth: meta.depth, len: meta.len, roadClearReq: rc, obb: res.obb });
  }

  // ---- 3) standalone fuel stations (the 6th fuel point is the civic 'gas' building in REST)
  for (const rq of FUEL_REQUESTS) {
    const s0 = rq.ci * CH + rq.off;
    const zone = zoneOfS(s0);
    const F = FUEL_META;
    const latFront = rq.side * F.front;
    const res = resolveAnchored(track, placed, { s: s0, side: rq.side, latFront, depth: F.depth, len: F.len, roadClearReq: WORLD30.roadClear, zone, maxShift: 84 });
    if (!res) { problems.push('fuel@' + s0); continue; }
    const rec = {
      id: 'fuel-' + String(fuel.length + 1).padStart(2, '0'), kind: 'fuel', zone: zone.id, ci: chunkOfS(res.s), s: res.s, side: rq.side,
      latFront, len: F.len, depth: F.depth, h: F.h, name: rq.name, en: rq.en,
    };
    fuel.push(rec);
    placed.push({ id: 'fuel:' + rec.id, kind: 'fuel', zone: zone.id, ci: rec.ci, s: rec.s, side: rq.side, latFront, depth: F.depth, len: F.len, roadClearReq: WORLD30.roadClear, obb: res.obb });
  }

  // ---- 4) toll gates (road-spanning gantries — audited separately: posts at ±8.0 m, booth at +9.5 m)
  for (const rq of TOLL_REQUESTS) {
    tolls.push({ id: rq.id, kind: 'toll', zone: zoneOfS(rq.s).id, ci: chunkOfS(rq.s), s: rq.s, name: rq.name, en: rq.en, fee: rq.fee, accent: rq.accent, postLat: 8.0, boothLat: 9.5, beamY: 6.45 });
  }
  // ---- 5) speed cameras (roadside poles at lat side·7.55 — shoulder, outside the 7 m carriageway)
  CAMERA_REQUESTS.forEach((rq, i) => {
    const s = rq.ci * CH + rq.off;
    cameras.push({ id: 'cam-' + String(i + 1).padStart(2, '0'), kind: 'camera', zone: zoneOfS(s).id, ci: chunkOfS(s), s, side: rq.side, limit: rq.limit, poleLat: 7.55 });
  });

  // ---- 6) 76 real-estate properties (zone plans, round-robin across chunks in seeded order)
  let num = 0;
  for (const z of ZONES) {
    const plan = PROP_PLANS[z.id];
    if (!plan) continue;                                 // tunnel zone: no residences
    const [c0, c1] = plan.chunks;
    // candidate grid: for every chunk in the zone, 3 candidates (k = 0,1,2)
    const grid = [];
    for (let ci = c0; ci < c1; ci++) {
      const row = [];
      for (let k = 0; k < 3; k++) {
        const [mn, span] = PROP_OFF_RANGES[k];
        const s = ci * CH + mn + rnd() * span;
        const side = plan.sides(ci, k);
        const latFront = side * (plan.front[0] + rnd() * plan.front[1]);
        row.push({ ci, k, s, side, latFront });
      }
      grid.push(row);
    }
    const placedInZone = [];
    for (let round = 0; round < 3 && placedInZone.length < plan.count; round++) {
      const order = shuffledOrder(grid.length, rnd);
      for (const gi of order) {
        if (placedInZone.length >= plan.count) break;
        const cand = grid[gi][round];
        if (!cand) continue;
        const template = plan.templates[placedInZone.length % plan.templates.length];
        const T = PROP_TEMPLATES[template];
        const obb = candidateClean(track, placed, { ...cand, depth: T.d, len: T.w });
        if (!obb) continue;
        num++;
        const idx = num - 1;
        const theme = THEMES[(idx * 3 + Math.floor(rnd() * 2)) % THEMES.length];
        const floors = template === 'apartment' ? 4 + (num % 5) : template === 'penthouse' ? 7 + (num % 4) : template === 'townhouse' || template === 'villa' ? 2 : 1;
        const garage = template === 'penthouse' ? 4 : template === 'villa' || template === 'chalet' || template === 'apartment' ? 2 + (num % 2) + ((template === 'villa' && num % 3 === 0) ? 1 : 0) : template === 'house' || template === 'townhouse' ? 2 : 1 + (num % 2);
        const garageSlots = Math.max(1, Math.min(4, garage));
        const [bName, bMul] = BIOME_NAMES[z.id];
        const prefix = BIOME_PREFIX[z.id][placedInZone.length % BIOME_PREFIX[z.id].length];
        const word = TYPE_WORD[template];
        const rec = {
          id: 'prop-' + String(num).padStart(3, '0'), num, biome: z.id, biomeName: bName, ci: chunkOfS(cand.s), s: cand.s, side: cand.side,
          latFront: cand.latFront, template, templateName: T.name, templateEn: T.en, floors, garage: garageSlots, w: T.w, d: T.d, h: T.h,
          theme: { ...theme }, name: `${prefix} ${word} ${num}호`, address: `${bName} ${num}번지 (${T.name})`,
          priceBase: Math.round(T.base * bMul), price: 0, ...(plan.cityFront ? { cityFront: true } : {}),
        };
        properties.push(rec);
        placedInZone.push(rec);
        placed.push({ id: 'prop:' + rec.id, kind: 'property', zone: z.id, ci: rec.ci, s: rec.s, side: rec.side, latFront: rec.latFront, depth: T.d, len: T.w, roadClearReq: WORLD30.roadClear, obb });
      }
    }
    if (placedInZone.length < plan.count) problems.push('properties:' + z.id + ' ' + placedInZone.length + '/' + plan.count);
  }

  // ---- 7) unique price curve (same rule as src/properties.js)
  {
    const used = new Set();
    properties.forEach((p, i) => {
      const f = 0.82 + 0.42 * (i / properties.length);
      let price = (Math.round((p.priceBase * f + p.garage * 240 + p.floors * 180) / 10) * 10) * 10000;   // V4.10.2: Korean won (studio 1,000만 원 · penthouse ~2억)
      if (p.template === 'studio' && i === 0) price = 10000000;
      while (used.has(price)) price += 100000;
      used.add(price);
      p.price = price;
    });
  }

  const layout = {
    seed, L: WORLD30.L, chunkLen: CH, nch: WORLD30.nch, track,
    zones: ZONES.map((z) => ({ ...z })),
    civic, properties, fuel, landmarks, tolls, cameras,
    footprints: placed,
    problems,
  };
  layout.summary = layoutSummary(layout);
  layout.audit = overlapAudit(layout);
  return layout;
}

// ------------------------------------------------------------------ zone-aware audit (independent re-check of the finished layout)
export function overlapAudit(layout) {
  const track = layout.track;
  const fps = layout.footprints;
  const roadHalf = WORLD30.roadHalf;

  // --- 1) building ↔ road (carriageway clearance)
  const roadOverlaps = [];
  let minRoad = { id: '', value: Infinity };
  for (const p of fps) {
    const dist = obbRoadDistance(track, p.obb);
    const clearance = dist - roadHalf;
    if (clearance < p.roadClearReq) roadOverlaps.push({ id: p.id, clearance, required: p.roadClearReq });
    if (clearance < minRoad.value) minRoad = { id: p.id, value: clearance };
  }

  // --- 2) building ↔ building (OBB SAT)
  const buildingOverlaps = [];
  const houseJobOverlaps = [];
  let minGap = { a: '', b: '', gap: Infinity };
  let minHouseJobGap = { a: '', b: '', gap: Infinity };
  let pairsChecked = 0, houseJobPairs = 0;
  for (let i = 0; i < fps.length; i++) {
    for (let j = i + 1; j < fps.length; j++) {
      pairsChecked++;
      const gap = obbSeparation(fps[i].obb, fps[j].obb);
      if (gap < 0) buildingOverlaps.push({ a: fps[i].id, b: fps[j].id, gap });
      if (gap < minGap.gap) minGap = { a: fps[i].id, b: fps[j].id, gap };
      const hj = (fps[i].kind === 'property' && fps[j].kind === 'civic') || (fps[i].kind === 'civic' && fps[j].kind === 'property');
      if (hj) {
        houseJobPairs++;
        if (gap < 0) houseJobOverlaps.push({ a: fps[i].id, b: fps[j].id, gap });
        if (gap < minHouseJobGap.gap) minHouseJobGap = { a: fps[i].id, b: fps[j].id, gap };
      }
    }
  }

  // --- 3) road furniture: toll posts/booth and camera poles must not collide with any building
  const tolConf = [], camConf = [];
  let minTollGap = Infinity, minCameraGap = Infinity;
  for (const t of layout.tolls) {
    const parts = [
      { tag: 'postL', side: -1, latAbs: 7.72, depth: 0.56, len: 0.56 },   // ±8.0 centre → inner face 7.72
      { tag: 'postR', side: 1,  latAbs: 7.72, depth: 0.56, len: 0.56 },
      { tag: 'booth', side: 1,  latAbs: 8.65, depth: 1.7,  len: 2.3 },    // +9.5 centre
    ];
    for (const pt of parts) {
      const o = makeObb(track, t.s, pt.side, pt.side * pt.latAbs, pt.depth, pt.len);
      for (const p of fps) {
        const gap = obbSeparation(o, p.obb);
        if (gap < minTollGap) minTollGap = gap;
        if (gap < 0.5) tolConf.push({ toll: t.id, part: pt.tag, building: p.id, gap });
      }
    }
  }
  for (const c of layout.cameras) {
    const o = makeObb(track, c.s, c.side, c.side * (c.poleLat - 0.15), 0.3, 0.3);
    for (const p of fps) {
      const gap = obbSeparation(o, p.obb);
      if (gap < minCameraGap) minCameraGap = gap;
      if (gap < 0.5) camConf.push({ camera: c.id, building: p.id, gap });
    }
  }

  // --- 4) zone containment + chunk consistency
  const zoneViolations = [];
  for (const p of fps) {
    const z = ZONE_BY_ID[p.zone];
    if (!z || p.s < z.s0 || p.s >= z.s1) zoneViolations.push({ id: p.id, zone: p.zone, s: p.s });
    if (chunkOfS(p.s) !== p.ci) zoneViolations.push({ id: p.id, reason: 'ci-mismatch', ci: p.ci, actual: chunkOfS(p.s) });
  }

  const ok = roadOverlaps.length === 0 && buildingOverlaps.length === 0 && houseJobOverlaps.length === 0 && tolConf.length === 0 && camConf.length === 0 && zoneViolations.length === 0;

  return {
    ok,
    buildings: fps.length,
    pairsChecked, houseJobPairs,
    roadOverlaps, buildingOverlaps, houseJobOverlaps, tollConflicts: tolConf, cameraConflicts: camConf, zoneViolations,
    minRoadClearance: minRoad,
    minBuildingGap: minGap,
    minHouseJobGap,
    minTollGap, minCameraGap,
    required: { roadClear: WORLD30.roadClear, nicheClear: WORLD30.nicheClear, buildingGap: WORLD30.buildingGap },
  };
}

// ------------------------------------------------------------------ summary counts (per zone / kind)
export function layoutSummary(layout) {
  const zs = {};
  for (const z of ZONES) zs[z.id] = { zone: z.id, km: z.km, chunks: z.chunks, civic: 0, properties: 0, fuel: 0, landmarks: 0, tolls: 0, cameras: 0, templates: {} };
  for (const c of layout.civic) zs[c.zone].civic++;
  for (const p of layout.properties) { zs[p.biome].properties++; zs[p.biome].templates[p.template] = (zs[p.biome].templates[p.template] || 0) + 1; }
  for (const f of layout.fuel) zs[f.zone].fuel++;
  for (const l of layout.landmarks) zs[l.zone].landmarks++;
  for (const t of layout.tolls) zs[t.zone].tolls++;
  for (const c of layout.cameras) zs[c.zone].cameras++;
  // civic 'gas' is also a fuel pump
  const fuelPoints = Object.fromEntries(ZONES.map((z) => [z.id, zs[z.id].fuel + layout.civic.filter((c) => c.zone === z.id && c.id === 'gas').length]));
  return {
    total: { civic: layout.civic.length, properties: layout.properties.length, fuel: layout.fuel.length, fuelPoints: layout.fuel.length + layout.civic.filter((c) => c.id === 'gas').length, landmarks: layout.landmarks.length, tolls: layout.tolls.length, cameras: layout.cameras.length },
    zones: zs, fuelPoints,
  };
}

// ------------------------------------------------------------------ JSON-safe dump (numbers rounded, functions dropped)
export function dumpLayout(layout) {
  const r3 = (v) => Math.round(v * 1000) / 1000;
  const strip = (o) => {
    const out = {};
    for (const k of Object.keys(o)) {
      const v = o[k];
      if (typeof v === 'function') continue;
      if (typeof v === 'number') out[k] = Number.isInteger(v) ? v : r3(v);
      else if (v && typeof v === 'object' && !Array.isArray(v)) out[k] = strip(v);
      else out[k] = v;
    }
    return out;
  };
  return {
    world: { ...WORLD30 },
    zones: layout.zones.map(strip),
    civic: layout.civic.map(strip),
    properties: layout.properties.map((p) => ({ ...strip(p), latFront: r3(p.latFront), s: r3(p.s) })),
    fuel: layout.fuel.map(strip),
    landmarks: layout.landmarks.map(strip),
    tolls: layout.tolls.map(strip),
    cameras: layout.cameras.map(strip),
    footprints: layout.footprints.map((p) => ({ id: p.id, kind: p.kind, zone: p.zone, ci: p.ci, s: r3(p.s), side: p.side, latFront: r3(p.latFront), depth: r3(p.depth), len: r3(p.len), roadClearReq: p.roadClearReq,
      obb: { cx: r3(p.obb.cx), cz: r3(p.obb.cz), ux: r3(p.obb.ux), uz: r3(p.obb.uz), vx: r3(p.obb.vx), vz: r3(p.obb.vz), hu: r3(p.obb.hu), hv: r3(p.obb.hv) } })),
    summary: layout.summary,
    audit: layout.audit,
    problems: layout.problems,
  };
}

// ------------------------------------------------------------------ convenience: run all at module load (bridge page uses this)
export function buildWorld30Staging(opts = {}) {
  const layout = generateWorld30Layout(opts);
  const tstats = trackStats(layout.track);
  return { layout, trackStats: tstats };
}
