// SNOW DRIFT 3D — V4.1.5 STAGING MODULE (standalone ES module, zero dependencies)
// audio_profiles.js — 차급별 리얼 엔진·배기음 6종 프로파일 + Web Audio 합성 파라미터 생성기 + 실시간 보이스 빌더
//
//   프로파일: flat6 · v10_v12 · v8_muscle · turbo_i4 · ev_whine · diesel_heavy
//   48종 전 차종 ID → CAR_AUDIO_MAP → getAudioProfile(carId)  (미등록 ID는 패턴 휴리스틱 폴백)
//   getEngineSynthParams(carId, state)  순수 함수 — rpm/throttle/nitro/gear/speedNorm/braking/exhaust → 오실레이터·필터·게인 수치
//   createEngineVoice(ctx, destination, carId, opts)  실제 Web Audio 노드 그래프(오실레이터 뱅크 → 로우패스/바디/하울 공진 → 출력,
//     에어 노이즈, 터보 휘슬·블로우오프 치익, 디젤 클래터·정차 에어브레이크 치익, EV 인버터 톤·AVAS·회생) + update()/shift()/pop()/downshift()
//
// 주의: 이 파일은 스테이징 전용이다. 게임 통합 시 src/audio_profiles.js 로 이동하며 import 경로가 없다(독립형).

import { isV415Applied, CAR_ENGINE_V415, ENGINE_FAMILIES, CAR_ENGINE_TWEAK_V415 } from './car_finish_v415.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const num = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const clone = (o) => JSON.parse(JSON.stringify(o));

function isPlainObj(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }
function deepMerge(base, over) {
  if (!isPlainObj(base) || !isPlainObj(over)) return over === undefined ? base : over;
  const out = { ...base };
  for (const k of Object.keys(over)) {
    const bv = out[k], ov = over[k];
    out[k] = (isPlainObj(bv) && isPlainObj(ov)) ? deepMerge(bv, ov) : ov;
  }
  return out;
}

// ------------------------------------------------------------------ exhaust modes (src/audio.js 와 동일한 배수 규칙)
// stock = 조용/먹먹, sport = 살짝 터짐, track = 크고 밝게 + 백파이어
export const EXHAUST_MODES = {
  stock: { loud: 0.82, bright: 0.80 },
  sport: { loud: 1.05, bright: 1.15 },
  track: { loud: 1.25, bright: 1.50 },
};

export const PROFILE_IDS = ['flat6', 'v10_v12', 'v8_muscle', 'turbo_i4', 'ev_whine', 'diesel_heavy'];
export const DEFAULT_PROFILE_ID = 'turbo_i4';

// ------------------------------------------------------------------ 6 profiles
// 단위: redline/idleRpm = engine rpm, fireFactor = 회전당 점화 횟수(=기통수/2), freq(Hz), gain(선형 게인)
// osc[] = 점화주파수(firingHz)의 배수(ratio)로 구동되는 오실레이터 뱅크
export const AUDIO_PROFILES = {
  // ── 포르쉐형 리어엔진 플랫6: 금속성 크랑크 하울링 + 다운시프트 팝콘
  flat6: {
    id: 'flat6',
    name: '플랫6 하울링',
    nameEn: 'FLAT-SIX HOWL',
    desc: '리어엔진 플랫6 — 8,200 rpm의 금속성 크랑크 하울링, 날카로운 다운시프트 팝콘.',
    cylinders: 6, layout: 'FLAT-6', redline: 8200, idleRpm: 950, gearCount: 7, fireFactor: 3,
    osc: [
      { type: 'sawtooth', ratio: 1, gain: 0.52, detune: 0 },
      { type: 'square', ratio: 0.5, gain: 0.26, detune: -4 },
      { type: 'sawtooth', ratio: 2, gain: 0.18, detune: 7 },
    ],
    filter: { base: 300, rpmSpan: 4200, throttle: 1100, nitro: 800, q: 2.8 },
    body: { freq: 230, q: 1.3, gain: 0.50 },
    howl: { freq: 1150, q: 5.5, gain: 0.42 },
    air: { gain: 0.17, freq: 1500, q: 0.8 },
    gain: { base: 0.032, throttle: 0.050, rpm: 0.050, nitro: 0.020 },
    idleLope: { depth: 0.025, hz: 9 },
    shift: { enabled: true, cut: 0.085, cutDrop: 0.80, popChance: 0.78, popGain: 0.95, crackGain: 0.30 },
    downshift: { blipLo: 70, blipHi: 190, blipDur: 0.22, blipGain: 0.16, blipLp: 1400, popChance: 0.90, popGain: 1.00, popMin: 1, popMax: 3 },
    pop: { decay: 0.048, freq: 340, freqSpread: 280, q: 3.6 },
    extras: null,
  },

  // ── 슈퍼카·F1 V10/V12: 고RPM 비명 + 칼변속 컷 + 날카로운 크랙팝
  v10_v12: {
    id: 'v10_v12',
    name: 'V10 · V12 스크림',
    nameEn: 'V10/V12 SCREAM',
    desc: '자연흡기 V10·V12 슈퍼카/F1 — 8,600 rpm 비명, 0.04초 칼변속 컷, 고음 크랙팝.',
    cylinders: 12, layout: 'V12', redline: 8600, idleRpm: 1000, gearCount: 7, fireFactor: 6,
    osc: [
      { type: 'sawtooth', ratio: 1, gain: 0.46, detune: 0 },
      { type: 'sawtooth', ratio: 2, gain: 0.30, detune: 5 },
      { type: 'square', ratio: 0.5, gain: 0.16, detune: -3 },
    ],
    filter: { base: 500, rpmSpan: 6500, throttle: 1400, nitro: 1100, q: 3.4 },
    body: { freq: 320, q: 1.6, gain: 0.40 },
    howl: { freq: 2600, q: 6.5, gain: 0.50 },
    air: { gain: 0.20, freq: 2400, q: 1.0 },
    gain: { base: 0.028, throttle: 0.048, rpm: 0.055, nitro: 0.025 },
    idleLope: { depth: 0.020, hz: 12 },
    shift: { enabled: true, cut: 0.042, cutDrop: 0.74, popChance: 0.88, popGain: 1.15, crackGain: 0.34 },
    downshift: { blipLo: 95, blipHi: 280, blipDur: 0.16, blipGain: 0.15, blipLp: 2200, popChance: 0.95, popGain: 1.20, popMin: 2, popMax: 4 },
    pop: { decay: 0.036, freq: 520, freqSpread: 400, q: 4.2 },
    extras: null,
  },

  // ── 머슬·픽업 V8: 저음 럼블 + 아이들 카메 럴프 + 저RPM 버블링
  v8_muscle: {
    id: 'v8_muscle',
    name: 'V8 머슬 럼블',
    nameEn: 'V8 MUSCLE RUMBLE',
    desc: '푸시로드 V8 — 6,400 rpm 저음 럼블, 아이들 럴프, 저RPM 버블링, 굵은 감속 팝.',
    cylinders: 8, layout: 'V8', redline: 6400, idleRpm: 680, gearCount: 6, fireFactor: 4,
    osc: [
      { type: 'sawtooth', ratio: 1, gain: 0.46, detune: 0 },
      { type: 'square', ratio: 0.5, gain: 0.34, detune: -5 },
      { type: 'sawtooth', ratio: 0.5, gain: 0.22, detune: 4 },
    ],
    filter: { base: 220, rpmSpan: 2400, throttle: 700, nitro: 500, q: 2.0 },
    body: { freq: 150, q: 1.0, gain: 0.70 },
    howl: { freq: 520, q: 3.2, gain: 0.30 },
    air: { gain: 0.14, freq: 900, q: 0.7 },
    gain: { base: 0.042, throttle: 0.055, rpm: 0.048, nitro: 0.020 },
    idleLope: { depth: 0.12, hz: 7.5 },
    shift: { enabled: true, cut: 0.11, cutDrop: 0.85, popChance: 0.55, popGain: 1.00, crackGain: 0.26 },
    downshift: { blipLo: 55, blipHi: 140, blipDur: 0.24, blipGain: 0.18, blipLp: 900, popChance: 0.80, popGain: 1.15, popMin: 1, popMax: 3 },
    pop: { decay: 0.060, freq: 220, freqSpread: 180, q: 3.0 },
    extras: { burble: { maxRpm: 0.30, depth: 0.35, hz: 13 } },
  },

  // ── 핫해치·스포츠 세단 터보 I4: 터보 스풀 휘슬 + 블로우오프 치익
  turbo_i4: {
    id: 'turbo_i4',
    name: '터보 I4 스풀',
    nameEn: 'TURBO I4 SPOOL',
    desc: '터보 4기통 — 7,200 rpm, 부스트 스풀 휘슬과 가속 페달을 뗄 때 블로우오프 치익.',
    cylinders: 4, layout: 'I4 TURBO', redline: 7200, idleRpm: 850, gearCount: 6, fireFactor: 2,
    osc: [
      { type: 'sawtooth', ratio: 1, gain: 0.44, detune: 0 },
      { type: 'square', ratio: 0.5, gain: 0.30, detune: -4 },
      { type: 'sawtooth', ratio: 2, gain: 0.20, detune: 6 },
    ],
    filter: { base: 380, rpmSpan: 3600, throttle: 1000, nitro: 800, q: 2.6 },
    body: { freq: 210, q: 1.2, gain: 0.45 },
    howl: { freq: 1500, q: 4.2, gain: 0.34 },
    air: { gain: 0.22, freq: 1800, q: 0.9 },
    gain: { base: 0.028, throttle: 0.050, rpm: 0.048, nitro: 0.022 },
    idleLope: { depth: 0.030, hz: 10 },
    shift: { enabled: true, cut: 0.080, cutDrop: 0.80, popChance: 0.42, popGain: 0.75, crackGain: 0.24 },
    downshift: { blipLo: 75, blipHi: 180, blipDur: 0.20, blipGain: 0.12, blipLp: 1200, popChance: 0.55, popGain: 0.70, popMin: 1, popMax: 2 },
    pop: { decay: 0.045, freq: 380, freqSpread: 220, q: 3.4 },
    extras: {
      turbo: {
        spoolStart: 0.30, spoolSpan: 0.45, boostThrottle: 0.35,
        whistle: { lo: 900, hi: 3600, gain: 0.050 },
        boostGain: 0.18,
        blowoff: { from: 5200, to: 1100, dur: 0.40, gain: 0.26, q: 0.9 },
      },
    },
  },

  // ── 전기차: 인버터 톤 + 무변속 + 회생 감속음 + 저속 AVAS
  ev_whine: {
    id: 'ev_whine',
    name: 'EV 인버터 휘인',
    nameEn: 'EV INVERTER WHINE',
    desc: '듀얼모터 전기차 — 속도에 비례하는 인버터 톤, 기어 변속 없음, 회생 제동음, 저속 보행자 경고음(AVAS).',
    cylinders: 0, layout: 'EV DUAL-MOTOR', redline: 16000, idleRpm: 0, gearCount: 1, fireFactor: 0,
    osc: [
      { type: 'sine', ratio: 1, gain: 0.55, detune: 0 },
      { type: 'sine', ratio: 2, gain: 0.22, detune: 0 },
      { type: 'triangle', ratio: 3, gain: 0.12, detune: 3 },
    ],
    filter: { base: 900, rpmSpan: 6000, throttle: 0, nitro: 0, q: 1.2 },
    body: { freq: 0, q: 1, gain: 0 },
    howl: { freq: 0, q: 1, gain: 0 },
    air: { gain: 0, freq: 1200, q: 1 },
    gain: { base: 0.020, throttle: 0.035, speed: 0.050, nitro: 0.020 },
    idleLope: { depth: 0, hz: 0 },
    shift: { enabled: false, cut: 0, cutDrop: 1, popChance: 0, popGain: 0, crackGain: 0 },
    downshift: { blipLo: 0, blipHi: 0, blipDur: 0, blipGain: 0, blipLp: 800, popChance: 0, popGain: 0, popMin: 0, popMax: 0 },
    pop: { decay: 0.03, freq: 400, freqSpread: 0, q: 1 },
    extras: {
      ev: {
        toneLo: 130, toneHi: 2400, lpBase: 900, lpSpan: 6000, lpQ: 1.2,
        regenGain: 0.7, avasLo: 240, avasHi: 620, avasMaxSpeed: 0.16, avasGain: 0.045,
      },
    },
  },

  // ── 디젤 상용(트럭·버스·소방·제설·트랙터): 저음 디젤 + 클래터 + 정차/감속 에어브레이크 치익
  diesel_heavy: {
    id: 'diesel_heavy',
    name: '헤비 디젤',
    nameEn: 'HEAVY DIESEL',
    desc: '대형 터보디젤 — 3,800 rpm 저음 럼블과 클래터, 정차·감속 시 에어브레이크 "치이익" 방출.',
    cylinders: 6, layout: 'I6 TURBO-DIESEL', redline: 3800, idleRpm: 600, gearCount: 8, fireFactor: 3,
    osc: [
      { type: 'sawtooth', ratio: 1, gain: 0.50, detune: 0 },
      { type: 'square', ratio: 0.5, gain: 0.40, detune: -4 },
      { type: 'sawtooth', ratio: 0.5, gain: 0.25, detune: 3 },
    ],
    filter: { base: 180, rpmSpan: 1500, throttle: 500, nitro: 300, q: 2.2 },
    body: { freq: 110, q: 1.0, gain: 0.75 },
    howl: { freq: 320, q: 2.6, gain: 0.25 },
    air: { gain: 0.12, freq: 700, q: 0.7 },
    gain: { base: 0.045, throttle: 0.055, rpm: 0.050, nitro: 0.020 },
    idleLope: { depth: 0.05, hz: 6 },
    shift: { enabled: true, cut: 0.22, cutDrop: 0.86, popChance: 0.0, popGain: 0, crackGain: 0.20 },
    downshift: { blipLo: 45, blipHi: 95, blipDur: 0.28, blipGain: 0.10, blipLp: 700, popChance: 0.05, popGain: 0.35, popMin: 1, popMax: 1 },
    pop: { decay: 0.07, freq: 180, freqSpread: 60, q: 2.4 },
    extras: {
      diesel: {
        clatterGain: 0.22, clatterFreq: 1250, clatterQ: 1.5,
        airBrake: { gain: 0.34, freq: 3600, q: 0.7, dur: 0.85, maxSpeedNorm: 0.10, minBrake: 0.35, cooldown: 2.5 },
      },
    },
  },
};

// ------------------------------------------------------------------ 48-car → profile mapping
// 근거: 차명/차종 성격 + car_meta 의 원본 모델 타이틀(예: k_race = F1 V10, k_sedan_sports = BMW M3 SEDAN(V4.1.6),
// rgs_van = CYBER CARGO VAN → 전기 밴, k_truck_flat = 1938 VAIROGS V8 → 빈티지 V8, rgs_sports = 1970s 쿠페 → 플랫6).
export const CAR_AUDIO_MAP = {
  // ── flat6 (플랫6) — 3
  '911': 'flat6',
  'coupe': 'flat6',
  'rgs_sports': 'flat6',

  // ── v10_v12 (슈퍼카·F1) — 6
  'gt': 'v10_v12',
  'supercar': 'v10_v12',
  'k_race_future': 'v10_v12',
  'k_race': 'v10_v12',
  'ferrari_288_gto': 'v10_v12',
  'lamborghini_centenario': 'v10_v12',
  // V4.15 신규 4종 (게이트 적용 차량은 12 엔진 계열을 따로 쓰지만, 폴백 맵도 맞춰 둔다)
  'db11_gt': 'v10_v12',

  // ── v8_muscle (머슬·픽업·V8) — 12
  'muscle': 'v8_muscle',
  'rgs_muscle': 'v8_muscle',
  'k_police': 'v8_muscle',
  'k_taxi': 'v8_muscle',
  'rgs_sedan': 'v8_muscle',
  'k_truck_flat': 'v8_muscle',
  'rgs_pickup': 'v8_muscle',
  'k_delivery_flat': 'v8_muscle',
  'rgs_monster_truck': 'v8_muscle',
  'offroader': 'v8_muscle',
  'limo': 'v8_muscle',
  'rgs_limousine': 'v8_muscle',

  // ── turbo_i4 (핫해치·스포츠 세단·승용 SUV) — 14
  'sport': 'turbo_i4',
  'sedan': 'turbo_i4',
  'suv': 'turbo_i4',
  'hatch': 'turbo_i4',
  'city': 'turbo_i4',
  'k_sedan_sports': 'turbo_i4',   // V4.1.6: BMW M3 Sedan (twin-turbo I6) — was the tevy Electric Grand Tourer (ev_whine)
  'k_sedan': 'turbo_i4',
  'k_suv_luxury': 'turbo_i4',
  'k_van': 'turbo_i4',
  'k_hatchback_sports': 'turbo_i4',
  'rgs_hatchback': 'turbo_i4',
  'rgs_suv': 'turbo_i4',
  'redcar': 'turbo_i4',
  'lyricsz_jeep': 'turbo_i4',
  'sturm_m8': 'turbo_i4', 'sturm_m5': 'turbo_i4', 'kaze_miata': 'turbo_i4',   // V4.15 신규(V4.15 엔진 계열: v8_sc / v8_sc / i4_na)

  // ── ev_whine (전기차) — 2
  'ev': 'ev_whine',
  'rgs_van': 'ev_whine',

  // ── diesel_heavy (상용·긴급·특수) — 11
  'k_ambulance': 'diesel_heavy',
  'k_delivery': 'diesel_heavy',
  'k_firetruck': 'diesel_heavy',
  'k_garbage_truck': 'diesel_heavy',
  'k_suv': 'diesel_heavy',
  'k_tractor': 'diesel_heavy',
  'k_truck': 'diesel_heavy',
  'rgs_ambulance': 'diesel_heavy',
  'rgs_bus': 'diesel_heavy',
  'rgs_firetruck': 'diesel_heavy',
  'rgs_truck': 'diesel_heavy',
};

// 차종별 미세 튜닝(프로파일을 깊은 병합으로 덮어씀) — 같은 프로파일이라도 배기량·회전수가 다른 느낌을 낸다.
export const CAR_AUDIO_TWEAKS = {
  // flat6
  '911': { redline: 8500, howl: { freq: 1250, gain: 0.46 } },
  'coupe': { redline: 8000 },
  'rgs_sports': { redline: 6800, cylinders: 6, filter: { rpmSpan: 3400 }, shift: { popChance: 0.55 }, howl: { freq: 980, q: 4.4 } },
  // v10_v12
  'gt': { redline: 7800, cylinders: 12, howl: { gain: 0.40 }, shift: { popChance: 0.55 } },
  'supercar': { redline: 8600, cylinders: 10 },
  'lamborghini_centenario': { redline: 8600, cylinders: 10, howl: { freq: 2900, q: 7.0 } },
  'ferrari_288_gto': { redline: 8000, cylinders: 8, fireFactor: 4, howl: { freq: 2100 }, gain: { base: 0.032 } },
  'k_race_future': { redline: 8800, cylinders: 8, fireFactor: 4, howl: { freq: 2400, q: 6.0 }, shift: { cut: 0.038 } },
  'k_race': { redline: 13500, cylinders: 10, fireFactor: 5, howl: { freq: 3400, q: 7.5, gain: 0.58 }, shift: { cut: 0.032, popChance: 0.7 }, filter: { rpmSpan: 8200 } },
  // v8_muscle — 리무진/택시는 먹먹한 순정 V8 (조용·낮은 회전)
  'limo': { redline: 5600, gearCount: 6, idleLope: { depth: 0.04 }, shift: { popChance: 0.10 }, downshift: { popChance: 0.15 }, howl: { gain: 0.18 }, gain: { base: 0.034 } },
  'rgs_limousine': { redline: 5600, idleLope: { depth: 0.04 }, shift: { popChance: 0.10 }, downshift: { popChance: 0.15 }, howl: { gain: 0.18 }, gain: { base: 0.034 } },
  'k_taxi': { redline: 5400, shift: { popChance: 0.18 }, downshift: { popChance: 0.25 }, howl: { gain: 0.22 } },
  'rgs_sedan': { redline: 5400, shift: { popChance: 0.18 }, downshift: { popChance: 0.25 }, howl: { gain: 0.22 } },
  'k_police': { redline: 6800, cylinders: 8, filter: { rpmSpan: 3000 }, shift: { popChance: 0.65 } },
  'k_truck_flat': { redline: 3800, cylinders: 8, gearCount: 4, filter: { rpmSpan: 1500 }, howl: { gain: 0.20 }, shift: { cut: 0.20, popChance: 0.05 }, downshift: { popChance: 0.1 } },
  'rgs_monster_truck': { redline: 7000, cylinders: 8, gain: { base: 0.055 }, howl: { freq: 600, gain: 0.42 }, shift: { popChance: 0.5 } },
  'offroader': { redline: 5800, cylinders: 8, filter: { rpmSpan: 2200 } },
  // turbo_i4 — 소형/순정은 회전수 낮고 부스트 작게
  'city': { redline: 5800, cylinders: 3, fireFactor: 1.5, extras: { turbo: { spoolStart: 0.45, boostGain: 0.06, whistle: { gain: 0.022 }, blowoff: { gain: 0.12 } } }, gain: { base: 0.024 } },
  'redcar': { redline: 6200, extras: { turbo: { spoolStart: 0.42, boostGain: 0.08, whistle: { gain: 0.026 }, blowoff: { gain: 0.14 } } } },
  'rgs_hatchback': { redline: 6400, extras: { turbo: { spoolStart: 0.40, boostGain: 0.08, whistle: { gain: 0.026 }, blowoff: { gain: 0.14 } } } },
  'k_van': { redline: 6200, cylinders: 3, fireFactor: 1.5, extras: { turbo: { spoolStart: 0.45, boostGain: 0.06, whistle: { gain: 0.020 }, blowoff: { gain: 0.12 } } }, gain: { base: 0.026 } },
  'hatch': { redline: 7000, shift: { popChance: 0.55 }, extras: { turbo: { spoolStart: 0.28, boostGain: 0.24, whistle: { gain: 0.058 }, blowoff: { gain: 0.30 } } } },
  'k_hatchback_sports': { redline: 7400, shift: { popChance: 0.6 }, extras: { turbo: { spoolStart: 0.25, boostGain: 0.28, whistle: { gain: 0.065 }, blowoff: { gain: 0.32 } } } },
  'sport': { redline: 7200, cylinders: 6, fireFactor: 3, extras: { turbo: { spoolStart: 0.32, boostGain: 0.22, whistle: { gain: 0.05 }, blowoff: { gain: 0.24 } } } },
  'sedan': { redline: 6500, cylinders: 6, fireFactor: 3, extras: { turbo: { spoolStart: 0.36, boostGain: 0.12, whistle: { gain: 0.03 }, blowoff: { gain: 0.14 } } }, shift: { popChance: 0.1 }, gain: { base: 0.030 } },
  'suv': { redline: 6400, cylinders: 6, fireFactor: 3, gain: { base: 0.038 }, extras: { turbo: { spoolStart: 0.34, boostGain: 0.14, whistle: { gain: 0.032 }, blowoff: { gain: 0.16 } } }, shift: { popChance: 0.08 }, downshift: { popChance: 0.1 } },
  'k_suv_luxury': { redline: 6400, extras: { turbo: { spoolStart: 0.36, boostGain: 0.12, whistle: { gain: 0.03 }, blowoff: { gain: 0.14 } } }, shift: { popChance: 0.08 } },
  'k_sedan_sports': { redline: 7200, cylinders: 6, fireFactor: 3, extras: { turbo: { spoolStart: 0.30, boostGain: 0.22, whistle: { gain: 0.05 }, blowoff: { gain: 0.24 } } }, shift: { popChance: 0.55 } },
  'rgs_suv': { redline: 6300, cylinders: 6, fireFactor: 3, shift: { popChance: 0.08 }, downshift: { popChance: 0.1 } },
  'lyricsz_jeep': { redline: 6000, gain: { base: 0.036 }, shift: { popChance: 0.15 } },
  // ev_whine
  'ev': { extras: { ev: { toneHi: 2600 } } },
  'rgs_van': { extras: { ev: { toneLo: 110, toneHi: 1700, avasGain: 0.06 } }, gain: { base: 0.024, speed: 0.044 } },
  // diesel_heavy
  'k_tractor': { redline: 2300, cylinders: 4, fireFactor: 2, gearCount: 4, filter: { rpmSpan: 850 }, gain: { base: 0.05 }, shift: { cut: 0.32 }, downshift: { blipHi: 70 }, extras: { diesel: { clatterGain: 0.30, clatterFreq: 1050 } } },
  'rgs_truck': { redline: 2100, cylinders: 6, gearCount: 12, filter: { rpmSpan: 900 }, gain: { base: 0.052 }, shift: { cut: 0.30 }, extras: { diesel: { clatterGain: 0.24, airBrake: { gain: 0.40, dur: 1.0 } } } },
  'k_truck': { redline: 2600, gearCount: 8, filter: { rpmSpan: 1100 }, gain: { base: 0.05 }, shift: { cut: 0.28 }, extras: { diesel: { airBrake: { gain: 0.38 } } } },
  'rgs_bus': { redline: 2400, gearCount: 6, filter: { rpmSpan: 1000 }, gain: { base: 0.048 }, shift: { cut: 0.30 }, extras: { diesel: { airBrake: { gain: 0.42, dur: 1.05 } } } },
  'k_firetruck': { redline: 2600, gain: { base: 0.055 }, extras: { diesel: { airBrake: { gain: 0.42 } } } },
  'rgs_firetruck': { redline: 2600, gain: { base: 0.055 }, extras: { diesel: { airBrake: { gain: 0.42 } } } },
  'k_garbage_truck': { redline: 2500, extras: { diesel: { airBrake: { gain: 0.42, dur: 1.0 } } } },
  'k_suv': { redline: 3600, cylinders: 6, gain: { base: 0.050 }, filter: { rpmSpan: 1400 }, extras: { diesel: { clatterGain: 0.26 } } },
  'k_ambulance': { redline: 3600, cylinders: 6, gain: { base: 0.044 } },
  'rgs_ambulance': { redline: 3600, gain: { base: 0.042 } },
  'k_delivery': { redline: 3600, cylinders: 4, fireFactor: 2, gain: { base: 0.038 }, extras: { diesel: { clatterGain: 0.18 } } },
};

// ------------------------------------------------------------------ lookup helpers
export function getProfile(profileId) {
  return AUDIO_PROFILES[profileId] || null;
}

// 미등록 carId 휴리스틱(미래 차종 추가 시 안전 폴백)
export function inferProfileId(carId) {
  const id = String(carId || '').toLowerCase();
  if (/(race|f1|supercar|hyper|gto|centenario|ferrari|lambo)/.test(id)) return 'v10_v12';
  if (/(muscle|pickup|police|taxi|limo)/.test(id)) return 'v8_muscle';
  if (/(bus|truck|fire|ambulance|garbage|tractor|diesel|snowplow)/.test(id)) return 'diesel_heavy';
  if (/(^ev$|_ev|electric|volt|cyber)/.test(id)) return 'ev_whine';
  if (/(911|coupe|flat6|boxer)/.test(id)) return 'flat6';
  return DEFAULT_PROFILE_ID;
}

// 48종 전 차종 ID → 프로파일 (병합된 사본). 반환 객체에 profileId, carId, mapped 포함.
export function getAudioProfile(carId) {
  const key = String(carId);
  // V4.15: 게이트된 차량은 12 엔진 계열(실녹음 배기음 샘플과 같은 계열)의 합성 베이스 + 차종 미세 튜닝을 쓴다
  if (isV415Applied(key)) {
    const fid = CAR_ENGINE_V415[key]; const fam = ENGINE_FAMILIES[fid];
    if (fam && fam.synth && AUDIO_PROFILES[fam.synth]) {
      const base = AUDIO_PROFILES[fam.synth];
      const tw = CAR_ENGINE_TWEAK_V415[key] || null;
      const prof = tw ? deepMerge(clone(base), tw) : clone(base);
      prof.carId = key; prof.profileId = fam.synth; prof.familyId = fid; prof.mapped = true; prof.defaultExhaust = 'sport';
      return prof;
    }
  }
  const mapped = Object.prototype.hasOwnProperty.call(CAR_AUDIO_MAP, key);
  const profileId = mapped ? CAR_AUDIO_MAP[key] : inferProfileId(key);
  const base = AUDIO_PROFILES[profileId] || AUDIO_PROFILES[DEFAULT_PROFILE_ID];
  const tweak = mapped ? CAR_AUDIO_TWEAKS[key] : null;
  const prof = tweak ? deepMerge(clone(base), tweak) : clone(base);
  prof.carId = key;
  prof.profileId = profileId;
  prof.mapped = mapped;
  prof.defaultExhaust = 'sport';
  return prof;
}

export function listCarsByProfile(profileId) {
  return Object.keys(CAR_AUDIO_MAP).filter((id) => CAR_AUDIO_MAP[id] === profileId);
}

// ------------------------------------------------------------------ pure synth-parameter generator
// state: { rpm 0..1.15, throttle 0..1, nitro 0..1, gear, speedNorm 0..1.2, braking 0..1, exhaust 'stock'|'sport'|'track' }
export function getEngineSynthParams(carId, state = {}) {
  const prof = getAudioProfile(carId);
  const st = state || {};
  const rpm = clamp(num(st.rpm, 0), 0, 1.15);
  const throttle = clamp(num(st.throttle, 0), 0, 1);
  const nitro = clamp(num(st.nitro, 0), 0, 1);
  const speedNorm = clamp(num(st.speedNorm, 0), 0, 1.2);
  const braking = clamp(num(st.braking, 0), 0, 1);
  const gear = num(st.gear, 1);
  const exMode = EXHAUST_MODES[st.exhaust] ? st.exhaust : 'sport';
  const ex = EXHAUST_MODES[exMode];
  const loud = ex.loud, bright = ex.bright;

  if (prof.id === 'ev_whine') {
    const e = prof.extras.ev;
    const sn = clamp(speedNorm, 0, 1);
    const toneHz = e.toneLo + (e.toneHi - e.toneLo) * sn;
    const oscs = prof.osc.map((o) => ({
      type: o.type,
      freq: clamp(toneHz * o.ratio, 8, 12000),
      gain: o.gain * (0.88 + 0.12 * throttle),
      detune: o.detune || 0,
    }));
    const masterGain = Math.max(0.0005, (prof.gain.base + prof.gain.throttle * throttle + prof.gain.speed * sn + prof.gain.nitro * nitro + 0.014 * braking * e.regenGain) * loud);
    const lpFreq = clamp((e.lpBase + sn * e.lpSpan + throttle * 400) * bright, 200, 16000);
    const avasAmt = clamp(1 - sn / e.avasMaxSpeed, 0, 1);
    return {
      profileId: prof.id, carId: prof.carId, kind: 'ev',
      rpm, throttle, nitro, speedNorm: sn, braking, gear, exhaust: exMode,
      engineRpm: 0, firingHz: 0, oscs,
      lowpass: { freq: lpFreq, q: e.lpQ },
      body: { freq: 0, q: 1, gain: 0 },
      howl: { freq: 0, q: 1, gain: 0 },
      air: { freq: 0, q: 1, gain: 0 },
      lpGain: masterGain, masterGain,
      idleLope: { depth: 0, hz: 0 },
      turbo: null,
      ev: {
        toneHz,
        avasGain: e.avasGain * avasAmt,
        avasHz: e.avasLo + (e.avasHi - e.avasLo) * sn,
        regen: braking * e.regenGain,
      },
      diesel: null, burble: null,
      shift: { enabled: false, cut: 0, cutDrop: 1, popChance: 0, popGain: 0 },
    };
  }

  const engineRpm = prof.idleRpm + rpm * (prof.redline - prof.idleRpm);
  const firingHz = clamp((engineRpm / 60) * prof.fireFactor, 10, 4000);
  const oscs = prof.osc.map((o) => ({
    type: o.type,
    freq: clamp(firingHz * o.ratio, 8, 12000),
    gain: o.gain * (0.85 + 0.15 * throttle),
    detune: o.detune || 0,
  }));
  const masterGain = Math.max(0.0005, (prof.gain.base + prof.gain.throttle * throttle + prof.gain.rpm * rpm + prof.gain.nitro * nitro) * loud);
  const lpFreq = clamp((prof.filter.base + rpm * prof.filter.rpmSpan + throttle * prof.filter.throttle + nitro * prof.filter.nitro) * bright, 90, 16000);
  const bodyFreq = clamp(prof.body.freq * (0.8 + 0.4 * rpm), 40, 1200);
  const bodyGain = masterGain * prof.body.gain * 2.0 * (0.7 + 0.3 * Math.min(1, rpm + 0.2));
  const howlFreq = clamp(prof.howl.freq * (0.75 + 0.5 * rpm), 120, 6000);
  const howlGain = masterGain * prof.howl.gain * 1.5 * (0.30 + 0.70 * Math.min(1, rpm * 1.15)) * (0.75 + 0.25 * throttle);
  const airFreq = clamp(prof.air.freq * (0.8 + 0.5 * rpm), 200, 8000);
  const airGain = prof.air.gain * (0.35 + 0.65 * throttle) * (0.35 + 0.65 * Math.min(1, rpm)) * loud;

  let turbo = null;
  if (prof.extras && prof.extras.turbo) {
    const t = prof.extras.turbo;
    const spool = clamp((rpm - t.spoolStart) / t.spoolSpan, 0, 1) * clamp(throttle / Math.max(0.01, t.boostThrottle), 0, 1);
    turbo = {
      boost: spool,
      whistleHz: t.whistle.lo + (t.whistle.hi - t.whistle.lo) * spool,
      whistleGain: t.whistle.gain * spool * loud,
      boostGain: t.boostGain * spool * loud,
    };
  }
  let diesel = null;
  if (prof.extras && prof.extras.diesel) {
    const d = prof.extras.diesel;
    diesel = {
      clatterGain: d.clatterGain * (0.55 + 0.45 * (1 - Math.min(1, rpm))) * loud,
      clatterFreq: d.clatterFreq * (0.85 + 0.30 * Math.min(1, rpm)),
      clatterQ: d.clatterQ,
      clatterHz: Math.max(4, firingHz * 0.5),
    };
  }
  let burble = null;
  if (prof.extras && prof.extras.burble) {
    const b = prof.extras.burble;
    const amt = clamp(1 - rpm / b.maxRpm, 0, 1);
    burble = { depth: b.depth * amt, hz: b.hz };
  }

  return {
    profileId: prof.id, carId: prof.carId, kind: 'combustion',
    rpm, throttle, nitro, speedNorm, braking, gear, exhaust: exMode,
    engineRpm, firingHz, oscs,
    lowpass: { freq: lpFreq, q: prof.filter.q },
    body: { freq: bodyFreq, q: prof.body.q, gain: bodyGain },
    howl: { freq: howlFreq, q: prof.howl.q, gain: howlGain },
    air: { freq: airFreq, q: prof.air.q, gain: airGain },
    lpGain: masterGain, masterGain,
    idleLope: { depth: prof.idleLope.depth, hz: prof.idleLope.hz },
    turbo, ev: null, diesel, burble,
    shift: { enabled: !!prof.shift.enabled, cut: prof.shift.cut, cutDrop: prof.shift.cutDrop, popChance: prof.shift.popChance, popGain: prof.shift.popGain },
  };
}

// ------------------------------------------------------------------ Web Audio noise buffer (ctx별 1회 캐시, 결정적 LCG)
const _noiseCache = new WeakMap();
function getNoiseBuffer(ctx) {
  let entry = _noiseCache.get(ctx);
  if (entry) return entry;
  const len = Math.floor(ctx.sampleRate * 2);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let s = 123456789;
  for (let i = 0; i < len; i++) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    d[i] = (s / 2147483648) - 1;
  }
  _noiseCache.set(ctx, buf);
  return buf;
}

// ------------------------------------------------------------------ live voice: real Web Audio node graph
// createEngineVoice(ctx, destination, carId, { volume, rng }) → voice
//   voice.update(state, dt)  — 매 프레임 호출. 기어가 바뀌면 자동으로 shift/downshift, 터보 리프트오프 → blowoff,
//                              디젤 정차 직전 → airBrake 를 스스로 트리거한다.
//   voice.shift(up, sport) / downshift(sport) / pop(intensity[, count]) / blowoff(intensity) / airBrake(intensity)
//   voice.dispose()
export function createEngineVoice(ctx, destination, carId, options = {}) {
  const prof = getAudioProfile(carId);
  const rng = typeof options.rng === 'function' ? options.rng : Math.random;
  const volume = num(options.volume, 1);

  const out = ctx.createGain();
  out.gain.value = volume;
  out.connect(destination);

  // osc bank → pre (mix)
  const pre = ctx.createGain();
  pre.gain.value = 1;
  const oscNodes = prof.osc.map((spec) => {
    const o = ctx.createOscillator();
    o.type = spec.type;
    o.frequency.value = 40;
    if (spec.detune) o.detune.value = spec.detune;
    const g = ctx.createGain();
    g.gain.value = spec.gain;
    o.connect(g); g.connect(pre); o.start();
    return { o, g, spec };
  });

  // lowpass main path
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass'; lp.frequency.value = 400; lp.Q.value = prof.filter.q;
  const lpGain = ctx.createGain(); lpGain.gain.value = 0.00001;
  pre.connect(lp); lp.connect(lpGain); lpGain.connect(out);

  // body resonance (chest thump)
  const bodyBP = ctx.createBiquadFilter();
  bodyBP.type = 'bandpass'; bodyBP.frequency.value = prof.body.freq || 220; bodyBP.Q.value = prof.body.q || 1.2;
  const bodyGain = ctx.createGain(); bodyGain.gain.value = 0.00001;
  pre.connect(bodyBP); bodyBP.connect(bodyGain); bodyGain.connect(out);

  // howl/scream resonance
  const howlBP = ctx.createBiquadFilter();
  howlBP.type = 'bandpass'; howlBP.frequency.value = prof.howl.freq || 1200; howlBP.Q.value = prof.howl.q || 4;
  const howlGain = ctx.createGain(); howlGain.gain.value = 0.00001;
  pre.connect(howlBP); howlBP.connect(howlGain); howlGain.connect(out);

  // air noise (intake/exhaust rush)
  const noiseBuf = getNoiseBuffer(ctx);
  const noiseSrc = ctx.createBufferSource();
  noiseSrc.buffer = noiseBuf; noiseSrc.loop = true;
  const airBP = ctx.createBiquadFilter();
  airBP.type = 'bandpass'; airBP.frequency.value = prof.air.freq || 1200; airBP.Q.value = prof.air.q || 0.9;
  const airGain = ctx.createGain(); airGain.gain.value = 0.00001;
  noiseSrc.connect(airBP); airBP.connect(airGain); airGain.connect(out);
  noiseSrc.start();

  // diesel clatter
  let clatterBP = null, clatterGain = null;
  if (prof.extras && prof.extras.diesel) {
    clatterBP = ctx.createBiquadFilter();
    clatterBP.type = 'bandpass'; clatterBP.frequency.value = prof.extras.diesel.clatterFreq; clatterBP.Q.value = prof.extras.diesel.clatterQ;
    clatterGain = ctx.createGain(); clatterGain.gain.value = 0.00001;
    noiseSrc.connect(clatterBP); clatterBP.connect(clatterGain); clatterGain.connect(out);
  }
  // turbo whistle
  let whistleOsc = null, whistleGain = null;
  if (prof.extras && prof.extras.turbo) {
    whistleOsc = ctx.createOscillator();
    whistleOsc.type = 'sine'; whistleOsc.frequency.value = prof.extras.turbo.whistle.lo;
    whistleGain = ctx.createGain(); whistleGain.gain.value = 0.00001;
    whistleOsc.connect(whistleGain); whistleGain.connect(out); whistleOsc.start();
  }
  // EV pedestrian warning (AVAS)
  let avasOsc = null, avasGain = null;
  if (prof.extras && prof.extras.ev) {
    avasOsc = ctx.createOscillator();
    avasOsc.type = 'sine'; avasOsc.frequency.value = prof.extras.ev.avasLo;
    avasGain = ctx.createGain(); avasGain.gain.value = 0.00001;
    avasOsc.connect(avasGain); avasGain.connect(out); avasOsc.start();
  }

  // ---- one-shot transient helpers ------------------------------------------------
  function burst(o) {
    if (voice.disposed) return;
    const t0 = ctx.currentTime + (o.when || 0);
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = o.type || 'bandpass';
    f.Q.value = o.q === undefined ? 1.2 : o.q;
    f.frequency.setValueAtTime(Math.max(20, o.f0), t0);
    if (o.f1 && o.f1 !== o.f0) f.frequency.exponentialRampToValueAtTime(Math.max(20, o.f1), t0 + (o.sweep || o.dur));
    const g = ctx.createGain();
    const peak = Math.max(0.0002, o.gain);
    const atk = Math.min(o.attack === undefined ? 0.006 : o.attack, o.dur * 0.5);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + Math.max(0.001, atk));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
    src.connect(f); f.connect(g); g.connect(out);
    src.start(t0, rng() * 1.5); src.stop(t0 + o.dur + 0.05);
  }

  function tone(o) {
    if (voice.disposed) return;
    const t0 = ctx.currentTime + (o.when || 0);
    const osc = ctx.createOscillator();
    osc.type = o.type || 'sawtooth';
    osc.frequency.setValueAtTime(Math.max(10, o.f0), t0);
    if (o.f1) osc.frequency.exponentialRampToValueAtTime(Math.max(10, o.f1), t0 + (o.mid || o.dur * 0.3));
    if (o.f2) osc.frequency.exponentialRampToValueAtTime(Math.max(10, o.f2), t0 + o.dur);
    let tail = osc;
    if (o.lp) {
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp;
      osc.connect(f); tail = f;
    }
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, o.gain), t0 + Math.min(o.attack || 0.02, o.dur * 0.5));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
    tail.connect(g); g.connect(out);
    osc.start(t0); osc.stop(t0 + o.dur + 0.03);
  }

  // ---- voice object ----------------------------------------------------------------
  const voice = {
    ctx, carId: prof.carId, profileId: prof.id, profile: prof,
    out,
    nodes: { pre, lp, lpGain, bodyBP, bodyGain, howlBP, howlGain, airBP, airGain, clatterBP, clatterGain, whistleOsc, whistleGain, avasOsc, avasGain, oscs: oscNodes, noiseSrc },
    t: 0, lastGear: null, prevThrottle: 0, prevBraking: 0, prevSpeedNorm: 0,
    cutUntil: -1, turboCharge: 0, lastAirBrake: -99,
    log: [], lastParams: null, disposed: false,
  };

  voice.setVolume = (v) => { out.gain.setTargetAtTime(Math.max(0, num(v, 1)), ctx.currentTime, 0.02); };

  voice.update = function update(state = {}, dt = 1 / 60) {
    if (voice.disposed) return voice.lastParams;
    const step = clamp(num(dt, 1 / 60), 0, 0.25);
    voice.t += step;
    const now = ctx.currentTime;
    // 하차 보행 중에는 엔진 보이스를 페이드아웃 (main.js audio.update 의 walking 플래그와 동일 규약)
    if (state && state.walking) {
      for (const g of [lpGain, bodyGain, howlGain, airGain]) g.gain.setTargetAtTime(0.00001, now, 0.08);
      if (whistleGain) whistleGain.gain.setTargetAtTime(0.00001, now, 0.08);
      if (clatterGain) clatterGain.gain.setTargetAtTime(0.00001, now, 0.08);
      if (avasGain) avasGain.gain.setTargetAtTime(0.00001, now, 0.08);
      voice.prevThrottle = 0; voice.prevBraking = 0; voice.prevSpeedNorm = 0;
      return voice.lastParams;
    }
    const p = getEngineSynthParams(carId, state);
    voice.lastParams = p;

    // auto gear-shift detection
    const gear = num(state.gear, null);
    if (gear !== null) {
      if (voice.lastGear !== null && gear !== voice.lastGear && prof.shift.enabled) {
        voice.shift(gear > voice.lastGear, state.shiftSport !== false, state);
      }
      voice.lastGear = gear;
    }

    // amplitude modulation: idle lope · V8 burble · shift cut dip
    let mod = 1;
    if (p.idleLope.depth > 0) mod *= 1 + p.idleLope.depth * Math.sin(2 * Math.PI * p.idleLope.hz * voice.t) * clamp(1 - p.rpm * 2, 0, 1);
    if (p.burble && p.burble.depth > 0) mod *= 1 + p.burble.depth * Math.sin(2 * Math.PI * p.burble.hz * voice.t);
    const cutting = voice.t < voice.cutUntil;
    if (cutting) mod *= prof.shift.cutDrop;

    for (let i = 0; i < oscNodes.length; i++) {
      const o = oscNodes[i], spec = p.oscs[i];
      if (!spec) continue;
      o.o.frequency.setTargetAtTime(spec.freq, now, 0.035);
      o.g.gain.setTargetAtTime(spec.gain * (cutting ? 0.55 : 1), now, 0.05);
    }
    lp.frequency.setTargetAtTime(p.lowpass.freq, now, 0.05);
    lpGain.gain.setTargetAtTime(Math.max(0.00001, p.lpGain * mod), now, 0.05);
    bodyBP.frequency.setTargetAtTime(p.body.freq || 200, now, 0.05);
    bodyGain.gain.setTargetAtTime(Math.max(0.00001, p.body.gain * mod), now, 0.05);
    howlBP.frequency.setTargetAtTime(p.howl.freq || 1200, now, 0.05);
    howlGain.gain.setTargetAtTime(Math.max(0.00001, p.howl.gain * mod), now, 0.05);
    airBP.frequency.setTargetAtTime(p.air.freq || 1200, now, 0.06);
    airGain.gain.setTargetAtTime(Math.max(0.00001, p.air.gain * (cutting ? 0.3 : 1)), now, 0.05);

    if (clatterBP && p.diesel) {
      clatterBP.frequency.setTargetAtTime(p.diesel.clatterFreq, now, 0.05);
      const am = 0.62 + 0.38 * Math.sin(2 * Math.PI * p.diesel.clatterHz * voice.t);
      clatterGain.gain.setTargetAtTime(Math.max(0.00001, p.diesel.clatterGain * am * (cutting ? 0.4 : 1)), now, 0.02);
    }

    if (whistleOsc && p.turbo) {
      whistleOsc.frequency.setTargetAtTime(p.turbo.whistleHz, now, 0.06);
      whistleGain.gain.setTargetAtTime(Math.max(0.00001, p.turbo.whistleGain), now, 0.08);
      // boost charge persists briefly so lift-off produces a blow-off "치익"
      voice.turboCharge = Math.max(p.turbo.boost, voice.turboCharge * Math.pow(0.35, step));
      const tcfg = prof.extras.turbo;
      if (voice.prevThrottle >= tcfg.boostThrottle && p.throttle <= 0.12 && voice.turboCharge >= 0.3) {
        voice.blowoff(voice.turboCharge);
        voice.turboCharge = 0;
      }
    }

    if (avasOsc && p.ev) {
      avasOsc.frequency.setTargetAtTime(p.ev.avasHz, now, 0.08);
      avasGain.gain.setTargetAtTime(Math.max(0.00001, p.ev.avasGain), now, 0.08);
    }

    // diesel air brake: trigger when braking into a stop from motion
    if (p.diesel && prof.extras.diesel.airBrake) {
      const ab = prof.extras.diesel.airBrake;
      const stopping = p.speedNorm <= ab.maxSpeedNorm && p.braking >= ab.minBrake;
      const wasMoving = voice.prevSpeedNorm > ab.maxSpeedNorm || voice.prevBraking < ab.minBrake;
      if (stopping && wasMoving && voice.t - voice.lastAirBrake >= ab.cooldown) voice.airBrake(1);
    }

    voice.prevThrottle = p.throttle;
    voice.prevBraking = p.braking;
    voice.prevSpeedNorm = p.speedNorm;
    return p;
  };

  voice.shift = function shift(up = true, sport = true) {
    if (!prof.shift.enabled) return false;
    voice.log.push({ e: 'shift', up: !!up, sport: !!sport, t: +voice.t.toFixed(3) });
    voice.cutUntil = voice.t + prof.shift.cut;
    const cg = prof.shift.crackGain === undefined ? 0.3 : prof.shift.crackGain;
    burst({ f0: sport ? 2200 : 1100, f1: sport ? 380 : 260, dur: sport ? 0.16 : 0.11, sweep: 0.09, gain: (sport ? cg : cg * 0.5) * (0.75 + 0.25 * rng()), q: sport ? 2.2 : 1.1 });
    tone({ type: 'square', f0: sport ? 110 : 84, f1: 48, dur: 0.10, gain: sport ? 0.08 : 0.045 });
    if (up && rng() < prof.shift.popChance * (sport ? 1 : 0.35)) voice.pop(prof.shift.popGain * (0.7 + 0.5 * rng()));
    return true;
  };

  voice.downshift = function downshift(sport = true) {
    if (!prof.shift.enabled) return false;
    voice.log.push({ e: 'downshift', sport: !!sport, t: +voice.t.toFixed(3) });
    const d = prof.downshift;
    tone({
      type: 'sawtooth', f0: d.blipLo || 70, f1: sport ? (d.blipHi || 190) : 130, f2: 90,
      dur: d.blipDur || 0.22, gain: sport ? (d.blipGain || 0.15) : (d.blipGain || 0.15) * 0.45, lp: sport ? (d.blipLp || 1400) : 800,
    });
    if (rng() < d.popChance * (sport ? 1 : 0.5)) {
      const n = d.popMin + Math.floor(rng() * (d.popMax - d.popMin + 1));
      voice.pop(d.popGain * (0.75 + 0.35 * rng()), n);
    }
    return true;
  };

  voice.pop = function pop(intensity = 1, count = null) {
    if (prof.id === 'ev_whine') return false;
    const pop = prof.pop;
    const n = count != null ? Math.max(1, Math.floor(count)) : 1 + Math.floor(rng() * 2);
    voice.log.push({ e: 'pop', intensity: +(+intensity).toFixed(2), n, t: +voice.t.toFixed(3) });
    for (let i = 0; i < n; i++) {
      const when = i * (0.035 + rng() * 0.05);
      burst({
        when,
        f0: pop.freq + rng() * pop.freqSpread,
        dur: pop.decay + rng() * 0.04,
        gain: 0.16 * intensity + rng() * 0.1,
        q: pop.q,
        attack: 0.004,
      });
    }
    return true;
  };

  voice.blowoff = function blowoff(intensity = 1) {
    const b = prof.extras && prof.extras.turbo ? prof.extras.turbo.blowoff : null;
    if (!b) return false;
    voice.log.push({ e: 'blowoff', intensity: +(+intensity).toFixed(2), t: +voice.t.toFixed(3) });
    burst({ f0: b.from, f1: b.to, dur: b.dur, sweep: b.dur * 0.55, gain: b.gain * (0.55 + 0.45 * (+intensity)), q: b.q, attack: 0.02 });
    // high-boost flutter: two short stutters
    if (intensity > 0.65) {
      burst({ when: 0.06, f0: b.from * 0.9, f1: b.to * 1.2, dur: b.dur * 0.35, gain: b.gain * 0.4, q: b.q, attack: 0.01 });
      burst({ when: 0.15, f0: b.from * 0.8, f1: b.to * 1.1, dur: b.dur * 0.30, gain: b.gain * 0.3, q: b.q, attack: 0.01 });
    }
    return true;
  };

  voice.airBrake = function airBrake(intensity = 1) {
    const ab = prof.extras && prof.extras.diesel ? prof.extras.diesel.airBrake : null;
    if (!ab) return false;
    voice.lastAirBrake = voice.t;
    voice.log.push({ e: 'airBrake', intensity: +(+intensity).toFixed(2), t: +voice.t.toFixed(3) });
    burst({ type: 'highpass', f0: ab.freq, f1: ab.freq * 0.8, dur: ab.dur, gain: ab.gain * (0.6 + 0.4 * (+intensity)), q: ab.q, attack: 0.015 });
    burst({ f0: ab.freq * 1.2, f1: ab.freq * 0.55, dur: ab.dur * 0.7, sweep: ab.dur * 0.4, gain: ab.gain * 0.5, q: 0.8, when: 0.02, attack: 0.02 });
    return true;
  };

  voice.dispose = function dispose() {
    if (voice.disposed) return;
    voice.disposed = true;
    try { for (const { o } of oscNodes) o.stop(); } catch (e) { /* already stopped */ }
    try { noiseSrc.stop(); } catch (e) { /* noop */ }
    try { if (whistleOsc) whistleOsc.stop(); } catch (e) { /* noop */ }
    try { if (avasOsc) avasOsc.stop(); } catch (e) { /* noop */ }
    try { out.disconnect(); } catch (e) { /* noop */ }
    voice.log.push({ e: 'dispose', t: +voice.t.toFixed(3) });
  };

  return voice;
}

// ------------------------------------------------------------------ summary (UI/hud 용)
export function getProfileSummary(carId) {
  const p = getAudioProfile(carId);
  return {
    carId: p.carId, profileId: p.profileId, name: p.name, nameEn: p.nameEn, desc: p.desc,
    cylinders: p.cylinders, layout: p.layout, redline: p.redline, gearCount: p.gearCount,
    isEV: p.profileId === 'ev_whine', hasTurbo: !!(p.extras && p.extras.turbo),
    hasAirBrake: !!(p.extras && p.extras.diesel && p.extras.diesel.airBrake), mapped: p.mapped,
  };
}
