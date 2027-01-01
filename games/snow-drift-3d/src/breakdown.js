// SNOW DRIFT 3D — V4.6 「차량 고장 · 방전 & 견인 콜」 pure state machine (no three.js / DOM dependency).
//
//   · Breakdown triggers (real car stop):
//       - fuel   : tank empty (fuel ≤ 0.5 %)                         → engine stalls, car coasts to rest
//       - hull    : engine damaged to the limit (health ≤ 5 %)        → engine stalls
//       - overheat: a damaged engine (< 40 %) held at high load       → engineTemp climbs 0→100 → stalls; cools when idling
//   · While broken down: hazard lights blink, a 3D safety triangle is placed behind the car, the tow HUD opens.
//   · Tow call — honest two modes:
//       - offline → `로컬 긴급 출동` (no fake players): pay the tow fee, emergency crew repairs + tows to the workshop
//       - online  → server protocol `tow_call` / `tow_accept`: a REAL player in the room accepts the call
//                   (if nobody accepts within the accept window → honest fallback to the local crew)
//   · After the tow: health 100 % · fuel ≥ 40 % · engineTemp 0 · car placed in the safe zone at the tuning garage.

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const r2 = (v) => Math.round(v * 100) / 100;

export const BREAKDOWN = Object.freeze({
  hullThreshold: 5,
  fuelThreshold: 0.5,
  overheat: { max: 100, heatRate: 18, coolRate: 12, minHealth: 40, minThrottle: 0.55, minKmh: 50 },
  reasons: Object.freeze({
    fuel: { id: 'fuel', label: '연료 소진', en: 'OUT OF FUEL', hint: '기름이 떨어져 시동이 꺼졌습니다.' },
    hull: { id: 'hull', label: '엔진 손상', en: 'ENGINE FAILURE', hint: '엔진 내구도가 한계라 시동이 걸리지 않습니다.' },
    overheat: { id: 'overheat', label: '엔진 과열', en: 'OVERHEAT', hint: '손상된 엔진을 고회전으로 몰아 과열됐습니다.' },
  }),
  tow: Object.freeze({
    base: 90000, fuelSurcharge: 30000, perMissingHullPct: 900, min: 80000,
    localLabel: '로컬 긴급 출동', onlineLabel: '온라인 견인 요청', acceptWindowMs: 12000,
    repairFuelPct: 40, repairHealth: 100,
    rewardAccept: 60000,          // won an online helper earns for accepting a real tow call
    garage: { name: '정비소 · 튜닝샵', en: 'TUNING GARAGE' },
  }),
});

// The tuning garage civic slot lives at city chunk 61 offset 110 (world30 layout) on the left side (-1).
// The towed car is parked on the kerb-side lane right in front of the garage door (safe zone, 0 speed).
export const TOW_DEST = Object.freeze({ s: 61 * 400 + 110, lat: -4.6, side: -1 });

export const reasonInfo = (id) => BREAKDOWN.reasons[id] || BREAKDOWN.reasons.hull;

// Tow quote — deterministic from the breakdown reason and the real car state.
export function quoteTow(reason, car = {}) {
  const health = clamp(Number(car.health != null ? car.health : 100), 0, 100);
  const k = Number(car.kmh != null ? car.kmh : 0) || 0;
  const missing = 100 - health;
  let cost = BREAKDOWN.tow.base + missing * BREAKDOWN.tow.perMissingHullPct;
  if (reason === 'fuel') cost += BREAKDOWN.tow.fuelSurcharge;
  if (reason === 'overheat') cost += Math.round(20000 + k * 150);
  cost = Math.max(BREAKDOWN.tow.min, Math.round(cost));
  const info = reasonInfo(reason);
  return {
    reason, reasonLabel: info.label, cost,
    dispatch: BREAKDOWN.tow.localLabel, dispatchOnline: BREAKDOWN.tow.onlineLabel,
    includes: `수리 (내구도 ${Math.round(health)}% → 100%) · 연료 ${BREAKDOWN.tow.repairFuelPct}% 보충 · ${BREAKDOWN.tow.garage.name} 안전 구역 견인`,
  };
}

export function createBreakdownState() {
  return {
    active: false, reason: null, sinceT: 0, engineTemp: 0,
    call: null,               // { id, mode: 'local' | 'online', at, status, helper }
    resolved: null,           // last resolution record
    hazardsOn: false, triangle: false,
    count: 0, overheatPeak: 0,
  };
}

// Step the breakdown machine. Returns { events } — events: { type:'breakdown', reason } | { type:'cooled' } etc.
// inp: { t, driving, health, fuel, throttle, kmh, gear }
export function stepBreakdown(st, dt, inp = {}) {
  const events = [];
  if (st.active) { st.sinceT += dt; return { events }; }
  const oh = BREAKDOWN.overheat;
  const driving = !!inp.driving;
  const health = Number(inp.health) || 0;
  const kmh = Math.abs(Number(inp.kmh) || 0);
  const throttle = clamp(Number(inp.throttle) || 0, 0, 1);
  // 1) engine heat model (real state, only while driving in D with a damaged engine)
  const hot = driving && inp.gear === 'D' && health < oh.minHealth && throttle >= oh.minThrottle && kmh >= oh.minKmh;
  if (hot) st.engineTemp = Math.min(oh.max, st.engineTemp + oh.heatRate * dt * (0.55 + 0.45 * throttle));
  else st.engineTemp = Math.max(0, st.engineTemp - oh.coolRate * dt * (driving && kmh > 10 ? 0.45 : 1));
  st.overheatPeak = Math.max(st.overheatPeak, st.engineTemp);
  if (!driving) return { events };
  // 2) triggers
  let reason = null;
  if (health <= BREAKDOWN.hullThreshold) reason = 'hull';
  else if ((Number(inp.fuel) || 0) <= BREAKDOWN.fuelThreshold) reason = 'fuel';
  else if (st.engineTemp >= oh.max) reason = 'overheat';
  if (reason) {
    st.active = true; st.reason = reason; st.sinceT = 0; st.hazardsOn = true; st.triangle = true; st.count += 1;
    st.call = null;
    events.push({ type: 'breakdown', reason });
  }
  return { events };
}

// Start a tow call (offline: instant local dispatch; online: waits for a real player to accept).
export function startTowCall(st, { online = false, t = 0, id = null } = {}) {
  if (!st.active) return { ok: false, reason: 'not_broken' };
  if (st.call) return { ok: false, reason: 'already_called', call: st.call };
  st.call = { id: id || ('local-' + Math.round(t * 1000)), mode: online ? 'online' : 'local', at: t, status: online ? 'pending' : 'dispatched', helper: null };
  return { ok: true, call: { ...st.call } };
}

// A real online player accepted the call (server `tow_accept`).
export function acceptTowCall(st, { callId = null, helper = null, t = 0 } = {}) {
  const c = st.call;
  if (!c || c.status !== 'pending') return { ok: false, reason: 'no_pending' };
  if (callId && c.id && callId !== c.id) return { ok: false, reason: 'call_mismatch' };
  c.status = 'accepted'; c.helper = helper || '온라인 드라이버'; c.acceptedAt = t;
  return { ok: true, helper: c.helper };
}

// Pending online call waited longer than the accept window → honest fallback to the local crew.
export function expireTowCall(st, { t = 0, windowMs = BREAKDOWN.tow.acceptWindowMs } = {}) {
  const c = st.call;
  if (!c || c.status !== 'pending') return { ok: false };
  if (t - c.at < windowMs) return { ok: false, waited: r2(t - c.at) };
  c.status = 'expired'; c.mode = 'local'; c.fallback = true;
  return { ok: true, waited: r2(t - c.at) };
}

// Complete the tow: repairs the car and returns the payload the game applies to the real state.
export function completeTow(st, { cost = 0, helper = null, t = 0, by = 'local' } = {}) {
  if (!st.active) return { ok: false, reason: 'not_broken' };
  const rec = {
    reason: st.reason, reasonLabel: reasonInfo(st.reason).label, cost, by,
    helper: helper || null, mode: by === 'online' ? BREAKDOWN.tow.onlineLabel : BREAKDOWN.tow.localLabel,
    at: t, health: BREAKDOWN.tow.repairHealth, fuel: BREAKDOWN.tow.repairFuelPct,
    dest: { ...TOW_DEST, name: BREAKDOWN.tow.garage.name },
  };
  st.active = false; st.reason = null; st.sinceT = 0; st.engineTemp = 0; st.hazardsOn = false; st.triangle = false;
  st.call = null; st.resolved = rec;
  return { ok: true, record: rec };
}

// Wire messages (protocol payloads) — kept here so client + server tests share one shape.
export function towCallPayload({ reason, carId, s, lat }) {
  return { t: 'tow_call', reason, carId: String(carId || '').slice(0, 32), s: Math.round(Number(s) || 0), lat: Math.round((Number(lat) || 0) * 100) / 100 };
}
export function towAcceptPayload(callId) { return { t: 'tow_accept', callId: String(callId || '').slice(0, 24) }; }
