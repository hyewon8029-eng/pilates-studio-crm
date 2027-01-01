// SNOW DRIFT 3D — V4.4 dawn rest stops · food buffs · photo spot stamps (logic + Canvas 2D photo compositor).
//
//  · 2 rest stops on the 30 km loop: 숲속 휴게소 (forest rest stop, by the existing reststop landmark) and
//    해안 전망 휴게소 (coast overlook rest stop, new pad + warm tungsten lamps + menu board).
//    Slow down (≤ 20 km/h) inside the rest_stop_zone to register the stop; only then can you order food.
//  · 4 real foods with real effects (원 deducted, eating animation 2.2–3 s, then the buff is applied):
//      소떡소떡 120   수배 진정 — pursuit heat −1, vehicle health +10
//      휴게소 우동 180  든든한 한 끼 — vehicle health +35, fuel tank +15 %
//      얼큰 라면 150   드리프트 집중 — 45 s lateral grip ×1.10 (applies to real & arcade handling)
//      따뜻한 아메리카노 90 야간 시야 — 60 s cabin ambient ×1.35 + headlights forced on
//    Each food has a repurchase cooldown; counts are saved in save.v44.foodCounts.
//  · 3 photo spots (2 rest stops + 인제 전망대): press P or the button at the spot → the live WebGL frame is
//    composited on a Canvas 2D frame (gold border · place · date · car name · stamp seal) → real PNG data URL
//    (download / preview). First photo at a spot collects its stamp (save.v44.stamps, persisted by the game) and
//    pays a one-time +200,000 원 reward. Taking the photo again refreshes the picture without paying twice.

export const REST_STOP_DEFAULTS = {
  ZONE_RADIUS: 14, ZONE_SPEED_KMH: 20, PHOTO_RADIUS: 12, STAMP_REWARD: 200000,
  PHOTO_SIZE: { w: 1280, h: 800 },
};

export const REST_STOPS = [
  { id: 'rest-forest', name: '숲속 휴게소', en: 'FOREST REST STOP', anchor: 'landmark:reststop', s: 7340, lat: 4.35, radius: 14, inje: false, zone: 'rest' },
  { id: 'rest-coast', name: '해안 전망 휴게소', en: 'COAST OVERLOOK REST STOP', anchor: 'fixed', s: 20050, lat: 4.35, radius: 14, inje: false, zone: 'coast' },
];
export const REST_STOP_IDS = REST_STOPS.map((s) => s.id);

export const PHOTO_SPOTS = [
  { id: 'photo-forest', stopId: 'rest-forest', name: '숲속 휴게소', en: 'FOREST REST STOP', s: 7340, lat: 4.35, radius: 12, inje: false, no: 1 },
  { id: 'photo-coast', stopId: 'rest-coast', name: '해안 전망 휴게소', en: 'COAST OVERLOOK', s: 20050, lat: 4.35, radius: 12, inje: false, no: 2 },
  { id: 'photo-inje', stopId: null, name: '인제 전망대', en: 'INJE VIEWPOINT', s: 1980, lat: -7.6, radius: 14, inje: true, no: 3 },
];
export const PHOTO_SPOT_IDS = PHOTO_SPOTS.map((p) => p.id);

export const FOOD_MENU = [
  {
    id: 'sotteok', name: '소떡소떡', en: 'SAUSAGE & RICE CAKE SKEWER', price: 8000, eatSec: 2.2, cooldownSec: 40,
    buff: { id: 'calm', label: '수배 진정', desc: '수배도 −1 · 차량 체력 +10', timed: false }, phrase: '뜨끈한 소떡소떡 — 속이 풀린다',
  },
  {
    id: 'udon', name: '휴게소 우동', en: 'REST STOP UDON', price: 15000, eatSec: 3.0, cooldownSec: 60,
    buff: { id: 'meal', label: '든든한 한 끼', desc: '차량 체력 +35 · 연료 +15%', timed: false }, phrase: '가쓰오 향이 퍼진다 — 기운이 난다',
  },
  {
    id: 'ramen', name: '얼큰 라면', en: 'SPICY RAMEN', price: 6500, eatSec: 2.6, cooldownSec: 60,
    buff: { id: 'drift_focus', label: '드리프트 집중', desc: '45초간 횡방향 그립 ×1.10', timed: true, durationSec: 45 }, phrase: '얼큰하다 — 손이 바짝 달라붙는다',
  },
  {
    id: 'americano', name: '따뜻한 아메리카노', en: 'HOT AMERICANO', price: 4000, eatSec: 2.0, cooldownSec: 30,
    buff: { id: 'night_vision', label: '야간 시야', desc: '60초간 실내 앰비언트 ×1.35 · 전조등 강제 점등', timed: true, durationSec: 60 }, phrase: '쌉싸름한 커피 — 눈이 번쩍 뜬다',
  },
];
export const FOOD_IDS = FOOD_MENU.map((f) => f.id);
export const foodById = (id) => FOOD_MENU.find((f) => f.id === id) || null;
export const spotById = (id) => PHOTO_SPOTS.find((p) => p.id === id) || null;
export const stopById = (id) => REST_STOPS.find((s) => s.id === id) || null;

function stampDate(ts) {
  try {
    const d = new Date(ts);
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
  } catch (e) { return ''; }
}

export function createRestStop(opts = {}) {
  const C = { ...REST_STOP_DEFAULTS, ...(opts.constants || {}) };
  const save = opts.save || null;
  const persist = opts.persist || (() => {});
  const applyBuff = opts.applyBuff || (() => ({}));
  const now = opts.now || (() => Date.now());
  const st = {
    time: 0, nearStopId: null, inZoneStopId: null, zoneInsideSec: 0, zoneEntries: 0, zoneFirstAt: null,
    eating: null, cooldowns: {}, buffs: {}, lastBuff: null, purchases: 0, spent: 0,
    photos: 0, lastPhoto: null, nearPhotoId: null, photoTaken: 0, rewardPaid: 0,
    nearStop: false, inZone: false,
  };
  const listeners = [];
  const emit = (ev) => { for (const fn of listeners) { try { fn(ev); } catch (e) { /* */ } } return ev; };

  function v44(s) {
    const sv = s || save;
    if (!sv) return null;
    if (!sv.v44 || typeof sv.v44 !== 'object') sv.v44 = {};
    const v = sv.v44;
    if (!v.stamps || typeof v.stamps !== 'object') v.stamps = {};
    if (!v.foodCounts || typeof v.foodCounts !== 'object') v.foodCounts = {};
    if (typeof v.photoCount !== 'number') v.photoCount = 0;
    if (typeof v.stampCoins !== 'number') v.stampCoins = 0;
    return v;
  }

  function setTime(t) { st.time = Math.max(0, Number(t) || 0); }

  // per-frame: zone state, eating progress, buff expiry (main computes the distances)
  function update(dt, zoneStopId, nearStopId) {
    dt = Math.max(0, Math.min(0.25, Number(dt) || 0));
    const prevZone = st.inZoneStopId;
    st.inZoneStopId = zoneStopId && stopById(zoneStopId) ? zoneStopId : null;
    st.nearStopId = nearStopId && stopById(nearStopId) ? nearStopId : null;
    st.inZone = !!st.inZoneStopId; st.nearStop = !!st.nearStopId;
    if (st.inZoneStopId) {
      st.zoneInsideSec += dt;
      if (st.inZoneStopId !== prevZone) { st.zoneEntries += 1; st.zoneFirstAt = st.time; }
    }
    // eating progress → completes the buff
    if (st.eating) {
      st.eating.t += dt;
      if (st.eating.t >= st.eating.dur - 1e-9) finishEating();
    }
    // buff expiry is derived from st.time (checks in buffActive) — emit once when a buff ends
    for (const id of Object.keys(st.buffs)) {
      const b = st.buffs[id];
      if (b && b.until != null && st.time >= b.until) { delete st.buffs[id]; emit({ type: 'buff_end', foodId: id }); }
    }
    return snapshot();
  }

  function buffActive(foodId) {
    const f = foodById(foodId);
    if (!f || !f.buff.timed) return false;
    const b = st.buffs[foodId];
    return !!(b && st.time < b.until);
  }
  function activeBuffs() {
    const out = {};
    for (const f of FOOD_MENU) {
      if (!f.buff.timed) continue;
      const b = st.buffs[f.id];
      if (b && st.time < b.until) out[f.id] = { id: f.buff.id, label: f.buff.label, desc: f.buff.desc, left: +(b.until - st.time).toFixed(1), until: b.until };
    }
    return out;
  }
  function cooldownLeft(foodId) {
    const until = st.cooldowns[foodId];
    return until != null && st.time < until ? +(until - st.time).toFixed(1) : 0;
  }

  // buy → coins deducted now, eating animation starts; the buff is applied when the eating timer completes.
  function buyFood(foodId) {
    const f = foodById(foodId);
    if (!f) return { ok: false, reason: 'bad_food' };
    if (!save) return { ok: false, reason: 'no_save' };
    if (!st.inZoneStopId) return { ok: false, reason: 'not_in_zone' };
    if (st.eating) return { ok: false, reason: 'eating' };
    if (cooldownLeft(foodId) > 0) return { ok: false, reason: 'cooldown', left: cooldownLeft(foodId) };
    if ((save.coins || 0) < f.price) return { ok: false, reason: 'coins', need: f.price, have: save.coins || 0 };
    save.coins -= f.price;
    save.stats = save.stats || {};
    save.stats.spent = (save.stats.spent || 0) + f.price;
    st.spent += f.price; st.purchases += 1;
    st.eating = { foodId, name: f.name, t: 0, dur: f.eatSec, price: f.price };
    emit({ type: 'food_start', foodId, price: f.price });
    return { ok: true, eating: { ...st.eating }, coins: save.coins };
  }

  function finishEating() {
    const e = st.eating; st.eating = null;
    if (!e) return null;
    const f = foodById(e.foodId);
    if (!f) return null;
    const result = { foodId: f.id, name: f.name, buff: { ...f.buff }, applied: {} };
    try { result.applied = applyBuff(f, save, st) || {}; } catch (err) { result.applied = { error: String(err).slice(0, 80) }; }
    if (f.buff.timed) st.buffs[f.id] = { until: st.time + f.buff.durationSec, startedAt: st.time };
    st.cooldowns[f.id] = st.time + f.cooldownSec;
    const sv = v44(save);
    if (sv) { sv.foodCounts[f.id] = (sv.foodCounts[f.id] || 0) + 1; }
    st.lastBuff = { foodId: f.id, label: f.buff.label, desc: f.buff.desc, applied: result.applied, at: st.time };
    persist();
    emit({ type: 'buff', foodId: f.id, buff: f.buff, applied: result.applied });
    return result;
  }

  // photo spot
  function photoInfo() {
    const sv = v44(save);
    return PHOTO_SPOTS.map((p) => {
      const s = sv && sv.stamps[p.id] ? sv.stamps[p.id] : null;
      return { id: p.id, no: p.no, name: p.name, en: p.en, s: p.s, lat: p.lat, inje: !!p.inje, radius: p.radius, corridor: p.corridor || null, stamped: !!s, stamp: s ? { ...s } : null };
    });
  }
  function hasStamp(spotId) { const sv = v44(save); return !!(sv && sv.stamps[spotId]); }
  function stampCount() { const sv = v44(save); return sv ? PHOTO_SPOT_IDS.filter((id) => !!sv.stamps[id]).length : 0; }

  // composeFn({ spot, date, carName, brand, stampNo, hasStamp, stampReward }) → { dataUrl, width, height }
  function takePhoto(spot, composeFn, meta = {}) {
    if (!spot) return { ok: false, reason: 'bad_spot' };
    const sv = v44(save);
    if (!sv) return { ok: false, reason: 'no_save' };
    const ts = now();
    const date = meta.date || stampDate(ts);
    const isNew = !sv.stamps[spot.id];
    const no = spot.no || (PHOTO_SPOT_IDS.indexOf(spot.id) + 1);
    let composed;
    try { composed = composeFn({ spot, date, carName: meta.carName || '', brand: meta.brand || '', stampNo: no, hasStamp: true, newStamp: isNew }); }
    catch (err) { return { ok: false, reason: 'compose_failed', error: String(err).slice(0, 120) }; }
    if (!composed || typeof composed.dataUrl !== 'string' || !composed.dataUrl.startsWith('data:image/png')) return { ok: false, reason: 'no_png' };
    let reward = 0;
    if (isNew) {
      sv.stamps[spot.id] = { at: ts, date, carId: meta.carId || '', carName: meta.carName || '', place: spot.name };
      reward = C.STAMP_REWARD;
      sv.stampCoins = (sv.stampCoins || 0) + reward;
      if (save) { save.coins = (save.coins || 0) + reward; save.stats = save.stats || {}; save.stats.earned = (save.stats.earned || 0) + reward; save.stats.stampCoins = (save.stats.stampCoins || 0) + reward; }
      st.rewardPaid += reward;
    }
    sv.photoCount = (sv.photoCount || 0) + 1;
    st.photos += 1; st.photoTaken += 1;
    st.lastPhoto = { spotId: spot.id, place: spot.name, dataUrl: composed.dataUrl, width: composed.width || 0, height: composed.height || 0, bytes: composed.dataUrl.length, date, carName: meta.carName || '', newStamp: isNew, reward, no };
    persist();
    emit({ type: 'photo', spotId: spot.id, newStamp: isNew, reward, bytes: st.lastPhoto.bytes });
    return { ok: true, spot: { id: spot.id, name: spot.name, en: spot.en, no }, dataUrl: composed.dataUrl, width: st.lastPhoto.width, height: st.lastPhoto.height, bytes: st.lastPhoto.bytes, date, newStamp: isNew, reward, stampCount: stampCount(), coins: save ? save.coins : null };
  }

  function snapshot() {
    return {
      time: +st.time.toFixed(2), nearStopId: st.nearStopId, inZoneStopId: st.inZoneStopId, inZone: st.inZone, nearStop: st.nearStop,
      zoneInsideSec: +st.zoneInsideSec.toFixed(2), zoneEntries: st.zoneEntries,
      eating: st.eating ? { ...st.eating, progress: +(st.eating.t / st.eating.dur).toFixed(3) } : null,
      cooldowns: Object.fromEntries(FOOD_IDS.map((id) => [id, cooldownLeft(id)])),
      buffs: activeBuffs(), lastBuff: st.lastBuff ? { ...st.lastBuff } : null,
      purchases: st.purchases, spent: st.spent, photos: st.photos, photoTaken: st.photoTaken, rewardPaid: st.rewardPaid,
      nearPhotoId: st.nearPhotoId,
      stampCount: stampCount(), stamps: photoInfo(),
      lastPhoto: st.lastPhoto ? { ...st.lastPhoto, dataUrl: undefined, hasDataUrl: !!st.lastPhoto.dataUrl } : null,
    };
  }

  return {
    setTime, update, buyFood, buffActive, activeBuffs, cooldownLeft, hasStamp, stampCount, photoInfo, takePhoto,
    snapshot, state: snapshot, constants: C, _st: st,
    onChange: (fn) => { listeners.push(fn); return () => { const i = listeners.indexOf(fn); if (i >= 0) listeners.splice(i, 1); }; },
  };
}

// ------------------------------------------------------------------ Canvas 2D photo frame compositor (browser only)
// Composites the live WebGL frame (PNG data URL) into a stamped photo: gold frame, place name, date, car name,
// stamp seal. Returns a real PNG data URL. Pure 2D canvas — no DOM injection, no innerHTML.
export async function buildPhotoDataUrl({ frameDataUrl, frameCanvas = null, spot, date, carName, brand, stampNo = 1, totalStamps = 3, newStamp = false, width = 1280, height = 800, cell }) {
  if (typeof document === 'undefined') return null;
  const cv = document.createElement('canvas'); cv.width = width; cv.height = height;
  const x = cv.getContext('2d');
  if (!x) return null;
  x.fillStyle = '#0a0c11'; x.fillRect(0, 0, width, height);
  if (frameCanvas) {
    try {
      const iw = frameCanvas.width || width, ih = frameCanvas.height || height;
      const sc = Math.max(width / iw, height / ih);
      const dw = iw * sc, dh = ih * sc;
      x.drawImage(frameCanvas, (width - dw) / 2, (height - dh) / 2, dw, dh);
    } catch (e) { /* keep dark bg */ }
  } else if (frameDataUrl) {
    const img = new Image();
    await new Promise((res) => { img.onload = res; img.onerror = res; img.src = frameDataUrl; });
    try {
      // cover-fit the captured frame
      const iw = img.naturalWidth || width, ih = img.naturalHeight || height;
      const sc = Math.max(width / iw, height / ih);
      const dw = iw * sc, dh = ih * sc;
      x.drawImage(img, (width - dw) / 2, (height - dh) / 2, dw, dh);
    } catch (e) { /* keep dark bg */ }
  }
  // dark gradient bottom + top for legibility
  let g = x.createLinearGradient(0, height * 0.62, 0, height);
  g.addColorStop(0, 'rgba(6,8,12,0)'); g.addColorStop(0.55, 'rgba(6,8,12,0.72)'); g.addColorStop(1, 'rgba(6,8,12,0.94)');
  x.fillStyle = g; x.fillRect(0, height * 0.62, width, height * 0.38);
  g = x.createLinearGradient(0, 0, 0, height * 0.22);
  g.addColorStop(0, 'rgba(6,8,12,0.72)'); g.addColorStop(1, 'rgba(6,8,12,0)');
  x.fillStyle = g; x.fillRect(0, 0, width, height * 0.22);
  // gold double frame
  x.strokeStyle = 'rgba(200,169,106,0.95)'; x.lineWidth = 3; x.strokeRect(22, 22, width - 44, height - 44);
  x.strokeStyle = 'rgba(200,169,106,0.38)'; x.lineWidth = 1; x.strokeRect(34, 34, width - 68, height - 68);
  // top-left header
  x.fillStyle = 'rgba(241,239,234,0.72)'; x.font = '600 18px "Inter", "Noto Sans KR", system-ui, sans-serif';
  x.textBaseline = 'alphabetic';
  x.fillText('SNOW DRIFT 3D  ·  PHOTO SPOT', 58, 82);
  x.fillStyle = '#E3C98E'; x.font = '700 62px "Noto Sans KR", "Inter", system-ui, sans-serif';
  x.fillText(spot?.name || 'PHOTO SPOT', 56, height - 168);
  x.fillStyle = 'rgba(241,239,234,0.62)'; x.font = '600 20px "Inter", system-ui, sans-serif';
  x.fillText(`${(spot?.en || '')}  ·  NO.${String(stampNo).padStart(2, '0')}`, 60, height - 128);
  x.fillStyle = '#F1EFEA'; x.font = '700 30px "Noto Sans KR", "Inter", system-ui, sans-serif';
  x.fillText(`${carName || 'MY CAR'}${brand ? '  ·  ' + brand : ''}`, 58, height - 76);
  x.fillStyle = 'rgba(241,239,234,0.66)'; x.font = '500 20px "Inter", "Noto Sans KR", system-ui, sans-serif';
  x.fillText(date || '', 58, height - 44);
  // stamp seal (bottom right)
  const cx = width - 156, cy = height - 138, R = 76;
  x.save();
  x.translate(cx, cy); x.rotate(-0.16);
  x.beginPath(); x.arc(0, 0, R, 0, Math.PI * 2);
  x.fillStyle = 'rgba(10,12,16,0.62)'; x.fill();
  x.lineWidth = 4; x.strokeStyle = newStamp ? '#E3C98E' : 'rgba(127,198,160,0.9)'; x.stroke();
  x.beginPath(); x.arc(0, 0, R - 12, 0, Math.PI * 2); x.lineWidth = 1.5; x.strokeStyle = 'rgba(241,239,234,0.5)'; x.stroke();
  x.fillStyle = newStamp ? '#E3C98E' : '#7FC6A0'; x.textAlign = 'center';
  x.font = '800 17px "Inter", system-ui, sans-serif'; x.fillText('STAMP', 0, -26);
  x.font = '800 36px "Inter", system-ui, sans-serif'; x.fillText(`${stampNo}/${totalStamps}`, 0, 10);
  x.font = '600 14px "Noto Sans KR", system-ui, sans-serif'; x.fillStyle = 'rgba(241,239,234,0.78)';
  x.fillText(String(spot?.name || '').slice(0, 10), 0, 38);
  x.restore();
  // caption strip
  if (newStamp) {
    x.fillStyle = '#E3C98E'; x.font = '700 16px "Inter", "Noto Sans KR", system-ui, sans-serif'; x.textAlign = 'left';
    x.fillText('NEW STAMP  ·  +200,000 WON', 58, 118);
  }
  // PNG encode: a small in-JS encoder (CompressionStream deflate + CRC32) first — canvas.toDataURL('image/png') is fine in
  // real browsers but on software-GL headless environments its very first call blocks ~18 s; the JS path takes ~0.2 s.
  let dataUrl = '';
  if (typeof CompressionStream !== 'undefined') { try { dataUrl = await canvasToPngDataUrl(cv); } catch (e) { dataUrl = ''; } }
  if (!dataUrl) { try { dataUrl = cv.toDataURL('image/png'); } catch (e) { return null; } }
  return { dataUrl, width, height, bytes: dataUrl.length };
}

// ---- minimal PNG encoder (RGB8, filter 0) → data:image/png;base64 — no dependency on the browser PNG codec ------------
const PNG_CRC_TABLE = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n += 1) { let c = n; for (let k = 0; k < 8; k += 1) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1); t[n] = c >>> 0; } return t; })();
function pngCrc32(u8, start, len) { let c = 0xFFFFFFFF; for (let i = start; i < start + len; i += 1) c = PNG_CRC_TABLE[(c ^ u8[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function pngChunk(type, data) {
  const out = new Uint8Array(12 + data.length); const dv = new DataView(out.buffer);
  dv.setUint32(0, data.length);
  for (let i = 0; i < 4; i += 1) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  dv.setUint32(8 + data.length, pngCrc32(out, 4, 4 + data.length));
  return out;
}
export async function canvasToPngDataUrl(cv) {
  const w = cv.width, h = cv.height;
  const rgba = cv.getContext('2d').getImageData(0, 0, w, h).data;
  const stride = 1 + w * 3; const raw = new Uint8Array(stride * h);
  for (let y = 0; y < h; y += 1) {
    const ro = y * stride; raw[ro] = 0;
    let si = y * w * 4;
    for (let px = 0; px < w; px += 1) { raw[ro + 1 + px * 3] = rgba[si]; raw[ro + 2 + px * 3] = rgba[si + 1]; raw[ro + 3 + px * 3] = rgba[si + 2]; si += 4; }
  }
  const stream = new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate'));
  const comp = new Uint8Array(await new Response(stream).arrayBuffer());
  const ihdr = new Uint8Array(13); const dv = new DataView(ihdr.buffer);
  dv.setUint32(0, w); dv.setUint32(4, h); ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const chunks = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), pngChunk('IHDR', ihdr), pngChunk('IDAT', comp), pngChunk('IEND', new Uint8Array(0))];
  let total = 0; for (const ch of chunks) total += ch.length;
  const out = new Uint8Array(total); let o = 0; for (const ch of chunks) { out.set(ch, o); o += ch.length; }
  let bin = ''; const CH = 0x8000;
  for (let i = 0; i < out.length; i += CH) bin += String.fromCharCode.apply(null, out.subarray(i, i + CH));
  return 'data:image/png;base64,' + btoa(bin);
}
