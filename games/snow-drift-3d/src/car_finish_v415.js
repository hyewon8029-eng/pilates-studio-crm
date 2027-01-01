// SNOW DRIFT 3D — V4.15 차종별 외관 피니시 · 실내 테마 · 엔진 계열 데이터 (다른 모듈 의존 없음, THREE는 인자로 받음)
//  · 48종 전 차종: 엔진 계열(12 실녹음 계열 + EV 합성) · 도장 피니시(클리어코트/메탈릭/펄/매트) · 실내 테마
//  · V4.15 적용 게이트: V415_APPLIED_IDS (샘플 검수 차량만 먼저) — 사용자 OK 후 전 48종으로 확장한다.
//  · 외관 대수술: 클리어코트 플레이크 노멀 · 유리 반사 · 타이어 매트 · 휠 립/센터캡 · 캘리퍼 · 램프 발광 · 실브랜드 데브랜드 배지 · 접지(0 mm)

export const V415_VERSION = '4.15.0';

// ── V4.15 적용 차량 게이트 (샘플 1대 먼저 → 검수 OK 후 48종 전체로 확장)
export const V415_APPLIED_IDS = ['k_suv_luxury', 'db11_gt', 'sturm_m8', 'sturm_m5', 'kaze_miata'];
export function isV415Applied(id) {
  if (typeof window !== 'undefined' && window.__v415Off) return false;   // QA: before/after comparison switch
  return V415_APPLIED_IDS.indexOf(id) !== -1;
}

// ──────────────────────────────────────────────────────────────────────────── 12 recorded engine families + EV
// muted.io "Free Sample Pack: Performance Cars" (CC0) 공개 프리뷰 실녹음 53.18 s (48 kHz stereo, 111 kbps mp3)에서
// 5개 구간을 잘라 계열별 피치/필터로 가공한 루프 = assets/audio/exhaust/*.ogg (원본 96 kHz/24-bit WAV 68개 팩의
// Ko-fi 배포본은 로그인/이메일이 필요해 쓰지 않았다 — ASSETS_LICENSE.md §32 에 정직하게 기록).
export const ENGINE_FAMILIES = {
  f1_v10:   { name: 'F1 V10 고회전', nameEn: 'F1 V10 SCREAM', file: 'assets/audio/exhaust/f1_v10.ogg',   redline: 13500, idleRpm: 3200, baseRpm: 6200, rateIdle: 0.72, rateRedline: 1.72, cylinders: 10, layout: 'V10 NA', gain: 0.86, synth: 'v10_v12' },
  v12:      { name: 'V12 트윈터보',  nameEn: 'V12 TWIN-TURBO', file: 'assets/audio/exhaust/v12.ogg',      redline: 6800,  idleRpm: 700,  baseRpm: 2600, rateIdle: 0.56, rateRedline: 1.62, cylinders: 12, layout: 'V12', gain: 0.92, synth: 'v10_v12' },
  v10:      { name: 'V10 자연흡기',  nameEn: 'V10 NA',          file: 'assets/audio/exhaust/v10.ogg',      redline: 8600,  idleRpm: 950,  baseRpm: 3200, rateIdle: 0.58, rateRedline: 1.78, cylinders: 10, layout: 'V10 NA', gain: 0.95, synth: 'v10_v12' },
  v8_sc:    { name: 'V8 부스트',     nameEn: 'V8 BOOSTED',      file: 'assets/audio/exhaust/v8_sc.ogg',    redline: 6400,  idleRpm: 750,  baseRpm: 2500, rateIdle: 0.55, rateRedline: 1.72, cylinders: 8, layout: 'V8 SC/TT', gain: 1.00, synth: 'v8_muscle' },
  v8_muscle:{ name: 'V8 머슬',       nameEn: 'V8 MUSCLE',       file: 'assets/audio/exhaust/v8_muscle.ogg',redline: 6200,  idleRpm: 800,  baseRpm: 2600, rateIdle: 0.52, rateRedline: 1.66, cylinders: 8, layout: 'V8 NA', gain: 0.98, synth: 'v8_muscle' },
  v6:       { name: 'V6',            nameEn: 'V6',              file: 'assets/audio/exhaust/v6.ogg',       redline: 6600,  idleRpm: 750,  baseRpm: 2700, rateIdle: 0.55, rateRedline: 1.66, cylinders: 6, layout: 'V6', gain: 0.90, synth: 'v8_muscle' },
  flat6:    { name: '플랫6',         nameEn: 'FLAT-SIX',        file: 'assets/audio/exhaust/flat6.ogg',    redline: 8200,  idleRpm: 950,  baseRpm: 3000, rateIdle: 0.56, rateRedline: 1.74, cylinders: 6, layout: 'F6', gain: 0.92, synth: 'flat6' },
  i6:       { name: '직렬6 터보',    nameEn: 'INLINE-SIX',      file: 'assets/audio/exhaust/i6.ogg',       redline: 7200,  idleRpm: 800,  baseRpm: 2900, rateIdle: 0.56, rateRedline: 1.70, cylinders: 6, layout: 'I6', gain: 0.88, synth: 'turbo_i4' },
  i4_na:    { name: '직렬4 자연흡기', nameEn: 'INLINE-FOUR NA',  file: 'assets/audio/exhaust/i4_na.ogg',    redline: 6800,  idleRpm: 800,  baseRpm: 3000, rateIdle: 0.54, rateRedline: 1.68, cylinders: 4, layout: 'I4 NA', gain: 0.84, synth: 'turbo_i4' },
  i4_turbo: { name: '직렬4 터보',    nameEn: 'INLINE-FOUR TURBO', file: 'assets/audio/exhaust/i4_turbo.ogg', redline: 7200, idleRpm: 850, baseRpm: 3100, rateIdle: 0.56, rateRedline: 1.74, cylinders: 4, layout: 'I4T', gain: 0.86, synth: 'turbo_i4' },
  i3_turbo: { name: '직렬3 터보',    nameEn: 'INLINE-THREE TURBO', file: 'assets/audio/exhaust/i3_turbo.ogg', redline: 6200, idleRpm: 900, baseRpm: 3200, rateIdle: 0.56, rateRedline: 1.70, cylinders: 3, layout: 'I3T', gain: 0.80, synth: 'turbo_i4' },
  diesel:   { name: '디젤 상용',     nameEn: 'DIESEL HEAVY',     file: 'assets/audio/exhaust/diesel.ogg',   redline: 3600,  idleRpm: 650,  baseRpm: 1500, rateIdle: 0.54, rateRedline: 1.58, cylinders: 6, layout: 'DIESEL', gain: 0.90, synth: 'diesel_heavy' },
  ev_whine: { name: 'EV 인버터',     nameEn: 'EV INVERTER',      file: null,                                 redline: 12000, idleRpm: 0,    baseRpm: 0,    rateIdle: 0,    rateRedline: 0,    cylinders: 0,  layout: 'EV', gain: 0, synth: 'ev_whine' },
};
export const ENGINE_FAMILY_IDS = Object.keys(ENGINE_FAMILIES);

// 48종 전 차종 엔진 계열 (V4.15)
export const CAR_ENGINE_V415 = {
  '911': 'flat6', 'sport': 'i6', 'sedan': 'i6', 'suv': 'v6', 'hatch': 'i4_turbo',
  'limo': 'v8_muscle', 'offroader': 'v8_muscle', 'coupe': 'flat6', 'gt': 'v12', 'muscle': 'v8_muscle',
  'city': 'i3_turbo', 'ev': 'ev_whine', 'supercar': 'v10',
  'k_ambulance': 'diesel', 'k_delivery': 'diesel', 'k_delivery_flat': 'v6', 'k_firetruck': 'diesel', 'k_garbage_truck': 'diesel',
  'k_hatchback_sports': 'i4_turbo', 'k_race_future': 'v8_sc', 'k_race': 'f1_v10', 'k_sedan_sports': 'i6', 'k_sedan': 'i6',
  'k_suv_luxury': 'v8_sc', 'k_suv': 'diesel', 'k_tractor': 'diesel', 'k_truck': 'diesel', 'k_truck_flat': 'v8_muscle',
  'k_van': 'i3_turbo', 'k_taxi': 'v6', 'k_police': 'v8_muscle',
  'rgs_ambulance': 'diesel', 'rgs_bus': 'diesel', 'rgs_firetruck': 'diesel', 'rgs_hatchback': 'i4_turbo', 'rgs_limousine': 'v12',
  'rgs_monster_truck': 'v8_sc', 'rgs_muscle': 'v8_sc', 'rgs_pickup': 'v6', 'rgs_sedan': 'i4_na', 'rgs_sports': 'i4_turbo',
  'rgs_suv': 'v6', 'rgs_truck': 'diesel', 'rgs_van': 'ev_whine',
  'redcar': 'i4_na', 'lyricsz_jeep': 'v6', 'ferrari_288_gto': 'v8_sc', 'lamborghini_centenario': 'v10',
  // V4.15 신규 4종: DB11 5.2L V12 트윈터보 · M8/M5 4.4L V8 트윈터보 · Miata 1.6L I4 NA
  'db11_gt': 'v12', 'sturm_m8': 'v8_sc', 'sturm_m5': 'v8_sc', 'kaze_miata': 'i4_na',
};
export function getEngineFamily(carId) {
  const fid = CAR_ENGINE_V415[carId];
  const fam = ENGINE_FAMILIES[fid] || null;
  return fam ? { id: fid, ...fam } : null;
}
// 엔진 음색 미세 조정(프로파일 위에 덧씌움) — 엔진 계열별 실제 배기량/성격 차이
export const CAR_ENGINE_TWEAK_V415 = {
  'k_suv_luxury': { redline: 6400, gearCount: 8, cylinders: 8, fireFactor: 4, howl: { freq: 780, q: 3.6, gain: 0.30 }, filter: { base: 360, rpmSpan: 3600, q: 2.4 },
    gain: { base: 0.030, throttle: 0.046, rpm: 0.040 }, shift: { cut: 0.10, popChance: 0.10 }, downshift: { popChance: 0.16 }, extras: null },
  // V4.15 신규 4종 (엔진 계열 미세 조정 — 실녹음 루프는 ENGINE_FAMILIES 의 v12 / v8_sc / i4_na)
  'db11_gt':    { redline: 6800, gearCount: 8, cylinders: 12, fireFactor: 6, howl: { freq: 640, q: 3.2, gain: 0.28 }, filter: { base: 320, rpmSpan: 3800, q: 2.2 },
    gain: { base: 0.030, throttle: 0.048, rpm: 0.042 }, shift: { cut: 0.09, popChance: 0.32 }, downshift: { popChance: 0.30 }, extras: null },
  'sturm_m8':   { redline: 7200, gearCount: 8, cylinders: 8, fireFactor: 4, howl: { freq: 760, q: 3.5, gain: 0.30 }, filter: { base: 340, rpmSpan: 3700, q: 2.3 },
    gain: { base: 0.030, throttle: 0.047, rpm: 0.041 }, shift: { cut: 0.11, popChance: 0.24 }, downshift: { popChance: 0.24 }, extras: null },
  'sturm_m5':   { redline: 7200, gearCount: 8, cylinders: 8, fireFactor: 4, howl: { freq: 720, q: 3.4, gain: 0.29 }, filter: { base: 330, rpmSpan: 3700, q: 2.3 },
    gain: { base: 0.030, throttle: 0.046, rpm: 0.040 }, shift: { cut: 0.10, popChance: 0.18 }, downshift: { popChance: 0.18 }, extras: null },
  'kaze_miata': { redline: 7200, gearCount: 5, cylinders: 4, fireFactor: 2, howl: { freq: 980, q: 3.8, gain: 0.26 }, filter: { base: 420, rpmSpan: 3400, q: 2.6 },
    gain: { base: 0.028, throttle: 0.040, rpm: 0.038 }, shift: { cut: 0.08, popChance: 0.12 }, downshift: { popChance: 0.14 }, extras: null },
};

// ──────────────────────────────────────────────────────────────────────────── exterior finish profiles
// clearcoat / clearcoatRoughness / roughness / metalness / envMapIntensity + glass / tyre / rim / lights / caliper
export const FINISH_PRESETS = {
  metallic_pearl: { label: '메탈릭 펄', clearcoat: 1.0, clearcoatRoughness: 0.028, rough: 0.30, metal: 0.70, env: 1.55, flake: 0.16, sheen: 0.25, sheenColor: 0xd9c8a8 },
  solid_gloss:    { label: '솔리드 글로스', clearcoat: 1.0, clearcoatRoughness: 0.035, rough: 0.24, metal: 0.38, env: 1.35, flake: 0.05, sheen: 0.0 },
  metallic_deep:  { label: '딥 메탈릭', clearcoat: 1.0, clearcoatRoughness: 0.032, rough: 0.26, metal: 0.78, env: 1.50, flake: 0.12, sheen: 0.0 },
  satin_matte:    { label: '사틴 매트', clearcoat: 0.35, clearcoatRoughness: 0.42, rough: 0.52, metal: 0.55, env: 1.05, flake: 0.0 },
  pearl_white:    { label: '펄 화이트', clearcoat: 1.0, clearcoatRoughness: 0.025, rough: 0.24, metal: 0.42, env: 1.45, flake: 0.10, sheen: 0.35, sheenColor: 0xfff2dc },
  utility_solid:  { label: '상용 솔리드', clearcoat: 0.85, clearcoatRoughness: 0.12, rough: 0.42, metal: 0.25, env: 1.05, flake: 0.0 },
  enamel_classic: { label: '클래식 에나멜', clearcoat: 1.0, clearcoatRoughness: 0.05, rough: 0.28, metal: 0.42, env: 1.30, flake: 0.03 },
};

const CAT_FINISH = { sport: 'metallic_pearl', sedan: 'metallic_deep', suv: 'metallic_deep', classic: 'enamel_classic' };
export function finishPresetFor(carId, spec) {
  if (FINISH_OVERRIDES[carId]) return { ...FINISH_PRESETS[FINISH_OVERRIDES[carId].finish], ...FINISH_OVERRIDES[carId] };
  let key = CAT_FINISH[spec && spec.cat] || 'metallic_deep';
  const src = (spec && spec.source) || '';
  if (/k_(ambulance|firetruck|garbage_truck|delivery|truck|tractor)|rgs_(ambulance|bus|firetruck|truck)/.test(carId)) key = 'utility_solid';
  if (/k_suv$|rgs_monster/.test(carId)) key = 'satin_matte';
  if (/k_(van|taxi)|city/.test(carId)) key = 'solid_gloss';
  return { ...FINISH_PRESETS[key], finish: key };
}

// 차종별 손튜닝 피니시 (V4.15 샘플 = k_suv_luxury, 나머지는 OK 후 확장)
export const FINISH_OVERRIDES = {
  k_suv_luxury: {
    finish: 'metallic_pearl', label: '리퀴드 그래파이트 펄',
    clearcoat: 1.0, clearcoatRoughness: 0.026, rough: 0.29, metal: 0.72, env: 1.62, flake: 0.18, flakeScale: 92,
    sheen: 0.30, sheenColor: 0xc9c3b4, sheenRoughness: 0.42,
    glass: { color: 0x04080d, opacity: 0.38, metalness: 0.82, roughness: 0.025, env: 2.15, clearcoat: 1.0, clearcoatRoughness: 0.02 },
    tyre: { rough: 0.94, metal: 0.0, env: 0.22, darken: 0.50 },
    trim: { metalic: { rough: 0.07, metal: 1.0, env: 1.65 }, blackMetal: { color: 0x050608, rough: 0.14, metal: 0.80, env: 1.35, clearcoat: 0.85 } },
    caliper: { hex: 0xc41a1a, metal: 0.45, rough: 0.22, env: 1.1 },
    head: { color: 0xf2f5ff, emissive: 0xfff3e2, intensity: 3.1 },
    tail: { color: 0x3a0406, emissive: 0xff1a0e, intensity: 2.50 },
    amber: { color: 0x3a1f04, emissive: 0xff8a1a, intensity: 1.15 },
    rim: { lipHex: 0xa9a49a, lipRough: 0.26, lipMetal: 0.92, capText: 'V', capHex: 0xc9a45c, radiusFrac: 0.645 },
    debrand: { hood: true, grille: true },
    interior: 'luxury_suv',
  },
};

// 데브랜드/브랜드 배지 위치 (차량 로컬 좌표 = car body 좌표, 앞 = −Z) — V4.15 실측 raycast
export const BRAND_DECAL_V415 = {
  k_suv_luxury: {
    brand: 'VALKEN', model: 'V-X5 Dom',
    hood:  { pos: [0.0, 1.052, -2.254], normal: [0, 0.70, -0.714], size: [0.96, 0.118], offset: 0.024 },
    grille: false,   // real-brand ovals are repainted in the decal atlas (gold VALKEN V crest) — no extra floating plane
  },
};

// ──────────────────────────────────────────────────────────────────────────── procedural textures
function lcg(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

// metallic flake / orange-peel micro normal map for the clearcoat layer
export function makeFlakeNormalTexture(THREE, size = 128, seed = 4151) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const x = c.getContext('2d'); const img = x.createImageData(size, size); const d = img.data; const rnd = lcg(seed);
  for (let i = 0; i < size * size; i++) {
    const nx = (rnd() - 0.5) * 0.55, ny = (rnd() - 0.5) * 0.55;
    const nz = Math.sqrt(Math.max(0.05, 1 - nx * nx - ny * ny));
    d[i * 4] = Math.round((nx * 0.5 + 0.5) * 255); d[i * 4 + 1] = Math.round((ny * 0.5 + 0.5) * 255); d[i * 4 + 2] = Math.round((nz * 0.5 + 0.5) * 255); d[i * 4 + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4;
  return t;
}

// leather grain normal map (cabin dash · seats · steering wheel · door cards)
export function makeLeatherNormalTexture(THREE, size = 256, seed = 4152) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const x = c.getContext('2d'); const rnd = lcg(seed);
  const h = new Float32Array(size * size);
  for (let i = 0; i < size * size; i++) h[i] = rnd();
  // two blur passes → soft pebbled grain
  for (let pass = 0; pass < 2; pass++) {
    const o = new Float32Array(size * size);
    for (let yy = 0; yy < size; yy++) for (let xx = 0; xx < size; xx++) {
      let s = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) s += h[((yy + dy + size) % size) * size + ((xx + dx + size) % size)];
      o[yy * size + xx] = s / 9;
    }
    h.set(o);
  }
  const img = x.createImageData(size, size); const d = img.data;
  for (let yy = 0; yy < size; yy++) for (let xx = 0; xx < size; xx++) {
    const i = yy * size + xx;
    const dx = (h[yy * size + ((xx + 1) % size)] - h[yy * size + ((xx + size - 1) % size)]) * 3.2;
    const dy = (h[((yy + 1) % size) * size + xx] - h[((yy + size - 1) % size) * size + xx]) * 3.2;
    const nx = -dx, ny = -dy, nz = 1; const l = Math.hypot(nx, ny, nz);
    d[i * 4] = Math.round((nx / l * 0.5 + 0.5) * 255); d[i * 4 + 1] = Math.round((ny / l * 0.5 + 0.5) * 255); d[i * 4 + 2] = Math.round((nz / l * 0.5 + 0.5) * 255); d[i * 4 + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4;
  return t;
}

// walnut burl wood veneer (diffuse) — cabin dash band · console · door trim
export function makeWoodTexture(THREE, w = 512, h = 128, seed = 4153) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); const rnd = lcg(seed);
  const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#3a2415'); g.addColorStop(0.45, '#5a3a22'); g.addColorStop(0.55, '#68452a'); g.addColorStop(1, '#2a1a0f');
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 110; i++) {
    const y0 = rnd() * h; const amp = 2 + rnd() * 7; const wv = 0.008 + rnd() * 0.02; const ph = rnd() * 6.28;
    x.strokeStyle = rnd() > 0.5 ? `rgba(20,10,4,${0.10 + rnd() * 0.22})` : `rgba(150,105,62,${0.06 + rnd() * 0.16})`;
    x.lineWidth = 0.6 + rnd() * 2.2; x.beginPath();
    for (let px = 0; px <= w; px += 8) { const y = y0 + Math.sin(px * wv + ph) * amp + Math.sin(px * wv * 2.7 + ph * 2) * amp * 0.3; if (px === 0) x.moveTo(px, y); else x.lineTo(px, y); }
    x.stroke();
  }
  for (let i = 0; i < 7; i++) { const bx = rnd() * w, by = rnd() * h; const rg = x.createRadialGradient(bx, by, 1, bx, by, 26 + rnd() * 26); rg.addColorStop(0, 'rgba(28,14,6,0.55)'); rg.addColorStop(1, 'rgba(28,14,6,0)'); x.fillStyle = rg; x.fillRect(bx - 60, by - 40, 120, 80); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  return t;
}

// VALKEN hood plaque (opaque anthracite finisher covering the model's real-brand bonnet lettering)
export function makeHoodPlaqueTexture(THREE, brand = 'VALKEN', model = 'V-X5 Dom') {
  const w = 1024, h = 96; const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#23262c'); g.addColorStop(0.5, '#14161a'); g.addColorStop(1, '#0b0c0f');
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  x.strokeStyle = 'rgba(205,208,214,0.65)'; x.lineWidth = 3; x.strokeRect(3, 3, w - 6, h - 6);
  x.fillStyle = '#e8eaee'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = '800 50px "Inter", "Arial", sans-serif';
  const letters = brand.split('').join('\u2009');
  x.fillText(letters, w / 2 - 70, h / 2 + 2);
  x.font = '600 22px "Inter", "Arial", sans-serif'; x.fillStyle = 'rgba(200,168,106,0.95)';
  x.fillText(model.toUpperCase(), w - 126, h / 2 + 4);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// grille badge: dark glossy oval with gold VALKEN crest + lettering
export function makeGrilleBadgeTexture(THREE, brand = 'VALKEN') {
  const w = 512, h = 276; const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  x.clearRect(0, 0, w, h);
  const rr = (X, Y, W, H, R) => { x.beginPath(); x.moveTo(X + R, Y); x.arcTo(X + W, Y, X + W, Y + H, R); x.arcTo(X + W, Y + H, X, Y + H, R); x.arcTo(X, Y + H, X, Y, R); x.arcTo(X, Y, X + W, Y, R); x.closePath(); };
  rr(6, 6, w - 12, h - 12, 130); const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#1b1d22'); g.addColorStop(0.55, '#0a0b0e'); g.addColorStop(1, '#101216');
  x.fillStyle = g; x.fill(); x.strokeStyle = '#c9a45c'; x.lineWidth = 10; x.stroke();
  // crest: stylised V inside a thin ring
  x.strokeStyle = '#c9a45c'; x.lineWidth = 6; x.beginPath(); x.arc(118, h / 2, 62, 0, Math.PI * 2); x.stroke();
  x.fillStyle = '#e2c27a'; x.beginPath(); x.moveTo(84, 88); x.lineTo(106, 88); x.lineTo(118, 160); x.lineTo(130, 88); x.lineTo(152, 88); x.lineTo(128, 192); x.lineTo(108, 192); x.closePath(); x.fill();
  x.fillStyle = '#f1f2f4'; x.font = '800 78px "Inter", "Arial", sans-serif'; x.textAlign = 'left'; x.textBaseline = 'middle';
  x.fillText(brand, 196, h / 2 - 8);
  x.fillStyle = 'rgba(201,164,92,0.95)'; x.font = '700 30px "Inter", "Arial", sans-serif'; x.fillText('LUXURY  DIVISION', 200, h / 2 + 62);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// steering hub emblem (gold V on black) — shared by cabin builders
export function makeWheelEmblemTexture(THREE, brand = 'VALKEN') {
  const s = 256; const c = document.createElement('canvas'); c.width = c.height = s; const x = c.getContext('2d');
  const g = x.createRadialGradient(s / 2, s / 2, 6, s / 2, s / 2, s / 2); g.addColorStop(0, '#22252b'); g.addColorStop(0.75, '#0c0d10'); g.addColorStop(1, '#050608');
  x.fillStyle = g; x.fillRect(0, 0, s, s);
  x.strokeStyle = '#c9a45c'; x.lineWidth = 8; x.beginPath(); x.arc(s / 2, s / 2, s / 2 - 12, 0, Math.PI * 2); x.stroke();
  x.fillStyle = '#e2c27a'; x.beginPath(); x.moveTo(78, 84); x.lineTo(108, 84); x.lineTo(128, 158); x.lineTo(148, 84); x.lineTo(178, 84); x.lineTo(140, 190); x.lineTo(116, 190); x.closePath(); x.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// ──────────────────────────────────────────────────────────────────────────── exterior finish applier
// ctx: { id, THREE, M, paintMats, rimMats, glassMats, tailMats, headMats, amberMats, swapList, body, wheels, spec, meta, halfWidth, height, halfLen }
export function applyExteriorV415(ctx) {
  const { id, THREE } = ctx;
  if (!isV415Applied(id)) return null;
  const prof = finishPresetFor(id, ctx.spec);
  const out = { id, finish: prof.finish, label: prof.label || '', clearcoat: prof.clearcoat, clearcoatRoughness: prof.clearcoatRoughness,
    roughness: prof.rough, metalness: prof.metal, envMapIntensity: prof.env, flake: prof.flake || 0, zfix: 0, debranded: [], rimAccents: 0, lights: {}, glass: null, tyre: null };
  const scope = { paint: 0, glass: 0, tyre: 0, rim: 0, caliper: 0, head: 0, tail: 0, amber: 0, trim: 0 };

  // 1) paint — MeshPhysicalMaterial clearcoat + metallic flake normal + pearl sheen
  const flakeTex = (prof.flake > 0) ? makeFlakeNormalTexture(THREE, 128, 4151) : null;
  if (flakeTex) { flakeTex.repeat.set(prof.flakeScale || 78, prof.flakeScale || 78); }
  for (const rec of ctx.paintMats) {
    const m = rec.mat; if (!m) continue;
    if (m.isMeshPhysicalMaterial) {
      m.clearcoat = prof.clearcoat; m.clearcoatRoughness = prof.clearcoatRoughness;
      m.roughness = prof.rough; m.metalness = prof.metal; m.envMapIntensity = prof.env;
      if (prof.sheen) { m.sheen = prof.sheen; m.sheenRoughness = prof.sheenRoughness || 0.4; m.sheenColor = new THREE.Color(prof.sheenColor || 0xffffff); }
      if (flakeTex) { m.clearcoatNormalMap = flakeTex; m.clearcoatNormalScale = new THREE.Vector2(prof.flake, prof.flake); }
      m.needsUpdate = true;
    }
    scope.paint++;
  }

  // 2) glass — dark reflective laminated glass
  const g = prof.glass || {};
  for (const m of ctx.glassMats) {
    if (!m) continue;
    if (g.color !== undefined) m.color.setHex(g.color);
    if (g.metalness !== undefined) m.metalness = g.metalness;
    if (g.roughness !== undefined) m.roughness = g.roughness;
    if (g.env !== undefined) m.envMapIntensity = g.env;
    if (m.isMeshPhysicalMaterial) { m.clearcoat = g.clearcoat ?? 1.0; m.clearcoatRoughness = g.clearcoatRoughness ?? 0.02; }
    m.needsUpdate = true; scope.glass++;
  }
  out.glass = { color: g.color, metalness: g.metalness, roughness: g.roughness, env: g.env };

  // 3) tyres — matte rubber (the wheel atlas mesh keeps its texture; we only dampen its gloss)
  const ty = prof.tyre || {};
  for (const sw of ctx.swapList) {
    const m = sw.pbr; if (!m || !m.name) continue;
    if (m.name === 'Tyre') {
      if (m.color) m.color.multiplyScalar(ty.darken !== undefined ? ty.darken / 0.72 : 1.0);
      m.roughness = ty.rough ?? 0.94; m.metalness = ty.metal ?? 0.0; m.envMapIntensity = ty.env ?? 0.22;
      m.needsUpdate = true; scope.tyre++;
    }
    if (m.name === 'Metalic' && prof.trim && prof.trim.metalic) {
      m.roughness = prof.trim.metalic.rough; m.metalness = prof.trim.metalic.metal; m.envMapIntensity = prof.trim.metalic.env; m.needsUpdate = true; scope.trim++;
    }
    if (m.name === 'Black_Metal' && prof.trim && prof.trim.blackMetal) {
      const t = prof.trim.blackMetal; if (m.color) m.color.setHex(t.color);
      m.roughness = t.rough; m.metalness = t.metal; m.envMapIntensity = t.env; m.needsUpdate = true; scope.trim++;
    }
  }
  out.tyre = { roughness: ty.rough, metalness: ty.metal, envMapIntensity: ty.env };

  // 3b) V4.15 debrand — the shared 'Tyre' decal atlas carries the model's real-brand oval logos (front grille / tailgate /
  // wheel caps). Repaint those atlas regions (dark + gold VALKEN V crest) on a canvas clone for the long decal mesh only;
  // the wheel meshes keep the original atlas.
  const bd = prof.debrand && BRAND_DECAL_V415[id];
  if (bd) {
    for (const sw of ctx.swapList) {
      const m = sw.pbr; if (!m || m.name !== 'Tyre' || !m.map || !m.map.image) continue;
      const bb = new THREE.Box3().setFromObject(sw.mesh); const sz = bb.getSize(new THREE.Vector3());
      if (sz.z < 3.0) continue;
      const img = m.map.image; const cv = document.createElement('canvas'); cv.width = img.width || 1024; cv.height = img.height || 1024;
      const cx = cv.getContext('2d'); cx.drawImage(img, 0, 0, cv.width, cv.height);
      const sx = cv.width / 1024, sy = cv.height / 1024;
      // measured green-oval regions of the 1024² atlas (connected components): front oval · diagonal tailgate oval · small cap oval
      const ovals = [[609, 666, 56, 64, -0.2], [342, 773, 80, 100, -0.75], [89, 811, 24, 58, 0.0]];
      for (const [ox, oy, rx, ry, rot] of ovals) {
        cx.save(); cx.translate(ox * sx, oy * sy); cx.rotate(rot);
        cx.beginPath(); cx.ellipse(0, 0, rx * sx, ry * sy, 0, 0, Math.PI * 2);
        cx.fillStyle = '#0a0b0d'; cx.fill(); cx.lineWidth = 5 * sx; cx.strokeStyle = '#c9a45c'; cx.stroke();
        // gold V crest
        const u = Math.min(rx * sx, ry * sy) * 0.55; cx.fillStyle = '#e2c27a'; cx.beginPath();
        cx.moveTo(-u * 0.9, -u * 0.72); cx.lineTo(-u * 0.35, -u * 0.72); cx.lineTo(0, u * 0.3); cx.lineTo(u * 0.35, -u * 0.72); cx.lineTo(u * 0.9, -u * 0.72); cx.lineTo(u * 0.28, u * 0.78); cx.lineTo(-u * 0.28, u * 0.78); cx.closePath(); cx.fill();
        cx.restore();
      }
      const nt = new THREE.CanvasTexture(cv); nt.copy(m.map); nt.image = cv; nt.colorSpace = m.map.colorSpace; nt.anisotropy = 8; nt.needsUpdate = true;
      m.map = nt; m.needsUpdate = true; out.debranded.push('atlas-ovals');
    }
  }

  // 4) caliper (Red_Metal on the Range Rover model) — make it follow the garage caliper colour
  const cal = prof.caliper || {};
  for (const sw of ctx.swapList) {
    const m = sw.pbr; if (!m || m.name !== 'Red_Metal') continue;
    sw.mesh.userData.role = 'caliper';
    if (m.color) m.color.setHex(cal.hex ?? 0xc41a1a);
    m.metalness = cal.metal ?? 0.45; m.roughness = cal.rough ?? 0.22; m.envMapIntensity = cal.env ?? 1.1;
    if (ctx.M && ctx.M.caliper && ctx.M.caliper !== m) { ctx.M.caliper = m; }
    m.needsUpdate = true; scope.caliper++;
  }

  // 5) lamps — controlled emissive (bright but not blooming to white)
  const hd = prof.head || {}, tl = prof.tail || {}, am = prof.amber || {};
  for (const m of ctx.headMats) { if (!m) continue; m.color.setHex(hd.color ?? 0xf2f5ff); m.emissive.setHex(hd.emissive ?? 0xfff0d0); m.emissiveIntensity = hd.intensity ?? 2.8; m.needsUpdate = true; scope.head++; }
  for (const m of ctx.tailMats) { if (!m) continue; m.color.setHex(tl.color ?? 0x3a0406); m.emissive.setHex(tl.emissive ?? 0xff1a0e); m.emissiveIntensity = tl.intensity ?? 2.0; m.needsUpdate = true; scope.tail++; }
  for (const m of ctx.amberMats) { if (!m) continue; m.color.setHex(am.color ?? 0x3a1f04); m.emissive.setHex(am.emissive ?? 0xff8a1a); m.emissiveIntensity = am.intensity ?? 1.1; m.needsUpdate = true; scope.amber++; }
  out.lights = { head: hd.intensity ?? 2.8, tail: tl.intensity ?? 2.0, amber: am.intensity ?? 1.1 };

  // 6) forged rim lip + centre cap per wheel (spins with the wheel mesh group)
  const rim = prof.rim;
  if (rim) {
    const capTex = makeWheelEmblemTexture(THREE, rim.capText || 'V');
    const lipMat = new THREE.MeshStandardMaterial({ color: rim.lipHex || 0xb8b2a4, metalness: rim.lipMetal || 0.96, roughness: rim.lipRough || 0.22, envMapIntensity: 1.6 });
    const capMat = new THREE.MeshStandardMaterial({ map: capTex, metalness: 0.55, roughness: 0.32, envMapIntensity: 1.1 });
    for (const k of ['fl', 'fr', 'rl', 'rr']) {
      const w = ctx.wheels && ctx.wheels[k]; if (!w || !w.mesh) continue;
      const b = new THREE.Box3().setFromObject(w.mesh); if (b.isEmpty()) continue;
      const c = b.getCenter(new THREE.Vector3()); const s = b.getSize(new THREE.Vector3());
      const side = k === 'fl' || k === 'rl' ? -1 : 1;             // outward direction along X
      const outerX = side < 0 ? b.min.x : b.max.x;
      const localX = (outerX - c.x) - side * -0.004;                // just proud of the outer face
      const R = Math.max(0.18, s.y * 0.5) * (rim.radiusFrac || 0.64);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(R, R * 0.042, 8, 44), lipMat);
      ring.rotation.y = Math.PI / 2; ring.position.set(localX - side * 0.010, 0, 0); ring.userData.v415Accent = true;
      w.mesh.add(ring);
      const cap = new THREE.Mesh(new THREE.CircleGeometry(R * 0.335, 28), capMat);
      cap.rotation.y = side < 0 ? -Math.PI / 2 : Math.PI / 2; cap.position.set(localX - side * 0.022, 0, 0); cap.userData.v415Accent = true;
      w.mesh.add(cap);
      out.rimAccents++;
    }
  }

  // 7) virtual-brand debrand — cover the model's real-brand bonnet lettering with a VALKEN plaque (+ atlas ovals repainted above)
  if (bd) {
    if (bd.hood) {
      const tex = makeHoodPlaqueTexture(THREE, bd.brand, bd.model);
      const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.42, metalness: 0.35, envMapIntensity: 0.9 });
      const geo = new THREE.PlaneGeometry(bd.hood.size[0], bd.hood.size[1]); geo.rotateZ(Math.PI);   // viewer-left → viewer-right (front = −Z)
      const pl = new THREE.Mesh(geo, mat);
      const n = new THREE.Vector3(...bd.hood.normal).normalize();
      pl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
      pl.position.set(bd.hood.pos[0] + n.x * bd.hood.offset, bd.hood.pos[1] + n.y * bd.hood.offset, bd.hood.pos[2] + n.z * bd.hood.offset);
      pl.userData.v415Debrand = true; ctx.body.add(pl); out.debranded.push('hood:' + bd.brand);
    }
    if (bd.grille) {
      // grille medallion (front-facing VALKEN crest) sits proud of the honeycomb
      const tex = makeGrilleBadgeTexture(THREE, bd.brand);
      const mat = new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.35, roughness: 0.25, metalness: 0.6, envMapIntensity: 1.2 });
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(bd.grille.size[0], bd.grille.size[1]), mat);
      const n = new THREE.Vector3(...bd.grille.normal).normalize();
      pl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n); pl.rotateZ(Math.PI);
      pl.position.set(bd.grille.pos[0] + n.x * bd.grille.offset, bd.grille.pos[1] + n.y * bd.grille.offset, bd.grille.pos[2] + n.z * bd.grille.offset);
      pl.userData.v415Debrand = true; ctx.body.add(pl); out.debranded.push('grille:' + bd.brand);
    }
  }

  out.scope = scope;
  return out;
}

// ──────────────────────────────────────────────────────────────────────────── V4.15 실내 테마 (48종 데이터; 적용은 게이트로)
// 공용 리그 차량(29종)은 테마별 전용 콕핏 빌더(cockpit_v415.js)의 구성 파라미터로 쓰인다.
export const INTERIOR_THEME_V415 = {
  luxury_suv: { label: '럭셔리 SUV — 와이드 듀얼 스크린 · 월넛 · 아이보리 헤드라이너', cluster: 'dual_wide', wheel: 'leather_round', trim: 'walnut', seats: 'semi_aniline', headliner: 0xcfc8b6, accent: 0xc9a45c, console: 'gear_knob' },
};
export function interiorThemeFor(carId) {
  const o = FINISH_OVERRIDES[carId];
  if (o && o.interior) return { id: o.interior, ...INTERIOR_THEME_V415[o.interior] };
  return null;
}
