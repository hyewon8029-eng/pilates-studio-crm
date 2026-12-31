// SNOW DRIFT 3D — V4.5 personal garage showroom (logic + layout; the 3D room is built in main.js).
//
//  · 6 display slots inside a dark garage room. 3–6 owned cars are shown at once (auto-filled from the garage,
//    each slot can be reassigned to any owned car); a fresh save with only 2 cars shows its 2 and tells the truth
//    ("보유 차량 2대 · 최대 6대까지 전시").
//  · Custom staging: 3 spotlight colour temperatures (warm 2800K · neutral 4300K · daylight 6200K), 3 floor
//    finishes (obsidian tile · brushed concrete · marble gloss — real roughness / metalness / reflection),
//    4 camera angles, and a hydraulic lift that really raises the hero car (slot 0) + its two posts/arms.
//  · Everything is saved in save.v45.showroom (localStorage via the game save).

export const SHOWROOM_SLOTS = [
  { index: 0, x: 0.0, z: -2.9, rot: 0.0, lift: true },
  { index: 1, x: -4.7, z: -2.2, rot: 0.34 },
  { index: 2, x: 4.7, z: -2.2, rot: -0.34 },
  { index: 3, x: -7.5, z: 0.9, rot: 0.70 },
  { index: 4, x: 7.5, z: 0.9, rot: -0.70 },
  { index: 5, x: 0.0, z: 2.7, rot: 0.0 },
];
export const SHOWROOM_MAX = SHOWROOM_SLOTS.length;
export const SHOWROOM_MIN = 3;

export const SHOWROOM_LIGHTS = [
  { id: 'warm', name: '웜 스포트', en: 'WARM SPOT', kelvin: 2800, color: 0xffc48a, hex: '#ffc48a', intensity: 1.00, rim: 0x7a4a22 },
  { id: 'neutral', name: '뉴트럴 스포트', en: 'NEUTRAL SPOT', kelvin: 4300, color: 0xfff0dc, hex: '#fff0dc', intensity: 1.12, rim: 0x5b5f6b },
  { id: 'daylight', name: '데이라이트 핀', en: 'DAYLIGHT PIN', kelvin: 6200, color: 0xdbe8ff, hex: '#dbe8ff', intensity: 1.22, rim: 0x4a5b78 },
];
export const SHOWROOM_FLOORS = [
  { id: 'obsidian', name: '옵시디언 타일', en: 'OBSIDIAN TILE', color: 0x0c0f15, roughness: 0.16, metalness: 0.62, reflect: 1.05, tile: true },
  { id: 'concrete', name: '브러시드 콘크리트', en: 'BRUSHED CONCRETE', color: 0x2b2e34, roughness: 0.64, metalness: 0.12, reflect: 0.42, tile: false },
  { id: 'marble', name: '마블 글로스', en: 'MARBLE GLOSS', color: 0xd9d6cf, roughness: 0.08, metalness: 0.22, reflect: 1.30, tile: true },
];
export const SHOWROOM_CAMERAS = [
  { id: 'wide', name: '와이드', pos: [0, 3.4, 14.9], look: [0, 0.85, -2.2], fov: 46 },
  { id: 'hero', name: '히어로', en: 'HERO', pos: [-3.9, 1.5, 4.6], look: [0.0, 1.05, -2.9] },
  { id: 'side', name: '사이드', en: 'SIDE', pos: [7.9, 6.7, 8.6], look: [0.0, 0.6, -1.6] },
  { id: 'low', name: '로우 앵글', en: 'LOW ANGLE', pos: [0.95, 0.72, 5.4], look: [0.0, 1.25, -2.9] },
];
export const SHOWROOM_ROOM = { w: 19.0, d: 15.0, h: 5.4, floorY: 0.02 };
export const LIFT = { maxHeight: 1.15, raiseSec: 1.1 };

export const lightById = (id) => SHOWROOM_LIGHTS.find((l) => l.id === id) || SHOWROOM_LIGHTS[1];
export const floorById = (id) => SHOWROOM_FLOORS.find((f) => f.id === id) || SHOWROOM_FLOORS[0];
export const cameraById = (id) => SHOWROOM_CAMERAS.find((c) => c.id === id) || SHOWROOM_CAMERAS[0];

function plainObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }

export function createShowroom(opts = {}) {
  const save = opts.save;
  const persist = opts.persist || (() => {});
  const listeners = [];
  const emit = (ev) => { for (const fn of listeners) { try { fn(ev); } catch (e) { /* */ } } return ev; };

  function ensure() {
    if (!save.v45 || typeof save.v45 !== 'object') save.v45 = {};
    const sr = save.v45.showroom;
    if (!plainObj(sr)) save.v45.showroom = { light: 'neutral', floor: 'obsidian', camera: 'wide', lift: false, slots: [] };
    const s = save.v45.showroom;
    if (!SHOWROOM_LIGHTS.some((l) => l.id === s.light)) s.light = 'neutral';
    if (!SHOWROOM_FLOORS.some((f) => f.id === s.floor)) s.floor = 'obsidian';
    if (!SHOWROOM_CAMERAS.some((c) => c.id === s.camera)) s.camera = 'wide';
    s.lift = !!s.lift;
    if (!Array.isArray(s.slots)) s.slots = [];
    s.slots = s.slots.slice(0, SHOWROOM_MAX).map((id) => (typeof id === 'string' ? id : null));
    return s;
  }

  // display list: explicit slot assignments (owned cars only), then auto-fill from ownedCars in garage order
  function cars() {
    const s = ensure();
    const owned = Array.isArray(save.ownedCars) ? save.ownedCars : [];
    const locked = new Set(opts.lockedIds ? opts.lockedIds() : []);
    const out = new Array(SHOWROOM_MAX).fill(null);
    const used = new Set();
    for (let i = 0; i < SHOWROOM_MAX; i += 1) {
      const id = s.slots[i];
      if (id && owned.includes(id) && !used.has(id)) { out[i] = id; used.add(id); }
    }
    for (const id of owned) {
      if (used.has(id) || locked.has(id)) continue;
      const free = out.indexOf(null);
      if (free < 0) break;
      out[free] = id; used.add(id);
    }
    return out.filter((id) => id !== null);
  }

  function layout() {
    const ids = cars();
    const ls = lightById(ensure().light);
    const lifted = !!ensure().lift;
    return ids.map((carId, i) => {
      const slot = SHOWROOM_SLOTS[i];
      return {
        index: i, slot: slot.index, carId, x: slot.x, z: slot.z, rot: slot.rot,
        baseY: SHOWROOM_ROOM.floorY, lift: !!slot.lift, lifted: !!(slot.lift && lifted), liftHeight: slot.lift && lifted ? LIFT.maxHeight : 0,
        spotKelvin: ls.kelvin, spotHex: ls.hex,
      };
    });
  }

  function setSlot(i, carId) {
    const s = ensure(); const owned = save.ownedCars || [];
    if (i < 0 || i >= SHOWROOM_MAX) return { ok: false, reason: 'bad_slot' };
    if (carId != null && !owned.includes(carId)) return { ok: false, reason: 'not_owned' };
    if (carId != null) {
      // a car can sit in one slot only — swap with the slot that holds it
      const prev = s.slots.indexOf(carId);
      if (prev >= 0 && prev !== i) s.slots[prev] = s.slots[i] || null;
    }
    while (s.slots.length < SHOWROOM_MAX) s.slots.push(null);
    s.slots[i] = carId || null;
    // materialise the auto-filled list so an explicit edit doesn't reshuffle the others
    const before = cars();
    const filled = new Array(SHOWROOM_MAX).fill(null);
    for (let k = 0; k < before.length; k += 1) if (k !== i) filled[k] = before[k];
    filled[i] = carId || null;
    s.slots = filled;
    persist(); emit({ type: 'slot', index: i, carId: carId || null });
    return { ok: true, layout: layout() };
  }

  function setLight(id) { if (!SHOWROOM_LIGHTS.some((l) => l.id === id)) return null; ensure().light = id; persist(); emit({ type: 'light', id }); return lightById(id); }
  function setFloor(id) { if (!SHOWROOM_FLOORS.some((f) => f.id === id)) return null; ensure().floor = id; persist(); emit({ type: 'floor', id }); return floorById(id); }
  function setCamera(id) { if (!SHOWROOM_CAMERAS.some((c) => c.id === id)) return null; ensure().camera = id; persist(); emit({ type: 'camera', id }); return cameraById(id); }
  function toggleLift(on) { const s = ensure(); s.lift = on == null ? !s.lift : !!on; persist(); emit({ type: 'lift', on: s.lift }); return s.lift; }

  function state() {
    const s = ensure();
    const ids = cars();
    return {
      light: s.light, lightName: lightById(s.light).name, kelvin: lightById(s.light).kelvin, lightHex: lightById(s.light).hex, lightIntensity: lightById(s.light).intensity,
      floor: s.floor, floorName: floorById(s.floor).name, floorRoughness: floorById(s.floor).roughness, floorReflect: floorById(s.floor).reflect,
      camera: s.camera, cameraName: cameraById(s.camera).name, lift: !!s.lift, liftMax: LIFT.maxHeight,
      cars: ids, count: ids.length, slots: s.slots.slice(), min: SHOWROOM_MIN, max: SHOWROOM_MAX,
      shortfall: Math.max(0, SHOWROOM_MIN - ids.length), layout: layout(),
    };
  }

  return { ensure, cars, layout, setSlot, setLight, setFloor, setCamera, toggleLift, state, onChange: (fn) => { listeners.push(fn); return () => { const k = listeners.indexOf(fn); if (k >= 0) listeners.splice(k, 1); }; } };
}
