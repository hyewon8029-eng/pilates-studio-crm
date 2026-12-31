// SNOW DRIFT 3D — V4.5 mountain winding course (북악 스카이 와인딩) + real ghost-car time attack.
//
//  · WINDING COURSE: a closed 2.15 km mountain road, separate from the Inje circuit, with two real hairpins
//    (switchbacks). The centreline is a closed Catmull-Rom spline through hand-laid control points, resampled to
//    exactly 1 m spacing and exposed in the same track contract main.js uses: sample(s) → { px, pz, tx, tz, rx, rz,
//    k, yaw } (y = 0, flat). The 3D scenery (road ribbon, guard rails, chevron boards, lamps, Seoul skyline,
//    cloud sea) is built by main.js from this geometry.
//  · GHOST CAR: a REAL recording of your own best run — position is sampled at 10 Hz (time, travelled distance,
//    lateral offset, speed), stored in localStorage when you complete a lap faster than your best, and replayed
//    on the next run as a translucent ghost car that moves on the true recorded clock. No fake AI ghost exists.

export const WINDING_COURSE_ID = 'winding-1';
export const WINDING_NAME = '북악 스카이 와인딩';
export const WINDING_EN = 'BUKAK SKY WINDING';
export const WINDING_LENGTH = 2150;          // metres (target, exact after resampling)
export const WINDING_HALF_WIDTH = 6.0;       // road half-width (m) — the car is clamped to ±(halfWidth − 0.55)
export const WINDING_GRID_S = WINDING_LENGTH - 16;   // start grid, 16 m before the start/finish line at s = 0
export const WINDING_START_S = 0;
export const GHOST_STORAGE_KEY = 'snowdrift3d.ghost.v1';
export const GHOST_DEFAULTS = { hz: 10, maxSamples: 4200, minTime: 3, maxTime: 1800 };

// Closed loop control points (x, z), heading +x out of the start/finish straight.
//  · start/finish straight z = 0, x 0 → 260
//  · long right-hand climb sweeping north up to the top sweep (z ≈ −370)
//  · hairpin #1 (centre 60,−255 · r 15): westbound upper shelf (z −270) → eastbound shelf (z −240)
//  · hairpin #2 (centre 300,−225 · r 15): eastbound shelf (z −240) → westbound shelf (z −210)
//  · return sweep down the west side back onto the start straight
const CONTROL = [
  [0, 0], [140, 0], [260, 0], [332, -16], [382, -62], [405, -132], [408, -220], [390, -300], [342, -352], [288, -374], [228, -378],
  [180, -368], [150, -345], [135, -318], [125, -292], [105, -272],
  // hairpin #1 arc (centre 60,−255 · r 15): θ −90° → 180° → 90°
  [60, -270], [49.4, -265.6], [45, -255], [49.4, -244.4], [60, -240],
  [120, -240], [200, -240], [260, -240],
  // hairpin #2 arc (centre 300,−225 · r 15): θ −90° → 0° → 90°
  [300, -240], [310.6, -235.6], [315, -225], [310.6, -214.4], [300, -210],
  [240, -210], [170, -210], [100, -206], [40, -190], [2, -160], [-28, -118], [-40, -70], [-32, -28], [-8, -3],
];

// Centripetal Catmull-Rom (α = 0.5) — smooth through the points without cusps or overshoot loops.
function crPoint(p0, p1, p2, p3, u) {
  const d01 = Math.pow(Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), 0.5) || 1e-4;
  const d12 = Math.pow(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]), 0.5) || 1e-4;
  const d23 = Math.pow(Math.hypot(p3[0] - p2[0], p3[1] - p2[1]), 0.5) || 1e-4;
  const t0 = 0, t1 = t0 + d01, t2 = t1 + d12, t3 = t2 + d23;
  const t = t1 + (t2 - t1) * u;
  const L = (a, b, ta, tb) => ((tb - t) / (tb - ta)) * a + ((t - ta) / (tb - ta)) * b;
  const A1 = [L(p0[0], p1[0], t0, t1), L(p0[1], p1[1], t0, t1)];
  const A2 = [L(p1[0], p2[0], t1, t2), L(p1[1], p2[1], t1, t2)];
  const A3 = [L(p2[0], p3[0], t2, t3), L(p2[1], p3[1], t2, t3)];
  const B1 = [L(A1[0], A2[0], t0, t2), L(A1[1], A2[1], t0, t2)];
  const B2 = [L(A2[0], A3[0], t1, t3), L(A2[1], A3[1], t1, t3)];
  return [L(B1[0], B2[0], t1, t2), L(B1[1], B2[1], t1, t2)];
}

// Build the resampled track (pure math — deterministic, no dependencies).
export function buildWindingTrack(targetLen = WINDING_LENGTH) {
  const n = CONTROL.length;
  const rawX = [], rawZ = [];
  for (let i = 0; i < n; i += 1) {
    const p0 = CONTROL[(i - 1 + n) % n], p1 = CONTROL[i], p2 = CONTROL[(i + 1) % n], p3 = CONTROL[(i + 2) % n];
    const chord = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const sub = Math.max(4, Math.ceil(chord / 1.2));
    for (let k = 0; k < sub; k += 1) {
      const u = k / sub;
      const q = crPoint(p0, p1, p2, p3, u);
      rawX.push(q[0]); rawZ.push(q[1]);
    }
  }
  const K = rawX.length;
  const cum = new Float64Array(K + 1);
  for (let i = 0; i < K; i += 1) {
    const j = (i + 1) % K;
    cum[i + 1] = cum[i] + Math.hypot(rawX[j] - rawX[i], rawZ[j] - rawZ[i]);
  }
  // uniform scale so the closed polyline length == targetLen exactly; reset so control P0 is the origin
  const sc = targetLen / cum[K];
  const ox = rawX[0], oz = rawZ[0];
  const M = Math.round(targetLen);          // 1 m spacing
  const ds = 1;
  const px = new Float64Array(M), pz = new Float64Array(M);
  let seg = 0;
  for (let m = 0; m < M; m += 1) {
    const target = (m * ds) / sc;
    while (seg < K - 1 && cum[seg + 1] < target) seg += 1;
    const f = (target - cum[seg]) / (cum[seg + 1] - cum[seg] || 1);
    const j = (seg + 1) % K;
    px[m] = ((rawX[seg] + f * (rawX[j] - rawX[seg])) - ox) * sc;
    pz[m] = ((rawZ[seg] + f * (rawZ[j] - rawZ[seg])) - oz) * sc;
  }
  const tx = new Float64Array(M), tz = new Float64Array(M), rx = new Float64Array(M), rz = new Float64Array(M);
  const yaw = new Float64Array(M), curv = new Float64Array(M);
  for (let i = 0; i < M; i += 1) {
    const a = (i - 1 + M) % M, b = (i + 1) % M;
    let ux = px[b] - px[a], uz = pz[b] - pz[a];
    const l = Math.hypot(ux, uz) || 1; ux /= l; uz /= l;
    tx[i] = ux; tz[i] = uz; rx[i] = -uz; rz[i] = ux; yaw[i] = Math.atan2(-ux, -uz);
  }
  for (let i = 0; i < M; i += 1) {
    const a = (i - 1 + M) % M, b = (i + 1) % M;
    curv[i] = ((tx[b] - tx[a]) * rx[i] + (tz[b] - tz[a]) * rz[i]) / (2 * ds);   // same sign convention as world.js
  }
  function sample(s, out = {}) {
    let f = (s / ds) % M; if (f < 0) f += M;
    const i0 = Math.floor(f) % M, i1 = (i0 + 1) % M, t = f - Math.floor(f);
    out.px = px[i0] + (px[i1] - px[i0]) * t;
    out.pz = pz[i0] + (pz[i1] - pz[i0]) * t;
    let ux = tx[i0] + (tx[i1] - tx[i0]) * t, uz = tz[i0] + (tz[i1] - tz[i0]) * t;
    const l = Math.hypot(ux, uz) || 1; ux /= l; uz /= l;
    out.tx = ux; out.tz = uz; out.rx = -uz; out.rz = ux;
    out.k = curv[i0] + (curv[i1] - curv[i0]) * t;
    out.yaw = Math.atan2(-ux, -uz);
    out.y = 0; out.grade = 0; out.bank = 0;
    return out;
  }
  function place(s, lat, yOff, out) {
    const f = sample(s, {});
    out.set(f.px + f.rx * (lat || 0), (yOff || 0), f.pz + f.rz * (lat || 0));
    return out;
  }
  function pointAt(s, lat = 0) {
    const f = sample(s, {});
    return { x: f.px + f.rx * lat, z: f.pz + f.rz * lat };
  }
  // contiguous stretches where |k| > 1/30 and the accumulated turn exceeds 120° → hairpins (switchbacks)
  function hairpins(maxRadius = 30) {
    const out = []; let run = null;
    for (let i = 0; i <= M; i += 1) {
      const k = i < M ? curv[i] : 0;
      if (Math.abs(k) > 1 / maxRadius) {
        if (!run) run = { start: i, end: i, maxK: 0, sign: Math.sign(k), turn: 0 };
        run.end = i; if (Math.abs(k) > Math.abs(run.maxK)) run.maxK = k; run.turn += k;   // 1 m steps → rad
      } else if (run) {
        if (Math.abs(run.turn) > Math.PI * (120 / 180)) {
          const from = run.start, to = run.end;
          // centre of the switchback arc (midway of the curved stretch)
          const mid = Math.round((from + to) / 2) % M;
          out.push({ s: mid, from, to, radius: +(1 / Math.abs(run.maxK)).toFixed(1), degrees: Math.round(Math.abs(run.turn) * 180 / Math.PI), dir: run.sign > 0 ? 'right' : 'left' });
        }
        run = null;
      }
    }
    return out;
  }
  return { L: M, M, ds, px, pz, tx, tz, rx, rz, yaw, curv, sample, place, pointAt, hairpins: hairpins(), halfWidth: WINDING_HALF_WIDTH, latLimit: WINDING_HALF_WIDTH - 0.55, control: CONTROL };
}

// ---------------------------------------------------------------- ghost recording / playback (10 Hz samples)
function readStore(storage) {
  try { const raw = JSON.parse((storage && storage.getItem(GHOST_STORAGE_KEY)) || 'null'); return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}; } catch (e) { return {}; }
}
function writeStore(storage, data) {
  try { if (storage) storage.setItem(GHOST_STORAGE_KEY, JSON.stringify(data)); return true; } catch (e) { return false; }
}

export function createGhostBook(opts = {}) {
  const storage = opts.storage !== undefined ? opts.storage : (typeof localStorage !== 'undefined' ? localStorage : null);
  function get(courseId = WINDING_COURSE_ID) {
    const all = readStore(storage); const rec = all[courseId];
    if (!rec || !Array.isArray(rec.samples) || rec.samples.length < 2 || !(Number(rec.time) > 0)) return null;
    return rec;
  }
  function save(courseId, rec) { const all = readStore(storage); all[courseId] = rec; return writeStore(storage, all); }
  function clear(courseId = WINDING_COURSE_ID) { const all = readStore(storage); delete all[courseId]; return writeStore(storage, all); }
  function all() { return readStore(storage); }
  return { key: GHOST_STORAGE_KEY, storage, get, save, clear, all };
}

export function createGhostRecorder(opts = {}) {
  const book = opts.book;
  const courseId = opts.courseId || WINDING_COURSE_ID;
  const hz = opts.hz || GHOST_DEFAULTS.hz;
  const dtSample = 1 / hz;
  const minTime = opts.minTime != null ? opts.minTime : GHOST_DEFAULTS.minTime;
  const carId = opts.carId || null;
  const st = { recording: false, finished: false, t0: 0, t: 0, samples: [], lastT: -1, lastFinish: null };

  function start(t0) { st.recording = true; st.finished = false; st.t0 = t0; st.t = 0; st.samples = []; st.lastT = -1; st.lastFinish = null; return st; }
  // tick(tSec, { u, lat, kmh }) — u = distance travelled since the start line (m), sampled at exactly 10 Hz
  function tick(tSec, pose = {}) {
    if (!st.recording) return false;
    st.t = Math.max(0, tSec);
    if (st.t > GHOST_DEFAULTS.maxTime) { st.recording = false; return false; }
    // keep the first sample at t = 0
    if (st.lastT < 0 || st.t - st.lastT >= dtSample - 1e-6) {
      if (st.samples.length >= GHOST_DEFAULTS.maxSamples) { st.recording = false; return false; }
      st.samples.push([Math.round(st.t * 100) / 100, Math.round((pose.u || 0) * 10) / 10, Math.round((pose.lat || 0) * 100) / 100, Math.round(pose.kmh || 0)]);
      st.lastT = st.t;
      return true;
    }
    return false;
  }
  function finish(tEnd) {
    if (!st.recording) return { ok: false, reason: 'not_recording' };
    const time = Math.round(Math.max(st.t, tEnd || 0) * 100) / 100;
    st.recording = false;
    if (time < minTime || st.samples.length < 4) { st.finished = true; st.lastFinish = { ok: false, reason: 'too_short', time }; return st.lastFinish; }
    if (st.lastT < time - 1e-3) st.samples.push([time, st.samples[st.samples.length - 1][1], st.samples[st.samples.length - 1][2], 0]);
    const prev = book ? book.get(courseId) : null;
    const newBest = !prev || time < Number(prev.time);
    let saved = false;
    if (newBest && book) {
      const rec = { v: 1, courseId, time, hz, at: Date.now(), carId, samples: st.samples.map((s) => s.slice()) };
      saved = book.save(courseId, rec);
      st.lastFinish = { ok: true, time, newBest: true, saved, prevBest: prev ? Number(prev.time) : null, samples: st.samples.length, best: rec };
    } else {
      st.lastFinish = { ok: true, time, newBest: false, saved: false, prevBest: prev ? Number(prev.time) : null, samples: st.samples.length, best: prev };
    }
    st.finished = true;
    return st.lastFinish;
  }
  function abort() { st.recording = false; st.samples = []; return true; }
  function state() { return { recording: st.recording, t: +st.t.toFixed(2), samples: st.samples.length, hz, sampleCount: st.samples.length, lastFinish: st.lastFinish }; }
  return { start, tick, finish, abort, state, courseId, hz, dtSample };
}

// Ghost playback: seeks the recorded samples on the true recorded clock (interpolated).
export function createGhostPlayer(record) {
  const rec = record && Array.isArray(record.samples) ? record : null;
  const samples = rec ? rec.samples : [];
  const duration = rec ? Number(rec.time) : 0;
  function seek(t) {
    if (!rec || samples.length < 2 || t < 0) return { active: false, done: false, t: 0, u: 0, lat: 0, kmh: 0 };
    if (t >= duration) { const s = samples[samples.length - 1]; return { active: false, done: true, t: duration, u: s[1], lat: s[2], kmh: 0 }; }
    let lo = 0, hi = samples.length - 1;
    while (lo + 1 < hi) { const mid = (lo + hi) >> 1; if (samples[mid][0] <= t) lo = mid; else hi = mid; }
    const a = samples[lo], b = samples[hi];
    const f = b[0] > a[0] ? (t - a[0]) / (b[0] - a[0]) : 0;
    return { active: true, done: false, t, u: a[1] + (b[1] - a[1]) * f, lat: a[2] + (b[2] - a[2]) * f, kmh: a[3] + (b[3] - a[3]) * f, i: lo, frac: +f.toFixed(3) };
  }
  return { record: rec, duration, samples: samples.length, hz: rec ? rec.hz : 0, seek };
}

export function formatLap(sec) {
  if (!(Number(sec) > 0)) return '—';
  const m = Math.floor(sec / 60), s = sec - m * 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(2).padStart(5, '0')}`;
}
