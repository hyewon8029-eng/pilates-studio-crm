// Web Audio synthesised soundscape (V3): engine, ice rumble, wind, slip hiss,
// 7-speed PDK shifts (performance-shift crack / overrun pop), downshift rev-match blips,
// exhaust popcorn / backfire pops, and a convolution-reverb tunnel echo that fades in automatically.
// V3.3 drive radio — 3 synthesised channels (external audio files: 0). Each channel is a 64-step (4-bar)
// pattern rendered with Web Audio oscillators/noise: its own gain bus → compressor → master (so the engine
// mix is independent, M mute still silences everything, and the compressor keeps the bus from clipping).
const RADIO_DEFS = {
  lofi: {
    bpm: 76,
    chords: [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 52, 55, 59]],
    roots: [41, 40, 38, 36],
  },
  citypop: {
    bpm: 104,
    chords: [[53, 57, 60, 64], [55, 59, 62, 65], [52, 55, 59, 62], [57, 60, 64, 67]],
    roots: [41, 43, 40, 45],
    bass: { 0: 0, 2: 0, 3: 12, 6: 0, 8: 0, 10: 7, 11: 12, 14: 7 },
  },
  synthwave: {
    bpm: 112,
    chords: [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]],
    roots: [45, 41, 48, 43],
    bass: [0, 0, 12, 0, 0, 12, 0, 7, 0, 0, 12, 0, 0, 12, 7, 12],
  },
};

export class GameAudio {
  constructor() {
    this.ctx = null; this.ready = false; this.muted = false;
    this.master = null; this.nodes = {};
    this.tunnelAmt = 0;
    this.log = [];
    // V4.1.5: when the per-car engine voice (audio_profiles.js) is attached it replaces the legacy
    // two-oscillator engine synth — the legacy engine gain is held at 0 so the two never play together.
    this.engineVoiceAttached = false;
    // V3.3 radio state (channel/volume survive before unlock; scheduler starts once the context is running)
    this.radio = { channel: 'off', volume: 0.6, step: 0, bar: 0, nextTime: 0, notes: 0, bars: 0, timer: null, log: [], outside: 0, distFactor: 1 };
    this.radioBus = null; this.radioComp = null; this.radioAnalyser = null; this.radioDelayIn = null; this.radioLP = null;
    // V3.6: siren synth + on-foot ambience (footsteps / wind)
    this.sirenNodes = null; this.sirenLevel = 0; this.sirenLog = [];
    this.walk = { steps: 0, acc: 0, wind: 0, moving: false };
    // V3.4: when the app goes to background the radio scheduler timer is stopped; on return it resumes
    // only if a channel is still active.
    this.onVisibility = () => {
      if (typeof document === 'undefined') return;
      if (document.hidden) this.stopRadio();
      else if (this.radio.channel !== 'off' && this.ready) { this.startRadio(); this.radioTick(); }
    };
    if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('visibilitychange', this.onVisibility);
  }
  // V3.4: resume the AudioContext without ever letting a rejected resume surface as an error
  resumeCtx() {
    try {
      if (this.ctx && this.ctx.state === 'suspended' && this.ctx.resume) {
        const p = this.ctx.resume();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      }
    } catch (e) { /* gesture-less resume rejection — stay silent */ }
  }
  stopRadio() {
    if (this.radio.timer) { clearInterval(this.radio.timer); this.radio.timer = null; }
  }
  buildRadio(ctx) {
    if (this.radioBus) return;
    const bus = ctx.createGain(); bus.gain.value = 0;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 10; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.16;
    const analyser = ctx.createAnalyser(); analyser.fftSize = 2048;
    // V3.6: low-pass in the radio chain — muffled when the player walks away from the car
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 18000; lp.Q.value = 0.7;
    bus.connect(comp); comp.connect(lp); lp.connect(this.master); comp.connect(analyser);
    this.radioLP = lp;
    const dIn = ctx.createGain(); dIn.gain.value = 1.0;
    const delay = ctx.createDelay(1.0); delay.delayTime.value = 0.29;
    const fb = ctx.createGain(); fb.gain.value = 0.28;
    const dWet = ctx.createGain(); dWet.gain.value = 0.16;
    dIn.connect(delay); delay.connect(fb); fb.connect(delay); delay.connect(dWet); dWet.connect(bus);
    this.radioBus = bus; this.radioComp = comp; this.radioAnalyser = analyser; this.radioDelayIn = dIn;
    this.radioPeakBuf = new Float32Array(analyser.fftSize);
  }
  // V3.4: full audio boot (also called from setRadio when the very first tap is a radio chip).
  // Returns true when the context exists; any failure is swallowed (0 console errors/warnings).
  init() {
    if (this.ctx) { this.resumeCtx(); return this.ready; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try {
      const ctx = new AC();
      this.ctx = ctx;
      this.master = ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.55;
      this.master.connect(ctx.destination);

      // ---- engine: two oscillators -> lowpass -> gain
      const engGain = ctx.createGain(); engGain.gain.value = 0.0;
      const engFilter = ctx.createBiquadFilter(); engFilter.type = 'lowpass'; engFilter.frequency.value = 600; engFilter.Q.value = 3.0;
      const o1 = ctx.createOscillator(); o1.type = 'sawtooth'; o1.frequency.value = 60;
      const o2 = ctx.createOscillator(); o2.type = 'square'; o2.frequency.value = 30;
      const o2g = ctx.createGain(); o2g.gain.value = 0.5;
      const o1g = ctx.createGain(); o1g.gain.value = 0.55;
      o1.connect(o1g); o1g.connect(engFilter);
      o2.connect(o2g); o2g.connect(engFilter);
      engFilter.connect(engGain); engGain.connect(this.master);
      o1.start(); o2.start();
      this.nodes.engine = { o1, o2, filter: engFilter, gain: engGain };

      // ---- noise buffer (2s white)
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;

      // ---- tunnel echo bus: noise-impulse convolver + short feedback delay
      const wetIn = ctx.createGain(); wetIn.gain.value = 1.0;
      const irLen = Math.floor(ctx.sampleRate * 1.5);
      const ir = ctx.createBuffer(2, irLen, ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const cd = ir.getChannelData(ch);
        for (let i = 0; i < irLen; i++) {
          const t = i / irLen;
          cd[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 2.6) * (i % Math.floor(ctx.sampleRate * 0.07) < 3 ? 1.6 : 0.55);
        }
      }
      const conv = ctx.createConvolver(); conv.buffer = ir;
      const wetGain = ctx.createGain(); wetGain.gain.value = 0.0;
      const delay = ctx.createDelay(0.6); delay.delayTime.value = 0.17;
      const fb = ctx.createGain(); fb.gain.value = 0.34;
      const delayGain = ctx.createGain(); delayGain.gain.value = 0.0;
      wetIn.connect(conv); conv.connect(wetGain); wetGain.connect(this.master);
      wetIn.connect(delay); delay.connect(fb); fb.connect(delay); delay.connect(delayGain); delayGain.connect(this.master);
      this.nodes.wet = { wetIn, conv, wetGain, delay, delayGain };

      const mkLoop = (type, freq, q) => {
        const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
        const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
        const g = ctx.createGain(); g.gain.value = 0;
        src.connect(f); f.connect(g); g.connect(this.master); g.connect(wetIn); src.start();
        return { src, filter: f, gain: g };
      };
      this.nodes.rumble = mkLoop('bandpass', 420, 0.7);
      this.nodes.hiss = mkLoop('highpass', 2400, 0.6);
      this.nodes.wind = mkLoop('bandpass', 900, 0.5);
      engGain.connect(wetIn);
      this.nodes.walkWind = mkLoop('bandpass', 620, 0.55);   // V3.6 on-foot air / wind bed
      this.buildRadio(ctx);
      this.ready = true;
      if (this.radio.channel !== 'off' && !(typeof document !== 'undefined' && document.hidden)) this.startRadio();
    } catch (e) { console.warn('audio init failed', e); return false; }
    this.resumeCtx();
    return this.ready;
  }
  unlock() { this.init(); }
  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.55, this.ctx.currentTime, 0.03);
  }
  // 0 = open air, 1 = inside tunnel (auto ramps wet reverb + delay)
  setTunnel(amount) {
    this.tunnelAmt = Math.max(0, Math.min(1, amount));
    if (!this.ready || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime, w = this.nodes.wet;
    w.wetGain.gain.setTargetAtTime(this.tunnelAmt * 0.62, t, 0.12);
    w.delayGain.gain.setTargetAtTime(this.tunnelAmt * 0.30, t, 0.12);
  }
  update({ rpm, speedNorm, throttle, nitro, slip, braking, gear = 3, exhaust = 'sport', tunnel = 0, walking = false, walkMoving = false, walkSpeed = 0 }) {
    if (!this.ready || this.ctx.state !== 'running') return;
    if (this.radio.channel !== 'off') this.radioTick();
    // V3.6: on-foot footsteps + wind bed (engine noise fades out when walking)
    this.updateWalk(walking, walkMoving, walkSpeed);
    if (walking) {
      const t0 = this.ctx.currentTime;
      this.nodes.engine.gain.gain.setTargetAtTime(0, t0, 0.1);
      this.nodes.rumble.gain.gain.setTargetAtTime(0, t0, 0.1);
      this.nodes.hiss.gain.gain.setTargetAtTime(0, t0, 0.1);
      this.nodes.wind.gain.gain.setTargetAtTime(0, t0, 0.1);
      return;
    }
    const t = this.ctx.currentTime;
    const e = this.nodes.engine;
    const loud = exhaust === 'track' ? 1.25 : exhaust === 'sport' ? 1.05 : 0.82;
    const bright = exhaust === 'track' ? 1.5 : exhaust === 'sport' ? 1.15 : 0.8;
    if (this.engineVoiceAttached) {
      // V4.1.5: the per-car engine voice owns the engine sound — keep the legacy 2-osc synth silent
      e.gain.gain.setTargetAtTime(0, t, 0.05);
    } else {
      const f = 40 + rpm * 165 + nitro * 22 + (gear - 1) * 5;
      e.o1.frequency.setTargetAtTime(f, t, 0.035);
      e.o2.frequency.setTargetAtTime(f * 0.5, t, 0.035);
      e.filter.frequency.setTargetAtTime((300 + rpm * 1500 + throttle * 500 + nitro * 900) * bright, t, 0.05);
      e.gain.gain.setTargetAtTime((0.030 + throttle * 0.05 + rpm * 0.045 + nitro * 0.02) * loud, t, 0.06);
    }
    this.nodes.rumble.gain.gain.setTargetAtTime(0.015 + speedNorm * 0.105, t, 0.08);
    this.nodes.rumble.filter.frequency.setTargetAtTime(380 + speedNorm * 380, t, 0.08);
    this.nodes.hiss.gain.gain.setTargetAtTime(slip * 0.085 + braking * 0.02, t, 0.05);
    this.nodes.wind.gain.gain.setTargetAtTime(speedNorm * speedNorm * 0.075 + nitro * 0.05, t, 0.08);
    if (Math.abs(this.tunnelAmt - tunnel) > 0.02) this.setTunnel(tunnel);
  }
  nearMiss(combo = 1) {
    if (!this.ready || this.ctx.state !== 'running') return;
    const ctx = this.ctx, t = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.4;
    f.frequency.setValueAtTime(500, t); f.frequency.exponentialRampToValueAtTime(2600, t + 0.12); f.frequency.exponentialRampToValueAtTime(350, t + 0.34);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.28 + Math.min(0.2, combo * 0.03), t + 0.06);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t, Math.random()); src.stop(t + 0.5);
  }
  boost() {
    this.log.push({ e: 'boost' }); if (this.log.length > 60) this.log.shift();
    if (!this.ready || this.ctx.state !== 'running') return;
    const ctx = this.ctx, t = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.9;
    f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(3200, t + 0.5);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.3, t + 0.1); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
    src.connect(f); f.connect(g); g.connect(this.master); src.start(t, Math.random()); src.stop(t + 0.8);
    const o = ctx.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(160, t); o.frequency.exponentialRampToValueAtTime(720, t + 0.45);
    const og = ctx.createGain(); og.gain.setValueAtTime(0.0001, t); og.gain.exponentialRampToValueAtTime(0.12, t + 0.08); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
    o.connect(og); og.connect(this.master); o.start(t); o.stop(t + 0.6);
  }
  // PDK upshift: short pressure crack + overrun pop on the SPORT side
  shift(profile = 'NORMAL', up = true, speedNorm = 0) {
    this.log.push({ e: 'shift', profile, up }); if (this.log.length > 60) this.log.shift();
    if (!this.ready || this.ctx.state !== 'running') return;
    const ctx = this.ctx, t = ctx.currentTime;
    const sport = profile === 'SPORT';
    // throttle-cut thump
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = sport ? 2.2 : 1.1;
    f.frequency.setValueAtTime(sport ? 2200 : 900, t); f.frequency.exponentialRampToValueAtTime(sport ? 380 : 260, t + 0.09);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime((sport ? 0.34 : 0.14) * (0.7 + 0.5 * speedNorm), t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + (sport ? 0.16 : 0.11));
    src.connect(f); f.connect(g); g.connect(this.master); src.start(t, Math.random()); src.stop(t + 0.2);
    // mechanical clunk
    const o = ctx.createOscillator(); o.type = 'square';
    o.frequency.setValueAtTime(sport ? 110 : 80, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.06);
    const og = ctx.createGain(); og.gain.setValueAtTime(sport ? 0.10 : 0.05, t); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.10);
    o.connect(og); og.connect(this.master); o.start(t); o.stop(t + 0.12);
    if (sport && up) this.pop(0.8 + Math.random() * 0.4);
  }
  // exhaust popcorn / backfire pop
  pop(intensity = 1) {
    this.log.push({ e: 'pop', intensity }); if (this.log.length > 60) this.log.shift();
    if (!this.ready || this.ctx.state !== 'running') return;
    const ctx = this.ctx, t = ctx.currentTime;
    const n = 1 + Math.floor(Math.random() * 2);
    for (let i = 0; i < n; i++) {
      const tt = t + i * (0.035 + Math.random() * 0.05);
      const src = ctx.createBufferSource(); src.buffer = this.noiseBuf;
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 3.5;
      f.frequency.setValueAtTime(320 + Math.random() * 260, tt);
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, tt);
      g.gain.exponentialRampToValueAtTime(0.16 * intensity + Math.random() * 0.1, tt + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.055 + Math.random() * 0.04);
      src.connect(f); f.connect(g); g.connect(this.master); src.start(tt, Math.random()); src.stop(tt + 0.12);
    }
  }
  // downshift rev-match blip (engine rpm flare + short bark)
  downshift(sport = true) {
    this.log.push({ e: 'downshift', sport }); if (this.log.length > 60) this.log.shift();
    if (!this.ready || this.ctx.state !== 'running') return;
    const ctx = this.ctx, t = ctx.currentTime;
    const o = ctx.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(70, t); o.frequency.exponentialRampToValueAtTime(sport ? 190 : 130, t + 0.06); o.frequency.exponentialRampToValueAtTime(90, t + 0.22);
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = sport ? 1400 : 800;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(sport ? 0.16 : 0.07, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
    o.connect(f); f.connect(g); g.connect(this.master); o.start(t); o.stop(t + 0.26);
    if (sport) this.pop(0.55);
  }
  crash() {
    this.log.push({ e: 'crash' }); if (this.log.length > 60) this.log.shift();
    if (!this.ready || this.ctx.state !== 'running') return;
    const ctx = this.ctx, t = ctx.currentTime;
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(34, t + 0.28);
    const og = ctx.createGain(); og.gain.setValueAtTime(0.55, t); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
    o.connect(og); og.connect(this.master); o.start(t); o.stop(t + 0.45);
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(2200, t); f.frequency.exponentialRampToValueAtTime(300, t + 0.3);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.36);
    src.connect(f); f.connect(g); g.connect(this.master); src.start(t, Math.random()); src.stop(t + 0.45);
  }
  chime() {
    if (!this.ready || this.ctx.state !== 'running') return;
    const ctx = this.ctx, t = ctx.currentTime;
    [523.25, 783.99].forEach((fr, i) => {
      const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = fr;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t + i * 0.08);
      g.gain.exponentialRampToValueAtTime(0.1, t + i * 0.08 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.08 + 0.35);
      o.connect(g); g.connect(this.master); o.start(t + i * 0.08); o.stop(t + i * 0.08 + 0.4);
    });
  }
  // door / enter-exit click
  click(freq = 320) {
    if (!this.ready || this.ctx.state !== 'running') return;
    const ctx = this.ctx, t = ctx.currentTime;
    const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = freq;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.06, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + 0.08);
  }

  // V4.1 interior one-shots: espresso machine hiss+pump, shower water, light-switch tick
  espresso() {
    this.log.push({ e: 'espresso' }); if (this.log.length > 60) this.log.shift();
    if (!this.ready || this.ctx.state !== 'running') return;
    const ctx = this.ctx, t = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2600; bp.Q.value = 0.8;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.06, t + 0.05);
    g.gain.setValueAtTime(0.06, t + 0.55); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
    src.connect(bp); bp.connect(g); g.connect(this.master); src.start(t); src.stop(t + 0.95);
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(95, t); o.frequency.linearRampToValueAtTime(120, t + 0.5);
    const og = ctx.createGain(); og.gain.setValueAtTime(0.025, t); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
    o.connect(og); og.connect(this.master); o.start(t); o.stop(t + 0.62);
  }
  water(dur = 1.4) {
    this.log.push({ e: 'water' }); if (this.log.length > 60) this.log.shift();
    if (!this.ready || this.ctx.state !== 'running') return;
    const ctx = this.ctx, t = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1200;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 7000;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05, t + 0.1);
    g.gain.setValueAtTime(0.05, t + dur - 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(hp); hp.connect(lp); lp.connect(g); g.connect(this.master); src.start(t); src.stop(t + dur + 0.05);
  }

  // ================================================================ V3.3/V3.4 drive radio (OFF / Lo-Fi / 시티팝 / 신스웨이브)
  setRadio(ch) {
    if (!['off', 'lofi', 'citypop', 'synthwave'].includes(ch)) ch = 'off';
    this.radio.channel = ch; this.radio.step = 0; this.radio.bar = 0;
    this.radio.log.push({ e: 'radio', ch }); if (this.radio.log.length > 60) this.radio.log.shift();
    // V3.4: a radio chip tap is itself a user gesture — boot the AudioContext here so the very first
    // tap makes sound (previously only the start overlay / key handlers unlocked it → first tap was mute).
    if (!this.ready && ch !== 'off') this.init();
    if (!this.ready || !this.ctx) return;
    this.resumeCtx();
    this.applyRadioGain();
    this.radio.nextTime = this.ctx.currentTime + 0.06;
    if (ch === 'off') this.stopRadio();
    else if (!(typeof document !== 'undefined' && document.hidden)) this.startRadio();
    this.radioTick();
  }
  startRadio() {
    if (!this.radio.timer) this.radio.timer = setInterval(() => this.radioTick(), 90);
    if (this.ctx) this.radio.nextTime = Math.max(this.radio.nextTime, this.ctx.currentTime + 0.06);
  }
  // V3.6: radio gets muffled & quieter with distance from the parked car
  setRadioOutside(outside, distFactor = 1) {
    this.radio.outside = Math.max(0, Math.min(1, outside));
    this.radio.distFactor = Math.max(0, Math.min(1, distFactor));
    this.applyRadioGain(0.06);
  }
  updateWalk(walking, moving, speed) {
    if (!this.ready || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    const wind = walking ? (moving ? 0.030 : 0.010) : 0;
    this.walk.wind = wind; this.walk.moving = !!moving;
    if (this.nodes.walkWind) {
      this.nodes.walkWind.gain.gain.setTargetAtTime(wind, t, 0.12);
      this.nodes.walkWind.filter.frequency.setTargetAtTime(520 + (moving ? 180 : 0), t, 0.1);
    }
    if (walking && moving) {
      this.walk.acc += Math.max(0.5, speed || 4.2) * 0.26 * 0.016;
      if (this.walk.acc > 0.5) {
        this.walk.acc = 0; this.walk.steps++; this.footstep();
      }
    } else this.walk.acc = Math.min(this.walk.acc, 0.4);
  }
  footstep() {
    const ctx = this.ctx, t = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 380 + Math.random() * 160; f.Q.value = 0.6;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.055 + Math.random() * 0.02, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.085);
    src.connect(f); f.connect(g); g.connect(this.master); src.start(t, Math.random()); src.stop(t + 0.11);
  }
  // police siren: two-tone wail (oscillator frequency swept by a slow LFO) — switched with wanted level
  setSiren(on, level = 0.10) {
    if (!this.ready || !this.ctx) return;
    if (this.ctx.state !== 'running') return;
    const ctx = this.ctx, t = ctx.currentTime;
    if (on && !this.sirenNodes) {
      const osc = ctx.createOscillator(); osc.type = 'sawtooth'; osc.frequency.value = 820;
      const lfo = ctx.createOscillator(); lfo.type = 'triangle'; lfo.frequency.value = 1.1;
      const lfoGain = ctx.createGain(); lfoGain.gain.value = 240;
      lfo.connect(lfoGain); lfoGain.connect(osc.frequency);
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 1.1;
      const g = ctx.createGain(); g.gain.value = 0;
      osc.connect(f); f.connect(g); g.connect(this.master);
      osc.start(); lfo.start();
      this.sirenNodes = { osc, lfo, g }; this.sirenLog.push({ e: 'siren', on: true }); if (this.sirenLog.length > 30) this.sirenLog.shift();
    }
    if (this.sirenNodes) {
      this.sirenLevel = on ? level : 0;
      this.sirenNodes.g.gain.setTargetAtTime(on ? level : 0, t, 0.12);
      if (!on) { this.sirenLog.push({ e: 'siren', on: false }); const sn = this.sirenNodes; this.sirenNodes = null; setTimeout(() => { try { sn.osc.stop(); sn.lfo.stop(); } catch (e) { /* already stopped */ } }, 450); }
    }
  }
  // hi-pass automatic toll payment blip (two rising beeps)
  hiPass() {
    if (!this.ready || this.ctx.state !== 'running') return;
    const ctx = this.ctx, t = ctx.currentTime;
    [1568, 2093].forEach((fr, i) => {
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = fr;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t + i * 0.09); g.gain.exponentialRampToValueAtTime(0.12, t + i * 0.09 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.09 + 0.16);
      o.connect(g); g.connect(this.master); o.start(t + i * 0.09); o.stop(t + i * 0.09 + 0.2);
    });
    this.log.push({ e: 'hipass' }); if (this.log.length > 60) this.log.shift();
  }
  // speed-camera flash shutter
  shutter() {
    if (!this.ready || this.ctx.state !== 'running') return;
    const ctx = this.ctx, t = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 1800;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.22, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    src.connect(f); f.connect(g); g.connect(this.master); src.start(t, Math.random()); src.stop(t + 0.12);
    const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = 2400;
    const og = ctx.createGain(); og.gain.setValueAtTime(0.05, t); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
    o.connect(og); og.connect(this.master); o.start(t); o.stop(t + 0.05);
    this.log.push({ e: 'shutter' }); if (this.log.length > 60) this.log.shift();
  }
  applyRadioGain(tc = 0.06) {
    if (!this.radioBus || !this.ctx) return;
    const v = this.radio.channel === 'off' ? 0 : this.radio.volume * 0.5 * this.radio.distFactor;
    this.radioBus.gain.setTargetAtTime(v, this.ctx.currentTime, tc);
    if (this.radioLP) {
      const fr = this.radio.outside > 0.02 ? 18000 * Math.pow(480 / 18000, this.radio.outside) : 18000;
      this.radioLPFreqTarget = fr;
      this.radioLP.frequency.setTargetAtTime(fr, this.ctx.currentTime, 0.08);
    }
  }
  setRadioVolume(v) {
    this.radio.volume = Math.max(0, Math.min(1, Number(v) || 0));
    this.applyRadioGain(0.03);
  }
  radioTick() {
    if (!this.ready || !this.ctx || this.radio.channel === 'off') return;
    if (this.ctx.state !== 'running') return;
    const cfg = RADIO_DEFS[this.radio.channel]; if (!cfg) return;
    const sd = 60 / cfg.bpm / 4;
    if (this.radio.nextTime < this.ctx.currentTime - 0.2) this.radio.nextTime = this.ctx.currentTime + 0.04;
    let guard = 0;
    while (this.radio.nextTime < this.ctx.currentTime + 0.16 && guard++ < 16) {
      this.scheduleRadioStep(this.radio.channel, cfg, this.radio.step, this.radio.nextTime, sd);
      this.radio.nextTime += sd;
      this.radio.step = (this.radio.step + 1) % 64;
      if (this.radio.step === 0) this.radio.bars++;
    }
  }
  // ---- tiny synth voices (all end on their own; nothing is left connected)
  _rTone(t, midi, dur, type, gain, opts = {}) {
    const ctx = this.ctx;
    const { attack = 0.012, release = 0.12, cutoff = 0, q = 1.0, detune = 0, send = 0.0, glide = 0 } = opts;
    const g = ctx.createGain();
    const peak = Math.max(0.0002, gain);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.setValueAtTime(peak, t + Math.max(attack + 0.005, dur));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + release);
    let node = g;
    if (cutoff) {
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = q;
      f.frequency.setValueAtTime(cutoff, t);
      if (glide) f.frequency.exponentialRampToValueAtTime(Math.max(80, cutoff * glide), t + dur + release);
      g.connect(f); node = f;
    }
    node.connect(this.radioBus);
    if (send > 0) { const s = ctx.createGain(); s.gain.value = send; node.connect(s); s.connect(this.radioDelayIn); }
    const freq = 440 * Math.pow(2, (midi - 69) / 12);
    const osc = ctx.createOscillator(); osc.type = type; osc.frequency.setValueAtTime(freq, t); osc.detune.value = detune;
    osc.connect(g); osc.start(t); osc.stop(t + dur + release + 0.03);
    this.radio.notes++;
  }
  _rNoise(t, dur, gain, { type = 'bandpass', freq = 1800, q = 0.9, freqEnd = 0 } = {}) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.radioBus); src.start(t, Math.random() * 1.5); src.stop(t + dur + 0.03);
  }
  _rKick(t, gain = 0.24) {
    const ctx = this.ctx;
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(128, t); o.frequency.exponentialRampToValueAtTime(44, t + 0.10);
    const g = ctx.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
    o.connect(g); g.connect(this.radioBus); o.start(t); o.stop(t + 0.26);
  }
  _rSnare(t, gain = 0.12, decay = 0.12) {
    this._rNoise(t, decay, gain, { type: 'bandpass', freq: 1900, q: 0.7 });
    this._rTone(t, 57, 0.03, 'triangle', gain * 0.5, { attack: 0.002, release: decay * 0.6 });
  }
  scheduleRadioStep(ch, cfg, step, t, sd) {
    const s = step % 16, bar = Math.floor(step / 16) % 4;
    const chord = cfg.chords[bar], root = cfg.roots[bar];
    if (ch === 'lofi') {
      // warm electric-piano chords (2 hits per bar), soft boom-bap kick/snare, round sine bass, vinyl crackle
      if (s === 0 || s === 10) {
        for (let i = 0; i < chord.length; i++) {
          this._rTone(t + i * 0.011, chord[i], sd * (s === 0 ? 7 : 4.5), 'triangle', 0.040, { attack: 0.02, release: 0.7, cutoff: 1000, q: 0.6, detune: (i - 1) * 4, send: 0.14 });
          this._rTone(t + i * 0.011, chord[i] - 12, sd * 5, 'sine', 0.022, { attack: 0.02, release: 0.5, cutoff: 600 });
        }
      }
      if (s === 0) this._rTone(t, chord[0] - 24, sd * 14, 'sine', 0.05, { attack: 0.03, release: 0.5, cutoff: 320 });
      if (s === 0 || s === 6 || s === 10) {
        const n = root + (s === 10 ? 7 : 0);
        this._rTone(t, n, sd * 2.4, 'sine', 0.15, { attack: 0.008, release: 0.2, cutoff: 420 });
        this._rTone(t, n, sd * 1.8, 'triangle', 0.045, { attack: 0.008, release: 0.15, cutoff: 520 });
      }
      if (s === 0 || s === 7 || s === 10) this._rKick(t, s === 0 ? 0.24 : 0.16);
      if (s === 4 || s === 12) this._rSnare(t, 0.07, 0.14);
      if (s % 2 === 0 && s !== 0) this._rNoise(t, 0.035, 0.018, { type: 'highpass', freq: 6500 });
      if (s % 8 === 0) this._rNoise(t + 0.01, 0.02, 0.006, { type: 'highpass', freq: 3200 });
    } else if (ch === 'citypop') {
      // bright syncopated 7th-chord stabs, funky octave bass, 4-on-floor kick, clap/snare, 8th arp lead
      if (s === 0 || s === 3 || s === 6 || s === 10 || s === 13) {
        for (let i = 0; i < chord.length; i++) {
          this._rTone(t + i * 0.006, chord[i], sd * 0.85, 'sawtooth', 0.024, { attack: 0.008, release: 0.22, cutoff: 2300, q: 1.2, detune: (i - 1.5) * 5, send: 0.16 });
          this._rTone(t + i * 0.006, chord[i], sd * 0.85, 'triangle', 0.026, { attack: 0.006, release: 0.2, cutoff: 1900 });
        }
      }
      if (cfg.bass[s] !== undefined) {
        const n = root + cfg.bass[s];
        this._rTone(t, n, sd * 1.35, 'sawtooth', 0.042, { attack: 0.005, release: 0.07, cutoff: 680, q: 2.6, glide: 0.4 });
        this._rTone(t, n, sd * 1.3, 'sine', 0.10, { attack: 0.005, release: 0.08, cutoff: 500 });
      }
      if (s % 4 === 0) this._rKick(t, 0.22);
      if (s === 4 || s === 12) { this._rSnare(t, 0.105, 0.1); this._rNoise(t, 0.07, 0.04, { type: 'bandpass', freq: 1500, q: 2.2 }); }
      if (s % 2 === 0) this._rNoise(t, 0.05, 0.028, { type: 'highpass', freq: 7200 });
      else this._rNoise(t, 0.022, 0.012, { type: 'highpass', freq: 8000 });
      if (bar % 2 === 1 && s % 2 === 0) {
        const n = chord[(s / 2) % chord.length] + 12;
        this._rTone(t, n, sd * 0.7, 'triangle', 0.03, { attack: 0.006, release: 0.18, cutoff: 2800, send: 0.32 });
      }
    } else if (ch === 'synthwave') {
      // pulsing 16th saw bass, 4-on-floor kick + gated snare, detuned pad, up-down arp lead
      if (s === 0) {
        for (let i = 0; i < chord.length; i++) {
          this._rTone(t, chord[i], sd * 15, 'sawtooth', 0.026, { attack: 0.25, release: 0.55, cutoff: 1250, q: 0.8, detune: (i - 1) * 7, send: 0.1 });
          this._rTone(t, chord[i] - 12, sd * 15, 'triangle', 0.032, { attack: 0.2, release: 0.5, cutoff: 900 });
        }
      }
      this._rTone(t, root + cfg.bass[s], sd * 0.72, 'sawtooth', 0.06, { attack: 0.004, release: 0.05, cutoff: 560, q: 3.2, glide: 0.5 });
      if (s % 4 === 0 || s === 6 || s === 14) this._rTone(t, root + cfg.bass[s] - 12, sd * 0.9, 'sine', 0.055, { attack: 0.004, release: 0.07, cutoff: 300 });
      if (s % 4 === 0) this._rKick(t, 0.24);
      if (s === 4 || s === 12) this._rSnare(t, 0.125, 0.2);
      if (s % 2 === 1) this._rNoise(t, 0.03, 0.022, { type: 'highpass', freq: 7000 });
      const arpIdx = [0, 1, 2, 1][s % 4];
      this._rTone(t, chord[arpIdx] + 12, sd * 0.6, 'square', 0.018, { attack: 0.004, release: 0.06, cutoff: 2900, q: 1.4, send: 0.34 });
      this._rTone(t, chord[arpIdx] + 24, sd * 0.55, 'triangle', 0.014, { attack: 0.004, release: 0.07, cutoff: 3200, send: 0.2 });
    }
  }
  radioPeak() {
    if (!this.radioAnalyser) return 0;
    this.radioAnalyser.getFloatTimeDomainData(this.radioPeakBuf);
    let p = 0; for (let i = 0; i < this.radioPeakBuf.length; i++) { const a = Math.abs(this.radioPeakBuf[i]); if (a > p) p = a; }
    return p;
  }
  radioState() {
    return { channel: this.radio.channel, volume: this.radio.volume, step: this.radio.step, notes: this.radio.notes, bars: this.radio.bars,
      busGain: this.radioBus ? +this.radioBus.gain.value.toFixed(4) : null, hasBus: !!this.radioBus, hasTimer: !!this.radio.timer,
      ctxState: this.ctx ? this.ctx.state : 'none', log: this.radio.log.slice(-8),
      // V3.6: outdoor / distance-from-car filter state
      outside: +this.radio.outside.toFixed(3), distFactor: +this.radio.distFactor.toFixed(3),
      lpFreq: this.radioLP ? Math.round(this.radioLP.frequency.value) : null, hasLP: !!this.radioLP, lpTarget: this.radioLPFreqTarget != null ? Math.round(this.radioLPFreqTarget) : null,
      sirenOn: !!this.sirenNodes, sirenLevel: +this.sirenLevel.toFixed(3),
      steps: this.walk.steps, wind: +this.walk.wind.toFixed(3), sirenLog: this.sirenLog.slice(-4) };
  }
}
