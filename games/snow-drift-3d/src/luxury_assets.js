// SNOW DRIFT 3D — V4.8 「하이엔드 자산 · 럭셔리 소비」 pure-logic module (no three.js / DOM dependency).
//
//   ① 상업 빌딩 4곳 (카페 · 편의점 · 세차 체인 · 호텔) — 도심 상업지구에 실제 3D 건물(입장 가능)로 배치.
//      인수(코인 차감) → 보유하는 동안 60초 주기로 매출이 발생(실시간 누적) → [수령] 또는 [자동 적립] → 매각(70% 환급 + 미수령 정산).
//   ② 해안 요트 · 선착장 — 노을 해안 선착장(pier) 끝에 정박한 62ft 요트. 구매 후 승선 → 데크 투어 / 수상 조종(실제 속도·조향·좌초 경계).
//   ③ 헬리패드 · 헬리콥터 — 도심 외곽 24×24 m 헬리패드(원형 H 패드 · 유도등 · 윈드삭). 구매 후 탑승 → 로터 스풀업 → 실제 이착륙·상승/하강·선회·전진 비행(고도 0~150 m).
//   ④ 희귀 한정판 슈퍼카 3종 × 시리얼 #001~#100 — 시리얼 지정 구매(번호별 프리미엄 가격) + 경매(입찰 → 타이머 정산 낙찰 / 즉시구매).
//      보유 시 실제 차고 편입(베이스 차량 + 한정판 마감 + 3D 시리얼 배지 + HUD 배지).
//   ⑤ 총자산 = 현금 + 보유 차량 + 부동산 + 상업 빌딩 + 한정판 + 요트 + 헬기 실시간 계산 → SILVER → GOLD → BLACK 멤버십 카드 자동 승급.
//      '억만장자 리더보드' — 오프라인은 '로컬 기록'(정직 표기, 다른 플레이어 없음 · 가짜 순위 없음), 온라인은 같은 방의 실제 플레이어
//      asset_report → 서버 asset_board (server/src/protocol.js · room_core.js).
//
// All numbers here are the single source of truth used by main.js, the 3D scene, the panels, the server protocol and functest.
// Storage: save.v48 (localStorage `snowdrift3d.save.v1`).

import { WORLD30, makeObb, obbSeparation, obbRoadDistance } from './world30_layout.js';

const num = (v, fb = 0) => { const n = Number(v); return Number.isFinite(n) ? n : fb; };
const int = (v, lo, hi, fb = lo) => { const n = Math.round(num(v, fb)); return Math.max(lo, Math.min(hi, n)); };
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const r2 = (v) => Math.round(v * 100) / 100;
const clone = (o) => (o == null ? null : JSON.parse(JSON.stringify(o)));

export const V48_RULES = Object.freeze({
  CYCLE_MS: 60_000,                 // one income cycle = 60 s of play / wall-clock time
  OFFLINE_CAP_MS: 12 * 3600_000,    // bottom buildings accrue at most 12 h of unpaid income while the game is closed (honest cap)
  SELL_REFUND: 0.70,                // selling a commercial building returns 70 % of the purchase price (+ unpaid income)
  HOUSE_AUCTION_MS: 180_000,        // limited-car house auction: 3 minutes from the first bid
  AUCTION_SLOT_MS: 600_000,         // the house 'today's drop' serial rotates every 10 minutes (deterministic)
  SERIAL_MAX: 100,
  MAX_PRICE: 9_999_999_999,
  REPORT_MIN_MS: 8_000,             // online asset_report rate limit (client side)
  MIN_BID_STEP: 1_000_000,
});

// =====================================================================================
// ① COMMERCIAL BUILDINGS — 4 city businesses (enterable 3D buildings, passive income)
// =====================================================================================
export const COMMERCIAL_DEFS = Object.freeze([
  Object.freeze({
    id: 'biz_cafe', name: '카페 아틀리에', en: 'ATELIER COFFEE', kind: '카페', price: 24000000, incomePerMin: 360000,
    tpl: 'cafe', len: 16, depth: 10, h: 6.2, color: 0x26211d, accent: 0xD9B877,
    desc: '네온 도심 모퉁이 카페 — 스페셜티 원두와 디저트 매출이 1분마다 들어옵니다.',
    cands: [{ ci: 73, off: 120, side: 1 }, { ci: 73, off: 280, side: -1 }, { ci: 72, off: 240, side: 1 }, { ci: 74, off: 140, side: -1 }, { ci: 69, off: 260, side: 1 }],
  }),
  Object.freeze({
    id: 'biz_mart', name: '나이트 마트 24', en: 'NIGHT MART 24', kind: '편의점', price: 36000000, incomePerMin: 580000,
    tpl: 'mart', len: 16, depth: 10, h: 5.6, color: 0x1d232a, accent: 0x5FD4FF,
    desc: '24시간 편의점 — 밤낮없는 유동 인구와 즉석식품 매출.',
    cands: [{ ci: 73, off: 280, side: -1 }, { ci: 72, off: 80, side: 1 }, { ci: 74, off: 80, side: 1 }, { ci: 70, off: 240, side: -1 }, { ci: 68, off: 260, side: 1 }],
  }),
  Object.freeze({
    id: 'biz_wash', name: '스파 클린 세차 체인', en: 'SPA CLEAN WASH CHAIN', kind: '세차 체인', price: 58000000, incomePerMin: 980000,
    tpl: 'garage', len: 20, depth: 12, h: 6.8, color: 0x1c2026, accent: 0x4FC3D9,
    desc: '자동 세차 베이 6기 · 손세차 스튜디오 체인 — 동호회 단체 예약까지 돌아갑니다.',
    cands: [{ ci: 74, off: 100, side: 1 }, { ci: 73, off: 140, side: -1 }, { ci: 72, off: 260, side: 1 }, { ci: 70, off: 200, side: 1 }, { ci: 66, off: 240, side: -1 }],
  }),
  Object.freeze({
    id: 'biz_hotel', name: '오로라 그랜드 호텔', en: 'AURORA GRAND HOTEL', kind: '호텔', price: 120000000, incomePerMin: 2150000,
    tpl: 'public', len: 22, depth: 14, h: 13.5, color: 0x16181f, accent: 0xC8A96A,
    desc: '스카이라인 랜드마크 호텔 — 스위트 · 연회장 · 루프탑 바. 도심 최고 객단가.',
    cands: [{ ci: 74, off: 240, side: 1 }, { ci: 73, off: 300, side: 1 }, { ci: 71, off: 200, side: -1 }, { ci: 67, off: 240, side: 1 }, { ci: 64, off: 220, side: 1 }],
  }),
]);
export const COMMERCIAL_IDS = Object.freeze(COMMERCIAL_DEFS.map((d) => d.id));
export const commercialDef = (id) => COMMERCIAL_DEFS.find((d) => d.id === id) || null;

// =====================================================================================
// ② YACHT — moored at the coast pier (s 19,000 · seaward +lat) · water steering / deck tour
// =====================================================================================
export const YACHT_DEF = Object.freeze({
  id: 'yacht', name: 'SUNSET 62 요트', en: 'SUNSET 62 FLYBRIDGE', price: 2500000000,
  len: 21.5, beam: 5.4, hullH: 2.6,
  // the pier landmark sits at s = 47*400 + 200 = 19,000 · deck reaches lat 57 on the seaward (+lat) side, deck top y ≈ 0.41
  marina: Object.freeze({ s: 19000, side: 1, pierLen: 26, pierDepth: 46, latFront: 11.0, deckTopY: 0.41, seaY: -2.55 }),
  berth: Object.freeze({ s: 19006, lat: 64.5 }),                 // moored just off the pier head
  maxSpeed: 12.5, accel: 2.6, reverse: 3.2, brake: 3.6, drag: 0.42, turnRate: 0.72, bank: 0.16,
  bounds: Object.freeze({ s0: 16080, s1: 23520, latMin: 15.5, latMax: 140 }),
  tour: Object.freeze({ radius: 19.0, height: 5.4, period: 26, lookY: 2.2 }),
  approachS: 70, maxBoardKmh: 4,
  desc: '노을 해안도로 선착장에 정박한 62ft 플라이브리지 요트 — 승선하면 데크 투어 또는 직접 수상 조종.',
});

// =====================================================================================
// ③ HELIPAD + HELICOPTER — city outskirts 24×24 m pad · real take-off / climb / turn / cruise / land
// =====================================================================================
export const HELI_DEF = Object.freeze({
  id: 'heli', name: 'AEROX X1 헬리콥터', en: 'AEROX X1 LIGHT HELI', price: 4800000000,
  pad: Object.freeze({ len: 24, depth: 24, front: 15.0 }),
  // candidates for the 24×24 m pad (city outskirts — checked against every world footprint by OBB SAT)
  cands: [{ ci: 74, off: 180, side: 1 }, { ci: 73, off: 60, side: 1 }, { ci: 59, off: 300, side: -1 }, { ci: 60, off: 200, side: -1 }],
  padRadius: 9.6,
  maxAlt: 150, climbRate: 6.5, descendRate: 5.2, maxSpeed: 27, accel: 4.4, drag: 0.62, yawRate: 1.25, rotorSpoolMs: 1600,
  approachS: 34, maxBoardKmh: 4,
  desc: '도심 외곽 전용 헬리패드 — 로터를 올리고 실제로 이륙·상승·선회·착륙하는 경량 헬리콥터.',
});

// =====================================================================================
// ④ LIMITED-EDITION SUPERCARS — 3 models × serials #001..#100
//    A limited car is a real garage car: the base GLB + exclusive finish + 3D serial badge (no new external assets).
// =====================================================================================
export const LIMITED_DEFS = Object.freeze([
  Object.freeze({
    id: 'lim_aurora', name: 'MARVELLA AURORA V12', en: 'MARVELLA AURORA V12', baseCarId: 'supercar', baseCarName: '미드엔진 슈퍼카',
    basePrice: 650000000, paint: 0x10304f, caliper: 0xC8A96A, rim: 0xC8A96A, accent: '#C8A96A',
    desc: 'V12 미드엔진 · 미드나이트 사파이어 한정 마감 · 골드 단조 휠 · 100대 한정.',
  }),
  Object.freeze({
    id: 'lim_onyx', name: 'AEROX ONYX RS', en: 'AEROX ONYX RS', baseCarId: 'lamborghini_centenario', baseCarName: 'VALENTE V-10 Fiamma',
    basePrice: 1400000000, paint: 0x0B0C10, caliper: 0xD9B877, rim: 0xD9B877, accent: '#D9B877',
    desc: '온픽스 블랙 + 골드 리무진 휠 · 카본 에어로 · 100대 한정.',
  }),
  Object.freeze({
    id: 'lim_phoenix', name: 'KORSEN PHOENIX GT', en: 'KORSEN PHOENIX GT', baseCarId: 'ferrari_288_gto', baseCarName: 'MARVELLA M-8 Lampo',
    basePrice: 500000000, paint: 0x8E1420, caliper: 0xE8C46A, rim: 0xE8C46A, accent: '#E8C46A',
    desc: '클래식 슈퍼카 레스토모드 · 피닉스 크림슨 + 골드 트림 · 100대 한정.',
  }),
]);
export const LIMITED_IDS = Object.freeze(LIMITED_DEFS.map((d) => d.id));
export const limitedDef = (id) => LIMITED_DEFS.find((d) => d.id === id) || null;

/** Serial price multiplier: #001 = 3.0× · #002–#010 = 1.6× · #011–#050 = 1.2× · #051–#100 = 1.0× (rounded to 만 원 = 10,000). */
export function serialTier(serial) {
  const n = Math.round(Number(serial));
  if (n === 1) return { id: 'one', mult: 3.0, label: '넘버 원' };
  if (n >= 2 && n <= 10) return { id: 'top10', mult: 1.6, label: '톱 10' };
  if (n >= 11 && n <= 50) return { id: 'low50', mult: 1.2, label: '로우 50' };
  return { id: 'std', mult: 1.0, label: '스탠다드' };
}
export function serialPrice(def, serial) {
  const d = typeof def === 'string' ? limitedDef(def) : def;
  if (!d) return 0;
  const s = Math.round(Number(serial));
  if (!Number.isFinite(s) || s < 1 || s > V48_RULES.SERIAL_MAX) return 0;
  return Math.round(d.basePrice * serialTier(s).mult / 10000) * 10000;
}
export function fmtSerial(serial) { return '#' + String(Math.max(0, Math.round(Number(serial) || 0))).padStart(3, '0'); }
export function serialKey(modelId, serial) { return modelId + ':' + Math.round(Number(serial)); }

// =====================================================================================
// ⑤ MEMBERSHIP TIERS — SILVER → GOLD → BLACK (auto promotion from live total assets)
// =====================================================================================
export const MEMBERSHIP_TIERS = Object.freeze([
  Object.freeze({ id: 'silver', name: 'SILVER', ko: '실버', min: 0, accent: '#C9D1DB', desc: '모든 드라이버의 기본 멤버십 — 총자산 0원 이상' }),
  Object.freeze({ id: 'gold', name: 'GOLD', ko: '골드', min: 600000000, accent: '#E3C98E', desc: '총자산 6억 원 이상 — 골드 멤버십 카드 자동 발급' }),
  Object.freeze({ id: 'black', name: 'BLACK', ko: '블랙', min: 2000000000, accent: '#C8A96A', desc: '총자산 20억 원 이상 — 블랙 카드 · 최상위 등급' }),
]);
export function tierForTotal(total) {
  const t = num(total, 0);
  let cur = MEMBERSHIP_TIERS[0];
  for (const m of MEMBERSHIP_TIERS) if (t >= m.min) cur = m;
  const next = MEMBERSHIP_TIERS.find((m) => m.min > t) || null;
  const span = next ? next.min - cur.min : 1;
  const progress = next ? clamp((t - cur.min) / span, 0, 1) : 1;
  return { cur, next, progress: r2(progress), toNext: next ? Math.max(0, next.min - t) : 0 };
}
export const assetTierId = (total) => tierForTotal(total).cur.id;

// =====================================================================================
// ⑥ PLACEMENT — 4 commercial buildings + 1 helipad resolved against every world30 footprint (OBB SAT)
// =====================================================================================
function fitSlot(track, placed, cand, len, depth, front, minGap) {
  const obb = makeObb(track, cand.s, cand.side, cand.side * front, depth, len);
  const clear = obbRoadDistance(track, obb) - WORLD30.roadHalf;
  if (clear < WORLD30.roadClear) return null;
  for (const p of placed) if (obbSeparation(obb, p.obb) < minGap) return null;
  return obb;
}

export function placeV48(track, layout, extraFootprints = []) {
  const placed = (layout.footprints || []).slice().concat(extraFootprints || []);
  const commercial = [];
  const newFoot = [];
  for (const def of COMMERCIAL_DEFS) {
    let found = null;
    for (const c of def.cands) {
      for (const shift of [0, 20, -20, 40, -40, 60, -60]) {
        const cand = { s: c.ci * WORLD30.chunkLen + c.off + shift, side: c.side };
        if (cand.s < c.ci * WORLD30.chunkLen + 40 || cand.s > (c.ci + 1) * WORLD30.chunkLen - 40) continue;
        const obb = fitSlot(track, placed, cand, def.len, def.depth, WORLD30.front, WORLD30.buildingGap);
        if (obb) { found = { ...cand, obb, ci: c.ci }; break; }
      }
      if (found) break;
    }
    if (!found) { commercial.push({ id: def.id, bizId: def.id, missing: true }); continue; }
    commercial.push({
      id: def.id, bizId: def.id, kind: 'biz', zone: 'city', ci: found.ci, s: found.s, side: found.side, lat: found.side * 11.0, latFront: found.side * WORLD30.front,
      len: def.len, depth: def.depth, h: def.h, name: def.name, en: def.en, role: 'owner', action: 'biz-' + def.id, tpl: def.tpl, job: null, color: def.color, accent: def.accent,
      biz: def.kind, basePrice: def.price, incomePerMin: def.incomePerMin,
    });
    const fp = { id: 'biz:' + def.id, kind: 'biz', zone: 'city', ci: found.ci, s: found.s, side: found.side, latFront: found.side * WORLD30.front, depth: def.depth, len: def.len, roadClearReq: WORLD30.roadClear, obb: found.obb };
    placed.push(fp); newFoot.push(fp);
  }
  // helipad (24×24 m flat pad on the city outskirts)
  let helipad = null;
  {
    const P = HELI_DEF.pad;
    let found = null;
    for (const c of HELI_DEF.cands) {
      for (const shift of [0, 20, -20, 40, -40, 60, -60]) {
        const cand = { s: c.ci * WORLD30.chunkLen + c.off + shift, side: c.side };
        if (cand.s < c.ci * WORLD30.chunkLen + 50 || cand.s > (c.ci + 1) * WORLD30.chunkLen - 50) continue;
        const obb = fitSlot(track, placed, cand, P.len, P.depth, P.front, WORLD30.buildingGap);
        if (obb) { found = { ...cand, obb, ci: c.ci }; break; }
      }
      if (found) break;
    }
    if (found) {
      helipad = { id: 'helipad', kind: 'helipad', zone: 'city', ci: found.ci, s: found.s, side: found.side, len: P.len, depth: P.depth, latFront: found.side * P.front, lat: found.side * (P.front + P.depth / 2), obb: found.obb };
      const fp = { id: 'helipad', kind: 'helipad', zone: 'city', ci: found.ci, s: found.s, side: found.side, latFront: found.side * P.front, depth: P.depth, len: P.len, roadClearReq: WORLD30.roadClear, obb: found.obb };
      placed.push(fp); newFoot.push(fp);
    }
  }
  // audit — road clearance + pairwise separation for every new footprint
  const audit = { ok: true, count: 0, roadOk: 0, overlaps: 0, minGap: Infinity, missing: 0, helipad: !!helipad };
  for (const v of commercial) { if (v.missing) { audit.missing += 1; audit.ok = false; continue; } audit.count += 1; }
  if (helipad) audit.count += 1; else audit.ok = false;
  for (const fp of newFoot) {
    const clear = obbRoadDistance(track, fp.obb) - WORLD30.roadHalf;
    if (clear >= WORLD30.roadClear) audit.roadOk += 1; else audit.ok = false;
    for (const p of placed) {
      if (p === fp) continue;
      const gap = obbSeparation(fp.obb, p.obb);
      if (gap < 0) audit.overlaps += 1;
      if (gap < audit.minGap) audit.minGap = gap;
    }
  }
  audit.minGap = Number.isFinite(audit.minGap) ? Math.round(audit.minGap * 100) / 100 : null;
  if (audit.overlaps > 0) audit.ok = false;
  return { commercial, commercialAudit: audit, helipad, footprints: placed, newFootprints: newFoot };
}

// =====================================================================================
// ⑦ SAVE — default + sanitizer (old / broken saves stay safe)
// =====================================================================================
export function defaultV48Save() {
  return {
    version: 1,
    commercial: { owned: [], acc: {}, auto: false, stats: { bought: 0, sold: 0, spent: 0, earned: 0, claimed: 0, cycles: 0 }, last: null },
    vehicles: {
      yacht: { owned: false, at: 0, trips: 0, seconds: 0, km: 0, topKmh: 0 },
      heli: { owned: false, at: 0, flights: 0, seconds: 0, maxAlt: 0, maxKmh: 0, landings: 0 },
    },
    limited: { owned: [], equipped: null, auctions: [], stats: { bought: 0, spent: 0, won: 0, expired: 0, failed: 0, viaDirect: 0, viaBuyNow: 0 }, last: null, seq: 1 },
    board: { best: 0, bestAt: 0, tier: 'silver', reports: 0, lastReportAt: 0 },
    updatedAt: 0,
  };
}

export function migrateV48(raw) {
  const out = defaultV48Save();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  // commercial
  const c = raw.commercial && typeof raw.commercial === 'object' ? raw.commercial : {};
  if (Array.isArray(c.owned)) for (const id of c.owned) if (COMMERCIAL_IDS.includes(id) && !out.commercial.owned.includes(id)) out.commercial.owned.push(id);
  if (c.acc && typeof c.acc === 'object') {
    for (const id of out.commercial.owned) {
      const a = c.acc[id]; if (!a || typeof a !== 'object') continue;
      out.commercial.acc[id] = { unclaimed: clamp(num(a.unclaimed, 0), 0, 1e17), total: int(a.total, 0, 1e17, 0), lastAt: int(a.lastAt, 0, 4e12, 0), ownedAt: int(a.ownedAt, 0, 4e12, 0), cycles: int(a.cycles, 0, 1e9, 0) };
    }
  }
  out.commercial.auto = !!c.auto;
  if (c.stats && typeof c.stats === 'object') for (const k of Object.keys(out.commercial.stats)) out.commercial.stats[k] = int(c.stats[k], 0, 1e17, 0);
  out.commercial.last = c.last && typeof c.last === 'object' ? clone(c.last) : null;
  // vehicles
  const v = raw.vehicles && typeof raw.vehicles === 'object' ? raw.vehicles : {};
  for (const kind of ['yacht', 'heli']) {
    const r = v[kind]; if (!r || typeof r !== 'object') continue;
    out.vehicles[kind].owned = !!r.owned; out.vehicles[kind].at = int(r.at, 0, 4e12, 0);
    if (kind === 'yacht') { out.vehicles.yacht.trips = int(r.trips, 0, 1e9, 0); out.vehicles.yacht.seconds = int(r.seconds, 0, 1e12, 0); out.vehicles.yacht.km = clamp(num(r.km, 0), 0, 1e9); out.vehicles.yacht.topKmh = clamp(num(r.topKmh, 0), 0, 999); }
    else { out.vehicles.heli.flights = int(r.flights, 0, 1e9, 0); out.vehicles.heli.seconds = int(r.seconds, 0, 1e12, 0); out.vehicles.heli.maxAlt = clamp(num(r.maxAlt, 0), 0, 9999); out.vehicles.heli.maxKmh = clamp(num(r.maxKmh, 0), 0, 999); out.vehicles.heli.landings = int(r.landings, 0, 1e9, 0); }
  }
  // limited
  const l = raw.limited && typeof raw.limited === 'object' ? raw.limited : {};
  const seen = new Set();
  if (Array.isArray(l.owned)) {
    for (const r of l.owned) {
      if (!r || typeof r !== 'object') continue;
      const def = limitedDef(r.model); const serial = int(r.serial, 0, V48_RULES.SERIAL_MAX + 1, 0);
      if (!def || serial < 1 || serial > V48_RULES.SERIAL_MAX) continue;
      const id = serialKey(def.id, serial); if (seen.has(id)) continue; seen.add(id);
      out.limited.owned.push({ id, model: def.id, serial, price: int(r.price, 0, V48_RULES.MAX_PRICE, serialPrice(def, serial)), at: int(r.at, 0, 4e12, 0), via: ['direct', 'auction', 'buynow'].includes(r.via) ? r.via : 'direct' });
    }
  }
  out.limited.equipped = typeof l.equipped === 'string' && seen.has(l.equipped) ? l.equipped : null;
  if (Array.isArray(l.auctions)) {
    for (const a of l.auctions) {
      if (!a || typeof a !== 'object' || a.status !== 'active') continue;
      const def = limitedDef(a.model); const serial = int(a.serial, 0, V48_RULES.SERIAL_MAX + 1, 0);
      if (!def || serial < 1 || serial > V48_RULES.SERIAL_MAX || seen.has(serialKey(def.id, serial))) continue;
      out.limited.auctions.push({
        model: def.id, serial, startPrice: int(a.startPrice, 1, V48_RULES.MAX_PRICE, serialPrice(def, serial)), bidStep: int(a.bidStep, V48_RULES.MIN_BID_STEP, 1e9, V48_RULES.MIN_BID_STEP),
        buyNow: a.buyNow == null ? null : int(a.buyNow, 2, V48_RULES.MAX_PRICE, 0), topBid: a.topBid == null ? null : int(a.topBid, 1, V48_RULES.MAX_PRICE, 0),
        topBidder: a.topBidder === 'me' ? 'me' : null, bidCount: int(a.bidCount, 0, 9999, 0), status: 'active', createdAt: int(a.createdAt, 0, 4e12, 0), endsAt: int(a.endsAt, 0, 4e12, 0),
      });
    }
  }
  if (l.stats && typeof l.stats === 'object') for (const k of Object.keys(out.limited.stats)) out.limited.stats[k] = int(l.stats[k], 0, 1e17, 0);
  out.limited.last = l.last && typeof l.last === 'object' ? clone(l.last) : null;
  out.limited.seq = int(l.seq, 1, 1e9, 1);
  // board
  const b = raw.board && typeof raw.board === 'object' ? raw.board : {};
  out.board.best = int(b.best, 0, 1e17, 0); out.board.bestAt = int(b.bestAt, 0, 4e12, 0);
  out.board.tier = ['silver', 'gold', 'black'].includes(b.tier) ? b.tier : 'silver';
  out.board.reports = int(b.reports, 0, 1e9, 0); out.board.lastReportAt = int(b.lastReportAt, 0, 4e12, 0);
  out.updatedAt = int(raw.updatedAt, 0, 4e12, 0);
  return out;
}

// =====================================================================================
// ⑧ SYSTEMS — createLuxurySystem (mutates save.v48 & save.coins, calls persist())
// =====================================================================================
export function createLuxurySystem(opts = {}) {
  const save = opts.save || {};
  if (!save.v48) save.v48 = defaultV48Save();
  const S = save.v48;
  const now = opts.now || (() => Date.now());
  const persist = opts.persist || (() => {});
  const getSelfId = opts.getSelfId || (() => 'me');
  const getSelfName = opts.getSelfName || (() => '나');
  const isOnline = opts.isOnline || (() => false);
  const onSend = opts.onSend || null;                  // (type, payload) => bool — online asset_report
  const getExtraAssets = opts.getExtraAssets || (() => ({ carValue: 0, propertyValue: 0 }));   // main.js: garage cars + real estate book value
  const events = [];
  let board = null;                                    // latest online asset_board (real players only · never persisted)

  function emit(ev) { ev.t = ev.t || now(); events.push(ev); if (events.length > 80) events.shift(); S.last = ev; if (String(ev.type).startsWith('limited')) S.limited.last = ev; else if (String(ev.type).startsWith('biz') || String(ev.type).startsWith('rent')) S.commercial.last = ev; return ev; }
  function touch() { S.updatedAt = now(); persist(); }
  function coins() { return Math.max(0, Math.floor(num(save.coins, 0))); }
  function spend(n) { save.coins = Math.max(0, Math.floor(num(save.coins, 0)) - n); if (save.stats && Number.isFinite(save.stats.spent)) save.stats.spent += n; }

  // ---------------- ① commercial passive income ----------------
  function accOf(id) {
    if (!S.commercial.acc[id]) S.commercial.acc[id] = { unclaimed: 0, total: 0, lastAt: 0, ownedAt: now(), cycles: 0 };
    return S.commercial.acc[id];
  }
  function ownsBiz(id) { return S.commercial.owned.includes(id); }

  /** Accrue every owned building up to `nowMs` (capped at OFFLINE_CAP_MS per gap) and auto-collect when the toggle is ON. */
  function accrue(nowMs) {
    const t = num(nowMs, now());
    let changed = false, autoPaid = 0;
    for (const id of S.commercial.owned) {
      const def = commercialDef(id); if (!def) continue;
      const a = accOf(id);
      if (!a.lastAt) { a.lastAt = t; a.ownedAt = a.ownedAt || t; changed = true; continue; }
      let dt = t - a.lastAt;
      if (dt <= 0) continue;
      if (dt > V48_RULES.OFFLINE_CAP_MS) dt = V48_RULES.OFFLINE_CAP_MS;      // honest cap: max 12 h of unpaid income per gap
      a.unclaimed += def.incomePerMin * dt / 60000;
      a.lastAt = t; changed = true;
      if (S.commercial.auto) {
        const amt = Math.floor(a.unclaimed);
        if (amt >= 1) {
          a.unclaimed -= amt; a.total += amt; a.cycles += 1;
          save.coins = coins() + amt;
          S.commercial.stats.earned += amt; S.commercial.stats.claimed += amt; S.commercial.stats.cycles += 1;
          autoPaid += amt;
        }
      }
    }
    if (autoPaid > 0) { emit({ type: 'rent_auto', amount: autoPaid }); changed = true; }
    return { changed, autoPaid };
  }

  function buyCommercial(id) {
    const def = commercialDef(id); if (!def) return { ok: false, reason: 'unknown_business' };
    if (ownsBiz(id)) return { ok: false, reason: 'already_owned' };
    if (coins() < def.price) return { ok: false, reason: 'insufficient_coins', need: def.price, coins: coins() };
    const t = now();
    spend(def.price);
    S.commercial.owned.push(id);
    S.commercial.acc[id] = { unclaimed: 0, total: 0, lastAt: t, ownedAt: t, cycles: 0 };
    S.commercial.stats.bought += 1; S.commercial.stats.spent += def.price;
    emit({ type: 'biz_bought', id, name: def.name, price: def.price });
    touch();
    return { ok: true, id, name: def.name, price: def.price, coins: coins() };
  }

  function sellCommercial(id) {
    const def = commercialDef(id); if (!def) return { ok: false, reason: 'unknown_business' };
    if (!ownsBiz(id)) return { ok: false, reason: 'not_owned' };
    const t = now();
    accrue(t);
    const a = accOf(id);
    const unpaid = Math.floor(a.unclaimed);
    const refund = Math.floor(def.price * V48_RULES.SELL_REFUND);
    const payout = refund + unpaid;
    save.coins = coins() + payout;
    S.commercial.stats.sold += 1; S.commercial.stats.earned += unpaid; S.commercial.stats.claimed += unpaid;
    S.commercial.owned = S.commercial.owned.filter((x) => x !== id); delete S.commercial.acc[id];
    emit({ type: 'biz_sold', id, name: def.name, refund, unpaid, payout });
    touch();
    return { ok: true, id, refund, unpaid, payout, coins: coins() };
  }

  /** Collect the unpaid income of one building (or all when id is null). */
  function claim(id) {
    const t = now();
    accrue(t);
    const ids = id ? [id] : S.commercial.owned.slice();
    let total = 0; const parts = [];
    for (const bid of ids) {
      if (!ownsBiz(bid)) continue;
      const a = accOf(bid); const amt = Math.floor(a.unclaimed);
      if (amt < 1) continue;
      a.unclaimed -= amt; a.total += amt; a.cycles += 1; total += amt; parts.push({ id: bid, amount: amt });
    }
    if (total > 0) {
      save.coins = coins() + total;
      S.commercial.stats.earned += total; S.commercial.stats.claimed += total; S.commercial.stats.cycles += 1;
      emit({ type: 'rent_claimed', amount: total, parts });
      touch();
    }
    return { ok: total > 0, amount: total, parts, coins: coins() };
  }
  function setAuto(on) { S.commercial.auto = !!on; touch(); return S.commercial.auto; }

  function commercialList(nowMs) {
    const t = nowMs == null ? now() : nowMs;
    return COMMERCIAL_DEFS.map((def) => {
      const owned = ownsBiz(def.id);
      const a = owned ? accOf(def.id) : null;
      // preview accrual without mutating: current unpaid = stored + elapsed since lastAt (capped)
      let pending = 0;
      if (a && a.lastAt) { let dt = t - a.lastAt; if (dt > 0) { if (dt > V48_RULES.OFFLINE_CAP_MS) dt = V48_RULES.OFFLINE_CAP_MS; pending = def.incomePerMin * dt / 60000; } }
      const unclaimed = owned ? (a.unclaimed + pending) : 0;
      const total = owned ? a.total : 0;
      const payback = def.price > 0 ? (total / def.price) : 0;                 // 회수율: 누적 수익 ÷ 매입가
      return {
        id: def.id, name: def.name, en: def.en, kind: def.kind, desc: def.desc, tpl: def.tpl, len: def.len, depth: def.depth, h: def.h, accent: def.accent,
        price: def.price, incomePerMin: def.incomePerMin, refund: Math.floor(def.price * V48_RULES.SELL_REFUND), owned,
        unclaimed: Math.floor(unclaimed), total, cycles: a ? a.cycles : 0, payback: r2(payback), paybackPct: Math.round(payback * 100), ownedAt: a ? a.ownedAt : 0,
        paybackLeftMin: owned ? Math.max(0, Math.ceil((def.price - total) / def.incomePerMin)) : Math.ceil(def.price / def.incomePerMin),
      };
    });
  }

  // ---------------- ② ③ yacht · helicopter ----------------
  function vehicleState(kind) { return S.vehicles[kind] || null; }
  function ownsVehicle(kind) { return !!(S.vehicles[kind] && S.vehicles[kind].owned); }
  function buyVehicle(kind) {
    const def = kind === 'yacht' ? YACHT_DEF : kind === 'heli' ? HELI_DEF : null;
    if (!def) return { ok: false, reason: 'unknown_vehicle' };
    const v = S.vehicles[kind];
    if (v.owned) return { ok: false, reason: 'already_owned' };
    if (coins() < def.price) return { ok: false, reason: 'insufficient_coins', need: def.price, coins: coins() };
    spend(def.price);
    v.owned = true; v.at = now();
    if (save.stats && Number.isFinite(save.stats.spent)) save.stats.spent += 0;
    emit({ type: kind + '_bought', name: def.name, price: def.price });
    touch();
    return { ok: true, kind, name: def.name, price: def.price, coins: coins() };
  }
  function sellVehicle(kind) {
    const def = kind === 'yacht' ? YACHT_DEF : kind === 'heli' ? HELI_DEF : null;
    if (!def) return { ok: false, reason: 'unknown_vehicle' };
    const v = S.vehicles[kind];
    if (!v.owned) return { ok: false, reason: 'not_owned' };
    const refund = Math.floor(def.price * V48_RULES.SELL_REFUND);
    save.coins = coins() + refund;
    v.owned = false; v.at = 0;
    emit({ type: kind + '_sold', name: def.name, refund });
    touch();
    return { ok: true, kind, refund, coins: coins() };
  }
  /** main.js reports a finished yacht session (deck tour or water steering). */
  function recordYacht(rec = {}) {
    const v = S.vehicles.yacht;
    v.trips = int(v.trips, 0, 1e9, 0) + 1;
    v.seconds = int(v.seconds, 0, 1e12, 0) + Math.max(0, Math.round(num(rec.seconds, 0)));
    v.km = r2(clamp(num(v.km, 0) + num(rec.km, 0), 0, 1e9));
    v.topKmh = Math.max(num(v.topKmh, 0), clamp(num(rec.topKmh, 0), 0, 999));
    touch();
    return clone(v);
  }
  /** main.js reports a finished helicopter flight. */
  function recordHeli(rec = {}) {
    const v = S.vehicles.heli;
    v.flights = int(v.flights, 0, 1e9, 0) + 1;
    v.seconds = int(v.seconds, 0, 1e12, 0) + Math.max(0, Math.round(num(rec.seconds, 0)));
    v.maxAlt = Math.max(num(v.maxAlt, 0), clamp(num(rec.maxAlt, 0), 0, 9999));
    v.maxKmh = Math.max(num(v.maxKmh, 0), clamp(num(rec.maxKmh, 0), 0, 999));
    v.landings = int(v.landings, 0, 1e9, 0) + Math.max(0, Math.round(num(rec.landings, 0)));
    touch();
    return clone(v);
  }

  // ---------------- ④ limited-edition supercars · serials #001..#100 ----------------
  function ownedRecords() { return S.limited.owned.slice(); }
  function hasSerial(modelId, serial) { const k = serialKey(modelId, serial); return S.limited.owned.some((r) => r.id === k); }
  function ownedRecordById(id) { return S.limited.owned.find((r) => r.id === id) || null; }
  function equippedRecord() { return S.limited.equipped ? ownedRecordById(S.limited.equipped) : null; }
  function freeSerialNear(modelId, startSerial) {
    for (let i = 0; i < V48_RULES.SERIAL_MAX; i++) {
      const s = ((Math.round(startSerial) - 1 + i + V48_RULES.SERIAL_MAX) % V48_RULES.SERIAL_MAX) + 1;
      if (!hasSerial(modelId, s)) return s;
    }
    return null;
  }
  function hash32(str) { let h = 2166136261 >>> 0; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; }
  /** Deterministic house drop for the current 10-minute slot: which serial goes up for auction. */
  function slotSerial(modelId, nowMs) {
    const slot = Math.floor(num(nowMs, now()) / V48_RULES.AUCTION_SLOT_MS);
    const h = hash32(modelId + ':' + slot);
    return { slot, serial: freeSerialNear(modelId, (h % V48_RULES.SERIAL_MAX) + 1) };
  }
  function activeAuction(modelId) { return S.limited.auctions.find((a) => a.model === modelId && a.status === 'active') || null; }
  /** The current house listing for a model (persisted auction if there is one, else a virtual offer for the slot serial). */
  function houseListing(modelId, nowMs) {
    const def = limitedDef(modelId); if (!def) return null;
    if (hasSerial(modelId, 1) && freeSerialNear(modelId, 1) == null) return null;
    const rec = activeAuction(modelId);
    if (rec) {
      return { model: modelId, serial: rec.serial, startPrice: rec.startPrice, bidStep: rec.bidStep, buyNow: rec.buyNow, topBid: rec.topBid, topBidder: rec.topBidder, bidCount: rec.bidCount, activeBid: rec.topBid != null, endsAt: rec.endsAt, createdAt: rec.createdAt, persisted: true };
    }
    const { slot, serial } = slotSerial(modelId, nowMs == null ? now() : nowMs);
    if (serial == null) return null;
    const base = serialPrice(def, serial);
    return { model: modelId, serial, startPrice: base, bidStep: Math.max(V48_RULES.MIN_BID_STEP, Math.round(base * 0.05 / 10000) * 10000), buyNow: Math.round(base * 1.35 / 10000) * 10000, topBid: null, topBidder: null, bidCount: 0, activeBid: false, endsAt: null, createdAt: 0, slot, persisted: false };
  }
  function pushRecord(def, serial, price, via) {
    const id = serialKey(def.id, serial);
    const rec = { id, model: def.id, serial, price, at: now(), via };
    S.limited.owned.push(rec);
    S.limited.stats.bought += 1; S.limited.stats.spent += price;
    if (via === 'direct') S.limited.stats.viaDirect += 1;
    if (via === 'buynow') S.limited.stats.viaBuyNow += 1;
    if (via === 'auction') S.limited.stats.won += 1;
    S.limited.seq += 1;
    return rec;
  }
  /** Serial pick: buy a specific free serial at its serial price (direct purchase, no auction). */
  function buySerial(modelId, serial) {
    const def = limitedDef(modelId); if (!def) return { ok: false, reason: 'unknown_model' };
    const s = Math.round(Number(serial));
    if (!Number.isFinite(s) || s < 1 || s > V48_RULES.SERIAL_MAX) return { ok: false, reason: 'invalid_serial' };
    if (hasSerial(modelId, s)) return { ok: false, reason: 'serial_taken' };
    const price = serialPrice(def, s);
    if (coins() < price) return { ok: false, reason: 'insufficient_coins', need: price, coins: coins() };
    spend(price);
    const rec = pushRecord(def, s, price, 'direct');
    emit({ type: 'limited_bought', model: modelId, serial: s, price, via: 'direct' });
    touch();
    return { ok: true, record: clone(rec), price, coins: coins() };
  }
  /** Bid on the house's current limited auction (real coins only; no fake bidders offline). */
  function bidLimited(modelId, amount) {
    const def = limitedDef(modelId); if (!def) return { ok: false, reason: 'unknown_model' };
    const t = now();
    const offer = houseListing(modelId, t);
    if (!offer) return { ok: false, reason: 'sold_out' };
    let rec = activeAuction(modelId);
    if (!rec) {
      rec = { model: modelId, serial: offer.serial, startPrice: offer.startPrice, bidStep: offer.bidStep, buyNow: offer.buyNow, topBid: null, topBidder: null, bidCount: 0, status: 'active', createdAt: t, endsAt: t + V48_RULES.HOUSE_AUCTION_MS };
      S.limited.auctions.push(rec);
    }
    if (rec.endsAt != null && t >= rec.endsAt) return { ok: false, reason: 'ended' };
    const min = rec.topBid == null ? rec.startPrice : rec.topBid + rec.bidStep;
    const amt = Math.round(Number(amount));
    if (!Number.isFinite(amt) || amt < min) return { ok: false, reason: 'bid_too_low', min };
    if (amt > V48_RULES.MAX_PRICE) return { ok: false, reason: 'bid_too_high' };
    if (rec.topBidder === 'me') return { ok: false, reason: 'already_top_bidder' };
    if (coins() < amt) return { ok: false, reason: 'insufficient_coins', min, coins: coins() };
    rec.topBid = amt; rec.topBidder = 'me'; rec.bidCount += 1; rec.endsAt = t + V48_RULES.HOUSE_AUCTION_MS;
    emit({ type: 'limited_bid', model: modelId, serial: rec.serial, amount: amt, endsAt: rec.endsAt });
    touch();
    return { ok: true, model: modelId, serial: rec.serial, amount: amt, min: amt + rec.bidStep, endsAt: rec.endsAt };
  }
  function buyNowLimited(modelId) {
    const def = limitedDef(modelId); if (!def) return { ok: false, reason: 'unknown_model' };
    const t = now();
    const offer = houseListing(modelId, t);
    if (!offer) return { ok: false, reason: 'sold_out' };
    if (offer.buyNow == null) return { ok: false, reason: 'no_buy_now' };
    if (coins() < offer.buyNow) return { ok: false, reason: 'insufficient_coins', need: offer.buyNow, coins: coins() };
    spend(offer.buyNow);
    const rec = pushRecord(def, offer.serial, offer.buyNow, 'buynow');
    S.limited.auctions = S.limited.auctions.filter((a) => !(a.model === modelId && a.status === 'active'));
    emit({ type: 'limited_bought', model: modelId, serial: offer.serial, price: offer.buyNow, via: 'buynow' });
    touch();
    return { ok: true, record: clone(rec), price: offer.buyNow, coins: coins() };
  }
  /** Settle limited auctions whose timer ran out. */
  function tickLimited(nowMs) {
    const t = num(nowMs, now());
    let changed = false;
    for (const a of S.limited.auctions.filter((x) => x.status === 'active')) {
      if (a.endsAt != null && t >= a.endsAt) {
        const def = limitedDef(a.model);
        if (a.topBid != null && def && !hasSerial(a.model, a.serial)) {
          if (coins() >= a.topBid) {
            spend(a.topBid);
            const rec = pushRecord(def, a.serial, a.topBid, 'auction');
            emit({ type: 'limited_won', model: a.model, serial: a.serial, price: a.topBid, record: clone(rec) });
          } else {
            S.limited.stats.failed += 1;
            emit({ type: 'limited_failed_funds', model: a.model, serial: a.serial, need: a.topBid });
          }
        } else if (a.topBid == null) {
          S.limited.stats.expired += 1;
          emit({ type: 'limited_expired', model: a.model, serial: a.serial });
        }
        a.status = 'closed'; changed = true;
      }
    }
    if (changed) { S.limited.auctions = S.limited.auctions.filter((a) => a.status === 'active'); touch(); }
    return { changed };
  }
  function equipLimited(recId) {
    const rec = ownedRecordById(recId); if (!rec) return { ok: false, reason: 'not_owned' };
    S.limited.equipped = recId; touch();
    return { ok: true, record: clone(rec) };
  }
  function unequipLimited() { if (S.limited.equipped) { S.limited.equipped = null; touch(); return { ok: true }; } return { ok: false, reason: 'not_equipped' }; }

  // ---------------- ⑤ total assets · membership card · billionaire leaderboard ----------------
  function assetsBreakdown() {
    const extra = getExtraAssets() || {};
    const cash = coins();
    const cars = Math.max(0, Math.round(num(extra.carValue, 0)));
    const properties = Math.max(0, Math.round(num(extra.propertyValue, 0)));
    const commercial = S.commercial.owned.reduce((a, id) => { const d = commercialDef(id); return a + (d ? d.price : 0); }, 0);
    const limited = S.limited.owned.reduce((a, r) => a + num(r.price, 0), 0);
    const yacht = ownsVehicle('yacht') ? YACHT_DEF.price : 0;
    const heli = ownsVehicle('heli') ? HELI_DEF.price : 0;
    // V4.9: private island villa + custom brand/franchise book value + active billboard rentals are added to the total live
    const x49 = extra.v49 && typeof extra.v49 === 'object' ? extra.v49 : {};
    const island = Math.max(0, Math.round(num(x49.island, 0)));
    const brand = Math.max(0, Math.round(num(x49.brand, 0)));
    const billboard = Math.max(0, Math.round(num(x49.billboard, 0)));
    // V4.10: hidden black-market items + Stage 3 parts book value is folded into the vehicle-asset bucket (cars)
    const x410 = extra.v410 && typeof extra.v410 === 'object' ? extra.v410 : {};
    const hiddenParts = Math.max(0, Math.round(num(x410.hiddenParts, 0)));
    const total = cash + cars + hiddenParts + properties + commercial + limited + yacht + heli + island + brand + billboard;
    return { cash, cars: cars + hiddenParts, hiddenParts, properties, commercial, limited, yacht, heli, island, brand, billboard, total };
  }
  function membership() {
    const breakdown = assetsBreakdown();
    const t = tierForTotal(breakdown.total);
    return { total: breakdown.total, breakdown, tier: t.cur.id, tierName: t.cur.name, tierKo: t.cur.ko, next: t.next ? t.next.id : null, nextName: t.next ? t.next.name : null, nextMin: t.next ? t.next.min : null, progress: t.progress, toNext: t.toNext };
  }
  /** Membership card view — deterministic card number from the total (display only). */
  function card(holderName) {
    const m = membership();
    const h = hash32(String(getSelfId()) + '|' + m.tier);
    const digits = String(h % 100000000).padStart(8, '0');
    const num4 = digits.slice(0, 4) + ' ' + digits.slice(4);
    const holder = String(holderName || getSelfName() || '드라이버').slice(0, 16);
    return { tier: m.tier, tierName: m.tierName, tierKo: m.tierKo, holder, number: 'SD48 ' + num4, total: m.total, next: m.next, nextName: m.nextName, progress: m.progress, toNext: m.toNext };
  }
  /** Online: report my total assets to the room (rate-limited client-side) so real players see the board. */
  function reportBoard(force = false) {
    if (!isOnline()) return { ok: false, reason: 'offline' };
    const t = now();
    if (!force && t - num(S.board.lastReportAt, 0) < V48_RULES.REPORT_MIN_MS) return { ok: false, reason: 'throttled' };
    const m = membership();
    let sent = false;
    try { sent = !!(onSend && onSend('asset_report', { total: m.total, tier: m.tier })); } catch { sent = false; }
    if (sent) { S.board.lastReportAt = t; S.board.reports = int(S.board.reports, 0, 1e9, 0) + 1; S.board.tier = m.tier; persist(); }
    return { ok: sent, total: m.total, tier: m.tier };
  }
  function applyBoard(msg) {
    const entries = (msg && Array.isArray(msg.entries) ? msg.entries : []).filter((e) => e && typeof e === 'object').map((e) => ({
      id: String(e.id || '').slice(0, 40), name: String(e.name || '드라이버').slice(0, 24), total: Math.max(0, Math.round(num(e.total, 0))), tier: ['silver', 'gold', 'black'].includes(e.tier) ? e.tier : 'silver', isMe: e.id === getSelfId(),
    })).sort((a, b) => b.total - a.total);
    board = entries;
    return entries;
  }
  function boardView() {
    const online = isOnline();
    const me = membership();
    const selfId = getSelfId();
    if (online && board && board.length) {
      const entries = board.map((e, i) => ({ ...e, rank: i + 1, isMe: e.id === selfId || e.id === 'me' }));
      return { online: true, honestLabel: '온라인 리더보드 — 같은 방의 실제 플레이어만', entries, myRank: (entries.find((e) => e.isMe) || {}).rank || null, best: S.board.best, bestAt: S.board.bestAt, total: me.total, tier: me.tier };
    }
    return {
      online: false, honestLabel: '로컬 기록 — 오프라인 (다른 플레이어 없음 · 가짜 순위 없음)',
      entries: [{ id: 'me', name: getSelfName() || '나', total: me.total, tier: me.tier, rank: 1, isMe: true }],
      myRank: 1, best: S.board.best, bestAt: S.board.bestAt, total: me.total, tier: me.tier,
    };
  }
  function noteBest() {
    const m = membership();
    let changed = false;
    if (m.total > S.board.best) { S.board.best = m.total; S.board.bestAt = now(); changed = true; }
    if (S.board.tier !== m.tier) { S.board.tier = m.tier; changed = true; }
    if (changed) persist();
    return m;
  }

  /** Per-frame settle tick (called ~1 s by main.js): accrual + auction settlement + best record. */
  function tick(nowMs) {
    const t = num(nowMs, now());
    const a = accrue(t);
    const l = tickLimited(t);
    noteBest();
    return { changed: a.changed || l.changed, autoPaid: a.autoPaid, auctionChanged: l.changed };
  }

  function snapshot(nowMs) {
    const t = nowMs == null ? now() : nowMs;
    return {
      commercial: { list: commercialList(t), owned: S.commercial.owned.slice(), auto: !!S.commercial.auto, stats: { ...S.commercial.stats }, last: clone(S.commercial.last) },
      vehicles: { yacht: clone(S.vehicles.yacht), heli: clone(S.vehicles.heli) },
      limited: { owned: clone(S.limited.owned), equipped: S.limited.equipped, auctions: clone(S.limited.auctions), stats: { ...S.limited.stats }, last: clone(S.limited.last) },
      membership: membership(), board: boardView(),
    };
  }

  return {
    save: S, now, tick,
    // commercial
    buyCommercial, sellCommercial, claim, setAuto, commercialList, accrue,
    // vehicles
    buyVehicle, sellVehicle, ownsVehicle, vehicleState, recordYacht, recordHeli,
    // limited
    buySerial, bidLimited, buyNowLimited, tickLimited, houseListing, slotSerial, equipLimited, unequipLimited, equippedRecord, ownedRecords, ownedRecordById, hasSerial, freeSerialNear,
    // assets / board
    assetsBreakdown, membership, card, reportBoard, applyBoard, boardView, noteBest, snapshot,
    events: () => events.slice(),
  };
}
