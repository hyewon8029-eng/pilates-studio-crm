// SNOW DRIFT 3D — V4.5 STAGING MODULE (standalone ES module, zero dependencies)
// fuel_tires.js — 옥탄가 주유 & 타이어 마모 관리
//
//   연료 3종(RON 91 일반유 / RON 98 고급유 / RACE 102 레이싱유) + 전기차(EV 전력):
//     · 차급별 압축비·부스트·옥탄 민감도로 필요 옥탄가(RON)를 계산
//     · 노킹(노크 마진 < 0) → 점화시점 지연(도)·출력 손실·연비 악화·노킹 빈도(Hz)를 실제 수치로 산출
//     · 옥탄 여유분 → ECU 고옥탄 맵의 출력 이득(휘발유별 잠재력 x 차량 민감도)
//     · 주행 상태(속도·스로틀·RPM)로 순간 연소량(L/s, L/100km)과 탱크 잔량·주유 견적(코인)을 계산
//
//   타이어 4종(ALL 사계절 / SNOW 스노우 / SLICK 슬릭 / OFFROAD AT·MT):
//     · 노면 4종(아스팔트/눈/젖은 노면/그래블)별 실제 그립 배수(마모도·수막현상·펑크 반영)
//     · 주행 거리 + 슬립(드리프트) + 스로틀/브레이크 + 노면별 실제 마모도(0~100%, 코너 4개)
//     · 마모에 따른 그립 하락(특히 젖은 노면·눈), 펑크 위험/펑크 효과, 교체 견적·교체 처리
//
//   스테이징 전용. 통합 시 src/fuel_tires.js 로 복사만 하면 된다(import 없음).

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const r3 = (v) => Math.round(v * 1000) / 1000;
const r4 = (v) => Math.round(v * 10000) / 10000;

// =====================================================================================
// 1) FUEL — 3 pump fuels + EV electricity
// =====================================================================================

// pricePerLitre = 원/L (V4.10.2: wallet is KRW → cost = ceil(원))
// economyMul    = 연소량 배수(1 미만이면 연비 좋음)
// powerPotential= 옥탄 여유가 충분할 때 ECU 고옥탄 맵이 낼 수 있는 최대 출력 이득(비율)
export const FUEL_TYPES = [
  {
    id: 'ron91', code: 'RON 91', name: '일반유', nameEn: 'REGULAR UNLEADED', ron: 91,
    pricePerLitre: 1680, energyMJPerL: 34.2, economyMul: 1.000, powerPotential: 0.000,
    color: '#8FA1B3', desc: '저압축 자연흡기·상용차에 맞는 기본 무연휘발유. 고성능 엔진에는 노킹이 난다.',
  },
  {
    id: 'ron98', code: 'RON 98', name: '고급유', nameEn: 'PREMIUM 98', ron: 98,
    pricePerLitre: 1950, energyMJPerL: 34.6, economyMul: 0.985, powerPotential: 0.045,
    color: '#4FA9E8', desc: '압축비 10:1 이상 터보·스포츠 엔진 권장. 노킹 없이 점화시점을 앞당겨 출력을 뽑는다.',
  },
  {
    id: 'race102', code: 'RACE 102', name: '레이싱유', nameEn: 'RACE FUEL 102', ron: 102,
    pricePerLitre: 3400, energyMJPerL: 35.1, economyMul: 1.035, powerPotential: 0.100,
    color: '#E0684A', desc: '고부스트·풀튜닝 전용 고옥탄 연료. 출력 이득이 가장 크지만 단가가 높다.',
  },
];

// 전기차: 탱크 표기는 kWh 용량(리터 대신). 옥탄/노킹 개념 없음.
export const EV_FUEL = {
  id: 'ev_kwh', code: 'EV', name: '전력', nameEn: 'ELECTRIC', ron: null,
  pricePerLitre: 310, unit: 'kWh', energyMJPerL: 3.6, economyMul: 1.0, powerPotential: 0.0,
  color: '#7FC6C0', desc: '충전 전력(kWh). 옥탄가·노킹이 없고 구동계 배터리 출력에만 의존한다.',
};

export const FUEL_IDS = FUEL_TYPES.map((f) => f.id);
export const COINS_PER_WON = 1;       // V4.10.2: the wallet is denominated in Korean won — refuel costs the real pump price (원/L).

export function getFuelType(id) {
  if (id === EV_FUEL.id) return EV_FUEL;
  return FUEL_TYPES.find((f) => f.id === id) || FUEL_TYPES[0];
}

// -------------------------------------------------------------------------------------
// 차급(튜닝 그룹과 동일한 5분류)별 엔진 사양. 48차종 → 차급 매핑(fuel_tires.js 단독 사용).
//   compressionRatio : 자연흡기 압축비
//   boostBar         : 순정 최대 부스트(자연흡기 0.35~0.5 = 가변 흡기 보정, 터보 0.75~0.9)
//   octaneSensitivity: 고옥탄 출력 이득에 얼마나 반응하는가(0..1)
//   tankLitres       : 탱크 용량(L, EV 는 kWh)
//   baseConsumptionPer100km : 복합 연비 기준 소비량(L/100km, EV 는 kWh/100km)
// -------------------------------------------------------------------------------------
export const ENGINE_CLASS_SPECS = {
  supercar: { id: 'supercar', name: '스포츠 · 슈퍼카', compressionRatio: 12.4, boostBar: 0.90, octaneSensitivity: 1.00, tankLitres: 62, baseConsumptionPer100km: 14.8, idleRpm: 900, redlineRpm: 8000 },
  muscle: { id: 'muscle', name: '머슬 · V8', compressionRatio: 11.2, boostBar: 0.75, octaneSensitivity: 0.90, tankLitres: 70, baseConsumptionPer100km: 16.5, idleRpm: 750, redlineRpm: 6600 },
  luxury_sedan: { id: 'luxury_sedan', name: '럭셔리 세단 · 리무진', compressionRatio: 10.3, boostBar: 0.45, octaneSensitivity: 0.45, tankLitres: 68, baseConsumptionPer100km: 11.2, idleRpm: 700, redlineRpm: 6200 },
  suv_offroad: { id: 'suv_offroad', name: 'SUV · 오프로드 · 픽업', compressionRatio: 9.8, boostBar: 0.55, octaneSensitivity: 0.35, tankLitres: 80, baseConsumptionPer100km: 12.8, idleRpm: 700, redlineRpm: 5800 },
  commercial_special: { id: 'commercial_special', name: '상용 · 긴급 · 특수', compressionRatio: 9.2, boostBar: 0.40, octaneSensitivity: 0.15, tankLitres: 110, baseConsumptionPer100km: 19.5, idleRpm: 650, redlineRpm: 4200 },
};

export const CAR_FUEL_CLASS = {
  // supercar (16)
  '911': 'supercar', sport: 'supercar', hatch: 'supercar', coupe: 'supercar', gt: 'supercar', city: 'supercar',
  supercar: 'supercar', k_hatchback_sports: 'supercar', k_race_future: 'supercar', k_race: 'supercar',
  k_sedan_sports: 'supercar', rgs_hatchback: 'supercar', rgs_sports: 'supercar', redcar: 'supercar',
  ferrari_288_gto: 'supercar', lamborghini_centenario: 'supercar',
  // V4.15 신규 4종
  db11_gt: 'supercar', sturm_m8: 'supercar', sturm_m5: 'supercar', kaze_miata: 'supercar',
  // muscle (3)
  muscle: 'muscle', rgs_muscle: 'muscle', k_police: 'muscle',
  // luxury_sedan (7)
  sedan: 'luxury_sedan', limo: 'luxury_sedan', ev: 'luxury_sedan', k_sedan: 'luxury_sedan', k_taxi: 'luxury_sedan',
  rgs_limousine: 'luxury_sedan', rgs_sedan: 'luxury_sedan',
  // suv_offroad (9)
  suv: 'suv_offroad', offroader: 'suv_offroad', k_delivery_flat: 'suv_offroad', k_suv_luxury: 'suv_offroad',
  k_suv: 'suv_offroad', rgs_monster_truck: 'suv_offroad', rgs_pickup: 'suv_offroad', rgs_suv: 'suv_offroad',
  lyricsz_jeep: 'suv_offroad',
  // commercial_special (13)
  k_ambulance: 'commercial_special', k_delivery: 'commercial_special', k_firetruck: 'commercial_special',
  k_garbage_truck: 'commercial_special', k_tractor: 'commercial_special', k_truck: 'commercial_special',
  k_truck_flat: 'commercial_special', k_van: 'commercial_special', rgs_ambulance: 'commercial_special',
  rgs_bus: 'commercial_special', rgs_firetruck: 'commercial_special', rgs_truck: 'commercial_special',
  rgs_van: 'commercial_special',
};

// 전기차 차종(연료 대신 전력). src/config.js sub 설명이 ELECTRIC 인 차량.
export const EV_CAR_IDS = ['ev', 'k_sedan_sports'];
const EV_TANK_KWH = 82;
const EV_CONSUMPTION_FACTOR = 1.15;   // kWh/100km = 차급 기준 소비량 x 1.15

export function getFuelClassId(carId) {
  return Object.prototype.hasOwnProperty.call(CAR_FUEL_CLASS, String(carId)) ? CAR_FUEL_CLASS[String(carId)] : 'supercar';
}

export function isElectricCar(carId) { return EV_CAR_IDS.includes(String(carId)); }

// 차량 연료 사양(차급 사양 사본 + EV 보정)
export function getCarFuelSpec(carId) {
  const classId = getFuelClassId(carId);
  const base = ENGINE_CLASS_SPECS[classId] || ENGINE_CLASS_SPECS.supercar;
  const electric = isElectricCar(carId);
  return {
    ...base, carId: String(carId), classId, electric,
    tankLitres: electric ? EV_TANK_KWH : base.tankLitres,
    baseConsumptionPer100km: electric ? r3(base.baseConsumptionPer100km * EV_CONSUMPTION_FACTOR) : base.baseConsumptionPer100km,
    unit: electric ? 'kWh' : 'L',
    recommendedFuelId: electric ? EV_FUEL.id : 'ron98',
  };
}

// 필요 옥탄가(RON):  91 + (압축비 - 10) x 2.2 + 부스트(bar) x 1.8
//   튜닝(ECU/터보) 으로 accel 배수가 오르면 부스트가 최대 1.4 bar/배수 만큼 더 걸린다.
export function requiredOctane(carId, opts = {}) {
  const spec = getCarFuelSpec(carId);
  if (spec.electric) return { ron: null, compressionRatio: spec.compressionRatio, boostBar: 0, electric: true };
  const accelMul = Number.isFinite(opts.accelMul) ? opts.accelMul : 1;
  const boostBar = Math.max(0, spec.boostBar + Math.max(0, accelMul - 1) * 1.4);
  const ron = 91 + (spec.compressionRatio - 10) * 2.2 + boostBar * 1.8;
  return { ron: r3(ron), compressionRatio: spec.compressionRatio, boostBar: r3(boostBar), electric: false };
}

// -------------------------------------------------------------------------------------
// computeCombustion(fuelId, carId, { accelMul }) — 실제 연소 모델
//   반환: {
//     applicable, fuelId, ron, requiredRon, knockMargin, knock, knockSeverity(0..1),
//     timingRetardDeg, knockEventRateHz(전부하 기준), powerMul, consumptionMul,
//     powerGainPct, powerLossPct, recommended
//   }
//   노킹: 마진이 0 보다 작으면 severity = clamp(-margin/5, 0, 1)
//     → 점화시점 지연 = severity x 12도, 출력 손실 = severity x 20%, 연소량 악화 = +12% x severity
//   정상: 마진 >= 0 → 고옥탄 이득 = powerPotential x octaneSensitivity x min(1, (margin + 0.5) / 7)
// -------------------------------------------------------------------------------------
export function computeCombustion(fuelId, carId, opts = {}) {
  const spec = getCarFuelSpec(carId);
  const req = requiredOctane(carId, opts);
  if (spec.electric) {
    return {
      applicable: false, fuelId: EV_FUEL.id, ron: null, requiredRon: null, knockMargin: null,
      knock: false, knockSeverity: 0, timingRetardDeg: 0, knockEventRateHz: 0,
      powerMul: 1, consumptionMul: 1, powerGainPct: 0, powerLossPct: 0, recommended: true,
      note: '전기차 — 옥탄가·노킹 없음(배터리 출력)',
    };
  }
  const fuel = getFuelType(fuelId);
  const margin = fuel.ron - req.ron;
  let knockSeverity = 0, timingRetardDeg = 0, knockEventRateHz = 0, powerMul = 1, gain = 0;
  if (margin < 0) {
    knockSeverity = clamp(-margin / 5, 0, 1);
    timingRetardDeg = r3(knockSeverity * 12);
    knockEventRateHz = r3(knockSeverity * 9);
    powerMul = 1 - knockSeverity * 0.20;
  } else {
    gain = fuel.powerPotential * spec.octaneSensitivity * Math.min(1, (margin + 0.5) / 7);
    powerMul = 1 + gain;
  }
  const consumptionMul = fuel.economyMul * (1 + knockSeverity * 0.12);
  return {
    applicable: true, fuelId: fuel.id, ron: fuel.ron, requiredRon: req.ron,
    knockMargin: r3(margin), knock: margin < 0, knockSeverity: r3(knockSeverity),
    timingRetardDeg, knockEventRateHz, powerMul: r4(powerMul), consumptionMul: r4(consumptionMul),
    powerGainPct: r3(gain * 100), powerLossPct: r3(knockSeverity * 20), recommended: margin >= 0 && fuel.powerPotential > 0,
  };
}

export function computePowerMul(fuelId, carId, opts = {}) {
  return computeCombustion(fuelId, carId, opts).powerMul;
}

// -------------------------------------------------------------------------------------
// 순간 연소량: fuelBurnPerSecond({ fuelId, carId, speedKmh, throttle, rpmFrac, accelMul })
//   복합 소비량 x (0.58 + 0.42 x 스로틀) x (0.90 + 0.10 x RPM비율) x 연료/노킹 배수
//   → L/s = L/100km / 100 x km/h / 3600.  정차(idle) 시 0.00022 L/s x (기준/14.8) (≈ 0.8 L/h)
// -------------------------------------------------------------------------------------
export function fuelBurnPerSecond(drive = {}) {
  const carId = String(drive.carId || '911');
  const spec = getCarFuelSpec(carId);
  const speedKmh = Math.max(0, Number(drive.speedKmh) || 0);
  const throttle = clamp(Number(drive.throttle) || 0, 0, 1);
  const rpmFrac = clamp(Number.isFinite(drive.rpmFrac) ? drive.rpmFrac : 0.35, 0, 1);
  const electric = spec.electric;
  const fuelId = electric ? EV_FUEL.id : (drive.fuelId || 'ron91');
  const fuel = getFuelType(fuelId);
  const comb = electric
    ? { powerMul: 1, consumptionMul: 1, knockSeverity: 0 }
    : computeCombustion(fuelId, carId, { accelMul: drive.accelMul });
  const base = spec.baseConsumptionPer100km;
  if (speedKmh < 0.5) {
    const idleLps = (electric ? 0.00002 : 0.00022 * (base / 14.8));
    return { unit: spec.unit, lps: r4(idleLps), lPer100km: 0, per100: 0, co2gPerKm: 0, consumptionMul: comb.consumptionMul, powerMul: comb.powerMul };
  }
  let per100 = base * (0.58 + 0.42 * throttle) * (0.90 + 0.10 * rpmFrac) * comb.consumptionMul;
  // 노킹이 나면 지연 점화로 출력 대비 연료가 더 든다 (손실분의 절반을 추가 연소로)
  per100 *= (1 + comb.knockSeverity * 0.06);
  const lps = (per100 / 100) * (speedKmh / 3600);
  const co2gPerKm = electric ? 0 : r3(per100 * 23.1);   // 휘발유 2.31 kg CO2/L
  return { unit: spec.unit, lps: r4(lps), lPer100km: r3(per100), per100: r3(per100), co2gPerKm, consumptionMul: comb.consumptionMul, powerMul: comb.powerMul };
}

// 주유 견적: 현재 연료%(탱크 잔량)에서 100%까지 채우는 비용(코인)
export function fuelQuote(q = {}) {
  const carId = String(q.carId || '911');
  const spec = getCarFuelSpec(carId);
  const electric = spec.electric;
  const fuelId = electric ? EV_FUEL.id : (q.fuelId || 'ron91');
  const fuel = getFuelType(fuelId);
  const pct = clamp(Number.isFinite(q.pct) ? q.pct : 0, 0, 100);
  const tankLitres = spec.tankLitres;
  const unitNeeded = tankLitres * (1 - pct / 100);
  const rawWon = unitNeeded * fuel.pricePerLitre;
  const cost = Math.max(1, Math.ceil(rawWon * COINS_PER_WON));
  return {
    applicable: !electric || fuelId === EV_FUEL.id, carId, fuelId, electric,
    tankLitres, unit: spec.unit, pct, unitNeeded: r3(unitNeeded),
    pricePerUnit: fuel.pricePerLitre, rawWon: Math.round(rawWon), cost,
    description: electric
      ? `전력 ${r3(unitNeeded)} kWh x ${fuel.pricePerLitre}원 = ${cost.toLocaleString('ko-KR')}원`
      : `${fuel.code} ${r3(unitNeeded)} L x ${fuel.pricePerLitre}원 = ${cost.toLocaleString('ko-KR')}원`,
  };
}

// -------------------------------------------------------------------------------------
// 연료 탱크 상태 객체
// -------------------------------------------------------------------------------------
export function createFuelTank(carId, fuelId, pct = 100) {
  const spec = getCarFuelSpec(carId);
  const electric = spec.electric;
  const id = electric ? EV_FUEL.id : (FUEL_IDS.includes(fuelId) ? fuelId : 'ron91');
  const p = clamp(Number.isFinite(pct) ? pct : 100, 0, 100);
  return {
    carId: String(carId), electric, fuelId: id, tankLitres: spec.tankLitres,
    litres: r3(spec.tankLitres * p / 100), pct: r3(p), km: 0, usedLitres: 0, avgPer100km: 0,
    low: p <= 12, empty: p <= 0.05,
  };
}

export function fuelTankPct(tank) {
  if (!tank || !tank.tankLitres) return 0;
  return clamp(tank.litres / tank.tankLitres * 100, 0, 100);
}

// 현재 탱크 연료의 예상 복합 소비량(L/100km 또는 kWh/100km)
export function estimateConsumptionPer100km(tank) {
  const spec = getCarFuelSpec(tank.carId);
  const comb = tank.electric ? { consumptionMul: 1 } : computeCombustion(tank.fuelId, tank.carId);
  return r3(spec.baseConsumptionPer100km * comb.consumptionMul);
}

export function fuelRangeKm(tank) {
  const per100 = tank.avgPer100km > 0 ? tank.avgPer100km : estimateConsumptionPer100km(tank);
  if (!per100) return 0;
  return Math.round(tank.litres / per100 * 100);
}

// 탱크 소비(가변 변이). drive = { speedKmh, throttle, rpmFrac, accelMul, dt }
export function updateFuelTank(tank, dt, drive = {}) {
  const burn = fuelBurnPerSecond({ ...drive, carId: tank.carId, fuelId: tank.fuelId });
  const used = burn.lps * dt;
  const km = Math.max(0, (Number(drive.speedKmh) || 0) * dt / 3600);
  tank.litres = Math.max(0, tank.litres - used);
  tank.usedLitres = r4(tank.usedLitres + used);
  tank.km = r4(tank.km + km);
  if (tank.km > 0.001) tank.avgPer100km = r3(tank.usedLitres / tank.km * 100);
  tank.pct = r3(fuelTankPct(tank));
  tank.low = tank.pct <= 12;
  tank.empty = tank.litres <= 0.05;
  return {
    ...burn, usedLitres: r4(used), litres: r3(tank.litres), pct: tank.pct, low: tank.low, empty: tank.empty,
    km: r3(tank.km), avgPer100km: tank.avgPer100km, rangeKm: fuelRangeKm(tank),
  };
}

// 주유(가변 변이). 코인 지갑 숫자를 받아 차감 후 coinsLeft 반환. 연료 등급 전환 가능.
export function refuelTank(tank, fuelId, coins) {
  const spec = getCarFuelSpec(tank.carId);
  const electric = spec.electric;
  const target = electric ? EV_FUEL.id : (FUEL_IDS.includes(fuelId) ? fuelId : tank.fuelId);
  const pct = fuelTankPct(tank);
  if (pct >= 99.5) return { ok: false, reason: 'full', cost: 0, coinsLeft: coins, pct: r3(pct) };
  const quote = fuelQuote({ carId: tank.carId, fuelId: target, pct });
  if (!(coins >= quote.cost)) return { ok: false, reason: 'coins', cost: quote.cost, coinsLeft: coins, need: quote.cost };
  const litresAdded = tank.tankLitres - tank.litres;
  tank.fuelId = target;
  tank.litres = tank.tankLitres;
  tank.pct = 100;
  tank.low = false; tank.empty = false;
  return {
    ok: true, fuelId: target, cost: quote.cost, coinsLeft: r3(coins - quote.cost),
    litresAdded: r3(litresAdded), pct: 100, unit: spec.unit,
  };
}

// =====================================================================================
// 2) TIRES — 4 compounds x 4 surfaces, real wear (4 corners) & grip loss & puncture
// =====================================================================================

// surf = 노면별 타이어 상대 배수(노면 기본 그립 SURFACE_BASE_GRIP 에 곱해진다)
// wearPer100km = 새 타이어 100% → 0% 까지의 기준 주행거리(아스팔트·정상 주행) 역산: wearRate %/km
export const TIRE_TYPES = [
  {
    id: 'all', code: 'ALL', name: '사계절', nameEn: 'ALL-SEASON TOURING', compound: 'touring',
    surf: { asphalt: 1.00, wet: 1.00, snow: 0.72, gravel: 0.84 },
    wearRate: 0.085, aquaFactor: 1.00, pricePerTire: 4200000, color: '#9AA3AD',
    desc: '아스팔트·젖은 길 모두 무난한 사계절 컴파운드. 눈·그래블에서는 약하다.',
  },
  {
    id: 'snow', code: 'SNOW', name: '스노우', nameEn: 'SNOW & ICE', compound: 'winter',
    surf: { asphalt: 0.97, wet: 0.93, snow: 1.22, gravel: 0.76 },
    wearRate: 0.115, aquaFactor: 1.05, pricePerTire: 5200000, color: '#DCE8F5',
    desc: '소프트 컴파운드 + 눈 홈. 눈·빙판에서 그립이 가장 높지만 아스팔트에서 빨리 닳는다.',
  },
  {
    id: 'slick', code: 'SLICK', name: '슬릭', nameEn: 'RACE SLICK', compound: 'race',
    surf: { asphalt: 1.17, wet: 0.58, snow: 0.30, gravel: 0.55 },
    wearRate: 0.190, aquaFactor: 0.62, pricePerTire: 8900000, color: '#E0684A',
    desc: '트랙 전용 무늬 슬릭. 마른 아스팔트 그립이 압도적이지만 수막·눈·그래블에는 치명적.',
  },
  {
    id: 'offroad', code: 'OFFROAD', name: 'AT · MT', nameEn: 'ALL-TERRAIN / MUD-TERRAIN', compound: 'all-terrain',
    surf: { asphalt: 0.93, wet: 0.90, snow: 0.95, gravel: 1.28 },
    wearRate: 0.062, aquaFactor: 0.90, pricePerTire: 6400000, color: '#C8A96A',
    desc: '깊은 블록 패턴. 그래블·비포장에서 최강, 마른 아스팔트에서는 약간 미끄럽고 내구성이 길다.',
  },
];

export const TIRE_IDS = TIRE_TYPES.map((t) => t.id);
export const TIRE_SURFACES = ['asphalt', 'snow', 'wet', 'gravel'];
export const SURFACE_NAMES = { asphalt: '아스팔트', snow: '눈', wet: '젖은 노면', gravel: '그래블' };
export const SURFACE_BASE_GRIP = { asphalt: 1.00, snow: 0.58, wet: 0.86, gravel: 0.80 };
export const TIRE_CORNERS = ['FL', 'FR', 'RL', 'RR'];
export const LEGACY_TIRE_MAP = { snow: 'snow', drift: 'slick' };   // 기존 config.TIRES id 호환

export function getTireType(id) {
  const k = LEGACY_TIRE_MAP[id] || id;
  return TIRE_TYPES.find((t) => t.id === k) || TIRE_TYPES[0];
}
export function mapLegacyTire(id) { return getTireType(id).id; }

// 노면 상태 → 4개 노면 중 하나
export function detectSurface(s = {}) {
  if (s.offRoad === true) return 'gravel';
  if (Number(s.snowAmt) > 0.25) return 'snow';
  if (Number(s.rainAmt) > 0.05) return 'wet';
  if (s.biome === 0 && Number(s.snowAmt) > 0.05) return 'snow';   // alpine
  if ((s.biome === 3 || s.biome === 4) && !s.tunnel && Number(s.wetVal) >= 0.3) return 'wet'; // coast / city
  if (Number(s.wetVal) >= 0.9) return 'wet';
  return 'asphalt';
}

// 마모(0~100%) → 노면별 트레드 그립 계수(1.0 = 새 타이어)
export function treadGripFactor(surface, treadPct) {
  const t = clamp(treadPct, 0, 100) / 100;
  if (surface === 'wet') return r4(0.55 + 0.45 * t);            // 젖은 노면: 마모에 매우 민감(수막)
  if (surface === 'snow') return r4(0.42 + 0.58 * t);           // 눈: 홈 깊이(트레드)가 그립을 좌우
  if (surface === 'gravel') return r4(0.75 + 0.25 * t);
  // 마른 아스팔트: 완만한 하락 + 12% 미만 트레드에서 급락(cliff)
  let f = 1 - 0.20 * Math.pow(1 - t, 1.7);
  if (treadPct < 12) f *= 0.90 + 0.10 * (treadPct / 12);
  return r4(f);
}

// 수막현상 임계 속도(km/h) — 젖은 노면 전용. 트레드가 얕고 슬릭일수록 낮다.
export function aquaplaningSpeedKmh(tireId, treadPct) {
  const tire = getTireType(tireId);
  const t = clamp(treadPct, 0, 100) / 100;
  return Math.round(Math.pow(t, 0.6) * 130 * tire.aquaFactor);
}

// computeGrip — 코너별 마모/펑크 상태에서 실제 그립·최대 횡속도·수막 속도 계산
//   tread: 숫자(전 코너 균일) 또는 { FL, FR, RL, RR }, punctures: 코너 배열
export function computeGrip(opts = {}) {
  const tire = getTireType(opts.tireId || 'all');
  const surface = TIRE_SURFACES.includes(opts.surface) ? opts.surface : 'asphalt';
  const punctures = Array.isArray(opts.punctures) ? opts.punctures : [];
  const norm = (c) => {
    if (typeof opts.tread === 'number') return clamp(opts.tread, 0, 100);
    if (opts.tread && Number.isFinite(opts.tread[c])) return clamp(opts.tread[c], 0, 100);
    return 100;
  };
  const baseMul = SURFACE_BASE_GRIP[surface] * tire.surf[surface];
  const perCorner = {};
  let sum = 0;
  for (const c of TIRE_CORNERS) {
    const tr = norm(c);
    let g = baseMul * treadGripFactor(surface, tr);
    if (punctures.includes(c)) g *= 0.55;
    perCorner[c] = r4(g);
    sum += g;
  }
  const grip = r4(sum / 4);
  const avgTread = TIRE_CORNERS.reduce((s, c) => s + norm(c), 0) / 4;
  return {
    tireId: tire.id, surface, grip,
    latMax: r3(11.0 * grip),                  // 기존 TIRES.latMax 11.0 기준
    traction: grip,                           // 가속 한계에 쓰는 마찰 계수
    aquaplaningKmh: surface === 'wet' ? aquaplaningSpeedKmh(tire.id, avgTread) : null,
    surfaceMul: tire.surf[surface], treadFactor: treadGripFactor(surface, avgTread),
    perCorner, avgTread: r3(avgTread), punctures: punctures.slice(),
  };
}

// -------------------------------------------------------------------------------------
// 타이어 세트 상태(코너 4개 마모도 0~100, 펑크 목록, 주행 거리, 노면별 누적)
// -------------------------------------------------------------------------------------
export function createTireSet(tireId, carId) {
  const id = mapLegacyTire(tireId);
  return {
    carId: String(carId || '911'), tireId: id,
    tread: { FL: 100, FR: 100, RL: 100, RR: 100 },
    km: 0, bySurface: { asphalt: 0, snow: 0, wet: 0, gravel: 0 }, punctures: [],
  };
}

export function avgTreadOf(tireSet) {
  return r3(TIRE_CORNERS.reduce((s, c) => s + tireSet.tread[c], 0) / 4);
}

// 1 km 주행 시 코너별 마모(%p) — 정면: 조향·브레이크, 후면: 슬립(드리프트)·가속 트랙션
export function tireWearPerKm(tireId, surface, opts = {}) {
  const tire = getTireType(tireId);
  const surf = TIRE_SURFACES.includes(surface) ? surface : 'asphalt';
  const surfaceMul = { asphalt: 1.0, wet: 1.08, snow: 1.25, gravel: 2.10 }[surf];
  const slip = clamp(Number(opts.slip) || 0, 0, 1.5);
  const braking = clamp(Number(opts.braking) || 0, 0, 1);
  const throttle = clamp(Number(opts.throttle) || 0, 0, 1);
  const slipMul = 1 + 3.0 * Math.pow(slip, 1.5);
  const front = tire.wearRate * surfaceMul * (0.55 + 0.25 * braking) * slipMul;
  const rear = tire.wearRate * surfaceMul * (0.45 + 1.50 * slip + 0.15 * throttle) * slipMul;
  return { FL: r4(front), FR: r4(front), RL: r4(rear), RR: r4(rear) };
}

// 펑크 위험(1 km 당 확률). 트레드 15% 미만부터 급격히 상승.
export function punctureRiskPerKm(tireId, treadPct, surface = 'asphalt') {
  if (treadPct >= 15) return 0;
  const depth = (15 - clamp(treadPct, 0, 15)) / 15;
  const surfMul = { asphalt: 1.0, wet: 1.5, snow: 1.2, gravel: 3.0 }[surface] || 1;
  const tireMul = getTireType(tireId).id === 'slick' ? 1.4 : 1.0;
  return r4(depth * depth * 0.0012 * surfMul * tireMul);
}

// updateTires — 거리(km)·슬립·브레이크·스로틀로 마모 진행(가변 변이) + 펑크 롤(rng 제공 시)
//   rng: 0..1 난수(테스트 주입). 생략 시 Math.random.
//   반환: { wearAdded, avgTread, lowestCorner, punctures(new), events[] }
export function updateTires(tireSet, drive = {}) {
  const km = Math.max(0, Number(drive.km) || 0);
  const surface = TIRE_SURFACES.includes(drive.surface) ? drive.surface : 'asphalt';
  const tireId = tireSet.tireId;
  const events = [];
  if (km <= 0) return { wearAdded: { FL: 0, FR: 0, RL: 0, RR: 0 }, avgTread: avgTreadOf(tireSet), lowestCorner: null, punctures: [], events };
  const perKm = tireWearPerKm(tireId, surface, drive);
  const wearAdded = {};
  for (let ci = 0; ci < TIRE_CORNERS.length; ci++) {
    const c = TIRE_CORNERS[ci];
    const before = tireSet.tread[c];
    const wear = Math.min(before, perKm[c] * km);
    tireSet.tread[c] = r3(before - wear);
    wearAdded[c] = r4(wear);
    // 펑크 롤 — 코너마다 난수를 다르게 섞어 한 번에 여러 코너가 터지지 않게 한다
    if (!tireSet.punctures.includes(c)) {
      const risk = punctureRiskPerKm(tireId, tireSet.tread[c], surface) * km;
      const raw = Number.isFinite(drive.rng) ? drive.rng : Math.random();
      const rng = (raw + ci * 0.137) % 1;
      if (risk > 0 && rng < risk) {
        tireSet.punctures.push(c);
        events.push({ type: 'puncture', corner: c, tread: tireSet.tread[c], risk });
      }
    }
    if (before >= 15 && tireSet.tread[c] < 15) events.push({ type: 'critical', corner: c, tread: tireSet.tread[c] });
    if (before >= 30 && tireSet.tread[c] < 30) events.push({ type: 'worn', corner: c, tread: tireSet.tread[c] });
    if (before > 0 && tireSet.tread[c] <= 0) events.push({ type: 'bald', corner: c });
  }
  tireSet.km = r3(tireSet.km + km);
  tireSet.bySurface[surface] = r3((tireSet.bySurface[surface] || 0) + km);
  let lowestCorner = null;
  for (const c of TIRE_CORNERS) if (lowestCorner === null || tireSet.tread[c] < tireSet.tread[lowestCorner]) lowestCorner = c;
  return { wearAdded, avgTread: avgTreadOf(tireSet), lowestCorner, punctures: events.filter((e) => e.type === 'puncture').map((e) => e.corner), events };
}

export function tireStatus(tireSet) {
  if (tireSet.punctures.length > 0) return 'puncture';
  const avg = avgTreadOf(tireSet);
  if (avg < 15) return 'critical';
  if (avg < 30) return 'worn';
  return 'ok';
}

// 교체 견적: 지정 코너(기본 4개)의 새 타이어 가격 합계 — 타이어 종류 변경 가능(전 4개 교체 시)
export function tireQuote(tireId, corners = TIRE_CORNERS) {
  const tire = getTireType(tireId);
  const list = Array.isArray(corners) ? corners.filter((c) => TIRE_CORNERS.includes(c)) : TIRE_CORNERS;
  return { tireId: tire.id, corners: list, perTire: tire.pricePerTire, total: tire.pricePerTire * list.length, count: list.length };
}

// 교체 처리(가변 변이): 마모/펑크 코너를 새 타이어(100%)로. newTireId 를 주고 코너가 4개면 컴파운드 변경.
export function replaceTires(tireSet, corners, coins, opts = {}) {
  const list = (Array.isArray(corners) ? corners : TIRE_CORNERS).filter((c) => TIRE_CORNERS.includes(c));
  if (!list.length) return { ok: false, reason: 'no_corners', cost: 0, coinsLeft: coins };
  const targetTire = opts.newTireId ? mapLegacyTire(opts.newTireId) : tireSet.tireId;
  if (opts.newTireId && list.length < 4) return { ok: false, reason: 'set_only', cost: 0, coinsLeft: coins }; // 컴파운드 변경은 4본 세트
  const quote = tireQuote(targetTire, list);
  if (!(coins >= quote.total)) return { ok: false, reason: 'coins', cost: quote.total, coinsLeft: coins, need: quote.total };
  for (const c of list) {
    tireSet.tread[c] = 100;
    tireSet.punctures = tireSet.punctures.filter((p) => p !== c);
  }
  if (opts.newTireId && list.length === 4) tireSet.tireId = targetTire;
  return { ok: true, cost: quote.total, coinsLeft: r3(coins - quote.total), corners: list, tireId: tireSet.tireId };
}

// 통합/UI 도우미: 세트 전체 상태 요약
export function tireSummary(tireSet) {
  const tire = getTireType(tireSet.tireId);
  const avg = avgTreadOf(tireSet);
  const status = tireStatus(tireSet);
  const grips = {};
  for (const s of TIRE_SURFACES) grips[s] = computeGrip({ tireId: tireSet.tireId, tread: tireSet.tread, surface: s, punctures: tireSet.punctures }).grip;
  return {
    tireId: tire.id, tireName: tire.name, avgTread: avg, status, km: tireSet.km,
    punctures: tireSet.punctures.slice(), gripBySurface: grips,
    warning: status === 'puncture' ? `펑크(${tireSet.punctures.join(', ')}) — 그립 45% 손실, 즉시 교체 필요`
      : status === 'critical' ? `트레드 ${avg.toFixed(0)}% — 펑크 위험, 교체 권장`
      : status === 'worn' ? `트레드 ${avg.toFixed(0)}% — 젖은 노면·눈 그립 저하` : '양호',
  };
}
