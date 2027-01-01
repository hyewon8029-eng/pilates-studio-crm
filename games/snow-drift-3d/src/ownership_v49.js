// SNOW DRIFT 3D — V4.9 「오너십 · 랜드마크 과시」 pure-logic module (no three.js / DOM dependency).
//
//   ① 프라이빗 아일랜드 별장 (AURORA CAY) — 노을 해안도로 외해(s 22400 · lat 104)에 떠 있는 실제 3D 섬.
//      야자수 · 모래사장 · 인피니티 풀 · 2층 화이트 모던 별장 · 전용 선착장 + 앞마당 H 헬리패드.
//      육상 차량 진입 불가 — 요트(선착장 접안) 또는 헬기(헬리패드 착륙)로만 입장. 80억 원 인수.
//      별장 실내(거실 · 2층 침실) / 인피니티 풀 뷰 / 조명 무드(낮 · 노을 · 파티) / 휴식(정비·연료·수배 해제·저장).
//   ② 커스텀 브랜드 창업 (내 로고 · 튜닝샵 프랜차이즈 3지점) — 브랜드 이름(욕설 필터) · 대표 색상 · 기하학 엠블럼 6종
//      → 실제 캔버스 로고(brandLogoTex). 프랜차이즈 지점 3곳(도심 · 해안 · 인제 패독) 개점(Lv1) / 업그레이드(Lv2·3)
//      → 60초 주기 매출 패시브 수익 + 내 차량 데칼 · 매장 간판에 커스텀 브랜드 로고 송출.
//   ③ 도심 대형 LED 전광판 3곳 — 고층 빌딩 외벽(타워 월) · 고가 게이트(스카이 게이트) · 로드사이드 파일론.
//      단기(30분)/장기(24시간) 슬롯 임대 → 내 이름 · 차 이름/시리얼 · 브랜드 로고 · 크루 태그 · 한줄 문구를
//      실시간 캔버스 텍스처(스크롤 티커)로 송출. 만료 시 자동 회수.
//   ④ 총자산(V4.8 억만장자 리더보드) 연동 — 아일랜드 + 브랜드/프랜차이즈 장부가 + 전광판 임대 가치를 실시간 합산.
//
// All numbers here are the single source of truth used by main.js, the 3D scene, the panel and functest.
// Storage: save.v49 (localStorage `snowdrift3d.save.v1`).

import { WORLD30, makeObb, obbSeparation, obbRoadDistance } from './world30_layout.js';

const num = (v, fb = 0) => { const n = Number(v); return Number.isFinite(n) ? n : fb; };
const int = (v, lo, hi, fb = lo) => { const n = Math.round(num(v, fb)); return Math.max(lo, Math.min(hi, n)); };
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const r2 = (v) => Math.round(v * 100) / 100;
const clone = (o) => (o == null ? null : JSON.parse(JSON.stringify(o)));

export const V49_RULES = Object.freeze({
  FRANCHISE_CYCLE_MS: 60_000,            // one franchise income cycle = 60 s of play / wall-clock time
  FRANCHISE_OFFLINE_CAP_MS: 12 * 3600_000, // offline accrual cap per gap (honest, same as V4.8 commercial)
  MAX_LEVEL: 3,
  BRAND_FEE: 20000000,                    // brand registration fee 2,000만 원 (paid once when the brand is created)
  BRAND_NAME_MIN: 2,
  BRAND_NAME_MAX: 14,
  BILLBOARD_SHORT_MS: 30 * 60_000,        // 30-minute short slot
  BILLBOARD_LONG_MS: 24 * 3600_000,       // 24-hour long slot
  BILLBOARD_SHORT_PRICE: 24000000,
  BILLBOARD_LONG_PRICE: 120000000,
  AD_TEXT_MAX: { ownerName: 16, carLabel: 30, crewTag: 12, headline: 40 },
  MAX_PRICE: 9_999_999_999,
});

// =====================================================================================
// ① PRIVATE ISLAND VILLA — sea off the sunset coast road (coast zone · inside the yacht sailing bounds)
// =====================================================================================
export const ISLAND_DEF = Object.freeze({
  id: 'island', name: '프라이빗 아일랜드', en: 'AURORA CAY', ko: '오로라 케이',
  price: 8000000000,
  // island centre in track coords: s 22400 (coast zone chunk 56) · lat 104 (open sea, yacht bounds lat 15.5~140 · s 16080~23520)
  s: 22400, lat: 104,
  sandR: 24, plateauR: 17, seaY: -2.55, sandY: 0.45, plateauY: 0.55,
  // private dock: extends from the shore (lat 80) toward the coast road; the yacht moors at its head (lat 65.5)
  dock: Object.freeze({ s: 22400, lat: 65.5, rootLat: 80.5, deckY: 0.52, halfW: 2.2 }),
  // front-yard helipad ('H' pad) on the grass plateau, 13 m toward the shore side from the island centre
  pad: Object.freeze({ s: 22400, lat: 91, r: 5.6, y: 0.62 }),
  // road-side guard band (s range) — land vehicles are refused with an honest guide message
  roadGuardS: 150,
  approachDock: 16,          // |ds| ≤ 16 m & |dlat| ≤ 12 m while slow on the yacht → mooring prompt
  moods: Object.freeze([
    Object.freeze({ id: 'day', name: '낮', en: 'DAY', accent: '#9FE0FF' }),
    Object.freeze({ id: 'sunset', name: '노을', en: 'SUNSET', accent: '#FFB26B' }),
    Object.freeze({ id: 'party', name: '파티', en: 'PARTY', accent: '#FF5FD2' }),
  ]),
  views: Object.freeze([
    Object.freeze({ id: 'arrival', name: '도착', en: 'ARRIVAL' }),
    Object.freeze({ id: 'living', name: '별장 거실', en: 'LIVING ROOM' }),
    Object.freeze({ id: 'bedroom', name: '2층 침실', en: 'MASTER BEDROOM' }),
    Object.freeze({ id: 'pool', name: '인피니티 풀', en: 'INFINITY POOL' }),
  ]),
  desc: '노을 해안도로 외해의 프라이빗 아일랜드 — 야자수 · 모래사장 · 인피니티 풀 · 2층 화이트 모던 별장 · 전용 선착장 · 앞마당 H 헬리패드. 요트나 헬기로만 입장할 수 있습니다.',
});
export const ISLAND_MOODS = ISLAND_DEF.moods.map((m) => m.id);
export const ISLAND_VIEWS = ISLAND_DEF.views.map((v) => v.id);
export const islandMoodDef = (id) => ISLAND_DEF.moods.find((m) => m.id === id) || ISLAND_DEF.moods[0];
export const islandViewDef = (id) => ISLAND_DEF.views.find((v) => v.id === id) || ISLAND_DEF.views[0];

// =====================================================================================
// ② CUSTOM BRAND + TUNING-SHOP FRANCHISE (3 branches: city · coast · Inje paddock)
// =====================================================================================
export const BRAND_EMBLEMS = Object.freeze([
  Object.freeze({ id: 'orbit', name: '오비트', en: 'ORBIT', desc: '링 + 궤도 도트' }),
  Object.freeze({ id: 'diamond', name: '다이아', en: 'DIAMOND', desc: '다이아몬드 컷' }),
  Object.freeze({ id: 'hex', name: '헥사', en: 'HEXA', desc: '헥사곤 볼트' }),
  Object.freeze({ id: 'bolt', name: '볼트', en: 'BOLT', desc: '라이트닝 볼트' }),
  Object.freeze({ id: 'crest', name: '크레스트', en: 'CREST', desc: '쉴드 크레스트' }),
  Object.freeze({ id: 'apex', name: '에이펙스', en: 'APEX', desc: '업라이트 트라이앵글' }),
]);
export const BRAND_EMBLEM_IDS = BRAND_EMBLEMS.map((e) => e.id);
export const brandEmblemDef = (id) => BRAND_EMBLEMS.find((e) => e.id === id) || null;

export const BRAND_COLORS = Object.freeze([
  Object.freeze({ id: 'gold', name: '골드', hex: '#C8A96A' }),
  Object.freeze({ id: 'crimson', name: '크림슨', hex: '#E0503F' }),
  Object.freeze({ id: 'cobalt', name: '코발트', hex: '#4C8DFF' }),
  Object.freeze({ id: 'emerald', name: '에메랄드', hex: '#2FBF71' }),
  Object.freeze({ id: 'violet', name: '바이올렛', hex: '#A855F7' }),
  Object.freeze({ id: 'amber', name: '앰버', hex: '#F2A33A' }),
  Object.freeze({ id: 'cyan', name: '시안', hex: '#2AD0E8' }),
  Object.freeze({ id: 'pearl', name: '펄 화이트', hex: '#F1EFEA' }),
]);
export const BRAND_COLOR_HEX = BRAND_COLORS.map((c) => c.hex.toUpperCase());
export const brandColorDef = (hex) => BRAND_COLORS.find((c) => c.hex.toUpperCase() === String(hex || '').toUpperCase()) || null;

export const FRANCHISE_DEFS = Object.freeze([
  Object.freeze({
    id: 'fr_city', name: '도심 튜닝샵', en: 'CITY TUNING HOUSE', zone: 'city', price: 60000000, income: Object.freeze([520000, 960000, 1700000]), upgrades: Object.freeze([45000000, 90000000]),
    len: 18, depth: 11, h: 7.4, accent: 0x4C8DFF,
    desc: '네온 도심 한복판 대형 튜닝샵 — 3베이 리프트 · 다이노 · 도색 부스. 유동 인구 최고.',
    cands: Object.freeze([{ ci: 72, off: 120, side: 1 }, { ci: 71, off: 220, side: -1 }, { ci: 70, off: 160, side: 1 }, { ci: 73, off: 60, side: -1 }, { ci: 69, off: 240, side: 1 }, { ci: 74, off: 320, side: -1 }]),
  }),
  Object.freeze({
    id: 'fr_coast', name: '해안 튜닝샵', en: 'SUNSET COAST TUNING', zone: 'coast', price: 42000000, income: Object.freeze([340000, 620000, 1100000]), upgrades: Object.freeze([32000000, 64000000]),
    len: 18, depth: 11, h: 6.8, accent: 0x2AD0E8,
    desc: '노을 해안도로 드라이브 스루 튜닝샵 — 바다 전망 베이 · 서스펜션 특화.',
    cands: Object.freeze([{ ci: 48, off: 160, side: -1 }, { ci: 47, off: 260, side: -1 }, { ci: 49, off: 120, side: -1 }, { ci: 46, off: 200, side: -1 }, { ci: 50, off: 80, side: -1 }]),
  }),
  Object.freeze({
    id: 'fr_inje', name: '인제 패독 튜닝샵', en: 'INJE PADDOCK GARAGE', zone: 'inje', price: 80000000, income: Object.freeze([680000, 1220000, 2100000]), upgrades: Object.freeze([60000000, 120000000]),
    len: 20, depth: 12, h: 7.2, accent: 0xE0503F, inje: Object.freeze({ s: 300, lat: -25, groundOffset: -0.5 }),
    desc: '인제 마운틴 서킷 패독 피트 차고 — 서킷 머신 세팅 · 슬릭 타이어 창고. 인제 서킷에서만 간판이 켜집니다.',
  }),
]);
export const FRANCHISE_IDS = FRANCHISE_DEFS.map((d) => d.id);
export const franchiseDef = (id) => FRANCHISE_DEFS.find((d) => d.id === id) || null;
/** Book value of a branch: purchase price + every upgrade already paid (levels above 1). */
export function franchiseBookValue(def, level) {
  const d = typeof def === 'string' ? franchiseDef(def) : def;
  if (!d || !(level >= 1)) return 0;
  let v = d.price;
  for (let i = 0; i < Math.min(level - 1, d.upgrades.length); i++) v += d.upgrades[i];
  return v;
}
export const franchiseIncome = (def, level) => { const d = typeof def === 'string' ? franchiseDef(def) : def; return d && level >= 1 ? d.income[Math.min(level - 1, d.income.length - 1)] : 0; };

// ---- brand-name profanity filter (Korean + English) --------------------------------------------
const PROFANITY_KO = ['시발', '씨발', '시팔', '씨팔', 'ㅅㅂ', 'ㅆㅂ', '병신', '븅신', '지랄', '개새끼', '개색끼', '새끼', '미친놈', '좆', '자지', '보지', '창녀', '걸레', '엠창', '니미', '호로', '개년', '씹', '닥쳐', '후레', '꺼져', '엿먹'];
const PROFANITY_EN = ['fuck', 'shit', 'bitch', 'asshole', 'cunt', 'dick', 'pussy', 'whore', 'slut', 'nigger', 'faggot', 'retard', 'bastard', 'porn', 'rape'];
export const BRAND_PROFANITY = Object.freeze([...PROFANITY_KO, ...PROFANITY_EN]);
const compactProf = (s) => String(s || '').toLowerCase().replace(/[\s\-_.·|]/g, '');
/** True when the name carries a profane word (substring match on the space-stripped lowercase form). */
export function hasProfanity(name) {
  const raw = String(name || '').toLowerCase();
  const compact = compactProf(name);
  for (const w of BRAND_PROFANITY) { const cw = compactProf(w); if (cw && (raw.includes(w) || compact.includes(cw))) return true; }
  return false;
}
/** Strip control chars / angle brackets, collapse whitespace and trim (display-safe text only). */
export function sanitizeBrandName(v) {
  return String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 24);
}
const BRAND_NAME_ALLOWED = /^[가-힣a-zA-Z0-9 .&_\-+!]+$/;
/** Validate a brand name: 2~14 chars · profanity filter · allowed characters (Korean / Latin / digits / space . & _ - + !). */
export function validateBrandName(raw) {
  const name = sanitizeBrandName(raw);
  if (name.length < V49_RULES.BRAND_NAME_MIN) return { ok: false, reason: 'too_short', name, min: V49_RULES.BRAND_NAME_MIN };
  if (name.length > V49_RULES.BRAND_NAME_MAX) return { ok: false, reason: 'too_long', name, max: V49_RULES.BRAND_NAME_MAX };
  if (!BRAND_NAME_ALLOWED.test(name)) return { ok: false, reason: 'invalid_chars', name };
  if (profanityHit(name)) return { ok: false, reason: 'profanity', name };
  return { ok: true, name };
}
function profanityHit(n) { return hasProfanity(n); }

// =====================================================================================
// ③ CITY LED BILLBOARDS — 3 large 3D screens (tower wall · overpass gantry · roadside pylon)
// =====================================================================================
export const BILLBOARD_SLOTS = Object.freeze([
  Object.freeze({ id: 'short', name: '단기', en: 'SHORT', ms: V49_RULES.BILLBOARD_SHORT_MS, price: V49_RULES.BILLBOARD_SHORT_PRICE, desc: '30분 · 2,400만 원' }),
  Object.freeze({ id: 'long', name: '장기', en: 'LONG', ms: V49_RULES.BILLBOARD_LONG_MS, price: V49_RULES.BILLBOARD_LONG_PRICE, desc: '24시간 · 1억 2,000만 원' }),
]);
export const billboardSlotDef = (id) => BILLBOARD_SLOTS.find((s) => s.id === id) || null;

export const BILLBOARD_DEFS = Object.freeze([
  Object.freeze({
    id: 'bb_tower', name: '네온 타워 월', en: 'NEON TOWER WALL', kind: 'tower', zone: 'city',
    len: 16, depth: 14, h: 25, screenW: 12.4, screenH: 6.4, screenY: 14.2,
    desc: '도심 고층 타워 외벽을 가득 채운 12.4 m LED 월 — 도로 정면에서 가장 멀리 보입니다.',
    cands: Object.freeze([{ ci: 71, off: 140, side: -1 }, { ci: 72, off: 240, side: -1 }, { ci: 70, off: 260, side: 1 }, { ci: 69, off: 140, side: -1 }, { ci: 73, off: 100, side: -1 }, { ci: 68, off: 200, side: 1 }]),
  }),
  Object.freeze({
    id: 'bb_gantry', name: '스카이 게이트', en: 'SKY GATE OVERPASS', kind: 'gantry', zone: 'city',
    // LED sign bridge spanning above the carriageway (pillars on both shoulders, 16 m × 4.6 m board over the lanes)
    s: 27300, screenW: 16.0, screenH: 4.6, screenY: 11.6, beamY: 9.3, pillarLat: 9.3,
    desc: '도심 도로를 가로지르는 고가 LED 게이트 — 지나가는 모든 차가 정면으로 봅니다.',
  }),
  Object.freeze({
    id: 'bb_pylon', name: '시티 파일론', en: 'CITY PYLON', kind: 'pylon', zone: 'city',
    len: 10, depth: 8, h: 18, screenW: 8.4, screenH: 4.6, screenY: 12.4,
    desc: '도로변 18 m 대형 LED 파일론 — 교차로 진입 차량이 한눈에 봅니다.',
    cands: Object.freeze([{ ci: 72, off: 300, side: 1 }, { ci: 71, off: 60, side: 1 }, { ci: 70, off: 320, side: -1 }, { ci: 69, off: 60, side: -1 }, { ci: 73, off: 340, side: 1 }, { ci: 67, off: 160, side: 1 }]),
  }),
]);
export const BILLBOARD_IDS = BILLBOARD_DEFS.map((d) => d.id);
export const billboardDef = (id) => BILLBOARD_DEFS.find((d) => d.id === id) || null;

// =====================================================================================
// ④ PLACEMENT — franchise buildings (city · coast) + billboard tower & pylon resolved against every footprint (OBB SAT)
// =====================================================================================
export function placeV49(track, layout, extraFootprints = []) {
  const placed = (layout.footprints || []).slice().concat(extraFootprints || []);
  const newFoot = [];
  const tryAt = (cand, len, depth, front) => {
    const s = cand.s, side = cand.side;
    const ci = Math.floor(s / WORLD30.chunkLen);
    const obb = makeObb(track, s, side, side * front, depth, len);
    const clear = obbRoadDistance(track, obb) - WORLD30.roadHalf;
    if (clear < WORLD30.roadClear) return null;
    for (const p of placed) if (obbSeparation(obb, p.obb) < WORLD30.buildingGap) return null;
    return { s, side, ci, obb };
  };
  const findSlot = (len, depth, front, cis, cands) => {
    for (const c of (cands || [])) { const r = tryAt({ s: c.ci * WORLD30.chunkLen + c.off, side: c.side }, len, depth, front); if (r) return r; }
    for (const ci of cis) for (let off = 60; off <= WORLD30.chunkLen - 60; off += 20) for (const side of [1, -1]) { const r = tryAt({ s: ci * WORLD30.chunkLen + off, side }, len, depth, front); if (r) return r; }
    return null;
  };
  const CITY_CIS = [71, 72, 70, 69, 73, 68, 74, 67, 66, 65, 64, 63, 62, 61, 60, 59];
  const COAST_CIS = [48, 47, 49, 46, 50, 45, 51, 44, 52, 43, 53, 42, 54, 41, 55, 56, 57, 40];

  const franchises = [];
  for (const def of FRANCHISE_DEFS) {
    if (def.zone === 'inje') {
      franchises.push({ id: def.id, frId: def.id, kind: 'fr', zone: 'inje', inje: { s: def.inje.s, lat: def.inje.lat, groundOffset: def.inje.groundOffset }, len: def.len, depth: def.depth, h: def.h, name: def.name, en: def.en });
      continue;
    }
    const cis = def.zone === 'city' ? CITY_CIS : COAST_CIS;
    const found = findSlot(def.len, def.depth, WORLD30.front, cis, def.cands);
    if (!found) { franchises.push({ id: def.id, frId: def.id, kind: 'fr', missing: true }); continue; }
    const lat = found.side * (WORLD30.front + def.depth / 2);
    franchises.push({ id: def.id, frId: def.id, kind: 'fr', zone: def.zone, ci: found.ci, s: found.s, side: found.side, lat, latFront: found.side * WORLD30.front, len: def.len, depth: def.depth, h: def.h, name: def.name, en: def.en });
    const fp = { id: 'fr:' + def.id, kind: 'fr', zone: def.zone, ci: found.ci, s: found.s, side: found.side, latFront: found.side * WORLD30.front, depth: def.depth, len: def.len, roadClearReq: WORLD30.roadClear, obb: found.obb };
    placed.push(fp); newFoot.push(fp);
  }

  const billboards = [];
  for (const def of BILLBOARD_DEFS) {
    if (def.kind === 'gantry') {
      let s = def.s;
      // pick the straightest city spot near the preferred s (LED sign bridge must sit square over the lanes)
      let best = null;
      for (const ci of CITY_CIS) for (const off of [300, 340, 260, 220, 180, 140, 100, 60, 20]) {
        const cs = ci * WORLD30.chunkLen + off;
        const f = track.sample(cs, {});
        const k = Math.abs(f.k || 0);
        const sc = k * 100 + Math.abs(cs - def.s) * 0.0002;
        if (!best || sc < best.sc) best = { s: cs, sc, k };
      }
      s = best ? best.s : def.s;
      billboards.push({ id: def.id, bbId: def.id, kind: 'gantry', zone: 'city', s, side: 0, lat: 0, ci: Math.floor(s / WORLD30.chunkLen), curv: r2(best ? best.k : 0), screenW: def.screenW, screenH: def.screenH, screenY: def.screenY, beamY: def.beamY, pillarLat: def.pillarLat, name: def.name, en: def.en });
      continue;
    }
    const found = findSlot(def.len, def.depth, WORLD30.front, CITY_CIS, def.cands);
    if (!found) { billboards.push({ id: def.id, bbId: def.id, kind: def.kind, missing: true }); continue; }
    const lat = found.side * (WORLD30.front + def.depth / 2);
    billboards.push({ id: def.id, bbId: def.id, kind: def.kind, zone: 'city', ci: found.ci, s: found.s, side: found.side, lat, latFront: found.side * WORLD30.front, len: def.len, depth: def.depth, h: def.h, screenW: def.screenW, screenH: def.screenH, screenY: def.screenY, name: def.name, en: def.en });
    const fp = { id: 'bb:' + def.id, kind: 'bb', zone: 'city', ci: found.ci, s: found.s, side: found.side, latFront: found.side * WORLD30.front, depth: def.depth, len: def.len, roadClearReq: WORLD30.roadClear, obb: found.obb };
    placed.push(fp); newFoot.push(fp);
  }

  // audit — road clearance + pairwise separation for every new footprint (+ gantry over the carriageway)
  const audit = { ok: true, count: 0, roadOk: 0, overlaps: 0, minGap: Infinity, missing: 0, buildings: 0, billboards: 0, gantry: false };
  for (const v of franchises) { if (v.missing) { audit.missing += 1; audit.ok = false; continue; } audit.count += 1; if (v.zone !== 'inje') audit.buildings += 1; }
  for (const b of billboards) { if (b.missing) { audit.missing += 1; audit.ok = false; continue; } audit.count += 1; audit.billboards += 1; if (b.kind === 'gantry') audit.gantry = true; }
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
  return { franchises, billboards, islands: ISLAND_DEF, footprints: placed, newFootprints: newFoot, audit };
}

// =====================================================================================
// ⑤ SAVE — default + sanitizer (old / broken saves stay safe)
// =====================================================================================
export function defaultV49Save() {
  return {
    version: 1,
    island: { owned: false, at: 0, mood: 'day', rests: 0, views: { arrival: 0, living: 0, bedroom: 0, pool: 0 }, seconds: 0, last: null },
    brand: {
      name: '', emblem: 'hex', color: '#C8A96A', created: false, createdAt: 0,
      branches: {}, auto: false,
      stats: { opened: 0, upgraded: 0, spent: 0, earned: 0, claimed: 0, cycles: 0 }, last: null,
    },
    billboard: {
      rentals: {}, content: { ownerName: '', carLabel: '', crewTag: '', headline: '' },
      stats: { bought: 0, spent: 0, expired: 0 }, last: null,
    },
    updatedAt: 0,
  };
}

function sanitizeAdText(v, max) { return String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, max); }

export function migrateV49(raw) {
  const out = defaultV49Save();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  // ---- island
  const isl = raw.island && typeof raw.island === 'object' ? raw.island : {};
  out.island.owned = !!isl.owned;
  out.island.at = int(isl.at, 0, 4e12, 0);
  out.island.mood = ISLAND_MOODS.includes(isl.mood) ? isl.mood : 'day';
  out.island.rests = int(isl.rests, 0, 1e9, 0);
  out.island.seconds = int(isl.seconds, 0, 1e12, 0);
  if (isl.views && typeof isl.views === 'object') for (const v of ISLAND_VIEWS) out.island.views[v] = int(isl.views[v], 0, 1e9, 0);
  out.island.last = isl.last && typeof isl.last === 'object' ? clone(isl.last) : null;
  if (!out.island.owned) { out.island.mood = 'day'; out.island.rests = 0; out.island.seconds = 0; for (const v of ISLAND_VIEWS) out.island.views[v] = 0; }
  // ---- brand + franchise branches
  const b = raw.brand && typeof raw.brand === 'object' ? raw.brand : {};
  const nm = validateBrandName(b.name);
  out.brand.created = !!b.created && nm.ok;
  if (out.brand.created) {
    out.brand.name = nm.name;
    out.brand.color = brandColorDef(b.color) ? brandColorDef(b.color).hex : BRAND_COLORS[0].hex;
    out.brand.emblem = BRAND_EMBLEM_IDS.includes(b.emblem) ? b.emblem : 'hex';
    out.brand.createdAt = int(b.createdAt, 0, 4e12, 0);
  }
  if (b.branches && typeof b.branches === 'object') {
    for (const def of FRANCHISE_DEFS) {
      const r = b.branches[def.id]; if (!r || typeof r !== 'object') continue;
      const level = int(r.level, 0, V49_RULES.MAX_LEVEL, 0);
      if (level < 1 || !out.brand.created) continue;
      const a = r.acc && typeof r.acc === 'object' ? r.acc : {};
      out.brand.branches[def.id] = {
        level, at: int(r.at, 0, 4e12, 0),
        acc: { unclaimed: clamp(num(a.unclaimed, 0), 0, 1e17), total: int(a.total, 0, 1e17, 0), lastAt: int(a.lastAt, 0, 4e12, 0), cycles: int(a.cycles, 0, 1e9, 0) },
      };
    }
  }
  out.brand.auto = !!b.auto;
  if (b.stats && typeof b.stats === 'object') for (const k of Object.keys(out.brand.stats)) out.brand.stats[k] = int(b.stats[k], 0, 1e17, 0);
  out.brand.last = b.last && typeof b.last === 'object' ? clone(b.last) : null;
  // ---- billboard
  const bb = raw.billboard && typeof raw.billboard === 'object' ? raw.billboard : {};
  if (bb.rentals && typeof bb.rentals === 'object') {
    for (const def of BILLBOARD_DEFS) {
      const r = bb.rentals[def.id]; if (!r || typeof r !== 'object' || !r.active) continue;
      const slot = billboardSlotDef(r.slot); if (!slot) continue;
      const startedAt = int(r.startedAt, 0, 4e12, 0), endsAt = int(r.endsAt, 0, 4e12, 0);
      if (!(endsAt > startedAt)) continue;
      out.billboard.rentals[def.id] = { active: true, slot: slot.id, startedAt, endsAt, price: int(r.price, 0, V49_RULES.MAX_PRICE, slot.price), rented: int(r.rented, 1, 1e6, 1) };
    }
  }
  if (bb.content && typeof bb.content === 'object') for (const k of Object.keys(out.billboard.content)) out.billboard.content[k] = sanitizeAdText(bb.content[k], V49_RULES.AD_TEXT_MAX[k]);
  if (bb.stats && typeof bb.stats === 'object') for (const k of Object.keys(out.billboard.stats)) out.billboard.stats[k] = int(bb.stats[k], 0, 1e17, 0);
  out.billboard.last = bb.last && typeof bb.last === 'object' ? clone(bb.last) : null;
  out.updatedAt = int(raw.updatedAt, 0, 4e12, 0);
  return out;
}

// =====================================================================================
// ⑥ SYSTEM — createOwnershipSystem (mutates save.v49 & save.coins, calls persist())
// =====================================================================================
export function createOwnershipSystem(opts = {}) {
  const save = opts.save || {};
  if (!save.v49) save.v49 = defaultV49Save();
  const S = save.v49;
  const now = opts.now || (() => Date.now());
  const persist = opts.persist || (() => {});
  const getSelfName = opts.getSelfName || (() => '드라이버');
  const events = [];

  function emit(ev) {
    ev.t = ev.t || now(); events.push(ev); if (events.length > 80) events.shift(); S.last = ev;
    if (String(ev.type).startsWith('island')) S.island.last = ev;
    else if (String(ev.type).startsWith('brand') || String(ev.type).startsWith('franchise')) S.brand.last = ev;
    else if (String(ev.type).startsWith('billboard')) S.billboard.last = ev;
    return ev;
  }
  function touch() { S.updatedAt = now(); persist(); }
  function coins() { return Math.max(0, Math.floor(num(save.coins, 0))); }
  function spend(n) { save.coins = Math.max(0, Math.floor(num(save.coins, 0)) - n); if (save.stats && Number.isFinite(save.stats.spent)) save.stats.spent += n; }
  function recordSpend(n) { S.brand.stats.spent += n; }

  // ---------------- ① island ----------------
  function ownsIsland() { return !!S.island.owned; }
  function buyIsland() {
    if (S.island.owned) return { ok: false, reason: 'already_owned' };
    if (coins() < ISLAND_DEF.price) return { ok: false, reason: 'insufficient_coins', need: ISLAND_DEF.price, coins: coins() };
    spend(ISLAND_DEF.price);
    S.island.owned = true; S.island.at = now(); S.island.mood = 'day'; S.island.rests = 0; S.island.seconds = 0;
    for (const v of ISLAND_VIEWS) S.island.views[v] = 0;
    emit({ type: 'island_bought', name: ISLAND_DEF.name, price: ISLAND_DEF.price });
    touch();
    return { ok: true, id: 'island', name: ISLAND_DEF.name, price: ISLAND_DEF.price, coins: coins() };
  }
  function setIslandMood(mood) {
    if (!S.island.owned) return { ok: false, reason: 'not_owned' };
    if (!ISLAND_MOODS.includes(mood)) return { ok: false, reason: 'unknown_mood' };
    S.island.mood = mood; emit({ type: 'island_mood', mood }); touch();
    return { ok: true, mood };
  }
  function recordIslandView(view) {
    if (!S.island.owned) return null;
    if (ISLAND_VIEWS.includes(view)) S.island.views[view] += 1;
    touch();
    return clone(S.island.views);
  }
  function recordIslandRest() {
    if (!S.island.owned) return { ok: false, reason: 'not_owned' };
    S.island.rests += 1; emit({ type: 'island_rest', rests: S.island.rests }); touch();
    return { ok: true, rests: S.island.rests };
  }
  function islandView() {
    const mood = islandMoodDef(S.island.mood);
    return {
      id: ISLAND_DEF.id, name: ISLAND_DEF.name, en: ISLAND_DEF.en, owned: !!S.island.owned, price: ISLAND_DEF.price,
      at: S.island.at, mood: mood.id, moodName: mood.name, moods: ISLAND_DEF.moods.map((m) => ({ ...m })), views: ISLAND_DEF.views.map((v) => ({ ...v, visits: S.island.views[v.id] || 0 })),
      rests: S.island.rests, seconds: S.island.seconds, desc: ISLAND_DEF.desc,
      dock: { ...ISLAND_DEF.dock }, pad: { ...ISLAND_DEF.pad }, where: { s: ISLAND_DEF.s, lat: ISLAND_DEF.lat },
      access: '요트 · 헬기 전용 (육상 차량 진입 불가)',
    };
  }

  // ---------------- ② brand + franchise ----------------
  function brandState() {
    const b = S.brand;
    return {
      created: !!b.created, name: b.name, emblem: b.emblem, emblemName: (brandEmblemDef(b.emblem) || {}).name || '', color: b.color,
      createdAt: b.createdAt, fee: V49_RULES.BRAND_FEE, auto: !!b.auto,
    };
  }
  function createBrand(input = {}) {
    if (S.brand.created) return { ok: false, reason: 'already_created' };
    const v = validateBrandName(input.name);
    if (!v.ok) return { ok: false, reason: v.reason, min: v.min, max: v.max };
    const em = brandEmblemDef(input.emblem);
    if (!em) return { ok: false, reason: 'invalid_emblem' };
    const col = brandColorDef(input.color);
    if (!col) return { ok: false, reason: 'invalid_color' };
    if (coins() < V49_RULES.BRAND_FEE) return { ok: false, reason: 'insufficient_coins', need: V49_RULES.BRAND_FEE, coins: coins() };
    spend(V49_RULES.BRAND_FEE); recordSpend(V49_RULES.BRAND_FEE);
    S.brand.created = true; S.brand.name = v.name; S.brand.emblem = em.id; S.brand.color = col.hex; S.brand.createdAt = now();
    emit({ type: 'brand_created', name: v.name, emblem: em.id, color: col.hex, fee: V49_RULES.BRAND_FEE });
    touch();
    return { ok: true, brand: brandState(), coins: coins() };
  }
  function updateBrand(patch = {}) {
    if (!S.brand.created) return { ok: false, reason: 'not_created' };
    const next = { name: S.brand.name, emblem: S.brand.emblem, color: S.brand.color };
    if (patch.name !== undefined) { const v = validateBrandName(patch.name); if (!v.ok) return { ok: false, reason: v.reason, min: v.min, max: v.max }; if (v.name !== next.name) next.name = v.name; }
    if (patch.emblem !== undefined) { const em = brandEmblemDef(patch.emblem); if (!em) return { ok: false, reason: 'invalid_emblem' }; next.emblem = em.id; }
    if (patch.color !== undefined) { const col = brandColorDef(patch.color); if (!col) return { ok: false, reason: 'invalid_color' }; next.color = col.hex; }
    const changed = next.name !== S.brand.name || next.emblem !== S.brand.emblem || next.color !== S.brand.color;
    if (changed) { S.brand.name = next.name; S.brand.emblem = next.emblem; S.brand.color = next.color; emit({ type: 'brand_updated', name: next.name, emblem: next.emblem, color: next.color }); touch(); }
    return { ok: true, changed, brand: brandState() };
  }
  function accOf(id) { return S.brand.branches[id] ? S.brand.branches[id].acc : null; }
  function branchRecord(id) { return S.brand.branches[id] || null; }
  function buyFranchise(id) {
    const def = franchiseDef(id); if (!def) return { ok: false, reason: 'unknown_franchise' };
    if (!S.brand.created) return { ok: false, reason: 'brand_required' };
    if (branchRecord(id)) return { ok: false, reason: 'already_open' };
    if (coins() < def.price) return { ok: false, reason: 'insufficient_coins', need: def.price, coins: coins() };
    const t = now(); spend(def.price); recordSpend(def.price);
    S.brand.branches[id] = { level: 1, at: t, acc: { unclaimed: 0, total: 0, lastAt: t, cycles: 0 } };
    S.brand.stats.opened += 1;
    emit({ type: 'franchise_opened', id, name: def.name, price: def.price });
    touch();
    return { ok: true, id, name: def.name, price: def.price, level: 1, coins: coins() };
  }
  function upgradeFranchise(id) {
    const def = franchiseDef(id); if (!def) return { ok: false, reason: 'unknown_franchise' };
    const rec = branchRecord(id); if (!rec) return { ok: false, reason: 'not_open' };
    if (rec.level >= V49_RULES.MAX_LEVEL) return { ok: false, reason: 'max_level', level: rec.level };
    const cost = def.upgrades[rec.level - 1];
    if (coins() < cost) return { ok: false, reason: 'insufficient_coins', need: cost, coins: coins() };
    const t = now(); accrueFranchises(t); spend(cost); recordSpend(cost);
    rec.level += 1;
    S.brand.stats.upgraded += 1;
    emit({ type: 'franchise_upgraded', id, name: def.name, level: rec.level, cost });
    touch();
    return { ok: true, id, level: rec.level, cost, incomePerMin: franchiseIncome(def, rec.level), coins: coins() };
  }
  function accrueFranchises(nowMs) {
    const t = num(nowMs, now());
    let changed = false, autoPaid = 0;
    for (const id of Object.keys(S.brand.branches)) {
      const def = franchiseDef(id); const rec = branchRecord(id); if (!def || !rec) continue;
      const a = rec.acc; const inc = franchiseIncome(def, rec.level);
      if (!a.lastAt) { a.lastAt = t; changed = true; continue; }
      let dt = t - a.lastAt;
      if (dt <= 0) continue;
      if (dt > V49_RULES.FRANCHISE_OFFLINE_CAP_MS) dt = V49_RULES.FRANCHISE_OFFLINE_CAP_MS;
      a.unclaimed += inc * dt / V49_RULES.FRANCHISE_CYCLE_MS;
      a.lastAt = t; changed = true;
      if (S.brand.auto) {
        const amt = Math.floor(a.unclaimed);
        if (amt >= 1) {
          a.unclaimed -= amt; a.total += amt; a.cycles += 1;
          save.coins = coins() + amt;
          S.brand.stats.earned += amt; S.brand.stats.claimed += amt; S.brand.stats.cycles += 1;
          autoPaid += amt;
        }
      }
    }
    if (autoPaid > 0) { emit({ type: 'franchise_auto', amount: autoPaid }); changed = true; }
    return { changed, autoPaid };
  }
  function claimFranchise(id) {
    const t = now(); accrueFranchises(t);
    const ids = id ? [id] : Object.keys(S.brand.branches);
    let total = 0; const parts = [];
    for (const fid of ids) {
      const rec = branchRecord(fid); if (!rec) continue;
      const a = rec.acc; const amt = Math.floor(a.unclaimed);
      if (amt < 1) continue;
      a.unclaimed -= amt; a.total += amt; a.cycles += 1; total += amt; parts.push({ id: fid, amount: amt });
    }
    if (total > 0) {
      save.coins = coins() + total;
      S.brand.stats.earned += total; S.brand.stats.claimed += total; S.brand.stats.cycles += 1;
      emit({ type: 'franchise_claimed', amount: total, parts });
      touch();
    }
    return { ok: total > 0, amount: total, parts, coins: coins() };
  }
  function setFranchiseAuto(on) { S.brand.auto = !!on; touch(); return S.brand.auto; }
  function franchiseList(nowMs) {
    const t = nowMs == null ? now() : nowMs;
    return FRANCHISE_DEFS.map((def) => {
      const rec = branchRecord(def.id);
      const level = rec ? rec.level : 0;
      const inc = franchiseIncome(def, level);
      let unclaimed = 0, total = 0, cycles = 0;
      if (rec) {
        const a = rec.acc;
        let pending = 0; if (a.lastAt) { let dt = t - a.lastAt; if (dt > 0) { if (dt > V49_RULES.FRANCHISE_OFFLINE_CAP_MS) dt = V49_RULES.FRANCHISE_OFFLINE_CAP_MS; pending = inc * dt / V49_RULES.FRANCHISE_CYCLE_MS; } }
        unclaimed = Math.floor(a.unclaimed + pending); total = a.total; cycles = a.cycles;
      }
      const nextCost = rec && level < V49_RULES.MAX_LEVEL ? def.upgrades[level - 1] : null;
      const nextIncome = rec && level < V49_RULES.MAX_LEVEL ? franchiseIncome(def, level + 1) : null;
      return {
        id: def.id, name: def.name, en: def.en, zone: def.zone, desc: def.desc, accent: def.accent,
        price: def.price, open: !!rec, level, maxLevel: V49_RULES.MAX_LEVEL,
        incomePerMin: inc, nextCost, nextIncome, bookValue: franchiseBookValue(def, level),
        unclaimed, total, cycles, paybackPct: level ? Math.round((total / franchiseBookValue(def, level)) * 100) : 0,
        paybackLeftMin: level ? Math.max(0, Math.ceil((franchiseBookValue(def, level) - total) / Math.max(1, inc))) : Math.ceil(def.price / def.income[0]),
      };
    });
  }

  // ---------------- ③ billboards ----------------
  function bbRental(id) { return S.billboard.rentals[id] || null; }
  function billboardActive(id, nowMs) {
    const r = bbRental(id); if (!r || !r.active) return false;
    const t = nowMs == null ? now() : nowMs;
    return t < r.endsAt;
  }
  function adContentView() { return { ...S.billboard.content }; }
  function defaultAdContent() {
    return { ownerName: sanitizeAdText(getSelfName(), V49_RULES.AD_TEXT_MAX.ownerName), carLabel: '', crewTag: '', headline: '' };
  }
  function setAdContent(patch = {}) {
    let changed = false;
    for (const k of Object.keys(S.billboard.content)) {
      if (patch[k] === undefined) continue;
      const v = sanitizeAdText(patch[k], V49_RULES.AD_TEXT_MAX[k]);
      if (v !== S.billboard.content[k]) { S.billboard.content[k] = v; changed = true; }
    }
    if (changed) { emit({ type: 'billboard_content', content: { ...S.billboard.content } }); touch(); }
    return { ok: true, changed, content: adContentView() };
  }
  function rentBillboard(id, slotId, contentPatch) {
    const def = billboardDef(id); if (!def) return { ok: false, reason: 'unknown_billboard' };
    const slot = billboardSlotDef(slotId); if (!slot) return { ok: false, reason: 'unknown_slot' };
    const t = now();
    const cur = bbRental(id);
    if (cur && cur.active && t < cur.endsAt) return { ok: false, reason: 'already_active', endsAt: cur.endsAt };
    if (coins() < slot.price) return { ok: false, reason: 'insufficient_coins', need: slot.price, coins: coins() };
    spend(slot.price);
    // fill empty ad fields with defaults (owner name = player name) before applying the patch
    const base = S.billboard.content;
    if (!base.ownerName) base.ownerName = defaultAdContent().ownerName;
    if (contentPatch && typeof contentPatch === 'object') {
      for (const k of Object.keys(S.billboard.content)) {
        if (contentPatch[k] === undefined) continue;
        const v = sanitizeAdText(contentPatch[k], V49_RULES.AD_TEXT_MAX[k]);
        if (v) S.billboard.content[k] = v;
      }
    }
    const prevN = cur ? int(cur.rented, 0, 1e6, 0) : 0;
    S.billboard.rentals[id] = { active: true, slot: slot.id, startedAt: t, endsAt: t + slot.ms, price: slot.price, rented: prevN + 1 };
    S.billboard.stats.bought += 1; S.billboard.stats.spent += slot.price;
    emit({ type: 'billboard_rented', id, name: def.name, slot: slot.id, price: slot.price, endsAt: t + slot.ms });
    touch();
    return { ok: true, id, slot: slot.id, price: slot.price, endsAt: t + slot.ms, ms: slot.ms, content: adContentView(), coins: coins() };
  }
  function tickBillboards(nowMs) {
    const t = num(nowMs, now());
    let changed = false, expired = 0;
    for (const id of Object.keys(S.billboard.rentals)) {
      const r = S.billboard.rentals[id];
      if (r && r.active && t >= r.endsAt) { r.active = false; expired += 1; changed = true; S.billboard.stats.expired += 1; emit({ type: 'billboard_expired', id }); }
    }
    if (changed) touch();
    return { changed, expired };
  }
  function billboardList(nowMs) {
    const t = nowMs == null ? now() : nowMs;
    return BILLBOARD_DEFS.map((def) => {
      const r = bbRental(def.id);
      const active = !!(r && r.active && t < r.endsAt);
      const remainMs = active ? Math.max(0, r.endsAt - t) : 0;
      return {
        id: def.id, name: def.name, en: def.en, kind: def.kind, zone: def.zone, desc: def.desc, screenW: def.screenW, screenH: def.screenH,
        active, slot: active ? r.slot : null, startedAt: r ? r.startedAt : 0, endsAt: active ? r.endsAt : 0, remainMs, remainMin: Math.ceil(remainMs / 60000),
        price: active ? r.price : 0, rented: r ? r.rented : 0,
        slots: BILLBOARD_SLOTS.map((s) => ({ ...s })),
        content: adContentView(),
      };
    });
  }

  // ---------------- ④ assets for the V4.8 billionaire total ----------------
  function assetsV49() {
    const island = S.island.owned ? ISLAND_DEF.price : 0;
    let franchise = 0;
    for (const def of FRANCHISE_DEFS) { const rec = branchRecord(def.id); if (rec) franchise += franchiseBookValue(def, rec.level); }
    const brand = (S.brand.created ? V49_RULES.BRAND_FEE : 0) + franchise;
    let billboard = 0;
    for (const def of BILLBOARD_DEFS) { const r = bbRental(def.id); if (r && r.active && now() < r.endsAt) billboard += num(r.price, 0); }
    return { island, brand, franchise, billboard, total: island + brand + billboard };
  }

  /** Per-second settle tick (called ~1 s by main.js): franchise accrual + billboard expiry. */
  function tick(nowMs) {
    const t = num(nowMs, now());
    const a = accrueFranchises(t);
    const b = tickBillboards(t);
    return { changed: a.changed || b.changed, autoPaid: a.autoPaid, expired: b.expired };
  }

  function snapshot(nowMs) {
    const t = nowMs == null ? now() : nowMs;
    return {
      island: islandView(),
      brand: { ...brandState(), branches: franchiseList(t), stats: { ...S.brand.stats }, last: clone(S.brand.last), assets: assetsV49() },
      billboards: { list: billboardList(t), content: adContentView(), stats: { ...S.billboard.stats }, last: clone(S.billboard.last) },
      assets: assetsV49(),
    };
  }

  return {
    save: S, now, tick,
    // island
    ownsIsland, buyIsland, setIslandMood, recordIslandView, recordIslandRest, islandView, islandMoodDef, islandViewDef,
    // brand + franchise
    validateBrandName, createBrand, updateBrand, brandState, buyFranchise, upgradeFranchise, claimFranchise, setFranchiseAuto, franchiseList, accrueFranchises,
    // billboard
    rentBillboard, setAdContent, tickBillboards, billboardList, billboardActive, adContentView, defaultAdContent,
    // assets
    assetsV49, snapshot, events: () => events.slice(),
  };
}
