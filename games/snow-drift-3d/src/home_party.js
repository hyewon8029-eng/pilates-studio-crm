// SNOW DRIFT 3D — V4.7 「경매 · 이벤트 · 소셜」③ 내 집 멀티 홈 파티 (pure logic module — no three.js / DOM dependency).
//
// Real behaviour:
//   · The host opens a party INSIDE one of their owned 5-room homes (multiroom). A 6-character invite code is generated
//     and shared (invite text). State machine: closed → open → closed, with guests (real players only), kick, leave.
//   · Synchronised party state: TV channel (0..2), coffee machine brew count, terrace night-view lighting mood (3 kinds:
//     노을 · 네온 · 샴페인) and party BGM (라운지 · 시티팝 · 신스웨이브 · OFF). main.js applies every field to the real
//     3D interior (lights colours, TV texture, radio audio) and the state is persisted in the save
//     (localStorage `snowdrift3d.save.v1` → save.v47.party) AND — when a real multiplayer room is connected — broadcast
//     with the party_* protocol (party_open / party_join / party_kick / party_state / party_close).
//   · Offline the panel shows the honest label '로컬 홈 파티' and the guest list stays empty: no fake guests, ever.

export const PARTY_RULES = Object.freeze({
  CODE_LEN: 6,
  MAX_GUESTS: 8,
  MAX_CODE_TRIES: 32,
  ALPHABET: 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789',   // no 0/O/1/I ambiguity
});

export const PARTY_MOODS = Object.freeze([
  Object.freeze({ id: 'sunset', name: '노을', en: 'SUNSET', desc: '테라스 노을 — 앰버 · 코랄 조명', key: 0xffa25a, fill: 0xff5f3a, cove: 0xffb070, party: 0xff7a3c, emissive: 0xff6a3a, css: '#ff8a4a' }),
  Object.freeze({ id: 'neon', name: '네온', en: 'NEON', desc: '네온 나이트 — 바이올렛 · 시안 조명', key: 0x8f6bff, fill: 0x30d8ff, cove: 0x9a6cff, party: 0x7a4dff, emissive: 0x9a6cff, css: '#8f6bff' }),
  Object.freeze({ id: 'champagne', name: '샴페인', en: 'CHAMPAGNE', desc: '샴페인 룸 — 골드 · 크림 조명', key: 0xffdf9e, fill: 0xffc46b, cove: 0xffe3ad, party: 0xffcf7a, emissive: 0xffc46b, css: '#ffd68a' }),
]);
export const PARTY_MOOD_IDS = Object.freeze(PARTY_MOODS.map((m) => m.id));

export const PARTY_BGM = Object.freeze([
  Object.freeze({ id: 'lounge', name: '라운지', en: 'LOUNGE', radio: 'lofi' }),
  Object.freeze({ id: 'citypop', name: '시티팝', en: 'CITY POP', radio: 'citypop' }),
  Object.freeze({ id: 'synth', name: '신스웨이브', en: 'SYNTHWAVE', radio: 'synthwave' }),
  Object.freeze({ id: 'off', name: 'OFF', en: 'OFF', radio: 'off' }),
]);
export const PARTY_BGM_IDS = Object.freeze(PARTY_BGM.map((b) => b.id));
export const PARTY_TV_CHANNELS = Object.freeze(['드라이브 채널', '뉴스 채널', '시티 나이트 채널']);

const clone = (o) => (o == null ? null : JSON.parse(JSON.stringify(o)));
const num = (v, fb = 0) => { const n = Number(v); return Number.isFinite(n) ? n : fb; };
const int = (v, lo, hi, fb = lo) => { const n = Math.round(num(v, fb)); return Math.max(lo, Math.min(hi, n)); };

export function moodById(id) { return PARTY_MOODS.find((m) => m.id === id) || PARTY_MOODS[0]; }
export function bgmById(id) { return PARTY_BGM.find((b) => b.id === id) || PARTY_BGM[0]; }

export function defaultV47Party() {
  return {
    open: false, code: null, homeId: null, homeName: null, hostId: null, hostName: null,
    guests: [], mood: 'sunset', tvOn: true, tvCh: 0, bgm: 'lounge', coffee: 0, mode: 'local',
    opened: 0, closed: 0, kicked: 0, joined: 0, last: null, updatedAt: 0,
  };
}

export function migrateV47Party(raw) {
  const out = defaultV47Party();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  out.open = !!raw.open;
  out.code = typeof raw.code === 'string' && /^[A-Z0-9]{6}$/.test(raw.code) ? raw.code : null;
  if (!out.open) out.code = null;
  out.homeId = typeof raw.homeId === 'string' ? raw.homeId.slice(0, 24) : null;
  out.homeName = typeof raw.homeName === 'string' ? raw.homeName.slice(0, 48) : null;
  out.hostId = typeof raw.hostId === 'string' ? raw.hostId.slice(0, 40) : null;
  out.hostName = typeof raw.hostName === 'string' ? raw.hostName.slice(0, 24) : null;
  out.guests = Array.isArray(raw.guests) ? raw.guests.slice(0, PARTY_RULES.MAX_GUESTS).map((g) => ({ id: String((g && g.id) || '').slice(0, 40), name: String((g && g.name) || '게스트').slice(0, 24), joinedAt: num(g && g.joinedAt, 0) })).filter((g) => g.id) : [];
  out.mood = PARTY_MOOD_IDS.includes(raw.mood) ? raw.mood : 'sunset';
  out.tvOn = raw.tvOn !== false;
  out.tvCh = int(raw.tvCh, 0, PARTY_TV_CHANNELS.length - 1, 0);
  out.bgm = PARTY_BGM_IDS.includes(raw.bgm) ? raw.bgm : 'lounge';
  out.coffee = int(raw.coffee, 0, 9999, 0);
  out.mode = raw.mode === 'online' ? 'online' : 'local';
  out.opened = int(raw.opened, 0, 1e6, 0); out.closed = int(raw.closed, 0, 1e6, 0); out.kicked = int(raw.kicked, 0, 1e6, 0); out.joined = int(raw.joined, 0, 1e6, 0);
  out.last = raw.last && typeof raw.last === 'object' ? clone(raw.last) : null;
  out.updatedAt = num(raw.updatedAt, 0);
  return out;
}

export function validateCode(raw) {
  if (typeof raw !== 'string') return null;
  const c = raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  return c.length === PARTY_RULES.CODE_LEN ? c : null;
}

export function makePartyCode(rng = Math.random) {
  let out = '';
  for (let i = 0; i < PARTY_RULES.CODE_LEN; i += 1) out += PARTY_RULES.ALPHABET[Math.floor(rng() * PARTY_RULES.ALPHABET.length) % PARTY_RULES.ALPHABET.length];
  return out;
}

export function createPartySystem(opts = {}) {
  const save = opts.save || {};
  if (!save.v47) save.v47 = {};
  if (!save.v47.party) save.v47.party = defaultV47Party();
  const S = save.v47.party;
  const now = opts.now || (() => Date.now());
  const rng = opts.rng || Math.random;
  const persist = opts.persist || (() => {});
  const onSend = opts.onSend || null;        // (t, payload) => bool — online protocol sender
  const isOnline = opts.isOnline || (() => false);
  const getSelfId = opts.getSelfId || (() => 'me');
  const getSelfName = opts.getSelfName || (() => '호스트');
  const events = [];

  function emit(ev) { ev.t = ev.t || now(); events.push(ev); if (events.length > 50) events.shift(); S.last = ev; }
  function touch() { S.updatedAt = now(); persist(); }
  function onlineNow() { try { return !!isOnline(); } catch { return false; } }

  function stateMsg() {
    return { mood: S.mood, tvOn: !!S.tvOn, tvCh: S.tvCh, bgm: S.bgm, coffee: S.coffee, guests: S.guests.map((g) => ({ id: g.id, name: g.name })) };
  }

  /** open a party in an owned multi-room home. opts: { homeId, homeName, owned, multiroom } */
  function open(o = {}) {
    if (S.open) return { ok: false, reason: 'already_open' };
    if (!o.owned) return { ok: false, reason: 'not_owned' };
    if (!o.multiroom) return { ok: false, reason: 'not_multiroom' };
    if (!o.homeId) return { ok: false, reason: 'no_home' };
    const online = onlineNow() && typeof onSend === 'function';
    let code = null;
    if (online) code = makePartyCode(rng);
    else code = makePartyCode(rng);
    S.open = true; S.code = code; S.homeId = String(o.homeId).slice(0, 24); S.homeName = String(o.homeName || o.homeId).slice(0, 48);
    S.hostId = online ? (getSelfId() || 'me') : 'me'; S.hostName = String(getSelfName() || '호스트').slice(0, 24);
    S.guests = []; S.mood = PARTY_MOOD_IDS.includes(o.mood) ? o.mood : 'sunset'; S.tvOn = true; S.tvCh = 0; S.bgm = 'lounge'; S.coffee = 0;
    S.mode = online ? 'online' : 'local'; S.opened += 1;
    emit({ type: 'open', code, homeId: S.homeId, homeName: S.homeName, mode: S.mode });
    if (online) { const sent = onSend('party_open', { code: S.code, homeId: S.homeId, homeName: S.homeName, state: stateMsg() }); if (!sent) { S.mode = 'local'; } }
    touch();
    return { ok: true, party: snapshot() };
  }

  function close() {
    if (!S.open) return { ok: false, reason: 'not_open' };
    const wasOnline = S.mode === 'online';
    S.open = false; S.closed += 1; S.code = null; S.guests = [];
    emit({ type: 'close', wasOnline });
    if (wasOnline && typeof onSend === 'function') onSend('party_close', {});
    touch();
    return { ok: true, closed: S.closed };
  }

  /** add a real guest (host side: after the server accepted a party_join; guest side: after party_state) */
  function addGuest(g) {
    if (!S.open || !g || !g.id) return { ok: false, reason: 'not_open' };
    if (g.id === S.hostId || g.id === getSelfId() && S.mode === 'online') return { ok: false, reason: 'host' };
    if (S.guests.some((x) => x.id === g.id)) return { ok: true, already: true };
    if (S.guests.length >= PARTY_RULES.MAX_GUESTS) return { ok: false, reason: 'full' };
    S.guests.push({ id: String(g.id).slice(0, 40), name: String(g.name || '게스트').slice(0, 24), joinedAt: now() });
    S.joined += 1;
    emit({ type: 'guest_joined', id: String(g.id).slice(0, 40), name: String(g.name || '게스트').slice(0, 24) });
    touch();
    return { ok: true, guests: S.guests.length };
  }

  function removeGuest(id) {
    const before = S.guests.length;
    S.guests = S.guests.filter((g) => g.id !== id);
    if (S.guests.length !== before) { touch(); return { ok: true }; }
    return { ok: false, reason: 'unknown_guest' };
  }

  /** host kicks a guest (online: server broadcast party_state applies it; locally we remove immediately) */
  function kick(id) {
    if (!S.open) return { ok: false, reason: 'not_open' };
    if (!id) return { ok: false, reason: 'no_target' };
    const g = S.guests.find((x) => x.id === id);
    if (!g) return { ok: false, reason: 'unknown_guest' };
    S.guests = S.guests.filter((x) => x.id !== id);
    S.kicked += 1;
    emit({ type: 'kicked', id: g.id, name: g.name });
    if (S.mode === 'online' && typeof onSend === 'function') onSend('party_kick', { target: g.id });
    touch();
    return { ok: true, kicked: g.name };
  }

  function setMood(id) {
    if (!S.open) return { ok: false, reason: 'not_open' };
    if (!PARTY_MOOD_IDS.includes(id)) return { ok: false, reason: 'bad_mood' };
    S.mood = id; emit({ type: 'mood', mood: id });
    if (S.mode === 'online' && typeof onSend === 'function') onSend('party_state', stateMsg());
    touch();
    return { ok: true, mood: id, def: moodById(id) };
  }
  function setTv(on, ch) {
    if (!S.open) return { ok: false, reason: 'not_open' };
    S.tvOn = on === undefined ? true : !!on;
    if (ch !== undefined) S.tvCh = ((Math.round(Number(ch) || 0) % PARTY_TV_CHANNELS.length) + PARTY_TV_CHANNELS.length) % PARTY_TV_CHANNELS.length;
    emit({ type: 'tv', on: S.tvOn, ch: S.tvCh });
    if (S.mode === 'online' && typeof onSend === 'function') onSend('party_state', stateMsg());
    touch();
    return { ok: true, on: S.tvOn, ch: S.tvCh };
  }
  function setBgm(id) {
    if (!S.open) return { ok: false, reason: 'not_open' };
    if (!PARTY_BGM_IDS.includes(id)) return { ok: false, reason: 'bad_bgm' };
    S.bgm = id; emit({ type: 'bgm', bgm: id });
    if (S.mode === 'online' && typeof onSend === 'function') onSend('party_state', stateMsg());
    touch();
    return { ok: true, bgm: id, def: bgmById(id) };
  }
  function brewCoffee() {
    if (!S.open) return { ok: false, reason: 'not_open' };
    S.coffee += 1; emit({ type: 'coffee', coffee: S.coffee });
    if (S.mode === 'online' && typeof onSend === 'function') onSend('party_state', stateMsg());
    touch();
    return { ok: true, coffee: S.coffee };
  }

  /** a real multiplayer room broadcast (party_state from the host) → apply to this client's state */
  function applyServerState(msg) {
    if (!msg || typeof msg !== 'object') return { ok: false };
    if (PARTY_MOOD_IDS.includes(msg.mood)) S.mood = msg.mood;
    if (typeof msg.tvOn === 'boolean') S.tvOn = msg.tvOn;
    if (Number.isFinite(Number(msg.tvCh))) S.tvCh = int(msg.tvCh, 0, PARTY_TV_CHANNELS.length - 1, S.tvCh);
    if (PARTY_BGM_IDS.includes(msg.bgm)) S.bgm = msg.bgm;
    if (Number.isFinite(Number(msg.coffee))) S.coffee = int(msg.coffee, 0, 9999, S.coffee);
    if (Array.isArray(msg.guests)) S.guests = msg.guests.slice(0, PARTY_RULES.MAX_GUESTS).map((g) => ({ id: String((g && g.id) || '').slice(0, 40), name: String((g && g.name) || '게스트').slice(0, 24), joinedAt: now() })).filter((g) => g.id && g.id !== S.hostId);
    if (msg.hostId) S.hostId = String(msg.hostId).slice(0, 40);
    if (msg.hostName) S.hostName = String(msg.hostName).slice(0, 24);
    if (msg.homeId) S.homeId = String(msg.homeId).slice(0, 24);
    if (msg.homeName) S.homeName = String(msg.homeName).slice(0, 48);
    if (msg.code) S.code = String(msg.code).slice(0, 8);
    if (msg.partyId) S.partyId = String(msg.partyId).slice(0, 24);
    if (msg.open === false) { S.open = false; S.code = null; S.partyId = null; }
    else if (msg.partyId || msg.hostId) { S.open = true; if (msg.hostId && msg.hostId !== getSelfId()) S.mode = 'online'; }
    emit({ type: 'server_state', mood: S.mood, tvCh: S.tvCh, bgm: S.bgm, coffee: S.coffee });
    touch();
    return { ok: true, state: snapshot() };
  }

  /** guest applies a party_open broadcast (someone else opened a party) — only tracks the code/home for join UI */
  function applyServerOpen(msg) {
    if (!msg || typeof msg !== 'object') return { ok: false };
    emit({ type: 'server_open', code: msg.code, homeName: msg.homeName, hostName: msg.hostName });
    return { ok: true, info: { partyId: msg.partyId || null, code: String(msg.code || '').slice(0, 8), homeId: String(msg.homeId || ''), homeName: String(msg.homeName || ''), hostName: String(msg.hostName || '') } };
  }

  function applyServerClosed(msg) {
    if (!msg || typeof msg !== 'object') return { ok: false };
    if (msg.partyId && S.partyId && msg.partyId !== S.partyId) return { ok: false };
    if (S.open) { S.open = false; S.code = null; S.guests = []; S.closed += 1; emit({ type: 'server_closed', reason: msg.reason || 'closed' }); touch(); }
    return { ok: true };
  }

  function label() { return S.open ? (S.mode === 'online' ? '온라인 홈 파티' : '로컬 홈 파티') : '파티 없음'; }
  function inviteText() {
    if (!S.open) return '';
    return `[SNOW DRIFT 3D] 홈 파티 초대 — 「${S.homeName || '내 집'}」 · 초대 코드 ${S.code} · 파티 BGM ${bgmById(S.bgm).name} · 조명 ${moodById(S.mood).name}`;
  }

  function snapshot() {
    return {
      open: S.open, code: S.code, homeId: S.homeId, homeName: S.homeName, hostId: S.hostId, hostName: S.hostName,
      guests: clone(S.guests), mood: S.mood, moodDef: moodById(S.mood), tvOn: !!S.tvOn, tvCh: S.tvCh, tvName: PARTY_TV_CHANNELS[S.tvCh] || PARTY_TV_CHANNELS[0],
      bgm: S.bgm, bgmDef: bgmById(S.bgm), coffee: S.coffee, mode: S.mode, label: label(), invite: inviteText(),
      opened: S.opened, closed: S.closed, kicked: S.kicked, joined: S.joined, last: clone(S.last), onlineActive: onlineNow(), selfId: onlineNow() ? getSelfId() : 'me',
      moods: PARTY_MOODS.map((m) => ({ ...m })), bgms: PARTY_BGM.map((b) => ({ ...b })), tvChannels: PARTY_TV_CHANNELS.slice(), events: clone(events.slice(-10)),
    };
  }

  return { save: S, open, close, addGuest, removeGuest, kick, setMood, setTv, setBgm, brewCoffee, applyServerState, applyServerOpen, applyServerClosed, label, inviteText, stateMsg, snapshot, events: () => clone(events.slice(-20)) };
}

export default { PARTY_RULES, PARTY_MOODS, PARTY_BGM, PARTY_TV_CHANNELS, defaultV47Party, migrateV47Party, createPartySystem, makePartyCode, validateCode, moodById, bgmById };
