// Web Audio synthesised soundscape (V3): engine, ice rumble, wind, slip hiss,
// 7-speed PDK shifts (performance-shift crack / overrun pop), downshift rev-match blips,
// exhaust popcorn / backfire pops, and a convolution-reverb tunnel echo that fades in automatically.
export class GameAudio {
  constructor() {
    this.ctx = null; this.ready = false; this.muted = false;
    this.master = null; this.nodes = {};
    this.tunnelAmt = 0;
    this.log = [];
  }
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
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
      this.ready = true;
    } catch (e) { console.warn('audio init failed', e); }
  }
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
  update({ rpm, speedNorm, throttle, nitro, slip, braking, gear = 3, exhaust = 'sport', tunnel = 0 }) {
    if (!this.ready || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    const e = this.nodes.engine;
    const loud = exhaust === 'track' ? 1.25 : exhaust === 'sport' ? 1.05 : 0.82;
    const bright = exhaust === 'track' ? 1.5 : exhaust === 'sport' ? 1.15 : 0.8;
    const f = 40 + rpm * 165 + nitro * 22 + (gear - 1) * 5;
    e.o1.frequency.setTargetAtTime(f, t, 0.035);
    e.o2.frequency.setTargetAtTime(f * 0.5, t, 0.035);
    e.filter.frequency.setTargetAtTime((300 + rpm * 1500 + throttle * 500 + nitro * 900) * bright, t, 0.05);
    e.gain.gain.setTargetAtTime((0.030 + throttle * 0.05 + rpm * 0.045 + nitro * 0.02) * loud, t, 0.06);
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
}
