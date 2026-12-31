// SNOW DRIFT 3D — V4.3 turbo blow-off valve (BOV) + anti-lag / popcorn bang system.
//  · Boost / boost-pressure model driven by the real engine state (rpm × throttle × gear shift cut):
//      turbo_i4 / diesel_heavy → real spool lag (turbo charge builds with rpm × throttle, bleeds on lift)
//      flat6 · v10_v12 · v8_muscle → high-rpm intake "pssh" (crisp supercar / muscle variants)
//      ev_whine → completely silent (no BOV, no pop, no smoke)
//  · Trigger: throttle lift OR gear shift after high rpm (≥ 4,200 rpm, or 60 % of redline on low-revving diesels)
//    with boost pressure ≥ 0.25. Strength is proportional to the stored boost pressure.
//  · Anti-lag / popcorn bang: when the car is tuned (garage.engine stage1+ or track exhaust) or in car-meet rev mode,
//    a lift-off / the ANTI-LAG button schedules random back-fire pops (audio.pop + back-fire flame particles).
//  · Web Audio: band-passed noise sweep bursts (BOV), sine whistle (diesel turbo), pop bursts through GameAudio.pop.
//    Every node is disconnected in `onended`; master gain / mute are respected (routed through audio.master).

export const BOV_LIFT_RPM = 4200;
export const BOV_CLASSES = ['super_crisp', 'sport_crisp', 'muscle_deep', 'turbo', 'diesel', 'ev'];

export function bovClassFor(profileId) {
  switch (profileId) {
    case 'v10_v12': return 'super_crisp';
    case 'flat6': return 'sport_crisp';
    case 'v8_muscle': return 'muscle_deep';
    case 'diesel_heavy': return 'diesel';
    case 'ev_whine': return 'ev';
    case 'turbo_i4':
    default: return 'turbo';
  }
}

// per-class synthesis (frequency sweep, gain, decay)
export const BOV_PARAMS = {
  super_crisp: { from: 5400, to: 1050, dur: 0.44, gain: 0.30, q: 1.15, flutter: 2, whistle: 0 },
  sport_crisp: { from: 4400, to: 900, dur: 0.46, gain: 0.26, q: 1.0, flutter: 2, whistle: 0 },
  muscle_deep: { from: 2500, to: 420, dur: 0.40, gain: 0.24, q: 0.85, flutter: 1, whistle: 0 },
  turbo: { from: 3600, to: 720, dur: 0.42, gain: 0.21, q: 0.95, flutter: 2, whistle: 0.035 },
  diesel: { from: 3000, to: 640, dur: 0.38, gain: 0.14, q: 0.9, flutter: 0, whistle: 0.09 },
  ev: null,
};

export function createBovSystem({ audio, onPop, onFlame, rng = Math.random } = {}) {
  const st = {
    boost: 0, prevThrottle: 0, prevGear: null, cool: 0,
    bov: 0, pops: 0, whistles: 0, scheduled: 0, active: 0, leaks: 0, flames: 0, peakBoost: 0,
    log: [], pending: [], last: null, enabled: true, meetAntilag: false,
  };
  const live = new Set();

  function log(e) { st.log.push(e); if (st.log.length > 80) st.log.shift(); }

  function ctxOk() { return !!(audio && audio.ready && audio.ctx && audio.ready && audio.ctx.state === 'running' && audio.noiseBuf) && !audio.muted; }

  function track(src, nodes, stopAt) {
    st.active++; live.add(src);
    src.onended = () => {
      try { for (const n of nodes) n.disconnect(); } catch (e) { /* already gone */ }
      try { src.disconnect(); } catch (e) { /* */ }
      live.delete(src); st.active = Math.max(0, st.active - 1);
    };
    try { src.start(0); src.stop(stopAt); } catch (e) { live.delete(src); st.active = Math.max(0, st.active - 1); }
  }

  // one filtered-noise sweep burst: the BOV "psshh"
  function burst(t0, from, to, dur, gain, q, sweepFrac = 0.55) {
    const ctx = audio.ctx; const t = ctx.currentTime + t0;
    const src = ctx.createBufferSource(); src.buffer = audio.noiseBuf; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = q;
    f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(Math.max(80, to), t + dur * sweepFrac);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(audio.master);
    st.scheduled++;
    track(src, [f, g], t + dur + 0.02);
  }
  function whistle(t0, dur, gain, f0 = 2300, f1 = 3600) {
    const ctx = audio.ctx; const t = ctx.currentTime + t0;
    const o = ctx.createOscillator(); o.type = 'triangle';
    o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(audio.master);
    track(o, [g], t + dur + 0.02);
  }

  // play the blow-off sound for a class at an intensity (0..1)
  function playBov(cls, intensity = 1) {
    const p = BOV_PARAMS[cls];
    if (!p) return false;          // EV: silent by design
    const k = Math.max(0.25, Math.min(1, intensity));
    st.bov++; st.last = { e: 'bov', cls, intensity: +k.toFixed(2), t: Date.now(), played: ctxOk() };
    log({ e: 'bov', cls, intensity: +k.toFixed(2), played: ctxOk() });
    if (!ctxOk()) return true;
    burst(0, p.from * (0.9 + 0.2 * k), p.to, p.dur * (0.85 + 0.3 * k), p.gain * (0.45 + 0.55 * k), p.q);
    const fl = p.flutter || 0;
    for (let i = 1; i <= fl; i++) if (k > 0.6 - i * 0.08) burst(0.05 + i * 0.055, p.from * (0.85 - 0.05 * i), p.to * (1.15 + 0.1 * i), p.dur * 0.32, p.gain * 0.36 * k, p.q, 0.5);
    if (p.whistle > 0) whistle(0.02, 0.34, p.whistle * k, cls === 'diesel' ? 2100 : 2500, cls === 'diesel' ? 3300 : 4200);
    return true;
  }

  function firePop(intensity = 1) {
    st.pops++; st.last = { e: 'pop', intensity: +intensity.toFixed(2), t: Date.now() };
    log({ e: 'pop', intensity: +intensity.toFixed(2) });
    if (typeof onPop === 'function') { try { onPop(intensity); } catch (e) { /* */ } }
    else if (audio && audio.pop) audio.pop(intensity);
    st.flames++;
    if (typeof onFlame === 'function') { try { onFlame(intensity); } catch (e) { /* */ } }
  }

  // schedule a popcorn/anti-lag burst (n pops over ~0.6 s)
  function schedulePops(n, base = 1) {
    for (let i = 0; i < n; i++) {
      st.pending.push({ at: 0.02 + rng() * 0.09 + i * (0.07 + rng() * 0.09), intensity: base * (0.7 + rng() * 0.5) });
    }
    st.pending.sort((a, b) => a.at - b.at);
  }

  // ANTI-LAG button (car meet): rev limiter hard cut → a volley of pops + flames right now
  function antilagBurst(n = 6) {
    schedulePops(n, 1.1);
    return { scheduled: n };
  }

  // called every frame from the game loop
  function update(dt, s = {}) {
    // 1) fire due pops
    for (let i = st.pending.length - 1; i >= 0; i--) {
      st.pending[i].at -= dt;
      if (st.pending[i].at <= 0) { firePop(st.pending[i].intensity); st.pending.splice(i, 1); }
    }
    if (!st.enabled) return null;
    const rpmNorm = Math.max(0, Math.min(1.2, s.rpm || 0));
    const redline = s.redline || 7000;
    const engineRpm = rpmNorm * redline;
    const throttle = Math.max(0, Math.min(1, s.throttle || 0));
    const gear = s.gear != null ? s.gear : null;
    const cls = s.bovClass || bovClassFor(s.profileId);
    if (st.cool > 0) st.cool -= dt;
    if (cls === 'ev') { st.prevThrottle = throttle; st.prevGear = gear; st.boost = 0; return null; }

    // 2) boost pressure model
    const spoolStart = cls === 'diesel' ? 0.30 : cls === 'turbo' ? 0.30 : 0.52;
    const load = Math.max(0, Math.min(1, (rpmNorm - spoolStart) / Math.max(0.05, 1 - spoolStart))) * Math.min(1, throttle / 0.35);
    const turboLike = cls === 'turbo' || cls === 'diesel';
    if (turboLike) st.boost = Math.max(load, st.boost * Math.pow(0.42, dt));
    else st.boost = Math.max(load, st.boost * Math.pow(0.25, dt));
    st.peakBoost = Math.max(st.peakBoost, st.boost);

    // 3) trigger conditions: lift-off or shift
    const lifted = st.prevThrottle > 0.5 && throttle < 0.15;
    const shifted = st.prevGear != null && gear != null && gear !== st.prevGear;
    const rpmThr = cls === 'diesel' ? Math.min(BOV_LIFT_RPM, redline * 0.6) : BOV_LIFT_RPM;
    const highRpm = engineRpm >= rpmThr;
    let ev = null;
    if ((lifted || shifted) && highRpm && st.boost >= 0.25 && st.cool <= 0) {
      const intensity = Math.max(0.25, Math.min(1, st.boost));
      playBov(cls, intensity);
      st.cool = 0.18;
      ev = { type: 'bov', cls, intensity: +intensity.toFixed(2), rpm: Math.round(engineRpm), via: shifted ? 'shift' : 'lift' };
      // anti-lag / popcorn: tuned cars (stage 1+ engine or track exhaust) or car-meet rev mode
      const tuned = (s.engineStage && s.engineStage !== 'stock') || s.exhaust === 'track';
      if (tuned || s.meetRev) {
        const n = 1 + Math.floor(rng() * (s.meetRev ? 4 : 3));
        schedulePops(n, s.meetRev ? 1.15 : 1.0);
        st.meetAntilag = !!s.meetRev;
        ev.antilag = n;
      }
    }
    st.prevThrottle = throttle; st.prevGear = gear;
    return ev;
  }

  function reset() { st.boost = 0; st.prevThrottle = 0; st.prevGear = null; st.cool = 0; st.pending.length = 0; }

  function stats() {
    return {
      enabled: st.enabled, boost: +st.boost.toFixed(3), peakBoost: +st.peakBoost.toFixed(3), bov: st.bov, pops: st.pops, whistles: st.whistles,
      scheduled: st.scheduled, active: st.active, live: live.size, leaks: st.leaks, flames: st.flames, pending: st.pending.length, last: st.last,
      log: st.log.slice(-14),
    };
  }
  return { update, playBov, firePop, schedulePops, antilagBurst, reset, stats, setEnabled: (on) => { st.enabled = !!on; return st.enabled; }, _st: st };
}
