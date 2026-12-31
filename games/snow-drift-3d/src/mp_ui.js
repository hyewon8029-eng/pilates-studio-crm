// SNOW DRIFT 3D — V4.2.1 multiplayer UI + live session module.
// Wraps server/client_protocol.js (copied to src/mp_client.js) and wires it to the running game:
//   · ≡ → 멀티플레이 panel — 방 만들기 / 참가 / 빠른 입장 / 서버 주소 설정 / 연결 해제
//   · HONEST connection state: no server has been deployed yet (Cloudflare wrangler login is required on the
//     user's PC), so with an empty server URL the panel says "오프라인 — 서버 미배포" and never fakes online.
//     Entering a local (ws://localhost:8787/ws) or deployed (wss://…workers.dev/ws) address performs the real
//     v1 handshake: join → welcome → room → 20 Hz state → peer broadcast → leave / reconnect / offline fallback.
//   · remote players: real 3D car clones placed at the interpolated peer poses; they are detached (never
//     dispose()d) on leave because the traffic GLB geometries/materials are shared with the world.
//   · LEAD/CHASE tandem: join_tandem / ready / finish / rematch + live tick & result read-out from the server.
//   · zero innerHTML — every DOM node is createElement + textContent.
import { MultiplayerClient, PROTOCOL_VERSION } from './mp_client.js';

const LS_SERVER = 'snowdrift3d.mp.server';
const LS_ROOM = 'snowdrift3d.mp.room';
const LS_NAME = 'snowdrift3d.mp.name';

const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined && text !== null) n.textContent = String(text);
  return n;
};
const clear = (n) => { while (n.firstChild) n.removeChild(n.firstChild); };

const PHASE_KO = { lobby: '대기실', countdown: '카운트다운', run: '주행 중', result: '결과' };
const ROLE_KO = { lead: 'LEAD · 선행', chase: 'CHASE · 추격' };

function normalizeWsUrl(raw) {
  let u = String(raw || '').trim();
  if (!u) return { ok: false, url: '', reason: '주소가 비어 있습니다' };
  if (u.startsWith('http://')) u = 'ws://' + u.slice(7);
  else if (u.startsWith('https://')) u = 'wss://' + u.slice(8);
  else if (!/^wss?:\/\//i.test(u)) u = 'ws://' + u;
  let parsed;
  try { parsed = new URL(u); } catch { return { ok: false, url: '', reason: '주소 형식이 올바르지 않습니다' }; }
  if (parsed.protocol !== 'ws:' && parsed.protocol !== 'wss:') return { ok: false, url: '', reason: 'ws:// 또는 wss:// 주소만 사용할 수 있습니다' };
  return { ok: true, url: u, reason: '' };
}

// map the game's character spec to the server's whitelist (gender · skin · hair · hairColor · shirt · pants + V4.6 dye/wardrobe codes)
export function characterToWire(spec) {
  if (!spec || typeof spec !== 'object') return null;
  const out = {};
  if (spec.gender === 'm' || spec.gender === 'f') out.gender = spec.gender;
  for (const [k, v] of [['skin', spec.skin], ['hair', spec.hairStyle], ['hairColor', spec.hairColor], ['shirt', spec.topColor], ['pants', spec.bottomColor],
    ['dye', spec.dye], ['lookTop', spec.lookTop], ['lookBottom', spec.lookBottom], ['lookShoes', spec.lookShoes]]) {
    if (typeof v === 'number' && Number.isFinite(v)) out[k] = Math.round(v);
  }
  return Object.keys(out).length ? out : null;
}

export function createMpUI(ctx) {
  const doc = document;
  const $ = (id) => doc.getElementById(id);
  const panel = $('mpPanel'), body = $('mpBody'), closeBtn = $('mpClose'), badge = $('mpStatus');
  const audio = ctx.audio;
  const click = () => { try { if (audio && audio.click) audio.click(520); } catch { /* */ } };
  const toast = (t) => { try { if (ctx.toast) ctx.toast(t, 1.6); } catch { /* */ } };

  const loadLS = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch { return d; } };
  const saveLS = (k, v) => { try { localStorage.setItem(k, v); } catch { /* */ } };

  const st = {
    open: false,
    serverUrl: loadLS(LS_SERVER, ''),
    room: loadLS(LS_ROOM, 'public'),
    name: loadLS(LS_NAME, '드리프터'),
    status: 'offline',            // offline | connecting | reconnecting | online | closed
    statusText: '오프라인 — 서버 미배포',
    joined: false,
    selfId: null,
    roomState: null,
    tandem: null,
    countdown: null,
    run: null,
    tick: null,
    result: null,
    dissolved: null,
    error: null,
    welcome: null,
    reconnectAttempts: 0,
    manualClose: false,
    lastErrorText: '',
  };
  let client = null;
  const peers = new Map();        // peerId -> { obj, label, lastState, lastSeen, carId, name }
  let peerSeq = 0;
  let rebuildQueued = false;
  let lastRenderAt = 0;

  // ------------------------------------------------------------------ status text (honest)
  function updateStatusText() {
    if (!st.serverUrl) {
      st.status = 'offline';
      st.statusText = '오프라인 — 서버 미배포 (주소를 입력하면 연결합니다)';
      return;
    }
    if (!client) { st.status = 'offline'; st.statusText = '오프라인 — 연결 안 됨 (' + st.serverUrl + ')'; return; }
    const cs = client.status;   // V4.2.1 fix: the client's own state drives the badge (an earlier sticky 'connecting' hid the online state)
    if (cs === 'open' && client.joined) {
      st.status = 'online';
      const n = st.roomState && Array.isArray(st.roomState.players) ? st.roomState.players.length : 1;
      st.statusText = `온라인 · 방 ${st.room} · ${n}명 · 지연 ${client.latencyMs != null ? Math.round(client.latencyMs) + ' ms' : '측정 중'}`;
      return;
    }
    if (cs === 'reconnecting') {
      st.status = 'reconnecting';
      st.statusText = `재연결 중… (시도 ${client.reconnectAttempt}) — ${st.serverUrl}`;
      return;
    }
    if (cs === 'open') { st.status = 'connecting'; st.statusText = '핸드셰이크 중… (join 전송)'; return; }
    if (cs === 'connecting' || cs === 'idle') { st.status = 'connecting'; st.statusText = '연결 중… ' + st.serverUrl; return; }
    if (cs === 'closed') { st.status = 'closed'; st.statusText = '오프라인 — 연결 해제됨'; return; }
    st.status = 'offline';
    st.statusText = '오프라인 — 서버 미배포';
  }

  function queueRender() {
    if (!st.open || rebuildQueued) return;
    rebuildQueued = true;
    setTimeout(() => { rebuildQueued = false; if (st.open) render(); }, 0);
  }

  // ------------------------------------------------------------------ remote players (3D clones)
  function ensurePeer(id, info) {
    if (!id || id === st.selfId) return null;
    let p = peers.get(id);
    if (!p) {
      let obj = null;
      try { obj = ctx.makeRemoteCar(info && info.carId ? info.carId : 'sedan', peerSeq++); } catch { obj = null; }
      const label = makeLabel(info && info.name ? info.name : id.slice(0, 8));
      if (obj) {
        obj.userData.mpPeer = id;
        if (label) obj.add(label);
        if (ctx.container) ctx.container.add(obj);
        obj.visible = false;
      }
      p = { id, obj, label, lastState: null, lastSeen: 0, carId: info && info.carId, name: info && info.name };
      peers.set(id, p);
      if (label) label.userData.mpOwn = true;
    }
    if (info) { if (info.carId) p.carId = info.carId; if (info.name) { p.name = info.name; updateLabel(p); } }
    return p;
  }

  function makeLabel(text) {
    try {
      const c = doc.createElement('canvas'); c.width = 256; c.height = 64;
      const x = c.getContext('2d');
      x.fillStyle = 'rgba(8,10,14,0.72)'; x.fillRect(0, 6, 256, 52);
      x.strokeStyle = 'rgba(200,169,106,0.9)'; x.lineWidth = 2; x.strokeRect(1, 7, 254, 50);
      x.fillStyle = '#F1EFEA'; x.font = '600 26px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(String(text || '').slice(0, 16), 128, 33);
      const THREE = ctx.THREE;
      if (!THREE) return null;
      const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
      const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false });
      const sp = new THREE.Sprite(mat); sp.scale.set(2.6, 0.65, 1); sp.position.set(0, 2.15, 0);
      return sp;
    } catch { return null; }
  }
  function updateLabel(p) {
    if (!p.label) return;
    try {
      const c = p.label.material.map.image; const x = c.getContext('2d');
      x.clearRect(0, 0, c.width, c.height);
      x.fillStyle = 'rgba(8,10,14,0.72)'; x.fillRect(0, 6, 256, 52);
      x.strokeStyle = 'rgba(200,169,106,0.9)'; x.lineWidth = 2; x.strokeRect(1, 7, 254, 50);
      x.fillStyle = '#F1EFEA'; x.font = '600 26px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(String(p.name || p.id.slice(0, 8)).slice(0, 16), 128, 33);
      p.label.material.map.needsUpdate = true;
    } catch { /* */ }
  }
  function removePeer(id) {
    const p = peers.get(id); if (!p) return;
    if (p.obj && p.obj.parent) p.obj.parent.remove(p.obj);   // detach only — shared traffic GLB geometries/materials are never disposed
    if (p.label && p.label.material && p.label.material.map) { try { p.label.material.map.dispose(); p.label.material.dispose(); } catch { /* */ } }
    peers.delete(id);
  }
  function clearPeers() { for (const id of [...peers.keys()]) removePeer(id); }

  function syncPeersToRoster(room) {
    const list = room && Array.isArray(room.players) ? room.players : [];
    const ids = new Set();
    for (const pl of list) {
      if (!pl || pl.id === st.selfId) continue;
      ids.add(pl.id);
      ensurePeer(pl.id, { carId: pl.carId, name: pl.name });
    }
    for (const id of [...peers.keys()]) if (!ids.has(id)) removePeer(id);
  }

  // per-frame: remote clones follow the client's interpolation buffer
  function update(dt) {
    if (!client) return;
    if (client.status === 'open' && client.joined && ctx.getLocalState) {
      const ls = ctx.getLocalState();
      if (ls) client.updateLocalState(ls);
    }
    if (peers.size && client.getInterpolatedPeers) {
      const map = client.getInterpolatedPeers();
      for (const [id, stt] of map) {
        const p = peers.get(id);
        if (!p || !p.obj || !Array.isArray(stt.pos)) continue;
        p.obj.position.set(stt.pos[0], stt.pos[1], stt.pos[2]);
        p.obj.rotation.y = typeof stt.yaw === 'number' ? stt.yaw : 0;
        p.obj.visible = true;
        p.lastState = stt; p.lastSeen = client.now();
      }
    }
    // hide clones that went quiet (> 5 s) — server relays only live states
    const now = client.now();
    for (const p of peers.values()) if (p.obj && p.obj.visible && p.lastState && now - p.lastSeen > 5000) p.obj.visible = false;
    if (st.joined || st.status === 'online') { updateStatusText(); if (st.open && now - lastRenderAt > 500) { lastRenderAt = now; render(); } }
  }

  // ------------------------------------------------------------------ connect / actions
  function destroyClient() {
    if (client) { try { client.disconnect(1000, 'user_disconnect'); } catch { /* */ } client = null; }
    clearPeers();
    st.joined = false; st.selfId = null; st.roomState = null; st.tandem = null; st.countdown = null; st.run = null; st.tick = null; st.result = null; st.welcome = null;
  }

  function connect(url, room, name) {
    const nu = normalizeWsUrl(url);
    if (!nu.ok) { st.error = { code: 'invalid_url', reason: nu.reason }; st.lastErrorText = nu.reason; updateStatusText(); queueRender(); return false; }
    st.serverUrl = nu.url; saveLS(LS_SERVER, nu.url);
    if (room != null) { st.room = String(room).trim() || 'public'; saveLS(LS_ROOM, st.room); }
    if (name != null) { st.name = String(name).trim() || '드리프터'; saveLS(LS_NAME, st.name); }
    if (st.room && !/^[a-z0-9_-]{1,24}$/.test(st.room)) st.room = st.room.toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 24) || 'public';
    destroyClient();
    st.error = null; st.lastErrorText = ''; st.dissolved = null; st.manualClose = false;
    client = new MultiplayerClient({
      url: st.serverUrl, room: st.room, name: st.name, carId: ctx.getCarId ? ctx.getCarId() : 'starter', character: ctx.getCharSpec ? characterToWire(ctx.getCharSpec()) : null,
      onOpen: () => { updateStatusText(); queueRender(); },
      onWelcome: (msg) => {
        st.welcome = { v: msg.v, id: msg.id, room: msg.room, serverTime: msg.serverTime, config: msg.config || null };
        st.selfId = msg.id; st.joined = true; st.reconnectAttempts = 0; st.error = null;
        updateStatusText(); queueRender(); toast(`멀티 접속 — 방 ${msg.room || st.room}`);
      },
      onRoomState: (room) => {
        st.roomState = room || null;
        syncPeersToRoster(room);
        if (st.selfId == null && client) st.selfId = client.id;
        updateStatusText(); queueRender();
      },
      onPeerState: (id, interp, raw) => {
        const p = peers.get(id) || ensurePeer(id, null);
        if (!p || !p.obj) return;
        const s = raw || interp;
        if (s && Array.isArray(s.pos)) { p.obj.position.set(s.pos[0], s.pos[1], s.pos[2]); p.obj.rotation.y = s.yaw || 0; p.obj.visible = true; p.lastState = interp || s; p.lastSeen = client.now(); }
      },
      onTandemMatch: (msg) => { st.tandem = msg; st.countdown = null; st.result = null; st.tick = null; queueRender(); toast('텐덤 매칭 — ' + (msg.swapped ? '역할 스왑' : '페어 성립')); },
      onTandemCountdown: (msg) => { st.countdown = msg; queueRender(); },
      onTandemStart: (msg) => { st.run = msg; st.countdown = null; queueRender(); },
      onTandemTick: (msg) => { st.tick = msg; if (st.open) queueRender(); },
      onTandemResult: (msg) => { st.result = msg; st.run = null; st.tick = null; queueRender(); try { if (audio && audio.chime) audio.chime(); } catch { /* */ } },
      onTandemDissolved: (msg) => { st.tandem = null; st.run = null; st.countdown = null; st.dissolved = msg; queueRender(); },
      // V4.3: car meet state · passenger request routing · leaderboard snapshot → forwarded to the game
      onCarMeet: (id, state) => { if (ctx.onCarMeet) { try { ctx.onCarMeet(id, state); } catch { /* */ } } },
      onPassenger: (msg) => { if (ctx.onPassenger) { try { ctx.onPassenger(msg); } catch { /* */ } } },
      onLeaderboard: (msg) => { if (ctx.onLeaderboard) { try { ctx.onLeaderboard(msg); } catch { /* */ } } },
      // V4.4: pursuit (role/state/checkpoint/bust) + used-car market (list/sold/bid/expired) → forwarded to the game
      onPursuitRole: (msg) => { if (ctx.onPursuitRole) { try { ctx.onPursuitRole(msg); } catch { /* */ } } },
      onPursuitState: (msg) => { if (ctx.onPursuitState) { try { ctx.onPursuitState(msg); } catch { /* */ } } },
      onPursuitCheckpoint: (msg) => { if (ctx.onPursuitCheckpoint) { try { ctx.onPursuitCheckpoint(msg); } catch { /* */ } } },
      onPursuitBust: (msg) => { if (ctx.onPursuitBust) { try { ctx.onPursuitBust(msg); } catch { /* */ } } },
      onMarketList: (msg) => { if (ctx.onMarketList) { try { ctx.onMarketList(msg); } catch { /* */ } } },
      onMarketSold: (msg) => { if (ctx.onMarketSold) { try { ctx.onMarketSold(msg); } catch { /* */ } } },
      onMarketBid: (msg) => { if (ctx.onMarketBid) { try { ctx.onMarketBid(msg); } catch { /* */ } } },
      onMarketExpired: (msg) => { if (ctx.onMarketExpired) { try { ctx.onMarketExpired(msg); } catch { /* */ } } },
      // V4.6: real-player tow call protocol (tow_call / tow_accept) → forwarded to the game
      onTowCall: (msg) => { if (ctx.onTowCall) { try { ctx.onTowCall(msg); } catch { /* */ } } },
      onTowAccept: (msg) => { if (ctx.onTowAccept) { try { ctx.onTowAccept(msg); } catch { /* */ } } },
      // V4.7: rare plate auction + home party broadcasts → forwarded to the game
      onPlateList: (msg) => { if (ctx.onPlateList) { try { ctx.onPlateList(msg); } catch { /* */ } } },
      onPlateBid: (msg) => { if (ctx.onPlateBid) { try { ctx.onPlateBid(msg); } catch { /* */ } } },
      onPlateSold: (msg) => { if (ctx.onPlateSold) { try { ctx.onPlateSold(msg); } catch { /* */ } } },
      onPlateExpired: (msg) => { if (ctx.onPlateExpired) { try { ctx.onPlateExpired(msg); } catch { /* */ } } },
      onPartyList: (msg) => { if (ctx.onPartyList) { try { ctx.onPartyList(msg); } catch { /* */ } } },
      onPartyOpen: (msg) => { if (ctx.onPartyOpen) { try { ctx.onPartyOpen(msg); } catch { /* */ } } },
      onPartyState: (msg) => { if (ctx.onPartyState) { try { ctx.onPartyState(msg); } catch { /* */ } } },
      onPartyClosed: (msg) => { if (ctx.onPartyClosed) { try { ctx.onPartyClosed(msg); } catch { /* */ } } },
      // V4.8: billionaire asset board broadcast → forwarded to the game
      onAssetBoard: (msg) => { if (ctx.onAssetBoard) { try { ctx.onAssetBoard(msg); } catch { /* */ } } },
      onError: (err) => {
        st.error = err || null;
        st.lastErrorText = err ? `${err.code || 'error'}${err.reason ? ' · ' + err.reason : ''}${err.fatal ? ' (fatal)' : ''}` : '';
        if (err && err.fatal) { /* the server closes the socket; onClose schedules nothing when manual */ }
        updateStatusText(); queueRender();
      },
      onClose: () => {
        st.joined = false;
        if (client && client.manualClose) { st.status = 'closed'; } else if (client) { st.status = 'reconnecting'; st.reconnectAttempts = client.reconnectAttempt; }
        updateStatusText(); queueRender();
      },
    });
    client.connect();
    updateStatusText(); queueRender();
    return true;
  }

  function disconnect() {
    st.manualClose = true;
    destroyClient();
    updateStatusText(); queueRender();
    toast('멀티 연결 해제');
  }

  function createRoom() {
    const code = 'drift-' + Math.random().toString(36).slice(2, 6);
    return connect(st.serverUrl, code, st.name);
  }
  function joinRoom(room) { return connect(st.serverUrl, room != null ? room : st.room, st.name); }
  function quickJoin() { return connect(st.serverUrl, 'public', st.name); }
  function setServerUrl(url) {
    const raw = String(url || '').trim();
    if (!raw) { st.serverUrl = ''; saveLS(LS_SERVER, ''); destroyClient(); updateStatusText(); queueRender(); return { ok: true, url: '' }; }
    const nu = normalizeWsUrl(raw);
    if (!nu.ok) { st.error = { code: 'invalid_url', reason: nu.reason }; queueRender(); return nu; }
    st.serverUrl = nu.url; saveLS(LS_SERVER, nu.url); updateStatusText(); queueRender();
    return { ok: true, url: nu.url };
  }

  function tandemAction(kind) {
    if (!client || !client.joined) { toast('서버에 연결되면 사용할 수 있습니다'); return false; }
    let r = false;
    if (kind === 'join') r = client.joinTandem();
    else if (kind === 'leave') r = client.leaveTandem();
    else if (kind === 'ready') r = client.sendReady(true);
    else if (kind === 'unready') r = client.sendReady(false);
    else if (kind === 'finish') r = client.sendFinish();
    else if (kind === 'rematch') r = client.sendRematch();
    queueRender();
    return r;
  }

  // ------------------------------------------------------------------ render (createElement + textContent only)
  function kv(box, k, v, cls) { box.appendChild(el('span', null, k)); box.appendChild(el('b', cls || null, v)); }

  function render() {
    if (!panel || !body) return;
    updateStatusText();
    if (badge) {
      badge.textContent = st.status === 'online' ? '온라인' : st.status === 'connecting' ? '연결 중' : st.status === 'reconnecting' ? '재연결 중' : '오프라인';
      badge.dataset.state = st.status;
    }
    clear(body);

    // ---- 1. connection state
    const s0 = el('div', 'v4-sec');
    const h0 = el('div', 'v4-h'); h0.appendChild(el('b', null, 'CONNECTION · 연결 상태')); h0.appendChild(el('span', null, `protocol v${PROTOCOL_VERSION}`)); s0.appendChild(h0);
    const stBox = el('div', 'mp-statusbox'); stBox.id = 'mpStatusBox'; stBox.dataset.state = st.status;
    stBox.appendChild(el('b', null, st.statusText));
    const note = st.serverUrl
      ? (st.status === 'online' ? 'Cloudflare Workers + Durable Objects 프로토콜 v1 · 20 Hz 상태 전송 · 보간 100 ms' : '실제 WebSocket 핸드셰이크(join → welcome → room)를 기다리는 중입니다')
      : 'Cloudflare Workers 서버가 아직 배포되지 않았습니다. 아래 서버 주소에 로컬(ws://localhost:8787/ws) 또는 배포된 wss://…workers.dev/ws 주소를 넣으면 실제 핸드셰이크·위치 동기화·텐덤 채점이 동작합니다.';
    stBox.appendChild(el('span', null, note));
    if (st.lastErrorText) stBox.appendChild(el('span', 'mp-err', '오류: ' + st.lastErrorText));
    s0.appendChild(stBox);
    body.appendChild(s0);

    // ---- 2. server address / identity
    const s1 = el('div', 'v4-sec');
    const h1 = el('div', 'v4-h'); h1.appendChild(el('b', null, 'SERVER · 서버 주소 설정')); s1.appendChild(h1);
    const urlIn = el('input'); urlIn.type = 'text'; urlIn.id = 'mpServerUrl'; urlIn.className = 'mp-input'; urlIn.placeholder = 'wss://snow-drift-mp.<account>.workers.dev/ws';
    urlIn.value = st.serverUrl; urlIn.spellcheck = false; urlIn.autocomplete = 'off';
    s1.appendChild(urlIn);
    const r1 = el('div', 'v4-row');
    const saveBtn = el('button', 'v4-btn dim', '주소 저장'); saveBtn.type = 'button'; saveBtn.id = 'mpSaveUrlBtn';
    saveBtn.addEventListener('click', () => { click(); const r = setServerUrl(urlIn.value); if (r.ok) toast(r.url ? '서버 주소 저장 — ' + r.url : '서버 주소 지움 (오프라인)'); else toast('주소 오류: ' + r.reason); });
    r1.appendChild(saveBtn);
    const nameIn = el('input'); nameIn.type = 'text'; nameIn.id = 'mpName'; nameIn.className = 'mp-input mp-input-sm'; nameIn.placeholder = '닉네임'; nameIn.maxLength = 16; nameIn.value = st.name;
    r1.appendChild(nameIn);
    const roomIn = el('input'); roomIn.type = 'text'; roomIn.id = 'mpRoom'; roomIn.className = 'mp-input mp-input-sm'; roomIn.placeholder = '방 코드 (예: public)'; roomIn.maxLength = 24; roomIn.value = st.room;
    r1.appendChild(roomIn);
    s1.appendChild(r1);
    s1.appendChild(el('div', 'v4-sub', `내 차량 ${ctx.getCarId ? ctx.getCarId() : '-'} · 커스텀 캐릭터 스펙 동봉 · 닉네임·방 코드는 서버에서 정제됩니다`));

    const r2 = el('div', 'v4-row');
    const mkBtn = el('button', 'v4-btn', '방 만들기'); mkBtn.type = 'button'; mkBtn.id = 'mpCreateBtn';
    mkBtn.addEventListener('click', () => { click(); const before = st.room; if (nameIn.value.trim()) st.name = nameIn.value.trim(); if (setServerUrl(urlIn.value).ok) { saveLS(LS_NAME, st.name); if (st.serverUrl) createRoom(); else toast('먼저 서버 주소를 입력하세요'); } });
    r2.appendChild(mkBtn);
    const joinBtn = el('button', 'v4-btn dim', '참가'); joinBtn.type = 'button'; joinBtn.id = 'mpJoinBtn';
    joinBtn.addEventListener('click', () => { click(); if (nameIn.value.trim()) st.name = nameIn.value.trim(); const rr = setServerUrl(urlIn.value); if (!rr.ok) { toast('주소 오류: ' + rr.reason); return; } if (!st.serverUrl) { toast('먼저 서버 주소를 입력하세요'); return; } saveLS(LS_NAME, st.name); joinRoom(roomIn.value.trim() || 'public'); });
    r2.appendChild(joinBtn);
    const quickBtn = el('button', 'v4-btn dim', '빠른 입장'); quickBtn.type = 'button'; quickBtn.id = 'mpQuickBtn';
    quickBtn.addEventListener('click', () => { click(); const rr = setServerUrl(urlIn.value); if (!rr.ok) { toast('주소 오류: ' + rr.reason); return; } if (!st.serverUrl) { toast('서버 주소를 먼저 입력하세요 — 아직 서버가 배포되지 않았습니다'); return; } if (nameIn.value.trim()) st.name = nameIn.value.trim(); saveLS(LS_NAME, st.name); quickJoin(); });
    r2.appendChild(quickBtn);
    const dcBtn = el('button', 'v4-btn dim', '연결 해제'); dcBtn.type = 'button'; dcBtn.id = 'mpDisconnectBtn';
    dcBtn.addEventListener('click', () => { click(); disconnect(); });
    r2.appendChild(dcBtn);
    s1.appendChild(r2);
    body.appendChild(s1);

    // ---- 3. room roster
    const s2 = el('div', 'v4-sec');
    const room = st.roomState;
    const h2 = el('div', 'v4-h'); h2.appendChild(el('b', null, 'ROOM · 참가자')); h2.appendChild(el('span', null, room ? `방 ${room.id} · ${PHASE_KO[room.phase] || room.phase} · ${room.playerCount || (room.players ? room.players.length : 0)}/${room.maxPlayers || 12}` : '미접속')); s2.appendChild(h2);
    if (!room || !Array.isArray(room.players) || !room.players.length) {
      s2.appendChild(el('div', 'v4-sub', st.serverUrl ? '아직 방에 들어가지 않았습니다 — 위에서 방 만들기 / 참가 / 빠른 입장을 누르세요' : '오프라인 — 서버 미배포 상태에서는 아무도 표시되지 않습니다'));
    } else {
      const list = el('div', 'mp-list');
      for (const pl of room.players) {
        const row = el('div', 'mp-row' + (pl.id === st.selfId ? ' me' : ''));
        row.dataset.id = pl.id || '';
        row.appendChild(el('b', null, (pl.name || '?') + (pl.id === st.selfId ? ' (나)' : '')));
        row.appendChild(el('span', null, `${pl.carId || '-'} · ${pl.role ? (ROLE_KO[pl.role] || pl.role) : '대기'}${pl.ready ? ' · READY' : ''}${pl.inQueue ? ' · 큐' : ''}`));
        list.appendChild(row);
      }
      s2.appendChild(list);
    }
    const tandemRow = el('div', 'v4-row');
    const qBtn = el('button', 'v4-chip' + (room && room.queue && room.queue.length ? ' on' : ''), '텐덤 대기 참가'); qBtn.type = 'button'; qBtn.id = 'mpJoinTandemBtn'; qBtn.disabled = !st.joined;
    qBtn.addEventListener('click', () => { click(); tandemAction('join'); });
    tandemRow.appendChild(qBtn);
    const rdBtn = el('button', 'v4-chip', 'READY'); rdBtn.type = 'button'; rdBtn.id = 'mpReadyBtn'; rdBtn.disabled = !st.joined;
    rdBtn.addEventListener('click', () => { click(); tandemAction('ready'); });
    tandemRow.appendChild(rdBtn);
    const lvBtn = el('button', 'v4-chip', '대기 취소'); lvBtn.type = 'button'; lvBtn.id = 'mpLeaveTandemBtn'; lvBtn.disabled = !st.joined;
    lvBtn.addEventListener('click', () => { click(); tandemAction('leave'); });
    tandemRow.appendChild(lvBtn);
    s2.appendChild(tandemRow);
    body.appendChild(s2);

    // ---- 4. LEAD / CHASE tandem state (server authoritative)
    const s3 = el('div', 'v4-sec');
    const h3 = el('div', 'v4-h'); h3.appendChild(el('b', null, 'TANDEM · LEAD / CHASE 채점')); h3.appendChild(el('span', null, st.run ? 'RUN' : st.tandem ? 'MATCHED' : '—')); s3.appendChild(h3);
    const kvBox = el('div', 'v4-kv');
    const me = st.selfId ? (room && room.players ? room.players.find((p) => p.id === st.selfId) : null) : null;
    kv(kvBox, '내 역할', me && me.role ? (ROLE_KO[me.role] || me.role) : '없음 — 텐덤 대기에 참가하세요');
    kv(kvBox, '페어', st.tandem ? `${st.tandem.pairId}${st.tandem.swapped ? ' · 역할 스왑' : ''}` : '없음');
    if (st.countdown) kv(kvBox, '카운트다운', String(st.countdown.count), 'warn');
    if (st.run) kv(kvBox, '런 남은 시간', st.tick && st.tick.remainingMs != null ? `${Math.max(0, Math.round(st.tick.remainingMs / 100) / 10)} s` : '측정 중', 'ok');   // V4.2.1: server clock (remainingMs), not the server epoch endsAt
    if (st.tick) {
      kv(kvBox, '간격 gap', `${st.tick.gap != null ? st.tick.gap.toFixed(2) : '-'} m · 근접 ${st.tick.proximity != null ? st.tick.proximity.toFixed(2) : '-'}`);
      kv(kvBox, '각도 동기', `${st.tick.angleSync != null ? st.tick.angleSync.toFixed(2) : '-'} · 속도 매칭 ${st.tick.speedMatch != null ? st.tick.speedMatch.toFixed(2) : '-'}`);
      kv(kvBox, 'LEAD 점수', `${st.tick.lead ? Math.round(st.tick.lead.score) : 0} · 콤보 ${st.tick.lead ? st.tick.lead.comboMult.toFixed(2) : '1.00'}x`, 'ok');
      kv(kvBox, 'CHASE 점수', `${st.tick.chase ? Math.round(st.tick.chase.score) : 0} · 콤보 ${st.tick.chase ? st.tick.chase.comboMult.toFixed(2) : '1.00'}x`, 'ok');
      kv(kvBox, '유효 틱', st.tick.valid ? '유효' : (st.tick.stale ? '상태 끊김' : '무효'), st.tick.valid ? 'ok' : 'warn');
    } else if (!st.tandem) kv(kvBox, '채점', '텐덤이 성립되면 서버가 200 ms마다 7 m 근접·각도·속도를 채점합니다');
    s3.appendChild(kvBox);
    if (st.result) {
      const res = el('div', 'mp-result'); res.id = 'mpResult';
      const win = (st.result.players || []).find((p) => p.id === st.result.winnerId);
      res.appendChild(el('b', null, st.result.draw ? '무승부' : `승자: ${win ? win.name : st.result.winnerId}`));
      for (const p of (st.result.players || [])) res.appendChild(el('span', null, `${p.name} · ${ROLE_KO[p.role] || p.role} · ${Math.round(p.score)}점 · 최고 콤보 ${(p.bestComboMs / 1000).toFixed(1)}s · 샘플 ${p.samples}`));
      res.appendChild(el('span', null, `사유 ${st.result.reason} · ${(st.result.durationMs / 1000).toFixed(1)} s · 리플레이 ${st.result.replay ? st.result.replay.frameCount : 0} 프레임`));
      s3.appendChild(res);
      const rr = el('div', 'v4-row');
      const fb = el('button', 'v4-btn dim', '런 종료 요청'); fb.type = 'button'; fb.id = 'mpFinishBtn'; fb.disabled = !st.joined;
      fb.addEventListener('click', () => { click(); tandemAction('finish'); });
      rr.appendChild(fb);
      const rb = el('button', 'v4-btn', '재대결 (역할 스왑)'); rb.type = 'button'; rb.id = 'mpRematchBtn'; rb.disabled = !st.joined;
      rb.addEventListener('click', () => { click(); tandemAction('rematch'); });
      rr.appendChild(rb);
      s3.appendChild(rr);
    } else {
      const rr = el('div', 'v4-row');
      const fb = el('button', 'v4-btn dim', '런 종료 요청'); fb.type = 'button'; fb.id = 'mpFinishBtn'; fb.disabled = !st.joined || !st.run;
      fb.addEventListener('click', () => { click(); tandemAction('finish'); });
      rr.appendChild(fb);
      s3.appendChild(rr);
    }
    body.appendChild(s3);

    // ---- 5. live stats
    const s4 = el('div', 'v4-sec');
    const h4 = el('div', 'v4-h'); h4.appendChild(el('b', null, 'NET · 실시간')); s4.appendChild(h4);
    const kv2 = el('div', 'v4-kv');
    kv(kv2, '원격 플레이어', `${peers.size}명 · 클론 ${[...peers.values()].filter((p) => p.obj).length}개`);
    kv(kv2, '송수신', client ? `state ${client.stats.stateSent} · send ${client.stats.sent} · recv ${client.stats.recv} · drop ${client.stats.dropped} · 재연결 ${client.stats.reconnects}` : '—');
    kv(kv2, '보간 지연', client ? `${client.interpDelayMs} ms · ${client.sendHz} Hz 전송` : '—');
    s4.appendChild(kv2);
    s4.appendChild(el('div', 'v4-sub', 'AI 라이벌은 넣지 않습니다 — 여기 표시되는 원격 차량은 실제로 접속한 플레이어의 서버 중계 상태입니다.'));
    body.appendChild(s4);
    if (ctx.onRender) ctx.onRender();
  }

  function open() {
    if (!panel) return;
    if (ctx.closeMenus) ctx.closeMenus();
    panel.classList.add('open');
    st.open = true;
    updateStatusText();
    render();
    click();
  }
  function close() { if (panel) panel.classList.remove('open'); st.open = false; }

  if (closeBtn) closeBtn.addEventListener('click', () => close());

  function state() {
    return {
      open: st.open, status: st.status, statusText: st.statusText, serverUrl: st.serverUrl, room: st.room, name: st.name,
      joined: st.joined, selfId: st.selfId, error: st.lastErrorText || null,
      roomState: st.roomState ? { id: st.roomState.id, phase: st.roomState.phase, playerCount: st.roomState.playerCount, players: (st.roomState.players || []).map((p) => ({ id: p.id, name: p.name, carId: p.carId, role: p.role, ready: p.ready, inQueue: p.inQueue, pairId: p.pairId })) } : null,
      welcome: st.welcome,
      tandem: st.tandem ? { pairId: st.tandem.pairId, swapped: !!st.tandem.swapped, players: st.tandem.players } : null,
      countdown: st.countdown ? { count: st.countdown.count, runId: st.countdown.runId } : null,
      run: st.run ? { runId: st.run.runId, leadId: st.run.leadId, chaseId: st.run.chaseId, durationMs: st.run.durationMs } : null,
      tick: st.tick ? { valid: st.tick.valid, stale: st.tick.stale, gap: st.tick.gap, proximity: st.tick.proximity, angleSync: st.tick.angleSync, speedMatch: st.tick.speedMatch, elapsedMs: st.tick.elapsedMs, remainingMs: st.tick.remainingMs, lead: st.tick.lead, chase: st.tick.chase } : null,
      result: st.result ? { reason: st.result.reason, winnerId: st.result.winnerId, draw: st.result.draw, players: (st.result.players || []).map((p) => ({ id: p.id, name: p.name, role: p.role, score: p.score })) } : null,
      peers: [...peers.values()].map((p) => ({ id: p.id, name: p.name, carId: p.carId, hasObj: !!p.obj, visible: !!(p.obj && p.obj.visible), pos: p.obj ? p.obj.position.toArray().map((x) => +x.toFixed(2)) : null, yaw: p.obj ? +p.obj.rotation.y.toFixed(3) : null })),
      stats: client ? { ...client.stats } : null,
      reconnectAttempt: client ? client.reconnectAttempt : 0,
      panelText: body ? body.textContent.slice(0, 2500) : '',
    };
  }

  return {
    open, close, connect, disconnect, createRoom, joinRoom, quickJoin, setServerUrl,
    joinTandem: () => tandemAction('join'), leaveTandem: () => tandemAction('leave'), sendReady: (v) => (client && client.joined ? client.sendReady(v !== false) : false),
    sendFinish: () => tandemAction('finish'), sendRematch: () => tandemAction('rematch'),
    update, state, render,
    get client() { return client; },
    normalizeWsUrl, characterToWire,
    isOpen: () => st.open,
    _st: st,
  };
}
