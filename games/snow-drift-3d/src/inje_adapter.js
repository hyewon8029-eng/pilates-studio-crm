// SNOW DRIFT 3D V4.2.0 — Inje mountain circuit → main.js track contract adapter.
// main.js physics / camera / minimap consume track.sample(s, out) → {px, pz, tx, tz, rx, rz, k, yaw}.
// createInjeTrackAdapter() wraps inje_circuit.js sampleTrack() in that contract and adds y / grade / bank
// (the circuit has 90.42 m of elevation) so the car & camera can ride the mountain.
import * as INJE from './inje_circuit.js';

export function createInjeTrackAdapter() {
  const info = INJE.getTrackInfo();
  const L = info.lengthM;
  const _p = {};
  function sample(s, out = {}) {
    const p = INJE.sampleTrack(s, _p);
    out.px = p.x; out.pz = p.z;
    out.tx = p.tx; out.tz = p.tz;
    out.rx = p.rx; out.rz = p.rz;
    out.k = p.curv; out.yaw = p.yaw;
    out.y = p.y; out.grade = p.grade; out.bank = p.bank;
    return out;
  }
  function place(s, lat, yOff, out) {
    const p = sample(s, {});
    const cl = Math.max(-7.15, Math.min(7.15, lat));       // banking applies to road + kerb only
    out.set(p.px + p.rx * lat, p.y + cl * p.bank + yOff, p.pz + p.rz * lat);
    return out;
  }
  return { L, M: info.sampleCount, ds: info.sampleSpacingM, sample, place, info };
}
