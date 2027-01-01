// V4.2.1 configuration: 75 streaming chunks (400 m each, 30,000 m loop), 5 zones, garage tuning tables.
// chunk ranges mirror world30_layout.js ZONES (seed 30075): 6.8 / 4.4 / 4.8 / 7.6 / 6.4 km
export const NCH = 75;

// biome index -> chunk range [start, end)
export const BIOME_CHUNKS = [
  [0, 17],   // 0 ALPINE  — 설산 알파인 패스 (6.8 km)
  [17, 28],  // 1 REST    — 산악 휴게소 · 캠핑 (4.4 km)
  [28, 40],  // 2 TUNNEL  — 터널 · 고속도로 (4.8 km; tunnel bore 12,000–14,400 m = chunks 30–35)
  [40, 59],  // 3 COAST   — 해안선 · 선착장 (7.6 km)
  [59, 75],  // 4 CITY    — 네온 도심 · 상업지구 (6.4 km)
];

export const BIOMES = [
  { id: 'alpine', name: '설산 알파인 패스', short: '알파인', en: 'ALPINE PASS', icon: '' },
  { id: 'rest', name: '산악 휴게소 · 캠핑', short: '휴게소', en: 'REST STOP & CAMPING', icon: '' },
  { id: 'tunnel', name: '터널 · 고속도로', short: '터널', en: 'TUNNEL HIGHWAY', icon: '' },
  { id: 'coast', name: '해안선 · 선착장', short: '해안', en: 'COASTLINE & PIER', icon: '' },
  { id: 'city', name: '네온 도심 · 상업지구', short: '도심', en: 'NEON CITY', icon: '' },
];

export function biomeOfChunk(c) {
  c = ((c % NCH) + NCH) % NCH;
  for (let b = 0; b < BIOME_CHUNKS.length; b++) if (c >= BIOME_CHUNKS[b][0] && c < BIOME_CHUNKS[b][1]) return b;
  return 0;
}

// sky texture key per biome (see main.js: skyTex[alpine|coast|city|dark])
export const BIOME_SKY = ['alpine', 'alpine', 'dark', 'golden', 'city'];   // V4.12: coast sunset = the_sky_is_on_fire HDRI

// lighting / atmosphere per biome — interpolated across biome borders in main.js
export const BIOME_VIS = [
  // V4.0 palette — alpine: cold slate-blue shadow + warm rose-gold rim; deep navy city; amber/teal coast
  { sunColor: 0xffb586, sunInt: 2.95, hemiSky: 0x748ec0, hemiGnd: 0x565a6c, hemiInt: 0.21, fog: 0x7d8da6, fogD: 0.00034, env: 0.42, skyInt: 0.48, skyTint: [0.92, 0.98, 1.10], snow: 1.0, wet: 1.0 },
  { sunColor: 0xffbc8a, sunInt: 3.25, hemiSky: 0x8098c0, hemiGnd: 0x676672, hemiInt: 0.26, fog: 0x9199a8, fogD: 0.00040, env: 0.45, skyInt: 0.52, skyTint: [0.95, 0.99, 1.06], snow: 0.7, wet: 1.0 },
  { sunColor: 0x9fb2d8, sunInt: 0.55, hemiSky: 0x647690, hemiGnd: 0x24272d, hemiInt: 0.50, fog: 0x0a0c11, fogD: 0.0034, env: 0.22, skyInt: 0.05, skyTint: [1.0, 1.0, 1.0], snow: 0.0, wet: 1.0 },
  { sunColor: 0xff8f40, sunInt: 4.35, hemiSky: 0xff9c62, hemiGnd: 0x1f2f40, hemiInt: 0.27, fog: 0xa8653a, fogD: 0.00042, env: 0.60, skyInt: 0.80, skyTint: [1.02, 0.82, 0.76], snow: 0.0, wet: 1.0 },   // V4.18: golden-hour HDRI sky · deeper sunset contrast
  { sunColor: 0xa6b4e2, sunInt: 0.86, hemiSky: 0x2a385c, hemiGnd: 0x0b0d13, hemiInt: 0.48, fog: 0x080c18, fogD: 0.00062, env: 0.68, skyInt: 0.90, skyTint: [1.0, 1.0, 1.03], snow: 0.0, wet: 1.0 },
];

// ---------------------------------------------------------------- garage tuning (all 13 categories)
export const PAINTS = [
  { id: 'factory', name: '공장 기본색', hex: 0xffffff },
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
  { key: 'car', label: '차종 선택', sub: 'VEHICLE — 52 CARS', list: null, get: () => null },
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
  car: '911',
  paint: 'carmine_red', caliper: 'red', wheel: 'silver', wing: 'gt3', tint: 'medium',
  drl: 'white', plate: '12가 3456', suspension: 'stock', camber: 'stock',
  exhaust: 'sport', engine: 'stock', tires: 'snow', ambient: 'red',
};

export function findOpt(list, id) { return list.find((o) => o.id === id) || list[0]; }

// 7-speed PDK — rpm gain per gear: rpmN = speedFraction * GEAR_GAIN[g] (1.0 = redline 8000 rpm)
export const GEAR_GAIN = [6.25, 3.85, 2.70, 2.00, 1.59, 1.25, 1.00];

// destinations = biome start/centre points (fractions of L); auto tour cycles them in order
export const DEST_FRAC = [0.113, 0.300, 0.453, 0.660, 0.893];

// ---------------------------------------------------------------- V3.3 garage — 13 selectable cars
// source: '911' = bespoke player_car.glb rig | 'traffic:<kind>' = the 4 vinish GLBs already bundled for traffic
// (instant, 0 extra bytes) | 'car:<key>' = lazy-loaded from assets/cars/ on first selection (meshopt GLB).
// physics: multipliers on the garage engine/tire setup — top (top speed), accel (acceleration),
// steer (lateral response), grip (max lateral speed), roll (body roll & pitch lean).
// V4.10.1: single version constant (document <title>, credits footer, diagnostics all read this)
export const GAME_VERSION = '4.18.0';
export const GAME_VERSION_LABEL = 'SNOW DRIFT 3D · V' + GAME_VERSION;
export const CAR_CATS = [
  { id: 'all', name: '전체' },
  { id: 'sport', name: '스포츠·슈퍼' },
  { id: 'sedan', name: '세단' },
  { id: 'suv', name: 'SUV·픽업' },
  { id: 'classic', name: '해치·클래식' },
  { id: 'special', name: '특수·트럭' },
];
const CPHYS = {
  sport:     { top: 1.00, accel: 1.08, steer: 1.05, grip: 1.03, roll: 0.95 },
  sedan:     { top: 0.94, accel: 0.90, steer: 0.88, grip: 0.99, roll: 1.10 },
  suv:       { top: 0.90, accel: 0.80, steer: 0.82, grip: 0.97, roll: 1.40 },
  classic:   { top: 0.85, accel: 0.85, steer: 1.00, grip: 1.00, roll: 1.15 },
  bus:       { top: 0.62, accel: 0.55, steer: 0.66, grip: 0.90, roll: 1.55 },
  truck:     { top: 0.82, accel: 0.68, steer: 0.72, grip: 0.93, roll: 1.40 },
  van:       { top: 0.88, accel: 0.82, steer: 0.82, grip: 0.96, roll: 1.35 },
  emergency: { top: 0.86, accel: 0.78, steer: 0.80, grip: 0.96, roll: 1.30 },
  tractor:   { top: 0.55, accel: 0.50, steer: 0.75, grip: 0.90, roll: 1.20 },
};
const P = (k, o = {}) => ({ ...CPHYS[k], ...o });
export const CARS = [
  // ---- realistic tier (high-detail GLBs with full interiors): 911 GTS + 12 vinish.dev CC BY 4.0 cars
  { id: '911',       name: 'KORSEN K-9 Sturm',     sub: 'REAR-ENGINE SPORTS COUPE', cat: 'sport', source: '911',                        len: 4.42, width: 1.85, physics: P('sport', { top: 1.00, accel: 1.00, steer: 1.00, grip: 1.00, roll: 1.00 }) },
  { id: 'sport',     name: '스포츠 세단',           sub: 'SPORT SEDAN',              cat: 'sport', source: 'traffic:sport',              len: 4.81, width: 2.10, physics: P('sport', { top: 0.97, accel: 1.10, steer: 0.96, grip: 1.04, roll: 0.90 }) },
  { id: 'sedan',     name: '이그제큐티브 세단',     sub: 'EXECUTIVE SEDAN',          cat: 'sedan', source: 'traffic:sedan',              len: 5.01, width: 2.17, physics: P('sedan', { top: 0.93, accel: 0.88, steer: 0.84, grip: 0.98, roll: 1.15 }) },
  { id: 'suv',       name: '럭셔리 SUV',            sub: 'LUXURY SUV',               cat: 'suv',   source: 'traffic:suv',                len: 4.96, width: 2.35, physics: P('suv', { top: 0.90, accel: 0.78, steer: 0.80, grip: 0.96, roll: 1.45 }) },
  { id: 'hatch',     name: '핫 해치백',             sub: 'HOT HATCHBACK',            cat: 'classic', source: 'traffic:hatch',            len: 4.22, width: 2.10, physics: P('classic', { top: 0.92, accel: 0.95, steer: 1.22, grip: 1.02, roll: 1.05 }) },
  { id: 'limo',      name: '럭셔리 리무진',         sub: 'LUXURY LIMOUSINE',         cat: 'sedan', source: 'car:luxury_limousine',       len: 5.49, width: 2.30, physics: P('sedan', { top: 0.90, accel: 0.80, steer: 0.75, grip: 0.95, roll: 1.35 }) },
  { id: 'offroader', name: '박시 오프로더',         sub: 'BOXY OFF-ROADER 4x4',      cat: 'suv',   source: 'car:boxy_off_roader',        len: 4.86, width: 2.29, physics: P('suv', { top: 0.80, accel: 0.70, steer: 0.78, grip: 0.92, roll: 1.60 }) },
  { id: 'coupe',     name: '리어엔진 스포츠 쿠페',  sub: 'REAR-ENGINE SPORTS COUPE', cat: 'sport', source: 'car:rear_engine_sports_coupe', len: 4.33, width: 2.00, physics: P('sport', { top: 0.98, accel: 1.06, steer: 1.05, grip: 1.02, roll: 0.95 }) },
  { id: 'gt',        name: '그랜드 투어러',         sub: 'GRAND TOURER',             cat: 'sport', source: 'car:grand_tourer',           len: 4.78, width: 2.08, physics: P('sport', { top: 1.00, accel: 1.04, steer: 0.90, grip: 1.00, roll: 1.05 }) },
  { id: 'muscle',    name: 'V8 머슬 쿠페',          sub: 'MUSCLE COUPE',             cat: 'sport', source: 'car:muscle_coupe',           len: 4.87, width: 2.11, physics: P('sport', { top: 0.99, accel: 1.12, steer: 0.85, grip: 0.96, roll: 1.15 }) },
  { id: 'city',      name: '레트로 시티카',         sub: 'RETRO CITY CAR',           cat: 'classic', source: 'car:retro_city_car',       len: 3.59, width: 1.93, physics: P('classic', { top: 0.72, accel: 0.72, steer: 1.12, grip: 1.00, roll: 1.20 }) },
  { id: 'ev',        name: '일렉트릭 패스트백',     sub: 'ELECTRIC FASTBACK',        cat: 'sedan', source: 'car:electric_fastback',      len: 4.60, width: 2.10, physics: P('sedan', { top: 0.96, accel: 1.25, steer: 0.95, grip: 1.02, roll: 1.00 }) },
  { id: 'supercar',  name: '미드엔진 슈퍼카',       sub: 'MID-ENGINE SUPERCAR',      cat: 'sport', source: 'car:mid_engine_supercar',    len: 4.46, width: 2.15, physics: P('sport', { top: 1.08, accel: 1.30, steer: 1.15, grip: 1.06, roll: 0.90 }) },
  // ---- Kenney Car Kit 3.1 (CC0, kenney.nl) — 18 distinct bodies
  { id: 'k_ambulance',      name: '구급차 밴',        sub: 'TEVY · AMBULANCE',       cat: 'special', source: 'car:k_ambulance',      len: 7.28, width: 2.55, physics: P('emergency') },
  { id: 'k_delivery',       name: '배달 밴',          sub: 'TEVY · HIGH-ROOF DELIVERY VAN',        cat: 'special', source: 'car:k_delivery',       len: 5.95, width: 2.46, physics: P('van') },
  { id: 'k_delivery_flat',  name: 'IRONCREST IC-4 Dustrunner', sub: 'SKETCHFAB · FORD RANGER NEXT-GEN 2023 (CC BY 4.0)', cat: 'special', source: 'car:k_delivery_flat', len: 5.37, width: 2.17, physics: P('suv', { top: 0.90, accel: 0.84 }) },
  { id: 'k_firetruck',      name: '소방차',           sub: 'TEVY · FIRE ENGINE',       cat: 'special', source: 'car:k_firetruck',      len: 10.53, width: 3.21, physics: P('emergency') },
  { id: 'k_garbage_truck',  name: '청소 트럭',        sub: 'TEVY · GARBAGE TRUCK',   cat: 'special', source: 'car:k_garbage_truck',  len: 9.97, width: 3.21, physics: P('truck', { top: 0.75, accel: 0.60, roll: 1.50 }) },
  { id: 'k_hatchback_sports', name: '스포츠 해치백',  sub: 'TEVY · RALLY CAR', cat: 'classic', source: 'car:k_hatchback_sports', len: 4.05, width: 2.08, physics: P('classic', { top: 0.92, accel: 0.95, steer: 1.18 }) },
  { id: 'k_race_future',    name: 'AEROX AX-1 Slipstream', sub: 'SKETCHFAB · McLAREN SENNA CRXW WIDEBODY (CC BY 4.0)', cat: 'sport', source: 'car:k_race_future', len: 4.74, width: 2.34, physics: P('sport', { top: 1.06, accel: 1.24, steer: 1.12, grip: 1.08, roll: 0.85 }) },
  { id: 'k_race',           name: '클래식 F1 레이스카', sub: 'SKETCHFAB · McLAREN MP4/5 FORMULA 1 (CC BY 4.0)', cat: 'sport', source: 'car:k_race', len: 4.42, width: 2.15, physics: P('sport', { top: 1.04, accel: 1.22, steer: 1.12, grip: 1.08, roll: 0.82 }) },
  { id: 'k_sedan_sports',   name: '스포츠 세단 GT',   sub: 'SKETCHFAB · BMW M3 SEDAN (CC BY 4.0)',    cat: 'sport', source: 'car:k_sedan_sports',    len: 4.67, width: 2.03, physics: P('sport') },
  { id: 'k_sedan',          name: '시티 세단',        sub: 'SKETCHFAB · BMW 525i (CC BY 4.0)',           cat: 'sedan', source: 'car:k_sedan',           len: 4.72, width: 1.87, physics: P('sedan') },
  { id: 'k_suv_luxury',     name: '시티 럭셔리 SUV',  sub: 'SKETCHFAB · RANGE ROVER SPORT 2018 (CC BY 4.0)',      cat: 'suv',   source: 'car:k_suv_luxury',      len: 4.88, width: 2.18, physics: P('suv') },
  { id: 'k_suv',            name: '오프로드 SUV',     sub: 'TEVY · MILITARY UTILITY VEHICLE',             cat: 'suv',   source: 'car:k_suv',             len: 5.42, width: 2.68, physics: P('suv') },
  { id: 'k_tractor',        name: '트랙터',           sub: 'TEVY · FARM TRACTOR',         cat: 'special', source: 'car:k_tractor',       len: 4.35, width: 2.43, physics: P('tractor') },
  { id: 'k_truck',          name: '카고 박스 트럭',   sub: 'SKETCHFAB · INTERNATIONAL DURASTAR BOX TRUCK (CC BY 4.0)', cat: 'special', source: 'car:k_truck', len: 8.00, width: 2.27, physics: P('truck') },
  { id: 'k_truck_flat',     name: '빈티지 플랫베드',  sub: 'SKETCHFAB · 1938 VAIROGS V8 FLATBED (CC BY 4.0)', cat: 'special', source: 'car:k_truck_flat', len: 5.50, width: 2.11, physics: P('truck', { top: 0.78, accel: 0.66 }) },
  { id: 'k_van',            name: '시티 밴',          sub: 'TEVY · KEI VAN',             cat: 'special', source: 'car:k_van',             len: 3.39, width: 1.78, physics: P('van') },
  { id: 'k_taxi',           name: '노란 택시',        sub: 'SKETCHFAB · FORD CROWN VICTORIA NY TAXI (CC BY 4.0)',            cat: 'sedan', source: 'car:k_taxi',            len: 5.05, width: 2.03, physics: P('sedan') },
  { id: 'k_police',         name: 'IRONCREST IC-8 Warden', sub: 'SKETCHFAB · 2016 FORD MUSTANG POLICE BARRICADE (CC BY 4.0)', cat: 'sedan', source: 'car:k_police', len: 4.78, width: 1.93, physics: P('sedan', { top: 0.99, accel: 1.02 }) },
  // ---- rgsdev Free Low Poly Vehicles Pack (CC0, Raphael Gonçalves / OGA) — FBX→GLB converted, 13 distinct bodies
  { id: 'rgs_ambulance',    name: '구급차 (GAZelle)', sub: 'SKETCHFAB · 2024 GAZELLE NEXT AMBULANCE (CC BY 4.0)', cat: 'special', source: 'car:rgs_ambulance', len: 5.80, width: 2.31, physics: P('emergency') },
  { id: 'rgs_bus',          name: '시티 버스',        sub: 'SKETCHFAB · CITY BUS FULL INTERIOR (CC BY 4.0)',             cat: 'special', source: 'car:rgs_bus',          len: 12.40, width: 2.06, physics: P('bus') },
  { id: 'rgs_firetruck',    name: '에어리얼 소방차',  sub: 'SKETCHFAB · FIREENGINE AERIAL LADDER (CC BY 4.0)',       cat: 'special', source: 'car:rgs_firetruck',    len: 11.00, width: 2.37, physics: P('emergency', { top: 0.80, accel: 0.70 }) },
  { id: 'rgs_hatchback',    name: '컴팩트 해치백',    sub: 'SKETCHFAB · HONDA CIVIC TYPE-R (CC BY 4.0)',       cat: 'classic', source: 'car:rgs_hatchback',   len: 4.56, width: 2.03, physics: P('classic', { steer: 1.12 }) },
  { id: 'rgs_limousine',    name: '플래그십 세단',  sub: 'SKETCHFAB · ROLLS ROYCE GHOST (CC BY 4.0)',       cat: 'sedan', source: 'car:rgs_limousine',     len: 5.55, width: 2.24, physics: P('sedan', { top: 0.86, accel: 0.76, steer: 0.72, roll: 1.35 }) },
  { id: 'rgs_monster_truck', name: '몬스터 트럭 빅풋', sub: 'SKETCHFAB · BOOTLEG BIGFOOT MONSTER TRUCK (CC BY 4.0)', cat: 'suv', source: 'car:rgs_monster_truck', len: 5.60, width: 3.66, physics: P('suv', { top: 0.82, accel: 0.78, roll: 1.70 }) },
  { id: 'rgs_muscle',       name: '머슬 쿠페',        sub: 'SKETCHFAB · FORD MUSTANG SHELBY GT500 (CC BY 4.0)',          cat: 'sport', source: 'car:rgs_muscle',        len: 4.82, width: 2.08, physics: P('sport', { accel: 1.12, steer: 0.86, roll: 1.10 }) },
  { id: 'rgs_pickup',       name: '픽업트럭',         sub: 'TEVY · CREW-CAB PICKUP',          cat: 'suv',   source: 'car:rgs_pickup',        len: 5.30, width: 2.21, physics: P('suv') },
  { id: 'rgs_sedan',        name: '클래식 세단',      sub: 'SKETCHFAB · VOLKSWAGEN PASSAT B5 (CC BY 4.0)',           cat: 'sedan', source: 'car:rgs_sedan',         len: 4.70, width: 1.95, physics: P('sedan') },
  { id: 'rgs_sports',       name: '스포츠 쿠페 90',   sub: 'SKETCHFAB · MAZDA RX-7 (CC BY 4.0)',          cat: 'sport', source: 'car:rgs_sports',        len: 4.30, width: 2.03, physics: P('sport') },
  { id: 'rgs_suv',          name: '패밀리 SUV',       sub: 'SKETCHFAB · 2022 TOYOTA SIENNA XLE (CC BY 4.0)',             cat: 'suv',   source: 'car:rgs_suv',           len: 5.14, width: 2.29, physics: P('suv') },
  { id: 'rgs_truck',        name: '대형 카고 트럭',   sub: 'TEVY · SEMI TRUCK AND TRAILER',           cat: 'special', source: 'car:rgs_truck',       len: 20.03, width: 3.27, physics: P('truck') },
  { id: 'rgs_van',          name: '카고 밴',          sub: 'SKETCHFAB · 2005 MERCEDES SPRINTER (CC BY 4.0)',             cat: 'special', source: 'car:rgs_van',           len: 5.90, width: 2.06, physics: P('van') },
  // ---- single CC0 models (OpenGameArt)
  { id: 'redcar',           name: '레드 컴팩트',      sub: 'SKETCHFAB · TOYOTA GR COROLLA 2023 (CC BY 4.0)',       cat: 'classic', source: 'car:redcar',          len: 4.38, width: 2.06, physics: P('classic', { top: 0.9, accel: 0.92, steer: 1.06 }) },
  { id: 'lyricsz_jeep',     name: '블루 지프 4x4',    sub: 'SKETCHFAB · LAND ROVER DEFENDER 110 (CC BY 4.0)',      cat: 'suv',   source: 'car:lyricsz_jeep',      len: 4.60, width: 2.29, physics: P('suv') },
  // ---- V4.1.4 Sketchfab CC BY 4.0 extras (clean provenance only — the 8 provenance-warning models are excluded)
  { id: 'ferrari_288_gto',  name: 'MARVELLA M-8 Lampo', sub: 'SKETCHFAB · FERRARI 288 GTO CLASSIC SUPER CAR (CC BY 4.0)', cat: 'sport', source: 'car:ferrari_288_gto', len: 4.29, width: 1.92, physics: P('sport', { top: 1.02, accel: 1.14, steer: 1.05, grip: 1.04, roll: 0.90 }) },
  { id: 'lamborghini_centenario', name: 'VALENTE V-10 Fiamma', sub: 'SKETCHFAB · LAMBORGHINI CENTENARIO LP-770 (CC BY 4.0)', cat: 'sport', source: 'car:lamborghini_centenario', len: 4.92, width: 2.24, physics: P('sport', { top: 1.07, accel: 1.28, steer: 1.12, grip: 1.07, roll: 0.86 }) },
  // ---- V4.15: 4 new CC BY 4.0 full-3D-interior cars (Sketchfab, debranded → virtual brands) — 52 cars total
  { id: 'db11_gt',     name: 'VALKEN DB-V12 GT',    sub: 'SKETCHFAB · 2017 ASTON MARTIN DB11 (CC BY 4.0)',        cat: 'sport',   source: 'car:db11_gt',     len: 4.758, width: 1.94, physics: P('sport', { top: 1.03, accel: 1.10, steer: 1.00, grip: 1.04, roll: 0.98 }) },
  { id: 'sturm_m8',    name: 'STURM S8 Coupé',      sub: 'SKETCHFAB · BMW M8 F92 COUPE COMPETITION (CC BY 4.0)',  cat: 'sport',   source: 'car:sturm_m8',    len: 4.914, width: 1.91, physics: P('sport', { top: 1.04, accel: 1.14, steer: 1.00, grip: 1.05, roll: 0.96 }) },
  { id: 'sturm_m5',    name: 'STURM S5 Sedan',      sub: 'SKETCHFAB · BMW M5 F90 (CC BY 4.0)',                     cat: 'sedan',   source: 'car:sturm_m5',    len: 4.993, width: 1.90, physics: P('sedan', { top: 1.03, accel: 1.10, steer: 0.92, grip: 1.02, roll: 1.05 }) },
  { id: 'kaze_miata',  name: 'KAZE MX-90 Roadster', sub: 'SKETCHFAB · 1990 MAZDA MIATA NA (CC BY 4.0)',           cat: 'classic', source: 'car:kaze_miata',  len: 4.00,  width: 1.68, physics: P('classic', { top: 0.86, accel: 0.88, steer: 1.15, grip: 1.00, roll: 1.08 }) },
];
export function findCar(id) { return CARS.find((c) => c.id === id) || CARS[0]; }

// ---------------------------------------------------------------- V3.3 time of day & weather presets
// 'auto' keeps the per-biome look exactly as V3.2 (regression screens unchanged).
export const TIME_MODES = [
  { id: 'auto', name: '자동', icon: '' },
  { id: 'day', name: '낮', icon: '' },
  { id: 'sunset', name: '노을', icon: '' },
  { id: 'night', name: '밤', icon: '' },
];
export const TIME_VIS = {
  day:    { sunColor: 0xfff0da, sunInt: 3.45, hemiSky: 0x8fb4e8, hemiGnd: 0x8e98a8, hemiInt: 0.28, fog: 0x96b0cc, fogD: 0.00026, env: 0.46, skyInt: 0.62, skyTint: [0.82, 0.90, 1.08], skyKey: 'alpine', envKey: 'alpine', sunDir: [0.34, 0.64, 0.69], lightK: 0.16, lamp: 0.18 },
  sunset: { sunColor: 0xff8c3a, sunInt: 4.35, hemiSky: 0xff9a5e, hemiGnd: 0x1e2e3f, hemiInt: 0.27, fog: 0xa4623a, fogD: 0.00042, env: 0.60, skyInt: 0.80, skyTint: [1.02, 0.82, 0.76], skyKey: 'golden', envKey: 'golden', sunDir: [0.40, 0.13, 0.91], lightK: 0.55, lamp: 0.80 },   // V4.18: CC0 "The Sky Is On Fire" HDRI sky + env · deeper sunset contrast
  night:  { sunColor: 0x9fb0e0, sunInt: 0.64, hemiSky: 0x263252, hemiGnd: 0x090b10, hemiInt: 0.42, fog: 0x070a14, fogD: 0.00082, env: 0.66, skyInt: 0.66, skyTint: [1.0, 1.0, 1.03], skyKey: 'city',  envKey: 'city',   sunDir: [-0.35, 0.55, 0.55], lightK: 0.96, lamp: 1.00 },
};
export const WEATHER_MODES = [
  { id: 'auto', name: '자동', icon: '' },
  { id: 'clear', name: '맑음', icon: '' },
  { id: 'snowstorm', name: '눈보라', icon: '' },
  { id: 'rain', name: '비', icon: '' },
  { id: 'seoul_rain', name: '서울 야간 빗길', icon: '' },   // V4.11: 서울 야간 빗길 고가도로(내부순환로풍) 프리셋 — 밤+폭우+젖은 노면 반사+방음벽·나트륨등+암행순찰차
];
// snow / rain = particle amount 0..1 (snowstorm 1.15 = denser+windier), wet = road uWet override, fogMul, wind (flake speed)
export const WEATHER_VIS = {
  clear:    { snow: 0.0,  rain: 0.0, wet: 0.30, fogMul: 0.85, wind: 1.0,  lamp: 0.05 },
  snowstorm: { snow: 1.25, rain: 0.0, wet: 0.65, fogMul: 2.10, wind: 2.4,  lamp: 0.35 },
  rain:     { snow: 0.0,  rain: 1.0, wet: 1.00, fogMul: 1.45, wind: 1.5,  lamp: 0.35 },
  // V4.11: Seoul night rainy expressway — forces the cold night palette + Seoul roadside overlay (seoul: true)
  seoul_rain: { snow: 0.0, rain: 1.28, wet: 1.34, fogMul: 1.32, wind: 1.45, lamp: 1.0, seoul: true },
};
export const RADIO_CHANNELS = [
  { id: 'off', name: 'OFF' },
  { id: 'lofi', name: 'Lo-Fi' },
  { id: 'citypop', name: '시티팝' },
  { id: 'synthwave', name: '신스웨이브' },
];
