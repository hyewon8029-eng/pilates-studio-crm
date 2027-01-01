// SNOW DRIFT 3D — V4.15 실녹음 배기음 레이어 (muted.io "Free Sample Pack: Performance Cars" CC0 프리뷰 실녹음 가공)
//  · assets/audio/exhaust/<family>.ogg (12 엔진 계열) 을 fetch → decodeAudioData → 루프 재생
//  · RPM에 따라 playbackRate(피치) · 스로틀/부하에 따라 게인·로우패스가 실시간으로 변한다.
//  · 변속 컷/백파이어/팝앤뱅은 기존 엔진 보이스(audio_profiles.js)의 합성 레이어가 함께 담당하고,
//    이 레이어는 변속 순간 게인을 살짝 눌러(컷) 실제 배기음 질감을 앞세운다.
//  · EV(ev_whine)는 녹음 파일 없음(합성 인버터 톤 유지) — credits/ASSETS_LICENSE 에 정직 기록.
import { ENGINE_FAMILIES, CAR_ENGINE_V415 } from './car_finish_v415.js';
// V4.20: core ↔ HD pack seam — an installed exhaust_lossless pack overrides audio/exhaust/*.ogg with its lossless payload
import { assetUrl } from './asset_loader.js';

// V4.18: the recorded-exhaust layer is no longer gated to the 5 V4.15 sample cars — every car in
// CAR_ENGINE_V415 (52/52) plays its engine-family recording. Only ev_whine has no file (EV inverter tone
// stays synthesised by audio_profiles.js — an EV has no exhaust note to record).
function inferFamily(carId) {
  const id = String(carId || '').toLowerCase();
  if (/(^ev$|_ev$|rgs_van|electric|volt|cyber)/.test(id)) return 'ev_whine';
  if (/(race|f1|hyper)/.test(id)) return 'f1_v10';
  if (/(gto|centenario|ferrari|lambo|supercar|gt$|limousine|limo)/.test(id)) return 'v12';
  if (/(muscle|police|pickup|truck_flat|offroader)/.test(id)) return 'v8_muscle';
  if (/(bus|truck|fire|ambulance|garbage|tractor|diesel|suv$|k_suv)/.test(id)) return 'diesel';
  if (/(911|coupe|flat6|boxer)/.test(id)) return 'flat6';
  if (/(miata|sedan|redcar|hatch|sport$)/.test(id)) return 'i4_turbo';
  return 'i6';
}

export function sampleFamilyFor(carId) {
  const fid = CAR_ENGINE_V415[carId] || inferFamily(carId);
  const fam = ENGINE_FAMILIES[fid];
  if (!fam || !fam.file) return null;
  return { id: fid, ...fam };
}

// audit helper (capture/verification): per-car family, recording availability, synth base
export function exhaustMappingAudit(carIds) {
  return (carIds || []).map((id) => {
    const fid = CAR_ENGINE_V415[id] || inferFamily(id);
    const fam = ENGINE_FAMILIES[fid];
    return { id, family: fid || null, mapped: !!CAR_ENGINE_V415[id], recorded: !!(fam && fam.file), file: fam ? fam.file : null, layout: fam ? fam.layout : null, synth: fam ? fam.synth : null };
  });
}

const bufferCache = new Map();   // familyId → { promise, buffer, error, url, bytes }
export function preloadExhaustFamily(ctx, fid) {
  const fam = ENGINE_FAMILIES[fid]; if (!fam || !fam.file) return Promise.resolve(null);
  if (bufferCache.has(fid)) return bufferCache.get(fid).promise;
  const rec = { promise: null, buffer: null, error: null, url: fam.file, bytes: 0, decoded: false };
  rec.promise = (async () => {
    try {
      const res = await fetch(assetUrl(fam.file));
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const ab = await res.arrayBuffer(); rec.bytes = ab.byteLength;
      rec.buffer = await ctx.decodeAudioData(ab.slice(0));
      rec.decoded = true;
      return rec;
    } catch (e) { rec.error = String(e && e.message || e); return rec; }
  })();
  bufferCache.set(fid, rec);
  return rec.promise;
}
export function exhaustSampleStats() {
  const out = {};
  for (const [k, v] of bufferCache) out[k] = { url: v.url, bytes: v.bytes, decoded: v.decoded, error: v.error, duration: v.buffer ? +v.buffer.duration.toFixed(2) : 0 };
  return out;
}

// engine voice companion: real-recorded exhaust loop driven by rpm / throttle
export function createExhaustSampleLayer(ctx, destination, carId, opts = {}) {
  const fam = sampleFamilyFor(carId);
  if (!fam) return null;
  const level = opts.level !== undefined ? opts.level : 1.0;
  const out = ctx.createGain(); out.gain.value = 0.0001; out.connect(destination);
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.Q.value = 0.7; lp.connect(out);
  const src = ctx.createBufferSource(); src.loop = true; src.connect(lp);
  const rec = { fam, ctx, out, lp, src, loaded: false, error: null, started: false, cutUntil: -1, last: null, disposed: false, bytes: 0, duration: 0, rate: 0, gain: 0 };
  preloadExhaustFamily(ctx, fam.id).then((r) => {
    if (rec.disposed) return;
    if (!r || !r.buffer) { rec.error = (r && r.error) || 'load failed'; return; }
    rec.bytes = r.bytes; rec.duration = r.buffer.duration;
    src.buffer = r.buffer;
    try { src.start(0); rec.started = true; rec.loaded = true; } catch (e) { rec.error = String(e && e.message || e); }
  });

  function rateFor(rpm, redlineOverride) {
    const red = redlineOverride || fam.redline;
    const actual = fam.idleRpm + Math.max(0, Math.min(1.12, rpm)) * (red - fam.idleRpm);
    const r = fam.rateIdle + (fam.rateRedline - fam.rateIdle) * Math.pow(Math.max(0, Math.min(1.12, (actual - fam.idleRpm) / (red - fam.idleRpm))), 1.0);
    return Math.max(0.35, Math.min(2.4, r));
  }

  rec.update = function update(state = {}, dt = 1 / 60) {
    if (rec.disposed) return rec.last;
    const now = ctx.currentTime;
    if (state.walking) { out.gain.setTargetAtTime(0.0001, now, 0.12); rec.gain = 0; return rec.last; }
    const rpm = state.rpm == null ? 0.1 : state.rpm;
    const thr = state.throttle == null ? 0 : Math.max(0, Math.min(1, state.throttle));
    const modeMul = state.exhaust === 'track' ? 1.32 : state.exhaust === 'sport' ? 1.08 : 0.82;
    const rate = rateFor(rpm, state.redline);
    const g = (0.10 + 0.55 * thr + 0.32 * rpm) * fam.gain * level * modeMul * 0.42;
    const cut = now < rec.cutUntil ? 0.35 : 1.0;
    if (rec.started) {
      src.playbackRate.setTargetAtTime(rate, now, 0.05);
      lp.frequency.setTargetAtTime(320 + rpm * 3600 + thr * 1700, now, 0.06);
      out.gain.setTargetAtTime(Math.max(0.0001, g * cut), now, 0.045);
    }
    rec.gain = g * cut; rec.rate = rate;
    rec.last = { rpm, thr, rate: +rate.toFixed(3), gain: +rec.gain.toFixed(4), loaded: rec.loaded, family: fam.id };
    return rec.last;
  };
  rec.shift = function shift(up, sport) {
    if (rec.disposed) return false;
    const now = ctx.currentTime; rec.cutUntil = now + (sport ? 0.10 : 0.14);
    if (rec.started) { out.gain.cancelScheduledValues(now); out.gain.setTargetAtTime(0.0001, now, 0.012); }
    return true;
  };
  rec.pop = function pop() { /* 백파이어/팝은 엔진 보이스의 합성 레이어가 담당 */ return { sample: fam.id }; };
  rec.dispose = function dispose() {
    rec.disposed = true;
    try { if (rec.started) src.stop(); } catch (e) { /* stop before start is fine */ }
    try { src.disconnect(); lp.disconnect(); out.disconnect(); } catch (e) { /* already gone */ }
  };
  rec.stats = () => ({ family: fam.id, file: fam.file, loaded: rec.loaded, error: rec.error, bytes: rec.bytes, duration: +rec.duration.toFixed(2), rate: rec.rate, gain: rec.gain, redline: fam.redline, idleRpm: fam.idleRpm, source: 'muted.io Performance Cars (CC0) — preview recording, derived loop' });
  return rec;
}
