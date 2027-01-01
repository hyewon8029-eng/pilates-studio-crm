// SNOW DRIFT 3D — V4.21 · geo coordinate module (WGS84 ⇄ EPSG:5179 KGD2002 / Unified CS)
//
// Promoted from tmp/v421_seoul_1to1/geo_coords_proto.js (verified against pyproj 3.8: 서울 0.01/0.02 mm,
// 부산 0.04 mm, 울릉 0.11/0.70 mm, 독도 0.64/4.00 mm — see tmp/v421_seoul_1to1/geo_coords_test_vectors.json).
//
// EPSG:5179 parameters (epsg.io/5179.json): Transverse Mercator (EPSG method 9807), GRS80 ellipsoid
// (a = 6,378,137 · 1/f = 298.257222101), lat0 = 38°N, lon0 = 127.5°E, k0 = 0.9996, FE = 1,000,000, FN = 2,000,000.
// Series: Snyder USGS PP1395 eq. 8-9..8-25.
//
// Layers (PLAN_1TO1_KOREA.md §4.1):
//   · master / storage  : EPSG:5179 x,y metres (float64 JS numbers)
//   · GPU / physics     : local metres = (x − OX, −(y − OY)) — origin subtracted so float32 ULP ≤ 0.24 mm
//   · display / search  : WGS84 lon/lat (double)
//   · grid north ≠ true north: meridian convergence γ ≈ (λ − λ0)·sinφ (−0.25° in Seoul) → compass correction.

const GEO_DEG = Math.PI / 180.0;

export const EPSG5179 = Object.freeze({
  a: 6378137.0, invF: 298.257222101,           // GRS80
  lat0: 38.0 * GEO_DEG, lon0: 127.5 * GEO_DEG,
  k0: 0.9996, fe: 1000000.0, fn: 2000000.0,
});

const E2 = (function () { const f = 1.0 / EPSG5179.invF; return f * (2 - f); })();
const EP2 = E2 / (1 - E2);

function _M(phi) {
  const e2 = E2, e4 = e2 * e2, e6 = e4 * e2;
  return EPSG5179.a * (
    (1 - e2 / 4 - 3 * e4 / 64 - 5 * e6 / 256) * phi
    - (3 * e2 / 8 + 3 * e4 / 32 + 45 * e6 / 1024) * Math.sin(2 * phi)
    + (15 * e4 / 256 + 45 * e6 / 1024) * Math.sin(4 * phi)
    - (35 * e6 / 3072) * Math.sin(6 * phi));
}
const M0 = _M(EPSG5179.lat0);

// WGS84 lon/lat (degrees) -> EPSG:5179 x/y (metres). KGD2002 ≈ WGS84 in Korea (sub-metre datum offset ignored, OSM/VWorld practice).
export function wgs84To5179(lonDeg, latDeg) {
  const P = EPSG5179;
  const phi = latDeg * GEO_DEG, lam = lonDeg * GEO_DEG;
  const sinP = Math.sin(phi), cosP = Math.cos(phi), tanP = Math.tan(phi);
  const N = P.a / Math.sqrt(1 - E2 * sinP * sinP);
  const T = tanP * tanP, C = EP2 * cosP * cosP, A = (lam - P.lon0) * cosP;
  const M = _M(phi), M0v = M0;
  const A2 = A * A, A3 = A2 * A, A4 = A2 * A2, A5 = A4 * A, A6 = A4 * A2;
  const x = P.fe + P.k0 * N * (A + (1 - T + C) * A3 / 6 + (5 - 18 * T + T * T + 72 * C - 58 * EP2) * A5 / 120);
  const y = P.fn + P.k0 * (M - M0v + N * tanP * (A2 / 2 + (5 - T + 9 * C + 4 * C * C) * A4 / 24 + (61 - 58 * T + T * T + 600 * C - 330 * EP2) * A6 / 720));
  return { x, y };
}

// EPSG:5179 x/y (metres) -> WGS84 lon/lat (degrees)
export function epsg5179ToWgs84(x, y) {
  const P = EPSG5179;
  const M = M0 + (y - P.fn) / P.k0;
  const e4 = E2 * E2, e6 = e4 * E2;
  const mu = M / (P.a * (1 - E2 / 4 - 3 * e4 / 64 - 5 * e6 / 256));
  const e1 = (1 - Math.sqrt(1 - E2)) / (1 + Math.sqrt(1 - E2));
  const e1_2 = e1 * e1, e1_3 = e1_2 * e1, e1_4 = e1_2 * e1_2;
  const phi1 = mu + (3 * e1 / 2 - 27 * e1_3 / 32) * Math.sin(2 * mu) + (21 * e1_2 / 16 - 55 * e1_4 / 32) * Math.sin(4 * mu)
    + (151 * e1_3 / 96) * Math.sin(6 * mu) + (1097 * e1_4 / 512) * Math.sin(8 * mu);
  const sin1 = Math.sin(phi1), cos1 = Math.cos(phi1), tan1 = Math.tan(phi1);
  const C1 = EP2 * cos1 * cos1, T1 = tan1 * tan1;
  const N1 = P.a / Math.sqrt(1 - E2 * sin1 * sin1);
  const R1 = P.a * (1 - E2) / Math.pow(1 - E2 * sin1 * sin1, 1.5);
  const D = (x - P.fe) / (N1 * P.k0);
  const D2 = D * D, D3 = D2 * D, D4 = D2 * D2, D5 = D4 * D, D6 = D4 * D2;
  const phi = phi1 - (N1 * tan1 / R1) * (D2 / 2 - (5 + 3 * T1 + 10 * C1 - 4 * C1 * C1 - 9 * EP2) * D4 / 24
    + (61 + 90 * T1 + 298 * C1 + 45 * T1 * T1 - 252 * EP2 - 3 * C1 * C1) * D6 / 720);
  const lam = P.lon0 + (D - (1 + 2 * T1 + C1) * D3 / 6 + (5 - 2 * C1 + 28 * T1 - 3 * C1 * C1 + 8 * EP2 + 24 * T1 * T1) * D5 / 120) / cos1;
  return { lon: lam / GEO_DEG, lat: phi / GEO_DEG };
}

// ---- tile grid: axis-aligned in EPSG:5179 metres, tileSize 1000 m (L1) or 500 m (L2)
export function tileIndex(x, y, size) { return { ix: Math.floor(x / size), iy: Math.floor(y / size) }; }
export function tileOrigin(ix, iy, size) { return { x: ix * size, y: iy * size }; }
// float64 tile-local metres (safe to downcast to Float32: |v| < 4,000 → ULP ≤ 0.00025 m)
export function toTileLocal(x, y, size) {
  const ix = Math.floor(x / size), iy = Math.floor(y / size);
  return { ix, iy, lx: x - ix * size, ly: y - iy * size };
}
// true-north local ENU metres (equirectangular around an anchor) — used only for map preview / cross-checks, not for storage
export function localEquirect(lonDeg, latDeg, lon0Deg, lat0Deg) {
  const mLat = 111132.92 - 559.82 * Math.cos(2 * lat0Deg * GEO_DEG) + 1.175 * Math.cos(4 * lat0Deg * GEO_DEG);
  const mLon = 111412.84 * Math.cos(lat0Deg * GEO_DEG) - 93.5 * Math.cos(3 * lat0Deg * GEO_DEG);
  return { x: (lonDeg - lon0Deg) * mLon, y: (latDeg - lat0Deg) * mLat };
}

// meridian convergence γ = (λ − λ0)·sinφ (radians): 5179 grid north is rotated by γ from true north (Seoul ≈ −0.25°).
// A compass bearing = grid bearing − γ.
export function meridianConvergence(lonDeg, latDeg) {
  return (lonDeg - 127.5) * GEO_DEG * Math.sin(latDeg * GEO_DEG);
}

// smallest float32 spacing at |v| (metres) — GPU jitter floor diagnostic (mirrors floating_origin.float32Ulp)
export function float32Ulp(v) {
  const f = Math.fround(v);
  if (f === 0) return Math.pow(2, -149);
  const e = Math.floor(Math.log2(Math.abs(f)));
  return Math.pow(2, e - 23);
}

// Numeric self-test against the pyproj 3.8 reference vectors (geo_coords_test_vectors.json shape:
// { vectors: [{ name, lon, lat, x, y, ... }] }) → worst |Δ| in millimetres for forward & inverse.
export function geoCoordSelfTest(vectors) {
  let worstF = 0, worstI = 0, worstNameF = '', worstNameI = '';
  for (const v of (vectors || [])) {
    const f = wgs84To5179(v.lon, v.lat);
    const ef = Math.hypot(f.x - v.x, f.y - v.y) * 1000;
    if (ef > worstF) { worstF = ef; worstNameF = v.name || ''; }
    const b = epsg5179ToWgs84(v.x, v.y);
    const latM = 111132.92, lonM = 111412.84 * Math.cos(v.lat * GEO_DEG);
    const ei = Math.hypot((b.lon - v.lon) * lonM, (b.lat - v.lat) * latM) * 1000;
    if (ei > worstI) { worstI = ei; worstNameI = v.name || ''; }
  }
  return { worstForwardMm: +worstF.toFixed(4), worstForwardAt: worstNameF, worstInverseMm: +worstI.toFixed(4), worstInverseAt: worstNameI, count: (vectors || []).length };
}

export default { EPSG5179, wgs84To5179, epsg5179ToWgs84, tileIndex, tileOrigin, toTileLocal, localEquirect, meridianConvergence, float32Ulp, geoCoordSelfTest };
