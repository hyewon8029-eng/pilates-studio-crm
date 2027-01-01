// SNOW DRIFT 3D — V4.4 multiplayer police vs runaway pursuit system (pure logic + Web Audio siren).
//
//  Roles
//    · 'civilian' (도주/시민): the player drives normally. Speeding through a police checkpoint (검문소 돌파) or
//      smashing its barrier raises the 5-star heat (수배도 0~5). While heat > 0 an AI patrol car ('AI 순찰차', solo)
//      or a remote patroller (multiplayer) chases. Staying inside the patrol's catch radius at a boxed-in speed
//      fills the bust gauge (4 s) → BUSTED (fine = heat × 250,000 원, heat cleared, patrol reward). Breaking line of
//      sight (patrol > 75 m away, tunnel bore, Inje circuit) for 8 s → ESCAPED (heat cleared, escape reward 120).
//    · 'patrol' (순찰/경찰): the player is the chaser. In solo an 'AI 도주차' with heat 2 flees ahead; closing within
//      16 m slows it down and the same 4 s bust gauge fills → BUSTED (patrol reward 220,000 원, target heat cleared).
//      In multiplayer the server arbitrates pursuit_role / pursuit_state / pursuit_checkpoint / pursuit_bust.
//
//  Checkpoints (3 on the 30 km loop): cones + barrier arm + siren pole + spike/slow zone.
//      · slow pass  (≤ 45 km/h) through the open lane → checked, no heat
//      · fast pass  (> 45 km/h) → 검문소 돌파 → heat +1
//      · barrier lane (lat −5.2 … −0.5) collision → heat +1 + speed cut (handled by the game step)
//      · spike strip lane (lat 3.2 … 5.4) → tyres punctured feel: speed cut (handled by the game step)
//
//  Nothing here fakes a player name: solo AI cars are labelled 'AI 순찰차' / 'AI 도주차' by the game.

export const PURSUIT = {
  MAX_HEAT: 5,
  FINE_PER_STAR: 250000,
  CATCH_RADIUS: 16,          // m — patrol within this radius builds the bust gauge
  CATCH_SPEED_KMH: 70,       // runner must be slower than this to be boxed in (or within CATCH_TIGHT m)
  CATCH_TIGHT: 5,
  BUST_SECONDS: 4.0,
  BUST_DECAY_PER_SEC: 0.45,
  ESCAPE_RADIUS: 75,         // m — beyond this the patrol loses line of sight
  ESCAPE_SECONDS: 8.0,
  ESCAPE_DECAY_PER_SEC: 0.5,
  CHECKPOINT_SPEED_KMH: 45,  // above this = 돌파
  CHECKPOINT_RADIUS: 14,
  BARRIER_TOLERANCE_S: 2.4,
  BARRIER_LAT_MIN: -5.2,
  BARRIER_LAT_MAX: -0.5,
  SPIKE_LAT_MIN: 3.2,
  SPIKE_LAT_MAX: 5.6,
  SPIKE_KMH: 18,
  ARREST_REWARD: 220000,
  ESCAPE_REWARD: 120000,
  SIREN_LEVEL: 0.10,
};

// 3 real checkpoints on the 30 km loop (chunk 400 m): alpine · rest forest · coast
export const CHECKPOINT_DEFS = [
  { id: 'cp-alpine', name: '알파인 검문소', en: 'ALPINE CHECKPOINT', s: 3900, zone: 'alpine' },
  { id: 'cp-rest', name: '숲속 검문소', en: 'FOREST CHECKPOINT', s: 9500, zone: 'rest' },
  { id: 'cp-coast', name: '해안 검문소', en: 'COAST CHECKPOINT', s: 17300, zone: 'coast' },
];

export function wrapDeltaS(a, b, L) {
  let d = (a - b) % L;
  if (d > L / 2) d -= L;
  if (d < -L / 2) d += L;
  return d;
}

// forward crossing of a checkpoint point: previous frame behind (−), this frame at/after (+), small step (< 60 m)
export function crossedCheckpointS(prevS, s, cpS, L) {
  const d0 = wrapDeltaS(prevS, cpS, L);
  const d1 = wrapDeltaS(s, cpS, L);
  return d0 < 0 && d1 >= 0 && (d1 - d0) < 60 && d1 < 30;
}

export function createPursuitSystem(opts = {}) {
  const C = { ...PURSUIT, ...(opts.constants || {}) };
  const st = {
    role: 'civilian',           // 'civilian' (도주/시민) | 'patrol' (순찰/경찰)
    heat: 0,                    // 0..5 stars (the runner's heat)
    bust: 0,                    // 0..1 arrest gauge
    escapeT: 0,                 // 0..ESCAPE_SECONDS line-of-sight lost timer
    phase: 'idle',              // idle | chase | escape
    arrests: 0,                 // times this player (as patrol) busted a runner
    caught: 0,                  // times this player (as civilian) got busted
    escapes: 0,                 // times the runner escaped
    checkpointRuns: 0,
    checkpointPasses: 0,
    barrierHits: 0,
    spikeHits: 0,
    finesPaid: 0,
    rewards: 0,
    lastEvent: null,
    events: [],
    history: [],
  };
  const listeners = [];
  function emit(ev) {
    ev.t = ev.t || Date.now();
    st.events.push(ev); if (st.events.length > 40) st.events.shift();
    st.lastEvent = ev;
    for (const fn of listeners) { try { fn(ev); } catch (e) { /* */ } }
    return ev;
  }
  const snap = () => ({
    role: st.role, heat: st.heat, maxHeat: C.MAX_HEAT, bust: +st.bust.toFixed(4), escapeT: +st.escapeT.toFixed(3),
    escapeLeft: +Math.max(0, C.ESCAPE_SECONDS - st.escapeT).toFixed(2), phase: st.phase,
    fine: st.heat * C.FINE_PER_STAR,
    arrests: st.arrests, caught: st.caught, escapes: st.escapes, checkpointRuns: st.checkpointRuns, checkpointPasses: st.checkpointPasses,
    barrierHits: st.barrierHits, spikeHits: st.spikeHits, finesPaid: st.finesPaid, rewards: st.rewards,
  });

  function setRole(role) {
    const next = role === 'patrol' ? 'patrol' : 'civilian';
    if (next !== st.role) { st.role = next; st.bust = 0; st.escapeT = 0; st.phase = 'idle'; }
    return st.role;
  }
  function setHeat(n) {
    const v = Math.max(0, Math.min(C.MAX_HEAT, Math.round(Number(n) || 0)));
    st.heat = v;
    if (v === 0) { st.bust = 0; st.escapeT = 0; st.phase = 'idle'; }
    return st.heat;
  }
  function raiseHeat(n = 1, reason = '') {
    const before = st.heat;
    st.heat = Math.max(0, Math.min(C.MAX_HEAT, st.heat + (Number(n) || 0)));
    st.history.push({ type: 'heat', delta: st.heat - before, heat: st.heat, reason: String(reason || '').slice(0, 40), t: Date.now() });
    if (st.history.length > 40) st.history.shift();
    if (st.heat > before) emit({ type: 'heat', heat: st.heat, before, reason: String(reason || '').slice(0, 40) });
    return { before, heat: st.heat, added: st.heat - before, fine: st.heat * C.FINE_PER_STAR };
  }
  function reduceHeat(n = 1, reason = '') {
    const before = st.heat;
    st.heat = Math.max(0, st.heat - Math.max(0, Math.round(Number(n) || 0)));
    if (st.heat === 0) { st.bust = 0; st.escapeT = 0; st.phase = 'idle'; }
    if (st.heat !== before) emit({ type: 'heat_down', heat: st.heat, before, reason: String(reason || '').slice(0, 40) });
    return { before, heat: st.heat, removed: before - st.heat };
  }
  function clearHeat(reason = '') {
    const before = st.heat;
    st.heat = 0; st.bust = 0; st.escapeT = 0; st.phase = 'idle';
    if (before > 0) emit({ type: 'heat_clear', before, reason: String(reason || '').slice(0, 40) });
    return true;
  }

  // checkpoint crossing judgement (call once per frame per checkpoint with the previous/new arc-length)
  function crossCheckpoint(cp, prevS, s, kmh, L) {
    if (!cp || !Number.isFinite(cp.s) || !Number.isFinite(prevS) || !Number.isFinite(s) || !(L > 0)) return { crossed: false };
    if (!crossedCheckpointS(prevS, s, cp.s, L)) return { crossed: false };
    const speed = Math.max(0, Number(kmh) || 0);
    if (st.role === 'patrol') { st.checkpointPasses += 1; return { crossed: true, patrol: true, reckless: false, heatAdded: 0, heat: st.heat, cpId: cp.id, kmh: +speed.toFixed(1) }; }
    if (speed > C.CHECKPOINT_SPEED_KMH) {
      const r = raiseHeat(1, '검문소 돌파');
      st.checkpointRuns += 1;
      return { crossed: true, patrol: false, reckless: true, heatAdded: r.added, heat: st.heat, cpId: cp.id, kmh: +speed.toFixed(1), limitKmh: C.CHECKPOINT_SPEED_KMH };
    }
    st.checkpointPasses += 1;
    return { crossed: true, patrol: false, reckless: false, heatAdded: 0, heat: st.heat, cpId: cp.id, kmh: +speed.toFixed(1), limitKmh: C.CHECKPOINT_SPEED_KMH };
  }
  function noteBarrier() { st.barrierHits += 1; if (st.role === 'civilian') return raiseHeat(1, '바리케이드 충돌'); return { before: st.heat, heat: st.heat, added: 0 }; }
  function noteSpike() { st.spikeHits += 1; return st.spikeHits; }

  // per-frame gauge update
  // ctx: { dist (m patrol↔runner, Infinity when none), runnerKmh, patrolActive, losBlocked }
  function tick(dt, ctx = {}) {
    dt = Math.max(0, Math.min(0.25, Number(dt) || 0));
    const dist = Number.isFinite(ctx.dist) ? ctx.dist : Infinity;
    const kmh = Math.max(0, Number(ctx.runnerKmh) || 0);
    const patrolActive = ctx.patrolActive !== false;
    const losBlocked = !!ctx.losBlocked;
    if (st.heat <= 0) { st.bust = 0; st.escapeT = 0; st.phase = 'idle'; return snap(); }

    let inCatch = false;
    if (patrolActive && !losBlocked) {
      inCatch = dist <= C.CATCH_RADIUS && (kmh <= C.CATCH_SPEED_KMH || dist <= C.CATCH_TIGHT);
    }
    if (inCatch) {
      st.phase = 'chase';
      st.bust = Math.min(1, st.bust + dt / C.BUST_SECONDS);
      st.escapeT = Math.max(0, st.escapeT - C.ESCAPE_DECAY_PER_SEC * dt);
    } else {
      st.bust = Math.max(0, st.bust - C.BUST_DECAY_PER_SEC * dt);
    }
    if (inCatch) {
      if (st.bust >= 1 - 1e-9) return busted();
      return snap();
    }
    const escapedLoS = losBlocked || (patrolActive && dist > C.ESCAPE_RADIUS);
    if (escapedLoS) {
      st.escapeT = Math.min(C.ESCAPE_SECONDS, st.escapeT + dt);
      st.phase = st.bust > 0.02 ? 'chase' : 'escape';
      if (st.escapeT >= C.ESCAPE_SECONDS - 1e-9) return escaped();
      return snap();
    }
    // patrol present & near-ish but not catching: chase, timers decay
    st.escapeT = Math.max(0, st.escapeT - C.ESCAPE_DECAY_PER_SEC * dt);
    if (patrolActive) st.phase = 'chase';
    return snap();
  }

  function busted() {
    const heatBefore = st.heat;
    const patrol = st.role === 'patrol';
    const fine = patrol ? 0 : heatBefore * C.FINE_PER_STAR;
    const reward = patrol ? C.ARREST_REWARD : 0;
    if (patrol) st.arrests += 1; else st.caught += 1;
    st.finesPaid += fine; st.rewards += reward;
    st.heat = 0; st.bust = 0; st.escapeT = 0; st.phase = 'idle';
    emit({ type: 'busted', role: st.role, heatBefore, fine, reward });
    return snap();
  }
  function escaped() {
    const heatBefore = st.heat;
    const patrol = st.role === 'patrol';
    const reward = patrol ? 0 : C.ESCAPE_REWARD;
    st.escapes += 1; st.rewards += reward;
    st.heat = 0; st.bust = 0; st.escapeT = 0; st.phase = 'idle';
    emit({ type: 'escaped', role: st.role, heatBefore, reward });
    return snap();
  }

  function drainEvents() { const out = st.events.slice(); st.events.length = 0; return out; }
  function state() { return { ...snap(), history: st.history.slice(-10), lastEvent: st.lastEvent ? { ...st.lastEvent } : null, constants: C }; }

  return {
    state, info: state, snap, setRole, setHeat, raiseHeat, reduceHeat, clearHeat, crossCheckpoint, noteBarrier, noteSpike, tick,
    drainEvents, onChange: (fn) => { listeners.push(fn); return () => { const i = listeners.indexOf(fn); if (i >= 0) listeners.splice(i, 1); }; },
    constants: C, _st: st,
  };
}

// ------------------------------------------------------------------ Web Audio siren (two-tone whoop, honours mute, zero node leaks)
// Connects to audio.master so the game's M mute (master gain 0) silences it. setOn(true) creates an oscillator +
// LFO + filter + gain; setOn(false) fades the gain to 0, stops and disconnects every node after the fade.
export function createPursuitSiren({ audio, level = PURSUIT.SIREN_LEVEL } = {}) {
  let on = false, nodes = null, created = 0, stopped = 0, leaks = 0, reason = '';
  function teardown() {
    if (!nodes) return;
    const n = nodes; nodes = null;
    try { n.gain.gain.setTargetAtTime(0, n.ctx.currentTime, 0.05); } catch (e) { /* */ }
    const stop = () => {
      try { n.osc.stop(); } catch (e) { /* already stopped */ }
      try { n.lfo.stop(); } catch (e) { /* already stopped */ }
      try { n.osc.disconnect(); } catch (e) { /* */ }
      try { n.lfo.disconnect(); } catch (e) { /* */ }
      try { n.lfoGain.disconnect(); } catch (e) { /* */ }
      try { n.filter.disconnect(); } catch (e) { /* */ }
      try { n.gain.disconnect(); } catch (e) { /* */ }
      stopped += 1;
    };
    if (typeof setTimeout === 'function') setTimeout(stop, 220); else stop();
  }
  function setOn(next) {
    next = !!next;
    const a = audio;
    const ready = !!(a && a.ready && a.ctx && a.master);
    if (next === on) {
      // keep level in sync with the game mute while playing
      if (on && nodes && a && a.ctx) { try { nodes.gain.gain.setTargetAtTime(a.muted ? 0 : level, a.ctx.currentTime, 0.05); } catch (e) { /* */ } }
      return on;
    }
    on = next;
    if (!on) { reason = 'off'; teardown(); return on; }
    if (!ready) { reason = 'no_ctx'; return on; }
    if (nodes) return on;
    try {
      const ctx = a.ctx, t = ctx.currentTime;
      if (ctx.state !== 'running') { reason = 'suspended'; on = false; return on; }
      const osc = ctx.createOscillator(); osc.type = 'sawtooth'; osc.frequency.value = 760;
      const lfo = ctx.createOscillator(); lfo.type = 'triangle'; lfo.frequency.value = 2.1;   // two-tone whoop
      const lfoGain = ctx.createGain(); lfoGain.gain.value = 320;
      lfo.connect(lfoGain); lfoGain.connect(osc.frequency);
      const filter = ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = 880; filter.Q.value = 1.3;
      const gain = ctx.createGain(); gain.gain.value = 0;
      osc.connect(filter); filter.connect(gain); gain.connect(a.master);
      osc.start(); lfo.start();
      gain.gain.setTargetAtTime(a.muted ? 0 : level, t, 0.08);
      nodes = { ctx, osc, lfo, lfoGain, filter, gain };
      created += 1; reason = 'playing';
    } catch (e) { reason = 'error'; on = false; nodes = null; }
    return on;
  }
  function stats() {
    const a = audio;
    const ctx = a && a.ctx;
    const isPlaying = !!(nodes && ctx && ctx.state === 'running');
    // an oscillator that was stopped+disconnected is not "active"; scheduled teardown counts as active until it ran
    const active = nodes ? 1 : 0;
    return { on, active, created, stopped, leaks, playing: isPlaying, level: nodes ? level : 0, muted: !!(a && a.muted), reason, ctxState: ctx ? ctx.state : 'none' };
  }
  return { setOn, stats, dispose: () => setOn(false), _nodes: () => nodes };
}
