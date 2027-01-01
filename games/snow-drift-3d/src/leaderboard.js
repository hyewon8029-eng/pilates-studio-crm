// SNOW DRIFT 3D — V4.3 season leaderboard (local + online protocol, honest source tags).
//  · 4 boards: Inje lap time (low wins) · Inje drift score · 30 km top speed · job income
//  · REAL records only: entries are submitted by the game from actual runs (lap crossing, drift run, top speed, job reward).
//    No fake/dummy player names are ever mixed in. When no online server is connected the board says so explicitly
//    ('로컬 기록 — 온라인 서버 연동 시 실시간 공유'), and each row carries its source badge (로컬 / 온라인 · nickname).
//  · Storage: localStorage `snowdrift3d.leaderboard.v1` (max 10 per board, sorted by direction).
//  · Online: when the Cloudflare multiplayer room is connected, records are also sent with `leaderboard_submit`
//    and the room snapshot (`leaderboard` message) is merged; online rows keep the peer's sanitized nickname + source 'online'.

export const LB_STORAGE_KEY = 'snowdrift3d.leaderboard.v1';
export const LB_MAX = 10;

import { formatKRWShort } from './currency.js';

export const LB_BOARDS = [
  { id: 'inje_lap', name: '인제 서킷 랩타임', en: 'INJE LAP TIME', unit: 's', dir: 'low', decimals: 2, hint: '실제 완주 기록 · 낮을수록 상위' },
  { id: 'inje_drift', name: '인제 드리프트 점수', en: 'INJE DRIFT SCORE', unit: 'pt', dir: 'high', decimals: 0, hint: '드리프트 존 런 점수 · 높을수록 상위' },
  { id: 'top_speed', name: '30 km 최고속도', en: 'TOP SPEED', unit: 'km/h', dir: 'high', decimals: 1, hint: '실제 주행 최고속도 · 높을수록 상위' },
  { id: 'job_income', name: '직업 누적 수익', en: 'JOB INCOME', unit: '원', dir: 'high', decimals: 0, hint: '직업 완료 누적 수익(원) · 높을수록 상위' },
];
export const LB_BOARD_IDS = LB_BOARDS.map((b) => b.id);
export const boardDef = (id) => LB_BOARDS.find((b) => b.id === id) || null;

export function fmtLbValue(boardId, v) {
  const b = boardDef(boardId);
  if (!b || typeof v !== 'number' || !isFinite(v)) return '--';
  if (boardId === 'inje_lap') {
    const s = Math.max(0, v); const m = Math.floor(s / 60); const r = s - m * 60;
    return `${m}:${r < 10 ? '0' : ''}${r.toFixed(2)}`;
  }
  if (boardId === 'top_speed') return v.toFixed(1);
  if (boardId === 'job_income') return formatKRWShort(v);   // V4.10.2: Korean won short form ("35만" + unit 원)
  return Math.round(v).toLocaleString('ko-KR');
}

const emptyStore = () => Object.fromEntries(LB_BOARD_IDS.map((id) => [id, []]));

function isBetter(boardId, a, b) {
  const d = boardDef(boardId).dir;
  return d === 'low' ? a < b : a > b;
}
function sortBoard(boardId, list) {
  const d = boardDef(boardId).dir;
  return list.sort((a, b) => (d === 'low' ? a.value - b.value : b.value - a.value) || (b.ts || 0) - (a.ts || 0));
}
function cleanEntry(e) {
  if (!e || typeof e !== 'object') return null;
  const v = Number(e.value);
  if (!isFinite(v)) return null;
  return {
    id: String(e.id || ''), name: String(e.name || '').slice(0, 24), value: Math.round(v * 100) / 100,
    carId: String(e.carId || '').slice(0, 32), carName: String(e.carName || '').slice(0, 40), brand: String(e.brand || '').slice(0, 24),
    ts: Number.isFinite(+e.ts) ? +e.ts : 0, date: String(e.date || '').slice(0, 24), source: e.source === 'online' ? 'online' : 'local',
  };
}

export function createLeaderboard(opts = {}) {
  const storageKey = opts.storageKey || LB_STORAGE_KEY;
  const max = opts.max || LB_MAX;
  const now = opts.now || (() => Date.now());
  const store = { local: emptyStore(), online: emptyStore(), onlineActive: false, seq: 1, lastSubmit: null, submits: 0, rejected: 0, merged: 0 };
  const listeners = [];

  function readLS() {
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) return;
      const data = JSON.parse(raw);
      if (!data || typeof data !== 'object') return;
      const legacy = data.__krw !== true;   // V4.10.2: job_income records saved in old coins → ×10,000 once
      for (const id of LB_BOARD_IDS) {
        let list = Array.isArray(data[id]) ? data[id].map(cleanEntry).filter(Boolean) : [];
        if (legacy && id === 'job_income') list = list.map((e) => ({ ...e, value: Math.round(e.value * 10000) }));
        store.local[id] = sortBoard(id, list).slice(0, max);
      }
      if (legacy) writeLS();
    } catch (e) { /* corrupt storage → start empty (honest) */ }
  }
  function writeLS() {
    try { localStorage.setItem(storageKey, JSON.stringify({ ...store.local, __krw: true })); } catch (e) { /* quota */ }
  }
  function notify() { for (const fn of listeners) { try { fn(); } catch (e) { /* */ } } }

  // merged board view: local + online entries, re-ranked, top `max`
  function list(boardId) {
    const id = boardDef(boardId) ? boardId : LB_BOARD_IDS[0];
    const rows = [];
    for (const e of store.local[id]) rows.push({ ...e, source: 'local' });
    if (store.onlineActive) for (const e of store.online[id]) if (e && isFinite(e.value)) rows.push({ ...e, source: 'online' });
    sortBoard(id, rows);
    return rows.slice(0, max).map((e, i) => ({ ...e, rank: i + 1 }));
  }

  // Submit a REAL run record. value must be finite and > 0. Returns { accepted, rank, value, board }.
  //   accepted = the record entered the top `max` (or replaced an equal/worse local entry).
  function submit(boardId, value, meta = {}) {
    if (!boardDef(boardId)) return { accepted: false, reason: 'bad_board' };
    const v = Number(value);
    if (!isFinite(v) || v <= 0) { store.rejected++; return { accepted: false, reason: 'bad_value' }; }
    const rounded = Math.round(v * 100) / 100;
    const ts = meta.ts != null ? +meta.ts : now();
    const entry = cleanEntry({
      id: 'l' + (store.seq++), name: meta.name || '내 기록', value: rounded, carId: meta.carId || '', carName: meta.carName || '', brand: meta.brand || '',
      ts, date: new Date(ts).toISOString().slice(0, 10), source: 'local',
    });
    const cur = store.local[boardId];
    const worst = cur.length >= max ? cur[cur.length - 1] : null;
    // only keep records that actually make the board
    if (worst && !isBetter(boardId, entry.value, worst.value)) {
      store.rejected++;
      return { accepted: false, reason: 'not_in_top', rank: null, board: list(boardId) };
    }
    cur.push(entry);
    sortBoard(boardId, cur);
    store.local[boardId] = cur.slice(0, max);
    writeLS();
    const rows = list(boardId);
    const row = rows.find((r) => r.id === entry.id && r.source === 'local');
    store.lastSubmit = { boardId, value: entry.value, accepted: true, rank: row ? row.rank : null, ts };
    store.submits++;
    notify();
    return { accepted: true, rank: row ? row.rank : null, entry, board: rows };
  }

  // online snapshot from the room server: { boardId: [ { id, name, value, carId, carName, brand, ts } ] }
  function setOnlineSnapshot(snap) {
    store.onlineActive = !!snap && typeof snap === 'object';
    store.merged++;
    for (const id of LB_BOARD_IDS) {
      const list0 = snap && Array.isArray(snap[id]) ? snap[id].map(cleanEntry).filter(Boolean) : [];
      store.online[id] = sortBoard(id, list0.map((e) => ({ ...e, source: 'online' }))).slice(0, max);
    }
    notify();
  }
  function setOnlineActive(on) { store.onlineActive = !!on; if (!on) store.online = emptyStore(); notify(); return store.onlineActive; }

  function reset(boardId) {
    if (boardId && boardDef(boardId)) store.local[boardId] = []; else store.local = emptyStore();
    writeLS(); notify(); return true;
  }

  function state() {
    return {
      key: storageKey, max, onlineActive: store.onlineActive, submits: store.submits, rejected: store.rejected, merged: store.merged, lastSubmit: store.lastSubmit,
      boards: Object.fromEntries(LB_BOARD_IDS.map((id) => [id, list(id).map((r) => ({ rank: r.rank, name: r.name, value: r.value, unit: boardDef(id).unit, carId: r.carId, carName: r.carName, brand: r.brand, source: r.source, date: r.date }))])),
      localCounts: Object.fromEntries(LB_BOARD_IDS.map((id) => [id, store.local[id].length])),
      onlineCounts: Object.fromEntries(LB_BOARD_IDS.map((id) => [id, store.online[id].length])),
    };
  }

  readLS();
  return { list, submit, setOnlineSnapshot, setOnlineActive, reset, state, onChange: (fn) => { listeners.push(fn); return () => { const i = listeners.indexOf(fn); if (i >= 0) listeners.splice(i, 1); }; }, _store: store };
}
