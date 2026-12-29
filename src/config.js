// V3 configuration: 27 streaming chunks (≈400 m each, ~10.9 km loop), 5 biomes, garage tuning tables.

export const NCH = 27;

// biome index -> chunk range [start, end)
export const BIOME_CHUNKS = [
  [0, 6],    // 0 ALPINE  — 설산 알파인 패스
  [6, 10],   // 1 REST    — 숲속 휴게소 / 전망대
  [10, 14],  // 2 TUNNEL  — 장대 산악 터널
  [14, 21],  // 3 COAST   — 노을 해안도로
  [21, 27],  // 4 CITY    — 네온 도심 외곽
];

export const BIOMES = [
  { id: 'alpine', name: '설산 알파인 패스', short: '알파인', en: 'ALPINE PASS', icon: '❄' },
  { id: 'rest', name: '숲속 휴게소 · 전망대', short: '휴게소', en: 'FOREST REST STOP', icon: '🏕' },
  { id: 'tunnel', name: '장대 산악 터널', short: '터널', en: 'MOUNTAIN TUNNEL', icon: '⛰' },
  { id: 'coast', name: '노을 해안도로', short: '해안도로', en: 'SUNSET COAST ROAD', icon: '🌅' },
  { id: 'city', name: '네온 도심 외곽', short: '네온도심', en: 'NEON CITY OUTSKIRTS', icon: '🌃' },
];

export function biomeOfChunk(c) {
  c = ((c % NCH) + NCH) % NCH;
  for (let b = 0; b < BIOME_CHUNKS.length; b++) if (c >= BIOME_CHUNKS[b][0] && c < BIOME_CHUNKS[b][1]) return b;
  return 0;
}

// sky texture key per biome (see main.js: skyTex[alpine|coast|city|dark])
export const BIOME_SKY = ['alpine', 'alpine', 'dark', 'coast', 'city'];

// lighting / atmosphere per biome — interpolated across biome borders in main.js
export const BIOME_VIS = [
  { sunColor: 0xffa25e, sunInt: 4.2, hemiSky: 0x8aa2dc, hemiGnd: 0x94809a, hemiInt: 0.30, fog: 0xab818a, fogD: 0.00055, env: 0.52, skyInt: 0.74, skyTint: [1.0, 0.96, 1.0], snow: 1.0, wet: 1.0 },
  { sunColor: 0xffb468, sunInt: 4.4, hemiSky: 0x9cb2e6, hemiGnd: 0x9a8490, hemiInt: 0.34, fog: 0xb48e86, fogD: 0.00055, env: 0.58, skyInt: 0.78, skyTint: [1.05, 0.97, 0.95], snow: 0.7, wet: 1.0 },
  { sunColor: 0x9fb2d8, sunInt: 0.55, hemiSky: 0x6b7c92, hemiGnd: 0x2a2d33, hemiInt: 0.55, fog: 0x0b0e14, fogD: 0.0034, env: 0.22, skyInt: 0.05, skyTint: [1.0, 1.0, 1.0], snow: 0.0, wet: 1.0 },
  { sunColor: 0xff8438, sunInt: 4.8, hemiSky: 0xffb27a, hemiGnd: 0x4a3d5f, hemiInt: 0.42, fog: 0xdd8a54, fogD: 0.00048, env: 0.72, skyInt: 0.98, skyTint: [1.22, 0.93, 0.78], snow: 0.0, wet: 1.0 },
  { sunColor: 0x9fb0ff, sunInt: 0.85, hemiSky: 0x3a4570, hemiGnd: 0x101018, hemiInt: 0.55, fog: 0x17142c, fogD: 0.00068, env: 0.85, skyInt: 0.92, skyTint: [1.0, 0.94, 1.10], snow: 0.0, wet: 1.0 },
];

// ---------------------------------------------------------------- garage tuning (all 13 categories)
export const PAINTS = [
  { id: 'carmine_red', name: '카민 레드', hex: 0xb00d14 },
  { id: 'chalk_grey', name: '초크 그레이', hex: 0xc6c7c2 },
  { id: 'miami_blue', name: '마이애미 블루', hex: 0x2a8fdd },
  { id: 'python_green', name: '파이썬 그린', hex: 0x4f9e2e },
  { id: 'gt_silver', name: 'GT 실버', hex: 0xc2c7cd },
  { id: 'jet_black', name: '제트 블랙', hex: 0x0d0e11 },
  { id: 'racing_yellow', name: '레이싱 옐로우', hex: 0xf2c216 },
  { id: 'forest_green', name: '다크 포레스트 그린', hex: 0x1c3a2c },
];
export const CALIPERS = [
  { id: 'red', name: '레드', hex: 0xc41a1a },
  { id: 'yellow', name: '옐로우', hex: 0xf0c419 },
  { id: 'black', name: '블랙', hex: 0x141518 },
  { id: 'silver', name: '실버', hex: 0xb9bcc2 },
];
export const WHEELS = [
  { id: 'silver', name: '실버', hex: 0xc8ccd2, rough: 0.24, metal: 0.92 },
  { id: 'satin_black', name: '사틴 블랙', hex: 0x1a1b1f, rough: 0.42, metal: 0.72 },
  { id: 'gold_bronze', name: '골드 브론즈', hex: 0xb58a3e, rough: 0.22, metal: 0.95 },
];
export const WINGS = [
  { id: 'gt3', name: 'GT3 카본 윙' },
  { id: 'ducktail', name: '순정 덕테일' },
  { id: 'none', name: '윙리스 (클린)' },
];
export const TINTS = [
  { id: 'clear', name: '투명', opacity: 0.10 },
  { id: 'medium', name: '미디엄', opacity: 0.34 },
  { id: 'dark', name: '다크', opacity: 0.64 },
];
export const DRLS = [
  { id: 'white', name: '퓨어 화이트', hex: 0xfff2dc, glow: 0xfff0d8 },
  { id: 'yellow', name: 'GT 옐로우', hex: 0xffd21a, glow: 0xffd86a },
];
export const SUSPENSIONS = [
  { id: 'stock', name: '순정', y: 0 },
  { id: 'low', name: '로워링', y: -0.040 },
  { id: 'lift', name: '스노우 리프트', y: 0.058 },
];
export const CAMBERS = [
  { id: 'stock', name: '순정', angle: 0 },
  { id: 'drift', name: '드리프트 스탠스', angle: 0.14 },
];
export const EXHAUSTS = [
  { id: 'stock', name: '순정 (조용)' },
  { id: 'sport', name: '스포츠 (팝콘)' },
  { id: 'track', name: '트랙 (고음 + 백파이어)' },
];
export const ENGINES = [
  { id: 'stock', name: '순정', top: 72, accel: 1.00, cut: 0.085 },
  { id: 'stage1', name: 'Stage 1', top: 79, accel: 1.12, cut: 0.105 },
  { id: 'stage2', name: 'Stage 2', top: 86, accel: 1.26, cut: 0.130 },
];
export const TIRES = [
  { id: 'snow', name: '스노우 그립', grip: 1.0, latMax: 11.0, drift: 0.55, slide: 1.0 },
  { id: 'drift', name: '드리프트 슬립', grip: 0.80, latMax: 14.5, drift: 1.55, slide: 1.7 },
];
export const AMBIENTS = [
  { id: 'red', name: '레드', hex: 0xff2438 },
  { id: 'ice', name: '아이스 블루', hex: 0x3aa8ff },
  { id: 'gold', name: '골드', hex: 0xffc24a },
  { id: 'white', name: '화이트', hex: 0xf2f6ff },
];

export const GARAGE_SPEC = [
  { key: 'paint', label: '차체 도색', sub: 'BODY PAINT', list: PAINTS, get: (v) => v.hex },
  { key: 'caliper', label: '브레이크 캘리퍼', sub: 'CALIPER', list: CALIPERS, get: (v) => v.hex },
  { key: 'wheel', label: '휠 컬러', sub: 'WHEEL', list: WHEELS, get: (v) => v.hex },
  { key: 'wing', label: '리어 윙', sub: 'REAR WING', list: WINGS, get: () => null },
  { key: 'tint', label: '유리 틴팅', sub: 'WINDOW TINT', list: TINTS, get: (v) => v.opacity },
  { key: 'drl', label: '전조등 DRL', sub: 'HEADLIGHT', list: DRLS, get: (v) => v.hex },
  { key: 'plate', label: '커스텀 번호판', sub: 'LICENSE PLATE', list: null, get: () => null },
  { key: 'suspension', label: '차고 (서스펜션)', sub: 'SUSPENSION', list: SUSPENSIONS, get: (v) => v.y },
  { key: 'camber', label: '캠버', sub: 'CAMBER', list: CAMBERS, get: (v) => v.angle },
  { key: 'exhaust', label: '배기 모드', sub: 'EXHAUST', list: EXHAUSTS, get: () => null },
  { key: 'engine', label: '엔진 맵핑', sub: 'ENGINE MAP', list: ENGINES, get: (v) => v.accel },
  { key: 'tires', label: '타이어', sub: 'TIRE', list: TIRES, get: (v) => v.grip },
  { key: 'ambient', label: '실내 앰비언트', sub: 'CABIN AMBIENT', list: AMBIENTS, get: (v) => v.hex },
];

export const GARAGE_DEFAULT = {
  paint: 'carmine_red', caliper: 'red', wheel: 'silver', wing: 'gt3', tint: 'medium',
  drl: 'white', plate: '12가 3456', suspension: 'stock', camber: 'stock',
  exhaust: 'sport', engine: 'stock', tires: 'snow', ambient: 'red',
};

export function findOpt(list, id) { return list.find((o) => o.id === id) || list[0]; }

// 7-speed PDK — rpm gain per gear: rpmN = speedFraction * GEAR_GAIN[g] (1.0 = redline 8000 rpm)
export const GEAR_GAIN = [6.25, 3.85, 2.70, 2.00, 1.59, 1.25, 1.00];

// destinations = biome start/centre points (fractions of L); auto tour cycles them in order
export const DEST_FRAC = [0.075, 0.295, 0.435, 0.635, 0.870];
