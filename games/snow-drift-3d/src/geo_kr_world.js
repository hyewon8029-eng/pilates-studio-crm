// SNOW DRIFT 3D — V4.21 · 서울 잠실 3×3 km 1:1 실제 주행 월드 (worldMode: 'geo_kr' 프로토타입)
//
// 데이터: assets/geo_kr/jamsil/  (tools/build_geo_kr_pack.py 가 tmp/v421_seoul_1to1 실측에서 생성)
//   · OpenStreetMap (© OpenStreetMap contributors, ODbL 1.0) — 2027-01-02 04:57 KST 스냅샷
//   · AWS Open Data Terrain Tiles (Mapzen/Tilezen Terrarium z15) DEM
//
// 설계(PLAN_1TO1_KOREA.md §4–§5):
//   · 마스터 좌표 = EPSG:5179 미터, 런타임 로컬 m = (x − OX, −(y − OY)) → 정점은 float32 (|v| ≤ 1,510 m → ULP 0.24 mm)
//   · 지형: 5179 정렬 256×256 DEM(수면 평탄화) → 192×192 메시 (1 드로우콜)
//   · 도로: drivable 906 feature 리본 병합 3버킷 + 교량 난간 1버킷 (4 드로우콜), 교량(br=1) 데크는 수면 위로 융기
//   · 건물: 1,668동 압출 → 외벽 1메시(타일 창문 텍스처 + 발광) + 지붕 1메시 = 2 드로우콜
//   · 수계: 한강·석촌호수·연못 12폴리곤(구멍 포함) 삼각화 → 1 드로우콜 (물결 노멀 셰이더)
//   · 랜드마크: 롯데월드타워(OSM h=555 m) 전용 유리 타워 메시 + 발광 크라운
//   · 주행: 잠실대교·북단 회차로·올림픽대로(동/서행)·인터체인지 램프를 잇는 6,355 m 폐루프 RouteTrack
//           (기존 track 계약 sample/place/pointAt 그대로 → main.js 물리·카메라·HUD 무수정 호환)
import * as THREE from 'three';

export const GEO_KR_BASE = './assets/geo_kr/jamsil/';
export const GEO_KR_VERSION = '4.21.0';

// ------------------------------------------------------------------ geometry helpers (pure)
export function pointInRing(x, z, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const xi = ring[i], zi = ring[i + 1], xj = ring[j], zj = ring[j + 1];
    if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / (zj - zi) + xi)) inside = !inside;
  }
  return inside;
}

export function makeDataHelpers(data) {
  const dem = data.meta.dem, H = data.demHeights, NX = dem.nx, NZ = dem.nz, x0 = dem.x0, z0 = dem.z0, dx = dem.dx, dz = dem.dz;
  function demAt(x, z) {
    const fx = (x - x0) / dx - 0.5, fz = (z - z0) / dz - 0.5;
    let ix = Math.floor(fx), iz = Math.floor(fz);
    if (ix < 0) ix = 0; else if (ix > NX - 2) ix = NX - 2;
    if (iz < 0) iz = 0; else if (iz > NZ - 2) iz = NZ - 2;
    const tx = Math.min(1, Math.max(0, fx - ix)), tz = Math.min(1, Math.max(0, fz - iz));
    const a = H[iz * NX + ix], b = H[iz * NX + ix + 1], c = H[(iz + 1) * NX + ix], d = H[(iz + 1) * NX + ix + 1];
    return a * (1 - tx) * (1 - tz) + b * tx * (1 - tz) + c * (1 - tx) * tz + d * tx * tz;
  }
  function waterLevelAt(x, z) {
    const ws = data.water.polys;
    for (let k = 0; k < ws.length; k++) {
      const w = ws[k];
      if (pointInRing(x, z, w.outer)) {
        let inHole = false;
        for (const h of w.holes) if (pointInRing(x, z, h)) { inHole = true; break; }
        if (!inHole) return w.level;
      }
    }
    return null;
  }
  // ground for a bridge endpoint: over water → water + 5.5 m clearance, on land → DEM + 0.1
  function bridgeAnchor(x, z) {
    const wl = waterLevelAt(x, z);
    return wl != null ? wl + 5.5 : demAt(x, z) + 0.10;
  }
  return { demAt, waterLevelAt, bridgeAnchor };
}

// ------------------------------------------------------------------ data loader (fetch → decoded arrays)
export async function loadGeoKrData(resolveUrl = (p) => p, fetcher = null) {
  const f = fetcher || (typeof fetch === 'function' ? fetch : null);
  if (!f) throw new Error('geo_kr: fetch unavailable');
  const url = (n) => resolveUrl(GEO_KR_BASE + n);
  const t0 = (typeof performance !== 'undefined' ? performance.now() : Date.now());
  const getJson = async (n) => {
    const r = await f(url(n), { cache: 'no-cache' });
    if (!r.ok) throw new Error('geo_kr fetch ' + n + ' HTTP ' + r.status);
    return r.json();
  };
  const getBin = async (n) => {
    const r = await f(url(n));
    if (!r.ok) throw new Error('geo_kr fetch ' + n + ' HTTP ' + r.status);
    return r.arrayBuffer();
  };
  const [meta, roads, buildings, water, points, route, demBuf] = await Promise.all([
    getJson('meta.json'), getJson('roads.json'), getJson('buildings.json'), getJson('water.json'),
    getJson('points.json'), getJson('route.json'), getBin('dem.bin'),
  ]);
  const demHeights = new Float32Array(demBuf.byteLength / 2);
  {
    const dv = new DataView(demBuf);
    for (let i = 0; i < demHeights.length; i++) demHeights[i] = dv.getInt16(i * 2, true) * meta.dem.scale;
  }
  // decode roads
  const rWays = [];
  for (const r of roads.f) {
    const [clsIdx, wDm, flags, l, ms, nameIdx, flat] = r;
    const pts = new Float64Array(flat.length);
    for (let i = 0; i < flat.length; i++) pts[i] = flat[i] / 10;
    rWays.push({ cls: roads.cls[clsIdx], clsIdx, w: wDm / 10, br: flags & 1, tn: (flags >> 1) & 1, ow: (flags >> 2) & 1, l, ms, name: roads.n[nameIdx] || '', pts });
  }
  // decode buildings
  const bList = [];
  for (const b of buildings.f) {
    const [btIdx, hCm, hs, nameIdx, rings] = b;
    const rs = rings.map((flat) => { const o = new Float64Array(flat.length); for (let i = 0; i < flat.length; i++) o[i] = flat[i] / 10; return o; });
    bList.push({ bt: buildings.bt[btIdx], h: hCm / 100, hs, name: nameIdx >= 0 ? buildings.n[nameIdx] : '', rings: rs });
  }
  const data = { meta, roads: { cls: roads.cls, n: roads.n, ways: rWays }, buildings: { list: bList }, water, points, route, demHeights };
  data.helpers = makeDataHelpers(data);
  data.loadMs = Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0);
  data.bytes = { json: JSON.stringify([meta, roads, buildings, water, points, route]).length, dem: demBuf.byteLength };
  return data;
}

// ------------------------------------------------------------------ procedural textures (canvas → CanvasTexture)
function canvasTex(w, h, draw, { srgb = true, repeatV = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeatV) { t.wrapS = THREE.ClampToEdgeWrapping; t.wrapT = THREE.RepeatWrapping; }
  t.anisotropy = 4;
  return t;
}

function makeRoadTexture(kind) {
  // u = across the carriageway (0 left edge … 1 right edge) · v = along (12 m per repeat)
  // kinds: hw (trunk oneway carriageways) · art1 (arterial oneway) · art2 (arterial two-way) · str (local)
  const W = 128, H = 256;
  return canvasTex(W, H, (c) => {
    const base = kind === 'art1' ? [50, 53, 57] : kind === 'art2' ? [54, 56, 60] : kind === 'hw' ? [44, 46, 50] : [58, 60, 62];
    c.fillStyle = `rgb(${base[0]},${base[1]},${base[2]})`; c.fillRect(0, 0, W, H);
    // asphalt grain
    let seed = kind === 'hw' ? 17 : kind === 'art' ? 41 : 73;
    const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
    for (let i = 0; i < 2600; i++) {
      const v = 32 + Math.floor(rnd() * 46);
      c.fillStyle = `rgba(${v},${v},${v + 2},0.35)`;
      c.fillRect(Math.floor(rnd() * W), Math.floor(rnd() * H), 1 + Math.floor(rnd() * 2), 1 + Math.floor(rnd() * 2));
    }
    const line = (x, w, col, dashed) => {
      c.fillStyle = col;
      if (!dashed) { c.fillRect(Math.round(x - w / 2), 0, w, H); return; }
      const dash = H * 0.28, gap = H * 0.42;
      for (let y = 0; y < H; y += dash + gap) c.fillRect(Math.round(x - w / 2), y, w, dash);
    };
    const white = 'rgba(232,232,226,0.92)', yellow = 'rgba(236,196,72,0.92)', dim = 'rgba(220,220,214,0.62)';
    if (kind === 'hw') {
      line(4.5, 3, white, false); line(W - 4.5, 3, white, false);
      line(W * 0.33, 2.4, white, true); line(W * 0.67, 2.4, white, true);
      if (W > 0) line(W * 0.5, 2.0, dim, true);
    } else if (kind === 'art2') {
      line(4.0, 3, white, false); line(W - 4.0, 3, white, false);
      line(W * 0.485, 2.2, yellow, false); line(W * 0.515, 2.2, yellow, false);
      line(W * 0.25, 2.2, white, true); line(W * 0.75, 2.2, white, true);
    } else if (kind === 'art1') {
      line(4.0, 3, white, false); line(W - 4.0, 3, white, false);
      line(W * 0.25, 2.2, white, true); line(W * 0.5, 2.2, white, true); line(W * 0.75, 2.2, white, true);
    } else {
      line(3.4, 2.2, dim, false); line(W - 3.4, 2.2, dim, false);
    }
  }, { repeatV: true });
}

function makeFacadeTextures() {
  // tile = 4 bays × 4 floors (12.8 m × 12.8 m; 3.2 m floor, 3.2 m bay) — repeats along u & v
  const S = 256, BAY = 4, FLR = 4;
  const albedo = document.createElement('canvas'); albedo.width = S; albedo.height = S;
  const emis = document.createElement('canvas'); emis.width = S; emis.height = S;
  const a = albedo.getContext('2d'), e = emis.getContext('2d');
  a.fillStyle = '#cfccc6'; a.fillRect(0, 0, S, S);
  e.fillStyle = '#000'; e.fillRect(0, 0, S, S);
  // subtle wall panel lines
  a.fillStyle = 'rgba(90,92,96,0.16)';
  for (let k = 0; k <= FLR; k++) a.fillRect(0, Math.round(k * S / FLR) - 1, S, 2);
  for (let k = 0; k <= BAY; k++) a.fillRect(Math.round(k * S / BAY) - 1, 0, 2, S);
  let seed = 1234567;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  const cw = S / BAY, ch = S / FLR;
  for (let j = 0; j < FLR; j++) {
    for (let i = 0; i < BAY; i++) {
      const x = i * cw + cw * 0.16, y = j * ch + ch * 0.24, w = cw * 0.68, h = ch * 0.52;
      const lit = rnd() < 0.30;
      const b = 42 + Math.floor(rnd() * 28);
      a.fillStyle = `rgb(${b},${b + 12},${b + 26})`;
      a.fillRect(x, y, w, h);
      a.fillStyle = 'rgba(255,255,255,0.10)'; a.fillRect(x, y, w, 2);
      if (lit) {
        const warm = rnd() < 0.82;
        const alpha = 0.55 + rnd() * 0.45;
        e.fillStyle = warm ? `rgba(255,${196 + Math.floor(rnd() * 30)},${120 + Math.floor(rnd() * 40)},${alpha.toFixed(2)})`
                           : `rgba(${190 + Math.floor(rnd() * 30)},215,255,${(alpha * 0.8).toFixed(2)})`;
        e.fillRect(x, y, w, h);
      }
    }
  }
  const map = new THREE.CanvasTexture(albedo); map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = 4;
  const emissiveMap = new THREE.CanvasTexture(emis); emissiveMap.colorSpace = THREE.SRGBColorSpace; emissiveMap.wrapS = emissiveMap.wrapT = THREE.RepeatWrapping;
  return { map, emissiveMap };
}

function makeRoofTexture() {
  const S = 128;
  return canvasTex(S, S, (c) => {
    c.fillStyle = '#6a6c6e'; c.fillRect(0, 0, S, S);
    let seed = 99;
    const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
    for (let i = 0; i < 900; i++) {
      const v = 72 + Math.floor(rnd() * 44);
      c.fillStyle = `rgba(${v},${v},${v},0.5)`;
      c.fillRect(rnd() * S, rnd() * S, 2, 2);
    }
    c.strokeStyle = 'rgba(30,32,34,0.35)'; c.lineWidth = 2; c.strokeRect(1, 1, S - 2, S - 2);
  }, { repeatV: true });
}

function makeTowerTextures() {
  // Lotte World Tower — tileable silver-blue glass curtain wall (8 bays × 8 floors per tile, no vertical gradient)
  const S = 256, BAYS = 8, FLOORS = 8;
  const albedo = document.createElement('canvas'); albedo.width = S; albedo.height = S;
  const emis = document.createElement('canvas'); emis.width = S; emis.height = S;
  const a = albedo.getContext('2d'), e = emis.getContext('2d');
  a.fillStyle = '#9fbccf'; a.fillRect(0, 0, S, S);
  e.fillStyle = '#000'; e.fillRect(0, 0, S, S);
  // glass panel shade variation (per bay × floor) — subtle
  let seed = 4242; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  const cw = S / BAYS, ch = S / FLOORS;
  for (let j = 0; j < FLOORS; j++) for (let i = 0; i < BAYS; i++) {
    const v = 150 + Math.floor(rnd() * 46);
    a.fillStyle = `rgb(${v - 22},${v - 4},${v + 14})`;
    a.fillRect(i * cw + 1, j * ch + 2, cw - 2, ch - 3);
    if (rnd() < 0.30) { e.fillStyle = `rgba(255,226,176,${(0.30 + rnd() * 0.45).toFixed(2)})`; e.fillRect(i * cw + 3, j * ch + 5, cw - 6, ch - 9); }
  }
  // mullions
  a.fillStyle = 'rgba(36,54,70,0.55)';
  for (let k = 0; k <= BAYS; k++) a.fillRect(Math.round(k * cw) - 1, 0, 2, S);
  for (let k = 0; k <= FLOORS; k++) a.fillRect(0, Math.round(k * ch) - 1, S, 2);
  const map = new THREE.CanvasTexture(albedo); map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const emissiveMap = new THREE.CanvasTexture(emis); emissiveMap.colorSpace = THREE.SRGBColorSpace; emissiveMap.wrapS = emissiveMap.wrapT = THREE.RepeatWrapping;
  return { map, emissiveMap };
}

// ------------------------------------------------------------------ RouteTrack (track 계약: {L,M,ds,sample,place,pointAt})
export function buildGeoRouteTrack(data) {
  const { demAt, waterLevelAt, bridgeAnchor } = data.helpers;
  const r = data.route;
  const raw = r.pts;                       // [[x,z],...] local metres (147 vertices)
  const segs = r.segs;
  // cumulative arc length of raw polyline incl. loop closure
  const nRaw = raw.length;
  const cum = new Float64Array(nRaw + 1);
  for (let i = 0; i < nRaw; i++) {
    const a = raw[i], b = raw[(i + 1) % nRaw];
    cum[i + 1] = cum[i] + Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  const L = cum[nRaw];
  const ds = 1;
  const M = Math.round(L);
  const px = new Float64Array(M), pz = new Float64Array(M), py = new Float32Array(M);
  // sample raw polyline at s
  let seg = 0;
  const segEnds = segs.map((s) => [s.s0, s.s1]);
  function rawAt(s) {
    s = ((s % L) + L) % L;
    while (seg < nRaw - 1 && cum[seg + 1] < s) seg++;
    while (seg > 0 && cum[seg] > s) seg--;
    const a = raw[seg], b = raw[(seg + 1) % nRaw];
    const t = (s - cum[seg]) / Math.max(1e-9, cum[seg + 1] - cum[seg]);
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  }
  // per-segment deck anchor elevations (bridge: linear between both ends' anchors)
  const segDeck = segs.map((sg) => {
    if (!sg.br) return null;
    const p0 = rawAt(sg.s0 + 0.5), p1 = rawAt(sg.s1 - 0.5);
    return [bridgeAnchor(p0[0], p0[1]), bridgeAnchor(p1[0], p1[1]), sg.s0, sg.s1];
  });
  let segIdx = 0;
  for (let i = 0; i < M; i++) {
    const s = i * ds;
    const p = rawAt(s);
    px[i] = p[0]; pz[i] = p[1];
    while (segIdx < segs.length - 1 && s > segs[segIdx].s1) segIdx++;
    const dk = segDeck[segIdx];
    let y;
    if (dk) {
      const u = Math.min(1, Math.max(0, (s - dk[2]) / Math.max(1e-6, dk[3] - dk[2])));
      y = dk[0] + (dk[1] - dk[0]) * u;
    } else {
      y = demAt(p[0], p[1]) + 0.10;
    }
    py[i] = y;
  }
  // profile smoothing (±4 m box ×2) — removes DEM stair steps at way joins while keeping the bridge ramps
  {
    let sm = new Float32Array(M);
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < M; i++) {
        let acc = 0; for (let k = -4; k <= 4; k++) acc += py[(i + k + M) % M];
        sm[i] = acc / 9;
      }
      py.set(sm);
    }
  }
  const tx = new Float64Array(M), tz = new Float64Array(M), rx = new Float64Array(M), rz = new Float64Array(M);
  const yaw = new Float64Array(M), curv = new Float64Array(M), grade = new Float64Array(M);
  for (let i = 0; i < M; i++) {
    const a = (i - 1 + M) % M, b = (i + 1) % M;
    let ux = px[b] - px[a], uz = pz[b] - pz[a];
    const l = Math.hypot(ux, uz) || 1; ux /= l; uz /= l;
    tx[i] = ux; tz[i] = uz; rx[i] = -uz; rz[i] = ux; yaw[i] = Math.atan2(-ux, -uz);
    grade[i] = (py[b] - py[a]) / (2 * ds);
  }
  for (let i = 0; i < M; i++) {
    const a = (i - 1 + M) % M, b = (i + 1) % M;
    curv[i] = ((tx[b] - tx[a]) * rx[i] + (tz[b] - tz[a]) * rz[i]) / (2 * ds);
  }
  const _f = {};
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
    out.y = py[i0] + (py[i1] - py[i0]) * t;
    out.grade = grade[i0] + (grade[i1] - grade[i0]) * t;
    out.bank = 0;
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
  function segAt(s) {
    s = ((s % L) + L) % L;
    for (let i = 0; i < segs.length; i++) if (s >= segs[i].s0 && s <= segs[i].s1) return segs[i];
    for (let i = segs.length - 1; i >= 0; i--) if (s > segs[i].s1) return segs[i];   // inside a connector gap → previous way
    return segs[segs.length - 1];
  }
  // HUD: current road name — unnamed ramps inherit the nearest named road on the route
  function roadNameAt(s) {
    s = ((s % L) + L) % L;
    let i = 0;
    for (; i < segs.length; i++) if (s <= segs[i].s1) break;
    if (i >= segs.length) i = segs.length - 1;
    if (segs[i].name) return segs[i].name;
    for (let d = 1; d < segs.length; d++) {
      const a = segs[(i - d + segs.length) % segs.length], b = segs[(i + d) % segs.length];
      if (a && a.name) return a.name;
      if (b && b.name) return b.name;
    }
    return '잠실';
  }
  return { L, M, ds, px, pz, tx, tz, rx, rz, yaw, curv, y: py, grade, sample, place, pointAt, segAt, roadNameAt, segs, raw, cum };
}

// ------------------------------------------------------------------ geometry builders
function bucketOf(cls, ow = 0) {
  if (cls === 'trunk' || cls === 'trunk_link') return 'hw';
  if (cls === 'primary' || cls === 'primary_link' || cls === 'secondary' || cls === 'secondary_link' || cls === 'tertiary' || cls === 'tertiary_link' || cls === 'busway') return ow ? 'art1' : 'art2';
  return 'str';
}

export function createGeoKrWorld({ data, root, sharedTime = { value: 0 }, quality = 'HIGH' } = {}) {
  const t0 = (typeof performance !== 'undefined' ? performance.now() : Date.now());
  const group = new THREE.Group(); group.name = 'geoKrJamsil';
  if (root) root.add(group);
  const { demAt, waterLevelAt, bridgeAnchor } = data.helpers;
  const meta = data.meta;
  const halfX = meta.box5179.halfX, halfY = meta.box5179.halfY;
  const stats = { drawGroups: {}, verts: 0, tris: 0, roads: 0, buildings: 0, waterPolys: 0, buildMs: 0 };
  const st = { emissive: 1.0, targetEmissive: 1.0, wallMat: null };

  // ---- 0) urban density raster (for terrain colour: built-up grey vs park green)
  const DN = 64, dens = new Float32Array(DN * DN);
  for (const b of data.buildings.list) {
    const r0 = b.rings[0]; let cx = 0, cz = 0; const n = r0.length / 2;
    for (let i = 0; i < n; i++) { cx += r0[i * 2]; cz += r0[i * 2 + 1]; }
    cx /= n; cz /= n;
    const gi = Math.floor((cx + halfX) / (2 * halfX) * DN), gj = Math.floor((cz + halfY) / (2 * halfY) * DN);
    if (gi >= 0 && gi < DN && gj >= 0 && gj < DN) dens[gj * DN + gi] += 1;
  }
  for (const w of data.roads.ways) {
    const p = w.pts;
    for (let i = 0; i < p.length; i += 2) {
      const x = p[i], z = p[i + 1];
      const gi = Math.floor((x + halfX) / (2 * halfX) * DN), gj = Math.floor((z + halfY) / (2 * halfY) * DN);
      if (gi >= 0 && gi < DN && gj >= 0 && gj < DN) dens[gj * DN + gi] += 0.35;
    }
  }
  // blur twice
  for (let pass = 0; pass < 2; pass++) {
    const o = new Float32Array(DN * DN);
    for (let j = 0; j < DN; j++) for (let i = 0; i < DN; i++) {
      let s = 0, c = 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const jj = j + dj, ii = i + di;
        if (jj >= 0 && jj < DN && ii >= 0 && ii < DN) { s += dens[jj * DN + ii]; c++; }
      }
      o[j * DN + i] = s / c;
    }
    dens.set(o);
  }
  function densityAt(x, z) {
    const fx = (x + halfX) / (2 * halfX) * DN - 0.5, fz = (z + halfY) / (2 * halfY) * DN - 0.5;
    let ix = Math.floor(fx), iz = Math.floor(fz);
    ix = Math.min(DN - 2, Math.max(0, ix)); iz = Math.min(DN - 2, Math.max(0, iz));
    const tx2 = Math.min(1, Math.max(0, fx - ix)), tz2 = Math.min(1, Math.max(0, fz - iz));
    const a = dens[iz * DN + ix], b = dens[iz * DN + ix + 1], c = dens[(iz + 1) * DN + ix], d = dens[(iz + 1) * DN + ix + 1];
    return a * (1 - tx2) * (1 - tz2) + b * tx2 * (1 - tz2) + c * (1 - tx2) * tz2 + d * tx2 * tz2;
  }

  // ---- 0b) road corridor grading: the terrain near every road is blended down toward the road elevation
  //        (full cut within 8 m → smooth 8..30 m falloff) so a noisy ~30 m SRTM-DEM bump can never bury a road
  //        ribbon or wall it off with a 2 m cliff. Never raises terrain (bridge decks stay above the ground).
  const CUTN = 384;
  const cutCell = (2 * halfX) / CUTN;
  const nearD = new Float32Array(CUTN * CUTN).fill(1e9);   // distance to nearest road sample (m)
  const nearY = new Float32Array(CUTN * CUTN);             // elevation of that road sample
  {
    const FULL = 8.0, FALL = 30.0;
    for (const w of data.roads.ways) {
      const src = w.pts, n = src.length / 2;
      if (n < 2) continue;
      let wEff = w.w;
      if (w.cls.endsWith('_link')) wEff = Math.max(wEff, 6.5);
      const rad = Math.max(FULL, wEff / 2 + 0.8) + (FALL - FULL);          // outer raster reach
      const yA = w.br ? bridgeAnchor(src[0], src[1]) : 0, yB = w.br ? bridgeAnchor(src[(n - 1) * 2], src[(n - 1) * 2 + 1]) : 0;
      const cl = new Float64Array(n); for (let i = 1; i < n; i++) cl[i] = cl[i - 1] + Math.hypot(src[i * 2] - src[(i - 1) * 2], src[i * 2 + 1] - src[(i - 1) * 2 + 1]);
      const totalL = cl[n - 1] || 1;
      const rc = Math.ceil(rad / cutCell);
      for (let i = 0; i < n - 1; i++) {
        const x0 = src[i * 2], z0 = src[i * 2 + 1], x1 = src[(i + 1) * 2], z1 = src[(i + 1) * 2 + 1];
        const segL = Math.hypot(x1 - x0, z1 - z0); const k = Math.max(1, Math.ceil(segL / 4));
        for (let j = 0; j <= k; j++) {
          if (i > 0 && j === 0) continue;
          const t = j / k, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
          let y;
          if (w.br) { const u = (cl[i] + segL * t) / totalL; y = yA + (yB - yA) * u; const dm = demAt(x, z) + 0.12; if (y < dm) y = dm; }
          else y = demAt(x, z) + 0.12;
          const ci = Math.floor((x + halfX) / cutCell), cj = Math.floor((z + halfY) / cutCell);
          for (let dj = -rc; dj <= rc; dj++) for (let di = -rc; di <= rc; di++) {
            const ii = ci + di, jj = cj + dj; if (ii < 0 || ii >= CUTN || jj < 0 || jj >= CUTN) continue;
            const cx = -halfX + (ii + 0.5) * cutCell, cz = -halfY + (jj + 0.5) * cutCell;
            const dd = Math.hypot(cx - x, cz - z);
            if (dd <= rad) { const idx = jj * CUTN + ii; if (dd < nearD[idx]) { nearD[idx] = dd; nearY[idx] = y; } }
          }
        }
      }
    }
  }
  function gradeAt(x, z, demH) {
    const ci = Math.floor((x + halfX) / cutCell), cj = Math.floor((z + halfY) / cutCell);
    if (ci < 0 || ci >= CUTN || cj < 0 || cj >= CUTN) return demH;
    const idx = cj * CUTN + ci;
    const d = nearD[idx];
    if (d >= 30) return demH;
    const target = nearY[idx] - 0.30;
    if (target >= demH) return demH;         // bridge / raised road: never raise the ground
    const w = d <= 8 ? 1 : 1 - (d - 8) / 22;   // linear falloff 8..30 m (smooth enough for a 12 m terrain cell)
    const ws = w * w * (3 - 2 * w);
    return demH + (target - demH) * ws;
  }

  // ---- 1) TERRAIN MESH (256×256 — matches the DEM grid)
  {
    const N = 256;
    const nv = (N + 1) * (N + 1);
    const pos = new Float32Array(nv * 3), col = new Float32Array(nv * 3);
    let p = 0;
    for (let iz = 0; iz <= N; iz++) {
      const z = -halfY + (iz / N) * 2 * halfY;
      for (let ix = 0; ix <= N; ix++) {
        const x = -halfX + (ix / N) * 2 * halfX;
        let h = gradeAt(x, z, demAt(x, z));
        pos[p * 3] = x; pos[p * 3 + 1] = h; pos[p * 3 + 2] = z;
        const wl = waterLevelAt(x, z);
        const d = Math.min(1, densityAt(x, z) * 0.42);
        const n2 = Math.sin(x * 0.021 + z * 0.013) * 0.5 + Math.sin(x * 0.083 - z * 0.067 + 1.7) * 0.5;
        let r, g, b;
        if (wl != null) { r = 0.10; g = 0.15; b = 0.17; }                       // river bed (under the water sheet)
        else {
          // park/riverside green ↔ built-up concrete grey
          r = 0.25 + 0.26 * d; g = 0.32 + 0.19 * d; b = 0.22 + 0.24 * d;
          if (h > 34) { const k = Math.min(1, (h - 34) / 26); r = r * (1 - k) + 0.30 * k; g = g * (1 - k) + 0.36 * k; b = b * (1 - k) + 0.30 * k; }
          const v = 1 + n2 * 0.05;
          r *= v; g *= v; b *= v;
        }
        col[p * 3] = r; col[p * 3 + 1] = g; col[p * 3 + 2] = b;
        p++;
      }
    }
    const idx = new Uint32Array(N * N * 6);
    let q = 0;
    for (let iz = 0; iz < N; iz++) for (let ix = 0; ix < N; ix++) {
      const a = iz * (N + 1) + ix, b = a + 1, c = a + N + 1, d = c + 1;
      idx[q++] = a; idx[q++] = c; idx[q++] = b; idx[q++] = b; idx[q++] = c; idx[q++] = d;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0.0 });
    const mesh = new THREE.Mesh(geo, mat); mesh.name = 'geo_terrain'; mesh.receiveShadow = false;
    group.add(mesh);
    stats.drawGroups.terrain = 1; stats.verts += nv; stats.tris += N * N * 2;
  }

  // ---- 2) WATER SHEET (one merged mesh, polygon levels)
  let waterMat = null;
  {
    const pos = [], idx = [];
    let base = 0;
    const v2 = (ring) => { const a = []; for (let i = 0; i < ring.length; i += 2) a.push(new THREE.Vector2(ring[i], ring[i + 1])); return a; };
    for (const w of data.water.polys) {
      const contour = v2(w.outer);
      const holes = w.holes.map(v2);
      let faces;
      try { faces = THREE.ShapeUtils.triangulateShape(contour, holes); } catch (e) { faces = null; }
      if (!faces || !faces.length) continue;
      const all = contour.concat(...holes);
      for (const v of all) { pos.push(v.x, w.level, v.y); }
      for (const f of faces) {
        const a = base + f[0], b = base + f[1], c = base + f[2];
        // winding so the face normal points +y
        const ax = all[f[0]].x, az = all[f[0]].y, bx = all[f[1]].x, bz = all[f[1]].y, cx = all[f[2]].x, cz = all[f[2]].y;
        const ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az);
        if (ny >= 0) idx.push(a, b, c); else idx.push(a, c, b);
      }
      base += all.length;
      stats.waterPolys++;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    const nrm = new Float32Array(pos.length); for (let i = 1; i < nrm.length; i += 3) nrm[i] = 1;
    geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    waterMat = new THREE.MeshStandardMaterial({ color: 0x124457, roughness: 0.07, metalness: 0.48, envMapIntensity: 1.2 });
    waterMat.onBeforeCompile = (sh) => {
      sh.uniforms.uGeoTime = sharedTime;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vGeoW;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvGeoW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vGeoW;\nuniform float uGeoTime;')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          {
            vec2 gp = vGeoW.xz; float gt = uGeoTime * 1.0;
            float wx = sin(gp.x * 0.19 + gp.y * 0.07 + gt * 0.9) * 0.55 + sin(gp.x * 0.47 - gp.y * 0.33 + gt * 1.7) * 0.30 + sin(gp.x * 1.9 + gp.y * 1.4 + gt * 3.0) * 0.10;
            float wz = cos(gp.x * 0.06 + gp.y * 0.21 + gt * 0.8) * 0.55 + cos(gp.x * 0.39 + gp.y * 0.44 - gt * 2.1) * 0.30 + cos(gp.x * 1.5 - gp.y * 1.2 + gt * 2.6) * 0.10;
            vec3 wn = normalize(vec3(wx * 0.085, 1.0, wz * 0.085));
            normal = normalize(normal + vec3(wn.x, 0.0, wn.z) * 0.9);
          }`);
    };
    const mesh = new THREE.Mesh(geo, waterMat); mesh.name = 'geo_water'; mesh.renderOrder = 1;
    group.add(mesh);
    stats.drawGroups.water = 1; stats.verts += pos.length / 3; stats.tris += idx.length / 3;
  }

  // ---- 3) ROADS (merged ribbons per bucket) + bridge parapets
  {
    const buckets = { hw: { pos: [], uv: [], idx: [] }, art1: { pos: [], uv: [], idx: [] }, art2: { pos: [], uv: [], idx: [] }, str: { pos: [], uv: [], idx: [] } };
    const parapet = { pos: [], idx: [] };
    const tileV = 12;       // metres per texture repeat along the road
    let nWays = 0;
    for (const w of data.roads.ways) {
      const src = w.pts, n = src.length / 2;
      if (n < 2) continue;
      let wEff = w.w;
      if (w.cls.endsWith('_link')) wEff = Math.max(wEff, 6.5);
      const hw = wEff / 2;
      const b = buckets[bucketOf(w.cls, w.ow)];
      // bridge deck: linear between both end anchors; normal: DEM draped (+0.22 so the ribbon clears the carved terrain)
      const yA = w.br ? bridgeAnchor(src[0], src[1]) : 0, yB = w.br ? bridgeAnchor(src[(n - 1) * 2], src[(n - 1) * 2 + 1]) : 0;
      // cumulative length for deck interpolation
      const cl = new Float64Array(n); for (let i = 1; i < n; i++) cl[i] = cl[i - 1] + Math.hypot(src[i * 2] - src[(i - 1) * 2], src[i * 2 + 1] - src[(i - 1) * 2 + 1]);
      const totalL = cl[n - 1] || 1;
      // subdivide long segments (≤ 16 m) so the ribbon follows curves & DEM
      const P = []; // {x,z,t,s}
      for (let i = 0; i < n - 1; i++) {
        const x0 = src[i * 2], z0 = src[i * 2 + 1], x1 = src[(i + 1) * 2], z1 = src[(i + 1) * 2 + 1];
        const segL = Math.hypot(x1 - x0, z1 - z0);
        const k = Math.max(1, Math.ceil(segL / 16));
        for (let j = 0; j < k; j++) {
          const t = j / k;
          P.push({ x: x0 + (x1 - x0) * t, z: z0 + (z1 - z0) * t, l: cl[i] + segL * t });
        }
      }
      P.push({ x: src[(n - 1) * 2], z: src[(n - 1) * 2 + 1], l: totalL });
      const m = P.length;
      if (m < 2) continue;
      const baseV = b.pos.length / 3;
      const half = new Float32Array(m * 2), yv = new Float32Array(m);
      for (let i = 0; i < m; i++) {
        const p = P[i];
        let tx, tz;
        if (i === 0) { tx = P[1].x - P[0].x; tz = P[1].z - P[0].z; }
        else if (i === m - 1) { tx = P[m - 1].x - P[m - 2].x; tz = P[m - 1].z - P[m - 2].z; }
        else { tx = P[i + 1].x - P[i - 1].x; tz = P[i + 1].z - P[i - 1].z; }
        const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
        const rx = -tz, rz = tx;
        let y;
        if (w.br) {
          const u = p.l / totalL;
          y = yA + (yB - yA) * u;
          // never sink under terrain
          const dem = demAt(p.x, p.z) + 0.14; if (y < dem) y = dem;
        } else {
          y = demAt(p.x, p.z) + 0.14;
        }
        yv[i] = y;
        // miter-scaled half width for sharp corners (clamped)
        let scale = 1;
        if (i > 0 && i < m - 1) {
          let ax = P[i].x - P[i - 1].x, az = P[i].z - P[i - 1].z; const al = Math.hypot(ax, az) || 1; ax /= al; az /= al;
          const dot = ax * tx + az * tz; scale = Math.min(2.2, 1 / Math.max(0.45, dot));
        }
        const hww = hw * scale;
        const xl = p.x - rx * hww, zl = p.z - rz * hww, xr = p.x + rx * hww, zr = p.z + rz * hww;
        const v = p.l / tileV;
        b.pos.push(xl, y, zl, xr, y, zr);
        b.uv.push(0, v, 1, v);
        half[i * 2] = xl; half[i * 2 + 1] = zl;
      }
      for (let i = 0; i < m - 1; i++) {
        const a = baseV + i * 2, c2 = a + 1, d = a + 2, e = a + 3;
        // upward-facing winding: (left_i, right_i, left_i+1) · (right_i, right_i+1, left_i+1)
        b.idx.push(a, c2, d, c2, e, d);
      }
      // bridge parapets (br=1): concrete wall strips on both edges
      if (w.br) {
        for (const side of [-1, 1]) {
          const pb = parapet.pos.length / 3;
          for (let i = 0; i < m; i++) {
            const p = P[i];
            let tx, tz;
            if (i === 0) { tx = P[1].x - P[0].x; tz = P[1].z - P[0].z; }
            else if (i === m - 1) { tx = P[m - 1].x - P[m - 2].x; tz = P[m - 1].z - P[m - 2].z; }
            else { tx = P[i + 1].x - P[i - 1].x; tz = P[i + 1].z - P[i - 1].z; }
            const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
            const rx = -tz, rz = tx;
            const ox = p.x + rx * hw * side, oz = p.z + rz * hw * side;
            parapet.pos.push(ox, yv[i] - 0.15, oz, ox, yv[i] + 0.95, oz);
          }
          for (let i = 0; i < m - 1; i++) {
            const a = pb + i * 2, c2 = a + 1, d = a + 2, e = a + 3;
            if (side > 0) parapet.idx.push(a, c2, d, c2, e, d); else parapet.idx.push(a, d, c2, c2, d, e);
          }
        }
      }
      nWays++;
    }
    const texes = { hw: makeRoadTexture('hw'), art1: makeRoadTexture('art1'), art2: makeRoadTexture('art2'), str: makeRoadTexture('str') };
    for (const key of ['hw', 'art1', 'art2', 'str']) {
      const B = buckets[key];
      if (!B.idx.length) continue;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(B.pos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(B.uv, 2));
      geo.setIndex(B.idx);
      const nrm = new Float32Array(B.pos.length); for (let i = 1; i < nrm.length; i += 3) nrm[i] = 1;
      geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
      geo.computeBoundingSphere();
      const mat = new THREE.MeshStandardMaterial({ map: texes[key], roughness: 0.82, metalness: 0.08, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      const mesh = new THREE.Mesh(geo, mat); mesh.name = 'geo_roads_' + key; mesh.receiveShadow = false;
      group.add(mesh);
      stats.drawGroups['roads_' + key] = 1; stats.verts += B.pos.length / 3; stats.tris += B.idx.length / 3;
    }
    if (parapet.idx.length) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(parapet.pos, 3));
      geo.setIndex(parapet.idx); geo.computeVertexNormals();
      const mat = new THREE.MeshStandardMaterial({ color: 0x9a9c9e, roughness: 0.9, metalness: 0.02, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(geo, mat); mesh.name = 'geo_bridge_parapets';
      group.add(mesh);
      stats.drawGroups.parapets = 1; stats.verts += parapet.pos.length / 3; stats.tris += parapet.idx.length / 3;
    }
    stats.roads = nWays;
  }

  // ---- 4) BUILDINGS (walls + roofs) + Lotte World Tower landmark
  {
    const fac = makeFacadeTextures();
    const roofTex = makeRoofTexture();
    const wallPos = [], wallUv = [], wallCol = [], wallIdx = [];
    const roofPos = [], roofUv = [], roofCol = [], roofIdx = [];
    const TINT = {
      apartments: [1.0, 0.93, 0.84], residential: [0.96, 0.92, 0.86], commercial: [0.78, 0.86, 0.96], retail: [0.98, 0.88, 0.78],
      hotel: [0.94, 0.88, 0.80], office: [0.74, 0.84, 0.96], school: [0.92, 0.80, 0.70], public: [0.86, 0.90, 0.86],
      house: [0.90, 0.86, 0.80], church: [0.90, 0.84, 0.78], stadium: [0.86, 0.88, 0.92], temple: [0.88, 0.80, 0.70],
      yes: [0.86, 0.86, 0.84], roof: [0.62, 0.63, 0.64], train_station: [0.82, 0.86, 0.9], kindergarten: [0.95, 0.9, 0.8],
    };
    const tileU = 12.8, tileVf = 12.8;
    let tower = null;
    for (const b of data.buildings.list) {
      if (b.name === 'Lotte World Tower' && b.h >= 500) { tower = b; continue; }
      const outer = b.rings[0]; const n = outer.length / 2;
      if (n < 3) continue;
      // ground: min DEM of the footprint − 0.5 (flattens on slopes + foundation skirt)
      let gmin = Infinity, gmax = -Infinity, cx = 0, cz = 0;
      for (let i = 0; i < n; i++) { const x = outer[i * 2], z = outer[i * 2 + 1]; const h = demAt(x, z); if (h < gmin) gmin = h; if (h > gmax) gmax = h; cx += x; cz += z; }
      cx /= n; cz /= n;
      const hgt = Math.max(2.5, b.h);
      const yBase = gmin - 0.6;
      const yTop = Math.max(gmin + hgt, demAt(cx, cz) + hgt * 0.86);
      const tint = TINT[b.bt] || [0.85, 0.85, 0.84];
      // ring orientation (signed area in x-z): ensure wall outward normals
      let area2 = 0;
      for (let i = 0; i < n; i++) { const x1 = outer[i * 2], z1 = outer[i * 2 + 1], x2 = outer[((i + 1) % n) * 2], z2 = outer[((i + 1) % n) * 2 + 1]; area2 += x1 * z2 - x2 * z1; }
      const ccw = area2 > 0;   // in (x,z) plane
      // walls
      let perim = 0;
      const wb = wallPos.length / 3;
      for (let i = 0; i < n; i++) {
        const x1 = outer[i * 2], z1 = outer[i * 2 + 1], x2 = outer[((i + 1) % n) * 2], z2 = outer[((i + 1) % n) * 2 + 1];
        const ex = x2 - x1, ez = z2 - z1; const el = Math.hypot(ex, ez); if (el < 0.05) continue;
        const u1 = (perim / tileU) % 1, u2 = ((perim + el) / tileU) % 1;
        const v0 = 0, v1 = Math.max(0.5, (yTop - yBase) / tileVf);
        const shade = 0.9 + 0.1 * (((i * 37) % 11) / 10);
        const r = tint[0] * shade, g = tint[1] * shade, bl = tint[2] * shade;
        wallPos.push(x1, yBase, z1, x2, yBase, z2, x2, yTop, z2, x1, yTop, z1);
        wallUv.push(u1, v0, u2, v0, u2, v1, u1, v1);
        wallCol.push(r, g, bl, r, g, bl, r, g, bl, r, g, bl);
        const a = wb + i * 4;
        if (ccw) wallIdx.push(a, a + 2, a + 1, a, a + 3, a + 2); else wallIdx.push(a, a + 1, a + 2, a, a + 2, a + 3);
        perim += el;
      }
      // roof (triangulated with holes)
      try {
        const contour = []; for (let i = 0; i < n; i++) contour.push(new THREE.Vector2(outer[i * 2], outer[i * 2 + 1]));
        const holes = []; for (let k = 1; k < b.rings.length; k++) { const h = b.rings[k]; const hv = []; for (let i = 0; i < h.length / 2; i++) hv.push(new THREE.Vector2(h[i * 2], h[i * 2 + 1])); if (hv.length >= 3) holes.push(hv); }
        const faces = THREE.ShapeUtils.triangulateShape(contour, holes);
        const all = contour.concat(...holes);
        const rb = roofPos.length / 3;
        const rt = 0.42 + 0.1 * ((b.bt === 'roof') ? 0 : 1);
        for (const v of all) { roofPos.push(v.x, yTop, v.y); roofUv.push(v.x / 9, v.y / 9); roofCol.push(rt, rt, rt * 1.02); }
        for (const f of faces) {
          const ax = all[f[0]].x, az = all[f[0]].y, bx = all[f[1]].x, bz = all[f[1]].y, cx2 = all[f[2]].x, cz2 = all[f[2]].y;
          const ny = (bz - az) * (cx2 - ax) - (bx - ax) * (cz2 - az);
          if (ny >= 0) roofIdx.push(rb + f[0], rb + f[1], rb + f[2]); else roofIdx.push(rb + f[0], rb + f[2], rb + f[1]);
        }
      } catch (e) { /* degenerate ring → wall only */ }
      stats.buildings++;
    }
    // walls mesh
    const wallGeo = new THREE.BufferGeometry();
    wallGeo.setAttribute('position', new THREE.Float32BufferAttribute(wallPos, 3));
    wallGeo.setAttribute('uv', new THREE.Float32BufferAttribute(wallUv, 2));
    wallGeo.setAttribute('color', new THREE.Float32BufferAttribute(wallCol, 3));
    wallGeo.setIndex(wallIdx);
    wallGeo.computeVertexNormals();
    const wallMat = new THREE.MeshStandardMaterial({
      map: fac.map, emissiveMap: fac.emissiveMap, emissive: 0xffffff, emissiveIntensity: 1.0,
      vertexColors: true, roughness: 0.72, metalness: 0.06, side: THREE.DoubleSide,
    });
    const wallMesh = new THREE.Mesh(wallGeo, wallMat); wallMesh.name = 'geo_buildings_walls';
    group.add(wallMesh);
    stats.drawGroups.buildings_walls = 1; stats.verts += wallPos.length / 3; stats.tris += wallIdx.length / 3;
    // roofs mesh
    if (roofIdx.length) {
      const roofGeo = new THREE.BufferGeometry();
      roofGeo.setAttribute('position', new THREE.Float32BufferAttribute(roofPos, 3));
      roofGeo.setAttribute('uv', new THREE.Float32BufferAttribute(roofUv, 2));
      roofGeo.setAttribute('color', new THREE.Float32BufferAttribute(roofCol, 3));
      roofGeo.setIndex(roofIdx);
      const rn = new Float32Array(roofPos.length); for (let i = 1; i < rn.length; i += 3) rn[i] = 1;
      roofGeo.setAttribute('normal', new THREE.BufferAttribute(rn, 3));
      const roofMat = new THREE.MeshStandardMaterial({ map: roofTex, vertexColors: true, roughness: 0.92, metalness: 0.02 });
      const roofMesh = new THREE.Mesh(roofGeo, roofMat); roofMesh.name = 'geo_buildings_roofs';
      group.add(roofMesh);
      stats.drawGroups.buildings_roofs = 1; stats.verts += roofPos.length / 3; stats.tris += roofIdx.length / 3;
    }
    // ---- Lotte World Tower (555 m) — tapered glass landmark silhouette
    let towerInfo = null;
    if (tower) {
      const lm = meta.landmarks.lotte_tower || { x: 1203.5, z: 888.3 };
      const tx0 = lm.x, tz0 = lm.z;
      const baseY = demAt(tx0, tz0) - 1.0;
      const H = 555;
      const SEG = 14, LV = 28;
      const pos = [], uv = [], idx = [];
      const R0 = 27;
      const prof = (t) => R0 * Math.pow(Math.max(0, 1 - Math.pow(t, 1.25)), 0.72);
      for (let j = 0; j <= LV; j++) {
        const t = j / LV;
        const rr = prof(t);
        for (let i = 0; i <= SEG; i++) {
          const a = (i / SEG) * Math.PI * 2;
          pos.push(tx0 + Math.cos(a) * rr, baseY + t * H, tz0 + Math.sin(a) * rr);
          uv.push(i / SEG * 2, t * (H / 34.0));
        }
      }
      for (let j = 0; j < LV; j++) for (let i = 0; i < SEG; i++) {
        const a = j * (SEG + 1) + i, b = a + 1, c = a + SEG + 1, d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
      // base podium (Lotte World Mall complex block beside the tower)
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      const tt = makeTowerTextures();
      const mat = new THREE.MeshStandardMaterial({ map: tt.map, emissiveMap: tt.emissiveMap, emissive: 0xffffff, emissiveIntensity: 1.35, roughness: 0.28, metalness: 0.45, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(geo, mat); mesh.name = 'geo_lotte_world_tower';
      group.add(mesh);
      stats.drawGroups.tower = 1; stats.verts += pos.length / 3; stats.tris += idx.length / 3;
      // warm lantern crown ring near the top + spire (unlit emissive-looking basic material → glows at dusk)
      {
        const cp = [], ci = [], cu = [];
        const t0 = 0.875, t1 = 0.995, CS = SEG;
        for (let j = 0; j <= 2; j++) {
          const t = t0 + (t1 - t0) * (j / 2);
          const rr = prof(t) * (j === 2 ? 0.78 : 1.04) + 0.6;
          for (let i = 0; i <= CS; i++) { const a = (i / CS) * Math.PI * 2; cp.push(tx0 + Math.cos(a) * rr, baseY + t * H, tz0 + Math.sin(a) * rr); cu.push(i / CS, j / 2); }
        }
        for (let j = 0; j < 2; j++) for (let i = 0; i < CS; i++) { const aa = j * (CS + 1) + i, bb = aa + 1, cc = aa + CS + 1, dd = cc + 1; ci.push(aa, cc, bb, bb, cc, dd); }
        const cg2 = new THREE.BufferGeometry();
        cg2.setAttribute('position', new THREE.Float32BufferAttribute(cp, 3)); cg2.setAttribute('uv', new THREE.Float32BufferAttribute(cu, 2)); cg2.setIndex(ci);
        const cm = new THREE.MeshBasicMaterial({ color: 0xffe6b4, transparent: true, opacity: 0.92, side: THREE.DoubleSide, fog: false });
        const crown = new THREE.Mesh(cg2, cm); crown.name = 'geo_lotte_crown'; group.add(crown);
        // spire
        const sp = new THREE.CylinderGeometry(0.25, 1.1, 22, 6, 1, true);
        const sm = new THREE.MeshBasicMaterial({ color: 0xfff0cc, fog: false });
        const spire = new THREE.Mesh(sp, sm); spire.position.set(tx0, baseY + H - 11 + 8, tz0); spire.name = 'geo_lotte_spire'; group.add(spire);
        stats.drawGroups.tower_crown = 2;
      }
      towerInfo = { x: tx0, z: tz0, baseY, height: H, topY: baseY + H };
    }
    stats.tower = towerInfo;
    st.wallMat = wallMat;
  }

  // ---- update: time-of-day driven emissive intensity (windows glow at sunset/night) & water handled in shader
  function setTimeMood(timeId) {
    let e = 1.45;
    if (timeId === 'day') e = 0.28;
    else if (timeId === 'night') e = 1.7;
    else if (timeId === 'sunset') e = 1.5;
    st.targetEmissive = e;
  }
  function update(dt) {
    st.emissive += (st.targetEmissive - st.emissive) * Math.min(1, dt * 3);
    // wall material lives inside the walls mesh material — find once
    if (!st.wallMat) { const m = group.getObjectByName('geo_buildings_walls'); if (m) st.wallMat = m.material; }
    if (st.wallMat) st.wallMat.emissiveIntensity = st.emissive;
  }

  const routeTrack = buildGeoRouteTrack(data);
  stats.buildMs = Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0);
  stats.dataLoadMs = data.loadMs;

  function dispose() {
    group.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); if (o.material.emissiveMap) o.material.emissiveMap.dispose(); o.material.dispose(); } } });
    if (group.parent) group.parent.remove(group);
  }

  return { group, track: routeTrack, stats, update, setTimeMood, dispose, data, debugGrade: (x, z) => ({ dem: demAt(x, z), graded: gradeAt(x, z, demAt(x, z)) }) };
}

// ------------------------------------------------------------------ minimap (real Jamsil outline: water + roads + route + labels)
export function buildGeoMinimapBase(ctx, W, H, data, routeTrack) {
  const meta = data.meta, halfX = meta.box5179.halfX, halfY = meta.box5179.halfY;
  const pad = 8;
  const sc = Math.min((W - pad * 2) / (2 * halfX), (H - pad * 2) / (2 * halfY));
  const ox = W / 2, oz = H / 2;
  const X = (x) => x * sc + ox, Z = (z) => z * sc + oz;
  ctx.clearRect(0, 0, W, H);
  // water
  for (const w of data.water.polys) {
    ctx.beginPath();
    for (let i = 0; i < w.outer.length; i += 2) { const px = X(w.outer[i]), pz = Z(w.outer[i + 1]); if (i === 0) ctx.moveTo(px, pz); else ctx.lineTo(px, pz); }
    ctx.closePath();
    for (const h of w.holes) { for (let i = 0; i < h.length; i += 2) { const px = X(h[i]), pz = Z(h[i + 1]); if (i === 0) ctx.moveTo(px, pz); else ctx.lineTo(px, pz); } ctx.closePath(); }
    ctx.fillStyle = 'rgba(46, 104, 142, 0.72)'; ctx.fill('evenodd');
  }
  // roads (local streets faint, arterials brighter)
  const drawWays = (pred, col, lw) => {
    ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    for (const w of data.roads.ways) {
      if (!pred(w.cls)) continue;
      const p = w.pts; ctx.beginPath();
      for (let i = 0; i < p.length; i += 2) { const px = X(p[i]), pz = Z(p[i + 1]); if (i === 0) ctx.moveTo(px, pz); else ctx.lineTo(px, pz); }
      ctx.stroke();
    }
  };
  drawWays((c) => bucketOf(c) === 'str', 'rgba(214,218,224,0.22)', 0.8);
  drawWays((c) => { const b = bucketOf(c); return b === 'art1' || b === 'art2'; }, 'rgba(224,228,234,0.55)', 1.3);
  drawWays((c) => bucketOf(c) === 'hw', 'rgba(246,214,140,0.82)', 2.0);
  // route loop
  if (routeTrack) {
    const r = routeTrack.raw;
    ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = 4.4; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < r.length; i++) { const px = X(r[i][0]), pz = Z(r[i][1]); if (i === 0) ctx.moveTo(px, pz); else ctx.lineTo(px, pz); }
    ctx.closePath(); ctx.stroke();
    ctx.strokeStyle = 'rgba(200,169,106,0.95)'; ctx.lineWidth = 2.2; ctx.stroke();
  }
  // labels
  const lm = meta.landmarks || {};
  const lab = (text, pos, col, bold) => {
    if (!pos) return;
    ctx.font = (bold ? '700 ' : '600 ') + Math.max(8, Math.min(11, W / 19)) + 'px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const x = Math.max(14, Math.min(W - 14, X(pos[0]))), z = Math.max(8, Math.min(H - 8, Z(pos[1])));
    ctx.fillStyle = 'rgba(8,10,14,0.72)';
    const tw = ctx.measureText(text).width;
    ctx.fillRect(x - tw / 2 - 3, z - 6, tw + 6, 12);
    ctx.fillStyle = col; ctx.fillText(text, x, z);
  };
  lab('한강', lm.han_river_label, '#9fd0ff', true);
  lab('석촌호수', lm.seokchon_lake, '#9fd0ff', false);
  lab('롯데월드타워', lm.lotte_tower ? [lm.lotte_tower.x, lm.lotte_tower.z] : null, '#FFE1A0', true);
  lab('잠실대교', lm.jamsil_bridge_nb_mid, '#E8E4DA', false);
  lab('잠실역', lm.jamsil_station, '#D6D2C8', false);
  return { sc, ox, oz };
}
