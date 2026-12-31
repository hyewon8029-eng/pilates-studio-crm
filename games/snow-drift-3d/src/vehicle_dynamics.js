// SNOW DRIFT 3D — V4.2.2: 2D dynamic bicycle handling model (handling physics renewal)
//
// Replaces the 1-D "rail" lateral motion (steerIn × latVel target) with a real two-axle bicycle model:
//   slip angles (αf, αr) → simplified Pacejka lateral forces (Fyf, Fyr) → yaw moment → yaw rate r & body lateral
//   velocity v, integrated at ≥240 Hz substeps. Coupled to:
//   · longitudinal weight transfer (accelerating → rear squat, braking → nose dive, trail-braking oversteer)
//   · lateral load transfer (roll, load-sensitive axle grip → slight total grip loss in hard corners)
//   · speed-sensitive steering ratio (steering lock shrinks with v² so 140 km/h full lock ≈ 40 km/h cornering G,
//     while the actual front-wheel angle and yaw rate drop sharply with speed)
//   · self-aligning torque (hands off → the caster / pneumatic trail returns the wheel to centre + the bicycle
//     model's own yaw/β damping straightens the car)
//   · friction ellipse (traction/braking eat lateral capacity; handbrake locks the rear → drift; countersteer
//     (opposite δ) re-catches the slide; mild spin-out assist, honest and toggleable)
//   · tyre compound × surface grip (fuel_tires.js `grip` re-based so snow-on-snow = 1.00) → μ, cornering stiffness
//   · car class / tuning (mass, wheelbase, CG height, CG position, roll/pitch stiffness, steering lock, weight)
//
// The game world is a 30 km rail spline (s, lat): the car pose is (s, lat) + a heading offset θ from the road tangent.
//   body frame: u = state.speed (longitudinal), v (+right), yaw rate r (+right)
//   road frame: vAlong = u cosθ − v sinθ (→ ds/dt), vLat = u sinθ + v cosθ (= state.latVel), dθ/dt = r − k·vAlong

export const V422 = {
  MU_REF: 0.92,        // μ at grip factor 1.00 (snow tyre on snow = the legacy calibration)
  G: 9.81,
  LOCK: 0.60,          // steering lock (rad) at steering multiplier 1.00 (~34°)
  VC: 5.9,             // steering speed-sensitivity corner speed (m/s): lock(v) = LOCK·steer / (1 + (v/VC)²)
  STEER_RATE: 3.2,     // rad/s steering actuator rate
  SAT_TAU_LO: 0.20,    // hand-off return time constant at standstill (s)
  SAT_TAU_HI: 0.085,   // … at highway speed
  PACEJKA_B: 14.5,
  PACEJKA_C: 1.45,
  LOAD_SENS: 0.16,     // tyre load sensitivity (μ falls as Fz rises above the static quarter load)
  SPIN_ASSIST: 0.22,   // counter-steer stability assist (adds a corrective front slip angle when the body slides)
  CC_GAIN: 1.25,       // counter-steer lock authority per radian of body slip (swing the wheel into the slide)
  HB_REAR: 0.26,       // handbrake: locked rear axle lateral capacity factor
  REAR_DRIFT_MUL: 0.34,// legacy garage "드리프트 슬립" tyre: rear grip −34 % → the tail steps out earlier
  SUBSTEP: 1 / 240,    // fixed integration step
  ROLL_WN: 2 * Math.PI * 1.55, ROLL_ZETA: 0.52,
  PITCH_WN: 2 * Math.PI * 1.85, PITCH_ZETA: 0.5,
};

// car class → geometry / mass / suspension (real proportions, used for weight transfer & inertia)
export const V422_CLASS = {
  sport:     { mass: 1450,  cgFront: 0.47, cgH: 0.46, rollK: 0.030, pitchK: 0.026, driveBias: 0.90, brakeFront: 0.64, rollBase: 0.95 },
  sedan:     { mass: 1650,  cgFront: 0.48, cgH: 0.52, rollK: 0.052, pitchK: 0.030, driveBias: 0.82, brakeFront: 0.64, rollBase: 1.10 },
  suv:       { mass: 2050,  cgFront: 0.50, cgH: 0.64, rollK: 0.085, pitchK: 0.034, driveBias: 0.80, brakeFront: 0.62, rollBase: 1.40 },
  classic:   { mass: 1250,  cgFront: 0.47, cgH: 0.50, rollK: 0.045, pitchK: 0.028, driveBias: 0.90, brakeFront: 0.62, rollBase: 1.15 },
  van:       { mass: 2200,  cgFront: 0.52, cgH: 0.70, rollK: 0.075, pitchK: 0.032, driveBias: 0.85, brakeFront: 0.68, rollBase: 1.35 },
  truck:     { mass: 3400,  cgFront: 0.54, cgH: 0.85, rollK: 0.080, pitchK: 0.034, driveBias: 0.85, brakeFront: 0.66, rollBase: 1.40 },
  bus:       { mass: 10500, cgFront: 0.50, cgH: 0.95, rollK: 0.085, pitchK: 0.034, driveBias: 0.90, brakeFront: 0.62, rollBase: 1.55 },
  emergency: { mass: 3000,  cgFront: 0.50, cgH: 0.75, rollK: 0.062, pitchK: 0.032, driveBias: 0.85, brakeFront: 0.64, rollBase: 1.30 },
  tractor:   { mass: 2800,  cgFront: 0.42, cgH: 0.80, rollK: 0.070, pitchK: 0.030, driveBias: 0.90, brakeFront: 0.45, rollBase: 1.20 },
};

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;

/** map a car spec to one of the bicycle-model classes */
export function v422ClassOf(spec) {
  const id = String((spec && spec.id) || '');
  const cat = (spec && spec.cat) || 'sport';
  const len = Number((spec && spec.len) || 4.5);
  if (/bus/i.test(id)) return 'bus';
  if (/truck/i.test(id)) return /monster/i.test(id) ? 'suv' : 'truck';
  if (/tractor/i.test(id)) return 'tractor';
  if (/van|delivery/i.test(id)) return 'van';
  if (/ambulance|fire|police/i.test(id)) return 'emergency';
  if (cat === 'special') return len > 6.2 ? 'truck' : (len > 5.6 ? 'van' : 'sedan');
  if (cat === 'classic') return 'classic';
  if (cat === 'sedan') return 'sedan';
  if (cat === 'suv') return 'suv';
  return 'sport';
}

/**
 * Build the bicycle-model parameters for the current car / tune / tyres / surface.
 * o = { spec, ph, gripRebased, weightMul, legacyDrift, assist }
 */
export function v422BuildParams(o) {
  const spec = o.spec || {};
  const ph = o.ph || {};
  const cls = v422ClassOf(spec);
  const C = V422_CLASS[cls] || V422_CLASS.sport;
  const len = clamp(Number(spec.len) || 4.5, 2.6, 12.0);
  const wid = clamp(Number(spec.width) || 1.9, 1.3, 3.4);
  const weightMul = clamp(Number(o.weightMul) || 1, 0.7, 1.5);
  const mass = C.mass * weightMul;
  const wheelbase = len * 0.58;
  const trackWidth = wid * 0.80;
  const a = C.cgFront * wheelbase;
  const b = wheelbase - a;
  const cgH = C.cgH;
  const Iz = mass * (wheelbase * wheelbase + trackWidth * trackWidth) / 12 * 1.55;
  const gripRebased = Math.max(0.05, Number(o.gripRebased) || 1);
  const mu = V422.MU_REF * gripRebased * (Number(ph.grip) || 1);
  const legacyDrift = Number.isFinite(o.legacyDrift) ? o.legacyDrift : 0.55;
  const muRear = mu * clamp(1 - V422.REAR_DRIFT_MUL * (legacyDrift - 0.55), 0.55, 1.06);
  const steerMul = clamp(Number(ph.steer) || 1, 0.6, 1.3);
  const rollBase = C.rollBase;
  const rollScale = clamp((Number(ph.roll) || rollBase) / rollBase, 0.75, 1.3);
  return {
    cls, mass, wheelbase, trackWidth, a, b, cgH, Iz, mu, muRear, Fzf0: mass * V422.G * b / wheelbase, Fzr0: mass * V422.G * a / wheelbase,
    steerLock: V422.LOCK * steerMul, steerMul, vc: V422.VC, steerRate: V422.STEER_RATE,
    B: V422.PACEJKA_B, C: V422.PACEJKA_C, loadSens: V422.LOAD_SENS,
    assist: Number.isFinite(o.assist) ? o.assist : V422.SPIN_ASSIST,
    hbRear: V422.HB_REAR, driveBias: C.driveBias, brakeFront: C.brakeFront,
    rollK: C.rollK * rollScale, pitchK: C.pitchK, rollScale,
    weightMul, len, width: wid,
  };
}

/** new empty bicycle state */
export function v422CreateState() {
  return {
    theta: 0, r: 0, v: 0, steer: 0, u: 0,
    aLong: 0, ay: 0, beta: 0,
    alphaF: 0, alphaR: 0, Fyf: 0, Fyr: 0, Fzf: 0, Fzr: 0, dFzLat: 0, capF: 0, capR: 0, Df: 0, Dr: 0,
    roll: 0, rollVel: 0, rollTarget: 0, pitch: 0, pitchVel: 0, pitchTarget: 0,
    latVel: 0, derivedLat: 0, driftDeg: 0, slipDeg: 0, yawRateDeg: 0, steerDeg: 0, steerLimitDeg: 0, steerRatio: 1,
    steerMax: 0.6, ayG: 0, axG: 0, loadRatio: 1, dFzLatG: 0, satTorque: 0,
    substeps: 0, impulses: 0, handbrake: false, grip: 0.92, muRear: 0.92, mass: 1450, classId: 'sport',
    understeerDeg: 0,
  };
}

export function v422ResetState(vd) {
  const fresh = v422CreateState();
  for (const k of Object.keys(fresh)) vd[k] = fresh[k];
  return vd;
}

/** pure Pacejka-like lateral force shape (without D): sin(C·atan(B·α)) — peaks at |α| ≈ 0.15 rad (≈8.5°) */
export function pacejkaShape(alpha, B, C) {
  const x = B * alpha;
  return Math.sin(C * Math.atan(x));
}

/** axle lateral capacity with left/right load transfer + load sensitivity (μ falls as load rises) */
export function v422AxleCapacity(FzAxle, dFzLat, mu, FzRef) {
  const LS = V422.LOAD_SENS;
  const outer = Math.max(0, FzAxle * 0.5 + Math.abs(dFzLat) * 0.5);
  const inner = Math.max(0, FzAxle * 0.5 - Math.abs(dFzLat) * 0.5);
  const muOf = (fz) => mu * clamp(1 - LS * (fz / Math.max(1, FzRef) - 1), 0.62, 1.25);
  return muOf(outer) * outer + muOf(inner) * inner;
}

/** front-wheel lock at a given speed (rad) — speed-sensitive steering ratio */
export function v422SteerLimit(vAbs, P) {
  const z = vAbs / P.vc;
  return P.steerLock / (1 + z * z);
}

/**
 * Advance the bicycle model by dt.
 * vd    : bicycle state (v422CreateState())
 * inp   : { steerIn (-1..1), uPrev, latVelExternal, handbrake, throttle, brake, k (road curvature), lat, assist? }
 * P     : v422BuildParams()
 * state : optional state object whose .speed is u (written by the caller before this call)
 * Returns { dsdt, dlatdt, impacts }
 */
export function v422Step(vd, inp, P, dt, uSigned) {
  const g = V422.G;
  // a zero-length frame (clock delta 0 on the very first frame) must never divide by zero → NaN state
  if (!(dt > 1e-6)) dt = 1e-6;
  const u = uSigned;
  const absU = Math.abs(u);
  const dir = u >= 0 ? 1 : -1;
  vd.u = u;
  vd.grip = P.mu; vd.muRear = P.muRear; vd.mass = P.mass; vd.classId = P.cls;

  // ---- 1. external lateral-velocity writes (wall scrape / prop collision / traffic hit / test set-ups):
  //         convert a track-frame lateral impulse into body lateral velocity so the rail contract (state.latVel) holds
  const derivedNow = u * Math.sin(vd.theta) + vd.v * Math.cos(vd.theta);
  vd.derivedLat = derivedNow;
  if (Number.isFinite(inp.latVelExternal)) {
    const diff = inp.latVelExternal - derivedNow;
    if (Math.abs(diff) > 0.04) {
      if (Math.abs(inp.latVelExternal) < 0.02 && absU < 0.6) {
        // parked reset (teleport / rest / enter car): clear the whole lateral state
        vd.theta = 0; vd.v = 0; vd.r = 0; vd.steer = 0;
      } else {
        vd.v = clamp((inp.latVelExternal - u * Math.sin(vd.theta)) / Math.max(0.3, Math.cos(vd.theta)), -70, 70);
      }
      vd.impulses++;
    }
  }

  // ---- 2. steering actuator: speed-sensitive lock, rate-limited input, self-aligning return on hands-off
  //         + counter-steer authority: while the body is sliding (|β| large) and the driver steers AGAINST the slide,
  //           the usable lock opens up (CC_GAIN·|β|) — the real "swing the wheel" needed to catch a drift
  const vAbs = absU;
  const steerIn = clamp(inp.steerIn || 0, -1, 1);
  const betaNow = Math.atan2(vd.v, Math.max(vAbs, 1.5));
  let steerLimit = v422SteerLimit(vAbs, P);
  // Counter-steer (swing the wheel the SAME way the car is sliding, opposite to the turn): only when the body slip is
  // clearly beyond the normal kinematic slip (b/L)·δ — so ordinary cornering keeps the plain speed-sensitive lock.
  if (steerIn * betaNow > 0 && Math.abs(betaNow) > 0.06 + 1.3 * (P.b / P.wheelbase) * Math.abs(vd.steer)) {
    steerLimit = Math.min(P.steerLock, steerLimit + V422.CC_GAIN * Math.abs(betaNow));
  }
  const steerTarget = steerIn * steerLimit;
  if (Math.abs(steerIn) > 0.02) {
    const dMax = P.steerRate * dt;
    vd.steer += clamp(steerTarget - vd.steer, -dMax, dMax);
  } else {
    const tau = lerp(V422.SAT_TAU_LO, V422.SAT_TAU_HI, clamp(vAbs / 30, 0, 1));
    vd.steer *= Math.exp(-dt / tau);
    if (Math.abs(vd.steer) < 1e-5) vd.steer = 0;
  }
  vd.steerMax = steerLimit;

  // ---- 3. longitudinal acceleration (for weight transfer) from the speed the caller just integrated
  //         axDriver = the engine/brake acceleration alone; u itself is integrated inside the bicycle loop with the
  //         exact body-frame coupling u̇ = axDriver + v·r (keeps the kinetic energy honest while sliding/spinning)
  const axDriver = (u - inp.uPrev) / Math.max(dt, 1e-4);
  const axLim = 1.15 * P.mu * g;
  const axT = clamp(axDriver, -axLim, axLim);
  vd.aLong += (axT - vd.aLong) * Math.min(1, dt * 14);

  // ---- 4. fixed-step integration of the bicycle model
  const n = Math.max(1, Math.ceil(dt / V422.SUBSTEP - 1e-6));
  const h = dt / n;
  const FzRef = P.mass * g * 0.25;
  const k = Number(inp.k) || 0;
  const assist = clamp(Number.isFinite(inp.assist) ? inp.assist : P.assist, 0, 1);
  const hb = !!inp.handbrake;
  let uu = u - axDriver * dt;        // start from the frame-start speed (uPrev) and re-integrate the driver force inside the loop
  const rollWn = V422.ROLL_WN, pitchWn = V422.PITCH_WN;
  let Fy = 0, Fyf = 0, Fyr = 0, alphaF = 0, alphaR = 0, Fzf = P.Fzf0, Fzr = P.Fzr0, capF = 0, capR = 0, Df = 0, Dr = 0, dFzLat = 0;
  let vAlong = 0, vLat = 0, sAcc = 0, latAcc = 0;

  for (let i = 0; i < n; i++) {
    const ux = Math.max(Math.abs(uu), 1.5);
    const dirU = uu >= 0 ? 1 : -1;
    // vertical loads: static + longitudinal transfer (accelerate → rear, brake → front)
    const dFzLong = P.mass * vd.aLong * P.cgH / P.wheelbase;
    Fzf = Math.max(0.06 * P.mass * g, P.Fzf0 - dFzLong);
    Fzr = Math.max(0.06 * P.mass * g, P.Fzr0 + dFzLong);
    // lateral load transfer (from the previous sub-step's lateral acceleration)
    dFzLat = clamp(P.mass * vd.ay * P.cgH / P.trackWidth, -0.45 * P.mass * g, 0.45 * P.mass * g);
    capF = v422AxleCapacity(Fzf, dFzLat, P.mu, FzRef);
    capR = v422AxleCapacity(Fzr, dFzLat, P.muRear, FzRef);
    if (hb) capR *= P.hbRear;
    // friction ellipse: longitudinal force (throttle/brake from a_long) consumes lateral capacity
    const Fx = P.mass * vd.aLong;
    let fxF = 0, fxR = 0;
    if (Fx >= 0) { fxR = Fx * P.driveBias; fxF = Fx * (1 - P.driveBias); }
    else { fxF = -Fx * P.brakeFront; fxR = -Fx * (1 - P.brakeFront); }
    if (hb) fxR = Math.max(fxR, capR * 0.85);       // locked rear wheel: saturates its friction circle
    // friction circle — the demanded longitudinal force is capped at 86 % of the axle capacity so a hard brake/throttle
    // never zeroes the lateral grip completely (leaves ~50 % lateral capacity, like real proportional braking)
    const fxRc = Math.min(fxR, 0.86 * capR), fxFc = Math.min(fxF, 0.86 * capF);
    Df = Math.sqrt(Math.max(0, capF * capF - fxFc * fxFc));
    Dr = Math.sqrt(Math.max(0, capR * capR - fxRc * fxRc));
    // slip angles (rad)
    const beta = Math.atan2(vd.v, ux);
    alphaF = dirU * vd.steer - Math.atan2(vd.v + P.a * vd.r, ux) + assist * beta;
    alphaR = -Math.atan2(vd.v - P.b * vd.r, ux);
    Fyf = Df * pacejkaShape(alphaF, P.B, P.C);
    Fyr = Dr * pacejkaShape(alphaR, P.B, P.C);
    const cosD = Math.cos(vd.steer);
    Fy = Fyf * cosD + Fyr;
    vd.ay = clamp(Fy / P.mass, -2.2 * g, 2.2 * g);
    const M = P.a * Fyf * cosD - P.b * Fyr;           // yaw moment (+ = turn right)
    vd.r = clamp(vd.r + (M / P.Iz) * h, -4.0, 4.0);
    vd.v = clamp(vd.v + (Fy / P.mass - uu * vd.r) * h, -70, 70);
    uu = clamp(uu + (axDriver + vd.v * vd.r) * h, -80, 85);   // body-frame longitudinal coupling (energy-preserving)
    // track-frame kinematics (θ = heading offset from the road tangent, road tangent turns at k·vAlong)
    vAlong = uu * Math.cos(vd.theta) - vd.v * Math.sin(vd.theta);
    const dsdt = vAlong / clamp(1 - k * (inp.lat ?? 0), 0.5, 1.5);
    vLat = uu * Math.sin(vd.theta) + vd.v * Math.cos(vd.theta);
    sAcc += dsdt * h; latAcc += vLat * h;
    vd.theta = clamp(vd.theta + (vd.r - k * vAlong) * h, -1.45, 1.45);
    // low-speed friction: below walking pace the wheels scrub off residual yaw / side speed
    if (Math.abs(uu) < 0.35 && !inp.throttle && !inp.brake) { vd.r *= Math.exp(-h * 9); vd.v *= Math.exp(-h * 9); }
  }
  vd.u = uu;

  // ---- 5. suspension springs (body roll / pitch) — semi-implicit Euler over dt in ≤1/240 pieces
  const ns = Math.max(1, Math.ceil(dt / V422.SUBSTEP - 1e-6)); const hs = dt / ns;
  const rollTarget = clamp(vd.ay / g, -1.8, 1.8) * P.rollK;
  const pitchTarget = clamp(vd.aLong / g, -1.3, 1.3) * P.pitchK;
  for (let i = 0; i < ns; i++) {
    vd.rollVel += (rollWn * rollWn * (rollTarget - vd.roll) - 2 * V422.ROLL_ZETA * rollWn * vd.rollVel) * hs;
    vd.roll = clamp(vd.roll + vd.rollVel * hs, -0.22, 0.22);
    vd.pitchVel += (pitchWn * pitchWn * (pitchTarget - vd.pitch) - 2 * V422.PITCH_ZETA * pitchWn * vd.pitchVel) * hs;
    vd.pitch = clamp(vd.pitch + vd.pitchVel * hs, -0.12, 0.12);
  }
  vd.rollTarget = rollTarget; vd.pitchTarget = pitchTarget;

  // ---- 6. telemetry
  const uEnd = vd.u, absUend = Math.abs(uEnd);
  vd.latVel = uEnd * Math.sin(vd.theta) + vd.v * Math.cos(vd.theta);
  vd.beta = Math.atan2(vd.v, Math.max(absUend, 1.5));
  vd.slipDeg = vd.beta * 180 / Math.PI;
  vd.driftDeg = Math.atan2(vd.latVel, Math.max(4, absUend)) * 180 / Math.PI;
  vd.yawRateDeg = vd.r * 180 / Math.PI;
  vd.steerDeg = vd.steer * 180 / Math.PI;
  vd.steerLimitDeg = steerLimit * 180 / Math.PI;
  vd.steerRatio = steerLimit > 1e-6 ? vd.steer / steerLimit : 0;
  vd.alphaF = alphaF; vd.alphaR = alphaR; vd.Fyf = Fyf; vd.Fyr = Fyr;
  vd.Fzf = Fzf; vd.Fzr = Fzr; vd.dFzLat = dFzLat; vd.capF = capF; vd.capR = capR;
  vd.Df = Df; vd.Dr = Dr;
  vd.ayG = vd.ay / g; vd.axG = vd.aLong / g;
  vd.loadRatio = Fzf / Math.max(1, P.Fzf0);
  vd.dFzLatG = dFzLat / (P.mass * g);
  vd.satTorque = alphaF * Df * 0.12;                 // pneumatic-trail aligning torque proxy (N·m)
  vd.substeps = n; vd.handbrake = hb;
  // understeer indication: front slip − rear slip (positive = front washing out)
  vd.understeerDeg = (alphaF - alphaR) * 180 / Math.PI;

  return { dsdt: sAcc / dt, dlatdt: latAcc / dt, vAlong, vLat, u: uEnd };
}

/**
 * Pure-pursuit lane-centring steering for the FSD auto mode (returns steer input −1..1 for the bicycle model).
 * state: { s, lat, speed }, vd: bicycle state, track: rail spline, laneLat: target lateral offset
 */
export function v422PurePursuit(state, vd, track, laneLat, P) {
  const speed = Math.max(state.speed, 0);
  const ld = clamp(7 + speed * 1.05, 9, 48);
  const fT = track.sample(state.s + ld, {});
  const fC = track.sample(state.s, {});
  const tx = fT.px + fT.rx * laneLat, tz = fT.pz + fT.rz * laneLat;
  const cx = fC.px + fC.rx * state.lat, cz = fC.pz + fC.rz * state.lat;
  const dx = tx - cx, dz = tz - cz;
  const th = vd.theta;
  const fx = fC.tx * Math.cos(th) + fC.rx * Math.sin(th), fz = fC.tz * Math.cos(th) + fC.rz * Math.sin(th);
  const rx_ = fC.rx * Math.cos(th) - fC.tx * Math.sin(th), rz_ = fC.rz * Math.cos(th) - fC.tz * Math.sin(th);
  const ahead = dx * fx + dz * fz;
  const side = dx * rx_ + dz * rz_;
  const dist = Math.max(2, Math.hypot(dx, dz));
  const alpha = Math.atan2(side, ahead);
  const deltaDes = Math.atan(P.wheelbase * 2 * Math.sin(alpha) / dist);
  const lim = v422SteerLimit(speed, P);
  return clamp(deltaDes / Math.max(lim, 1e-4), -1, 1);
}
