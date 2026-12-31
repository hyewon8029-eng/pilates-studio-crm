// SNOW DRIFT 3D — V4.1.3 (roadmap V4.1.4) · FLOATING ORIGIN + 30 km CHUNK STREAMING / LOD POOL (staging)
// ==========================================================================================================
//  · FloatingOrigin — keeps every GPU-visible coordinate small: when the camera drifts more than `threshold`
//    (default 1,500 m) from the render origin, the origin is snapped onto a `snap`-m lattice (400 m = one chunk)
//    and the world root is shifted by −origin → render coords stay within ±1,500 m for the whole 30 km loop.
//  · ChunkLodPool — fixed-capacity slot pool (capacity = active window size = 11): THREE.Group payloads are
//    allocated once per slot and recycled forever → memory stays flat while streaming (zero per-chunk allocation).
//  · World30Streamer — maps loop distance s → active window of ±5 chunks (2,000 m) on the 75-chunk loop with
//    3 LOD rings: |d| ≤ 1 FULL · |d| ≤ 3 MID · |d| ≤ 5 LOW (d = signed chunk delta from the camera chunk).
//  · createWorld30Runtime — one-call wiring (origin + pool + streamer) for src/main.js.
//  · floatingOriginSelfTest — full-lap numerical self-test (recenter count, continuity, FP32 ULP, pool reuse, LOD).
//
// Pure ES module (no THREE / DOM): the integrator passes a `factory(slot)` that builds its own chunk payload.
import { WORLD30, makeTrack30, chunkOfS } from './world30_layout.js';

export const FLOAT_DEFAULTS = Object.freeze({
  threshold: 1500,       // recenter when camera is farther than 1,500 m from the render origin
  snap: 400,             // new origin snaps to the chunk lattice (400 m) → deterministic, hysteresis ≈ 1,100–1,500 m
  activeRadius: 5,       // ±5 chunks = 2,000 m streaming radius
  lodRadius: [1, 3, 5],  // FULL |d|≤1 · MID |d|≤3 · LOW |d|≤5
});

// smallest float32 spacing at |v| (metres) — the jitter floor of vertex/model coordinates on the GPU
export function float32Ulp(v) {
  const f = Math.fround(v);
  if (f === 0) return Math.pow(2, -149);
  const e = Math.floor(Math.log2(Math.abs(f)));
  return Math.pow(2, e - 23);
}

// ------------------------------------------------------------------ FloatingOrigin
export class FloatingOrigin {
  constructor({ threshold = FLOAT_DEFAULTS.threshold, snap = FLOAT_DEFAULTS.snap } = {}) {
    this.threshold = threshold;
    this.snap = snap;
    this.ox = 0; this.oz = 0;            // world-space position of the render origin
    this.recenters = 0;
    this.totalShift = 0;
    this.maxRenderDist = 0;
    this.minShift = Infinity; this.maxShift = 0;
  }

  // camera absolute world position → recenter if it drifted past `threshold`. Returns null or the shift event.
  update(x, z) {
    const dx = x - this.ox, dz = z - this.oz;
    const dist = Math.hypot(dx, dz);
    if (dist <= this.threshold) {
      if (dist > this.maxRenderDist) this.maxRenderDist = dist;
      return null;
    }
    const nx = Math.round(x / this.snap) * this.snap;
    const nz = Math.round(z / this.snap) * this.snap;
    const shiftX = nx - this.ox, shiftZ = nz - this.oz;
    this.ox = nx; this.oz = nz; this.recenters++;
    const sm = Math.hypot(shiftX, shiftZ);
    this.totalShift += sm;
    if (sm < this.minShift) this.minShift = sm;
    if (sm > this.maxShift) this.maxShift = sm;
    const after = Math.hypot(x - this.ox, z - this.oz);
    if (after > this.maxRenderDist) this.maxRenderDist = after;
    return { shiftX, shiftZ, ox: this.ox, oz: this.oz, count: this.recenters, distBefore: dist, distAfter: after };
  }

  toRender(x, z, out = {}) { out.x = x - this.ox; out.z = z - this.oz; return out; }
  toWorld(rx, rz, out = {}) { out.x = rx + this.ox; out.z = rz + this.oz; return out; }

  // move a scene root so its world-coordinate children render relative to the origin (root.position = −origin)
  applyRoot(root) { if (root && root.position) { root.position.x = -this.ox; root.position.y = 0; root.position.z = -this.oz; } return root; }

  reset() { this.ox = 0; this.oz = 0; this.recenters = 0; this.totalShift = 0; this.maxRenderDist = 0; this.minShift = Infinity; this.maxShift = 0; }

  get stats() {
    return { threshold: this.threshold, snap: this.snap, ox: this.ox, oz: this.oz, recenters: this.recenters, totalShift: this.totalShift, maxRenderDist: this.maxRenderDist, minShift: this.minShift === Infinity ? 0 : this.minShift, maxShift: this.maxShift };
  }
}

// ------------------------------------------------------------------ fixed-capacity chunk slot pool
export class ChunkLodPool {
  constructor({ capacity = 11, factory = null } = {}) {
    this.capacity = capacity;
    this.slots = [];
    for (let i = 0; i < capacity; i++) {
      this.slots.push({ slot: i, ci: -1, lod: 0, used: false, acquireCount: 0, payload: factory ? factory(i) : null });
    }
    this.free = [];
    for (let i = capacity - 1; i >= 0; i--) this.free.push(i);
    this.index = new Map();      // ci → slot index
    this.acquires = 0; this.releases = 0; this.reuses = 0; this.created = 0; this.peak = 0;
  }
  acquire(ci) {
    if (this.index.has(ci)) return this.slots[this.index.get(ci)];
    const idx = this.free.pop();
    if (idx === undefined) throw new Error('ChunkLodPool exhausted — capacity ' + this.capacity + ' (release before acquiring)');
    const rec = this.slots[idx];
    if (rec.acquireCount > 0) this.reuses++; else this.created++;
    rec.ci = ci; rec.lod = 0; rec.used = true; rec.acquireCount++;
    this.index.set(ci, idx);
    this.acquires++;
    if (this.inUse > this.peak) this.peak = this.inUse;
    return rec;
  }
  release(ci) {
    const idx = this.index.get(ci);
    if (idx === undefined) return false;
    const rec = this.slots[idx];
    rec.ci = -1; rec.lod = 0; rec.used = false;
    this.index.delete(ci); this.free.push(idx);
    this.releases++;
    return true;
  }
  setLod(ci, lod) { const idx = this.index.get(ci); if (idx === undefined) return false; this.slots[idx].lod = lod; return true; }
  has(ci) { return this.index.has(ci); }
  get(ci) { const idx = this.index.get(ci); return idx === undefined ? null : this.slots[idx]; }
  get inUse() { return this.acquires - this.releases; }
  get stats() {
    return { capacity: this.capacity, inUse: this.inUse, free: this.free.length, acquires: this.acquires, releases: this.releases, reuses: this.reuses, created: this.created, peak: this.peak, payloads: this.slots.filter((s) => s.payload !== null).length };
  }
  clear() {
    for (const ci of [...this.index.keys()]) this.release(ci);
  }
}

export const LOD_LEVELS = Object.freeze([
  { lod: 0, id: 'FULL', label: '근거리 · 전체 지오메트리 (|d| ≤ 1청크 = 400 m)' },
  { lod: 1, id: 'MID',  label: '중거리 · 간략 소품 (|d| ≤ 3청크 = 1,200 m)' },
  { lod: 2, id: 'LOW',  label: '원거리 · 임포스터/스카이라인 (|d| ≤ 5청크 = 2,000 m)' },
]);

// ------------------------------------------------------------------ 30 km loop streaming (s → chunk window + LOD rings)
export class World30Streamer {
  constructor({ nch = WORLD30.nch, chunkLen = WORLD30.chunkLen, activeRadius = FLOAT_DEFAULTS.activeRadius, lodRadius = FLOAT_DEFAULTS.lodRadius, pool = null } = {}) {
    this.nch = nch; this.chunkLen = chunkLen; this.activeRadius = activeRadius; this.lodRadius = lodRadius;
    this.pool = pool || new ChunkLodPool({ capacity: activeRadius * 2 + 1 });
    this.active = new Map();      // ci → { ci, d, lod, slot }
    this.updates = 0;
  }
  chunkOf(s) { return Math.floor((((s % WORLD30.L) + WORLD30.L) % WORLD30.L) / this.chunkLen) % this.nch; }
  lodFor(d) { const a = Math.abs(d); return a <= this.lodRadius[0] ? 0 : a <= this.lodRadius[1] ? 1 : 2; }
  update(s) {
    const cur = this.chunkOf(s);
    const want = new Map();       // ci → { d, lod }
    for (let d = -this.activeRadius; d <= this.activeRadius; d++) {
      const ci = (((cur + d) % this.nch) + this.nch) % this.nch;
      want.set(ci, { d, lod: this.lodFor(d) });
    }
    const added = [], removed = [], lodChanged = [];
    for (const ci of [...this.active.keys()]) {
      if (!want.has(ci)) { this.pool.release(ci); this.active.delete(ci); removed.push(ci); }
    }
    for (const [ci, w] of want) {
      const a = this.active.get(ci);
      if (!a) {
        const slot = this.pool.acquire(ci);       // pool.acquire sets lod 0 → set the wanted ring right after
        this.pool.setLod(ci, w.lod);
        const rec = { ci, d: w.d, lod: w.lod, slot };
        rec.slot.lod = w.lod;
        this.active.set(ci, rec);
        added.push(ci); lodChanged.push({ ci, lod: w.lod });
      } else {
        a.d = w.d;
        if (a.lod !== w.lod) { a.lod = w.lod; this.pool.setLod(ci, w.lod); lodChanged.push({ ci, lod: w.lod }); }
      }
    }
    this.updates++;
    const active = [...this.active.keys()].sort((x, y) => x - y);
    return { cur, s: ((s % WORLD30.L) + WORLD30.L) % WORLD30.L, added, removed, lodChanged, active };
  }
  lodHistogram() { const h = { 0: 0, 1: 0, 2: 0 }; for (const a of this.active.values()) h[a.lod]++; return h; }
  reset() { for (const ci of [...this.active.keys()]) this.pool.release(ci); this.active.clear(); }
}

// ------------------------------------------------------------------ combined runtime (what src/main.js calls once per frame)
export function createWorld30Runtime({ track, threshold = FLOAT_DEFAULTS.threshold, snap = FLOAT_DEFAULTS.snap, activeRadius = FLOAT_DEFAULTS.activeRadius, nch = WORLD30.nch, chunkLen = WORLD30.chunkLen, factory = null } = {}) {
  const origin = new FloatingOrigin({ threshold, snap });
  const pool = new ChunkLodPool({ capacity: activeRadius * 2 + 1, factory });
  const streamer = new World30Streamer({ nch, chunkLen, activeRadius, pool });
  return {
    origin, pool, streamer, track,
    // s = loop distance of the camera; optional explicit camera world (x,z) for an off-centre camera
    update(s, camX = null, camZ = null) {
      const p = (camX === null || camZ === null) ? track.pointAt(s, 0) : { x: camX, z: camZ };
      const recenter = origin.update(p.x, p.z);
      const st = streamer.update(s);
      return { s, wx: p.x, wz: p.z, rx: p.x - origin.ox, rz: p.z - origin.oz, recenter, ...st };
    },
  };
}

// ------------------------------------------------------------------ full-lap self test (used by verify_world30.py)
export function floatingOriginSelfTest({ track = null, speedKph = 200, fps = 60, laps = 1 } = {}) {
  track = track || makeTrack30();
  const L = WORLD30.L, dt = 1 / fps, v = speedKph / 3.6, stepLen = v * dt;
  const checks = [];
  const add = (name, ok, detail) => checks.push({ name, ok: !!ok, detail });

  // ---------- A. FloatingOrigin over a full lap at 200 km/h / 60 fps
  const origin = new FloatingOrigin();
  let s = 0, steps = 0, recenters = 0, recenterS = [];
  let maxRender = 0, roundTripErr = 0, relContinuityErr = 0, maxRawCoord = 0;
  let rawUlpMax = 0, renderUlpMax = 0, maxFloat32QuantErr = 0;
  let lastShift = null;
  const probeAhead = 1000;         // a fixed world anchor 1 km ahead → relative render vector must be continuous across recenters
  while (s < L * laps) {
    const p = track.pointAt(s, 0);
    const q = track.pointAt(s + probeAhead, 0);
    const ev = origin.update(p.x, p.z);
    if (ev) { recenters++; recenterS.push(Math.round(s)); lastShift = ev; }
    const rp = origin.toRender(p.x, p.z);
    const rq = origin.toRender(q.x, q.z);
    maxRender = Math.max(maxRender, Math.hypot(rp.x, rp.z));
    const back = origin.toWorld(rp.x, rp.z);
    roundTripErr = Math.max(roundTripErr, Math.hypot(back.x - p.x, back.z - p.z));
    // camera-relative vector of the probe in render space vs world space (must be identical → no visible jump on recenter)
    const relErr = Math.hypot((rq.x - rp.x) - (q.x - p.x), (rq.z - rp.z) - (q.z - p.z));
    if (relErr > relContinuityErr) relContinuityErr = relErr;
    maxRawCoord = Math.max(maxRawCoord, Math.abs(p.x), Math.abs(p.z));
    rawUlpMax = Math.max(rawUlpMax, float32Ulp(p.x), float32Ulp(p.z));
    renderUlpMax = Math.max(renderUlpMax, float32Ulp(rp.x), float32Ulp(rp.z));
    maxFloat32QuantErr = Math.max(maxFloat32QuantErr, Math.abs(Math.fround(rp.x) - rp.x), Math.abs(Math.fround(rp.z) - rp.z));
    s += stepLen; steps++;
  }
  const linear30kUlp = float32Ulp(30000);
  add('origin.recenter-occurs', recenters >= 15 && recenters <= 30, `recenters=${recenters} over ${laps} lap (200 km/h, ${fps} fps, steps=${steps})`);
  add('origin.render-span-within-threshold', maxRender <= origin.threshold + 1e-9, `max render dist=${maxRender.toFixed(3)} m ≤ threshold ${origin.threshold} m`);
  add('origin.roundtrip-exact', roundTripErr < 1e-9, `max toWorld(toRender) error=${roundTripErr.toExponential(2)} m`);
  add('origin.recenter-continuity', relContinuityErr < 1e-9, `camera-relative render vector change across recenters=${relContinuityErr.toExponential(2)} m`);
  add('origin.fp32-render-ulp-smaller', renderUlpMax <= rawUlpMax / 2, `raw max|coord|=${maxRawCoord.toFixed(0)} m → ULP ${(rawUlpMax * 1000).toFixed(4)} mm · render → ULP ${(renderUlpMax * 1000).toFixed(4)} mm · quant err ≤ ${(maxFloat32QuantErr * 1000).toFixed(4)} mm`);

  // ---------- B. World30Streamer + ChunkLodPool over a full lap (50 m steps)
  {
    const pool = new ChunkLodPool({ capacity: 11, factory: (slot) => ({ slot, kind: 'chunk-group' }) });
    const st = new World30Streamer({ pool });
    let ok = true, minActive = 99, maxActive = 0, lodH = { 0: 0, 1: 0, 2: 0 }, windowOk = true, lodOk = true;
    const curSeen = new Set();
    for (let sIdx = 0; sIdx <= L; sIdx += 50) {
      const ev = st.update(sIdx);
      const cur = ev.cur;
      curSeen.add(cur);
      minActive = Math.min(minActive, ev.active.length); maxActive = Math.max(maxActive, ev.active.length);
      // window must be exactly cur ± 5 (wrapped)
      const want = new Set(); for (let d = -5; d <= 5; d++) want.add(((cur + d) % 75 + 75) % 75);
      if (ev.active.length !== 11 || !ev.active.every((ci) => want.has(ci))) windowOk = false;
      const h = st.lodHistogram();
      if (h[0] !== 3 || h[1] !== 4 || h[2] !== 4) lodOk = false;
      for (const k of [0, 1, 2]) lodH[k] = Math.max(lodH[k], h[k]);
    }
    const ps = pool.stats;
    add('streamer.window-±5-chunks', windowOk && minActive === 11 && maxActive === 11, `active count min/max=${minActive}/${maxActive}, chunks visited=${curSeen.size}`);
    add('streamer.lod-rings-3-4-4', lodOk, `FULL=3 · MID=4 · LOW=4 (|d|≤1 / ≤3 / ≤5) max histogram=${JSON.stringify(lodH)}`);
    add('streamer.pool-bounded', ps.capacity === 11 && ps.peak === 11 && ps.inUse === 11 && ps.created === 11, `capacity=${ps.capacity} peak=${ps.peak} created=${ps.created} payloads=${ps.payloads}`);
    add('streamer.pool-reuse', ps.reuses === ps.acquires - ps.created && ps.acquires - ps.releases === 11, `acquires=${ps.acquires} releases=${ps.releases} reuses=${ps.reuses} (full lap 75 chunk crossings)`);
    add('streamer.pool-payload-flat', ps.payloads === 11, `allocated payloads stay at ${ps.payloads} for the whole 30 km loop`);
    // wrap window check around chunk 74 → 0
    const wrap = new StreamerWrapCheck();
    add('streamer.wrap-74-to-0', wrap.ok, wrap.detail);
  }

  // ---------- C. combined runtime (origin + streamer together)
  {
    const rt = createWorld30Runtime({ track, factory: (slot) => ({ slot, group: 'chunk' }) });
    let sIdx = 0, stepsC = 0, maxR = 0, chunkMismatch = 0;
    while (sIdx < L) {
      const ev = rt.update(sIdx);
      maxR = Math.max(maxR, Math.hypot(ev.rx, ev.rz));
      if (ev.cur !== chunkOfS(sIdx)) chunkMismatch++;
      sIdx += stepLen; stepsC++;
    }
    add('runtime.combined-lap', rt.origin.recenters >= 15 && maxR <= 1500 + 1e-9 && chunkMismatch === 0, `recenters=${rt.origin.recenters} max render=${maxR.toFixed(2)} m active=${rt.streamer.active.size} pool peak=${rt.pool.stats.peak}`);
  }

  const pass = checks.every((c) => c.ok);
  return {
    pass, checks,
    origin: {
      threshold: origin.threshold, snap: origin.snap, speedKph, fps, steps, recenters, recenterS,
      maxRenderDist: maxRender, roundTripErr, relContinuityErr, maxRawCoord, rawUlpMax_mm: rawUlpMax * 1000,
      renderUlpMax_mm: renderUlpMax * 1000, linear30kUlp_mm: linear30kUlp * 1000, quantErrMax_mm: maxFloat32QuantErr * 1000,
      ulpFactor: rawUlpMax / renderUlpMax, minShift: origin.minShift, maxShift: origin.maxShift, lastShift,
    },
  };
}

function StreamerWrapCheck() {
  const pool = new ChunkLodPool({ capacity: 11 });
  const st = new World30Streamer({ pool });
  st.update(74 * 400 + 399);                 // cur = 74 → active {69..74, 0..4}
  const a = [...st.active.keys()].sort((x, y) => x - y);
  const okA = a.join(',') === '0,1,2,3,4,69,70,71,72,73,74';
  const ev = st.update(0 * 400 + 1);         // cur = 0 → active {70..74, 0..5}
  const b = [...st.active.keys()].sort((x, y) => x - y);
  const okB = b.join(',') === '0,1,2,3,4,5,70,71,72,73,74';
  const addedOk = ev.added.slice().sort((x, y) => x - y).join(',') === '5' && ev.removed.slice().sort((x, y) => x - y).join(',') === '69';
  const okC = pool.inUse === 11 && pool.stats.created === 11;
  return { ok: okA && okB && addedOk && okC, detail: `cur74=[${a.join(',')}] → cur0=[${b.join(',')}] added=[${ev.added}] removed=[${ev.removed}] inUse=${pool.inUse}` };
}
