// SNOW DRIFT 3D — V4.6 / V4.3 STAGING MODULE (standalone ES module, zero dependencies)
// carwash_dyno.js — 셀프 세차장 상태 머신 + 정비소 다이노(마력 측정기)
//
//   [세차장 — V4.6]
//     · 주행 거리·노면(아스팔트/젖은/눈/그래블)·날씨로 먼지(dust)·흙탕물(mud) 오염도(0~100%) 누적
//     · 5단계 상태 머신: ① 고압수 프리워시 → ② 폼건 거품 → ③ 브러시·미트 → ④ 고압수 헹굼 → ⑤ 에어 건조
//       (단계별 소요 시간, 물 L/s · 거품 L/s 소비, 물탱크 240L · 거품통 18L, 단계별 코인 요금)
//     · 거품 없이 브러시질하면 잔기스(scratch) 누적 → 광택 하락, 건조 부족 → 물자국(spots)
//     · gloss = 100 - dust*0.55 - mud*0.65 - scratch*1.8 - spots*0.6, 결과 등급 S/A/B/C
//     · renderCarWashScene(canvas, session) — 차체 위 먼지·거품·물기·광택을 실제 상태값으로 캔버스 렌더
//
//   [다이노 — V4.3]
//     · 48차종 엔진 DB(피크 마력·토크·레드라인·토크 피크 RPM·구동방식·흡기·중량)
//     · 흡기 형식별 실제 토크 곡선(NA / turbo / twin-turbo / supercharged / diesel / EV)을 1,000 rpm ~ 레드라인
//     · tuning_profiles.js 의 effective 배수와 연동: powerMul = tuning.accel x tuning.weight^0.75 x octanePowerMul,
//       질량 = baseMass x tuning.weight → 7단 기어비·최종감속·드라이브트레인 손실·공력·구름저항으로
//       0-100 km/h · 1/4마일(400m) ET/통과속도 · 최고속도를 수치 적분으로 추정
//     · renderDynoGraph(canvas, { primary, compare }) — 토크/마력 곡선 캔버스 그래프(피크 마커·비교 오버레이)
//
//   스테이징 전용. 통합 시 src/carwash_dyno.js 로 복사만 하면 된다(import 없음).

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const r2 = (v) => Math.round(v * 100) / 100;
const r3 = (v) => Math.round(v * 1000) / 1000;
const r4 = (v) => Math.round(v * 10000) / 10000;

// =====================================================================================
// PART A — SELF CAR WASH (V4.6)
// =====================================================================================

// 노면·날씨별 1 km 주행당 오염 증가율(%p)
export const DIRT_RATES = {
  asphalt: { dust: 0.22, mud: 0.00 },   // 마른 아스팔트: 로드 필름(먼지)만
  wet: { dust: 0.16, mud: 0.06 },       // 젖은 노면: 물튀김 슬러지
  snow: { dust: 0.10, mud: 0.55 },      // 눈·슬러시: 흙탕물이 지배적
  gravel: { dust: 0.50, mud: 0.95 },    // 그래블·비포장: 먼지+흙탕물 최악
};
export const WEATHER_DIRT_MUL = {
  clear: { dust: 1.0, mud: 1.0 },
  rain: { dust: 0.6, mud: 0.8 },        // 비는 먼지를 씻어내고 슬러지를 조금 남긴다
  snowstorm: { dust: 0.8, mud: 1.4 },
};

export const WASH_TANKS = { waterL: 240, foamL: 18 };
export const WASH_REFILL_COIN = { water: 9000, foam: 7000 };
export const WASH_GRADES = ['S', 'A', 'B', 'C'];

export const WASH_STAGES = [
  {
    id: 'prewash', order: 1, name: '고압수 프리워시', nameEn: 'HIGH-PRESSURE PRE-WASH', duration: 6,
    waterLps: 3.8, foamLps: 0, coin: 7000, removeDust: 0.55, removeMud: 0.35,
    desc: '고압수로 느슨한 먼지와 흙탕물을 불려 떼어낸다.',
  },
  {
    id: 'foam', order: 2, name: '폼건 거품', nameEn: 'SNOW FOAM CANNON', duration: 8,
    waterLps: 0.4, foamLps: 0.9, coin: 15000, foamGain: 100,
    desc: '폼 커튼이 오염 입자를 감싸 도장면에서 분리시킨다.',
  },
  {
    id: 'brush', order: 3, name: '브러시 · 미트', nameEn: 'BRUSH & MITT', duration: 10,
    waterLps: 1.2, foamLps: 0, coin: 11000, removeDirt: 0.88, scrub: true, foamUse: 0.35,
    desc: '거품 위를 부드럽게 밀어 남은 오염을 제거. 거품이 부족하면 잔기스가 생긴다.',
  },
  {
    id: 'rinse', order: 4, name: '고압수 헹굼', nameEn: 'HIGH-PRESSURE RINSE', duration: 5,
    waterLps: 4.2, foamLps: 0, coin: 8000, foamRemove: 1.0, removeDust: 0.50, removeMud: 0.40,
    desc: '거품과 남은 오염을 씻어내고 물막을 만든다.',
  },
  {
    id: 'dry', order: 5, name: '에어 건조', nameEn: 'AIR DRY', duration: 4,
    waterLps: 0, foamLps: 0, coin: 6000,
    desc: '고압 에어로 물기를 날려 물자국 없는 광택을 살린다.',
  },
];
export const WASH_STAGE_IDS = WASH_STAGES.map((s) => s.id);
export const WASH_TOTAL_COIN = WASH_STAGES.reduce((s, x) => s + x.coin, 0);        // 47,000
export const WASH_TOTAL_WATER_L = r2(WASH_STAGES.reduce((s, x) => s + x.waterLps * x.duration, 0)); // 59 L
export const WASH_TOTAL_FOAM_L = r2(WASH_STAGES.reduce((s, x) => s + x.foamLps * x.duration, 0));  // 7.2 L
export const WASH_SCRATCH_FOAM_MIN = 35;   // 브러시 단계에서 이 밀도 미만이면 잔기스 발생

export function getWashStage(idOrIndex) {
  if (typeof idOrIndex === 'number') return WASH_STAGES[clamp(idOrIndex, 0, WASH_STAGES.length - 1)];
  return WASH_STAGES.find((s) => s.id === idOrIndex) || WASH_STAGES[0];
}

// 오염 상태 객체 { dust, mud, scratch, spots } 각 0~100
export function createWashState(init = {}) {
  return {
    dust: clamp(Number(init.dust) || 0, 0, 100),
    mud: clamp(Number(init.mud) || 0, 0, 100),
    scratch: clamp(Number(init.scratch) || 0, 0, 100),
    spots: clamp(Number(init.spots) || 0, 0, 100),
  };
}
export function totalDirt(obj) { return clamp((Number(obj.dust) || 0) + (Number(obj.mud) || 0), 0, 100); }
export function computeGloss(obj) {
  const g = 100 - (Number(obj.dust) || 0) * 0.55 - (Number(obj.mud) || 0) * 0.65 - (Number(obj.scratch) || 0) * 1.8 - (Number(obj.spots) || 0) * 0.6;
  return r2(clamp(g, 0, 100));
}

// 주행 오염 누적(가변 변이). drive = { km, surface, speedKmh, weather }
export function accumulateDirt(state, drive = {}) {
  const km = Math.max(0, Number(drive.km) || 0);
  const surface = Object.prototype.hasOwnProperty.call(DIRT_RATES, drive.surface) ? drive.surface : 'asphalt';
  const rate = DIRT_RATES[surface];
  const speedKmh = Math.max(0, Number(drive.speedKmh) || 0);
  const speedFactor = 0.55 + 0.45 * Math.min(1, speedKmh / 100);   // 빠를수록 물튀김·먼지 부착 ↑
  const wm = WEATHER_DIRT_MUL[drive.weather] || WEATHER_DIRT_MUL.clear;
  const dustAdd = rate.dust * km * speedFactor * wm.dust;
  const mudAdd = rate.mud * km * speedFactor * wm.mud;
  state.dust = clamp((state.dust || 0) + dustAdd, 0, 100);
  state.mud = clamp((state.mud || 0) + mudAdd, 0, 100);
  return { dirt: totalDirt(state), dust: r2(state.dust), mud: r2(state.mud), addedDust: r2(dustAdd), addedMud: r2(mudAdd), gloss: computeGloss(state) };
}

// 세차 세션 생성 — washState(또는 {dust,mud})를 복사해 세션에서 진행. 원본은 finish 시 applySessionToWashState.
export function createWashSession(washState, opts = {}) {
  const ws = washState && typeof washState === 'object' ? washState : {};
  const dust = clamp(Number(ws.dust) || 0, 0, 100);
  const mud = clamp(Number(ws.mud) || 0, 0, 100);
  const scratch = clamp(Number(ws.scratch) || 0, 0, 100);
  const spots = clamp(Number(ws.spots) || 0, 0, 100);
  return {
    stageIndex: 0, stageId: WASH_STAGES[0].id, t: 0, running: false, finished: false,
    dust, mud, scratch, spots, foam: 0, wetness: 0,
    dustBefore: dust, mudBefore: mud, dirtBefore: totalDirt({ dust, mud }), glossBefore: computeGloss({ dust, mud, scratch, spots }),
    scratchBefore: scratch, spotsBefore: spots,
    waterLeft: Number.isFinite(opts.waterL) ? opts.waterL : WASH_TANKS.waterL,
    foamLeft: Number.isFinite(opts.foamL) ? opts.foamL : WASH_TANKS.foamL,
    waterUsed: 0, foamUsed: 0, coins: 0, wallet: Number.isFinite(opts.coins) ? opts.coins : null,
    stagesDone: [], events: [], brushedDry: false, drySpotsAdded: 0,
  };
}

export function getWashProgress(session) {
  const total = WASH_STAGES.length;
  const stage = WASH_STAGES[Math.min(session.stageIndex, total - 1)];
  const stageProgress = session.finished ? 1 : (session.running ? clamp(session.t / stage.duration, 0, 1) : 0);
  const overall = session.finished ? 1 : clamp((session.stageIndex + stageProgress) / total, 0, 1);
  return {
    stageIndex: session.stageIndex, stageId: session.finished ? 'done' : stage.id, stageName: session.finished ? '세차 완료' : stage.name,
    stageProgress: r4(stageProgress), overall: r4(overall), finished: session.finished,
    dirt: totalDirt(session), foam: r2(session.foam), wetness: r2(session.wetness), gloss: computeGloss(session),
  };
}

// 단계 시작 — 순서 강제, 코인/물/거품 확인 후 차감. wallet(숫자)을 넘기면 코인도 차감한다.
export function startWashStage(session, wallet) {
  if (session.finished) return { ok: false, reason: 'finished', stageId: null };
  if (session.running) return { ok: false, reason: 'running', stageId: WASH_STAGES[session.stageIndex].id };
  const stage = WASH_STAGES[session.stageIndex];
  const waterNeed = r2(stage.waterLps * stage.duration);
  const foamNeed = r2(stage.foamLps * stage.duration);
  if (session.waterLeft + 1e-6 < waterNeed) return { ok: false, reason: 'water', need: waterNeed, have: r2(session.waterLeft), stageId: stage.id };
  if (session.foamLeft + 1e-6 < foamNeed) return { ok: false, reason: 'foam', need: foamNeed, have: r2(session.foamLeft), stageId: stage.id };
  let coinsLeft = Number.isFinite(wallet) ? wallet : session.wallet;
  if (Number.isFinite(coinsLeft) && coinsLeft < stage.coin) return { ok: false, reason: 'coins', need: stage.coin, have: coinsLeft, stageId: stage.id };
  if (Number.isFinite(coinsLeft)) { coinsLeft = r3(coinsLeft - stage.coin); session.wallet = coinsLeft; }
  session.coins = r3(session.coins + stage.coin);
  session.t = 0; session.running = true; session.stageId = stage.id;
  session.snap = { dust: session.dust, mud: session.mud, foam: session.foam, wetness: session.wetness, scratch: session.scratch, spots: session.spots };
  session.events.push({ type: 'stage_start', stageId: stage.id, coin: stage.coin });
  return { ok: true, stageId: stage.id, stageName: stage.name, coin: stage.coin, coinsLeft: Number.isFinite(coinsLeft) ? coinsLeft : null, waterLeft: r2(session.waterLeft), foamLeft: r2(session.foamLeft) };
}

// 세차 단계 진행(가변 변이).
//   dt = 경과 시간(초), coverage 0..1 = 손이 닿는 정도(세척 품질). 단계 진행(시간)은 dt 대로 흐르고,
//   coverage 가 낮으면 같은 시간에 덜 닦인다 → 거품/오염이 남고, 브러시 잔기스·건조 물자국으로 이어진다.
export function advanceWash(session, dt, opts = {}) {
  if (session.finished) return { ok: false, reason: 'finished', events: [] };
  if (!session.running) return { ok: false, reason: 'not_running', events: [] };
  const stage = WASH_STAGES[session.stageIndex];
  const coverage = clamp(Number.isFinite(opts.coverage) ? opts.coverage : 1, 0, 1);
  const step = Math.min(Math.max(0, dt), stage.duration - session.t);
  if (step <= 0) return { ok: false, reason: 'no_step', events: [] };
  const f = step / stage.duration;                       // 이번 스텝의 시간 비율
  const eff = f * coverage;                              // 이번 스텝의 실제 세척 비율
  const tBefore = session.t;
  const fracBefore = tBefore / stage.duration;
  const fracAfter = (tBefore + step) / stage.duration;
  const snap = session.snap || { dust: session.dust, mud: session.mud, foam: session.foam, wetness: session.wetness, scratch: session.scratch, spots: session.spots };
  const events = [];

  // 물/거품 탱크 소비
  const waterUse = stage.waterLps * step;
  const foamUse = stage.foamLps * step;
  session.waterLeft = Math.max(0, session.waterLeft - waterUse);
  session.foamLeft = Math.max(0, session.foamLeft - foamUse);
  session.waterUsed = r3(session.waterUsed + waterUse);
  session.foamUsed = r3(session.foamUsed + foamUse);

  if (stage.id === 'prewash') {
    session.dust = snap.dust * (1 - stage.removeDust * fracBefore * coverage - stage.removeDust * eff);
    session.mud = snap.mud * (1 - stage.removeMud * fracBefore * coverage - stage.removeMud * eff);
    session.wetness = Math.max(session.wetness, 40 * fracAfter);
  } else if (stage.id === 'foam') {
    session.foam = Math.min(100, snap.foam + stage.foamGain * fracBefore * coverage + stage.foamGain * eff);
    session.wetness = Math.max(session.wetness, 55 * fracAfter);
  } else if (stage.id === 'brush') {
    const foamNow = snap.foam * (1 - stage.foamUse * fracBefore);         // 이번 스텝 직전 거품 밀도
    const foamFactor = 0.35 + 0.65 * Math.min(1, foamNow / 60);
    session.dust = snap.dust * (1 - stage.removeDirt * fracBefore * coverage * foamFactor - stage.removeDirt * eff * foamFactor);
    session.mud = snap.mud * (1 - (stage.removeDirt - 0.03) * fracBefore * coverage * foamFactor - (stage.removeDirt - 0.03) * eff * foamFactor);
    session.foam = Math.max(0, snap.foam * (1 - stage.foamUse * fracBefore - stage.foamUse * f));
    if (foamNow < WASH_SCRATCH_FOAM_MIN) {
      const deficit = (WASH_SCRATCH_FOAM_MIN - foamNow) / WASH_SCRATCH_FOAM_MIN;
      const scratchAdd = deficit * 8 * f * coverage;      // 거품 0 이면 브러시 1회전에 +8%
      session.scratch = clamp(session.scratch + scratchAdd, 0, 100);
      if (!session.brushedDry) { session.brushedDry = true; session.events.push({ type: 'scratch', stageId: 'brush', foam: r2(foamNow), scratchAdded: r3(scratchAdd) }); events.push({ type: 'scratch', foam: r2(foamNow) }); }
      session.events.push({ type: 'scratch_tick', scratch: r3(session.scratch) });
    }
    session.wetness = Math.max(session.wetness, 45);
  } else if (stage.id === 'rinse') {
    session.foam = Math.max(0, snap.foam * (1 - stage.foamRemove * fracBefore * coverage - stage.foamRemove * eff));
    session.dust = snap.dust * (1 - stage.removeDust * fracBefore * coverage - stage.removeDust * eff);
    session.mud = snap.mud * (1 - stage.removeMud * fracBefore * coverage - stage.removeMud * eff);
    session.wetness = snap.wetness + (100 - snap.wetness) * fracAfter;
  } else if (stage.id === 'dry') {
    session.wetness = snap.wetness * (1 - fracAfter);
  }

  session.t = r4(session.t + step);
  let completed = false;
  if (session.t >= stage.duration - 1e-6) {
    completed = true;
    session.t = stage.duration;
    // 건조 단계 종료: 남은 물기 + 덜 헹궈진 거품·오염이 있으면 물자국
    if (stage.id === 'dry') {
      const residual = session.wetness + session.foam * 0.5 + totalDirt(session) * 0.5;
      if (residual > 3) {
        const add = residual * 0.5;
        session.spots = clamp(session.spots + add, 0, 100);
        session.drySpotsAdded = r3(session.drySpotsAdded + add);
        session.events.push({ type: 'spots', residual: r2(residual), spotsAdded: r3(add) });
        events.push({ type: 'spots', spotsAdded: r3(add) });
      }
      session.wetness = 0;
    }
    session.stagesDone.push(stage.id);
    session.events.push({ type: 'stage_complete', stageId: stage.id, name: stage.name });
    events.push({ type: 'stage_complete', stageId: stage.id });
    session.stageIndex += 1;
    session.running = false; session.t = 0;
    if (session.stageIndex >= WASH_STAGES.length) {
      session.finished = true;
      session.stageId = 'done';
      session.events.push({ type: 'done' });
      events.push({ type: 'done' });
    } else {
      session.stageId = WASH_STAGES[session.stageIndex].id;
    }
  }
  return {
    ok: true, stageId: stage.id, completed, progress: r4(session.t / stage.duration), overall: getWashProgress(session).overall,
    dust: r2(session.dust), mud: r2(session.mud), dirt: totalDirt(session), foam: r2(session.foam), wetness: r2(session.wetness),
    gloss: computeGloss(session), scratch: r2(session.scratch), spots: r2(session.spots), events,
    waterLeft: r2(session.waterLeft), foamLeft: r2(session.foamLeft), finished: session.finished,
  };
}

export function finishWash(session) {
  const dirtAfter = totalDirt(session);
  const glossAfter = computeGloss(session);
  const scratchAdded = r2(session.scratch - session.scratchBefore);
  const spotsAdded = r2(session.spots - session.spotsBefore);
  const removedPct = r2(session.dirtBefore - dirtAfter);
  let grade = 'C';
  if (session.finished) {
    if (dirtAfter <= 3 && scratchAdded < 0.5 && spotsAdded < 1) grade = 'S';
    else if (dirtAfter <= 8 && scratchAdded <= 2 && spotsAdded <= 3) grade = 'A';
    else if (dirtAfter <= 20) grade = 'B';
  }
  return {
    ok: session.finished, grade, dirtBefore: r2(session.dirtBefore), dirtAfter: r2(dirtAfter), removedPct,
    glossBefore: session.glossBefore, glossAfter, glossRestored: r2(glossAfter - session.glossBefore),
    scratchAdded, spotsAdded, coins: session.coins, waterUsedL: r3(session.waterUsed), foamUsedL: r3(session.foamUsed),
    stagesDone: session.stagesDone.slice(), complete: session.finished,
  };
}

// 세션 결과를 원래 오염 상태 객체에 반영(가변 변이)
export function applySessionToWashState(washState, session) {
  washState.dust = r2(session.dust); washState.mud = r2(session.mud);
  washState.scratch = r2(session.scratch); washState.spots = r2(session.spots);
  return { ...washState, dirt: totalDirt(washState), gloss: computeGloss(washState) };
}

// 물탱크/거품통 재충전
export function refillWashTanks(session, opts = {}) {
  const water = opts.water !== false, foam = opts.foam !== false;
  const cost = (water ? WASH_REFILL_COIN.water : 0) + (foam ? WASH_REFILL_COIN.foam : 0);
  let coinsLeft = Number.isFinite(opts.coins) ? opts.coins : session.wallet;
  if (opts.coins !== undefined && Number.isFinite(opts.coins) && opts.coins < cost) return { ok: false, reason: 'coins', cost, coinsLeft: opts.coins };
  if (water) session.waterLeft = WASH_TANKS.waterL;
  if (foam) session.foamLeft = WASH_TANKS.foamL;
  if (Number.isFinite(coinsLeft) && opts.coins !== undefined) { coinsLeft = r3(coinsLeft - cost); session.wallet = coinsLeft; }
  return { ok: true, cost, coinsLeft: Number.isFinite(coinsLeft) ? coinsLeft : null, waterLeft: r2(session.waterLeft), foamLeft: r2(session.foamLeft) };
}

// =====================================================================================
// PART B — DYNO (V4.3): 48-car engine database + torque curve + acceleration sim
// =====================================================================================
const E = (hp, torqueNm, redlineRpm, torquePeakRpm, drive, aspiration, massKg, cylinders) => ({ hp, torqueNm, redlineRpm, torquePeakRpm, drive, aspiration, massKg, cylinders });

// 48차종 — src/config.js CARS 와 1:1. hp=공인 크랭크 마력, torqueNm=피크 토크, redlineRpm, torquePeakRpm.
export const CAR_ENGINES = {
  // realistic tier
  '911': E(480, 570, 7500, 2900, 'RWD', 'twin-turbo', 1520, 6),
  sport: E(420, 520, 7000, 3000, 'RWD', 'turbo', 1560, 6),
  sedan: E(255, 400, 6500, 2400, 'RWD', 'turbo', 1740, 4),
  suv: E(300, 480, 6200, 2300, 'AWD', 'turbo', 2160, 6),
  hatch: E(245, 370, 6800, 2600, 'FWD', 'turbo', 1290, 4),
  limo: E(280, 430, 6000, 2300, 'RWD', 'NA', 2560, 8),
  offroader: E(305, 480, 5800, 2400, 'AWD', 'twin-turbo', 2260, 6),
  coupe: E(385, 450, 7600, 3600, 'RWD', 'NA', 1390, 6),
  gt: E(470, 600, 7200, 2600, 'RWD', 'turbo', 1630, 8),
  muscle: E(500, 640, 6600, 4300, 'RWD', 'NA', 1690, 8),
  city: E(110, 150, 6000, 3200, 'FWD', 'NA', 1040, 3),
  ev: E(420, 660, 16000, 2000, 'AWD', 'EV', 1910, 0),
  supercar: E(660, 720, 8500, 4000, 'RWD', 'NA', 1490, 10),
  // Kenney / tevy / Sketchfab
  k_ambulance: E(190, 480, 3800, 1900, 'FWD', 'diesel', 3200, 4),
  k_delivery: E(180, 450, 4200, 2000, 'FWD', 'diesel', 2600, 4),
  k_delivery_flat: E(210, 500, 4500, 2200, 'AWD', 'turbo', 2290, 4),
  k_firetruck: E(430, 1400, 2400, 1500, 'RWD', 'diesel', 14500, 6),
  k_garbage_truck: E(340, 1300, 2400, 1500, 'RWD', 'diesel', 13500, 6),
  k_hatchback_sports: E(260, 380, 7500, 3300, 'AWD', 'turbo', 1240, 4),
  k_race_future: E(800, 800, 8600, 4300, 'RWD', 'twin-turbo', 1200, 8),
  k_race: E(675, 420, 13500, 10500, 'RWD', 'NA', 545, 10),
  k_sedan_sports: E(470, 720, 14500, 2500, 'AWD', 'EV', 2210, 0),
  k_sedan: E(200, 380, 6000, 2300, 'FWD', 'NA', 1410, 4),
  k_suv_luxury: E(250, 450, 6000, 2300, 'AWD', 'turbo', 1960, 4),
  k_suv: E(210, 420, 4600, 1900, 'AWD', 'diesel', 2310, 4),
  k_tractor: E(90, 420, 2300, 1400, 'RWD', 'diesel', 2720, 4),
  k_truck: E(320, 1250, 2600, 1500, 'RWD', 'diesel', 9000, 6),
  k_truck_flat: E(120, 420, 3200, 1600, 'RWD', 'NA', 1910, 8),
  k_van: E(110, 240, 5200, 2900, 'FWD', 'NA', 990, 3),
  k_taxi: E(220, 380, 6000, 2300, 'RWD', 'NA', 1530, 4),
  k_police: E(475, 560, 6800, 3400, 'RWD', 'NA', 1710, 8),
  // rgsdev
  rgs_ambulance: E(180, 420, 3800, 1900, 'RWD', 'diesel', 2900, 4),
  rgs_bus: E(280, 1100, 2200, 1400, 'RWD', 'diesel', 12500, 6),
  rgs_firetruck: E(400, 1300, 2500, 1500, 'RWD', 'diesel', 11000, 6),
  rgs_hatchback: E(150, 230, 5800, 3000, 'FWD', 'NA', 990, 4),
  rgs_limousine: E(300, 520, 5800, 2500, 'RWD', 'NA', 2800, 8),
  rgs_monster_truck: E(360, 800, 4600, 2500, 'AWD', 'supercharged', 3600, 8),
  rgs_muscle: E(470, 620, 6200, 4000, 'RWD', 'NA', 1570, 8),
  rgs_pickup: E(280, 520, 5200, 2300, 'AWD', 'turbo', 2110, 6),
  rgs_sedan: E(170, 300, 5600, 2400, 'RWD', 'NA', 1230, 4),
  rgs_sports: E(260, 350, 7200, 3800, 'RWD', 'NA', 1160, 6),
  rgs_suv: E(240, 420, 5600, 2500, 'AWD', 'NA', 1860, 6),
  rgs_truck: E(450, 1900, 2200, 1250, 'RWD', 'diesel', 18000, 6),
  rgs_van: E(230, 480, 5200, 2300, 'FWD', 'turbo', 2010, 4),
  redcar: E(130, 200, 6200, 3200, 'FWD', 'NA', 1000, 4),
  lyricsz_jeep: E(220, 400, 5400, 2600, 'AWD', 'NA', 1660, 6),
  ferrari_288_gto: E(400, 500, 7700, 4100, 'RWD', 'twin-turbo', 1170, 8),
  lamborghini_centenario: E(770, 720, 8600, 5500, 'RWD', 'NA', 1530, 12),
  // V4.15 신규 4종
  db11_gt: E(600, 700, 6800, 2000, 'RWD', 'twin-turbo', 1875, 12),
  sturm_m8: E(625, 750, 7200, 2600, 'AWD', 'twin-turbo', 1900, 8),
  sturm_m5: E(600, 750, 7200, 2600, 'AWD', 'twin-turbo', 1855, 8),
  kaze_miata: E(116, 136, 7200, 4500, 'RWD', 'NA', 955, 4),
};

export const ENGINE_IDS = Object.keys(CAR_ENGINES);

export function getCarEngine(carId) {
  const key = String(carId);
  const e = CAR_ENGINES[key] || CAR_ENGINES['911'];
  return { ...e, carId: key, mapped: Object.prototype.hasOwnProperty.call(CAR_ENGINES, key) };
}

export const DYNO_DRIVETRAIN_EFF = { RWD: 0.88, FWD: 0.85, AWD: 0.84 };
export const DYNO_DRIVE_SHARE = { RWD: 0.80, FWD: 0.62, AWD: 1.00 };   // 가속 시 구동륜 하중 배분(트랙션)
export const DYNO_GEARS = [3.40, 2.20, 1.55, 1.18, 0.95, 0.78, 0.66];
export const DYNO_WHEEL_RADIUS = { supercar: 0.34, muscle: 0.35, luxury_sedan: 0.34, suv_offroad: 0.38, commercial_special: 0.42 };
export const DYNO_CLASS_PARAMS = {
  supercar: { dragArea: 0.74, refMass: 1400, crr: 0.013 },
  muscle: { dragArea: 0.84, refMass: 1650, crr: 0.014 },
  luxury_sedan: { dragArea: 0.76, refMass: 1750, crr: 0.012 },
  suv_offroad: { dragArea: 1.05, refMass: 2100, crr: 0.015 },
  commercial_special: { dragArea: 1.80, refMass: 3000, crr: 0.016 },
};
export const AIR_DENSITY = 1.225;
const HP_CONST = 7120;   // hp = Nm x rpm / 7120

export function engineClassOf(carId) {
  const e = CAR_ENGINES[String(carId)];
  if (!e) return 'supercar';
  if (e.aspiration === 'EV') return 'supercar';
  if (e.drive === 'FWD' && e.massKg < 1350) return 'supercar';       // 소형 해치/시티카
  if (e.aspiration === 'diesel' || e.massKg >= 2500) return 'commercial_special';
  if (e.aspiration === 'supercharged' || (e.aspiration === 'NA' && e.cylinders >= 8 && e.drive === 'RWD' && e.redlineRpm <= 6800)) return 'muscle';
  if (e.massKg >= 1900) return 'suv_offroad';
  return e.redlineRpm <= 6500 ? 'luxury_sedan' : 'supercar';
}

// 흡기 형식별 정규화 토크 곡선 키([[rpm/redline, torque/peakTorque], ...]) — 구간 선형 + smoothstep
function torqueCurveKeys(asp, xPeak) {
  const xp = clamp(xPeak, 0.12, 0.86);
  if (asp === 'EV') return [[0, 1.0], [0.24, 1.0], [0.50, 0.62], [0.75, 0.42], [1, 0.30]];   // 정토크 후 정출력 감쇠
  if (asp === 'turbo') return [[0, 0.44], [xp * 0.5, 0.62], [xp, 1.0], [0.92, 0.94], [1, 0.80]];
  if (asp === 'twin-turbo') return [[0, 0.40], [xp * 0.45, 0.60], [xp, 1.0], [0.90, 0.93], [1, 0.82]];
  if (asp === 'supercharged') return [[0, 0.68], [xp * 0.5, 0.86], [xp, 1.0], [0.92, 0.96], [1, 0.84]];
  if (asp === 'diesel') return [[0, 0.66], [xp * 0.4, 0.90], [xp, 1.0], [0.75, 0.80], [1, 0.52]];
  return [[0, 0.58], [xp * 0.55, 0.82], [xp, 1.0], [Math.min(0.97, xp + 0.22), 0.96], [1, 0.86]];   // NA
}

const smooth = (t) => t * t * (3 - 2 * t);

// 정규화 토크 계수(0..1) — rpm 위치의 형식별 곡선
export function torqueFactor(eng, rpm) {
  const redline = eng.redlineRpm;
  const x = clamp(rpm / redline, 0, 1);
  const keys = torqueCurveKeys(eng.aspiration, eng.torquePeakRpm / redline);
  for (let i = 0; i < keys.length - 1; i++) {
    const [x0, f0] = keys[i], [x1, f1] = keys[i + 1];
    if (x >= x0 && x <= x1) {
      const t = x1 === x0 ? 0 : (x - x0) / (x1 - x0);
      return f0 + (f1 - f0) * smooth(t);
    }
  }
  return keys[keys.length - 1][1];
}

// 다이노 측정. opts = { tuning: {top,accel,grip,weight,brake}, octanePowerMul, mu, steps }
//   tuning 은 tuning_profiles.js 의 computeTuningStats().effective 를 그대로 넘긴다.
//   powerMul = tuning.accel x tuning.weight^0.75 x octanePowerMul  (effective.accel 에 섞인 무게 보정을 되돌린 순수 기관 출력 배수)
export function measureDyno(carId, opts = {}) {
  const eng = getCarEngine(carId);
  const tun = { top: 1, accel: 1, grip: 1, weight: 1, brake: 1, ...(opts.tuning || {}) };
  const octanePowerMul = Number.isFinite(opts.octanePowerMul) ? opts.octanePowerMul : 1;
  const powerMul = tun.accel * Math.pow(tun.weight, 0.75) * octanePowerMul;
  const massKg = Math.round(eng.massKg * tun.weight);
  const cls = engineClassOf(carId);
  const cp = DYNO_CLASS_PARAMS[cls];
  const wheelRadius = DYNO_WHEEL_RADIUS[cls];
  const eff = DYNO_DRIVETRAIN_EFF[eng.drive] || 0.88;
  const dragArea = Math.max(0.62, cp.dragArea * Math.pow(massKg / cp.refMass, 0.45));
  const crr = cp.crr;
  const idleRpm = eng.aspiration === 'EV' ? 0 : (eng.aspiration === 'diesel' ? 650 : 850);
  const redline = eng.redlineRpm;
  const peakTorqueScaled = eng.torqueNm * powerMul;

  // ---- 1,000 rpm ~ 레드라인 곡선 샘플
  const step = Number.isFinite(opts.steps) && opts.steps > 0 ? opts.steps : 100;
  const curve = [];
  let peakHp = -1, peakHpRpm = redline, peakTorque = -1, peakTorqueRpm = idleRpm + 1000;
  for (let rpm = 1000; rpm <= redline + 1e-6; rpm += step) {
    const rr = Math.min(redline, Math.round(rpm));
    const torqueNm = peakTorqueScaled * torqueFactor(eng, rr);
    const hp = torqueNm * rr / HP_CONST;
    const kw = hp * 0.7457;
    curve.push({ rpm: rr, torqueNm: r2(torqueNm), hp: r2(hp), kw: r2(kw) });
    if (hp > peakHp) { peakHp = hp; peakHpRpm = rr; }
    if (torqueNm > peakTorque) { peakTorque = torqueNm; peakTorqueRpm = rr; }
  }
  peakHp = r2(peakHp); peakTorque = r2(peakTorque);

  // ---- 최고속도: 동력 평형 P_wheel / v = 0.5 rho CdA v^2 + m g crr
  const pWheel = peakHp * 745.7 * eff;
  let vmax = 1;
  for (let v = 5; v < 200; v += 0.1) {
    const fAvail = pWheel / v;
    const fRes = 0.5 * AIR_DENSITY * dragArea * v * v + massKg * 9.81 * crr;
    if (fAvail < fRes) { vmax = v; break; }
    vmax = v;
  }
  const topSpeedKmh = Math.round(vmax * 3.6);

  // ---- 0-100 & 1/4마일 수치 적분 (7단 자동변속 + 트랙션 한계 + 공력/구름저항)
  const gears = eng.aspiration === 'EV' ? [1.0] : DYNO_GEARS.slice(0, cls === 'commercial_special' ? 6 : 7);
  const gLast = gears[gears.length - 1];
  const finalDrive = (redline / 60 * 2 * Math.PI * wheelRadius) / (gLast * vmax);
  const mu = (Number.isFinite(opts.mu) ? opts.mu : 1.05) * tun.grip;   // 새 사계절 타이어 x 마른 아스팔트 x 튜닝 그립(타이어·서스펜션)
  const driveShare = DYNO_DRIVE_SHARE[eng.drive] || 0.8;
  const fTraction = mu * massKg * 9.81 * driveShare;
  const shiftTime = eng.aspiration === 'EV' ? 0 : 0.22;
  const shiftRpm = redline - 150;
  const dt = 0.01;

  let v = 0, t = 0, x = 0, gear = 0, shiftT = 0;
  let t100 = null, et400 = null, trapKmh = null;
  const torqueAt = (rpm) => peakTorqueScaled * torqueFactor(eng, clamp(rpm, 1000, redline));
  for (let i = 0; i < 6000 && (et400 === null); i++) {
    let rpm = v / (2 * Math.PI * wheelRadius) * gears[gear] * finalDrive * 60;
    if (gear < gears.length - 1 && rpm >= shiftRpm) {
      gear += 1; shiftT = shiftTime;
      rpm = v / (2 * Math.PI * wheelRadius) * gears[gear] * finalDrive * 60;
    }
    let F;
    if (shiftT > 0) { shiftT -= dt; F = -0.5 * AIR_DENSITY * dragArea * v * v - massKg * 9.81 * crr; }
    else {
      const rpmUse = Math.max(idleRpm + 400, Math.min(redline, rpm));
      const tq = torqueAt(rpmUse);
      const fWheel = tq * gears[gear] * finalDrive * eff / wheelRadius;
      const fDrive = Math.min(fWheel, fTraction);
      F = fDrive - 0.5 * AIR_DENSITY * dragArea * v * v - massKg * 9.81 * crr;
    }
    const a = F / massKg;
    const vPrev = v;
    v = Math.max(0, v + a * dt);
    x += (vPrev + v) * 0.5 * dt + 0;   // m
    t += dt;
    if (t100 === null && v * 3.6 >= 100) {
      const frac = (100 / 3.6 - vPrev) / Math.max(1e-9, v - vPrev);
      t100 = r2((t - dt) + frac * dt);
    }
    if (et400 === null && x >= 400) {
      const over = x - 400;
      const frac = over / Math.max(1e-9, v * dt);
      et400 = r2((t - dt) + frac * dt);
      trapKmh = Math.round(v * 3.6);
    }
  }

  const weightHp = r2(peakHp * eff);
  return {
    carId: eng.carId, mapped: eng.mapped, engine: {
      hp: eng.hp, torqueNm: eng.torqueNm, redlineRpm: redline, torquePeakRpm: eng.torquePeakRpm,
      drive: eng.drive, aspiration: eng.aspiration, cylinders: eng.cylinders, idleRpm, massKg, classId: cls,
      drivetrainEff: eff, dragArea: r3(dragArea), wheelRadius, finalDrive: r3(finalDrive), gears: gears.slice(),
    },
    tuning: { top: tun.top, accel: tun.accel, grip: tun.grip, weight: tun.weight, brake: tun.brake, octanePowerMul: r4(octanePowerMul), powerMul: r4(powerMul) },
    curve,
    peakHp, peakHpRpm, peakTorque, peakTorqueRpm,
    crankHp: peakHp, wheelHp: weightHp,
    zeroTo100: t100 === null ? null : t100,
    quarterMile: et400 === null ? null : { etSec: et400, trapKmh, distanceM: 400 },
    topSpeedKmh,
    powerToWeight: r2(peakHp / (massKg / 1000)),   // hp/ton
  };
}

// 곡선 보간 — HUD 바늘/스윕용
export function interpolateDyno(result, rpm) {
  if (!result || !result.curve || !result.curve.length) return null;
  const c = result.curve;
  const r = clamp(rpm, c[0].rpm, c[c.length - 1].rpm);
  const step = c[1].rpm - c[0].rpm;
  const idx = (r - c[0].rpm) / step;
  const i0 = Math.min(c.length - 1, Math.floor(idx));
  const i1 = Math.min(c.length - 1, i0 + 1);
  const t = idx - i0;
  return {
    rpm: Math.round(r),
    torqueNm: r2(c[i0].torqueNm + (c[i1].torqueNm - c[i0].torqueNm) * t),
    hp: r2(c[i0].hp + (c[i1].hp - c[i0].hp) * t),
  };
}

// =====================================================================================
// PART C — CANVAS RENDERERS (dyno graph + car wash scene)
// =====================================================================================
const FONT_D = '"Arial Narrow", "Helvetica Neue", Arial, "Noto Sans", sans-serif';

function drawLine(ctx, pts, color, width, dash) {
  ctx.save();
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  if (dash) ctx.setLineDash(dash);
  ctx.beginPath();
  pts.forEach(([x, y], i) => { if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); });
  ctx.stroke();
  ctx.restore();
}

// 다이노 그래프 — data = { primary: measureDyno(), compare?: measureDyno(), title?, subtitle? }
//   canvas.width/height 가 0 이면 opts.width(기본 960) x opts.height(기본 460) 으로 잡는다.
export function renderDynoGraph(canvas, data, opts = {}) {
  const W = opts.width || canvas.width || 960;
  const H = opts.height || canvas.height || 460;
  if (canvas.width !== W) canvas.width = W;
  if (canvas.height !== H) canvas.height = H;
  const ctx = canvas.getContext('2d');
  const primary = data && data.primary;
  const compare = data && data.compare;
  ctx.save();
  ctx.clearRect(0, 0, W, H);

  // 배경 — 다크 럭셔리 그라데이션 + 상단 하이라이트
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#10141c'); bg.addColorStop(0.55, '#0b0e14'); bg.addColorStop(1, '#080a0f');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(200,169,106,0.28)'; ctx.lineWidth = 1; ctx.strokeRect(0.5, 0.5, W - 1, H - 1);

  if (!primary || !primary.curve) { ctx.restore(); return null; }

  const pad = { l: 80, r: 78, t: 58, b: 52 };
  const x0 = pad.l, x1 = W - pad.r, y0 = pad.t, y1 = H - pad.b;
  const rpmMin = 1000;
  const rpmMax = Math.max(primary.engine.redlineRpm, compare ? compare.engine.redlineRpm : 0);
  let maxTq = 0, maxHp = 0;
  for (const s of [primary, compare]) if (s) for (const p of s.curve) { if (p.torqueNm > maxTq) maxTq = p.torqueNm; if (p.hp > maxHp) maxHp = p.hp; }
  maxTq *= 1.16; maxHp *= 1.16;
  const X = (rpm) => x0 + (clamp(rpm, rpmMin, rpmMax) - rpmMin) / (rpmMax - rpmMin) * (x1 - x0);
  const YT = (tq) => y1 - (tq / maxTq) * (y1 - y0);
  const YH = (hp) => y1 - (hp / maxHp) * (y1 - y0);

  // 그리드
  ctx.font = `11px ${FONT_D}`;
  ctx.textBaseline = 'middle';
  const rpmTicks = 7;
  for (let i = 0; i <= rpmTicks; i++) {
    const rpm = rpmMin + (rpmMax - rpmMin) * i / rpmTicks;
    const x = X(rpm);
    ctx.strokeStyle = i === 0 || i === rpmTicks ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.055)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, y1); ctx.stroke();
    ctx.fillStyle = '#77808f'; ctx.textAlign = 'center';
    ctx.fillText((rpm / 1000).toFixed(1) + 'k', x, y1 + 16);
  }
  for (let i = 0; i <= 5; i++) {
    const y = y0 + (y1 - y0) * i / 5;
    ctx.strokeStyle = i === 5 ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.055)';
    ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
    // 좌축 토크(Nm) 금색 · 우축 마력(hp) 화이트
    ctx.textAlign = 'right'; ctx.fillStyle = 'rgba(200,169,106,0.85)';
    ctx.fillText(Math.round(maxTq * (1 - i / 5)) + ' Nm', x0 - 8, y);
    ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(220,228,242,0.85)';
    ctx.fillText(Math.round(maxHp * (1 - i / 5)) + ' hp', x1 + 8, y);
  }
  // 축 제목
  ctx.textAlign = 'center'; ctx.font = `700 11px ${FONT_D}`;
  ctx.fillStyle = '#8b93a3'; ctx.fillText('ENGINE SPEED (RPM)', (x0 + x1) / 2, H - 16);
  ctx.save(); ctx.translate(14, (y0 + y1) / 2); ctx.rotate(-Math.PI / 2); ctx.fillStyle = 'rgba(200,169,106,0.9)'; ctx.fillText('TORQUE (Nm)', 0, 0); ctx.restore();
  ctx.save(); ctx.translate(W - 12, (y0 + y1) / 2); ctx.rotate(Math.PI / 2); ctx.fillStyle = 'rgba(220,228,242,0.9)'; ctx.fillText('POWER (hp)', 0, 0); ctx.restore();

  // 비교(스톡) 곡선 — dim dashed
  if (compare && compare.curve) {
    drawLine(ctx, compare.curve.map((p) => [X(p.rpm), YT(p.torqueNm)]), 'rgba(200,169,106,0.30)', 1.6, [5, 5]);
    drawLine(ctx, compare.curve.map((p) => [X(p.rpm), YH(p.hp)]), 'rgba(200,220,255,0.32)', 1.6, [5, 5]);
  }

  // 토크 곡선(금색) + 마력 곡선(화이트-블루) — 글로우
  const tqPts = primary.curve.map((p) => [X(p.rpm), YT(p.torqueNm)]);
  const hpPts = primary.curve.map((p) => [X(p.rpm), YH(p.hp)]);
  ctx.save(); ctx.shadowColor = 'rgba(200,169,106,0.65)'; ctx.shadowBlur = 12;
  drawLine(ctx, tqPts, '#C8A96A', 3);
  ctx.restore();
  ctx.save(); ctx.shadowColor = 'rgba(122,170,255,0.55)'; ctx.shadowBlur = 12;
  drawLine(ctx, hpPts, '#E6EDFB', 3);
  ctx.restore();
  // 곡선 아래 옅은 채움
  ctx.save();
  ctx.beginPath(); hpPts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.lineTo(x1, y1); ctx.lineTo(x0, y1); ctx.closePath();
  const fill = ctx.createLinearGradient(0, y0, 0, y1); fill.addColorStop(0, 'rgba(122,170,255,0.10)'); fill.addColorStop(1, 'rgba(122,170,255,0)');
  ctx.fillStyle = fill; ctx.fill();
  ctx.restore();

  // 피크 마커
  // 피크 마커 — which: 'hp' 는 마력 곡선 위, 'tq' 는 토크 곡선 위에만 원을 찍는다
  const marker = (rpm, which, label, labelColor) => {
    const x = X(rpm);
    const interp = interpolateDyno(primary, rpm);
    const py = which === 'hp' ? YH(primary.peakHp) : YH(interp.hp);
    ctx.save();
    ctx.setLineDash([3, 4]); ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x, py); ctx.lineTo(x, y1); ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath(); ctx.arc(x, py, 5.5, 0, Math.PI * 2); ctx.fillStyle = '#0b0e14'; ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = which === 'hp' ? '#E6EDFB' : '#C8A96A'; ctx.stroke();
    ctx.font = `800 12px ${FONT_D}`;
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = x > x1 - 120 ? 'right' : 'left';
    const dx = x > x1 - 120 ? -10 : 10;
    ctx.fillStyle = labelColor;
    const ly = which === 'hp' ? Math.max(y0 + 14, py - 10) : Math.min(y1 - 8, py + 20);
    ctx.fillText(label, x + dx, ly);
    ctx.restore();
  };
  marker(primary.peakHpRpm, 'hp', `${Math.round(primary.peakHp)} hp @ ${primary.peakHpRpm.toLocaleString('en-US')}`, '#E6EDFB');
  marker(primary.peakTorqueRpm, 'tq', `${Math.round(primary.peakTorque)} Nm @ ${primary.peakTorqueRpm.toLocaleString('en-US')}`, '#C8A96A');

  // 헤더 (제목 + 피크 요약)
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.font = `900 17px ${FONT_D}`; ctx.fillStyle = '#F2F6FF';
  const title = (data && data.title) || `DYNO — ${primary.carId.toUpperCase()}`;
  ctx.fillText(title, x0, 26);
  ctx.font = `11px ${FONT_D}`; ctx.fillStyle = '#8b93a3';
  const sub = (data && data.subtitle) || `${primary.engine.drive} · ${primary.engine.aspiration.toUpperCase()} · ${primary.engine.massKg} kg · WHEEL ${Math.round(primary.wheelHp)} hp`;
  ctx.fillText(sub, x0, 44);
  ctx.textAlign = 'right'; ctx.font = `800 12px ${FONT_D}`;
  ctx.fillStyle = '#E6EDFB'; ctx.fillText(`0-100  ${primary.zeroTo100 ?? '-'} s`, x1 - 150, 26);
  ctx.fillStyle = '#C8A96A'; ctx.fillText(`1/4 MI  ${primary.quarterMile ? primary.quarterMile.etSec + ' s · ' + primary.quarterMile.trapKmh + ' km/h' : '-'}`, x1, 26);
  ctx.fillStyle = '#8b93a3'; ctx.fillText(`TOP ${primary.topSpeedKmh} km/h · ${Math.round(primary.powerToWeight)} hp/t`, x1, 44);

  // 범례
  const legend = [['#C8A96A', 'TORQUE'], ['#E6EDFB', 'POWER']];
  if (compare) legend.push(['rgba(160,175,200,0.6)', 'STOCK']);
  let lx = x0;
  ctx.font = `700 10px ${FONT_D}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  for (const [col, label] of legend) {
    ctx.fillStyle = col; ctx.fillRect(lx, H - 18, 14, 3);
    ctx.fillStyle = '#9aa3b2'; ctx.fillText(label, lx + 20, H - 16);
    lx += 86;
  }
  ctx.restore();
  return { width: W, height: H, peakHp: primary.peakHp, peakHpRpm: primary.peakHpRpm };
}

// -------------------------------------------------------------------------------------
// Car wash scene — 상태값(먼지·흙탕물·거품·물기·광택·진행 단계)을 차체 위에 실제로 그린다.
// logical 640x340. canvas.width/height 0 이면 그대로 잡는다.
// -------------------------------------------------------------------------------------
function washRand(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function carBodyPath(ctx) {
  ctx.beginPath();
  ctx.moveTo(84, 214);
  ctx.quadraticCurveTo(104, 186, 178, 176);
  ctx.lineTo(236, 132);
  ctx.quadraticCurveTo(304, 112, 362, 126);
  ctx.lineTo(436, 152);
  ctx.quadraticCurveTo(506, 158, 554, 180);
  ctx.quadraticCurveTo(572, 192, 562, 214);
  ctx.lineTo(552, 226);
  ctx.lineTo(96, 226);
  ctx.closePath();
}

export function renderCarWashScene(canvas, sessionOrState, opts = {}) {
  const W = opts.width || canvas.width || 640;
  const H = opts.height || canvas.height || 340;
  if (canvas.width !== W) canvas.width = W;
  if (canvas.height !== H) canvas.height = H;
  const ctx = canvas.getContext('2d');
  const s = sessionOrState || {};
  const dust = clamp(Number(s.dust) || 0, 0, 100);
  const mud = clamp(Number(s.mud) || 0, 0, 100);
  const foam = clamp(Number(s.foam) || 0, 0, 100);
  const wetness = clamp(Number(s.wetness) || 0, 0, 100);
  const gloss = clamp(Number.isFinite(s.gloss) ? s.gloss : computeGloss(s), 0, 100);
  const stage = WASH_STAGES[Math.min(s.stageIndex || 0, WASH_STAGES.length - 1)];
  const stageName = s.finished ? '세차 완료' : (s.running ? stage.name : stage.name + ' 대기');
  const stageProgress = s.finished ? 1 : (s.running ? clamp((s.t || 0) / stage.duration, 0, 1) : 0);
  const carColor = opts.carColor || '#B00D14';

  ctx.save();
  ctx.clearRect(0, 0, W, H);
  ctx.setTransform(W / 640, 0, 0, H / 340, 0, 0);

  // 베이 — 어두운 세차 부스
  const bg = ctx.createLinearGradient(0, 0, 0, 340);
  bg.addColorStop(0, '#0d1118'); bg.addColorStop(0.7, '#0a0d13'); bg.addColorStop(1, '#07090d');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, 640, 340);
  // 천장 LED 스트립
  ctx.fillStyle = 'rgba(150,190,255,0.16)'; ctx.fillRect(120, 18, 400, 5);
  ctx.fillStyle = 'rgba(150,190,255,0.5)'; ctx.fillRect(150, 19, 340, 2);
  const glow = ctx.createLinearGradient(0, 23, 0, 120);
  glow.addColorStop(0, 'rgba(150,190,255,0.10)'); glow.addColorStop(1, 'rgba(150,190,255,0)');
  ctx.fillStyle = glow; ctx.fillRect(80, 23, 480, 110);
  // 바닥
  ctx.fillStyle = '#10141c'; ctx.fillRect(0, 262, 640, 78);
  ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.beginPath(); ctx.moveTo(0, 262); ctx.lineTo(640, 262); ctx.stroke();
  const floorWet = ctx.createLinearGradient(0, 262, 0, 340);
  floorWet.addColorStop(0, `rgba(90,140,200,${0.05 + 0.15 * wetness / 100})`); floorWet.addColorStop(1, 'rgba(90,140,200,0)');
  ctx.fillStyle = floorWet; ctx.fillRect(0, 262, 640, 78);

  // 바퀴 그림자
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath(); ctx.ellipse(330, 264, 230, 12, 0, 0, Math.PI * 2); ctx.fill();

  // 차체
  const bodyGrad = ctx.createLinearGradient(0, 120, 0, 230);
  bodyGrad.addColorStop(0, shadeHex(carColor, 1.25)); bodyGrad.addColorStop(0.45, carColor); bodyGrad.addColorStop(1, shadeHex(carColor, 0.55));
  carBodyPath(ctx);
  ctx.fillStyle = bodyGrad; ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 1.5; ctx.stroke();

  // 유리(창)
  ctx.save();
  ctx.beginPath(); ctx.moveTo(248, 138); ctx.lineTo(306, 122); ctx.lineTo(356, 134); ctx.lineTo(414, 154); ctx.lineTo(336, 154); ctx.lineTo(274, 152); ctx.closePath();
  ctx.fillStyle = '#0e1622'; ctx.fill(); ctx.strokeStyle = 'rgba(160,190,230,0.25)'; ctx.lineWidth = 1; ctx.stroke();
  ctx.restore();
  // 헤드라이트 / 테일램프
  ctx.fillStyle = 'rgba(255,240,210,0.9)'; ctx.beginPath(); ctx.moveTo(88, 204); ctx.lineTo(112, 194); ctx.lineTo(116, 202); ctx.lineTo(92, 212); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,70,60,0.8)'; ctx.fillRect(548, 190, 14, 8);

  // 휠 (아치 + 림)
  for (const wx of [186, 466]) {
    ctx.beginPath(); ctx.arc(wx, 236, 44, Math.PI, 0); ctx.closePath(); ctx.fillStyle = '#05070a'; ctx.fill();
    ctx.beginPath(); ctx.arc(wx, 232, 34, 0, Math.PI * 2); ctx.fillStyle = '#0c0e12'; ctx.fill();
    ctx.strokeStyle = '#2b3038'; ctx.lineWidth = 4; ctx.stroke();
    ctx.beginPath(); ctx.arc(wx, 232, 20, 0, Math.PI * 2); ctx.fillStyle = '#191d24'; ctx.fill();
    ctx.strokeStyle = '#6e7684'; ctx.lineWidth = 2;
    for (let k = 0; k < 5; k++) { const a = k * Math.PI * 2 / 5 + 0.3; ctx.beginPath(); ctx.moveTo(wx + Math.cos(a) * 6, 232 + Math.sin(a) * 6); ctx.lineTo(wx + Math.cos(a) * 19, 232 + Math.sin(a) * 19); ctx.stroke(); }
  }

  // ---- 오염 오버레이 (차체 clip)
  ctx.save();
  carBodyPath(ctx); ctx.clip();
  if (dust > 0.5) {
    const dg = ctx.createLinearGradient(0, 120, 0, 230);
    dg.addColorStop(0, `rgba(168,150,124,${0.10 * dust / 100})`);
    dg.addColorStop(0.55, `rgba(140,122,98,${0.55 * dust / 100})`);
    dg.addColorStop(1, `rgba(110,94,74,${0.80 * dust / 100})`);
    ctx.fillStyle = dg; ctx.fillRect(60, 100, 540, 140);
    const rnd = washRand(1337);
    ctx.fillStyle = `rgba(120,104,82,${0.55 * dust / 100})`;
    for (let i = 0; i < 90; i++) { const x = 90 + rnd() * 470, y = 130 + rnd() * 96, r = 1 + rnd() * 3.5; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
  }
  if (mud > 0.5) {
    const alpha = 0.88 * mud / 100;
    ctx.fillStyle = `rgba(72,54,36,${alpha})`;
    const rnd = washRand(4242);
    // 아래쪽 흙탕물 띠 + 튀김 얼룩
    ctx.beginPath(); ctx.moveTo(70, 232); ctx.lineTo(70, 206); ctx.lineTo(560, 206); ctx.lineTo(560, 232); ctx.closePath(); ctx.fill();
    for (let i = 0; i < 70; i++) {
      const x = 80 + rnd() * 490, yBase = 150 + rnd() * 80, r = 3 + rnd() * 11;
      ctx.beginPath(); ctx.ellipse(x, yBase, r, r * (0.45 + rnd() * 0.5), rnd() * 0.6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = `rgba(96,74,50,${alpha * 0.9})`;
    for (const wx of [186, 466]) { ctx.beginPath(); ctx.ellipse(wx, 222, 46, 16, 0, 0, Math.PI * 2); ctx.fill(); }
  }
  // 광택(클리어코트 하이라이트)
  if (gloss > 1) {
    ctx.globalAlpha = (gloss / 100) * 0.30;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath(); ctx.moveTo(150, 226); ctx.lineTo(300, 122); ctx.lineTo(356, 122); ctx.lineTo(206, 226); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(236, 226); ctx.lineTo(386, 122); ctx.lineTo(404, 122); ctx.lineTo(254, 226); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 1;
  }
  // 물기(헹굼 후)
  if (wetness > 1) {
    const rnd = washRand(9001);
    ctx.strokeStyle = `rgba(180,215,255,${0.55 * wetness / 100})`;
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 46; i++) {
      const x = 90 + rnd() * 470, y = 130 + rnd() * 70, len = 6 + rnd() * 22;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 1.5, y + len); ctx.stroke();
    }
    ctx.fillStyle = `rgba(160,200,255,${0.22 * wetness / 100})`;
    ctx.fillRect(60, 100, 540, 140);
  }
  // 거품(폼건)
  if (foam > 0.5) {
    const rnd = washRand(777);
    const fa = 0.86 * foam / 100;
    for (let i = 0; i < 130; i++) {
      const x = 84 + rnd() * 476, y = 126 + rnd() * 100, r = 7 + rnd() * 17;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(238,245,255,${fa})`; ctx.fill();
      ctx.strokeStyle = `rgba(190,210,240,${fa * 0.6})`; ctx.lineWidth = 1; ctx.stroke();
    }
    // 반짝이는 거품 하이라이트
    ctx.fillStyle = `rgba(255,255,255,${fa * 0.9})`;
    for (let i = 0; i < 40; i++) { const x = 90 + rnd() * 460, y = 130 + rnd() * 92; ctx.beginPath(); ctx.arc(x, y, 2.2, 0, Math.PI * 2); ctx.fill(); }
  }
  ctx.restore();

  // ---- 단계별 동작 효과
  if (s.running && !s.finished) {
    if (stage.id === 'prewash' || stage.id === 'rinse') {
      // 고압수 분사: 오른쪽 위 분사건 → 차체로 물줄기
      ctx.strokeStyle = 'rgba(170,215,255,0.55)'; ctx.lineWidth = 2;
      for (let k = 0; k < 7; k++) {
        const y = 128 + k * 14, x = 632 - ((s.t * 260 + k * 37) % 90) - 18;
        ctx.beginPath(); ctx.moveTo(636, 96); ctx.lineTo(x, y); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(170,215,255,0.5)';
      for (let k = 0; k < 24; k++) { const a = (s.t * 5 + k) % 1; const x = 590 - a * 380, y = 120 + (k * 17) % 100 + a * 40; ctx.beginPath(); ctx.arc(x, y, 1.6, 0, Math.PI * 2); ctx.fill(); }
    } else if (stage.id === 'foam') {
      ctx.strokeStyle = 'rgba(230,240,255,0.6)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(636, 96); ctx.lineTo(500 + Math.sin(s.t * 6) * 40, 170); ctx.stroke();
    } else if (stage.id === 'brush') {
      // 미트: 차체 위를 좌우로 오가는 원
      const cx = 300 + Math.sin(s.t * 4) * 150, cy = 176 + Math.cos(s.t * 5.3) * 16;
      ctx.beginPath(); ctx.arc(cx, cy, 34, 0, Math.PI * 2); ctx.fillStyle = 'rgba(70,110,170,0.86)'; ctx.fill();
      ctx.beginPath(); ctx.arc(cx - 8, cy - 8, 12, 0, Math.PI * 2); ctx.fillStyle = 'rgba(140,180,235,0.7)'; ctx.fill();
    } else if (stage.id === 'dry') {
      ctx.strokeStyle = 'rgba(200,225,255,0.42)'; ctx.lineWidth = 2;
      for (let k = 0; k < 6; k++) { const y = 136 + k * 15; const off = (s.t * 300 + k * 53) % 200; ctx.beginPath(); ctx.moveTo(560 - off, y); ctx.lineTo(500 - off, y); ctx.stroke(); }
    }
  }

  // ---- HUD: 단계명 + 진행 바 + 상태 수치
  ctx.textBaseline = 'alphabetic';
  ctx.font = `900 15px ${FONT_D}`; ctx.textAlign = 'left'; ctx.fillStyle = '#F2F6FF';
  ctx.fillText(stageName, 18, 32);
  ctx.font = `700 10px ${FONT_D}`; ctx.fillStyle = '#8b93a3';
  ctx.fillText(`STAGE ${s.finished ? 5 : Math.min(5, (s.stageIndex || 0) + 1)} / 5`, 18, 48);
  // 진행 바
  ctx.fillStyle = 'rgba(255,255,255,0.10)'; ctx.fillRect(18, 56, 200, 4);
  ctx.fillStyle = '#C8A96A'; ctx.fillRect(18, 56, 200 * stageProgress, 4);

  // 하단 스탯
  const stat = `DUST ${dust.toFixed(0)}%   MUD ${mud.toFixed(0)}%   FOAM ${foam.toFixed(0)}%   WET ${wetness.toFixed(0)}%   GLOSS ${gloss.toFixed(0)}%`;
  ctx.font = `700 11px ${FONT_D}`; ctx.fillStyle = '#9aa3b2'; ctx.textAlign = 'left';
  ctx.fillText(stat, 18, 328);
  // 광택 인디케이터
  ctx.textAlign = 'right';
  ctx.fillStyle = gloss > 85 ? '#C8A96A' : gloss > 55 ? '#9aa3b2' : '#E0684A';
  ctx.fillText(`GLOSS ${gloss.toFixed(0)} / 100`, 622, 328);

  ctx.restore();
  return { width: W, height: H, dust, mud, foam, wetness, gloss, stageId: s.finished ? 'done' : stage.id };
}

function shadeHex(hex, factor) {
  const s = /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : '#B00D14';
  const c = (i) => Math.max(0, Math.min(255, Math.round(parseInt(s.slice(i, i + 2), 16) * factor)));
  return `rgb(${c(1)},${c(3)},${c(5)})`;
}
