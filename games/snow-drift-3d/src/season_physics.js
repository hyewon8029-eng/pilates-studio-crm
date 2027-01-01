// SNOW DRIFT 3D — V4.5 season & road physics (4 seasons × 4 road states · hydroplaning · snow chains).
//
//  · SEASONS (봄 / 여름 / 가을 / 겨울): real environment overlay — sun/hemisphere tone, fog density & colour,
//    sky tint. main.js applies the overlay inside updateBiome() every frame.
//  · ROAD_STATES (건조 / 빗길 / 폭설 / 결빙): real friction multiplier, wetness (road gloss shader uWet), rain/snow
//    particle amounts and the surface the tyre wear/compound model reads.
//  · HYDROPLANING: on a wet road above 85 km/h the front tyre loses grip progressively (grip ×1.00 at 85 km/h →
//    ×0.42 at 132 km/h+). It multiplies the live lateral grip used by the 2D bicycle model / arcade rail, so the
//    car really understeers, and raises the HUD warning.
//  · SNOW CHAINS: one-time purchase (4,800,000 원), fitted per save. On snow ×1.55 and on ice ×1.78 grip recovery; on
//    dry asphalt the top speed drops ×0.96 and road noise rises (noiseMul 1.6). Saved in save.v45.

export const SEASONS = [
  // 'auto' — no season overlay: the original V4.4 time-of-day / biome environment stays in charge (default)
  { id: 'auto', name: '자동', en: 'AUTO · BASE', auto: true, sun: 0xffffff, sunMul: 1.00, hemiSky: 0xffffff, hemiGnd: 0x444444, hemiMul: 1.00, fog: 0xbfd0e3, fogMul: 1.00, skyTint: [1, 1, 1], leaf: 0x7fbf6a, rainBias: 0.30 },
  { id: 'spring', name: '봄', en: 'SPRING', sun: 0xfff1de, sunMul: 1.04, hemiSky: 0xd8e6ff, hemiGnd: 0x51624a, hemiMul: 1.00, fog: 0xc9d7cf, fogMul: 0.94, skyTint: [0.97, 1.02, 0.97], leaf: 0x7fbf6a, rainBias: 0.35 },
  { id: 'summer', name: '여름', en: 'SUMMER', sun: 0xfff6e6, sunMul: 1.12, hemiSky: 0xcfe4ff, hemiGnd: 0x50633f, hemiMul: 1.06, fog: 0xc7dcec, fogMul: 0.88, skyTint: [0.96, 1.02, 1.05], leaf: 0x3f9a4c, rainBias: 0.45 },
  { id: 'autumn', name: '가을', en: 'AUTUMN', sun: 0xffe2c2, sunMul: 1.00, hemiSky: 0xffe0c4, hemiGnd: 0x5d4632, hemiMul: 0.96, fog: 0xd9c6ad, fogMul: 1.02, skyTint: [1.04, 0.98, 0.90], leaf: 0xd98a3a, rainBias: 0.30 },
  { id: 'winter', name: '겨울', en: 'WINTER', sun: 0xeaf1ff, sunMul: 0.92, hemiSky: 0xd5e3ff, hemiGnd: 0x515a68, hemiMul: 0.94, fog: 0xc6d2e2, fogMul: 1.12, skyTint: [0.95, 0.98, 1.06], leaf: 0xdfe8f2, rainBias: 0.15 },
];
export const SEASON_IDS = SEASONS.map((s) => s.id);
export const seasonById = (id) => SEASONS.find((s) => s.id === id) || SEASONS[3];

export const ROAD_STATES = [
  // 'auto' — no road override: the existing weather / biome physics & visuals stay untouched (default)
  { id: 'auto', name: '표준 노면', en: 'AUTO · WEATHER', auto: true, mu: 1.00, wet: 0.08, snow: 0.00, rain: 0.00, gloss: 0.32, fogMul: 1.00, tireSurface: 'asphalt' },
  { id: 'dry', name: '건조', en: 'DRY ASPHALT', mu: 1.00, wet: 0.08, snow: 0.00, rain: 0.00, gloss: 0.32, fogMul: 1.00, tireSurface: 'asphalt' },
  { id: 'wet', name: '빗길', en: 'WET ROAD', mu: 0.80, wet: 0.95, snow: 0.00, rain: 0.85, gloss: 1.00, fogMul: 1.08, tireSurface: 'wet' },
  { id: 'snow', name: '폭설', en: 'HEAVY SNOW', mu: 0.58, wet: 0.35, snow: 1.60, rain: 0.00, gloss: 0.60, fogMul: 1.32, tireSurface: 'snow' },
  { id: 'ice', name: '결빙', en: 'BLACK ICE', mu: 0.36, wet: 0.78, snow: 0.22, rain: 0.00, gloss: 1.00, fogMul: 1.12, tireSurface: 'snow' },
];
export const ROAD_IDS = ROAD_STATES.map((r) => r.id);
export const roadById = (id) => ROAD_STATES.find((r) => r.id === id) || ROAD_STATES[0];

export const CHAINS = {
  price: 4800000, label: '스노우체인', en: 'SNOW CHAINS',
  grip: { dry: 0.96, wet: 1.02, snow: 1.55, ice: 1.78 },   // grip multiplier by road state while fitted
  topSpeedDryMul: 0.96, noiseMul: 1.6,
};
export const HYDRO = { speedKmh: 85, fullKmh: 132, minGrip: 0.42 };

export const SEASON_DEFAULTS = { season: 'auto', road: 'auto' };

// Hydropaning front-grip factor: 1.00 at or below 85 km/h → HYDRO.minGrip at 132 km/h and above. Wet road only.
export function hydroFactor(roadId, kmh) {
  if (roadId !== 'wet') return 1;
  const v = Math.abs(Number(kmh) || 0);
  if (v <= HYDRO.speedKmh) return 1;
  const t = Math.min(1, (v - HYDRO.speedKmh) / (HYDRO.fullKmh - HYDRO.speedKmh));
  return Math.round((1 - (1 - HYDRO.minGrip) * t) * 10000) / 10000;
}

// Full road physics for one frame: friction, chains, hydroplaning, top-speed and noise penalties.
export function roadPhysics(roadId, { chains = false, kmh = 0, tireId = 'snow' } = {}) {
  const road = roadById(roadId);
  if (road.auto) {
    // auto: no V4.5 override at all — the original weather / biome handling decides everything
    return { road: 'auto', roadName: road.name, roadEn: road.en, mu: 1, tireId, hydroF: 1, hydroplaning: false, chainMul: 1, chains: false, topMul: 1, noiseMul: 1, gripMul: 1, gloss: road.gloss, tireSurface: 'asphalt', wet: null, rain: null, snow: null, auto: true };
  }
  const hydroF = hydroFactor(road.id, kmh);
  const chainMul = chains ? (CHAINS.grip[road.id] != null ? CHAINS.grip[road.id] : 1) : 1;
  const topMul = chains && road.id === 'dry' ? CHAINS.topSpeedDryMul : 1;
  const noiseMul = chains ? (road.id === 'dry' ? CHAINS.noiseMul : 1.12) : 1;
  const gripMul = Math.round(road.mu * chainMul * hydroF * 10000) / 10000;
  return {
    road: road.id, roadName: road.name, roadEn: road.en, mu: road.mu, tireId,
    hydroF, hydroplaning: hydroF < 0.98, chainMul, chains: !!chains,
    topMul, noiseMul, gripMul, gloss: road.gloss, tireSurface: road.tireSurface,
    wet: road.wet, rain: road.rain, snow: road.snow,
  };
}

// Neutral physics record for the 'auto' road (also used by the HUD before the first physics frame).
export function autoPhysics(tireId = 'snow') {
  const r = roadById('auto');
  return { road: 'auto', roadName: r.name, roadEn: r.en, mu: 1, tireId, hydroF: 1, hydroplaning: false, chainMul: 1, chains: false, topMul: 1, noiseMul: 1, gripMul: 1, gloss: r.gloss, tireSurface: 'asphalt', wet: null, rain: null, snow: null, auto: true };
}

// Composite overlay that respects 'auto' on either axis: returns null when both are auto (exact V4.4 baseline),
// otherwise only the explicitly chosen axis contributes (season → sun/hemi/fog colour/fogMul/sky tint,
// road → snow/rain particles · wetness · fogMul).
export function composeEnvOverlay(seasonId, roadId) {
  const sAuto = seasonId === 'auto' || !seasonId, rAuto = roadId === 'auto' || !roadId;
  if (sAuto && rAuto) return null;
  const s = seasonById(seasonId), r = roadById(roadId);
  const out = { season: s.id, road: r.id, sunMul: 1, hemiMul: 1, fog: null, fogMul: 1, skyTint: null, snow: null, rain: null, wet: null };
  if (!sAuto) { out.sunMul = s.sunMul; out.hemiMul = s.hemiMul; out.fog = s.fog; out.fogMul *= s.fogMul; out.skyTint = s.skyTint.slice(); }
  if (!rAuto) { out.snow = r.snow; out.rain = r.rain; out.wet = r.wet; out.fogMul *= r.fogMul; }
  return out;
}

// Environment overlay applied on top of the biome / time-of-day weather in updateBiome().
export function envOverlay(seasonId, roadId) {
  const s = seasonById(seasonId), r = roadById(roadId);
  return {
    season: s.id, road: r.id, sun: s.sun, sunMul: s.sunMul, hemiSky: s.hemiSky, hemiGnd: s.hemiGnd, hemiMul: s.hemiMul,
    fog: s.fog, fogMul: s.fogMul * r.fogMul, skyTint: s.skyTint.slice(),
    snow: r.snow, rain: r.rain, wet: r.wet, gloss: r.gloss, leaf: s.leaf,
  };
}

// "자동" road option: derive the road state from the live weather selector + season.
export function deriveRoad(weather, seasonId) {
  const s = seasonById(seasonId);
  if (weather === 'rain') return 'wet';
  if (weather === 'snowstorm' || weather === 'snow') return 'snow';
  if (weather === 'fog') return seasonId === 'winter' ? 'ice' : 'wet';
  if (weather === 'clear') return seasonId === 'winter' ? 'snow' : 'dry';
  return seasonId === 'winter' ? 'snow' : 'dry';   // auto weather → season default
}

// Default save block for V4.5 (merged by billing.js migrateSave).
export function defaultV45Save() {
  return {
    season: SEASON_DEFAULTS.season, road: SEASON_DEFAULTS.road,
    chainsOwned: false, chainsOn: false,
    showroom: { light: 'neutral', floor: 'obsidian', camera: 'wide', lift: false, slots: [] },
    interior: { owned: [], equipped: { pendant: null, figure: null, woofer: null } },
    camping: { times: 0, lastAt: 0, lastZone: null },
    bestGhostTime: null,
  };
}
