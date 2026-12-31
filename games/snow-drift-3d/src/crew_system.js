// SNOW DRIFT 3D — V4.5 crew (동호회) system — local crew + online crew over the crew_* multiplayer protocol.
//
//  · Create a crew (name · tag [TAG] · accent colour) or join an online crew from the server roster.
//  · Honest offline behaviour: without a server room the crew is shown as "로컬 크루" and its only member is you
//    ("나") — there are NO fake members or fake rival crews. When connected to a room, the server's crew_state
//    roster (real players in the room) replaces the member list and the crew becomes "온라인 크루".
//  · The crew accumulates real driving: distance (m) and drift points are added from actual driving each tick.
//  · Accent colour is used for the car's crew decal tag ([TAG] on the rear plate area, 3D in main.js), the panel
//    accent and the clubhouse spot marker (크루 아지트 — coast roadside 3D arch + ring + tag sign).
//  · Stored in localStorage under snowdrift3d.crew.v1.

export const CREW_STORAGE_KEY = 'snowdrift3d.crew.v1';
export const CREW_LIMITS = { nameMin: 2, nameMax: 18, tagMin: 1, tagMax: 5, maxMembers: 24, maxOnlineCrews: 16 };
export const CREW_ACCENTS = [
  { id: 'gold', name: '골드', hex: '#C8A96A' },
  { id: 'crimson', name: '크림슨', hex: '#D9503F' },
  { id: 'cobalt', name: '코발트', hex: '#4C8DFF' },
  { id: 'teal', name: '틸', hex: '#7FC6C0' },
  { id: 'violet', name: '바이올렛', hex: '#A855F7' },
];
export const accentById = (id) => CREW_ACCENTS.find((a) => a.id === id) || CREW_ACCENTS[0];

// 크루 아지트 — coast roadside 140 m before the coast car-meet parking (flat shoulder, same side)
export const CREW_AJIT = { id: 'crew-ajit', name: '크루 아지트', en: 'CREW CLUBHOUSE', s: 18940, lat: -4.0, radius: 14 };

// Strip control characters / tags; text is later written with textContent only.
export function sanitizeCrewName(v) {
  const s = String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, CREW_LIMITS.nameMax);
  return s;
}
export function sanitizeTag(v) {
  const s = String(v == null ? '' : v).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CREW_LIMITS.tagMax);
  return s;
}
export function formatTag(tag) { const t = sanitizeTag(tag); return t ? `[${t}]` : ''; }

function readStore(storage) {
  try { const raw = JSON.parse((storage && storage.getItem(CREW_STORAGE_KEY)) || 'null'); return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}; } catch (e) { return {}; }
}
function writeStore(storage, data) { try { if (storage) storage.setItem(CREW_STORAGE_KEY, JSON.stringify(data)); return true; } catch (e) { return false; } }

export function createCrewSystem(opts = {}) {
  const storage = opts.storage !== undefined ? opts.storage : (typeof localStorage !== 'undefined' ? localStorage : null);
  const now = opts.now || (() => Date.now());
  const listeners = [];
  const emit = (ev) => { for (const fn of listeners) { try { fn(ev); } catch (e) { /* */ } } return ev; };
  const selfId = opts.selfId || 'me';
  const st = {
    crew: null,               // { id, name, tag, accent, accentName, joinedAt, source: 'local'|'online', stats: {dist, drift}, memberId }
    online: false,            // connected to a server room with crew sync
    onlineCrews: [],          // summary list from the server (real crews)
    onlineRoster: null,       // { crewId, members: [{id, name, dist, drift, role}] } from crew_state
    driving: { dist: 0, drift: 0, lastSave: 0, pending: false },
    events: 0,
  };

  function load() {
    const data = readStore(storage);
    if (data && data.crew && typeof data.crew === 'object' && data.crew.id && data.crew.name) {
      const a = accentById(data.crew.accent);
      st.crew = {
        id: String(data.crew.id).slice(0, 32), name: sanitizeCrewName(data.crew.name), tag: sanitizeTag(data.crew.tag),
        accent: a.id, accentName: a.name, hex: a.hex, joinedAt: Number(data.crew.joinedAt) || now(),
        source: data.crew.source === 'online' ? 'online' : 'local',
        stats: { dist: Math.max(0, Number(data.crew.stats && data.crew.stats.dist) || 0), drift: Math.max(0, Number(data.crew.stats && data.crew.stats.drift) || 0) },
      };
    } else st.crew = null;
  }
  function persist() {
    if (!st.crew) { writeStore(storage, {}); return; }
    writeStore(storage, { v: 1, crew: { id: st.crew.id, name: st.crew.name, tag: st.crew.tag, accent: st.crew.accent, joinedAt: st.crew.joinedAt, source: st.crew.source, stats: { ...st.crew.stats } } });
  }
  load();

  function members() {
    if (!st.crew) return [];
    if (st.crew.source === 'online' && st.onlineRoster && st.onlineRoster.crewId === st.crew.id && Array.isArray(st.onlineRoster.members) && st.onlineRoster.members.length) {
      return st.onlineRoster.members.map((m) => ({ id: String(m.id || ''), name: String(m.name || '플레이어').slice(0, 18), role: m.id === st.crew.memberId ? '리더' : (m.role || '멤버'), dist: Math.max(0, Math.round(Number(m.dist) || 0)), drift: Math.max(0, Math.round(Number(m.drift) || 0)), me: m.id === st.crew.memberId }));
    }
    // local crew: ONLY you — no fake members
    return [{ id: selfId, name: '나', role: '리더', dist: Math.round(st.crew.stats.dist), drift: Math.round(st.crew.stats.drift), me: true }];
  }

  function create({ name, tag, accent } = {}) {
    if (st.crew) return { ok: false, reason: 'already_in_crew' };
    const nm = sanitizeCrewName(name); const tg = sanitizeTag(tag);
    if (nm.length < CREW_LIMITS.nameMin) return { ok: false, reason: 'name_too_short' };
    if (tg.length < CREW_LIMITS.tagMin) return { ok: false, reason: 'tag_required' };
    const a = accentById(accent);
    st.crew = { id: 'local-' + now().toString(36), name: nm, tag: tg, accent: a.id, accentName: a.name, hex: a.hex, joinedAt: now(), source: 'local', memberId: selfId, stats: { dist: 0, drift: 0 } };
    persist(); emit({ type: 'created', crew: { ...st.crew } });
    return { ok: true, crew: { ...st.crew }, honest: '로컬 크루' };
  }

  // join a crew from the server roster (online crew) — creator in the room sees you added via crew_state
  function joinOnline(summary) {
    if (!summary || !summary.id) return { ok: false, reason: 'bad_crew' };
    if (st.crew && st.crew.source === 'online') return { ok: false, reason: 'already_in_crew' };
    const a = accentById(summary.accent);
    st.crew = { id: String(summary.id).slice(0, 32), name: sanitizeCrewName(summary.name), tag: sanitizeTag(summary.tag), accent: a.id, accentName: a.name, hex: a.hex, joinedAt: now(), source: 'online', memberId: selfId, stats: { dist: 0, drift: 0 } };
    persist(); emit({ type: 'joined', crew: { ...st.crew } });
    return { ok: true, crew: { ...st.crew }, honest: '온라인 크루' };
  }

  function leave() {
    const c = st.crew; if (!c) return { ok: false, reason: 'not_in_crew' };
    st.crew = null; st.onlineRoster = null; persist(); emit({ type: 'left', crewId: c.id });
    return { ok: true, crewId: c.id };
  }

  // real driving accumulation (called from the game loop with real deltas)
  function addDrive(distM, driftPts) {
    if (!st.crew) return false;
    const d = Math.max(0, Number(distM) || 0), p = Math.max(0, Number(driftPts) || 0);
    if (d === 0 && p === 0) return false;
    st.driving.dist += d; st.driving.drift += p; st.driving.pending = true;
    // apply to local crew stats in batches of ≥ 10 m or 5 points to avoid per-frame rounding churn
    if (st.driving.dist >= 10 || st.driving.drift >= 5) flush();
    return true;
  }
  function flush() {
    const { dist, drift } = st.driving;
    st.driving.dist = 0; st.driving.drift = 0; st.driving.pending = false;
    if (!st.crew || (dist <= 0 && drift <= 0)) return false;
    st.crew.stats.dist += dist; st.crew.stats.drift += drift;
    persist(); emit({ type: 'stats', dist: st.crew.stats.dist, drift: st.crew.stats.drift, deltaDist: dist, deltaDrift: drift });
    return true;
  }

  function setOnline(on) {
    st.online = !!on;
    if (!st.online) st.onlineCrews = [];
    if (!st.online && st.crew && st.crew.source === 'online') st.onlineRoster = null;
    emit({ type: 'online', online: st.online });
    return st.online;
  }
  function setSelfId(id) { st.crew && (st.crew.memberId = id || 'me'); return id; }
  // crew_state broadcast from the server: { crew: { id, name, tag, accent, members[], dist, drift } } or { crewId, left }
  function onCrewState(msg) {
    if (!msg || !msg.crew) return false;
    if (st.crew && msg.crew.id === st.crew.id) {
      st.onlineRoster = { crewId: msg.crew.id, members: (msg.crew.members || []).map((m) => ({ id: m.id, name: m.name, role: m.role, dist: m.dist, drift: m.drift })) };
      // keep the server's accent/tag in sync for an online crew
      if (st.crew.source === 'online') { st.crew.name = sanitizeCrewName(msg.crew.name) || st.crew.name; st.crew.tag = sanitizeTag(msg.crew.tag) || st.crew.tag; }
      emit({ type: 'state', crewId: st.crew.id });
      return true;
    }
    return false;
  }
  function onCrewList(msg) {
    if (!msg || !Array.isArray(msg.crews)) return false;
    st.onlineCrews = msg.crews.slice(0, CREW_LIMITS.maxOnlineCrews).map((c) => ({ id: String(c.id || '').slice(0, 32), name: sanitizeCrewName(c.name), tag: sanitizeTag(c.tag), accent: accentById(c.accent).id, accentName: accentById(c.accent).name, members: Math.max(0, Number(c.members) || 0), dist: Math.max(0, Number(c.dist) || 0), drift: Math.max(0, Number(c.drift) || 0), owner: String(c.owner || '') }));
    emit({ type: 'list' });
    return true;
  }

  // ranking board: your crew + online crews from the server (no fake crews)
  function ranking() {
    const rows = [];
    if (st.crew) {
      const mem = members();
      rows.push({ id: st.crew.id, name: st.crew.name, tag: st.crew.tag, accent: st.crew.accent, hex: accentById(st.crew.accent).hex, dist: Math.round(st.crew.stats.dist + (st.crew.source === 'online' ? 0 : 0)), drift: Math.round(st.crew.stats.drift), members: mem.length, source: st.crew.source, me: true });
    }
    for (const c of st.onlineCrews) {
      if (st.crew && c.id === st.crew.id) continue;
      rows.push({ id: c.id, name: c.name, tag: c.tag, accent: c.accent, hex: accentById(c.accent).hex, dist: Math.round(c.dist), drift: Math.round(c.drift), members: c.members, source: 'online', me: false });
    }
    rows.sort((a, b) => (b.dist + b.drift) - (a.dist + a.drift));
    rows.forEach((r, i) => { r.rank = i + 1; });
    return rows;
  }

  function state() {
    const c = st.crew;
    const mem = members();
    const rows = ranking();
    const mine = rows.find((r) => r.me) || null;
    return {
      joined: !!c, id: c ? c.id : null, name: c ? c.name : null, tag: c ? c.tag : null, tagText: c ? formatTag(c.tag) : '', accent: c ? c.accent : null, accentName: c ? c.accentName : null, hex: c ? accentById(c.accent).hex : null,
      source: c ? c.source : null, honest: c ? (c.source === 'online' && st.online ? '온라인 크루' : '로컬 크루') : '크루 없음', online: st.online,
      members: mem, memberCount: mem.length, stats: c ? { dist: Math.round(c.stats.dist), drift: Math.round(c.stats.drift), km: +(c.stats.dist / 1000).toFixed(2) } : { dist: 0, drift: 0, km: 0 },
      rank: mine ? mine.rank : null, ranking: rows, onlineCrews: st.onlineCrews.slice(), decal: c ? `${formatTag(c.tag)} ${c.name}` : '',
      pending: { dist: Math.round(st.driving.dist * 10) / 10, drift: Math.round(st.driving.drift) }, events: st.events, ajit: { ...CREW_AJIT }, limits: CREW_LIMITS, accents: CREW_ACCENTS.map((a) => ({ ...a })),
    };
  }

  return { key: CREW_STORAGE_KEY, state, members, create, joinOnline, leave, addDrive, flush, setOnline, setSelfId, onCrewState, onCrewList, ranking, persist, onChange: (fn) => { listeners.push(fn); return () => { const k = listeners.indexOf(fn); if (k >= 0) listeners.splice(k, 1); }; } };
}
