// SNOW DRIFT 3D — V4.3 spectator drone camera.
//  · Free-fly drone in ABSOLUTE world coordinates (the camera render position is pos − floating-origin, so a 30 km
//    recentre never moves or breaks the drone: the drone keeps its absolute coordinates and the camera follows the origin).
//  · Controls: WASD / arrow keys = horizontal flight (relative to the camera yaw), Q / E (or HUD buttons) = altitude
//    down / up, mouse / touch drag = yaw + pitch. Modes cycle FREE → FOLLOW (tracks the target car, offset preserved) →
//    ORBIT (circles the target, drag changes the orbit angle). Target = own car, or another player's car in multiplayer.
//  · HUD (updated by the game): altitude (m) · speed (m/s) · distance to target · mode · target name.

export const DRONE_DEFAULTS = {
  accel: 26, maxSpeed: 34, drag: 3.2, altSpeed: 11, minY: 0.5, maxY: 260, maxDist: 900,
  orbitRadius: 13, orbitHeight: 5.5, orbitSpeed: 0.55, followLerp: 4.5, pitchMin: -1.35, pitchMax: 1.15, rotSpeed: 1.9,
};

export function createDrone(opts = {}) {
  const C = { ...DRONE_DEFAULTS, ...(opts.constants || {}) };
  const st = {
    active: false, x: 0, y: 9, z: 0, yaw: 0, pitch: -0.28, vx: 0, vy: 0, vz: 0, speed: 0,
    mode: 'free', targetKey: 'self', targetLabel: '내 차량', orbitAngle: 0, orbitRadius: C.orbitRadius, orbitHeight: C.orbitHeight,
    followOffset: { x: 6, y: 6, z: -10 }, enterCount: 0, modeChanges: 0, lastDest: null,
  };

  function enter({ x = 0, y = 9, z = 0, yaw = 0, pitch = -0.28 } = {}) {
    st.active = true; st.x = x; st.y = y; st.z = z; st.yaw = yaw; st.pitch = pitch; st.vx = st.vy = st.vz = 0; st.speed = 0;
    st.mode = 'free'; st.enterCount++;
    return st;
  }
  function exit() { st.active = false; st.vx = st.vy = st.vz = 0; st.speed = 0; return true; }

  function setMode(m) {
    if (!['free', 'follow', 'orbit'].includes(m)) return st.mode;
    if (m !== st.mode) { st.vx = 0; st.vy = 0; st.vz = 0; st.speed = 0; }
    st.mode = m; st.modeChanges++;
    if (m === 'orbit') { st.orbitAngle = Math.atan2(st.x - (st._tx || 0), st.z - (st._tz || 0)); st.orbitRadius = C.orbitRadius; st.orbitHeight = Math.max(2.5, Math.min(40, st.y)); }
    if (m === 'follow' && st._tx != null) { st.followOffset = { x: st.x - st._tx, y: Math.max(1.5, st.y - (st._ty || 0)), z: st.z - st._tz }; }
    return st.mode;
  }
  function cycleMode() { const order = ['free', 'follow', 'orbit']; return setMode(order[(order.indexOf(st.mode) + 1) % order.length]); }
  function setTarget(key, label) { st.targetKey = key || 'self'; st.targetLabel = label || (key === 'self' || !key ? '내 차량' : String(key)); return st.targetKey; }

  // inp: { fwd, back, left, right, up, down, dyaw, dpitch }  (booleans / radians)
  // target: { x, y, z, yaw } absolute position of the followed car (null → free-fly fallback)
  function update(dt, inp = {}, target = null) {
    if (!st.active) return st;
    dt = Math.max(0.0001, Math.min(0.1, dt));
    if (target) { st._tx = target.x; st._ty = target.y || 0; st._tz = target.z; st._tyaw = target.yaw || 0; }
    // rotation
    const rot = (inp.dyaw || 0) * (inp.rotScale || 1) + (((inp.left ? 1 : 0) - (inp.right ? 1 : 0)) * 0) + 0;
    if (st.mode === 'orbit') {
      st.orbitAngle += rot + C.orbitSpeed * dt * (inp.orbitDir || 1);
    } else {
      st.yaw += rot + (inp.turnLeft ? C.rotSpeed * dt : 0) - (inp.turnRight ? C.rotSpeed * dt : 0);
    }
    st.pitch = Math.max(C.pitchMin, Math.min(C.pitchMax, st.pitch + (inp.dpitch || 0) + (inp.lookUp ? C.rotSpeed * 0.7 * dt : 0) - (inp.lookDown ? C.rotSpeed * 0.7 * dt : 0)));

    if (st.mode === 'free') {
      const fx = -Math.sin(st.yaw), fz = -Math.cos(st.yaw);        // camera forward on the ground plane
      const rx = Math.cos(st.yaw), rz = -Math.sin(st.yaw);          // camera right
      const mf = (inp.fwd ? 1 : 0) - (inp.back ? 1 : 0), mr = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
      const mu = (inp.up ? 1 : 0) - (inp.down ? 1 : 0);
      let ax = (fx * mf + rx * mr) * C.accel, az = (fz * mf + rz * mr) * C.accel, ay = mu * C.accel * 0.7;
      const mag = Math.hypot(ax, az);
      if (mag > C.accel) { ax = ax / mag * C.accel; az = az / mag * C.accel; }
      st.vx += ax * dt; st.vy += ay * dt; st.vz += az * dt;
      const dg = Math.pow(1 / (1 + C.drag * dt), 1);
      st.vx *= dg; st.vy *= dg; st.vz *= dg;
      const hs = Math.hypot(st.vx, st.vz);
      if (hs > C.maxSpeed) { st.vx = st.vx / hs * C.maxSpeed; st.vz = st.vz / hs * C.maxSpeed; }
      st.vy = Math.max(-C.altSpeed, Math.min(C.altSpeed, st.vy));
      st.x += st.vx * dt; st.y += st.vy * dt; st.z += st.vz * dt;
      st.speed = Math.hypot(st.vx, st.vy, st.vz);
    } else if (st.mode === 'follow' && target) {
      // the drone eases toward target + offset (offset rotates with the target's yaw change)
      let offA = Math.atan2(st.followOffset.x, st.followOffset.z);
      const offR = Math.hypot(st.followOffset.x, st.followOffset.z);
      const curA = Math.atan2(st.x - target.x, st.z - target.z);
      let da = curA - offA; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
      const wantX = target.x + Math.sin(st._tyaw) * offR, wantZ = target.z + Math.cos(st._tyaw) * offR;
      const wantY = Math.max(C.minY, (target.y || 0) + st.followOffset.y);
      const k = 1 - Math.exp(-dt * C.followLerp);
      st.x += (wantX - st.x) * k; st.z += (wantZ - st.z) * k; st.y += (wantY - st.y) * k;
      st.vx = (wantX - st.x) * C.followLerp; st.vz = (wantZ - st.z) * C.followLerp; st.speed = Math.hypot(st.vx, st.vz);
      const dx = target.x - st.x, dy = (target.y || 0) + 0.8 - st.y, dz = target.z - st.z;
      st.yaw = Math.atan2(-dx, -dz); st.pitch = Math.atan2(dy, Math.hypot(dx, dz));
    } else if (st.mode === 'orbit' && target) {
      st.orbitAngle += (inp.orbitDir || 1) * C.orbitSpeed * dt;
      st.x = target.x + Math.sin(st.orbitAngle) * st.orbitRadius;
      st.z = target.z + Math.cos(st.orbitAngle) * st.orbitRadius;
      st.y = (target.y || 0) + st.orbitHeight;
      st.speed = C.orbitSpeed * st.orbitRadius;
      const dx = target.x - st.x, dy = (target.y || 0) + 0.7 - st.y, dz = target.z - st.z;
      st.yaw = Math.atan2(-dx, -dz); st.pitch = Math.atan2(dy, Math.hypot(dx, dz));
    }
    // altitude clamp + keep the drone to the immediate area of the world (never lost at infinity)
    st.y = Math.max(C.minY, Math.min(C.maxY, st.y));
    // keep the drone close to its target in follow/orbit; in FREE mode the drone stays exactly where it was flown
    // (a floating-origin recentre therefore never moves it — its absolute coordinates are its source of truth)
    if (target && st.mode !== 'free') {
      const dd = Math.hypot(st.x - target.x, st.z - target.z);
      if (dd > C.maxDist) { st.x = target.x + (st.x - target.x) / dd * C.maxDist; st.z = target.z + (st.z - target.z) / dd * C.maxDist; }
    }
    return st;
  }

  // camera placement — the camera lives inside worldRoot (which is shifted by −origin), so camera.position is kept
  // in the ABSOLUTE frame exactly like every other camera mode in main.js; camLookAt() subtracts the origin itself.
  // → a floating-origin recentre changes worldRoot only: the drone keeps its absolute coordinates and never jumps.
  function applyCamera(camera, origin, camLookAt) {
    camera.position.set(st.x, st.y, st.z);
    const cp = Math.cos(st.pitch);
    const dx = -Math.sin(st.yaw) * cp, dy = Math.sin(st.pitch), dz = -Math.cos(st.yaw) * cp;
    if (camLookAt) camLookAt(st.x + dx * 10, st.y + dy * 10, st.z + dz * 10);
    camera.updateMatrixWorld();
  }

  function info() {
    const cp = Math.cos(st.pitch);
    const fwd = [-Math.sin(st.yaw) * cp, Math.sin(st.pitch), -Math.cos(st.yaw) * cp];
    const dist = st._tx != null ? Math.hypot(st.x - st._tx, st.y - (st._ty || 0), st.z - st._tz) : null;
    return {
      active: st.active, x: +st.x.toFixed(3), y: +st.y.toFixed(3), z: +st.z.toFixed(3), alt: +st.y.toFixed(2), yawDeg: +(st.yaw * 180 / Math.PI).toFixed(2), pitchDeg: +(st.pitch * 180 / Math.PI).toFixed(2),
      mode: st.mode, speed: +st.speed.toFixed(2), target: st.targetKey, targetLabel: st.targetLabel, dist: dist == null ? null : +dist.toFixed(2),
      orbitAngle: +(st.orbitAngle * 180 / Math.PI).toFixed(1), orbitRadius: st.orbitRadius, orbitHeight: +st.orbitHeight.toFixed(2),
      fwd: fwd.map((v) => +v.toFixed(4)), finite: [st.x, st.y, st.z, st.yaw, st.pitch].every(Number.isFinite), enterCount: st.enterCount, modeChanges: st.modeChanges,
    };
  }

  return { enter, exit, update, setMode, cycleMode, setTarget, applyCamera, info, _st: st, constants: C };
}
