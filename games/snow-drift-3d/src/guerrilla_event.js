// SNOW DRIFT 3D — V4.7 「경매 · 이벤트 · 소셜」② 게릴라 번개 이벤트 (pure logic module — no three.js / DOM dependency).
//
// Real behaviour:
//   · Every 30 minutes on the clock (slot k = floor(now / 30 min)) a guerrilla event opens for 12 minutes at a random
//     world spot (s 0..30000 along the loop, lat on the road shoulder): one of three kinds —
//       treasure crate   (발광 3D 크레이트 + 수직 비콘)        → coins + a real tuning part + collector stamp
//       special wrap car (히든 스페셜 랩 차량, 실제 차체 3D)   → coins + special wrap unlock + stamp
//       night flash meet (야간 번개 모임 스팟: 조명 아치·콘)   → coins + stamp
//     The spot and kind are derived deterministically from the slot number, so a reload at the same slot re-spawns the
//     SAME event at the SAME place; a claimed slot never comes back.
//   · A dev/test trigger (trigger(typeId)) spawns an event immediately at the next deterministic spot — this is the
//     "테스트 버튼" used by the panel and the automated tests.
//   · Claiming needs real driving: the car must be within CLAIM_RADIUS_M of the spot and slower than MAX_CLAIM_KMH.
//     A claimed event can never be claimed twice (claimed id list); cooldown after a claim hides the next slot until it is due.
//   · All rewards land in the save (coins · tuningOwned[partId] · wrap list · stamps) and are persisted with the save.

export const GUERRILLA = Object.freeze({
  INTERVAL_MS: 30 * 60 * 1000,     // one event every 30 minutes, on the :00 / :30 boundary
  ACTIVE_MS: 12 * 60 * 1000,       // each event stays live for 12 minutes
  COOLDOWN_MS: 8 * 60 * 1000,      // after a claim, no scheduled event opens for 8 minutes
  CLAIM_RADIUS_M: 8.0,             // must drive up to the spot
  MAX_CLAIM_KMH: 14,               // and be (almost) stopped
  WORLD_LEN: 30000,
  MAX_LOG: 24,
});

export const GUERRILLA_TYPES = Object.freeze([
  Object.freeze({ id: 'crate', name: '보물상자', en: 'TREASURE CRATE', stamp: 'guerrilla_crate', stampName: '게릴라 보물상자', coins: 320000, part: 'sc_splitter', partName: '카본 프론트 스플리터 + 카나드', color: 0xffc14d, desc: '도로변에 떨어진 발광 크레이트 — 다가가 열면 원화와 실제 튜닝 부품이 나온다.' }),
  Object.freeze({ id: 'special_car', name: '히든 스페셜 랩 차량', en: 'HIDDEN SPECIAL WRAP', stamp: 'guerrilla_car', stampName: '히든 랩 차량 발견', coins: 450000, wrap: 'guerrilla_aurora', wrapName: '오로라 스페셜 랩', color: 0x6fe3ff, desc: '외딴 곳에 숨겨진 스페셜 랩 차량 — 발견하면 전용 랩과 스탬프를 얻는다.' }),
  Object.freeze({ id: 'night_meet', name: '야간 번개 모임 스팟', en: 'NIGHT FLASH MEET', stamp: 'guerrilla_meet', stampName: '야간 번개 모임 참가', coins: 260000, color: 0xb388ff, desc: '밤에만 켜지는 번개 모임 스팟 — 조명 아치 아래로 차를 세우면 참가 스탬프와 원화.' }),
]);
export const GUERRILLA_TYPE_IDS = Object.freeze(GUERRILLA_TYPES.map((t) => t.id));
export const GUERRILLA_STAMPS = Object.freeze(GUERRILLA_TYPES.map((t) => ({ id: t.stamp, name: t.stampName, type: t.id })));

const clone = (o) => (o == null ? null : JSON.parse(JSON.stringify(o)));
const num = (v, fb = 0) => { const n = Number(v); return Number.isFinite(n) ? n : fb; };
const int = (v, lo, hi, fb = lo) => { const n = Math.round(num(v, fb)); return Math.max(lo, Math.min(hi, n)); };
export function hash32(n) { let h = (n | 0) ^ 0x9E3779B9; h = Math.imul(h ^ (h >>> 16), 0x85EBCA6B); h = Math.imul(h ^ (h >>> 13), 0xC2B2AE35); h ^= h >>> 16; return h >>> 0; }
function rng32(seed) { let a = (seed >>> 0) || 1; return () => { a += 0x6D2B79F5; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function wrapDeltaS(a, b, L = GUERRILLA.WORLD_LEN) { let d = (a - b) % L; if (d > L / 2) d -= L; if (d < -L / 2) d += L; return d; }

export function defaultV47Guerrilla() {
  return { claimed: [], stamps: [], coins: 0, crates: 0, cars: 0, meets: 0, parts: [], wraps: [], last: null, trigger: null, triggerSeq: 0, log: [] };
}
export function migrateV47Guerrilla(raw) {
  const out = defaultV47Guerrilla();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  if (Array.isArray(raw.claimed)) out.claimed = [...new Set(raw.claimed.filter((x) => typeof x === 'string' && /^(slot|tri|tr):[\w-]{1,24}$/.test(x)))].slice(-120);
  out.stamps = Array.isArray(raw.stamps) ? [...new Set(raw.stamps.filter((x) => GUERRILLA_STAMPS.some((s) => s.id === x)))] : [];
  out.coins = int(raw.coins, 0, 1e9, 0);
  out.crates = int(raw.crates, 0, 1e6, 0); out.cars = int(raw.cars, 0, 1e6, 0); out.meets = int(raw.meets, 0, 1e6, 0);
  out.parts = Array.isArray(raw.parts) ? [...new Set(raw.parts.filter((x) => typeof x === 'string' && x.length <= 32))].slice(0, 40) : [];
  out.wraps = Array.isArray(raw.wraps) ? [...new Set(raw.wraps.filter((x) => typeof x === 'string' && x.length <= 32))].slice(0, 20) : [];
  out.last = raw.last && typeof raw.last === 'object' ? clone(raw.last) : null;
  out.triggerSeq = int(raw.triggerSeq, 0, 1e6, 0);
  out.log = Array.isArray(raw.log) ? raw.log.slice(-GUERRILLA.MAX_LOG).map((e) => (e && typeof e === 'object' ? clone(e) : null)).filter(Boolean) : [];
  if (raw.trigger && typeof raw.trigger === 'object' && GUERRILLA_TYPE_IDS.includes(raw.trigger.typeId)) {
    const t = raw.trigger;
    out.trigger = { id: String(t.id || 'tri1').slice(0, 24), typeId: t.typeId, s: ((num(t.s, 0) % GUERRILLA.WORLD_LEN) + GUERRILLA.WORLD_LEN) % GUERRILLA.WORLD_LEN, lat: Math.max(-12, Math.min(12, num(t.lat, 0))), at: num(t.at, 0), expiresAt: num(t.expiresAt, 0) };
  }
  return out;
}

/** deterministic event slot + spot for a scheduled slot number */
export function slotEvent(slot) {
  const rnd = rng32(hash32(slot * 2654435761 + 404));
  const type = GUERRILLA_TYPES[Math.floor(rnd() * GUERRILLA_TYPES.length) % GUERRILLA_TYPES.length];
  const s = Math.round(rnd() * (GUERRILLA.WORLD_LEN - 1));
  const side = rnd() < 0.5 ? 1 : -1;
  const lat = +(side * (3.4 + rnd() * 1.7)).toFixed(2);
  return { id: 'slot:' + slot, typeId: type.id, slot, s, lat, at: slot * GUERRILLA.INTERVAL_MS, expiresAt: slot * GUERRILLA.INTERVAL_MS + GUERRILLA.ACTIVE_MS, source: 'schedule' };
}

function typeById(id) { return GUERRILLA_TYPES.find((t) => t.id === id) || null; }

export function createGuerrillaSystem(opts = {}) {
  const save = opts.save || {};
  if (!save.v47) save.v47 = {};
  if (!save.v47.guerrilla) save.v47.guerrilla = defaultV47Guerrilla();
  const S = save.v47.guerrilla;
  const now = opts.now || (() => Date.now());
  const rng = opts.rng || Math.random;
  const persist = opts.persist || (() => {});
  const isClaimed = (id) => Array.isArray(S.claimed) && S.claimed.includes(id);

  /** the event that is live right now (manual trigger first, then the scheduled slot) or null */
  function activeEvent(nowMs) {
    const t = nowMs == null ? now() : nowMs;
    const tr = S.trigger;
    if (tr && t < tr.expiresAt && t >= tr.at - 500 && !isClaimed(tr.id)) {
      return { id: tr.id, typeId: tr.typeId, slot: null, s: tr.s, lat: tr.lat, at: tr.at, expiresAt: tr.expiresAt, source: 'trigger' };
    }
    // scheduled: skip if the last claim is still inside the cooldown window
    const lastAt = S.last && Number.isFinite(Number(S.last.claimedAt)) ? Number(S.last.claimedAt) : 0;
    const slot = Math.floor(t / GUERRILLA.INTERVAL_MS);
    const ev = slotEvent(slot);
    if (t < ev.at || t >= ev.expiresAt) return null;
    if (isClaimed(ev.id)) return null;
    if (lastAt && t - lastAt < GUERRILLA.COOLDOWN_MS) return null;
    return ev;
  }

  /** dev/test trigger — spawns the given kind (or random) right now at the next deterministic spot */
  function trigger(typeId, nowMs) {
    const t = nowMs == null ? now() : nowMs;
    const id = GUERRILLA_TYPE_IDS.includes(typeId) ? typeId : GUERRILLA_TYPE_IDS[Math.floor(rng() * GUERRILLA_TYPE_IDS.length) % GUERRILLA_TYPE_IDS.length];
    S.triggerSeq = (S.triggerSeq || 0) + 1;
    const rnd = rng32(hash32(S.triggerSeq * 7919 + Math.floor(t / 1000)));
    // first trigger sits a short drive ahead of the player when a reference position is given (opts.refS)
    let s; let lat;
    if (opts.refS && typeof opts.refS === 'function' && S.triggerSeq <= 1) {
      const base = ((opts.refS() % GUERRILLA.WORLD_LEN) + GUERRILLA.WORLD_LEN) % GUERRILLA.WORLD_LEN;
      s = Math.round((base + 120 + rnd() * 60) % GUERRILLA.WORLD_LEN); lat = +(Math.abs(rnd()) < 0.5 ? 3.8 : -3.8).toFixed(2);
    } else {
      s = Math.round(rnd() * (GUERRILLA.WORLD_LEN - 1)); lat = +((rnd() < 0.5 ? 1 : -1) * (3.4 + rnd() * 1.7)).toFixed(2);
    }
    S.trigger = { id: 'tri' + S.triggerSeq, typeId: id, s, lat, at: t, expiresAt: t + GUERRILLA.ACTIVE_MS };
    persist();
    return { ...S.trigger, source: 'trigger' };
  }

  function clearTrigger() { S.trigger = null; persist(); }

  /** can the player claim this event right now? (drive proximity + low speed + not claimed) */
  function canClaim(ev, ctx = {}) {
    if (!ev) return { ok: false, reason: 'no_event' };
    const t = ctx.now == null ? now() : ctx.now;
    if (t >= ev.expiresAt) return { ok: false, reason: 'expired' };
    if (isClaimed(ev.id)) return { ok: false, reason: 'already_claimed' };
    const s = Number(ctx.s); const lat = Number(ctx.lat); const kmh = Math.abs(Number(ctx.kmh));
    if (!Number.isFinite(s) || !Number.isFinite(lat)) return { ok: false, reason: 'no_position' };
    const ds = wrapDeltaS(s, ev.s), dl = lat - ev.lat;
    const dist = Math.hypot(ds, dl);
    if (dist > GUERRILLA.CLAIM_RADIUS_M) return { ok: false, reason: 'too_far', dist: +dist.toFixed(2), radius: GUERRILLA.CLAIM_RADIUS_M };
    if (!(kmh <= GUERRILLA.MAX_CLAIM_KMH)) return { ok: false, reason: 'too_fast', kmh: +kmh.toFixed(1), max: GUERRILLA.MAX_CLAIM_KMH };
    return { ok: true, dist: +dist.toFixed(2) };
  }

  /** claim: grants the real rewards into the save. Caller must have verified canClaim (this re-checks). */
  function claim(ev, ctx = {}) {
    const chk = canClaim(ev, ctx);
    if (!chk.ok) return { ok: false, reason: chk.reason, check: chk };
    const t = ctx.now == null ? now() : ctx.now;
    const type = typeById(ev.typeId) || GUERRILLA_TYPES[0];
    if (!isClaimed(ev.id)) S.claimed.push(ev.id); if (S.claimed.length > 120) S.claimed = S.claimed.slice(-120);
    const reward = { id: ev.id, typeId: type.id, typeName: type.name, coins: type.coins, part: null, wrap: null, stamp: null, coinsAdded: 0, claims: 0 };
    // coins → real wallet
    save.coins = Math.max(0, Math.floor(num(save.coins, 0))) + type.coins;
    if (save.stats && Number.isFinite(save.stats.earned)) save.stats.earned += type.coins;
    S.coins += type.coins; reward.coinsAdded = type.coins;
    // tuning part → real ownership (skip if already owned)
    if (type.part) {
      if (!save.tuningOwned) save.tuningOwned = {};
      if (save.tuningOwned[type.part] !== true) { save.tuningOwned[type.part] = true; S.parts.push(type.part); reward.part = { id: type.part, name: type.partName, new: true }; }
      else reward.part = { id: type.part, name: type.partName, new: false };
    }
    // wrap unlock
    if (type.wrap) {
      if (!S.wraps.includes(type.wrap)) { S.wraps.push(type.wrap); reward.wrap = { id: type.wrap, name: type.wrapName, new: true }; }
      else reward.wrap = { id: type.wrap, name: type.wrapName, new: false };
    }
    // collector stamp
    if (!S.stamps.includes(type.stamp)) { S.stamps.push(type.stamp); reward.stamp = { id: type.stamp, name: type.stampName, new: true }; }
    else reward.stamp = { id: type.stamp, name: type.stampName, new: false };
    if (type.id === 'crate') S.crates += 1; else if (type.id === 'special_car') S.cars += 1; else S.meets += 1;
    reward.claims = S.crates + S.cars + S.meets;
    const entry = { at: Math.round(t), typeId: type.id, typeName: type.name, coins: type.coins, id: ev.id, part: reward.part ? reward.part.id : null, stamp: reward.stamp ? reward.stamp.id : null, dist: chk.dist, source: ev.source || 'schedule' };
    S.last = { ...entry, claimedAt: t };
    S.log.push(entry); if (S.log.length > GUERRILLA.MAX_LOG) S.log = S.log.slice(-GUERRILLA.MAX_LOG);
    if (S.trigger && ev.source === 'trigger') S.trigger = null;
    persist();
    return { ok: true, reward, stampCount: S.stamps.length, totalClaims: reward.claims, log: S.log.slice(-6) };
  }

  /** upcoming scheduled slot info for the panel (ms until next event) */
  function nextSlotInfo(nowMs) {
    const t = nowMs == null ? now() : nowMs;
    const slot = Math.floor(t / GUERRILLA.INTERVAL_MS);
    const ev = slotEvent(slot);
    if (t >= ev.at && t < ev.expiresAt && !isClaimed(ev.id)) return { kind: 'live', at: ev.at, inMs: 0, endsInMs: ev.expiresAt - t, slot };
    const nxt = slotEvent(t < ev.at ? slot : slot + 1);
    return { kind: 'next', at: nxt.at, inMs: Math.max(0, nxt.at - t), endsInMs: GUERRILLA.ACTIVE_MS, slot: nxt.slot };
  }

  function snapshot(nowMs) {
    const t = nowMs == null ? now() : nowMs;
    return {
      active: activeEvent(t), next: nextSlotInfo(t), trigger: clone(S.trigger),
      stamps: S.stamps.slice(), stampList: GUERRILLA_STAMPS.map((s) => ({ ...s, got: S.stamps.includes(s.id) })),
      coins: S.coins, crates: S.crates, cars: S.cars, meets: S.meets, parts: S.parts.slice(), wraps: S.wraps.slice(),
      claims: S.claimed.length, last: clone(S.last), log: clone(S.log.slice(-6)), types: GUERRILLA_TYPES.map((x) => ({ ...x })),
      constants: { ...GUERRILLA },
    };
  }

  return { save: S, activeEvent, trigger, clearTrigger, canClaim, claim, nextSlotInfo, snapshot, slotEvent, types: GUERRILLA_TYPES, constants: GUERRILLA, _claimed: () => S.claimed.slice() };
}

export default { GUERRILLA, GUERRILLA_TYPES, GUERRILLA_STAMPS, defaultV47Guerrilla, migrateV47Guerrilla, createGuerrillaSystem, slotEvent, wrapDeltaS, hash32 };
