// SNOW DRIFT 3D — V4.22 · 서울 잠실 3×3 km 1:1 실제 주행 월드 (worldMode: 'geo_kr')
//
// 데이터: assets/geo_kr/jamsil/  (tools/build_geo_kr_pack.py 가 tmp/v421_seoul_1to1 실측에서 생성)
//   · OpenStreetMap (© OpenStreetMap contributors, ODbL 1.0) — 2027-01-02 04:57 KST 스냅샷
//   · AWS Open Data Terrain Tiles (Mapzen/Tilezen Terrarium z15) DEM
//
// V4.22 비주얼 리마스터:
//   · 수면 Z-Fighting 제거 — 하상 DEM 을 수면 −6 m(연못 −2.5 m)로 깊게 파내고 수면 메시 +0.25 m + polygonOffset
//   · 롯데월드타워 555 m 실제 비율 — 70 m 정사각(슈퍼타원 단면) 기저 → 498 m 에서 40 m, 완만한 볼록 테이퍼,
//     수직 흰색 핀 4개, 498–546 m 이중 컷아웃(양 모서리 seam) 유리 크라운/랜턴 + 555 m 피나클
//   · 가로등 454개(InstancedMesh, 노란 빛 웅덩이 · 난간 발광), 가로수 ~2천 그루(InstancedMesh), 실측 신호등 9개
//   · 지형: 한강변 녹지/콘크리트 둔치/도심 구분 + 1K 디테일 노이즈, 도로 아스팔트 256×512 고해상 차선 텍스처
import * as THREE from 'three';

export const GEO_KR_BASE = './assets/geo_kr/jamsil/';
export const GEO_KR_VERSION = '4.22.0';
export const GEO_WATER_LIFT = 0.25;   // water sheet sits 0.25 m above the OSM water level (on top of the 6 m bed carve)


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
  // V4.22: 256×512 high-resolution asphalt (u = across the carriageway 0..1 · v = along, 12 m per repeat)
  // kinds: hw (trunk oneway carriageways) · art1 (arterial oneway) · art2 (arterial two-way) · str (local)
  //   · tileable patch noise + per-pixel aggregate grain · darker tyre-wear tracks in every lane · crisp paint with wear
  const W = 256, H = 512;
  const base = kind === 'art1' ? [49, 52, 57] : kind === 'art2' ? [53, 55, 60] : kind === 'hw' ? [41, 43, 48] : [57, 59, 62];
  const lanes = kind === 'hw' ? [0.17, 0.5, 0.83] : kind === 'art1' ? [0.125, 0.375, 0.625, 0.875] : kind === 'art2' ? [0.125, 0.375, 0.625, 0.875] : [0.5];
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(W, H), d = img.data;
  let seed = kind === 'hw' ? 17 : kind === 'art1' ? 41 : kind === 'art2' ? 89 : 73;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  const LW = 6, LH = 12, lat = new Float32Array(LW * LH);
  for (let i = 0; i < lat.length; i++) lat[i] = rnd();
  const latAt = (u, v) => {
    const x = u * LW, y = v * LH; const ix = Math.floor(x), iy = Math.floor(y);
    const tx = x - ix, ty = y - iy; const x0 = ((ix % LW) + LW) % LW, y0 = ((iy % LH) + LH) % LH, x1 = (x0 + 1) % LW, y1 = (y0 + 1) % LH;
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    return lat[y0 * LW + x0] * (1 - sx) * (1 - sy) + lat[y0 * LW + x1] * sx * (1 - sy) + lat[y1 * LW + x0] * (1 - sx) * sy + lat[y1 * LW + x1] * sx * sy;
  };
  // fine aggregate map (independent per pixel but stabilised by a 1-px blur pass) — tileable because it wraps by (x%W, y%H)
  const grain = new Float32Array(W * H);
  for (let i = 0; i < grain.length; i++) grain[i] = rnd() - 0.5;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const u = x / W, v = y / H;
      const patch = latAt(u, v) * 0.65 + latAt(u * 3, v * 3) * 0.35;
      let wear = 0;
      for (let k = 0; k < lanes.length; k++) { const du = (u - lanes[k]) / 0.065; wear += Math.exp(-du * du); }
      const g0 = grain[y * W + x], g1 = grain[y * W + ((x + 1) % W)], g2 = grain[((y + 1) % H) * W + x];
      const gr = (g0 * 0.6 + g1 * 0.2 + g2 * 0.2) * 34;
      // occasional crack / patch seam line
      const cr = (rnd() < 0.0016) ? -22 : 0;
      const k = 0.84 + patch * 0.26 - wear * 0.085;
      const o = (y * W + x) * 4;
      d[o] = Math.max(0, Math.min(255, base[0] * k + gr + cr));
      d[o + 1] = Math.max(0, Math.min(255, base[1] * k + gr + cr));
      d[o + 2] = Math.max(0, Math.min(255, base[2] * k + gr + cr + 3));
      d[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  // paint: aged, slightly chipped lines
  const paint = (x, w, col, dashed) => {
    ctx.fillStyle = col;
    const draw = (yy, hh) => {
      ctx.fillRect(Math.round(x - w / 2), yy, w, hh);
      // paint wear specks
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = 'rgba(0,0,0,0.20)';
      for (let i = 0; i < hh * w * 0.10; i++) ctx.fillRect(Math.round(x - w / 2 + rnd() * w), yy + Math.floor(rnd() * hh), 1, 1);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = col;
    };
    if (!dashed) { draw(0, H); return; }
    const dash = H * 0.28, gap = H * 0.42;
    for (let y = 0; y < H; y += dash + gap) draw(y, dash);
  };
  const white = 'rgba(238,238,232,0.93)', yellow = 'rgba(240,198,70,0.93)', dim = 'rgba(224,224,216,0.62)';
  if (kind === 'hw') {
    paint(8, 6, white, false); paint(W - 8, 6, white, false);
    paint(W * 0.33, 4.5, white, true); paint(W * 0.67, 4.5, white, true);
    paint(W * 0.5, 3.6, dim, true);
  } else if (kind === 'art2') {
    paint(7.5, 6, white, false); paint(W - 7.5, 6, white, false);
    paint(W * 0.482, 4.4, yellow, false); paint(W * 0.518, 4.4, yellow, false);
    paint(W * 0.25, 4.4, white, true); paint(W * 0.75, 4.4, white, true);
  } else if (kind === 'art1') {
    paint(7.5, 6, white, false); paint(W - 7.5, 6, white, false);
    paint(W * 0.25, 4.4, white, true); paint(W * 0.5, 4.4, white, true); paint(W * 0.75, 4.4, white, true);
  } else {
    paint(6, 4.4, dim, false); paint(W - 6, 4.4, dim, false);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.ClampToEdgeWrapping; t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

// tileable value noise (period gx × gy) — returns f(u, v) in [0,1), u/v wrapped
function makeTileNoise(gx, gy, seed0) {
  let s = (seed0 >>> 0) || 1; const g = new Float32Array(gx * gy);
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < g.length; i++) g[i] = rnd();
  return (u, v) => {
    const x = u * gx, y = v * gy; const ix = Math.floor(x), iy = Math.floor(y);
    const fx = x - ix, fy = y - iy; const x0 = ((ix % gx) + gx) % gx, y0 = ((iy % gy) + gy) % gy, x1 = (x0 + 1) % gx, y1 = (y0 + 1) % gy;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    return g[y0 * gx + x0] * (1 - sx) * (1 - sy) + g[y0 * gx + x1] * sx * (1 - sy) + g[y1 * gx + x0] * (1 - sx) * sy + g[y1 * gx + x1] * sx * sy;
  };
}
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function makeTerrainDetailTexture() {
  // V4.22: 1024² tileable ground detail (1K noise) — multiplies the vertex land colours (grass/asphalt grain + patches)
  const S = 1024;
  const c = document.createElement('canvas'); c.width = S; c.height = S;
  const ctx = c.getContext('2d'); const img = ctx.createImageData(S, S), d = img.data;
  const n1 = makeTileNoise(12, 12, 1337), n2 = makeTileNoise(48, 48, 4242), n3 = makeTileNoise(192, 192, 9001), n4 = makeTileNoise(384, 384, 777);
  const tint = makeTileNoise(24, 24, 5150);
  for (let y = 0; y < S; y++) {
    const v = y / S;
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const big = n1(u, v), mid = n2(u, v), fine = n3(u, v), micro = n4(u, v);
      let k = 0.80 + big * 0.26 + mid * 0.14 + fine * 0.10 + micro * 0.10;      // 0.80 … 1.40
      if (k > 1.18) k = 1.18 + (k - 1.18) * 0.4;
      const t = tint(u, v);                                                        // dry-grass / soil patches
      const o = (y * S + x) * 4;
      d[o] = Math.max(0, Math.min(255, 255 * k * (0.985 + 0.05 * t)));
      d[o + 1] = Math.max(0, Math.min(255, 255 * k * (0.99 + 0.02 * (1 - t))));
      d[o + 2] = Math.max(0, Math.min(255, 255 * k * (0.95 - 0.04 * t)));
      d[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  return t;
}

function makeLightPoolTexture() {
  // soft warm pool of light on the road under a street lamp (additive instanced quad)
  const S = 128; const c = document.createElement('canvas'); c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(S / 2, S / 2, 2, S / 2, S / 2, S / 2);
  g.addColorStop(0.0, 'rgba(255,238,212,0.70)'); g.addColorStop(0.5, 'rgba(255,226,184,0.60)');
  g.addColorStop(0.82, 'rgba(255,204,150,0.34)'); g.addColorStop(0.95, 'rgba(255,190,130,0.10)'); g.addColorStop(1.0, 'rgba(255,180,120,0.0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

// merge a list of BufferGeometries into one non-indexed geometry (position + normal + uv + vertex color when present)
export function mergeGeoList(geos) {
  const parts = geos.map((g) => (g.index ? g.toNonIndexed() : g));
  let n = 0, hasUv = true, hasCol = true;
  for (const g of parts) { n += g.attributes.position.count; if (!g.attributes.uv) hasUv = false; if (!g.attributes.color) hasCol = false; }
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = hasUv ? new Float32Array(n * 2) : null, col = hasCol ? new Float32Array(n * 3) : null;
  let o = 0;
  for (const g of parts) {
    pos.set(g.attributes.position.array, o * 3);
    if (g.attributes.normal) nor.set(g.attributes.normal.array, o * 3);
    if (uv) uv.set(g.attributes.uv.array, o * 2);
    if (col) col.set(g.attributes.color.array, o * 3);
    o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  if (uv) out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  if (col) out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return out;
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
  // Lotte World Tower curtain wall — V4.22: 512² tileable cool silver-blue glass with white lacquered vertical mullion fins
  // (the tower's signature pinstripe) · 8 bays × 8 floors per tile · warm/cool lit panes at night
  const S = 512, BAYS = 8, FLOORS = 8;
  const albedo = document.createElement('canvas'); albedo.width = S; albedo.height = S;
  const emis = document.createElement('canvas'); emis.width = S; emis.height = S;
  const a = albedo.getContext('2d'), e = emis.getContext('2d');
  a.fillStyle = '#a8c0d2'; a.fillRect(0, 0, S, S);
  e.fillStyle = '#000'; e.fillRect(0, 0, S, S);
  let seed = 4242; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  const cw = S / BAYS, ch = S / FLOORS;
  for (let j = 0; j < FLOORS; j++) for (let i = 0; i < BAYS; i++) {
    const v = 184 + Math.floor(rnd() * 30);
    const grd = a.createLinearGradient(0, j * ch, 0, (j + 1) * ch);
    grd.addColorStop(0, `rgb(${v - 36},${v - 16},${v + 6})`);
    grd.addColorStop(0.5, `rgb(${v - 22},${v - 2},${v + 16})`);
    grd.addColorStop(1, `rgb(${v - 46},${v - 26},${v - 4})`);
    a.fillStyle = grd; a.fillRect(i * cw + 4, j * ch + 4, cw - 8, ch - 7);
    a.fillStyle = 'rgba(40,60,78,0.5)'; a.fillRect(i * cw, j * ch + ch - 4, cw, 4);
    if (rnd() < 0.17) { e.fillStyle = `rgba(255,224,170,${(0.20 + rnd() * 0.36).toFixed(2)})`; e.fillRect(i * cw + 6, j * ch + 8, cw - 12, ch - 16); }
  }
  a.fillStyle = 'rgba(246,248,250,0.96)';
  for (let k = 0; k <= BAYS; k++) a.fillRect(Math.round(k * cw) - 4, 0, 8, S);
  a.fillStyle = 'rgba(236,241,246,0.62)';
  for (let k = 0; k < BAYS; k++) a.fillRect(Math.round((k + 0.5) * cw) - 1, 0, 2, S);
  a.fillStyle = 'rgba(30,48,64,0.30)';
  for (let k = 0; k <= FLOORS; k++) a.fillRect(0, Math.round(k * ch) - 1, S, 2);
  const map = new THREE.CanvasTexture(albedo); map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = 8;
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
  const stats = { drawGroups: {}, verts: 0, tris: 0, roads: 0, buildings: 0, waterPolys: 0, buildMs: 0,
    props: { lamps: 0, pools: 0, trees: 0, signals: 0 }, tower: null };
  const st = { emissive: 1.0, targetEmissive: 1.0, lampK: 0.15, targetLamp: 0.15, wallMat: null,
    towerMat: null, mastMat: null, collarMat: null, glowMat: null, poolMat: null, parapetMat: null, finMat: null };
  const routeTrack = buildGeoRouteTrack(data);   // V4.22: built up-front — props (lamps/trees) are placed along it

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

  // ---- 0c) V4.22: water distance field (128² ≈ 23.4 m cells) — riverside park / levee colouring + tree placement
  const WDN = 128, wCell = (2 * halfX) / WDN, wDist = new Float32Array(WDN * WDN);
  {
    for (let j = 0; j < WDN; j++) for (let i = 0; i < WDN; i++) {
      const x = -halfX + (i + 0.5) * wCell, z = -halfY + (j + 0.5) * wCell;
      wDist[j * WDN + i] = waterLevelAt(x, z) != null ? 0 : 1e6;
    }
    const DG = Math.SQRT2;
    for (let j = 0; j < WDN; j++) for (let i = 0; i < WDN; i++) {
      if (wDist[j * WDN + i] <= 0) continue;
      let m = wDist[j * WDN + i];
      if (i > 0) m = Math.min(m, wDist[j * WDN + i - 1] + 1);
      if (j > 0) m = Math.min(m, wDist[(j - 1) * WDN + i] + 1);
      if (i > 0 && j > 0) m = Math.min(m, wDist[(j - 1) * WDN + i - 1] + DG);
      if (i < WDN - 1 && j > 0) m = Math.min(m, wDist[(j - 1) * WDN + i + 1] + DG);
      wDist[j * WDN + i] = m;
    }
    for (let j = WDN - 1; j >= 0; j--) for (let i = WDN - 1; i >= 0; i--) {
      if (wDist[j * WDN + i] <= 0) continue;
      let m = wDist[j * WDN + i];
      if (i < WDN - 1) m = Math.min(m, wDist[j * WDN + i + 1] + 1);
      if (j < WDN - 1) m = Math.min(m, wDist[(j + 1) * WDN + i] + 1);
      if (i < WDN - 1 && j < WDN - 1) m = Math.min(m, wDist[(j + 1) * WDN + i + 1] + DG);
      if (i > 0 && j < WDN - 1) m = Math.min(m, wDist[(j + 1) * WDN + i - 1] + DG);
      wDist[j * WDN + i] = m;
    }
  }
  function waterDistAt(x, z) {
    const fx = (x + halfX) / wCell - 0.5, fz = (z + halfY) / wCell - 0.5;
    let ix = Math.floor(fx), iz = Math.floor(fz);
    ix = Math.min(WDN - 2, Math.max(0, ix)); iz = Math.min(WDN - 2, Math.max(0, iz));
    const tx = Math.min(1, Math.max(0, fx - ix)), tz = Math.min(1, Math.max(0, fz - iz));
    const a = wDist[iz * WDN + ix], b = wDist[iz * WDN + ix + 1], c = wDist[(iz + 1) * WDN + ix], d = wDist[(iz + 1) * WDN + ix + 1];
    return ((a * (1 - tx) + b * tx) * (1 - tz) + (c * (1 - tx) + d * tx) * tz) * wCell;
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

  // ---- 1) TERRAIN MESH (256×256 — matches the DEM grid) · V4.22: 한강변 녹지 / 콘크리트 둔치 / 도심 구분 + 1K 디테일 노이즈
  {
    const N = 256;
    const nv = (N + 1) * (N + 1);
    const pos = new Float32Array(nv * 3), col = new Float32Array(nv * 3), uv = new Float32Array(nv * 2);
    let p = 0;
    for (let iz = 0; iz <= N; iz++) {
      const z = -halfY + (iz / N) * 2 * halfY;
      for (let ix = 0; ix <= N; ix++) {
        const x = -halfX + (ix / N) * 2 * halfX;
        let h = gradeAt(x, z, demAt(x, z));
        const wl = waterLevelAt(x, z);
        if (wl != null) h = Math.min(h, wl - 2.0);   // V4.22: shore-corner vertices inside a water polygon never poke the sheet
        pos[p * 3] = x; pos[p * 3 + 1] = h; pos[p * 3 + 2] = z;
        uv[p * 2] = x / 64; uv[p * 2 + 1] = z / 64;
        const d = densityAt(x, z);
        const n2 = Math.sin(x * 0.021 + z * 0.013) * 0.5 + Math.sin(x * 0.083 - z * 0.067 + 1.7) * 0.5;
        const n3 = Math.sin(x * 0.011 + 2.1) * Math.sin(z * 0.013 - 0.6) * 0.5 + 0.5;   // park meadow patches
        let r, g, b;
        if (wl != null) { r = 0.012; g = 0.024; b = 0.032; }                       // deep river bed (under the water sheet)
        else {
          const rw = waterDistAt(x, z);                                            // metres to the nearest water cell
          const uK = Math.min(1, d * 0.55);                                        // built-up factor 0..1
          let ur = 0.145 + 0.055 * (1 - uK), ug = 0.138 + 0.050 * (1 - uK), ub = 0.126 + 0.050 * (1 - uK);
          if (h > 40) { const k = Math.min(1, (h - 40) / 30) * 0.6; ur = ur * (1 - k) + 0.05 * k; ug = ug * (1 - k) + 0.085 * k; ub = ub * (1 - k) + 0.04 * k; }
          // riverside park grass (≈ 24–140 m from the bank, low built-up density)
          const parkBand = (rw > 24 && rw < 140) ? 1 - Math.abs(rw - 82) / 58 : 0;
          const greenK = Math.max(0, parkBand) * Math.max(0, Math.min(1, 1.1 - d * 0.75));
          const gr = 0.042 + 0.035 * n3, gg = 0.100 + 0.050 * n3, gb = 0.026 + 0.012 * n3;
          r = ur + (gr - ur) * greenK; g = ug + (gg - ug) * greenK; b = ub + (gb - ub) * greenK;
          // concrete levee band right at the bank (≤ 30 m)
          const levee = rw < 30 ? 1 - rw / 30 : 0;
          const cK = levee * 0.78;
          r = r * (1 - cK) + 0.26 * cK; g = g * (1 - cK) + 0.25 * cK; b = b * (1 - cK) + 0.225 * cK;
          const v = 1 + n2 * 0.06;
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
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    geo.computeVertexNormals();
    const terrTex = makeTerrainDetailTexture();
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, map: terrTex, roughness: 0.94, metalness: 0.0 });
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
      // V4.22: sheet sits +0.25 m above the OSM water level (bed is carved ≥ 2.5–6 m below in the DEM pack)
      for (const v of all) { pos.push(v.x, w.level + GEO_WATER_LIFT, v.y); }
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
    waterMat = new THREE.MeshStandardMaterial({ color: 0x0f3d55, roughness: 0.06, metalness: 0.52, envMapIntensity: 1.35,
      polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });   // V4.22: Z-Fight 방어 — 깊은 하상 + 수면 리프트 + polygonOffset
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
      const mat = new THREE.MeshStandardMaterial({ color: 0x9a9c9e, roughness: 0.9, metalness: 0.02, side: THREE.DoubleSide, emissive: 0xc28a52, emissiveIntensity: 0.0 });
      st.parapetMat = mat;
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
    // ---- Lotte World Tower (555 m) — V4.22 비율 보정: 70 m 정사각(슈퍼타원) 기저 → 498 m 에서 40 m · 볼록 테이퍼 ·
    //      흰 세로줄 커튼월 · 498–546 m 이중 컷아웃(양 모서리 seam) 유리 크라운/랜턴 · 555 m 피나클
    let towerInfo = null;
    if (tower) {
      const lm = meta.landmarks.lotte_tower || { x: 1203.5, z: 888.3 };
      const tx0 = lm.x, tz0 = lm.z;
      const baseY = demAt(tx0, tz0) - 1.0;
      const H_PINN = 555, H_ROOF = 498, W0 = 35, W1 = 20;   // m
      const SEG = 24, LV = 40, CLV = 14, seam = Math.PI * 0.25;
      const taper = (t) => {
        const t0 = 0.30;
        if (t <= t0) return W0 * (1 - 0.02 * (t / t0));
        const u = (t - t0) / (1 - t0);
        return W1 + (W0 - W1) * Math.pow(1 - u, 1.28);
      };
      const secXZ = (theta, W) => {
        const c = Math.cos(theta), s = Math.sin(theta), e = 0.40;    // superellipse n=5 → rounded square
        return [Math.sign(c) * Math.pow(Math.abs(c), e) * W, Math.sign(s) * Math.pow(Math.abs(s), e) * W];
      };
      const tt = makeTowerTextures();
      const tMat = new THREE.MeshStandardMaterial({ map: tt.map, emissiveMap: tt.emissiveMap, emissive: 0xffffff, emissiveIntensity: 1.35, roughness: 0.30, metalness: 0.42, side: THREE.DoubleSide });
      // --- body 0…440 m (테이퍼는 498 m 기준 프로파일을 440 m 까지 사용 — 440 m 에서 W≈21.5 m, 랜턴 크라운이 이어받는다)
      const H_LANT = 440, VALLEY = 508, PEAK = 555;
      const pos = [], uv = [], idx = [];
      for (let j = 0; j <= LV; j++) {
        const t = j / LV, y = t * H_LANT, W = taper(y / H_ROOF);
        for (let i = 0; i <= SEG; i++) {
          const a = (i / SEG) * Math.PI * 2; const q = secXZ(a, W);
          pos.push(tx0 + q[0], baseY + y, tz0 + q[1]);
          uv.push((i / SEG) * 3.0, y / 32.0);
        }
      }
      for (let j = 0; j < LV; j++) for (let i = 0; i < SEG; i++) {
        const a = j * (SEG + 1) + i, b = a + 1, c = a + SEG + 1, d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geo.setIndex(idx); geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, tMat); mesh.name = 'geo_lotte_world_tower'; group.add(mesh);
      stats.drawGroups.tower = 1; stats.verts += pos.length / 3; stats.tris += idx.length / 3;
      // --- crown / lantern 440 … 555 m: 107F 부터 120 m 랜턴 — 몸체 테이퍼가 이어지다가 두 모서리 seam 을 따라
      //     갈라지는 두 개의 첨탑(노치 컷아웃)으로 마감, 541 m 스카이브리지 — 실물 '2개로 갈라진 첨탑'
      const cpos = [], cuv = [], cidx = [];
      for (let i = 0; i <= SEG; i++) {
        const a = (i / SEG) * Math.PI * 2;
        const lobe = Math.pow(Math.abs(Math.sin(a - seam)), 1.15);     // 0 at the two seam corners → 1 at the shoulders
        const rim = VALLEY + (PEAK - VALLEY) * lobe;
        for (let j = 0; j <= CLV; j++) {
          const v = j / CLV; const y = H_LANT + (rim - H_LANT) * v;
          const W = 21.0 * Math.pow(Math.max(0.03, 1 - 0.97 * v), 0.55);
          const q = secXZ(a, W);
          cpos.push(tx0 + q[0], baseY + y, tz0 + q[1]);
          cuv.push((i / SEG) * 3.0, y / 32.0);
        }
      }
      for (let i = 0; i < SEG; i++) for (let j = 0; j < CLV; j++) {
        const a = i * (CLV + 1) + j, b = a + 1, c = a + CLV + 1, d = c + 1;
        cidx.push(a, c, b, b, c, d);
      }
      const cgeo = new THREE.BufferGeometry();
      cgeo.setAttribute('position', new THREE.Float32BufferAttribute(cpos, 3));
      cgeo.setAttribute('uv', new THREE.Float32BufferAttribute(cuv, 2));
      cgeo.setIndex(cidx); cgeo.computeVertexNormals();
      const crown = new THREE.Mesh(cgeo, tMat); crown.name = 'geo_lotte_crown'; group.add(crown);
      stats.drawGroups.tower_crown = 1; stats.verts += cpos.length / 3; stats.tris += cidx.length / 3;
      // --- sky bridge deck (541 m) spanning the slot between the two tips + observatory collar at 498–501 m
      const mastMat = new THREE.MeshBasicMaterial({ color: 0xfff0cc, fog: false });
      const collarMat = new THREE.MeshBasicMaterial({ color: 0xffe2ad, fog: false, side: THREE.DoubleSide });
      {
        const brG = new THREE.BoxGeometry(13.0, 1.1, 2.6);  // spans the slot along the seam axis (NW–SE)
        const ry = -(seam);                                   // local X → seam direction
        brG.rotateY(Math.atan2(-Math.sin(seam), Math.cos(seam)));
        brG.translate(tx0, baseY + 541.4, tz0);
        const br = new THREE.Mesh(brG, mastMat); br.name = 'geo_lotte_skybridge'; group.add(br);
        stats.drawGroups.tower_skybridge = 1; stats.tris += 12;
      }
      {
        const kpos = [], kidx = [];
        for (let j = 0; j <= 1; j++) { const y = 497.6 + j * 2.4; const W = 20.0 * 1.02;
          for (let i = 0; i <= SEG; i++) { const q = secXZ((i / SEG) * Math.PI * 2, W); kpos.push(tx0 + q[0], baseY + y, tz0 + q[1]); } }
        for (let i = 0; i < SEG; i++) { const a = i, b = a + 1, c = a + SEG + 1, d = c + 1; kidx.push(a, c, b, b, c, d); }
        const kg = new THREE.BufferGeometry(); kg.setAttribute('position', new THREE.Float32BufferAttribute(kpos, 3)); kg.setIndex(kidx);
        const collar = new THREE.Mesh(kg, collarMat); collar.name = 'geo_lotte_collar'; group.add(collar);
        stats.drawGroups.tower_collar = 1; stats.verts += kpos.length / 3; stats.tris += kidx.length / 3;
      }
      // --- white lacquered corner fins (4 corner lines of the rounded square, 0 → 440 m)
      const finMat = new THREE.MeshStandardMaterial({ color: 0xe8edf2, roughness: 0.38, metalness: 0.28, side: THREE.DoubleSide });
      {
        const fpos = [], fidx = []; const FS = 30;
        for (const th of [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75]) {
          const base = fpos.length / 3;
          for (let j = 0; j <= FS; j++) {
            const t = (j / FS) * (H_LANT / H_ROOF), W = taper(t), q = secXZ(th, W);
            const rl = Math.hypot(q[0], q[1]) || 1;
            const ux = q[0] / rl, uz = q[1] / rl;
            const px = q[0] + ux * 0.75, pz = q[1] + uz * 0.75;
            const tx2 = -uz * 0.7, tz2 = ux * 0.7;
            fpos.push(tx0 + px + tx2, baseY + t * H_ROOF, tz0 + pz + tz2, tx0 + px - tx2, baseY + t * H_ROOF, tz0 + pz - tz2);
          }
          for (let j = 0; j < FS; j++) { const a = base + j * 2, b = a + 1, c = a + 2, d = a + 3; fidx.push(a, c, b, b, c, d); }
        }
        const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(fpos, 3)); fg.setIndex(fidx); fg.computeVertexNormals();
        const fins = new THREE.Mesh(fg, finMat); fins.name = 'geo_lotte_fins'; group.add(fins);
        stats.drawGroups.tower_fins = 1; stats.verts += fpos.length / 3; stats.tris += fidx.length / 3;
      }
      st.towerMat = tMat; st.mastMat = mastMat; st.collarMat = collarMat; st.finMat = finMat;
      towerInfo = { x: tx0, z: tz0, baseY, height: H_PINN, roofY: baseY + 497.6, topY: baseY + PEAK,
        baseWidthM: W0 * 2, roofWidthM: W1 * 2, lanternBaseY: baseY + H_LANT, valleyY: baseY + VALLEY, crownTopY: baseY + PEAK, skyBridgeY: baseY + 541.4, spireTopY: baseY + H_PINN };
    }
    stats.tower = towerInfo;
    st.wallMat = wallMat;
  }

  // ---- 5) V4.22 STREET PROPS — 가로등·가로수·실측 신호등 (전부 InstancedMesh — 드로우콜 최소)
  {
    const tr = routeTrack, LL = tr.L;
    const dummy = new THREE.Object3D();
    const rndT = mulberry32(422001);

    // ---------- 5a) street lamps along the driving loop (both sides) + warm light pools + emissive heads
    {
      const lampPos = [], poolPos = [];
      const STEP = 28;
      for (let s = 8; s < LL; s += STEP) {
        const seg = tr.segAt(s);
        const wEff = Math.max(6.5, seg.w || 7);
        const hw = wEff / 2;
        const f = tr.sample(s, {});
        for (const side of [-1, 1]) {
          const lat = side * (hw + 0.65);
          const x = f.px + f.rx * lat, z = f.pz + f.rz * lat;
          const y = seg.br ? f.y - 0.08 : Math.max(gradeAt(x, z, demAt(x, z)) - 0.12, f.y - 0.6);
          const dx = -side * f.rx, dz = -side * f.rz;
          lampPos.push({ x, y, z, yaw: Math.atan2(-dz, dx) });
        }
        // V4.22: one full-carriageway warm pool per lamp pair (reads as a lit road deck, not narrow strips)
        poolPos.push({ x: f.px, y: f.y + 0.18, z: f.pz, yaw: Math.atan2(-f.tz, f.tx), len: 30, wid: Math.min(24, 2 * hw + 2.5) });
      }
      stats.props.lamps = lampPos.length; stats.props.pools = poolPos.length;
      const poleG = new THREE.CylinderGeometry(0.085, 0.145, 9.3, 6); poleG.translate(0, 4.65, 0);
      const armG = new THREE.BoxGeometry(2.9, 0.12, 0.14); armG.translate(1.45, 9.16, 0);
      const headG = new THREE.BoxGeometry(0.92, 0.16, 0.32); headG.translate(2.6, 9.04, 0);
      const lampGeo = mergeGeoList([poleG, armG, headG]);
      const lampMat = new THREE.MeshStandardMaterial({ color: 0x3a3e44, roughness: 0.52, metalness: 0.55 });
      const lamps = new THREE.InstancedMesh(lampGeo, lampMat, lampPos.length);
      lamps.name = 'geo_street_lamps';
      for (let i = 0; i < lampPos.length; i++) {
        const o = lampPos[i]; dummy.position.set(o.x, o.y, o.z); dummy.rotation.set(0, o.yaw, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
        lamps.setMatrixAt(i, dummy.matrix);
      }
      lamps.instanceMatrix.needsUpdate = true; lamps.frustumCulled = false; group.add(lamps);
      stats.drawGroups.street_lamps = 1;
      const lensG = new THREE.BoxGeometry(0.66, 0.06, 0.24); lensG.translate(2.6, 8.94, 0);
      const glowMat = new THREE.MeshBasicMaterial({ color: 0xffd9a0, fog: false });
      const lens = new THREE.InstancedMesh(lensG, glowMat, lampPos.length);
      lens.name = 'geo_lamp_glow';
      for (let i = 0; i < lampPos.length; i++) { const o = lampPos[i]; dummy.position.set(o.x, o.y, o.z); dummy.rotation.set(0, o.yaw, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); lens.setMatrixAt(i, dummy.matrix); }
      lens.instanceMatrix.needsUpdate = true; lens.frustumCulled = false; group.add(lens);
      stats.drawGroups.lamp_glow = 1; st.glowMat = glowMat;
      const poolTex = makeLightPoolTexture();
      const poolG = new THREE.PlaneGeometry(1, 1); poolG.rotateX(-Math.PI / 2);
      const poolMat = new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.05, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
      const pools = new THREE.InstancedMesh(poolG, poolMat, poolPos.length);
      pools.name = 'geo_lamp_pools'; pools.renderOrder = 2;
      for (let i = 0; i < poolPos.length; i++) { const o = poolPos[i]; dummy.position.set(o.x, o.y, o.z); dummy.rotation.set(0, o.yaw, 0); dummy.scale.set(o.len, 1, o.wid); dummy.updateMatrix(); pools.setMatrixAt(i, dummy.matrix); }
      pools.instanceMatrix.needsUpdate = true; pools.frustumCulled = false; group.add(pools);
      stats.drawGroups.lamp_pools = 1; st.poolMat = poolMat;
    }

    // ---------- 5b) trees (trunk + crown InstancedMesh) — 길가 가로수 · 한강변 공원 · 석촌호수 ring · 녹지 포켓
    {
      const spots = [];
      for (let s = 12; s < LL; s += 17) {
        const seg = tr.segAt(s); if (seg.br) continue;
        const f = tr.sample(s, {});
        const hw = Math.max(6.5, seg.w || 7) / 2;
        for (const side of [-1, 1]) {
          if (rndT() < 0.16) continue;
          const lat = side * (hw + 3.3 + rndT() * 1.8);
          const x = f.px + f.rx * lat, z = f.pz + f.rz * lat;
          if (waterLevelAt(x, z) != null) continue;
          const ci = Math.floor((x + halfX) / cutCell), cj = Math.floor((z + halfY) / cutCell);
          if (ci < 0 || ci >= CUTN || cj < 0 || cj >= CUTN) continue;
          if (nearD[cj * CUTN + ci] < hw + 1.4) continue;
          spots.push([x, gradeAt(x, z, demAt(x, z)), z, 0.85 + rndT() * 0.45]);
        }
      }
      {
        const STEP = 14;
        for (let gz = -halfY + 12; gz < halfY - 12; gz += STEP) {
          for (let gx = -halfX + 12; gx < halfX - 12; gx += STEP) {
            const x = gx + (rndT() - 0.5) * STEP * 0.9, z = gz + (rndT() - 0.5) * STEP * 0.9;
            if (waterLevelAt(x, z) != null) continue;
            const dw = waterDistAt(x, z), d = densityAt(x, z);
            const riverside = dw > 26 && dw < 140 && d < 0.55;
            const pocket = dw >= 140 && d < 0.17;
            if (!riverside && !pocket) continue;
            if (riverside ? rndT() > 0.55 : rndT() > 0.24) continue;
            const ci = Math.floor((x + halfX) / cutCell), cj = Math.floor((z + halfY) / cutCell);
            if (ci < 0 || ci >= CUTN || cj < 0 || cj >= CUTN) continue;
            if (nearD[cj * CUTN + ci] < 7.0) continue;
            spots.push([x, gradeAt(x, z, demAt(x, z)), z, 0.85 + rndT() * 0.85]);
          }
        }
      }
      stats.props.trees = spots.length;
      const trunkG = new THREE.CylinderGeometry(0.13, 0.22, 1, 5); trunkG.translate(0, 0.5, 0);
      const crownG = new THREE.IcosahedronGeometry(1, 1);
      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4a3a2b, roughness: 0.95, metalness: 0.0 });
      const crownMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0.0, flatShading: true });
      const trunks = new THREE.InstancedMesh(trunkG, trunkMat, spots.length);
      const crowns = new THREE.InstancedMesh(crownG, crownMat, spots.length);
      trunks.name = 'geo_trees_trunks'; crowns.name = 'geo_trees_crowns';
      const tc = new THREE.Color();
      for (let i = 0; i < spots.length; i++) {
        const sp = spots[i]; const x = sp[0], y = sp[1], z = sp[2], sz = sp[3];
        const trunkH = (2.0 + rndT() * 0.8) * sz;
        dummy.position.set(x, y - 0.05, z); dummy.rotation.set(0, rndT() * 6.283, 0); dummy.scale.set(sz, trunkH, sz); dummy.updateMatrix(); trunks.setMatrixAt(i, dummy.matrix);
        const cr = (1.15 + rndT() * 0.55) * sz;
        dummy.position.set(x, y + trunkH * 0.88 + cr * 0.78, z); dummy.rotation.set(0, rndT() * 6.283, 0); dummy.scale.set(cr * (0.86 + rndT() * 0.28), cr * (1.10 + rndT() * 0.45), cr * (0.86 + rndT() * 0.28)); dummy.updateMatrix(); crowns.setMatrixAt(i, dummy.matrix);
        tc.setHSL(0.215 + rndT() * 0.075, 0.32 + rndT() * 0.16, 0.052 + rndT() * 0.06);
        crowns.setColorAt(i, tc);
      }
      trunks.instanceMatrix.needsUpdate = true; crowns.instanceMatrix.needsUpdate = true; if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
      trunks.frustumCulled = false; crowns.frustumCulled = false;
      group.add(trunks); group.add(crowns);
      stats.drawGroups.trees = 2; stats.tris += spots.length * 100;
    }

    // ---------- 5c) real traffic signals (points.json 실측 9개 교차로)
    {
      const sigPts = (data.points.p || []).filter((p) => p[0] === 0);
      const items = [];
      const ways = data.roads.ways;
      for (const p of sigPts) {
        const x = p[1] / 10, z = p[2] / 10;
        let best = 1e9, bx = 0, bz = 0;
        for (const w of ways) {
          const q = w.pts;
          for (let i = 0; i < q.length - 2; i += 2) {
            const ax = q[i], az = q[i + 1], cx2 = q[i + 2], cz2 = q[i + 3];
            const vx = cx2 - ax, vz = cz2 - az; const l2 = vx * vx + vz * vz || 1e-9;
            let t = ((x - ax) * vx + (z - az) * vz) / l2; t = Math.max(0, Math.min(1, t));
            const px2 = ax + vx * t, pz2 = az + vz * t; const dd = Math.hypot(px2 - x, pz2 - z);
            if (dd < best) { best = dd; bx = px2; bz = pz2; }
          }
        }
        let dx = bx - x, dz = bz - z; const dl = Math.hypot(dx, dz);
        if (dl < 0.8) { dx = 1; dz = 0; } else { dx /= dl; dz /= dl; }
        const y = gradeAt(x, z, demAt(x, z));
        items.push({ x, y, z, yaw: Math.atan2(-dz, dx) });
      }
      stats.props.signals = items.length;
      if (items.length) {
        const poleG = new THREE.CylinderGeometry(0.1, 0.14, 6.4, 6); poleG.translate(0, 3.2, 0);
        const armG = new THREE.BoxGeometry(5.4, 0.12, 0.14); armG.translate(2.7, 6.15, 0);
        const headG = new THREE.BoxGeometry(0.46, 1.34, 0.32); headG.translate(4.9, 5.42, 0);
        const sigGeo = mergeGeoList([poleG, armG, headG]);
        const sigMat = new THREE.MeshStandardMaterial({ color: 0x24272c, roughness: 0.55, metalness: 0.45 });
        const sigs = new THREE.InstancedMesh(sigGeo, sigMat, items.length); sigs.name = 'geo_signals';
        const discR = new THREE.CircleGeometry(0.145, 10);
        const mk = (yy, col) => { const g = discR.clone(); g.translate(4.9, yy, 0.175); const c = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < g.attributes.position.count; i++) { c[i * 3] = col[0]; c[i * 3 + 1] = col[1]; c[i * 3 + 2] = col[2]; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; };
        const faceGeo = mergeGeoList([mk(5.95, [0.32, 0.05, 0.03]), mk(5.42, [0.30, 0.20, 0.04]), mk(4.89, [0.20, 1.0, 0.48])]);
        const faceMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide });
        const faces = new THREE.InstancedMesh(faceGeo, faceMat, items.length); faces.name = 'geo_signal_lamps';
        for (let i = 0; i < items.length; i++) {
          const o = items[i]; dummy.position.set(o.x, o.y, o.z); dummy.rotation.set(0, o.yaw, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
          sigs.setMatrixAt(i, dummy.matrix); faces.setMatrixAt(i, dummy.matrix);
        }
        sigs.instanceMatrix.needsUpdate = true; faces.instanceMatrix.needsUpdate = true; sigs.frustumCulled = false; faces.frustumCulled = false;
        group.add(sigs); group.add(faces);
        stats.drawGroups.signals = 2; stats.tris += items.length * 90;
      }
    }
  }

  // ---- update: time-of-day driven emissive intensity (windows glow at sunset/night) & water handled in shader
  function setTimeMood(timeId) {
    let e = 1.45, lk = 0.55;
    if (timeId === 'day') { e = 0.28; lk = 0.05; }
    else if (timeId === 'night') { e = 1.7; lk = 1.0; }
    else if (timeId === 'sunset') { e = 1.5; lk = 0.32; }
    st.targetEmissive = e; st.targetLamp = lk;
  }
  function update(dt) {
    st.emissive += (st.targetEmissive - st.emissive) * Math.min(1, dt * 3);
    st.lampK += (st.targetLamp - st.lampK) * Math.min(1, dt * 3);
    // wall material lives inside the walls mesh material — find once
    if (!st.wallMat) { const m = group.getObjectByName('geo_buildings_walls'); if (m) st.wallMat = m.material; }
    if (st.wallMat) st.wallMat.emissiveIntensity = st.emissive;
    const lk = st.lampK;
    if (st.towerMat) st.towerMat.emissiveIntensity = st.emissive * 0.62;
    if (st.poolMat) st.poolMat.opacity = 0.008 + 0.26 * Math.pow(lk, 1.4);
    if (st.glowMat) st.glowMat.color.setRGB(0.42 + 0.72 * lk, 0.37 + 0.58 * lk, 0.27 + 0.42 * lk);
    if (st.mastMat) st.mastMat.color.setRGB(0.50 + 0.50 * lk, 0.46 + 0.44 * lk, 0.38 + 0.30 * lk);
    if (st.collarMat) st.collarMat.color.setRGB(0.42 + 0.58 * lk, 0.38 + 0.50 * lk, 0.30 + 0.36 * lk);
    if (st.parapetMat) st.parapetMat.emissiveIntensity = 0.008 + 0.055 * lk;
  }

  // V4.22: geo 월드 메시 전체를 레이어 2 로 — 메인 카메라(camera.layers.enable(2))엔 보이고, 평면 반사 패스
  //        (reflectCam.layers.set(0), far 320 m)에서는 제외해 프레임 드로우콜을 ~22콜 줄인다 (히어로 프롭과 같은 규약).
  group.traverse((o) => { if (o.isMesh) o.layers.set(2); });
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
