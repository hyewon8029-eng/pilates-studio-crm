// SNOW DRIFT 3D — V4.10 「언더그라운드 · 암시장 (플레이스토어 안전 픽션)」 pure-logic module (no three.js / DOM dependency).
//
//   ① 비밀 부두 암시장 (Hidden Dock Black Market) — 해안도로 외곽 3D 컨테이너 마켓 + 네온 간판.
//      히든 아이템 4종: 부스트 오버드라이브 니트로(+35% 순간 출력) · 스텔스 머플러(단속 감지 반경 −40%)
//      · 임시 위장 플레이트(수배 쿨다운 −40%) · 경찰 무전 도청기(미니맵·HUD 검문소/단속 카메라).
//   ② 극비 화물 운송 미션 (Smuggling Run) — 부두↔도심↔인제 산악 구간 3개 난이도 · 제한 시간 · 적재 내구도 ·
//      단속(과속 카메라·검문소 스캔·수배·충돌)으로 내구도 하락 · 도착 정산(성공 코인 / 실패 벌금·압류 위험).
//   ③ 해커·브로커 아지트 — 수배 기록 삭제(코인) · 단속 카메라 90초 무력화 · 번호판 스왑 & 3초 긴급 위장 도색
//      (3초 쿨다운 · 차량 색상 즉시 변경 · 수배 등급 즉시 1단계 하락).
//   ④ 챕샵(방치차 부품 회수) — 월드 방치/폐차 3곳 회수 → 부품 현금화. 심야 폐공장 히든 Stage 3 튜닝 파츠 4종
//      (엔진·터보·브레이크·에어로, 실제 물리 스펙 상승 · 밤에만 해금).
//   ⑤ 지하 금고 잠입 미니게임(실제 3D 레이저 빔 왕복 · 경보/성공 보상) · 경찰 압류 보관소(보증금 납부 또는
//      잠입 회수) · 정보상·블랙리스트(오프라인 로컬 AI 라이벌 타깃 · 가짜 온라인 유저 없음).
//   ⑥ 총자산(V4.8 억만장자 리더보드) 연동 — 히든 파츠/아이템 장부가 합산.
//
// All numbers here are the single source of truth used by main.js, the 3D scene, the panel and functest.
// Storage: save.v410 (localStorage `snowdrift3d.save.v1`).

import { WORLD30, makeObb, obbSeparation, obbRoadDistance } from './world30_layout.js';

const num = (v, fb = 0) => { const n = Number(v); return Number.isFinite(n) ? n : fb; };
const int = (v, lo, hi, fb = lo) => { const n = Math.round(num(v, fb)); return Math.max(lo, Math.min(hi, n)); };
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const r4 = (v) => Math.round(v * 10000) / 10000;
const clone = (o) => (o == null ? null : JSON.parse(JSON.stringify(o)));
const sanitizeText = (v, max = 24) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);

export const V410_RULES = Object.freeze({
  // hidden items
  NITRO_OVERDRIVE_MUL: 1.35,            // +35% nitro thrust
  STEALTH_RADIUS_MUL: 0.6,              // detection radius −40% (40 m → 24 m)
  WANTED_ESCAPE_MUL: 0.6,               // wanted cooldown −40% (22 s → 13.2 s)
  BASE_DETECT_RADIUS_M: 40,
  BASE_WANTED_ESCAPE_SEC: 22,
  // hideout
  HIDEOUT_ERASE_COST: 20000000,
  HIDEOUT_CAM_DISABLE_COST: 25000000,
  CAM_DISABLE_MS: 90_000,
  DISGUISE_CD_MS: 3000,
  DISGUISE_WANTED_DROP: 1,
  // smuggling
  SMUGGLE_CARGO_MAX: 100,
  SMUGGLE_CAM_DAMAGE: 25,
  SMUGGLE_COLLISION_DAMAGE: 18,
  SMUGGLE_COLLISION_CAP: 24,
  SMUGGLE_WANTED_DAMAGE: 12,
  SMUGGLE_CHECKPOINT_TICK_SEC: 1.5,
  SMUGGLE_CHECKPOINT_DAMAGE: 14,
  SMUGGLE_IMPOUND_WANTED: 2,
  SMUGGLE_ARRIVE_M: 45,
  SMUGGLE_ARRIVE_KMH: 30,
  // chop shop
  CHOP_COOLDOWN_MS: 300_000,
  CHOP_APPROACH_M: 16,
  // stage 3 hidden tuning
  STAGE3_NIGHT_ONLY: true,
  // underground vault laser minigame
  VAULT_GATES: 5,
  VAULT_REWARD: 60000000,
  VAULT_ALARM_PENALTY: 8000000,
  VAULT_CAUGHT_FINE: 8000000,
  VAULT_MAX_ALARMS: 3,
  VAULT_ESCAPE_SEC: 24,
  VAULT_COOLDOWN_MS: 180_000,
  VAULT_CAUGHT_COOLDOWN_MS: 60_000,
  VAULT_ABORT_COOLDOWN_MS: 15_000,
  VAULT_APPROACH_M: 24,
  // impound lot
  IMPOUND_FEE: 12000000,
  IMPOUND_SNEAK_SEC: 30,
  IMPOUND_SNEAK_COOLDOWN_MS: 5000,
  IMPOUND_CAUGHT_FINE: 4000000,
  IMPOUND_GRAB_M: 3.3,
  // informant / blacklist
  BOUNTY_HOLD_SEC: 1.2,
  BOUNTY_CHASE_SEC: 90,
  BOUNTY_CATCH_M: 9.0,
  BOUNTY_COOLDOWN_MS: 180_000,
  BOUNTY_FAIL_COOLDOWN_MS: 30_000,
  MAX_PRICE: 9_999_999_999,
});

// =====================================================================================
// ① BLACK MARKET — hidden items
// =====================================================================================
export const ITEM_DEFS = Object.freeze([
  Object.freeze({
    id: 'nitro_overdrive', name: '부스트 오버드라이브 니트로', en: 'BOOST OVERDRIVE NITRO', price: 65000000, accent: '#FF7A3A',
    effect: '니트로 순간 출력 +35%', desc: '개조 니트로 솔레노이드 — 니트로 분사 시 가속력이 1.45× → 1.9575×로 뛴다. 지속 시간은 그대로.',
  }),
  Object.freeze({
    id: 'stealth_muffler', name: '스텔스 머플러', en: 'STEALTH MUFFLER', price: 48000000, accent: '#7FC6C0',
    effect: '단속 감지 반경 −40% (40 m → 24 m)', desc: '흡음재 3겹 머플러 — 경찰 추격 시 탈출 판정 반경과 검문소 스캔 반경이 40% 줄어 빨리 따돌릴 수 있다.',
  }),
  Object.freeze({
    id: 'disguise_plate', name: '임시 위장 플레이트', en: 'TEMP DISGUISE PLATE', price: 38000000, accent: '#E3C98E',
    effect: '수배 쿨다운 −40% (22 s → 13.2 s)', desc: '이중 레이어 번호판 — 수배 등급이 22초 → 13.2초마다 한 단계씩 떨어진다.',
  }),
  Object.freeze({
    id: 'police_scanner', name: '경찰 무전 도청기', en: 'POLICE RADIO SCANNER', price: 52000000, accent: '#5FD4FF',
    effect: '미니맵·HUD에 검문소 / 단속 카메라 위치 · 남은 거리 표시', desc: '개조 무전 수신기 — 미니맵과 상단 HUD에 가까운 검문소·단속 카메라와 남은 거리를 실시간 표시한다.',
  }),
]);
export const ITEM_IDS = ITEM_DEFS.map((i) => i.id);
export const itemDef = (id) => ITEM_DEFS.find((i) => i.id === id) || null;

// =====================================================================================
// ② PLACES — 5 underground spots + 3 chop cars resolved against every footprint (OBB SAT)
// =====================================================================================
export const SPOT_DEFS = Object.freeze([
  Object.freeze({
    id: 'market', name: '비밀 부두 암시장', en: 'HIDDEN DOCK BLACK MARKET', zone: 'coast', len: 24, depth: 13, h: 6.6, approachS: 26,
    desc: '해안도로 외곽 바다 위 목조 부두에 세워진 컨테이너 네온 암시장 — 히든 아이템 4종 구매·장착.',
    cands: Object.freeze([{ ci: 43, off: 160, side: 1 }, { ci: 43, off: 300, side: 1 }, { ci: 42, off: 200, side: 1 }, { ci: 44, off: 120, side: 1 }, { ci: 41, off: 240, side: 1 }, { ci: 45, off: 300, side: 1 }]),
  }),
  Object.freeze({
    id: 'hideout', name: '해커·브로커 아지트', en: 'HACKER & BROKER HIDEOUT', zone: 'city', len: 15, depth: 11, h: 5.4, approachS: 20,
    desc: '도심 뒷골목 차고 아지트 — 수배 기록 삭제 · 단속 카메라 90초 무력화 · 번호판 스왑 & 3초 긴급 위장 도색.',
    cands: Object.freeze([{ ci: 70, off: 140, side: -1 }, { ci: 69, off: 220, side: -1 }, { ci: 71, off: 200, side: 1 }, { ci: 68, off: 120, side: -1 }, { ci: 72, off: 260, side: -1 }, { ci: 73, off: 120, side: 1 }]),
  }),
  Object.freeze({
    id: 'factory', name: '심야 폐공장', en: 'MIDNIGHT ABANDONED FACTORY', zone: 'city', len: 22, depth: 15, h: 9.6, approachS: 26,
    desc: '도심 외곽 폐공장 — 밤에만 열리는 히든 Stage 3 튜닝(엔진·터보·브레이크·에어로).',
    cands: Object.freeze([{ ci: 62, off: 140, side: -1 }, { ci: 63, off: 220, side: -1 }, { ci: 61, off: 200, side: -1 }, { ci: 64, off: 120, side: 1 }, { ci: 60, off: 240, side: -1 }, { ci: 65, off: 100, side: -1 }]),
  }),
  Object.freeze({
    id: 'impound', name: '경찰 압류 보관소', en: 'POLICE IMPOUND LOT', zone: 'city', len: 26, depth: 17, h: 4.2, approachS: 24, pulloff: true,
    desc: '도심 외곽 철망 야드 — 압류 차량을 보증금 납부 또는 잠입 회수로 되찾는다.',
    cands: Object.freeze([{ ci: 67, off: 180, side: -1 }, { ci: 68, off: 260, side: -1 }, { ci: 66, off: 140, side: -1 }, { ci: 69, off: 80, side: -1 }, { ci: 65, off: 260, side: -1 }]),
  }),
  Object.freeze({
    id: 'vault', name: '시티 금고', en: 'CITY VAULT', zone: 'city', len: 15, depth: 12, h: 8.8, approachS: 22,
    desc: '도심 대형 금고 — 지하 보안 레이저 그리드를 뚫고 들어가 금괴를 챙겨 탈출하는 잠입 미니게임.',
    cands: Object.freeze([{ ci: 73, off: 220, side: 1 }, { ci: 72, off: 120, side: 1 }, { ci: 74, off: 180, side: 1 }, { ci: 71, off: 300, side: -1 }, { ci: 70, off: 320, side: 1 }]),
  }),
]);
export const SPOT_IDS = SPOT_DEFS.map((s) => s.id);
export const spotDef = (id) => SPOT_DEFS.find((s) => s.id === id) || null;

export const CHOP_DEFS = Object.freeze([
  Object.freeze({ id: 'chop_a', name: '방치 세단', en: 'ABANDONED SEDAN', value: 4600000, carK: 'sedan', seed: 3, desc: '도심 외곽 갓길에 버려진 세단 — 부품 회수 가능.' }),
  Object.freeze({ id: 'chop_b', name: '폐차 해치백', en: 'WRECKED HATCH', value: 5800000, carK: 'hatch', seed: 5, desc: '골목 뒤 폐차 해치백 — 엔진·변속기 부품 상태 양호.' }),
  Object.freeze({ id: 'chop_c', name: '사고 SUV', en: 'CRASHED SUV', value: 7000000, carK: 'suv', seed: 7, desc: '도심 외곽 사고 SUV — 대형 부품으로 값이 가장 높다.' }),
]);
export const CHOP_IDS = CHOP_DEFS.map((c) => c.id);
export const chopDef = (id) => CHOP_DEFS.find((c) => c.id === id) || null;

// =====================================================================================
// ③ SMUGGLING RUNS — 3 routes (dock ↔ city ↔ Inje mountain pass), resolved from placed spots
// =====================================================================================
export const INJE_PASS_S = 4800;   // alpine pass on the way to Inje (main-world destination)
export const SMUGGLE_ROUTE_DEFS = Object.freeze([
  Object.freeze({ id: 'sm_dock_city', name: '부두 → 도심', en: 'DOCK → CITY', from: 'market', toKind: 'spot', to: 'hideout', timeSec: 300, reward: 18000000, fine: 5000000, cargo: 100, risk: '보통', riskStars: 2, desc: '가장 짧은 부두→도심 배달 — 단속 압박이 낮고 회전이 빠르다.' }),
  Object.freeze({ id: 'sm_city_inje', name: '도심 → 인제 산악', en: 'CITY → INJE PASS', from: 'hideout', toKind: 'pass', timeSec: 360, reward: 32000000, fine: 8000000, cargo: 100, risk: '어려움', riskStars: 3, desc: '도심에서 인제 방면 산악 고개까지 — 긴 거리와 검문소 스캔을 뚫어야 한다.' }),
  Object.freeze({ id: 'sm_dock_inje', name: '부두 → 인제 산악', en: 'DOCK → INJE PASS', from: 'market', toKind: 'pass', timeSec: 600, reward: 50000000, fine: 12000000, cargo: 100, risk: '극난도', riskStars: 4, desc: '해안 부두에서 산악 고개까지 최장 구간 — 고수익, 대신 단속·압류 위험이 가장 크다.' }),
]);
export const SMUGGLE_ROUTE_IDS = SMUGGLE_ROUTE_DEFS.map((r) => r.id);

export function buildSmuggleRoutes(spots) {
  return SMUGGLE_ROUTE_DEFS.map((def) => {
    const fromSpot = spots[def.from] || {};
    const toS = def.toKind === 'pass' ? INJE_PASS_S : ((spots[def.to] || {}).s || 0);
    const toName = def.toKind === 'pass' ? '인제 산악 구간' : ((spots[def.to] || {}).name || '도심');
    return {
      id: def.id, name: def.name, en: def.en, desc: def.desc, risk: def.risk, riskStars: def.riskStars,
      fromId: def.from, fromName: fromSpot.name || def.from, fromS: fromSpot.s == null ? 0 : Math.round(fromSpot.s), fromLat: 0,
      toId: def.toKind === 'pass' ? 'inje_pass' : def.to, toName, toS: Math.round(toS), toLat: 0,
      timeSec: def.timeSec, reward: def.reward, fine: def.fine, cargo: def.cargo,
    };
  });
}

// =====================================================================================
// ④ HIDDEN STAGE 3 TUNING PARTS (midnight factory) — real multipliers on the 5 physics axes
// =====================================================================================
export const STAGE3_PARTS = Object.freeze([
  Object.freeze({
    id: 's3_engine', slot: 'engine', name: 'Stage3 빌렛 엔진', en: 'STAGE 3 BILLET ENGINE', price: 60000000,
    mods: Object.freeze({ top: 1.02, accel: 1.06, grip: 1.0, weight: 1.0, brake: 1.0 }),
    desc: '단조 빌렛 크랭크 + 포팅 헤드 — 최고속 +2% · 가속 +6%.', effect: '최고속 +2% · 가속 +6%',
  }),
  Object.freeze({
    id: 's3_turbo', slot: 'turbo', name: 'Stage3 트윈 터보 키트', en: 'STAGE 3 TWIN TURBO KIT', price: 75000000,
    mods: Object.freeze({ top: 1.03, accel: 1.08, grip: 1.0, weight: 1.02, brake: 1.0 }),
    desc: '트윈 스크롤 터보 + 인터쿨러 — 최고속 +3% · 가속 +8% (무게 +2%).', effect: '최고속 +3% · 가속 +8%',
  }),
  Object.freeze({
    id: 's3_brakes', slot: 'brakes', name: 'Stage3 카본 세라믹 브레이크', en: 'STAGE 3 CARBON CERAMIC BRAKES', price: 55000000,
    mods: Object.freeze({ top: 1.0, accel: 1.0, grip: 1.01, weight: 0.98, brake: 1.14 }),
    desc: '6피스톤 모노블록 + 카본 세라믹 디스크 — 제동 +14% · 경량 −2%.', effect: '제동 +14% · 무게 −2%',
  }),
  Object.freeze({
    id: 's3_aero', slot: 'aero', name: 'Stage3 액티브 에어로', en: 'STAGE 3 ACTIVE AERO', price: 65000000,
    mods: Object.freeze({ top: 1.015, accel: 1.0, grip: 1.08, weight: 1.0, brake: 1.0 }),
    desc: '가변 DRS 윙 + 플로어 디퓨저 — 그립 +8% · 최고속 +1.5%.', effect: '그립 +8% · 최고속 +1.5%',
  }),
]);
export const STAGE3_IDS = STAGE3_PARTS.map((p) => p.id);
export const stage3Def = (id) => STAGE3_PARTS.find((p) => p.id === id) || null;
export const STAGE3_SLOTS = ['engine', 'turbo', 'brakes', 'aero'];
export const STAGE3_SLOT_NAMES = Object.freeze({ engine: '엔진', turbo: '터보', brakes: '브레이크', aero: '에어로' });

// =====================================================================================
// ⑤ HIDEOUT DISGUISE PAINTS (immediate vehicle colour swap, cycles deterministically)
// =====================================================================================
export const DISGUISE_PAINTS = Object.freeze([
  Object.freeze({ id: 'chalk_grey', name: '초크 그레이', hex: 0xc6c7c2 }),
  Object.freeze({ id: 'miami_blue', name: '마이애미 블루', hex: 0x2a8fdd }),
  Object.freeze({ id: 'python_green', name: '파이썬 그린', hex: 0x4f9e2e }),
  Object.freeze({ id: 'racing_yellow', name: '레이싱 옐로우', hex: 0xf2c216 }),
  Object.freeze({ id: 'gt_silver', name: 'GT 실버', hex: 0xc2c7cd }),
  Object.freeze({ id: 'jet_black', name: '제트 블랙', hex: 0x0d0e11 }),
]);
export const disguisePaintDef = (id) => DISGUISE_PAINTS.find((p) => p.id === id) || null;

/** Deterministic fake plate for swap #n (never equals the default 12가 3456). */
export function fakePlateFor(n) {
  const k = Math.max(1, Math.round(num(n, 1)));
  const a = 10 + ((k * 37 + 11) % 90);
  const d = 1000 + ((k * 7919 + 137) % 9000);
  return `${a}가 ${d}`;
}

// =====================================================================================
// ⑥ VAULT LASER GRID — 5 real 3D gates sweeping vertically (beam y = center + amp·sin)
// =====================================================================================
export const VAULT_GATES = Object.freeze([
  Object.freeze({ z: 3.2, center: 1.40, amp: 1.05, speed: 1.55, phase: 0.0 }),
  Object.freeze({ z: 6.2, center: 1.45, amp: 1.00, speed: 1.85, phase: 1.1 }),
  Object.freeze({ z: 9.2, center: 1.40, amp: 1.05, speed: 2.10, phase: 2.3 }),
  Object.freeze({ z: 12.2, center: 1.45, amp: 1.00, speed: 2.35, phase: 0.6 }),
  Object.freeze({ z: 15.2, center: 1.40, amp: 1.05, speed: 2.60, phase: 3.1 }),
]);
export const VAULT_GEO = Object.freeze({
  halfW: 2.2, halfH: 3.2, zMin: -5.0, zMax: 19.0,
  intrudeStartZ: 1.2, vaultZ: 17.2, exitZ: 0.75, zClampMin: 0.6, zClampMax: 17.4,
  xClamp: 1.75, standH: 1.72, crouchH: 0.8, walkSpeed: 3.4, crouchSpeed: 2.15, strafeSpeed: 2.6, crouchStrafe: 1.8,
  gateHalf: 0.34, escapeSpeedMul: 1.25,
  beamCoreR: 0.02, beamGlowR: 0.085,   // thin sharp core + additive glow shell (metres)
});
/** Beam height of gate i at time t (game seconds). */
export function beamYAt(i, t) {
  const g = VAULT_GATES[i]; if (!g) return 0;
  return g.center + g.amp * Math.sin(t * g.speed + g.phase);
}

// =====================================================================================
// ⑦ INFORMANT / BLACKLIST — local AI rival targets (offline only · no fake online users)
// =====================================================================================
export const BOUNTY_HONEST_LABEL = '로컬 정보상 — 오프라인 (AI 라이벌 타깃 · 다른 플레이어 없음 · 가짜 온라인 유저 없음)';
export const BOUNTY_TARGETS = Object.freeze([
  Object.freeze({ id: 'rival_viper', name: '바이퍼', en: 'VIPER', car: 'sedan', carName: 'IRONCREST V8 머슬', bounty: 15000000, heat: 3, speedKmh: 84, startS: 5200, desc: '알파인 고개를 장악한 로컬 머슬 라이벌.' }),
  Object.freeze({ id: 'rival_noct', name: '녹트', en: 'NOCT', car: 'sport', carName: 'KORSEN GT 쿠페', bounty: 24000000, heat: 4, speedKmh: 96, startS: 8300, desc: '숲속 구간을 도는 야간 스트리트 레이서.' }),
  Object.freeze({ id: 'rival_mako', name: '마코', en: 'MAKO', car: 'suv', carName: 'VALKEN SUV', bounty: 18000000, heat: 3, speedKmh: 88, startS: 17500, desc: '해안도로 정찰을 돌 수색하는 라이벌.' }),
  Object.freeze({ id: 'rival_ghost', name: '고스트', en: 'GHOST', car: 'sport', carName: 'MARVELLA GT', bounty: 30000000, heat: 5, speedKmh: 104, startS: 26500, desc: '도심 고속로를 점령한 최고 현상금 타깃.' }),
]);
export const BOUNTY_IDS = BOUNTY_TARGETS.map((t) => t.id);
export const bountyDef = (id) => BOUNTY_TARGETS.find((t) => t.id === id) || null;

// =====================================================================================
// ⑧ PLACEMENT — every new footprint resolved with OBB SAT against road clearance + existing buildings
// =====================================================================================
export function placeV410(track, layout, extraFootprints = []) {
  const placed = (layout.footprints || []).slice().concat(extraFootprints || []);
  const newFoot = [];
  const tryAt = (s, side, len, depth, front) => {
    const ci = Math.floor((((s % WORLD30.L) + WORLD30.L) % WORLD30.L) / WORLD30.chunkLen);
    const obb = makeObb(track, s, side, side * front, depth, len);
    const clear = obbRoadDistance(track, obb) - WORLD30.roadHalf;
    if (clear < WORLD30.roadClear) return null;
    for (const p of placed) if (obbSeparation(obb, p.obb) < WORLD30.buildingGap) return null;
    return { s, side, ci, obb };
  };
  const findSlot = (len, depth, front, cis, cands) => {
    for (const c of (cands || [])) {
      const r = tryAt(c.ci * WORLD30.chunkLen + c.off, c.side, len, depth, front);
      if (r) return r;
    }
    for (const ci of cis) for (let off = 40; off <= WORLD30.chunkLen - 40; off += 20) for (const side of [1, -1]) {
      const r = tryAt(ci * WORLD30.chunkLen + off, side, len, depth, front);
      if (r) return r;
    }
    return null;
  };
  const CITY_CIS = [66, 67, 68, 69, 70, 71, 72, 73, 74, 65, 64, 63, 62, 61, 60, 59];
  const COAST_CIS = [53, 54, 52, 55, 51, 56, 50, 57, 49, 48, 47, 46, 45, 44, 43, 42, 41, 40];

  const spots = {};
  for (const def of SPOT_DEFS) {
    const cis = def.zone === 'city' ? CITY_CIS : COAST_CIS;
    const found = findSlot(def.len, def.depth, WORLD30.front, cis, def.cands);
    if (!found) { spots[def.id] = { id: def.id, missing: true, name: def.name, en: def.en, zone: def.zone, approachS: def.approachS }; continue; }
    const lat = found.side * (WORLD30.front + def.depth / 2);
    spots[def.id] = {
      id: def.id, kind: 'spot', zone: def.zone, ci: found.ci, s: found.s, side: found.side, lat, latFront: found.side * WORLD30.front,
      len: def.len, depth: def.depth, h: def.h, name: def.name, en: def.en, desc: def.desc, approachS: def.approachS, pulloff: !!def.pulloff,
    };
    const fp = { id: 'v410:' + def.id, kind: 'v410', zone: def.zone, ci: found.ci, s: found.s, side: found.side, latFront: found.side * WORLD30.front, depth: def.depth, len: def.len, roadClearReq: WORLD30.roadClear, obb: found.obb };
    placed.push(fp); newFoot.push(fp);
  }
  // chop cars — small roadside footprints, city zone
  const chop = [];
  for (const def of CHOP_DEFS) {
    const found = findSlot(5.6, 2.8, WORLD30.front, CITY_CIS, [{ ci: 61, off: 220, side: 1 }, { ci: 64, off: 200, side: -1 }, { ci: 67, off: 80, side: 1 }, { ci: 70, off: 280, side: 1 }, { ci: 74, off: 100, side: 1 }, { ci: 60, off: 180, side: 1 }]);
    if (!found) { chop.push({ id: def.id, missing: true, name: def.name, en: def.en, value: def.value }); continue; }
    const lat = found.side * (WORLD30.front + 2.8 / 2);
    chop.push({
      id: def.id, kind: 'chop', zone: 'city', ci: found.ci, s: found.s, side: found.side, lat, latFront: found.side * WORLD30.front,
      len: 5.6, depth: 2.8, name: def.name, en: def.en, value: def.value, desc: def.desc, carK: def.carK, seed: def.seed,
    });
    const fp = { id: 'v410:' + def.id, kind: 'v410', zone: 'city', ci: found.ci, s: found.s, side: found.side, latFront: found.side * WORLD30.front, depth: 2.8, len: 5.6, roadClearReq: WORLD30.roadClear, obb: found.obb };
    placed.push(fp); newFoot.push(fp);
  }

  // audit — road clearance + pairwise separation for every new footprint
  const audit = { ok: true, count: 0, roadOk: 0, overlaps: 0, minGap: Infinity, missing: 0, spots: 0, chop: 0 };
  for (const id of SPOT_IDS) { const v = spots[id]; if (!v || v.missing) { audit.missing += 1; audit.ok = false; continue; } audit.count += 1; audit.spots += 1; }
  for (const c of chop) { if (c.missing) { audit.missing += 1; audit.ok = false; continue; } audit.count += 1; audit.chop += 1; }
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

  // impound pull-off: the road shoulder opens into a flat fenced yard the car can actually drive into
  const pulloffs = [];
  const imp = spots.impound;
  if (imp && !imp.missing) {
    const hw = imp.len / 2 + 6;
    if (imp.side < 0) pulloffs.push({ id: 'impound', s: imp.s, halfS: hw, driveMin: -32, driveMax: 5.85, walkMin: -32, walkMax: 13 });
    else pulloffs.push({ id: 'impound', s: imp.s, halfS: hw, driveMin: -5.85, driveMax: 32, walkMin: -13, walkMax: 32 });
  }
  return { spots, chop, pulloffs, footprints: placed, newFootprints: newFoot, audit };
}

// =====================================================================================
// ⑨ SAVE — default + sanitizer (old / broken saves stay safe)
// =====================================================================================
export function defaultV410Save() {
  return {
    version: 1,
    items: { owned: {}, equipped: {}, spent: 0 },
    hideout: { erases: 0, camDisables: 0, spent: 0, camsDisabledUntil: 0, last: null },
    disguise: { count: 0, swaps: 0, drops: 0, lastAt: 0, active: false, plate: null, original: null, originalEquippedId: null, paintId: null, paintCount: 0, last: null },
    smuggle: { active: null, stats: { runs: 0, success: 0, failed: 0, earned: 0, fines: 0, cargoDamaged: 0 }, best: null, last: null },
    chop: { cars: {}, pending: [], stats: { recovered: 0, sold: 0, earned: 0 }, last: null },
    stage3: { owned: {}, equipped: {}, stats: { unlocked: 0, toggles: 0, spent: 0 }, unlockedAt: 0, last: null },
    vault: { runs: 0, success: 0, caught: 0, earned: 0, fines: 0, alarmsTotal: 0, best: null, cooldownUntil: 0, last: null },
    impound: { active: false, carId: null, carName: '', fee: 12000000, since: 0, reason: '', count: 0, rescueCount: 0, paidCount: 0, spent: 0, sneakFail: 0, last: null },
    bounty: { accepted: 0, caught: 0, failed: 0, earned: 0, targets: {}, last: null },
    heat: 0,
    stats: { spent: 0, earned: 0, fines: 0, wantedEvents: 0 },
    updatedAt: 0,
  };
}

export function migrateV410(raw) {
  const out = defaultV410Save();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  // items
  const it = raw.items && typeof raw.items === 'object' ? raw.items : {};
  for (const id of ITEM_IDS) {
    if (it.owned && it.owned[id] === true) out.items.owned[id] = true;
    if (out.items.owned[id] && it.equipped && it.equipped[id] === true) out.items.equipped[id] = true;
  }
  out.items.spent = int(it.spent, 0, V410_RULES.MAX_PRICE, 0);
  // hideout
  const ho = raw.hideout && typeof raw.hideout === 'object' ? raw.hideout : {};
  out.hideout.erases = int(ho.erases, 0, 1e9, 0); out.hideout.camDisables = int(ho.camDisables, 0, 1e9, 0); out.hideout.spent = int(ho.spent, 0, 1e17, 0);
  out.hideout.camsDisabledUntil = int(ho.camsDisabledUntil, 0, 4e12, 0);
  out.hideout.last = ho.last && typeof ho.last === 'object' ? clone(ho.last) : null;
  // disguise
  const dg = raw.disguise && typeof raw.disguise === 'object' ? raw.disguise : {};
  out.disguise.count = int(dg.count, 0, 1e9, 0); out.disguise.swaps = int(dg.swaps, 0, 1e9, 0); out.disguise.drops = int(dg.drops, 0, 1e9, 0);
  out.disguise.lastAt = int(dg.lastAt, 0, 4e12, 0); out.disguise.paintCount = int(dg.paintCount, 0, 1e9, 0);
  out.disguise.active = !!dg.active;
  if (out.disguise.active) {
    out.disguise.plate = sanitizeText(dg.plate, 14) || null;
    out.disguise.original = sanitizeText(dg.original, 14) || null;
    out.disguise.originalEquippedId = dg.originalEquippedId ? sanitizeText(dg.originalEquippedId, 48) : null;
    out.disguise.paintId = disguisePaintDef(dg.paintId) ? dg.paintId : null;
    if (!out.disguise.plate) { out.disguise.active = false; out.disguise.paintId = null; }
  }
  out.disguise.last = dg.last && typeof dg.last === 'object' ? clone(dg.last) : null;
  // smuggle (active mission is never persisted across reloads — only history)
  const sm = raw.smuggle && typeof raw.smuggle === 'object' ? raw.smuggle : {};
  out.smuggle.stats.runs = int(sm.stats && sm.stats.runs, 0, 1e9, 0);
  out.smuggle.stats.success = int(sm.stats && sm.stats.success, 0, 1e9, 0);
  out.smuggle.stats.failed = int(sm.stats && sm.stats.failed, 0, 1e9, 0);
  out.smuggle.stats.earned = int(sm.stats && sm.stats.earned, 0, 1e17, 0);
  out.smuggle.stats.fines = int(sm.stats && sm.stats.fines, 0, 1e17, 0);
  out.smuggle.stats.cargoDamaged = int(sm.stats && sm.stats.cargoDamaged, 0, 1e17, 0);
  out.smuggle.best = sm.best && typeof sm.best === 'object' ? clone(sm.best) : null;
  out.smuggle.last = sm.last && typeof sm.last === 'object' ? clone(sm.last) : null;
  out.smuggle.active = null;
  // chop
  const ch = raw.chop && typeof raw.chop === 'object' ? raw.chop : {};
  if (ch.cars && typeof ch.cars === 'object') for (const id of CHOP_IDS) {
    const r = ch.cars[id]; if (!r || typeof r !== 'object') continue;
    out.chop.cars[id] = { at: int(r.at, 0, 4e12, 0), count: int(r.count, 0, 1e9, 0) };
  }
  if (Array.isArray(ch.pending)) for (const p of ch.pending) {
    if (!p || typeof p !== 'object') continue;
    const def = chopDef(p.carId); if (!def) continue;
    out.chop.pending.push({ carId: def.id, value: int(p.value, 0, 1e12, def.value), at: int(p.at, 0, 4e12, 0) });
    if (out.chop.pending.length >= 60) break;
  }
  out.chop.stats.recovered = int(ch.stats && ch.stats.recovered, 0, 1e9, 0);
  out.chop.stats.sold = int(ch.stats && ch.stats.sold, 0, 1e9, 0);
  out.chop.stats.earned = int(ch.stats && ch.stats.earned, 0, 1e17, 0);
  out.chop.last = ch.last && typeof ch.last === 'object' ? clone(ch.last) : null;
  // stage3
  const s3 = raw.stage3 && typeof raw.stage3 === 'object' ? raw.stage3 : {};
  for (const id of STAGE3_IDS) if (s3.owned && s3.owned[id] === true) out.stage3.owned[id] = true;
  if (s3.equipped && typeof s3.equipped === 'object') for (const carId of Object.keys(s3.equipped)) {
    const list = Array.isArray(s3.equipped[carId]) ? s3.equipped[carId] : [];
    const outList = []; const slots = new Set();
    for (const id of list) { const def = stage3Def(id); if (!def || !out.stage3.owned[id] || slots.has(def.slot) || outList.includes(id)) continue; slots.add(def.slot); outList.push(id); }
    if (outList.length) out.stage3.equipped[String(carId).slice(0, 48)] = outList;
  }
  out.stage3.stats.unlocked = int(s3.stats && s3.stats.unlocked, 0, 1e9, 0);
  out.stage3.stats.toggles = int(s3.stats && s3.stats.toggles, 0, 1e9, 0);
  out.stage3.stats.spent = int(s3.stats && s3.stats.spent, 0, 1e17, 0);
  out.stage3.unlockedAt = int(s3.unlockedAt, 0, 4e12, 0);
  out.stage3.last = s3.last && typeof s3.last === 'object' ? clone(s3.last) : null;
  // vault
  const vt = raw.vault && typeof raw.vault === 'object' ? raw.vault : {};
  out.vault.runs = int(vt.runs, 0, 1e9, 0); out.vault.success = int(vt.success, 0, 1e9, 0); out.vault.caught = int(vt.caught, 0, 1e9, 0);
  out.vault.earned = int(vt.earned, 0, 1e17, 0); out.vault.fines = int(vt.fines, 0, 1e17, 0); out.vault.alarmsTotal = int(vt.alarmsTotal, 0, 1e17, 0);
  out.vault.best = int(vt.best, 0, 1e17, 0) || null;
  out.vault.cooldownUntil = int(vt.cooldownUntil, 0, 4e12, 0);
  out.vault.last = vt.last && typeof vt.last === 'object' ? clone(vt.last) : null;
  // impound
  const im = raw.impound && typeof raw.impound === 'object' ? raw.impound : {};
  out.impound.active = !!im.active && !!im.carId;
  out.impound.carId = out.impound.active ? sanitizeText(im.carId, 48) : null;
  out.impound.carName = out.impound.active ? sanitizeText(im.carName, 48) : '';
  out.impound.fee = int(im.fee, 0, V410_RULES.MAX_PRICE, V410_RULES.IMPOUND_FEE);
  out.impound.since = int(im.since, 0, 4e12, 0); out.impound.reason = sanitizeText(im.reason, 48);
  out.impound.count = int(im.count, 0, 1e9, 0); out.impound.rescueCount = int(im.rescueCount, 0, 1e9, 0);
  out.impound.paidCount = int(im.paidCount, 0, 1e9, 0); out.impound.spent = int(im.spent, 0, 1e17, 0); out.impound.sneakFail = int(im.sneakFail, 0, 1e9, 0);
  out.impound.last = im.last && typeof im.last === 'object' ? clone(im.last) : null;
  // bounty
  const bn = raw.bounty && typeof raw.bounty === 'object' ? raw.bounty : {};
  out.bounty.accepted = int(bn.accepted, 0, 1e9, 0); out.bounty.caught = int(bn.caught, 0, 1e9, 0); out.bounty.failed = int(bn.failed, 0, 1e9, 0); out.bounty.earned = int(bn.earned, 0, 1e17, 0);
  if (bn.targets && typeof bn.targets === 'object') for (const id of BOUNTY_IDS) {
    const r = bn.targets[id]; if (!r || typeof r !== 'object') continue;
    out.bounty.targets[id] = { caught: int(r.caught, 0, 1e9, 0), failed: int(r.failed, 0, 1e9, 0), cooldownUntil: int(r.cooldownUntil, 0, 4e12, 0) };
  }
  out.bounty.last = bn.last && typeof bn.last === 'object' ? clone(bn.last) : null;
  out.heat = int(raw.heat, 0, 1e9, 0);
  if (raw.stats && typeof raw.stats === 'object') for (const k of Object.keys(out.stats)) out.stats[k] = int(raw.stats[k], 0, 1e17, 0);
  out.updatedAt = int(raw.updatedAt, 0, 4e12, 0);
  return out;
}

// =====================================================================================
// ⑩ SYSTEM — createUndergroundSystem (mutates save.v410 & save.coins, calls persist())
// =====================================================================================
export function createUndergroundSystem(opts = {}) {
  const save = opts.save || {};
  if (!save.v410) save.v410 = defaultV410Save();
  const S = save.v410;
  const now = opts.now || (() => Date.now());
  const persist = opts.persist || (() => {});
  const isNight = opts.isNight || (() => true);
  const routes = Array.isArray(opts.routes) ? opts.routes : [];
  const getSelfName = opts.getSelfName || (() => '드라이버');
  const events = [];

  function emit(ev) {
    ev.t = ev.t || now(); events.push(ev); if (events.length > 100) events.shift(); S.last = ev;
    return ev;
  }
  function touch() { S.updatedAt = now(); persist(); }
  function coins() { return Math.max(0, Math.floor(num(save.coins, 0))); }
  function spend(n) { save.coins = Math.max(0, Math.floor(num(save.coins, 0)) - n); if (save.stats && Number.isFinite(save.stats.spent)) save.stats.spent += n; }
  function earn(n) { save.coins = Math.floor(num(save.coins, 0)) + n; if (save.stats && Number.isFinite(save.stats.earned)) save.stats.earned += n; }

  // ---------------- ① hidden items ----------------
  function itemOwned(id) { return !!(S.items.owned[id] === true); }
  function itemEquipped(id) { return !!(itemOwned(id) && S.items.equipped[id] === true); }
  function buyItem(id) {
    const def = itemDef(id); if (!def) return { ok: false, reason: 'unknown_item' };
    if (itemOwned(id)) return { ok: false, reason: 'already_owned' };
    if (coins() < def.price) return { ok: false, reason: 'insufficient_coins', need: def.price, coins: coins() };
    spend(def.price);
    S.items.owned[id] = true; S.items.equipped[id] = true; S.items.spent += def.price; S.stats.spent += def.price;
    emit({ type: 'item_bought', id, name: def.name, price: def.price });
    touch();
    return { ok: true, id, name: def.name, price: def.price, coins: coins() };
  }
  function setItemEquipped(id, on) {
    const def = itemDef(id); if (!def) return { ok: false, reason: 'unknown_item' };
    if (!itemOwned(id)) return { ok: false, reason: 'not_owned' };
    const v = !!on;
    if (v) S.items.equipped[id] = true; else delete S.items.equipped[id];
    emit({ type: 'item_equip', id, equipped: v }); touch();
    return { ok: true, id, equipped: v };
  }
  function itemsList() {
    return ITEM_DEFS.map((d) => ({ ...d, owned: itemOwned(d.id), equipped: itemEquipped(d.id) }));
  }
  const nitroMul = () => (itemEquipped('nitro_overdrive') ? V410_RULES.NITRO_OVERDRIVE_MUL : 1);
  const detectRadiusMul = () => (itemEquipped('stealth_muffler') ? V410_RULES.STEALTH_RADIUS_MUL : 1);
  const wantedEscapeMul = () => (itemEquipped('disguise_plate') ? V410_RULES.WANTED_ESCAPE_MUL : 1);
  const hasScanner = () => itemEquipped('police_scanner');
  const detectRadiusM = () => r4(V410_RULES.BASE_DETECT_RADIUS_M * detectRadiusMul());
  const wantedEscapeSec = () => r4(V410_RULES.BASE_WANTED_ESCAPE_SEC * wantedEscapeMul());
  function itemValue() { let v = 0; for (const id of ITEM_IDS) if (itemOwned(id)) v += itemDef(id).price; return v; }

  // ---------------- ② hideout ----------------
  function eraseRecord(ms) {
    const t = num(ms, now());
    const cost = V410_RULES.HIDEOUT_ERASE_COST;
    if (coins() < cost) return { ok: false, reason: 'insufficient_coins', need: cost, coins: coins() };
    spend(cost);
    S.hideout.erases += 1; S.hideout.spent += cost; S.stats.spent += cost;
    const heatBefore = S.heat; S.heat = 0;
    emit({ type: 'hideout_erase', cost, heatBefore, t }); touch();
    return { ok: true, cost, coins: coins(), erases: S.hideout.erases, heatBefore };
  }
  function disableCams(ms) {
    const t = num(ms, now());
    const cost = V410_RULES.HIDEOUT_CAM_DISABLE_COST;
    if (coins() < cost) return { ok: false, reason: 'insufficient_coins', need: cost, coins: coins() };
    spend(cost);
    S.hideout.camDisables += 1; S.hideout.spent += cost; S.stats.spent += cost;
    S.hideout.camsDisabledUntil = t + V410_RULES.CAM_DISABLE_MS;
    emit({ type: 'hideout_cams', cost, until: S.hideout.camsDisabledUntil, t }); touch();
    return { ok: true, cost, until: S.hideout.camsDisabledUntil, ms: V410_RULES.CAM_DISABLE_MS, coins: coins() };
  }
  function camsDisabled(ms) { return num(ms, now()) < num(S.hideout.camsDisabledUntil, 0); }
  function camsDisableRemainMs(ms) { return Math.max(0, num(S.hideout.camsDisabledUntil, 0) - num(ms, now())); }

  // ---------------- ③ number-plate swap & 3 s emergency disguise paint ----------------
  function swapDisguise(currentPlate, originalEquippedId, ms) {
    const t = num(ms, now());
    const last = num(S.disguise.lastAt, 0);
    if (last > 0 && t - last < V410_RULES.DISGUISE_CD_MS) return { ok: false, reason: 'cooldown', remainMs: V410_RULES.DISGUISE_CD_MS - (t - last) };
    const n = S.disguise.count + 1;
    let plate = fakePlateFor(n);
    if (plate === currentPlate) plate = fakePlateFor(n + 7);
    const paint = DISGUISE_PAINTS[(n - 1) % DISGUISE_PAINTS.length];
    if (!S.disguise.active) {
      S.disguise.active = true;
      S.disguise.original = sanitizeText(currentPlate, 14) || null;
      S.disguise.originalEquippedId = originalEquippedId ? sanitizeText(originalEquippedId, 48) : null;
    }
    S.disguise.count = n; S.disguise.swaps += 1; S.disguise.lastAt = t;
    S.disguise.plate = plate; S.disguise.paintId = paint.id; S.disguise.paintCount += 1;
    emit({ type: 'disguise_swap', count: n, plate, paintId: paint.id, t }); touch();
    return { ok: true, count: n, plate, paintId: paint.id, paintHex: paint.hex, paintName: paint.name, wantedDrop: V410_RULES.DISGUISE_WANTED_DROP, swapped: true };
  }
  function noteDisguiseDrop(n = 1) { S.disguise.drops += n; S.updatedAt = now(); persist(); return S.disguise.drops; }
  function restorePlate(ms) {
    if (!S.disguise.active) return { ok: false, reason: 'not_active' };
    const back = S.disguise.original || '12가 3456';
    const eqId = S.disguise.originalEquippedId || null;
    S.disguise.active = false; S.disguise.plate = null; S.disguise.paintId = null;
    emit({ type: 'disguise_restore', plate: back, t: num(ms, now()) }); touch();
    return { ok: true, plate: back, originalEquippedId: eqId };
  }
  function disguiseCooldownRemainMs(ms) { const t = num(ms, now()); return Math.max(0, V410_RULES.DISGUISE_CD_MS - (t - num(S.disguise.lastAt, 0))); }

  // ---------------- ④ smuggling run ----------------
  const routeById = (id) => routes.find((r) => r.id === id) || null;
  function smuggleView(ms) {
    const a = S.smuggle.active;
    const r = a ? routeById(a.id) : null;
    return {
      active: a ? { ...a, route: r } : null,
      routes: routes.map((x) => ({ ...x, timeMin: Math.round(x.timeSec / 60 * 10) / 10 })),
      stats: { ...S.smuggle.stats }, best: clone(S.smuggle.best), last: clone(S.smuggle.last),
    };
  }
  function startSmuggle(routeId, ms) {
    if (S.smuggle.active) return { ok: false, reason: 'already_active', active: clone(S.smuggle.active) };
    const r = routeById(routeId); if (!r) return { ok: false, reason: 'unknown_route' };
    S.smuggle.active = { id: r.id, name: r.name, fromS: r.fromS, toS: r.toS, toName: r.toName, cargo: r.cargo, timeLeft: r.timeSec, timeSec: r.timeSec, reward: r.reward, fine: r.fine, startedAt: num(ms, now()), damage: 0 };
    S.smuggle.stats.runs += 1;
    emit({ type: 'smuggle_start', id: r.id, name: r.name }); touch();
    return { ok: true, active: clone(S.smuggle.active) };
  }
  function tickSmuggle(dt) {
    const a = S.smuggle.active; if (!a) return { active: false };
    a.timeLeft = Math.max(0, a.timeLeft - Math.max(0, num(dt, 0)));
    return { active: true, timeLeft: a.timeLeft, expired: a.timeLeft <= 0 };
  }
  function damageCargo(amount, reason, ms) {
    const a = S.smuggle.active; if (!a) return { ok: false, reason: 'no_mission' };
    const dmg = Math.max(0, Math.round(num(amount, 0)));
    a.cargo = Math.max(0, a.cargo - dmg); a.damage += dmg;
    S.smuggle.stats.cargoDamaged += dmg;
    emit({ type: 'smuggle_damage', amount: dmg, reason: reason || '', cargo: a.cargo, t: num(ms, now()) });
    touch();
    return { ok: true, cargo: a.cargo, damage: dmg, busted: a.cargo <= 0, reason: reason || '' };
  }
  function completeSmuggle(ms) {
    const a = S.smuggle.active; if (!a) return { ok: false, reason: 'no_mission' };
    const r = routeById(a.id);
    const reward = r ? r.reward : a.reward;
    earn(reward);
    S.smuggle.stats.success += 1; S.smuggle.stats.earned += reward;
    const rec = { route: a.id, name: a.name, reward, cargo: a.cargo, cargoPct: Math.round((a.cargo / (r ? r.cargo : 100)) * 100), timeLeft: +a.timeLeft.toFixed(1), t: num(ms, now()) };
    S.smuggle.best = rec; S.smuggle.last = { type: 'smuggle_success', ...rec };
    S.smuggle.active = null;
    emit({ type: 'smuggle_complete', ...rec }); touch();
    return { ok: true, reward, coins: coins(), record: rec };
  }
  function failSmuggle(reason, wantedStars, ms) {
    const a = S.smuggle.active; if (!a) return { ok: false, reason: 'no_mission' };
    const r = routeById(a.id);
    const full = r ? r.fine : a.fine;
    const fine = reason === 'timeout' || reason === 'abort' ? Math.max(1000000, Math.round(full / 2)) : full;
    const paid = Math.min(coins(), fine);
    if (paid > 0) spend(paid);
    S.smuggle.stats.failed += 1; S.smuggle.stats.fines += paid; S.stats.fines += paid;
    const impound = reason !== 'abort' && Math.round(num(wantedStars, 0)) >= V410_RULES.SMUGGLE_IMPOUND_WANTED;
    const rec = { route: a.id, name: a.name, reason: reason || 'timeout', fine, paid, cargo: a.cargo, wanted: Math.round(num(wantedStars, 0)), impound, t: num(ms, now()) };
    S.smuggle.last = { type: 'smuggle_failed', ...rec };
    S.smuggle.active = null;
    emit({ type: 'smuggle_failed', ...rec }); touch();
    return { ok: true, ...rec, coins: coins() };
  }

  // ---------------- ⑤ chop shop ----------------
  function chopList(ms) {
    const t = num(ms, now());
    return CHOP_DEFS.map((def) => {
      const r = S.chop.cars[def.id] || { at: 0, count: 0 };
      const remain = r.at ? Math.max(0, V410_RULES.CHOP_COOLDOWN_MS - (t - r.at)) : 0;
      return { ...def, recoveredCount: r.count || 0, at: r.at || 0, ready: !(remain > 0), cooldownRemainMs: remain };
    });
  }
  function chopReady(id, ms) { const l = chopList(ms).find((c) => c.id === id); return !!(l && l.ready); }
  function recoverChop(id, ms) {
    const def = chopDef(id); if (!def) return { ok: false, reason: 'unknown' };
    const t = num(ms, now());
    const r = S.chop.cars[id] || { at: 0, count: 0 };
    const remain = r.at ? Math.max(0, V410_RULES.CHOP_COOLDOWN_MS - (t - r.at)) : 0;
    if (remain > 0) return { ok: false, reason: 'cooldown', remainMs: remain };
    S.chop.cars[id] = { at: t, count: (r.count || 0) + 1 };
    S.chop.pending.push({ carId: id, value: def.value, at: t });
    S.chop.stats.recovered += 1;
    emit({ type: 'chop_recovered', id, name: def.name, value: def.value }); touch();
    return { ok: true, id, name: def.name, value: def.value, pendingCount: S.chop.pending.length, pendingTotal: chopPendingTotal(), count: S.chop.cars[id].count };
  }
  function chopPendingTotal() { return S.chop.pending.reduce((a, p) => a + num(p.value, 0), 0); }
  function sellChopParts(ms) {
    const n = S.chop.pending.length; if (!n) return { ok: false, reason: 'empty', total: 0, coins: coins() };
    const total = chopPendingTotal();
    S.chop.pending = []; S.chop.stats.sold += n; S.chop.stats.earned += total;
    earn(total);
    emit({ type: 'chop_sold', count: n, total, t: num(ms, now()) }); touch();
    return { ok: true, count: n, total, coins: coins() };
  }

  // ---------------- ⑥ hidden stage 3 tuning ----------------
  function stage3Owned(id) { return S.stage3.owned[id] === true; }
  function stage3EquippedIds(carId) { const l = S.stage3.equipped[carId]; return Array.isArray(l) ? l.slice() : []; }
  function stage3List(carId) {
    const eq = carId ? stage3EquippedIds(carId) : [];
    return STAGE3_PARTS.map((d) => ({ ...d, slotName: STAGE3_SLOT_NAMES[d.slot], owned: stage3Owned(d.id), equipped: eq.includes(d.id) }));
  }
  function buyStage3(id, ms) {
    const def = stage3Def(id); if (!def) return { ok: false, reason: 'unknown_part' };
    if (!isNight()) return { ok: false, reason: 'not_night' };
    if (stage3Owned(id)) return { ok: false, reason: 'already_owned' };
    if (coins() < def.price) return { ok: false, reason: 'insufficient_coins', need: def.price, coins: coins() };
    spend(def.price);
    S.stage3.owned[id] = true; S.stage3.stats.unlocked += 1; S.stage3.stats.spent += def.price; S.stats.spent += def.price;
    if (!S.stage3.unlockedAt) S.stage3.unlockedAt = num(ms, now());
    emit({ type: 'stage3_unlocked', id, name: def.name, price: def.price }); touch();
    return { ok: true, id, name: def.name, price: def.price, coins: coins() };
  }
  function equipStage3(id, carId, on, ms) {
    const def = stage3Def(id); if (!def) return { ok: false, reason: 'unknown_part' };
    if (!carId) return { ok: false, reason: 'no_car' };
    if (!stage3Owned(id)) return { ok: false, reason: 'not_owned' };
    let list = stage3EquippedIds(carId);
    const v = on !== false;
    if (v) {
      list = list.filter((pid) => { const pd = stage3Def(pid); return pd && pd.slot !== def.slot; });
      if (!list.includes(id)) list.push(id);
    } else list = list.filter((pid) => pid !== id);
    if (list.length) S.stage3.equipped[carId] = list; else delete S.stage3.equipped[carId];
    S.stage3.stats.toggles += 1;
    emit({ type: 'stage3_equip', id, carId, equipped: v, list: list.slice(), t: num(ms, now()) }); touch();
    return { ok: true, id, carId, equipped: v, list: list.slice() };
  }
  function stage3Stats(carId) {
    const ids = stage3EquippedIds(carId).filter((id) => stage3Owned(id) && stage3Def(id));
    const raw = { top: 1, accel: 1, grip: 1, weight: 1, brake: 1 };
    for (const id of ids) { const d = stage3Def(id); for (const k of Object.keys(raw)) raw[k] *= num(d.mods[k], 1); }
    const w = raw.weight;
    const eff = { top: r4(raw.top), accel: r4(raw.accel / Math.pow(w, 0.75)), grip: r4(raw.grip * Math.pow(Math.max(0.85, w), 0.10)), weight: r4(w), brake: r4(raw.brake / Math.pow(w, 0.5)) };
    return { carId: carId || null, parts: ids, count: ids.length, effective: eff, key: ids.join(',') };
  }
  function stage3Value() { let v = 0; for (const id of STAGE3_IDS) if (stage3Owned(id)) v += stage3Def(id).price; return v; }

  // ---------------- ⑦ underground vault (laser grid) ----------------
  function vaultCooldownRemainMs(ms) { return Math.max(0, num(S.vault.cooldownUntil, 0) - num(ms, now())); }
  function vaultReady(ms) { return vaultCooldownRemainMs(ms) <= 0; }
  function startVaultRun(ms) {
    const t = num(ms, now());
    const remain = vaultCooldownRemainMs(t);
    if (remain > 0) return { ok: false, reason: 'cooldown', remainMs: remain };
    S.vault.runs += 1; S.vault.cooldownUntil = 0;
    emit({ type: 'vault_start', run: S.vault.runs, t }); touch();
    return { ok: true, run: S.vault.runs };
  }
  function finishVault(success, alarms, ms) {
    const t = num(ms, now());
    const al = clamp(Math.round(num(alarms, 0)), 0, V410_RULES.VAULT_MAX_ALARMS);
    S.vault.alarmsTotal += al;
    if (success) {
      const reward = Math.max(0, V410_RULES.VAULT_REWARD - V410_RULES.VAULT_ALARM_PENALTY * al);
      earn(reward);
      S.vault.success += 1; S.vault.earned += reward;
      if (!S.vault.best || reward > S.vault.best) S.vault.best = reward;
      S.vault.cooldownUntil = t + V410_RULES.VAULT_COOLDOWN_MS;
      const rec = { type: 'vault_success', reward, alarms: al, t }; S.vault.last = rec;
      emit(rec); touch();
      return { ok: true, success: true, reward, alarms: al, coins: coins(), cooldownMs: V410_RULES.VAULT_COOLDOWN_MS };
    }
    const fine = Math.min(coins(), V410_RULES.VAULT_CAUGHT_FINE);
    if (fine > 0) spend(fine);
    S.vault.caught += 1; S.vault.fines += fine; S.stats.fines += fine;
    S.vault.cooldownUntil = t + V410_RULES.VAULT_CAUGHT_COOLDOWN_MS;
    const rec = { type: 'vault_caught', fine, paid: fine, alarms: al, t }; S.vault.last = rec;
    emit(rec); touch();
    return { ok: true, success: false, fine, paid: fine, alarms: al, coins: coins(), cooldownMs: V410_RULES.VAULT_CAUGHT_COOLDOWN_MS };
  }
  function abortVault(ms) {
    const t = num(ms, now());
    S.vault.cooldownUntil = t + V410_RULES.VAULT_ABORT_COOLDOWN_MS;
    S.vault.last = { type: 'vault_aborted', t }; touch();
    return { ok: true, cooldownMs: V410_RULES.VAULT_ABORT_COOLDOWN_MS };
  }

  // ---------------- ⑧ police impound lot ----------------
  function impoundActive() { return !!S.impound.active; }
  function impoundCar(carId, carName, reason, ms) {
    if (S.impound.active) return { ok: false, reason: 'already_impounded', carId: S.impound.carId };
    if (!carId) return { ok: false, reason: 'no_car' };
    const t = num(ms, now());
    S.impound.active = true; S.impound.carId = String(carId); S.impound.carName = sanitizeText(carName || carId, 48);
    S.impound.fee = V410_RULES.IMPOUND_FEE; S.impound.since = t; S.impound.reason = sanitizeText(reason || 'smuggling', 48); S.impound.count += 1;
    emit({ type: 'impound', carId, carName: S.impound.carName, reason: S.impound.reason, fee: S.impound.fee, t }); touch();
    return { ok: true, fee: S.impound.fee, count: S.impound.count };
  }
  function payImpound(ms) {
    if (!S.impound.active) return { ok: false, reason: 'not_impounded' };
    const fee = S.impound.fee;
    if (coins() < fee) return { ok: false, reason: 'insufficient_coins', need: fee, coins: coins() };
    spend(fee);
    S.impound.active = false; S.impound.paidCount += 1; S.impound.spent += fee; S.impound.carId = null; S.impound.carName = '';
    S.impound.last = { type: 'impound_paid', fee, t: num(ms, now()) };
    emit({ type: 'impound_paid', fee }); touch();
    return { ok: true, paid: fee, coins: coins(), paidCount: S.impound.paidCount };
  }
  function releaseImpoundBySneak(ms) {
    if (!S.impound.active) return { ok: false, reason: 'not_impounded' };
    S.impound.active = false; S.impound.rescueCount += 1; S.impound.carId = null; S.impound.carName = '';
    S.impound.last = { type: 'impound_rescued', t: num(ms, now()) };
    emit({ type: 'impound_rescued', rescueCount: S.impound.rescueCount }); touch();
    return { ok: true, rescueCount: S.impound.rescueCount };
  }
  function noteImpoundSneakFail(ms) {
    S.impound.sneakFail += 1; S.impound.last = { type: 'impound_sneak_fail', t: num(ms, now()) }; touch();
    return { ok: true, sneakFail: S.impound.sneakFail };
  }
  function impoundView() { return clone(S.impound); }

  // ---------------- ⑨ informant · blacklist (local AI rival targets only) ----------------
  function bountyList(ms) {
    const t = num(ms, now());
    return BOUNTY_TARGETS.map((d) => {
      const r = S.bounty.targets[d.id] || { caught: 0, failed: 0, cooldownUntil: 0 };
      const remain = Math.max(0, num(r.cooldownUntil, 0) - t);
      return { ...d, caught: r.caught || 0, failed: r.failed || 0, cooldownRemainMs: remain, ready: remain <= 0 };
    });
  }
  function acceptBounty(id, ms) {
    const def = bountyDef(id); if (!def) return { ok: false, reason: 'unknown_target' };
    const t = num(ms, now());
    const r = S.bounty.targets[id] || { caught: 0, failed: 0, cooldownUntil: 0 };
    const remain = Math.max(0, num(r.cooldownUntil, 0) - t);
    if (remain > 0) return { ok: false, reason: 'cooldown', remainMs: remain };
    S.bounty.accepted += 1;
    emit({ type: 'bounty_accept', id, name: def.name }); touch();
    return { ok: true, target: { ...def }, accepted: S.bounty.accepted };
  }
  function endBounty(id, success, ms) {
    const def = bountyDef(id); if (!def) return { ok: false, reason: 'unknown_target' };
    const t = num(ms, now());
    const r = S.bounty.targets[id] || { caught: 0, failed: 0, cooldownUntil: 0 };
    let reward = 0;
    if (success) { reward = def.bounty; earn(reward); S.bounty.caught += 1; S.bounty.earned += reward; r.caught = (r.caught || 0) + 1; r.cooldownUntil = t + V410_RULES.BOUNTY_COOLDOWN_MS; }
    else { S.bounty.failed += 1; r.failed = (r.failed || 0) + 1; r.cooldownUntil = t + V410_RULES.BOUNTY_FAIL_COOLDOWN_MS; }
    S.bounty.targets[id] = r;
    const rec = { type: success ? 'bounty_caught' : 'bounty_failed', id, name: def.name, reward, t };
    S.bounty.last = rec; emit(rec); touch();
    return { ok: true, success: !!success, reward, coins: coins(), cooldownMs: success ? V410_RULES.BOUNTY_COOLDOWN_MS : V410_RULES.BOUNTY_FAIL_COOLDOWN_MS };
  }

  // ---------------- ⑩ heat / wanted hook / assets ----------------
  function recordWanted(n) {
    const k = Math.max(0, Math.round(num(n, 0)));
    if (k <= 0) return S.heat;
    S.heat += k; S.stats.wantedEvents += 1; S.updatedAt = now(); persist();
    return S.heat;
  }
  function assetsV410() {
    const hiddenParts = stage3Value();
    const items = itemValue();
    return { hiddenParts, items, total: hiddenParts + items };
  }

  function snapshot(ms) {
    const t = ms == null ? now() : ms;
    return {
      items: { list: itemsList(), owned: { ...S.items.owned }, equipped: { ...S.items.equipped }, spent: S.items.spent,
        effects: { nitroMul: nitroMul(), detectRadiusMul: detectRadiusMul(), detectRadiusM: detectRadiusM(), wantedEscapeMul: wantedEscapeMul(), wantedEscapeSec: wantedEscapeSec(), scanner: hasScanner() } },
      hideout: { ...clone(S.hideout), camsDisabled: camsDisabled(t), camsRemainMs: camsDisableRemainMs(t) },
      disguise: { ...clone(S.disguise), cooldownRemainMs: disguiseCooldownRemainMs(t) },
      smuggle: smuggleView(t),
      chop: { list: chopList(t), pending: clone(S.chop.pending), pendingTotal: chopPendingTotal(), stats: { ...S.chop.stats }, last: clone(S.chop.last) },
      stage3: { list: stage3List(null), owned: { ...S.stage3.owned }, equipped: clone(S.stage3.equipped), stats: { ...S.stage3.stats }, value: stage3Value(), night: !!isNight() },
      vault: { ...clone(S.vault), ready: vaultReady(t), cooldownRemainMs: vaultCooldownRemainMs(t) },
      impound: impoundView(),
      bounty: { list: bountyList(t), honestLabel: BOUNTY_HONEST_LABEL, accepted: S.bounty.accepted, caught: S.bounty.caught, failed: S.bounty.failed, earned: S.bounty.earned, last: clone(S.bounty.last) },
      heat: S.heat, stats: { ...S.stats }, assets: assetsV410(), updatedAt: S.updatedAt,
    };
  }

  return {
    save: S, now, routes,
    // items
    buyItem, setItemEquipped, itemsList, itemOwned, itemEquipped, nitroMul, detectRadiusMul, wantedEscapeMul, hasScanner, detectRadiusM, wantedEscapeSec, itemValue,
    // hideout
    eraseRecord, disableCams, camsDisabled, camsDisableRemainMs,
    // disguise
    swapDisguise, noteDisguiseDrop, restorePlate, disguiseCooldownRemainMs,
    // smuggling
    startSmuggle, tickSmuggle, damageCargo, completeSmuggle, failSmuggle, smuggleView, routeById,
    // chop
    chopList, chopReady, recoverChop, sellChopParts, chopPendingTotal,
    // stage3
    stage3List, buyStage3, equipStage3, stage3Stats, stage3Owned, stage3Value, stage3EquippedIds,
    // vault
    vaultReady, vaultCooldownRemainMs, startVaultRun, finishVault, abortVault,
    // impound
    impoundActive, impoundCar, payImpound, releaseImpoundBySneak, noteImpoundSneakFail, impoundView,
    // bounty
    bountyList, acceptBounty, endBounty,
    // heat / assets / snapshot
    recordWanted, assetsV410, snapshot, events: () => events.slice(),
  };
}
