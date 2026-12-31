// SNOW DRIFT 3D — V4.2 multiplayer client module (browser-ready, self-contained ES module).
//
// Usage (from the game main loop):
//   import { MultiplayerClient } from './server/client_protocol.js';
//   const mp = new MultiplayerClient({
//     url: 'wss://snow-drift-mp.<account>.workers.dev/ws',
//     room: 'inje-morning', name: '드리프터', carId: 'r911', character: { gender: 'm', hair: 2, ... },
//     onRoomState: (room, selfId) => { ... },       // roster / pair / phase changes
//     onPeerState: (id, interpolated, raw) => { ... }, // remote car pose (interpolated, ~20 Hz)
//     onTandemTick: (tick) => { ... },              // 5 Hz tandem score updates
//     onTandemResult: (result) => { ... },          // run finished: scores + replay frames
//   });
//   mp.connect();
//   // every frame:
//   mp.updateLocalState({ pos: [x, y, z], yaw, speed, driftAngle, gear, brake, boost });
//   // remote cars:
//   for (const [id, st] of mp.getInterpolatedPeers()) { ... }
//
// Features: reconnect with exponential backoff + jitter, 20 Hz throttled state send,
// interpolation buffer for peers, heartbeat ping/pong, four event callbacks
// (onRoomState / onPeerState / onTandemTick / onTandemResult) plus extras
// (onTandemMatch / onTandemStart / onTandemCountdown / onTandemDissolved / onError / onWelcome).

export const PROTOCOL_VERSION = 1;
export const CLIENT_DEFAULTS = {
  sendHz: 20,
  interpDelayMs: 100,       // render remote cars 100 ms in the past (smooth interpolation)
  interpBufferMs: 1000,     // keep ~1 s of samples per peer
  baseReconnectMs: 500,
  maxReconnectMs: 15000,
  jitterRatio: 0.25,
  heartbeatMs: 10000,
};

function wrapAngle(a) {
  const TWO_PI = Math.PI * 2;
  let r = a % TWO_PI;
  if (r > Math.PI) r -= TWO_PI;
  if (r < -Math.PI) r += TWO_PI;
  return r;
}

function lerpNum(a, b, t) {
  return a + (b - a) * t;
}

function lerpAngle(a, b, t) {
  const TWO_PI = Math.PI * 2;
  let d = (b - a) % TWO_PI;
  if (d > Math.PI) d -= TWO_PI;
  if (d < -Math.PI) d += TWO_PI;
  return wrapAngle(a + d * t);
}

/** Interpolate two canonical peer states (pos/yaw/speed/driftAngle/boost; discrete fields from b). */
export function lerpState(a, b, t) {
  const out = { ...b };
  if (Array.isArray(a.pos) && Array.isArray(b.pos) && a.pos.length === 3 && b.pos.length === 3) {
    out.pos = [
      lerpNum(a.pos[0], b.pos[0], t),
      lerpNum(a.pos[1], b.pos[1], t),
      lerpNum(a.pos[2], b.pos[2], t),
    ];
  }
  if (typeof a.yaw === 'number' && typeof b.yaw === 'number') out.yaw = lerpAngle(a.yaw, b.yaw, t);
  for (const key of ['speed', 'driftAngle', 'boost']) {
    if (typeof a[key] === 'number' && typeof b[key] === 'number') out[key] = lerpNum(a[key], b[key], t);
  }
  // gear / brake / carId / seq are discrete → take the newer sample.
  return out;
}

export class MultiplayerClient {
  constructor(options = {}) {
    this.url = options.url || '';
    this.room = options.room || 'public';
    this.name = options.name || '드리프터';
    this.carId = options.carId || 'starter';
    this.character = options.character === undefined ? null : options.character;

    this.WebSocketImpl = options.WebSocketImpl || (typeof WebSocket !== 'undefined' ? WebSocket : null);
    const defaultNow = (typeof performance !== 'undefined' && performance && typeof performance.now === 'function')
      ? () => performance.now()
      : () => Date.now();
    this.now = options.now || defaultNow;
    this.timers = options.timers || {
      setTimeout: (fn, ms) => setTimeout(fn, ms),
      clearTimeout: (id) => clearTimeout(id),
      setInterval: (fn, ms) => setInterval(fn, ms),
      clearInterval: (id) => clearInterval(id),
    };
    this.random = options.random || Math.random;

    this.sendHz = options.sendHz || CLIENT_DEFAULTS.sendHz;
    this.sendIntervalMs = 1000 / this.sendHz;
    this.interpDelayMs = options.interpDelayMs ?? CLIENT_DEFAULTS.interpDelayMs;
    this.interpBufferMs = options.interpBufferMs ?? CLIENT_DEFAULTS.interpBufferMs;
    this.baseReconnectMs = options.baseReconnectMs ?? CLIENT_DEFAULTS.baseReconnectMs;
    this.maxReconnectMs = options.maxReconnectMs ?? CLIENT_DEFAULTS.maxReconnectMs;
    this.jitterRatio = options.jitterRatio ?? CLIENT_DEFAULTS.jitterRatio;
    this.heartbeatMs = options.heartbeatMs ?? CLIENT_DEFAULTS.heartbeatMs;

    // Event callbacks (V4.2 contract: four core callbacks + optional extras).
    this.onRoomState = options.onRoomState || null;
    this.onPeerState = options.onPeerState || null;
    this.onTandemTick = options.onTandemTick || null;
    this.onTandemResult = options.onTandemResult || null;
    // Extras
    this.onWelcome = options.onWelcome || null;
    this.onTandemMatch = options.onTandemMatch || null;
    this.onTandemCountdown = options.onTandemCountdown || null;
    this.onTandemStart = options.onTandemStart || null;
    this.onTandemDissolved = options.onTandemDissolved || null;
    this.onError = options.onError || null;
    this.onOpen = options.onOpen || null;
    this.onClose = options.onClose || null;
    // V4.3: car meet state · passenger request routing · season leaderboard snapshot
    this.onCarMeet = options.onCarMeet || null;
    this.onPassenger = options.onPassenger || null;
    this.onLeaderboard = options.onLeaderboard || null;
    // V4.4: pursuit (role/state/checkpoint/bust) · used-car market (list/sold/bid/expired)
    this.onPursuitRole = options.onPursuitRole || null;
    this.onPursuitState = options.onPursuitState || null;
    this.onPursuitCheckpoint = options.onPursuitCheckpoint || null;
    this.onPursuitBust = options.onPursuitBust || null;
    this.onMarketList = options.onMarketList || null;
    this.onMarketSold = options.onMarketSold || null;
    this.onMarketBid = options.onMarketBid || null;
    this.onMarketExpired = options.onMarketExpired || null;
    // V4.5: crew (state/list) · winding ghost (list/record)
    this.onCrewState = options.onCrewState || null;
    this.onCrewList = options.onCrewList || null;
    this.onGhostList = options.onGhostList || null;
    this.onGhostRecord = options.onGhostRecord || null;
    // V4.6: breakdown tow call (tow_call / tow_accept) from real players in the room
    this.onTowCall = options.onTowCall || null;
    this.onTowAccept = options.onTowAccept || null;
    // V4.7: rare plate auction (plate_list / plate_bid / plate_sold / plate_expired) + home party (party_open / party_state / party_closed)
    this.onPlateList = options.onPlateList || null;
    this.onPlateBid = options.onPlateBid || null;
    this.onPlateSold = options.onPlateSold || null;
    this.onPlateExpired = options.onPlateExpired || null;
    this.onPartyList = options.onPartyList || null;
    this.onPartyOpen = options.onPartyOpen || null;
    this.onPartyState = options.onPartyState || null;
    this.onPartyClosed = options.onPartyClosed || null;
    // V4.8: billionaire asset board (asset_board) — real players only
    this.onAssetBoard = options.onAssetBoard || null;
    this.assetBoard = null;
    this.plates = null;
    this.parties = null;
    this.lastCarMeet = null;
    this.leaderboard = null;
    this.market = null;
    this.crew = null;
    this.ghosts = null;

    this.status = 'idle'; // idle | connecting | open | reconnecting | closed
    this.joined = false;   // true after the server's welcome (join accepted)
    this.ws = null;
    this.id = null;
    this.roomState = null;
    this.serverConfig = null;
    this.peers = new Map(); // peerId -> { buffer: [{at, state}], latest, lastAt }
    this.localState = null;
    this._pendingCharacter = undefined;
    this.seq = 0;

    this.tandem = null;        // { pairId, players }
    this.countdown = null;     // last tandem_countdown msg
    this.run = null;           // last tandem_start msg
    this.lastTick = null;      // last tandem_tick msg
    this.lastResult = null;    // last tandem_result msg
    this.lastError = null;
    this.latencyMs = null;

    this.reconnectAttempt = 0;
    this.reconnectTimer = null;
    this._flushTimer = null;
    this._hbTimer = null;
    this._lastStateSentAt = -1e15;
    this._lastRecvAt = 0;
    this.manualClose = false;

    this.stats = { stateSent: 0, sent: 0, recv: 0, dropped: 0, reconnects: 0 };
  }

  // ───────────────────────────── connection ─────────────────────────────

  connect() {
    this.manualClose = false;
    if (this.status === 'open' || this.status === 'connecting' || this.status === 'reconnecting') return;
    this._open();
  }

  _open() {
    if (!this.WebSocketImpl) {
      this._emitError({ code: 'websocket_unavailable', fatal: true });
      return;
    }
    this.joined = false;
    this.status = this.reconnectAttempt > 0 ? 'reconnecting' : 'connecting';
    const sep = this.url.includes('?') ? '&' : '?';
    const full = `${this.url}${sep}room=${encodeURIComponent(this.room)}`;
    this.lastUrl = full;
    let ws;
    try {
      ws = new this.WebSocketImpl(full);
    } catch {
      this.status = 'reconnecting';
      this.stats.reconnects += 1;
      this._scheduleReconnect();
      return;
    }
    this.ws = ws;
    ws.onopen = () => this._onOpen(ws);
    ws.onmessage = (ev) => {
      if (ws !== this.ws) return;
      const data = ev && ev.data !== undefined ? ev.data : ev;
      this._onRaw(data);
    };
    ws.onclose = (ev) => this._onClose(ws, ev);
    ws.onerror = () => { /* a close event always follows in browsers/Workers */ };
  }

  _onOpen(ws) {
    if (ws !== this.ws) return;
    this.status = 'open';
    this._lastRecvAt = this.now();
    this._sendRaw({ t: 'join', v: PROTOCOL_VERSION, name: this.name, carId: this.carId, character: this.character });
    this._startHeartbeat();
    if (typeof this.onOpen === 'function') this.onOpen();
  }

  disconnect(code = 1000, reason = 'client_disconnect') {
    this.manualClose = true;
    this.joined = false;
    this._clearTimers();
    const ws = this.ws;
    this.ws = null;
    this.status = 'closed';
    try { if (ws) ws.close(code, reason); } catch { /* ignore */ }
  }

  _clearTimers() {
    this._stopHeartbeat();
    if (this.reconnectTimer !== null) { this.timers.clearTimeout(this.reconnectTimer); this.reconnectTimer = null; }
    if (this._flushTimer !== null) { this.timers.clearTimeout(this._flushTimer); this._flushTimer = null; }
  }

  _startHeartbeat() {
    this._stopHeartbeat();
    this._hbTimer = this.timers.setInterval(() => {
      if (this.status === 'open') this._sendRaw({ t: 'ping', ts: this.now() });
    }, this.heartbeatMs);
  }

  _stopHeartbeat() {
    if (this._hbTimer !== null) {
      this.timers.clearInterval(this._hbTimer);
      this._hbTimer = null;
    }
  }

  _onClose(ws, ev) {
    if (ws !== this.ws) return;
    this.ws = null;
    this.joined = false;
    this._stopHeartbeat();
    if (this._flushTimer !== null) { this.timers.clearTimeout(this._flushTimer); this._flushTimer = null; }
    if (this.manualClose) {
      this.status = 'closed';
      if (typeof this.onClose === 'function') this.onClose(ev);
      return;
    }
    this.status = 'reconnecting';
    this.stats.reconnects += 1;
    if (typeof this.onClose === 'function') this.onClose(ev);
    this._scheduleReconnect();
  }

  _scheduleReconnect() {
    if (this.reconnectTimer !== null) return;
    const attempt = this.reconnectAttempt; // 0-based
    const base = Math.min(this.maxReconnectMs, this.baseReconnectMs * Math.pow(2, attempt));
    const jitter = base * this.jitterRatio * (this.random() * 2 - 1);
    const delay = Math.max(0, Math.round(base + jitter));
    this.reconnectAttempt += 1;
    this.nextReconnectDelayMs = delay;
    this.reconnectTimer = this.timers.setTimeout(() => {
      this.reconnectTimer = null;
      if (!this.manualClose) this._open();
    }, delay);
  }

  // ───────────────────────────── sending ─────────────────────────────

  isConnected() {
    return this.status === 'open' && this.ws !== null;
  }

  _sendRaw(obj) {
    if (this.status !== 'open' || !this.ws) return false;
    try {
      this.ws.send(JSON.stringify(obj));
      this.stats.sent += 1;
      return true;
    } catch {
      return false;
    }
  }

  /** Game-facing actions are only valid after the server accepted our join (welcome). */
  _sendAction(obj) {
    if (!this.joined) return false;
    return this._sendRaw(obj);
  }

  /**
   * Feed the latest local vehicle telemetry (called every frame). Sends at most
   * `sendHz` (default 20 Hz); calls in between coalesce into one trailing send.
   * Returns true when the frame was sent immediately.
   */
  updateLocalState(partial) {
    if (!partial || typeof partial !== 'object') return false;
    // `character` is sent once on the next state frame (join already carried the initial one).
    if (partial.character !== undefined) this._pendingCharacter = partial.character;
    const { character: _character, ...rest } = partial;
    this.localState = { ...(this.localState || {}), ...rest };
    if (this.status !== 'open' || !this.joined) {
      this.stats.dropped += 1;
      return false;
    }
    return this._throttledSend(this.now());
  }

  _throttledSend(now) {
    const due = this._lastStateSentAt + this.sendIntervalMs;
    if (now >= due) return this._flushState(now);
    if (this._flushTimer === null) {
      const wait = Math.max(1, Math.ceil(due - now));
      this._flushTimer = this.timers.setTimeout(() => {
        this._flushTimer = null;
        if (this.status === 'open' && this.joined && this.localState) this._flushState(this.now());
      }, wait);
    }
    return false;
  }

  _flushState(now) {
    if (this.status !== 'open' || !this.joined || !this.localState) return false;
    this.seq += 1;
    const payload = { t: 'state', seq: this.seq, ...this.localState };
    if (this._pendingCharacter !== undefined) {
      payload.character = this._pendingCharacter;
      this._pendingCharacter = undefined;
    }
    const ok = this._sendRaw(payload);
    if (ok) {
      this._lastStateSentAt = now;
      this.stats.stateSent += 1;
    }
    return ok;
  }

  sendReady(ready = true) { return this._sendAction({ t: 'ready', ready: ready === true }); }
  joinTandem() { return this._sendAction({ t: 'join_tandem' }); }
  leaveTandem() { return this._sendAction({ t: 'leave_tandem' }); }
  sendFinish() { return this._sendAction({ t: 'finish' }); }
  sendRematch() { return this._sendAction({ t: 'rematch' }); }
  sendPing() { return this._sendRaw({ t: 'ping', ts: this.now() }); }
  // V4.3 — car meet state (body panels · rev · anti-lag · spot), passenger routing, leaderboard submit
  sendCarMeet(payload) {
    if (!payload || typeof payload !== 'object') return false;
    const open = payload.open || {};
    return this._sendAction({ t: 'car_meet', spot: payload.spot ? String(payload.spot).slice(0, 24) : null,
      open: { hood: open.hood ? 1 : 0, trunk: open.trunk ? 1 : 0, doorL: open.doorL ? 1 : 0, doorR: open.doorR ? 1 : 0 }, rev: payload.rev ? 1 : 0, antilag: payload.antilag ? 1 : 0 });
  }
  sendPassenger(action, target) {
    if (!['request', 'accept', 'decline', 'leave'].includes(action) || !target) return false;
    return this._sendAction({ t: 'passenger', action, target: String(target).slice(0, 32) });
  }
  sendLeaderboard(board, value, meta = {}) {
    if (!['inje_lap', 'inje_drift', 'top_speed', 'job_income'].includes(board)) return false;
    const v = Number(value); if (!isFinite(v) || v <= 0) return false;
    const msg = { t: 'leaderboard_submit', board, value: Math.round(v * 100) / 100 };
    if (meta && meta.carId) msg.carId = String(meta.carId).slice(0, 32);
    if (meta && meta.carName) msg.carName = String(meta.carName).slice(0, 40);
    if (meta && meta.brand) msg.brand = String(meta.brand).slice(0, 24);
    return this._sendAction(msg);
  }
  // V4.4 — pursuit protocol: role · state · checkpoint · bust
  sendPursuitRole(role) {
    if (!['civilian', 'patrol'].includes(role)) return false;
    return this._sendAction({ t: 'pursuit_role', role });
  }
  sendPursuitState(state) {
    if (!state || typeof state !== 'object') return false;
    const heat = Number.isFinite(Number(state.heat)) ? Math.max(0, Math.min(5, Math.round(Number(state.heat)))) : 0;
    const msg = {
      t: 'pursuit_state', heat,
      phase: ['idle', 'chase', 'escape', 'busted', 'escaped'].includes(state.phase) ? state.phase : 'idle',
      s: Number.isFinite(Number(state.s)) ? Number(state.s) : 0,
      lat: Number.isFinite(Number(state.lat)) ? Number(state.lat) : 0,
      kmh: Number.isFinite(Number(state.kmh)) ? Math.max(0, Math.min(400, Number(state.kmh))) : 0,
    };
    return this._sendAction(msg);
  }
  sendPursuitCheckpoint(checkpoint, speedKmh) {
    if (!['cp-alpine', 'cp-rest', 'cp-coast'].includes(checkpoint)) return false;
    const v = Number(speedKmh); if (!isFinite(v) || v < 0) return false;
    return this._sendAction({ t: 'pursuit_checkpoint', checkpoint, speedKmh: Math.round(v * 100) / 100 });
  }
  sendPursuitBust(target) {
    if (!target || typeof target !== 'string') return false;
    return this._sendAction({ t: 'pursuit_bust', target: target.slice(0, 32) });
  }
  // V4.4 — used-car market protocol
  sendMarketList() { return this._sendAction({ t: 'market_list' }); }
  sendMarketCreate(listing) {
    if (!listing || typeof listing !== 'object') return false;
    const l = { carId: String(listing.carId || '').slice(0, 32), carName: String(listing.carName || '').slice(0, 40), brand: String(listing.brand || '').slice(0, 24), mode: listing.mode === 'auction' ? 'auction' : 'buy', price: Math.round(Number(listing.price) || 0), bidStep: Math.round(Number(listing.bidStep) || 0) };
    if (listing.carCat) l.carCat = String(listing.carCat).slice(0, 24);
    if (Array.isArray(listing.tuning)) l.tuning = listing.tuning.filter((x) => typeof x === 'string').slice(0, 16);
    if (listing.livery && typeof listing.livery === 'object') l.livery = listing.livery;
    if (listing.wash && typeof listing.wash === 'object') l.wash = listing.wash;
    if (listing.tireSet && typeof listing.tireSet === 'object') l.tireSet = listing.tireSet;
    if (Number.isFinite(Number(listing.odometerKm))) l.odometerKm = Number(listing.odometerKm);
    if (listing.fuelType) l.fuelType = String(listing.fuelType).slice(0, 12);
    const dur = Number(listing.durationSec != null ? listing.durationSec * 1000 : listing.durationMs);
    if (Number.isFinite(dur)) l.durationMs = Math.round(dur);
    return this._sendAction({ t: 'market_create', listing: l });
  }
  sendMarketBuy(listingId) { return this._sendAction({ t: 'market_buy', listingId: String(listingId || '').slice(0, 24) }); }
  sendMarketBid(listingId, amount) {
    const a = Number(amount); if (!isFinite(a) || a <= 0) return false;
    return this._sendAction({ t: 'market_bid', listingId: String(listingId || '').slice(0, 24), amount: Math.round(a) });
  }
  sendMarketCancel(listingId) { return this._sendAction({ t: 'market_cancel', listingId: String(listingId || '').slice(0, 24) }); }
  // V4.5 — crew (동호회) protocol
  sendCrewCreate(name, tag, accent) {
    const n = String(name == null ? '' : name).trim().slice(0, 18); const g = String(tag == null ? '' : tag).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
    if (n.length < 2 || g.length < 1) return false;
    return this._sendAction({ t: 'crew_create', name: n, tag: g, accent: String(accent || 'gold').slice(0, 12) });
  }
  sendCrewJoin(crewId) { if (!crewId) return false; return this._sendAction({ t: 'crew_join', crewId: String(crewId).slice(0, 24) }); }
  sendCrewLeave() { return this._sendAction({ t: 'crew_leave' }); }
  sendCrewStats(dist, drift) {
    const d = Number(dist), p = Number(drift);
    if (!isFinite(d) || !isFinite(p) || d < 0 || p < 0) return false;
    return this._sendAction({ t: 'crew_stats', dist: Math.round(d * 10) / 10, drift: Math.round(p * 10) / 10 });
  }
  sendCrewList() { return this._sendAction({ t: 'crew_list' }); }
  // V4.5 — winding ghost time attack protocol
  sendGhostSubmit(courseId, time, samples) {
    if (!courseId || !isFinite(Number(time)) || Number(time) <= 0) return false;
    const list = Array.isArray(samples) ? samples.slice(0, 3000).map((s) => (Array.isArray(s) ? [Number(s[0]) || 0, Number(s[1]) || 0, Number(s[2]) || 0, Number(s[3]) || 0] : null)).filter(Boolean) : [];
    return this._sendAction({ t: 'ghost_submit', courseId: String(courseId).slice(0, 24), time: Math.round(Number(time) * 100) / 100, samples: list });
  }
  sendGhostList(courseId) { const m = { t: 'ghost_list' }; if (courseId) m.courseId = String(courseId).slice(0, 24); return this._sendAction(m); }
  // V4.6 — breakdown tow call protocol (real players only; offline uses the local emergency crew)
  sendTowCall(reason, carId, s, lat) {
    const rr = ['fuel', 'hull', 'overheat'].includes(reason) ? reason : null;
    if (!rr) return false;
    const ss = Number(s), la = Number(lat);
    if (!Number.isFinite(ss) || !Number.isFinite(la)) return false;
    return this._sendAction({ t: 'tow_call', reason: rr, carId: String(carId || '').slice(0, 32), s: Math.round(ss), lat: Math.round(la * 100) / 100 });
  }
  sendTowAccept(callId) { if (!callId) return false; return this._sendAction({ t: 'tow_accept', callId: String(callId).slice(0, 24) }); }
  // V4.7 — rare plate auction + home party protocol
  sendPlateList() { return this._sendAction({ t: 'plate_list' }); }
  sendPlateSell(l) {
    if (!l || typeof l !== 'object') return false;
    const plateId = String(l.plateId || '').slice(0, 24); const text = String(l.text || '').slice(0, 12);
    const sp = Math.round(Number(l.startPrice) || 0), bs = Math.round(Number(l.bidStep) || 0), dur = Math.round(Number(l.durationMs) || 0);
    if (!plateId || !text || sp < 100 || bs < 50 || dur < 30000 || dur > 3600000) return false;
    const msg = { t: 'plate_sell', plateId, text, style: l.style === 'gold' || l.style === 'pearl' || l.style === 'custom' ? l.style : null, startPrice: sp, bidStep: bs, durationMs: dur };
    if (l.buyNow != null) { const bn = Math.round(Number(l.buyNow)); if (!(bn > sp && bn <= 9999999)) return false; msg.buyNow = bn; }
    return this._sendAction(msg);
  }
  sendPlateBid(listingId, amount) {
    const a = Number(amount); if (!listingId || !isFinite(a) || a <= 0) return false;
    return this._sendAction({ t: 'plate_bid', listingId: String(listingId).slice(0, 24), amount: Math.round(a) });
  }
  sendPlateBuy(listingId) { if (!listingId) return false; return this._sendAction({ t: 'plate_buy', listingId: String(listingId).slice(0, 24) }); }
  sendPlateCancel(listingId) { if (!listingId) return false; return this._sendAction({ t: 'plate_cancel', listingId: String(listingId).slice(0, 24) }); }
  sendPartyOpen(code, homeId, homeName, state) {
    const c = String(code || '').toUpperCase().slice(0, 6); if (!/^[A-Z0-9]{6}$/.test(c)) return false;
    const st = state && typeof state === 'object' ? { mood: state.mood, tvOn: !!state.tvOn, tvCh: Math.round(Number(state.tvCh) || 0), bgm: state.bgm, coffee: Math.round(Number(state.coffee) || 0) } : {};
    return this._sendAction({ t: 'party_open', code: c, homeId: String(homeId || '').slice(0, 24), homeName: String(homeName || '').slice(0, 48), state: st });
  }
  sendPartyJoin(code) { const c = String(code || '').toUpperCase().slice(0, 6); if (!/^[A-Z0-9]{6}$/.test(c)) return false; return this._sendAction({ t: 'party_join', code: c }); }
  sendPartyLeave() { return this._sendAction({ t: 'party_leave' }); }
  sendPartyKick(target) { if (!target) return false; return this._sendAction({ t: 'party_kick', target: String(target).slice(0, 32) }); }
  sendPartyState(state) {
    if (!state || typeof state !== 'object') return false;
    return this._sendAction({ t: 'party_state', mood: state.mood, tvOn: state.tvOn !== false, tvCh: Math.round(Number(state.tvCh) || 0), bgm: state.bgm, coffee: Math.round(Number(state.coffee) || 0) });
  }
  sendPartyClose() { return this._sendAction({ t: 'party_close' }); }
  // V4.8 — billionaire asset board (asset_report → asset_board)
  sendAssetReport(p) {
    if (!p || typeof p !== 'object') return false;
    const total = Math.round(Number(p.total));
    if (!isFinite(total) || total < 0 || total > 9999999999) return false;
    const tier = p && ['silver', 'gold', 'black'].includes(p.tier) ? p.tier : 'silver';
    return this._sendAction({ t: 'asset_report', total, tier });
  }

  // ───────────────────────────── receiving ─────────────────────────────

  _onRaw(data) {
    if (typeof data !== 'string' || data.length > 65536) return;
    let msg;
    try { msg = JSON.parse(data); } catch { return; }
    if (!msg || typeof msg !== 'object' || typeof msg.t !== 'string') return;
    this.stats.recv += 1;
    this._lastRecvAt = this.now();
    this._handleMessage(msg);
  }

  _handleMessage(msg) {
    switch (msg.t) {
      case 'welcome':
        this.id = msg.id;
        this.joined = true;
        this.serverConfig = msg.config || null;
        this.reconnectAttempt = 0;
        this.status = 'open';
        this._setRoom(msg.room);
        if (msg.leaderboard && typeof this.onLeaderboard === 'function') this.onLeaderboard({ boards: msg.leaderboard });
        if (msg.market && typeof this.onMarketList === 'function') this.onMarketList({ listings: msg.market });
        if (Array.isArray(msg.crews) && typeof this.onCrewList === 'function') this.onCrewList({ crews: msg.crews });
        if (Array.isArray(msg.ghosts) && typeof this.onGhostList === 'function') this.onGhostList({ ghosts: msg.ghosts });
        if (Array.isArray(msg.plates) && typeof this.onPlateList === 'function') this.onPlateList({ listings: msg.plates });
        if (Array.isArray(msg.parties) && typeof this.onPartyList === 'function') this.onPartyList({ parties: msg.parties });
        if (Array.isArray(msg.assetBoard) && typeof this.onAssetBoard === 'function') this.onAssetBoard({ entries: msg.assetBoard });
        if (typeof this.onWelcome === 'function') this.onWelcome(msg);
        break;
      case 'room':
        this._setRoom(msg.room || msg);
        break;
      case 'peer':
        this._onPeer(msg);
        break;
      case 'tandem_match':
        this.tandem = { pairId: msg.pairId, players: msg.players || [], swapped: !!msg.swapped };
        if (typeof this.onTandemMatch === 'function') this.onTandemMatch(msg);
        break;
      case 'tandem_countdown':
        this.countdown = msg;
        if (typeof this.onTandemCountdown === 'function') this.onTandemCountdown(msg);
        break;
      case 'tandem_start':
        this.run = msg;
        this.countdown = null;
        if (typeof this.onTandemStart === 'function') this.onTandemStart(msg);
        break;
      case 'tandem_tick':
        this.lastTick = msg;
        if (typeof this.onTandemTick === 'function') this.onTandemTick(msg);
        break;
      case 'tandem_result':
        this.lastResult = msg;
        this.run = null;
        if (typeof this.onTandemResult === 'function') this.onTandemResult(msg);
        break;
      case 'tandem_dissolved':
        this.tandem = null;
        this.run = null;
        this.countdown = null;
        if (typeof this.onTandemDissolved === 'function') this.onTandemDissolved(msg);
        break;
      case 'pong':
        if (typeof msg.ts === 'number') this.latencyMs = Math.max(0, this.now() - msg.ts);
        break;
      case 'car_meet':
        this.lastCarMeet = msg;
        if (typeof this.onCarMeet === 'function') this.onCarMeet(msg.id, msg.state || {});
        break;
      case 'passenger':
        if (typeof this.onPassenger === 'function') this.onPassenger(msg);
        break;
      case 'leaderboard':
        this.leaderboard = msg;
        if (typeof this.onLeaderboard === 'function') this.onLeaderboard(msg);
        break;
      case 'pursuit_role':
        if (typeof this.onPursuitRole === 'function') this.onPursuitRole(msg);
        break;
      case 'pursuit_state':
        if (typeof this.onPursuitState === 'function') this.onPursuitState(msg);
        break;
      case 'pursuit_checkpoint':
        if (typeof this.onPursuitCheckpoint === 'function') this.onPursuitCheckpoint(msg);
        break;
      case 'pursuit_bust':
        if (typeof this.onPursuitBust === 'function') this.onPursuitBust(msg);
        break;
      case 'market_list':
        this.market = msg;
        if (typeof this.onMarketList === 'function') this.onMarketList(msg);
        break;
      case 'market_sold':
        if (typeof this.onMarketSold === 'function') this.onMarketSold(msg);
        break;
      case 'market_bid':
        if (typeof this.onMarketBid === 'function') this.onMarketBid(msg);
        break;
      case 'market_expired':
        if (typeof this.onMarketExpired === 'function') this.onMarketExpired(msg);
        break;
      case 'crew_state':
        this.crew = msg;
        if (typeof this.onCrewState === 'function') this.onCrewState(msg);
        break;
      case 'crew_list':
        this.crewList = msg;
        if (typeof this.onCrewList === 'function') this.onCrewList(msg);
        break;
      case 'ghost_list':
        this.ghosts = msg;
        if (typeof this.onGhostList === 'function') this.onGhostList(msg);
        break;
      case 'ghost_record':
        if (typeof this.onGhostRecord === 'function') this.onGhostRecord(msg);
        break;
      case 'tow_call':
        if (typeof this.onTowCall === 'function') this.onTowCall(msg);
        break;
      case 'tow_accept':
        if (typeof this.onTowAccept === 'function') this.onTowAccept(msg);
        break;
      case 'plate_list':
        this.plates = msg;
        if (typeof this.onPlateList === 'function') this.onPlateList(msg);
        break;
      case 'plate_bid':
        if (typeof this.onPlateBid === 'function') this.onPlateBid(msg);
        break;
      case 'plate_sold':
        if (typeof this.onPlateSold === 'function') this.onPlateSold(msg);
        break;
      case 'plate_expired':
        if (typeof this.onPlateExpired === 'function') this.onPlateExpired(msg);
        break;
      case 'party_list':
        this.parties = msg;
        if (typeof this.onPartyList === 'function') this.onPartyList(msg);
        break;
      case 'party_open':
        if (typeof this.onPartyOpen === 'function') this.onPartyOpen(msg);
        break;
      case 'party_state':
        this.party = msg;
        if (typeof this.onPartyState === 'function') this.onPartyState(msg);
        break;
      case 'party_closed':
        this.party = null;
        if (typeof this.onPartyClosed === 'function') this.onPartyClosed(msg);
        break;
      case 'asset_board':
        this.assetBoard = msg;
        if (typeof this.onAssetBoard === 'function') this.onAssetBoard(msg);
        break;
      case 'error':
        this.lastError = msg;
        if (typeof this.onError === 'function') this.onError(msg);
        break;
      default:
        break;
    }
  }

  _setRoom(room) {
    if (!room || typeof room !== 'object') return;
    this.roomState = room;
    if (Array.isArray(room.players)) {
      const ids = new Set(room.players.map((p) => p.id));
      for (const id of [...this.peers.keys()]) {
        if (id === this.id || !ids.has(id)) this.peers.delete(id);
      }
    }
    if (typeof this.onRoomState === 'function') this.onRoomState(room, this.id);
  }

  _onPeer(msg) {
    const id = msg.id;
    const state = msg.state;
    if (!id || !state || typeof state !== 'object' || !Array.isArray(state.pos)) return;
    if (id === this.id) return;
    const at = this.now();
    let buf = this.peers.get(id);
    if (!buf) {
      buf = { id, buffer: [], latest: null, lastAt: 0 };
      this.peers.set(id, buf);
    }
    buf.buffer.push({ at, state });
    buf.latest = state;
    buf.lastAt = at;
    const cutoff = at - this.interpBufferMs;
    while (buf.buffer.length > 2 && buf.buffer[0].at < cutoff) buf.buffer.shift();
    if (buf.buffer.length > 40) buf.buffer.splice(0, buf.buffer.length - 40);
    if (typeof this.onPeerState === 'function') {
      const interp = this.getPeerState(id, at - this.interpDelayMs) || state;
      this.onPeerState(id, interp, state);
    }
  }

  /**
   * Interpolated remote car state at `renderAt` (default: now - interpDelayMs).
   * Linear for pos/speed/driftAngle/boost, shortest-arc for yaw, clamped at the newest sample.
   */
  getPeerState(id, renderAt = this.now() - this.interpDelayMs) {
    const buf = this.peers.get(id);
    if (!buf || buf.buffer.length === 0) return null;
    const arr = buf.buffer;
    if (renderAt <= arr[0].at) return { ...arr[0].state, pos: arr[0].state.pos ? arr[0].state.pos.slice() : undefined };
    const last = arr[arr.length - 1];
    if (renderAt >= last.at) return { ...last.state, pos: last.state.pos ? last.state.pos.slice() : undefined };
    for (let i = arr.length - 1; i > 0; i -= 1) {
      const a = arr[i - 1];
      const b = arr[i];
      if (a.at <= renderAt) {
        const span = b.at - a.at;
        const alpha = span > 0 ? (renderAt - a.at) / span : 1;
        return lerpState(a.state, b.state, alpha);
      }
    }
    return { ...last.state };
  }

  /** All peers' interpolated states as a Map(id → state). */
  getInterpolatedPeers(renderAt = this.now() - this.interpDelayMs) {
    const out = new Map();
    for (const id of this.peers.keys()) {
      const st = this.getPeerState(id, renderAt);
      if (st) out.set(id, st);
    }
    return out;
  }

  _emitError(err) {
    this.lastError = err;
    if (typeof this.onError === 'function') this.onError(err);
  }
}

export default MultiplayerClient;
