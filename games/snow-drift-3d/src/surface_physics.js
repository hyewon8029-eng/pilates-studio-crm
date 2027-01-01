// SNOW DRIFT 3D — V4.19 four-season surface & braking physics (pure module, no THREE dependency).
//
//  · SURFACES (전 날씨 노면): dry 1.00 · wet 0.72 · hydro/puddle 0.45 · snow 0.38 · slush 0.30 · ice 0.22
//    (tunnel dry = 1.00; the tunnel bore is always dry even in a downpour).
//  · PER-WHEEL GRIP FIELD: the front/rear axle and left/right wheels each sample their own track position
//    (puddle / slush / black-ice patches are deterministic functions of s & lat), then follow the target μ with a
//    first-order lag (faster drop than rise) — grip never jumps at a chunk, weather or tunnel boundary.
//  · ASYMMETRIC LOAD: a left/right μ difference produces a yaw torque + lateral pull toward the gripped side, a
//    rear-wheel low-μ patch wobbles the tail (fishtail), and puddles/slush add real aqua-drag.
//  · ABS: full braking on a surface whose grip cannot take the pedal demand engages a 9.5 Hz ABS pulse — the
//    HUD lamp blinks amber, the brake force stays at the grip ceiling (braking distance ∝ 1/μ) and steering
//    authority is kept (no lock-up).  Dry (μ 1.00) braking is identical to the V4.18 arcade feel.
//  · AWD SPLIT: drivetrain only changes launch traction (AWD ×1.32 driven-wheel grip); braking and cornering use
//    the same μ for AWD and 2WD, so an AWD car stops exactly as long as a 2WD car on the same surface.

export const SURFACES = {
  dry:    { id: 'dry',    ko: '마른 노면',       short: '마름',  en: 'DRY ASPHALT',          mu: 1.00, color: '#8FA3B8' },
  tunnel: { id: 'tunnel', ko: '터널 마른 노면',  short: '터널',  en: 'TUNNEL DRY',           mu: 1.00, color: '#8FA3B8' },
  wet:    { id: 'wet',    ko: '젖은 노면',       short: '젖음',  en: 'WET ROAD',             mu: 0.72, color: '#6FB3E0' },
  hydro:  { id: 'hydro',  ko: '물웅덩이·수막',   short: '수막',  en: 'PUDDLE · HYDROPLANE',  mu: 0.45, color: '#4F9FE0' },
  slush:  { id: 'slush',  ko: '슬러시',          short: '슬러시', en: 'SLUSH',               mu: 0.30, color: '#B9C7D6' },
  snow:   { id: 'snow',   ko: '눈길',            short: '눈길',  en: 'SNOW ROAD',            mu: 0.38, color: '#DDE7F2' },
  ice:    { id: 'ice',    ko: '블랙아이스',       short: '빙판',  en: 'BLACK ICE',            mu: 0.22, color: '#9FD8FF' },
};
export const CORE_SURFACES = ['dry', 'wet', 'hydro', 'snow', 'ice'];
export const SURFACE_IDS = Object.keys(SURFACES);

// snow-chain grip multipliers per surface (V4.5 CHAINS.grip extended to the V4.19 surfaces)
export const CHAIN_MU_MUL = { dry: 0.96, tunnel: 0.96, wet: 1.02, hydro: 1.02, slush: 1.35, snow: 1.55, ice: 1.78 };

export const SURFACE_RULES = {
  AXLE_F: 1.35,          // front axle samples s + 1.35 m
  AXLE_R: -1.35,         // rear axle samples s − 1.35 m
  HALF_TRACK: 0.80,      // left/right wheel −/+ 0.80 m from the centre line
  TAU_DROP: 0.16,        // s — grip falls into a patch (puddle/ice) smoothly
  TAU_RISE: 0.30,        // s — grip recovers more slowly (tyre/water film)
  ABS_HZ: 9.5,           // ABS pump pulse frequency
  ABS_MIN_KMH: 10,       // below walking pace ABS is irrelevant
  ABS_PULSE_FLOOR: 0.94, // ABS modulation depth (grip-limit × 0.94…1.00)
  TRACTION_G: 15,        // m/s² per μ — engine→road traction ceiling (dry 15 > 911 launch ≈ 10.4 → dry unchanged)
  AWD_TRACTION_GAIN: 1.32,
  PULL_K: 2.30,          // m/s² lateral pull per unit μ imbalance at full brake demand
  YAW_K: 0.42,           // yaw moment → lateral velocity coupling (per unit μ imbalance × speed)
  FISHTAIL_K: 1.30,      // rear low-μ wobble amplitude (m/s²)
  DRAG_K: 0.060,         // puddle / slush drag (1/s)
  HYDRO_PATCH_DROP: 0.82,// puddle grip drops further above 85 km/h (water film)
  HYDRO_FROM_KMH: 85,
  HYDRO_FULL_KMH: 132,
  PATCH: {
    WET_PERIOD: 300, WET_LEN: 11, WET_HALF_LAT: 1.9, WET_HALF_W: 1.9, WET_EDGE_S: 7, WET_EDGE_LAT: 0.7, WET_RATE: 0.62,
    SLUSH_PERIOD: 340, SLUSH_LEN: 10, SLUSH_HALF_LAT: 1.85, SLUSH_HALF_W: 1.7, SLUSH_EDGE_S: 7, SLUSH_EDGE_LAT: 0.6, SLUSH_RATE: 0.52,
    ICE_PERIOD: 430, ICE_LEN: 8, ICE_HALF_LAT: 1.75, ICE_HALF_W: 1.7, ICE_EDGE_S: 6, ICE_EDGE_LAT: 0.5, ICE_RATE: 0.48,
  },
};

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => { const x = clamp(t, 0, 1); return x * x * (3 - 2 * x); };
const r4 = (v) => Math.round(v * 10000) / 10000;

// deterministic [0,1) hash — the same patch pattern in every browser / test run
function hash(n) { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

const ROAD_IDS = ['dry', 'wet', 'snow', 'ice'];

// ---------------------------------------------------------------- environment → base surface
// roadId: explicit V4.5 road state ('dry'|'wet'|'snow'|'ice') or 'auto' (derive from weather + season)
// weather: 'auto'|'clear'|'cloudy'|'fog'|'rain'|'seoul_rain'|'snow'|'snowstorm'
export function deriveRoad(roadId, weather = 'auto', season = 'auto') {
  if (ROAD_IDS.includes(roadId)) return roadId;
  const w = String(weather || 'auto');
  if (w === 'rain' || w === 'seoul_rain') return 'wet';
  if (w === 'snow' || w === 'snowstorm') return 'snow';
  if (w === 'fog') return season === 'winter' ? 'ice' : 'wet';
  return season === 'winter' ? 'snow' : 'dry';
}

export function envBase({ roadId = 'auto', weather = 'auto', season = 'auto', tunnelK = 0, chains = false } = {}) {
  const road = deriveRoad(roadId, weather, season);
  const tk = clamp(Number(tunnelK) || 0, 0, 1);
  const chainOf = (id) => (chains ? (CHAIN_MU_MUL[id] != null ? CHAIN_MU_MUL[id] : 1) : 1);
  const baseMuOutside = SURFACES[road].mu * chainOf(road);
  const tunnelMu = SURFACES.tunnel.mu * chainOf('tunnel');
  const baseMu = lerp(baseMuOutside, tunnelMu, tk);          // tunnel bore = dry
  return { road, baseId: road, baseMuOutside, tunnelMu, tunnelK: tk, baseMu: r4(baseMu), chains: !!chains, baseMuOutsideR: r4(baseMuOutside) };
}

// ---------------------------------------------------------------- deterministic patch field
// returns null (base surface) or { id, w (0..1 blend weight), center, latC, halfLen, halfW }
export function patchAt(s, lat, road) {
  const P = SURFACE_RULES.PATCH;
  if (road === 'wet') {
    const z0 = Math.floor(s / P.WET_PERIOD);
    for (let z = z0 - 1; z <= z0 + 1; z++) {
      if (hash(z * 1.37 + 4.2) > P.WET_RATE) continue;
      const cs = z * P.WET_PERIOD + 40 + hash(z + 11.3) * (P.WET_PERIOD - 40 - P.WET_LEN - 40);
      const halfLen = 11 + hash(z + 3.1) * 9;
      const latC = hash(z + 7.7) < 0.5 ? -P.WET_HALF_LAT : P.WET_HALF_LAT;
      const halfW = 1.5 + hash(z + 5.5) * 0.9;
      const ds = Math.abs(s - cs), dl = Math.abs(lat - latC);
      if (ds < halfLen + P.WET_EDGE_S && dl < halfW + P.WET_EDGE_LAT) {
        const w = smooth((halfLen + P.WET_EDGE_S - ds) / P.WET_EDGE_S) * smooth((halfW + P.WET_EDGE_LAT - dl) / P.WET_EDGE_LAT);
        if (w > 0.001) return { id: 'hydro', w, center: cs, latC, halfLen, halfW };
      }
    }
  } else if (road === 'snow') {
    // slush strips
    const zs0 = Math.floor(s / P.SLUSH_PERIOD);
    for (let z = zs0 - 1; z <= zs0 + 1; z++) {
      if (hash(z * 2.13 + 19.7) > P.SLUSH_RATE) continue;
      const cs = z * P.SLUSH_PERIOD + 50 + hash(z + 21.9) * (P.SLUSH_PERIOD - 50 - P.SLUSH_LEN - 50);
      const halfLen = 9 + hash(z + 4.4) * 9;
      const latC = hash(z + 8.8) < 0.5 ? -P.SLUSH_HALF_LAT : P.SLUSH_HALF_LAT;
      const halfW = 1.4 + hash(z + 6.6) * 0.8;
      const ds = Math.abs(s - cs), dl = Math.abs(lat - latC);
      if (ds < halfLen + P.SLUSH_EDGE_S && dl < halfW + P.SLUSH_EDGE_LAT) {
        const w = smooth((halfLen + P.SLUSH_EDGE_S - ds) / P.SLUSH_EDGE_S) * smooth((halfW + P.SLUSH_EDGE_LAT - dl) / P.SLUSH_EDGE_LAT);
        if (w > 0.001) return { id: 'slush', w, center: cs, latC, halfLen, halfW };
      }
    }
    // black-ice patches
    const zi0 = Math.floor(s / P.ICE_PERIOD);
    for (let z = zi0 - 1; z <= zi0 + 1; z++) {
      if (hash(z * 3.31 + 31.3) > P.ICE_RATE) continue;
      const cs = z * P.ICE_PERIOD + 60 + hash(z + 33.1) * (P.ICE_PERIOD - 60 - P.ICE_LEN - 60);
      const halfLen = 7 + hash(z + 9.9) * 8;
      const latC = hash(z + 12.2) < 0.5 ? -P.ICE_HALF_LAT : P.ICE_HALF_LAT;
      const halfW = 1.3 + hash(z + 14.4) * 0.9;
      const ds = Math.abs(s - cs), dl = Math.abs(lat - latC);
      if (ds < halfLen + P.ICE_EDGE_S && dl < halfW + P.ICE_EDGE_LAT) {
        const w = smooth((halfLen + P.ICE_EDGE_S - ds) / P.ICE_EDGE_S) * smooth((halfW + P.ICE_EDGE_LAT - dl) / P.ICE_EDGE_LAT);
        if (w > 0.001) return { id: 'ice', w, center: cs, latC, halfLen, halfW };
      }
    }
  }
  return null;
}

// list the patches of a road between sFrom..sTo (for the debug / capture API)
export function scanPatches(road, sFrom, sTo) {
  const out = [];
  const seen = new Set();
  for (let s = Math.floor(sFrom); s <= sTo; s += 0.5) {
    for (const lat of [-1.9, 1.9]) {
      const p = patchAt(s, lat, road);
      if (!p) continue;
      const key = p.id + '|' + Math.round(p.center) + '|' + Math.round(p.latC * 10);
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ id: p.id, center: Math.round(p.center), latC: +p.latC.toFixed(2), halfLen: +p.halfLen.toFixed(1), halfW: +p.halfW.toFixed(1) });
    }
  }
  out.sort((a, b) => a.center - b.center);
  return out;
}

// ---------------------------------------------------------------- V4.20 hazard decal styles (eye-review polish)
// V4.19 drew every hazard patch on the road as a flat MeshBasicMaterial colour circle: the puddle decal read as a
// hard-edged near-black oval (0.9 alpha, no falloff). V4.20 gives each hazard its own soft radial-alpha style —
// the centre keeps the tint, the rim fades to exactly 0 alpha so the decal blends into the asphalt/snow.
//   hydro → dark blue-slate water sheet with a cool sky-sheen (reflective wet asphalt)
//   slush → dull grey-white snow mush with seeded granular speckles
//   ice   → clear pale-blue glass with diagonal specular streaks (black-ice sheen)
export const PATCH_DECAL_STYLES = {
  hydro: {
    id: 'hydro', mesh: 'v419SurfaceDecals', ko: '물웅덩이 (짙은 회청색 반사 수막)', tex: 'sd3d_puddle_radial_v420',
    rgb: [20, 34, 50], centerAlpha: 0.58, edgeAlpha: 0.0, falloff: 0.58,
    sheenRgb: [170, 204, 234], sheenAlpha: 0.15, glints: [[0.40, 0.31, 0.24, 0.13], [0.63, 0.68, 0.18, 0.08]],
    opacity: 1.0, order: 40, sizeW: 0.55, sizeL: 1.25,
  },
  slush: {
    id: 'slush', mesh: 'v419SurfaceDecalsSlush', ko: '슬러시 (탁한 회백색·입자감)', tex: 'sd3d_slush_radial_v420',
    rgb: [168, 178, 188], centerAlpha: 0.66, edgeAlpha: 0.0, falloff: 0.56,
    sheenRgb: [232, 238, 244], sheenAlpha: 0.08,
    speckle: { lightRgb: [244, 248, 252], darkRgb: [92, 104, 118], count: 1700, streaks: 30, seed: 4127, alpha: 0.44 },
    opacity: 1.0, order: 41, sizeW: 0.45, sizeL: 1.10,
  },
  ice: {
    id: 'ice', mesh: 'v419SurfaceDecalsIce', ko: '블랙아이스 (투명 청빛 빙판 광택)', tex: 'sd3d_ice_radial_v420',
    rgb: [118, 186, 250], centerAlpha: 0.46, edgeAlpha: 0.0, falloff: 0.50,
    sheenRgb: [232, 246, 255], sheenAlpha: 0.34,
    streak: { count: 5, seed: 9311, alpha: 0.46, width: 0.085, slant: -0.52 },
    opacity: 0.95, order: 42, sizeW: 0.45, sizeL: 1.10,
  },
};
export const PATCH_DECAL_IDS = Object.keys(PATCH_DECAL_STYLES);

// Radial alpha profile at normalised radius r (0 centre … 1 rim). Plateau through the centre, smooth C1 fall to
// exactly 0 at r = 1 (a coin toss of the old hard circle would give a constant alpha right up to the rim).
export function decalAlphaAt(id, r) {
  const st = PATCH_DECAL_STYLES[id]; if (!st) return 0;
  const x = clamp(Number(r) || 0, 0, 1);
  if (x >= 1) return st.edgeAlpha;
  const k = smooth((1 - x) / st.falloff);
  return r4(lerp(st.edgeAlpha, st.centerAlpha, k));
}

// ---------------------------------------------------------------- per-wheel field
export function createSurfaceField(o = {}) {
  const f = {
    axleF: o.axleF != null ? o.axleF : SURFACE_RULES.AXLE_F,
    axleR: o.axleR != null ? o.axleR : SURFACE_RULES.AXLE_R,
    halfTrack: o.halfTrack != null ? o.halfTrack : SURFACE_RULES.HALF_TRACK,
    wheels: [
      { key: 'FL', id: 'dry', mu: 1, target: 1, w: 0 },
      { key: 'FR', id: 'dry', mu: 1, target: 1, w: 0 },
      { key: 'RL', id: 'dry', mu: 1, target: 1, w: 0 },
      { key: 'RR', id: 'dry', mu: 1, target: 1, w: 0 },
    ],
    abs: { active: false, phase: 0, pulse: 1, engaged: 0, engagedFrames: 0, timeActive: 0 },
    env: null, out: null, time: 0, initialised: false, transitions: 0, lastIds: ['dry', 'dry', 'dry', 'dry'],
  };
  f.out = neutralOut();
  return f;
}

function neutralOut() {
  return {
    surfaceId: 'dry', surfaceKo: SURFACES.dry.ko, surfaceEn: SURFACES.dry.en, surfaceShort: SURFACES.dry.short,
    wheels: [{ key: 'FL', id: 'dry', mu: 1, target: 1, w: 0 }, { key: 'FR', id: 'dry', mu: 1, target: 1, w: 0 }, { key: 'RL', id: 'dry', mu: 1, target: 1, w: 0 }, { key: 'RR', id: 'dry', mu: 1, target: 1, w: 0 }],
    muFL: 1, muFR: 1, muRL: 1, muRR: 1, muFront: 1, muRear: 1, muAvg: 1, muBrake: 1, muTraction: 1, baseMu: 1, baseId: 'dry', road: 'dry',
    gripLatMul: 1, brakeFactor: 1, demand: 0, capacity: 0, brakeAccel: 0, absActive: false, absPulse: 1, absLamp: 0,
    tractionCap: 15, tractionLimit: 0, tractionLimited: false, tractionSlip: 0, drive: 'RWD',
    pullLat: 0, yawTorque: 0, fishtail: 0, drag: 0, vib: 0, asym: 0, asymF: 0, asymR: 0,
    hydroplaning: false, hydroDrop: 0, tunnelK: 0, kmh: 0, braking: false, patches: false, blend: 0, steerHold: 1,
  };
}

function resetNeutral(field) {
  for (const w of field.wheels) { w.id = 'dry'; w.mu = 1; w.target = 1; w.w = 0; }
  field.abs.active = false; field.abs.phase = 0; field.abs.pulse = 1; field.abs.engaged = 0; field.abs.engagedFrames = 0; field.abs.timeActive = 0;
  field.initialised = false; field.transitions = 0; field.lastIds = ['dry', 'dry', 'dry', 'dry'];
  field.env = null; field.out = neutralOut();
  return field;
}
export function resetSurfaceField(field) { return resetNeutral(field); }

// jump the wheel state straight to the target (teleport / reset — avoids a phantom grip blend across the map)
export function snapSurfaceField(field, inp) { resetNeutral(field); stepSurface(field, 1 / 60, inp, { snap: true }); return field.out; }

function wheelTarget(ws, wl, env, inp) {
  const S = SURFACE_RULES;
  const road = env.road;
  const chainOf = (id) => (env.chains ? (CHAIN_MU_MUL[id] != null ? CHAIN_MU_MUL[id] : 1) : 1);
  let id = road;
  let mu = SURFACES[road].mu * chainOf(road);
  let w = 0;
  if (inp.patches !== false) {
    const p = patchAt(ws, wl, road);
    if (p) {
      const pm = SURFACES[p.id].mu * chainOf(p.id);
      // high-speed water film over a puddle: further grip loss above 85 km/h
      let pmEff = pm;
      if (p.id === 'hydro' && inp.kmh > S.HYDRO_FROM_KMH) {
        const h = clamp((inp.kmh - S.HYDRO_FROM_KMH) / (S.HYDRO_FULL_KMH - S.HYDRO_FROM_KMH), 0, 1);
        pmEff = pm * lerp(1, S.HYDRO_PATCH_DROP, h);
      }
      mu = lerp(mu, pmEff, p.w);
      w = p.w;
      if (p.w > 0.5) id = p.id;
    }
  }
  if (env.tunnelK > 0.001) {
    mu = lerp(mu, env.tunnelMu, env.tunnelK);
    if (env.tunnelK > 0.5) id = 'tunnel';
  }
  return { id, target: mu, w };
}

// Advance the per-wheel grip field by dt.
// inp: { s, lat, speed (signed m/s), kmh, roadId, weather, season, tunnelK, chains, braking, demand, capacity, throttle, drive, patches }
//   demand   = the dry-surface decel the driver/auto asks for this frame (m/s²)
//   capacity = the dry full-brake decel ceiling (m/s²) = (30 + sn·10)·ph.brake
export function stepSurface(field, dt, inp = {}, opts = {}) {
  const S = SURFACE_RULES;
  dt = Math.max(1e-4, Math.min(0.1, Number(dt) || 1 / 60));
  field.time += dt;
  const speed = Number(inp.speed) || 0;
  const kmh = inp.kmh != null ? Number(inp.kmh) : Math.abs(speed) * 3.6;
  const env = envBase({ roadId: inp.roadId, weather: inp.weather, season: inp.season, tunnelK: inp.tunnelK, chains: inp.chains });
  field.env = env;
  const s = Number(inp.s) || 0;
  const lat = Number(inp.lat) || 0;
  const wy = [field.halfTrack, field.halfTrack, field.halfTrack, field.halfTrack];
  const wx = [field.axleF, field.axleF, field.axleR, field.axleR];       // FL FR RL RR: + = ahead
  const wl = [-field.halfTrack, field.halfTrack, -field.halfTrack, field.halfTrack];
  const patchKo = (ws) => { const ss = ((ws % 30000) + 30000) % 30000; return ss; };

  let patchHit = false;
  for (let i = 0; i < 4; i++) {
    const w = field.wheels[i];
    const ws = s + wx[i];
    const wlNow = lat + wl[i];
    const tgt = wheelTarget(patchKo(ws), wlNow, env, { ...inp, kmh });
    if (tgt.w > 0.04) patchHit = true;
    w.target = tgt.target; w.w = tgt.w; w.id = tgt.id;
    if (opts.snap || !field.initialised) { w.mu = tgt.target; }
    else {
      const tau = tgt.target < w.mu ? S.TAU_DROP : S.TAU_RISE;
      const k = 1 - Math.exp(-dt / tau);
      w.mu += (tgt.target - w.mu) * k;
      if (Math.abs(w.mu - tgt.target) < 1e-4) w.mu = tgt.target;
    }
    if (field.lastIds[i] !== tgt.id) { field.transitions += 1; field.lastIds[i] = tgt.id; }
  }
  field.initialised = true;

  const muFL = field.wheels[0].mu, muFR = field.wheels[1].mu, muRL = field.wheels[2].mu, muRR = field.wheels[3].mu;
  const muFront = (muFL + muFR) / 2, muRear = (muRL + muRR) / 2, muAvg = (muFL + muFR + muRL + muRR) / 4;
  const muBrake = 0.5 * (muFront + muRear);
  const drive = inp.drive === 'AWD' || inp.drive === 'FWD' ? inp.drive : 'RWD';
  const muTraction = drive === 'AWD' ? muAvg : (drive === 'FWD' ? muFront : muRear);
  const baseMu = Math.max(0.05, env.baseMu);
  const gripLatMul = clamp(muAvg / baseMu, 0.4, 1.5);

  // ---- ABS + brake force (brake distance ∝ 1/μ; dry identical to V4.18)
  const demand = Math.max(0, Number(inp.demand) || 0);
  const capacity = Math.max(0.001, Number(inp.capacity) || demand || 1);
  const braking = !!inp.braking && demand > 0.01;
  const avail = capacity * muBrake;
  const wantAbs = braking && kmh >= S.ABS_MIN_KMH && demand > avail * 1.02;
  let brakeAccel = 0, absPulse = 1, absLamp = 0;
  if (wantAbs) {
    if (!field.abs.active) { field.abs.engaged += 1; field.abs.phase = 0; }
    field.abs.active = true;
    field.abs.phase += dt * S.ABS_HZ * Math.PI * 2;
    field.abs.engagedFrames += 1; field.abs.timeActive += dt;
    const p = 0.5 + 0.5 * Math.sin(field.abs.phase);
    absPulse = S.ABS_PULSE_FLOOR + (1 - S.ABS_PULSE_FLOOR) * p;
    brakeAccel = avail * absPulse;
    absLamp = p;
  } else {
    field.abs.active = false;
    field.abs.phase = 0;
    brakeAccel = braking ? Math.min(demand, avail) : 0;
  }
  field.abs.pulse = absPulse;

  // ---- traction (drivetrain split: AWD launch gain only)
  const tractionCap = muTraction * S.TRACTION_G * (drive === 'AWD' ? S.AWD_TRACTION_GAIN : 1);
  const throttle = Math.max(0, Number(inp.throttle) || 0);
  const tractionLimit = throttle > 0.02 ? tractionCap : 0;
  const tractionLimited = throttle > 0.02 && (Number(inp.engineAccel) || 0) > tractionCap + 0.05;

  // ---- asymmetric load (left/right μ difference → yaw torque + pull + fishtail + drag)
  const leftAvg = (muFL + muRL) / 2, rightAvg = (muFR + muRR) / 2;
  const asymF = (muFR - muFL) / baseMu;         // right better than left → car pulls right
  const asymR = (muRR - muRL) / baseMu;
  const asym = 0.6 * asymF + 0.4 * asymR;
  const brakeLoad = braking ? clamp(demand / Math.max(1, avail), 0, 1.6) : 0;
  const throttleLoad = throttle > 0.02 ? 0.35 : 0;
  const loadK = Math.max(brakeLoad, throttleLoad);
  const pullLat = clamp(asym * S.PULL_K * loadK, -4.5, 4.5);
  const yawTorque = clamp(asym * S.YAW_K * (brakeLoad + throttleLoad * 0.5), -1.2, 1.2);
  const lowRear = 1 - clamp(muRear / Math.max(0.05, baseMu), 0, 1);     // rear wheels below their base grip
  const rearPatch = Math.max(field.wheels[2].w, field.wheels[3].w);
  const fishtail = (lowRear > 0.05 && rearPatch > 0.1 && Math.abs(speed) > 4) ? lowRear * rearPatch * S.FISHTAIL_K * clamp(Math.abs(speed) / 25, 0.25, 1) : 0;
  const lowFrac = 1 - clamp(muAvg / baseMu, 0, 1);
  const drag = patchHit ? S.DRAG_K * clamp(1 - muAvg / Math.max(0.05, baseMu), 0, 1) * clamp(Math.abs(speed) / 12, 0, 1) : 0;
  const hydroplaning = patchHit && kmh > S.HYDRO_FROM_KMH && field.wheels.some((w) => w.id === 'hydro' && w.w > 0.35);
  const vib = field.abs.active ? 0.018 + 0.03 * absPulse : (fishtail > 0 ? 0.03 * fishtail : 0);

  // dominant surface label (for the HUD)
  const ids = field.wheels.map((w) => w.id);
  let domId = env.baseId;
  if (env.tunnelK > 0.5) domId = 'tunnel';
  else if (patchHit) {
    const count = {};
    for (let i = 0; i < 4; i++) { const w = field.wheels[i]; if (w.w > 0.35) count[w.id] = (count[w.id] || 0) + w.w; }
    let best = -1; for (const k in count) if (count[k] > best) { best = count[k]; domId = k; }
  }
  const surf = SURFACES[domId] || SURFACES.dry;

  field.out = {
    surfaceId: domId, surfaceKo: surf.ko, surfaceEn: surf.en, surfaceShort: surf.short,
    wheels: field.wheels.map((w) => ({ key: w.key, id: w.id, mu: r4(w.mu), target: r4(w.target), w: r4(w.w) })),
    muFL: r4(muFL), muFR: r4(muFR), muRL: r4(muRL), muRR: r4(muRR),
    muFront: r4(muFront), muRear: r4(muRear), muAvg: r4(muAvg), muBrake: r4(muBrake), muTraction: r4(muTraction),
    baseMu: r4(baseMu), baseId: env.baseId, road: env.road,
    gripLatMul: r4(gripLatMul), brakeFactor: r4(braking && demand > 0 ? brakeAccel / demand : 1),
    demand: r4(demand), capacity: r4(capacity), brakeAccel: r4(brakeAccel),
    absActive: field.abs.active, absPulse: r4(absPulse), absLamp: r4(absLamp), absEngaged: field.abs.engaged, absTime: r4(field.abs.timeActive),
    tractionCap: r4(tractionCap), tractionLimit: r4(tractionLimit), tractionLimited, tractionSlip: 0, drive,
    pullLat: r4(pullLat), yawTorque: r4(yawTorque), fishtail: r4(fishtail), drag: r4(drag), vib: r4(vib), asym: r4(asym), asymF: r4(asymF), asymR: r4(asymR),
    hydroplaning, hydroDrop: hydroplaning ? r4(1 - clamp(muAvg / baseMu, 0, 1)) : 0, tunnelK: r4(env.tunnelK), kmh: Math.round(kmh),
    braking, patches: patchHit, blend: r4(Math.max(...field.wheels.map((w) => Math.abs(w.mu - w.target)))), steerHold: 1,
    transitions: field.transitions,
  };
  return field.out;
}

// Brake force for this frame — updates the ABS pulse and returns the actually delivered decel (m/s²).
// Called by the driving loop after the pedal demand is known (stepSurface ran with braking:false).
export function brakeForce(field, { braking = false, demand = 0, capacity = 0, kmh = 0, dt = 1 / 60 } = {}) {
  const S = SURFACE_RULES;
  const o = field.out;
  const muBrake = o.muBrake;
  const cap = Math.max(0.001, Number(capacity) || Number(demand) || 1);
  const dem = Math.max(0, Number(demand) || 0);
  const avail = cap * muBrake;
  const want = !!braking && dem > 0.01 && kmh >= S.ABS_MIN_KMH && dem > avail * 1.02;
  let decel = 0, pulse = 1, lamp = 0;
  if (want) {
    if (!field.abs.active) { field.abs.engaged += 1; field.abs.phase = 0; }
    field.abs.active = true;
    field.abs.phase += dt * S.ABS_HZ * Math.PI * 2;
    field.abs.engagedFrames += 1; field.abs.timeActive += dt;
    const p = 0.5 + 0.5 * Math.sin(field.abs.phase);
    pulse = S.ABS_PULSE_FLOOR + (1 - S.ABS_PULSE_FLOOR) * p;
    decel = avail * pulse; lamp = p;
  } else {
    field.abs.active = false; field.abs.phase = 0;
    decel = (braking && dem > 0.01) ? Math.min(dem, avail) : 0;
  }
  field.abs.pulse = pulse;
  // asymmetric load under braking: one-side low-μ pulls the car toward the gripped side (yaw torque + lateral pull)
  if (braking && dem > 0.01) {
    const baseMu = Math.max(0.05, o.baseMu);
    const asymF = (o.muFR - o.muFL) / baseMu, asymR = (o.muRR - o.muRL) / baseMu;
    const asym = 0.6 * asymF + 0.4 * asymR;
    const loadK = clamp(dem / Math.max(1, avail), 0, 1.6);
    o.asym = r4(asym); o.asymF = r4(asymF); o.asymR = r4(asymR);
    o.pullLat = r4(clamp(asym * S.PULL_K * loadK, -4.5, 4.5));
    o.yawTorque = r4(clamp(asym * S.YAW_K * loadK, -1.2, 1.2));
  }
  o.absActive = field.abs.active; o.absPulse = r4(pulse); o.absLamp = r4(lamp);
  o.absEngaged = field.abs.engaged; o.absTime = r4(field.abs.timeActive);
  o.demand = r4(dem); o.capacity = r4(cap); o.brakeAccel = r4(decel);
  o.brakeFactor = r4(braking && dem > 0 ? decel / dem : 1);
  o.braking = !!braking; o.steerHold = 1;
  o.vib = field.abs.active ? 0.018 + 0.03 * pulse : o.vib;
  return decel;
}

// Engine acceleration capped by the driven wheels' grip (AWD gets the launch gain).
export function tractionAccel(field, engineAccel, throttle = 1) {
  const o = field.out;
  const cap = o.tractionCap;
  const dem = Math.max(0, Number(engineAccel) || 0) * (throttle > 0 ? 1 : 0);
  o.tractionLimit = throttle > 0.02 ? cap : 0;
  // one-side low-μ under power: the gripped wheel pushes harder → yaw/pull (wheelspin pull)
  if (throttle > 0.02) {
    const baseMu = Math.max(0.05, o.baseMu);
    const asym = 0.6 * ((o.muFR - o.muFL) / baseMu) + 0.4 * ((o.muRR - o.muRL) / baseMu);
    o.asym = r4(asym);
    o.pullLat = r4(clamp(asym * SURFACE_RULES.PULL_K * 0.35, -4.5, 4.5));
    o.yawTorque = r4(clamp(asym * SURFACE_RULES.YAW_K * 0.35, -1.2, 1.2));
  }
  if (throttle > 0.02 && dem > cap + 0.05) {
    o.tractionLimited = true; o.tractionSlip = r4(clamp((dem - cap) / Math.max(1, dem), 0, 1));
    return cap;
  }
  o.tractionLimited = false; o.tractionSlip = 0;
  return dem;
}

// ---------------------------------------------------------------- deterministic reference sims (verification API)
// Full-brake stop from v0Kmh on a constant surface (no patches) using the exact module law.
export function simulateBraking({ surfaceId = 'dry', v0Kmh = 100, top = 80, phBrake = 1, chains = false, drive = 'RWD', dt = 1 / 240, maxT = 30 } = {}) {
  const field = createSurfaceField();
  let v = v0Kmh / 3.6, dist = 0, t = 0, absTime = 0, maxPulse = 0;
  const roadId = (surfaceId === 'hydro') ? 'wet' : (surfaceId === 'slush' ? 'snow' : surfaceId);
  const road = roadId;
  // simulate on a patch-free stretch: find one s where patchAt(s, lat, road) === null for all 4 wheels
  let s0 = 1000;
  for (let k = 0; k < 4000; k++) {
    const cand = 1000 + k * 3;
    const ss = ((cand % 30000) + 30000) % 30000;
    let clean = true;
    for (const ds of [-1.35, 1.35]) for (const dl of [-0.8, 0.8]) if (patchAt(ss + ds, dl, road)) clean = false;
    if (clean) { s0 = cand; break; }
  }
  // for hydro/slush we force the surface label directly through a synthetic env/field override:
  // build a field whose base is the requested surface (no spatial patches)
  const synth = surfaceId === 'hydro' ? { roadId: 'wet', weather: 'auto', season: 'auto' } : (surfaceId === 'slush' ? { roadId: 'snow', weather: 'auto', season: 'auto' } : { roadId: surfaceId, weather: 'auto', season: 'auto' });
  const env = envBase({ ...synth, chains });
  const mu = SURFACES[surfaceId].mu * (chains ? (CHAIN_MU_MUL[surfaceId] != null ? CHAIN_MU_MUL[surfaceId] : 1) : 1);
  while (v > 0.01 && t < maxT) {
    const kmh = v * 3.6;
    const sn = clamp(v / top, 0, 1.2);
    const demand = (30 + sn * 10) * phBrake;
    const cap = demand;
    // constant surface μ: write the wheel μ directly so the surface law is exact for the table
    for (const w of field.wheels) { w.mu = mu; w.target = mu; w.id = surfaceId; w.w = 1; }
    field.initialised = true;
    field.env = env;
    // ABS decision + pulse from the module law
    const avail = cap * mu;
    const want = kmh >= SURFACE_RULES.ABS_MIN_KMH && demand > avail * 1.02;
    let decel;
    if (want) {
      if (!field.abs.active) { field.abs.engaged += 1; field.abs.phase = 0; }
      field.abs.active = true; field.abs.phase += dt * SURFACE_RULES.ABS_HZ * Math.PI * 2;
      const p = 0.5 + 0.5 * Math.sin(field.abs.phase);
      absTime += dt; maxPulse = Math.max(maxPulse, p);
      decel = avail * (SURFACE_RULES.ABS_PULSE_FLOOR + (1 - SURFACE_RULES.ABS_PULSE_FLOOR) * p);
    } else { field.abs.active = false; decel = Math.min(demand, avail); }
    const dv = decel * dt;
    const vNew = Math.max(0, v - dv);
    dist += (v + vNew) * 0.5 * dt;
    v = vNew; t += dt;
  }
  return { surfaceId, ko: SURFACES[surfaceId].ko, mu: r4(mu), v0Kmh, dist: +dist.toFixed(2), time: +t.toFixed(2), absTime: +absTime.toFixed(2), absEngaged: field.abs.engaged, decelAvg: +(v0Kmh / 3.6 / Math.max(t, 1e-3)).toFixed(2) };
}

// Launch 0 → 50 km/h on a constant surface: same engine accel demand, traction ceiling = μ·TRACTION_G·(AWD gain).
export function simulateLaunch({ surfaceId = 'dry', drive = 'AWD', engineAccel = 10.4, top = 80, dt = 1 / 240, vTargetKmh = 50, maxT = 30 } = {}) {
  const mu = SURFACES[surfaceId].mu;
  const cap = mu * SURFACE_RULES.TRACTION_G * (drive === 'AWD' ? SURFACE_RULES.AWD_TRACTION_GAIN : 1);
  let v = 0, t = 0, dist = 0, limitedTime = 0;
  const vT = vTargetKmh / 3.6;
  while (v < vT && t < maxT) {
    const sn = clamp(v / top, 0, 1.2);
    // 911-class engine curve from the arcade model: 8.8 · accel · (1.18 − 0.78·sn^1.4), engineAccel = 8.8·accel
    const demand = engineAccel * (1.18 - 0.78 * Math.pow(sn, 1.4));
    const use = Math.min(demand, cap);
    if (demand > cap + 0.05) limitedTime += dt;
    const vNew = Math.min(vT, v + use * dt);
    dist += (v + vNew) * 0.5 * dt;
    v = vNew; t += dt;
  }
  return { surfaceId, ko: SURFACES[surfaceId].ko, drive, mu: r4(mu), tractionCap: r4(cap), t0to50: +t.toFixed(2), dist: +dist.toFixed(1), limitedTime: +limitedTime.toFixed(2) };
}
