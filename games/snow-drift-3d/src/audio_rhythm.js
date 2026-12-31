// SNOW DRIFT 3D — V4.4 in-car audio & ambient rhythm sync.
//
//  · 3 original drive tracks synthesised live with Web Audio (zero external audio files, zero copyright music):
//      lofi_night (78 bpm lo-fi night cruise) · synthwave (112 bpm synthwave drive) · ambient_drive (92 bpm ambient)
//    Each track is a real 16th-note sequencer (chords · bass · kick · snare · hats · arps) scheduled ahead of
//    ctx.currentTime, routed through its own gain bus → compressor → analyser → audio.master (so the game's M mute
//    and master volume still apply). One-shot oscillators stop + disconnect in onended → zero node leaks.
//  · AnalyserNode FFT: low band 40–160 Hz energy + RMS are read every frame (getByteFrequencyData), normalised
//    0..1. A simple flux/threshold beat detector fires `beat` pulses that drive:
//      – the 1st-person cockpit ambient light strips (dashboard + doors) brightness/colour,
//      – the 3D woofer cone mesh pulse,
//      – the HUD rhythm bar (16 log-spaced bands).
//  · Mood presets: ice #00e5ff · ember #ff6b35 · violet #a855f7.
//  · Controls: play / stop / toggle / next / setTrack / setVolume / setMood / cycleMood.

export const RHYTHM_TRACKS = [
  { id: 'lofi_night', name: '로파이 나이트', en: 'LO-FI NIGHT', bpm: 78, mood: 'violet', desc: '무드 있는 7th 코드 · 부드러운 킥 · 빈티지 노이즈' },
  { id: 'synthwave', name: '신스웨이브 드라이브', en: 'SYNTHWAVE DRIVE', bpm: 112, mood: 'ice', desc: '네온 아르페지오 · 4-on-floor 킥 · 게이트 스네어' },
  { id: 'ambient_drive', name: '앰비언트 드라이브', en: 'AMBIENT DRIVE', bpm: 92, mood: 'ember', desc: '느린 패드 · 서브 하트비트 · 벨 아르페지오' },
];
export const RHYTHM_TRACK_IDS = RHYTHM_TRACKS.map((t) => t.id);
export const RHYTHM_MOODS = [
  { id: 'ice', name: '아이스 시안', color: '#00e5ff', hex: 0x00e5ff },
  { id: 'ember', name: '엠버 오렌지', color: '#ff6b35', hex: 0xff6b35 },
  { id: 'violet', name: '바이올렛', color: '#a855f7', hex: 0xa855f7 },
];
export const RHYTHM_MOOD_IDS = RHYTHM_MOODS.map((m) => m.id);
export const moodHex = (id) => (RHYTHM_MOODS.find((m) => m.id === id) || RHYTHM_MOODS[0]);

const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12);   // MIDI number → Hz

// ---- patterns (16 steps per bar; 4 bars per chord cycle) ------------------------------------------------
const PATTERNS = {
  lofi_night: {
    kick: [0, 6, 10], snare: [4, 12], hat: [2, 5, 7, 9, 11, 14],
    bass: [0, 3, 6, 8, 11, 14],
    chords: [[57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 65], [50, 53, 57, 60]],  // Am7 · Fmaj7 · G7 · Dm7
    roots: [45, 41, 43, 38],
    arp: [],
  },
  synthwave: {
    kick: [0, 4, 8, 12], snare: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12, 14],
    bass: [0, 2, 4, 6, 8, 10, 12, 14],
    chords: [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]],  // Am · F · C · G
    roots: [45, 41, 48, 43],
    arp: [0, 3, 6, 8, 11, 14, 12, 9],
  },
  ambient_drive: {
    kick: [], snare: [], hat: [4, 12],
    bass: [0, 8],
    chords: [[50, 57, 62, 65], [46, 53, 58, 62], [48, 55, 60, 64], [45, 52, 57, 61]],
    roots: [38, 34, 36, 33],
    arp: [2, 5, 10, 13],
  },
};

export function computeBassBand(freqData, sampleRate, fftSize, loHz = 40, hiHz = 160) {
  const n = freqData ? freqData.length : 0;
  if (!n || !(sampleRate > 0) || !(fftSize > 0)) return { rms: 0, peak: 0, i0: 0, i1: 0, binHz: 0 };
  const binHz = sampleRate / fftSize;
  const i0 = Math.max(1, Math.floor(loHz / binHz));
  const i1 = Math.min(n - 1, Math.max(i0, Math.ceil(hiHz / binHz)));
  let sum = 0, peak = 0;
  for (let i = i0; i <= i1; i += 1) { const v = freqData[i] / 255; sum += v * v; if (v > peak) peak = v; }
  const rms = Math.sqrt(sum / (i1 - i0 + 1));
  return { rms: +rms.toFixed(4), peak: +peak.toFixed(4), i0, i1, binHz: +binHz.toFixed(2) };
}

// log-spaced 16-band energy bars (40 Hz → 6 kHz) for the HUD rhythm bar
export function computeBands(freqData, sampleRate, fftSize, count = 16, loHz = 40, hiHz = 6000) {
  const bars = new Array(count).fill(0);
  const n = freqData ? freqData.length : 0;
  if (!n || !(sampleRate > 0) || !(fftSize > 0)) return bars;
  const binHz = sampleRate / fftSize;
  const ratio = Math.pow(hiHz / loHz, 1 / count);
  for (let b = 0; b < count; b += 1) {
    const f0 = loHz * Math.pow(ratio, b), f1 = f0 * ratio;
    const i0 = Math.max(1, Math.floor(f0 / binHz)), i1 = Math.min(n - 1, Math.max(i0, Math.ceil(f1 / binHz)));
    let sum = 0, c = 0;
    for (let i = i0; i <= i1 && i < n; i += 1) { const v = freqData[i] / 255; sum += v * v; c += 1; }
    bars[b] = c ? +Math.min(1, Math.sqrt(sum / c) * 1.45).toFixed(3) : 0;
  }
  return bars;
}

export function createAudioRhythm(opts = {}) {
  const audio = opts.audio || null;
  const now = opts.now || (() => (typeof performance !== 'undefined' ? performance.now() : Date.now()));
  const st = {
    on: false, trackId: RHYTHM_TRACKS[0].id, volume: 0.42, mood: 'violet',
    step: 0, bar: 0, notes: 0, starts: 0, stops: 0, switches: 0, beats: 0,
    bass: 0, bassPeak: 0, bassAvg: 0, rms: 0, level: 0, beat: false, beatStrength: 0, beatCount: 0, lastBeatAt: 0,
    beatGate: 0, bars: new Array(16).fill(0),
    created: 0, freed: 0, active: 0, leaks: 0, ctxState: 'none', reason: '',
  };
  let graph = null;         // { ctx, bus, comp, analyser, freq, wave, noise }
  let timer = null, nextStepTime = 0;
  let lastPulseAt = 0;
  const live = new Set();   // sources scheduled and not yet ended (stopped early on stop() → no leaks)

  function ensureGraph() {
    const a = audio;
    if (!a) { st.reason = 'no_audio'; return null; }
    if (!a.ctx) { try { if (typeof a.init === 'function') a.init(); } catch (e) { /* */ } }
    const ctx = a.ctx;
    if (!ctx) { st.reason = 'no_ctx'; return null; }
    st.ctxState = ctx.state;
    if (graph && graph.ctx === ctx) return graph;
    try {
      const bus = ctx.createGain(); bus.gain.value = 0;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -18; comp.knee.value = 12; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.18;
      const analyser = ctx.createAnalyser(); analyser.fftSize = 1024; analyser.smoothingTimeConstant = 0.55; analyser.minDecibels = -88; analyser.maxDecibels = -18;
      bus.connect(comp); comp.connect(analyser); comp.connect(a.master);
      const freq = new Uint8Array(analyser.frequencyBinCount);
      const wave = new Uint8Array(analyser.fftSize);
      // 1 s of white noise for hats/snare/vinyl
      const nb = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 1.0), ctx.sampleRate);
      const nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i += 1) nd[i] = Math.random() * 2 - 1;
      graph = { ctx, bus, comp, analyser, freq, wave, noise: nb };
    } catch (e) { graph = null; st.reason = 'graph_error'; }
    return graph;
  }

  // one-shot voice factory — every node is disconnected when its source ends (leak 0)
  function voice(g, t, dur, { type = 'sine', freq = 440, gain = 0.1, attack = 0.005, release = 0.08, filter = null, detune = 0, pan = 0, sweepTo = null, noise = false } = {}) {
    const ctx = g.ctx;
    let src, gEnv, nodeFilter = null;
    try {
      gEnv = ctx.createGain();
      // ADSR-ish envelope: fast attack → gentle droop while the note is held → exponential release tail.
      // (a single exp ramp peak→0.0001 over the whole note collapsed short hits to a click: -80 dB in 0.24 s)
      const peak = Math.max(0.0002, gain);
      const total = Math.max(attack + 0.02, dur);
      const hold = t + attack + Math.max(0.004, (total - attack) * 0.45);
      gEnv.gain.setValueAtTime(0.0002, t);
      gEnv.gain.linearRampToValueAtTime(peak, t + attack);
      gEnv.gain.linearRampToValueAtTime(peak * 0.72, hold);
      gEnv.gain.exponentialRampToValueAtTime(0.0001, t + total);
      let out = gEnv;
      if (filter && filter.type) {
        nodeFilter = ctx.createBiquadFilter(); nodeFilter.type = filter.type; nodeFilter.frequency.setValueAtTime(filter.freq || 800, t); nodeFilter.Q.value = filter.q || 0.8;
        if (filter.to) nodeFilter.frequency.exponentialRampToValueAtTime(Math.max(30, filter.to), t + dur);
        gEnv.connect(nodeFilter); out = nodeFilter;
      }
      if (noise) {
        src = ctx.createBufferSource(); src.buffer = g.noise; src.loop = true;
        src.loopStart = 0; src.loopEnd = 1;
      } else {
        src = ctx.createOscillator(); src.type = type; src.frequency.setValueAtTime(freq, t);
        if (detune) src.detune.value = detune;
        if (sweepTo) src.frequency.exponentialRampToValueAtTime(Math.max(20, sweepTo), t + dur);
      }
      src.connect(gEnv);   // source → envelope gain (then optionally → filter / panner → bus)
      let tail = out;
      if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; out.connect(p); tail = p; }
      tail.connect(g.bus);
      src.onended = () => {
        live.delete(src);
        try { src.disconnect(); } catch (e) { /* */ }
        try { gEnv.disconnect(); } catch (e) { /* */ }
        if (nodeFilter) { try { nodeFilter.disconnect(); } catch (e) { /* */ } }
        if (tail !== gEnv && tail !== nodeFilter) { try { tail.disconnect(); } catch (e) { /* */ } }
        st.freed += 1; st.active = Math.max(0, st.created - st.freed);
        if (st.freed > st.created) { st.leaks += 1; st.freed = st.created; }
      };
      live.add(src);
      st.created += 1; st.active = st.created - st.freed;
      src.start(t); src.stop(t + dur + 0.06);
      st.notes += 1;
      return true;
    } catch (e) { return false; }
  }

  function scheduleStep(g, trackId, step, t) {
    const ctx = g.ctx;
    const P = PATTERNS[trackId] || PATTERNS.lofi_night;
    const spb = 60 / (RHYTHM_TRACKS.find((x) => x.id === trackId) || RHYTHM_TRACKS[0]).bpm;
    const s16 = spb / 4;
    const s = step % 16;
    const barIdx = Math.floor(step / 16) % 4;
    const root = P.roots[barIdx], chord = P.chords[barIdx];
    const isKick = P.kick.includes(s), isSnare = P.snare.includes(s), isHat = P.hat.includes(s), isBass = P.bass.includes(s);
    if (trackId === 'lofi_night') {
      if (isKick) voice(g, t, 0.24, { type: 'sine', freq: 96, sweepTo: 42, gain: 0.42, attack: 0.004 });
      if (isSnare) voice(g, t, 0.14, { noise: true, gain: 0.10, attack: 0.002, filter: { type: 'bandpass', freq: 1900, q: 0.8 } });
      if (isHat) voice(g, t, 0.045, { noise: true, gain: 0.035, attack: 0.001, filter: { type: 'highpass', freq: 7200 } });
      if (isBass) voice(g, t, s16 * 1.7, { type: 'sine', freq: NOTE(root), gain: 0.20, attack: 0.02 });
      if (s === 0) for (const n of chord) voice(g, t, spb * 3.6, { type: 'triangle', freq: NOTE(n), gain: 0.032, attack: 0.35, release: 0.5, detune: ((n * 7) % 11) - 5 });
      if (s === 6 || s === 14) voice(g, t, 0.5, { type: 'sine', freq: NOTE(chord[(s + barIdx) % chord.length] + 12), gain: 0.03, attack: 0.02 });
      if (s === 0 || s === 8) voice(g, t, 0.4, { noise: true, gain: 0.006, attack: 0.05, filter: { type: 'lowpass', freq: 3200 } });   // vinyl hiss
    } else if (trackId === 'synthwave') {
      if (isKick) voice(g, t, 0.20, { type: 'sine', freq: 120, sweepTo: 45, gain: 0.46, attack: 0.003 });
      if (isSnare) voice(g, t, 0.16, { noise: true, gain: 0.12, attack: 0.002, filter: { type: 'bandpass', freq: 1700, q: 0.6 } });
      if (isHat) voice(g, t, 0.035, { noise: true, gain: 0.03, attack: 0.001, filter: { type: 'highpass', freq: 8000 } });
      if (isBass) voice(g, t, s16 * 1.5, { type: 'sawtooth', freq: NOTE(root), gain: 0.16, attack: 0.008, filter: { type: 'lowpass', freq: 520, q: 2.2 } });
      if (P.arp.includes(s) || (s % 2 === 0)) {
        const idx = Math.floor(step / 1) % chord.length;
        const note = chord[idx % chord.length] + 12 + (s % 4 === 3 ? 12 : 0);
        voice(g, t, s16 * 0.95, { type: 'sawtooth', freq: NOTE(note), gain: 0.055, attack: 0.004, filter: { type: 'lowpass', freq: 2200, to: 700, q: 1.6 } });
      }
      if (s === 0) for (const n of chord) voice(g, t, spb * 3.5, { type: 'sawtooth', freq: NOTE(n), gain: 0.022, attack: 0.25, filter: { type: 'lowpass', freq: 900, q: 0.7 } });
    } else {
      // ambient_drive
      if (isHat) voice(g, t, 0.08, { noise: true, gain: 0.02, attack: 0.004, filter: { type: 'bandpass', freq: 5200, q: 0.7 } });
      if (isBass) voice(g, t, spb * 1.8, { type: 'sine', freq: NOTE(root - 12 + 12), gain: 0.26, attack: 0.06, release: 0.4 });
      if (s === 0) for (const n of chord) voice(g, t, spb * 3.9, { type: 'sine', freq: NOTE(n), gain: 0.036, attack: 0.9, release: 0.9, detune: ((n * 5) % 9) - 4 });
      if (P.arp.includes(s)) voice(g, t, 0.7, { type: 'triangle', freq: NOTE(chord[(s + barIdx) % chord.length] + 24), gain: 0.028, attack: 0.01 });
      if (s === 0) voice(g, t, 0.5, { noise: true, gain: 0.007, attack: 0.12, filter: { type: 'lowpass', freq: 2600 } });
    }
  }

  function scheduler() {
    const g = graph; if (!g || !st.on) return;
    const ctx = g.ctx;
    if (ctx.state !== 'running') { st.ctxState = ctx.state; return; }
    st.ctxState = 'running';
    const track = RHYTHM_TRACKS.find((x) => x.id === st.trackId) || RHYTHM_TRACKS[0];
    const s16 = 60 / track.bpm / 4;
    // a stalled main thread (slow GPU / heavy frame) must never schedule notes in the past — their envelopes would end
    // instantly and stay silent. Resync just ahead of currentTime instead.
    if (!(nextStepTime > ctx.currentTime - 0.01)) nextStepTime = ctx.currentTime + 0.03;
    let guard = 0;
    while (nextStepTime < ctx.currentTime + 0.14 && guard < 8) {
      scheduleStep(g, track.id, st.step, nextStepTime);
      st.step += 1;
      if (st.step % 16 === 0) st.bar += 1;
      nextStepTime += s16;
      guard += 1;
    }
  }

  function play(trackId) {
    if (trackId && RHYTHM_TRACK_IDS.includes(trackId)) st.trackId = trackId;
    const g = ensureGraph();
    if (!g) { st.on = false; return false; }
    try { if (g.ctx.state === 'suspended' && g.ctx.resume) { const p = g.ctx.resume(); if (p && p.catch) p.catch(() => {}); } } catch (e) { /* */ }
    st.ctxState = g.ctx.state;
    if (st.on) return true;
    st.on = true; st.starts += 1; st.step = 0; st.bar = 0; st.reason = 'playing';
    const t = g.ctx.currentTime;
    try { g.bus.gain.cancelScheduledValues(t); g.bus.gain.setValueAtTime(0.0001, t); g.bus.gain.linearRampToValueAtTime(Math.max(0.0001, st.volume), t + 0.12); } catch (e) { /* */ }
    nextStepTime = t + 0.06;
    if (timer) clearInterval(timer);
    timer = setInterval(scheduler, 25);
    scheduler();
    return true;
  }
  function stop() {
    if (!st.on && !timer) return false;
    st.on = false; st.stops += 1; st.reason = 'stopped';
    if (timer) { clearInterval(timer); timer = null; }
    if (graph) { try { const t = graph.ctx.currentTime; graph.bus.gain.cancelScheduledValues(t); graph.bus.gain.setTargetAtTime(0.0001, t, 0.03); } catch (e) { /* */ } }
    if (graph && live.size) {
      const cut = graph.ctx.currentTime + 0.14;
      for (const s of [...live]) { try { s.stop(cut); } catch (e) { /* already stopped */ } }
    }
    st.bass = 0; st.rms = 0; st.level = 0; st.beat = false; st.bassAvg = 0; st.bars = new Array(16).fill(0);
    return true;
  }
  function toggle() { return st.on ? (stop(), false) : play(); }
  function next() {
    const i = RHYTHM_TRACK_IDS.indexOf(st.trackId);
    const id = RHYTHM_TRACK_IDS[(i + 1) % RHYTHM_TRACK_IDS.length];
    return setTrack(id);
  }
  function setTrack(id) {
    if (!RHYTHM_TRACK_IDS.includes(id)) return st.trackId;
    if (id === st.trackId) return st.trackId;
    const wasOn = st.on;
    if (wasOn) { if (timer) { clearInterval(timer); timer = null; } st.on = false; }
    st.trackId = id; st.step = 0; st.bar = 0; st.switches += 1;
    if (graph) { try { graph.bus.gain.setTargetAtTime(0.0001, graph.ctx.currentTime, 0.03); } catch (e) { /* */ } }
    if (wasOn) { st.on = false; play(id); }
    return st.trackId;
  }
  function setVolume(v) {
    const vol = Math.max(0, Math.min(1, Number(v)));
    if (!Number.isFinite(vol)) return st.volume;
    st.volume = Math.round(vol * 100) / 100;
    if (graph && st.on) { try { graph.bus.gain.setTargetAtTime(Math.max(0.0001, st.volume), graph.ctx.currentTime, 0.04); } catch (e) { /* */ } }
    return st.volume;
  }
  function setMood(id) { if (RHYTHM_MOOD_IDS.includes(id)) st.mood = id; return st.mood; }
  function cycleMood() { const i = RHYTHM_MOOD_IDS.indexOf(st.mood); st.mood = RHYTHM_MOOD_IDS[(i + 1) % RHYTHM_MOOD_IDS.length]; return st.mood; }

  // called every frame by the game: reads the real FFT + time-domain energy and fires beat pulses.
  function sample(dt = 0.016) {
    const g = graph;
    const a = audio;
    const muted = !!(a && a.muted);
    if (!st.on || !g || !a || a.ctx !== g.ctx || g.ctx.state !== 'running' || muted) {
      st.bass += (0 - st.bass) * Math.min(1, dt * 8); st.rms += (0 - st.rms) * Math.min(1, dt * 8);
      st.level = st.bass; st.beat = false;
      for (let i = 0; i < 16; i += 1) st.bars[i] += (0 - st.bars[i]) * Math.min(1, dt * 8);
      st.ctxState = g && g.ctx ? g.ctx.state : 'none';
      return energy();
    }
    st.ctxState = g.ctx.state;
    try {
      g.analyser.getByteFrequencyData(g.freq);
      g.analyser.getByteTimeDomainData(g.wave);
    } catch (e) { /* analyser dropped */ }
    const band = computeBassBand(g.freq, g.ctx.sampleRate, g.analyser.fftSize, 40, 160);
    let sq = 0; for (let i = 0; i < g.wave.length; i += 1) { const v = (g.wave[i] - 128) / 128; sq += v * v; }
    const rms = Math.sqrt(sq / g.wave.length);
    // smooth: fast attack, slow release
    const k = band.rms > st.bass ? Math.min(1, dt * 26) : Math.min(1, dt * 6);
    st.bass += (band.rms - st.bass) * k;
    st.rms += (rms - st.rms) * Math.min(1, dt * 14);
    st.level = Math.max(0, Math.min(1, st.bass * 1.15));
    if (st.bass > st.bassPeak) st.bassPeak = st.bass; else st.bassPeak = Math.max(0, st.bassPeak - dt * 0.22);
    st.bassAvg += (st.bass - st.bassAvg) * Math.min(1, dt * 1.2);
    st.bars = computeBands(g.freq, g.ctx.sampleRate, g.analyser.fftSize, 16, 40, 6000);
    // beat detection: low-band energy must jump clearly above its running mean (flux + threshold), with a min interval
    const tNow = now();
    const minGap = 140;   // ms — fastest track is 112 bpm (535 ms/beat)
    const thresh = Math.max(0.045, st.bassAvg * 1.22);
    let beat = false, strength = 0;
    if (st.bass > thresh && st.bass - st.bassAvg > 0.025 && tNow - lastPulseAt >= minGap) {
      beat = true; strength = Math.min(1, st.bass / Math.max(0.08, thresh));
      lastPulseAt = tNow; st.beatCount += 1; st.lastBeatAt = tNow; st.beats += 1; st.beatGate = 1;
      st.beatStrength = +strength.toFixed(3);
    }
    st.beat = beat;
    st.beatGate = Math.max(0, st.beatGate - dt * 2.6);
    return energy();
  }

  function energy() {
    return { bass: +st.bass.toFixed(4), rms: +st.rms.toFixed(4), level: +st.level.toFixed(4), bassPeak: +st.bassPeak.toFixed(4), bassAvg: +st.bassAvg.toFixed(4), beat: !!st.beat, beatGate: +st.beatGate.toFixed(3), beatStrength: st.beatStrength, beatCount: st.beatCount, bars: st.bars.slice(), mood: st.mood, trackId: st.trackId, on: st.on };
  }
  function state() {
    const track = RHYTHM_TRACKS.find((x) => x.id === st.trackId) || RHYTHM_TRACKS[0];
    const mood = moodHex(st.mood);
    return {
      on: st.on, trackId: st.trackId, trackName: track.name, bpm: track.bpm, volume: st.volume, mood: st.mood, moodColor: mood.color, moodName: mood.name,
      step: st.step, bar: st.bar, notes: st.notes, starts: st.starts, stops: st.stops, switches: st.switches, beats: st.beats,
      bass: +st.bass.toFixed(4), rms: +st.rms.toFixed(4), level: +st.level.toFixed(4), bassPeak: +st.bassPeak.toFixed(4), bassAvg: +st.bassAvg.toFixed(4),
      beat: !!st.beat, beatGate: +st.beatGate.toFixed(3), beatStrength: st.beatStrength, beatCount: st.beatCount, lastBeatAt: st.lastBeatAt, bars: st.bars.slice(),
      created: st.created, freed: st.freed, active: Math.max(0, st.created - st.freed), leaks: st.leaks, ctxState: st.ctxState, reason: st.reason,
      tracks: RHYTHM_TRACKS.map((t) => ({ ...t })), moods: RHYTHM_MOODS.map((m) => ({ ...m })),
    };
  }
  // diagnostics: raw analyser / bus state (used by the test harness to prove the FFT is live)
  function _debug() {
    const g = graph;
    if (!g) return { graph: false };
    let fmax = 0, fsum = 0, wmin = 255, wmax = 0;
    try {
      const f = new Uint8Array(g.analyser.frequencyBinCount); g.analyser.getByteFrequencyData(f);
      for (let i = 0; i < f.length; i += 1) { if (f[i] > fmax) fmax = f[i]; fsum += f[i]; }
      const w = new Uint8Array(g.analyser.fftSize); g.analyser.getByteTimeDomainData(w);
      for (let i = 0; i < w.length; i += 1) { if (w[i] < wmin) wmin = w[i]; if (w[i] > wmax) wmax = w[i]; }
    } catch (e) { /* */ }
    return { graph: true, ctxState: g.ctx.state, sampleRate: g.ctx.sampleRate, fftSize: g.analyser.fftSize, binCount: g.analyser.frequencyBinCount, busGain: +g.bus.gain.value.toFixed(4), fmax, fsum, wmin, wmax, masterGain: audio && audio.master ? +audio.master.gain.value.toFixed(4) : null, active: live.size, now: +g.ctx.currentTime.toFixed(3) };
  }
  // diagnostics: fire one isolated voice through the live graph and watch the analyser (test harness helper)
  async function _testVoice(params) {
    const g = graph; if (!g) return { graph: false };
    const t = g.ctx.currentTime + 0.05;
    const ok = voice(g, t, 0.4, Object.assign({ type: 'sine', freq: 110, gain: 0.5, attack: 0.005 }, params || {}));
    const out = [];
    for (let i = 0; i < 8; i += 1) {
      await new Promise((r) => setTimeout(r, 50));
      const f = new Uint8Array(g.analyser.frequencyBinCount); g.analyser.getByteFrequencyData(f);
      let mx = 0; for (const x of f) if (x > mx) mx = x; out.push(mx);
    }
    return { ok, out, now: +g.ctx.currentTime.toFixed(3) };
  }
  function dispose() {
    stop();
    if (timer) { clearInterval(timer); timer = null; }
    if (graph) {
      try { graph.bus.disconnect(); graph.comp.disconnect(); graph.analyser.disconnect(); } catch (e) { /* */ }
      graph = null;
    }
  }

  return {
    play, stop, toggle, next, setTrack, setVolume, setMood, cycleMood, sample, energy, state, dispose, _debug, _testVoice,
    tracks: RHYTHM_TRACKS, moods: RHYTHM_MOODS, _st: st,
  };
}
