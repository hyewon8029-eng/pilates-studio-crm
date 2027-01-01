// Local asset loading (V3.1): CC-BY 4.0 player 911 GLB, CC-BY 4.0 vinish.dev traffic cars (sedan /
// sport sedan / SUV / hatchback) + Apache-2.0 Cesium truck, Poly Haven CC0 props / PBR textures / HDRIs,
// emblem + mirror textures. Everything is served from ./assets/ (offline / WebView friendly); see ASSETS_LICENSE.md.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { MeshoptDecoder } from '../vendor/meshopt_decoder.module.js';
import { RGBELoader } from '../vendor/RGBELoader.js';
// V4.20: core ↔ HD pack seam (web = identity / native = Play Asset Delivery · CDN base). See src/asset_loader.js
import { assetUrl } from './asset_loader.js';

export const ASSET_FILES = {
  playerCar: './assets/player_car.glb',
  truck: './assets/traffic_truck.glb',
  sprigA: './assets/fir_sprig_a.webp',
  sprigASnow: './assets/fir_sprig_a_snow.webp',
  sprigB: './assets/fir_sprig_b.webp',
  sprigBSnow: './assets/fir_sprig_b_snow.webp',
  bark: './assets/tree_bark.jpg',
  emblem: './assets/emblem_gold_alpine.webp',
  emblemMetal: './assets/emblem_gold_alpine_m.png',
  // V4.12: Poly Haven CC0 pine twig cards (pine_tree_01) + jacaranda broadleaf fronds (jacaranda_tree) for realistic vegetation
  pineA: './assets/veg/pine_sprig_a.webp', pineASnow: './assets/veg/pine_sprig_a_snow.webp',
  pineB: './assets/veg/pine_sprig_b.webp', pineBSnow: './assets/veg/pine_sprig_b_snow.webp',
  jacA: './assets/veg/jacaranda_a.webp', jacC: './assets/veg/jacaranda_c.webp',
};

// V3.1 realistic traffic (vinish.dev "Free Realistic Car 3D Models", CC BY 4.0 — original designs, no logos)
const TRAFFIC_CARS = {
  sedan: './assets/traffic/car_sedan.glb',   // Executive Sedan  (107k tris)
  sport: './assets/traffic/car_sport.glb',   // Sport Sedan      (110k tris)
  suv: './assets/traffic/car_suv.glb',       // Luxury SUV       (129k tris)
  hatch: './assets/traffic/car_hatch.glb',   // Hot Hatchback    (112k tris)
};

// V3.2: Poly Haven props are meshopt-compressed single .glb files (textures embedded)
const PH_PROPS = {
  streetLamp: ['./assets/ph/street_lamp/street_lamp_02.glb', 6.4],
  picnicTable: ['./assets/ph/picnic_table/wooden_picnic_table.glb', 0.75],
  bench: ['./assets/ph/bench/painted_wooden_bench.glb', 0.89],
  barrier: ['./assets/ph/road_barrier/concrete_road_barrier_02.glb', 1.11],
};

const PH_TEX = {
  tunnelConcrete: './assets/tex/tunnel_concrete_diff.jpg', tunnelConcreteN: './assets/tex/tunnel_concrete_nor_gl.jpg',
  shelterWood: './assets/tex/shelter_wood_diff.jpg', shelterWoodN: './assets/tex/shelter_wood_nor_gl.jpg',
  coastRock: './assets/tex/coast_rock_diff.jpg', coastRockN: './assets/tex/coast_rock_nor_gl.jpg',
  // V4.11 CC0 1k PBR (Poly Haven asphalt_02) — ARM 팩(R=AO · G=Roughness · B=Metal)으로 텍스처 1장을 3역할에 쓴다
  asphalt: './assets/gfx_v411/asphalt_02_diff.webp', asphaltN: './assets/gfx_v411/asphalt_02_nor_gl.webp', asphaltArm: './assets/gfx_v411/asphalt_02_arm.webp',
  // V4.11 CC0 1k concrete (Poly Haven concrete_layers_02 → 터널·교각 벽 · concrete_wall_007 → 방음벽)
  // V4.12: 1K CC0 sets (Poly Haven) — rock cliffs/seaside/alpine outcrops, dry asphalt, 1K concrete (tunnel · sound barrier · marina walls)
  rockFace: './assets/gfx_v412/rock_face_03_diff.webp', rockFaceN: './assets/gfx_v412/rock_face_03_nor_gl.webp', rockFaceArm: './assets/gfx_v412/rock_face_03_arm.webp',
  seasideRock: './assets/gfx_v412/seaside_rock_diff.webp', seasideRockN: './assets/gfx_v412/seaside_rock_nor_gl.webp', seasideRockArm: './assets/gfx_v412/seaside_rock_arm.webp',
  rockWall: './assets/gfx_v412/rock_wall_02_diff.webp', rockWallN: './assets/gfx_v412/rock_wall_02_nor_gl.webp', rockWallArm: './assets/gfx_v412/rock_wall_02_arm.webp',
  aerialRocks: './assets/gfx_v412/aerial_rocks_02_diff.webp', aerialRocksN: './assets/gfx_v412/aerial_rocks_02_nor_gl.webp', aerialRocksArm: './assets/gfx_v412/aerial_rocks_02_arm.webp',
  asphalt04: './assets/gfx_v412/asphalt_04_diff.webp', asphalt04N: './assets/gfx_v412/asphalt_04_nor_gl.webp', asphalt04Arm: './assets/gfx_v412/asphalt_04_arm.webp',
  concreteLayers: './assets/gfx_v412/concrete_layers_02_diff.webp', concreteLayersN: './assets/gfx_v412/concrete_layers_02_nor_gl.webp', concreteLayersArm: './assets/gfx_v412/concrete_layers_02_arm.webp',
  concreteWall: './assets/gfx_v412/concrete_wall_007_diff.webp', concreteWallN: './assets/gfx_v412/concrete_wall_007_nor_gl.webp', concreteWallArm: './assets/gfx_v412/concrete_wall_007_arm.webp',
  // V4.0 Poly Haven CC0 PBR set — suite interior PBR (wood, marble, plaster, cedar)
  woodFloor: './assets/tex/wood_floor_diff.jpg', woodFloorN: './assets/tex/wood_floor_nor_gl.jpg', woodFloorR: './assets/tex/wood_floor_rough.jpg',
  marble: './assets/tex/marble_diff.jpg', marbleN: './assets/tex/marble_nor_gl.jpg', marbleR: './assets/tex/marble_rough.jpg',
  plaster: './assets/tex/plaster_diff.jpg', plasterN: './assets/tex/plaster_nor_gl.jpg', plasterR: './assets/tex/plaster_rough.jpg',
  cedar: './assets/tex/cedar_diff.jpg', cedarN: './assets/tex/cedar_nor_gl.jpg', cedarR: './assets/tex/cedar_rough.jpg',
};

const PH_HDRI = {
  alpine: './assets/hdri/alpine_sunset.hdr',
  coast: './assets/hdri/coast_sunset.hdr',
  city: './assets/hdri/city_night.hdr',
  // V4.11: Poly Haven CC0 1k "Shanghai Bund" night neon skyline + wet plaza — environment-map only for the Seoul rain-night preset
  seoul: './assets/gfx_v411/shanghai_bund_1k.hdr',
  // V4.12: Poly Haven CC0 1k "The Sky Is On Fire" — dramatic golden-hour coastal sky (sky dome + environment for coast sunset / sunset preset)
  golden: './assets/gfx_v412/the_sky_is_on_fire_1k.hdr',
};

// V3.3: 8 extra selectable player cars (vinish.dev Realistic Cars, CC BY 4.0) — NOT loaded at boot.
// Lazy-loaded on first garage selection via loadCarGltf(key) so the initial bundle stays <= 10 MB.
export const CAR_GLB = {
  boxy_off_roader: './assets/cars/boxy_off_roader.glb',
  electric_fastback: './assets/cars/electric_fastback.glb',
  grand_tourer: './assets/cars/grand_tourer.glb',
  k_ambulance: './assets/cars/k_ambulance.glb',
  k_delivery: './assets/cars/k_delivery.glb',
  k_delivery_flat: './assets/cars/k_delivery_flat.glb',
  k_firetruck: './assets/cars/k_firetruck.glb',
  k_garbage_truck: './assets/cars/k_garbage_truck.glb',
  k_hatchback_sports: './assets/cars/k_hatchback_sports.glb',
  k_police: './assets/cars/k_police.glb',
  k_race: './assets/cars/k_race.glb',
  k_race_future: './assets/cars/k_race_future.glb',
  k_sedan: './assets/cars/k_sedan.glb',
  k_sedan_sports: './assets/cars/k_sedan_sports.glb',
  k_suv: './assets/cars/k_suv.glb',
  k_suv_luxury: './assets/cars/k_suv_luxury.glb',
  k_taxi: './assets/cars/k_taxi.glb',
  k_tractor: './assets/cars/k_tractor.glb',
  k_truck: './assets/cars/k_truck.glb',
  k_truck_flat: './assets/cars/k_truck_flat.glb',
  k_van: './assets/cars/k_van.glb',
  luxury_limousine: './assets/cars/luxury_limousine.glb',
  lyricsz_jeep: './assets/cars/lyricsz_jeep.glb',
  mid_engine_supercar: './assets/cars/mid_engine_supercar.glb',
  muscle_coupe: './assets/cars/muscle_coupe.glb',
  rear_engine_sports_coupe: './assets/cars/rear_engine_sports_coupe.glb',
  redcar: './assets/cars/redcar.glb',
  retro_city_car: './assets/cars/retro_city_car.glb',
  rgs_ambulance: './assets/cars/rgs_ambulance.glb',
  rgs_bus: './assets/cars/rgs_bus.glb',
  rgs_firetruck: './assets/cars/rgs_firetruck.glb',
  rgs_hatchback: './assets/cars/rgs_hatchback.glb',
  rgs_limousine: './assets/cars/rgs_limousine.glb',
  rgs_monster_truck: './assets/cars/rgs_monster_truck.glb',
  rgs_muscle: './assets/cars/rgs_muscle.glb',
  rgs_pickup: './assets/cars/rgs_pickup.glb',
  rgs_sedan: './assets/cars/rgs_sedan.glb',
  rgs_sports: './assets/cars/rgs_sports.glb',
  rgs_suv: './assets/cars/rgs_suv.glb',
  rgs_truck: './assets/cars/rgs_truck.glb',
  rgs_van: './assets/cars/rgs_van.glb',
  // V4.1.4 Sketchfab CC BY 4.0 extras (48 cars)
  ferrari_288_gto: './assets/cars/ferrari_288_gto.glb',
  lamborghini_centenario: './assets/cars/lamborghini_centenario.glb',
  // V4.15 Sketchfab CC BY 4.0 full-3D-interior adds (52 cars)
  db11_gt: './assets/cars/db11_gt.glb',
  sturm_m8: './assets/cars/sturm_m8.glb',
  sturm_m5: './assets/cars/sturm_m5.glb',
  kaze_miata: './assets/cars/kaze_miata.glb',
};
// V3.4: mark every GPU resource that belongs to a shared source GLTF (geometry / material / textures).
// Car rigs clone meshes by reference, so disposeCarRig() must never free these — the cached source GLTF is
// reused for rebuilds, traffic and LRU-evicted reloads.
export function markGltfShared(gltf) {
  if (!gltf || !gltf.scene) return gltf;
  const seen = new Set();
  gltf.scene.traverse((o) => {
    if (o.geometry && !seen.has(o.geometry)) { seen.add(o.geometry); o.geometry.userData.shared = true; }
    const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
    for (const m of mats) {
      if (!m || seen.has(m)) continue;
      seen.add(m); m.userData.shared = true;
      for (const k in m) { const t = m[k]; if (t && t.isTexture && !seen.has(t)) { seen.add(t); t.userData.shared = true; } }
    }
  });
  return gltf;
}

// V3.4: lazy car GLB cache — main.js keeps an LRU of at most 8 and calls dropCarGltf(key) on eviction,
// so this cache stays in lock-step with the mounted LRU (no hidden references to disposed GLTFs).
const carGltfCache = {};
const carGltfPending = {};
let carGltfLoads = 0;
export function isCarGltfLoaded(key) { return !!carGltfCache[key]; }
export function dropCarGltf(key) {
  const g = carGltfCache[key] || null;
  delete carGltfCache[key];
  return g;
}
export function carGltfStats() {
  return { loads: carGltfLoads, cached: Object.keys(carGltfCache).length, pending: Object.keys(carGltfPending).length, cachedKeys: Object.keys(carGltfCache) };
}
export async function loadCarGltf(key) {
  if (carGltfCache[key]) return carGltfCache[key];
  if (carGltfPending[key]) return carGltfPending[key];
  const url = CAR_GLB[key];
  if (!url) throw new Error('unknown car glb: ' + key);
  const p = (async () => {
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    const gltf = await loader.loadAsync(assetUrl(url));
    markGltfShared(gltf);
    carGltfLoads++;
    carGltfCache[key] = gltf;
    if (carGltfPending[key] === p) delete carGltfPending[key];
    return gltf;
  })();
  carGltfPending[key] = p;
  try { return await p; } catch (e) { if (carGltfPending[key] === p) delete carGltfPending[key]; throw e; }
}

function normalizeProp(scene, targetHeight) {
  const box = new THREE.Box3().setFromObject(scene);
  const size = box.getSize(new THREE.Vector3());
  const scale = targetHeight / Math.max(0.0001, size.y);
  const outer = new THREE.Group();
  const inner = new THREE.Group();
  inner.scale.setScalar(scale);
  inner.position.y = -box.min.y * scale;
  inner.position.x = -(box.min.x + box.max.x) / 2 * scale;
  inner.position.z = -(box.min.z + box.max.z) / 2 * scale;
  inner.add(scene);
  outer.add(inner);
  outer.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });
  return outer;
}

// Poly Haven Street Lamp 02 is a *wall-mounted* bracket lantern: wall plate + scroll arm + lantern head.
// V3 placed the whole thing scaled to 6.4 m tall → the lantern floated with no pole (V3.1 bug report).
// V3.1 keeps only the lantern head (triangles z > 0.30 / y > 0.15 in model space), re-centred on its base,
// so it can sit on top of a proper cast-iron post built in world.js (makeStreetLamp).
function buildLanternFromPH(gltf) {
  const src = gltf.scene;
  src.updateMatrixWorld(true);
  const out = new THREE.Group();
  src.traverse((o) => {
    if (!o.isMesh) return;
    const geo = o.geometry;
    const pos = geo.attributes.position, idx = geo.index;
    if (!pos || !idx) return;
    const toRoot = new THREE.Matrix4().multiplyMatrices(src.matrixWorld.clone().invert(), o.matrixWorld);
    const v = new THREE.Vector3();
    const keepTri = [];
    const nTri = idx.count / 3;
    for (let t = 0; t < nTri; t++) {
      const ia = idx.getX(t * 3), ib = idx.getX(t * 3 + 1), ic = idx.getX(t * 3 + 2);
      let cz = 0, cy = 0;
      for (const ii of [ia, ib, ic]) { v.fromBufferAttribute(pos, ii).applyMatrix4(toRoot); cz += v.z / 3; cy += v.y / 3; }
      if (cz > 0.30 && cy > 0.15) keepTri.push(ia, ib, ic);
    }
    if (!keepTri.length) return;
    // compact geometry: keep only vertices referenced by the kept lantern triangles
    const map = new Map(); const used = [];
    for (const ii of keepTri) { if (!map.has(ii)) { map.set(ii, used.length); used.push(ii); } }
    const ng = new THREE.BufferGeometry();
    for (const [name, attr] of Object.entries(geo.attributes)) {
      const size = attr.itemSize;
      const arr = new Float32Array(used.length * size);
      // V3.2: V3.2 meshopt GLBs quantize positions/normals (normalized integer attributes) — read them
      // through the denormalising getters so the lantern geometry keeps real model-space units.
      const getters = [attr.getX && attr.getX.bind(attr), attr.getY && attr.getY.bind(attr), attr.getZ && attr.getZ.bind(attr), attr.getW && attr.getW.bind(attr)];
      for (let k = 0; k < used.length; k++) {
        for (let c = 0; c < size; c++) arr[k * size + c] = getters[c] ? getters[c](used[k]) : attr.array[used[k] * size + c];
      }
      ng.setAttribute(name, new THREE.BufferAttribute(arr, size));
    }
    ng.setIndex(keepTri.map((ii) => map.get(ii)));
    ng.computeBoundingBox(); ng.computeBoundingSphere();
    const m = new THREE.Mesh(ng, o.material);
    m.applyMatrix4(toRoot);
    m.castShadow = true; m.receiveShadow = false;
    out.add(m);
  });
  // V3.3: bake each mesh transform (toRoot — rotation/scale/translation) into its geometry FIRST, so the
  // bounding box is in the lantern group's own space. V3.2 translated the still-rotated geometry by
  // group-space offsets, which left the lantern head shifted off the pole (X/Z off-centre, Y gap).
  out.updateMatrixWorld(true);
  for (const m of out.children) {
    m.updateMatrix();
    m.geometry.applyMatrix4(m.matrix);
    m.position.set(0, 0, 0); m.quaternion.identity(); m.scale.set(1, 1, 1);
    m.updateMatrix();
  }
  out.updateMatrixWorld(true);
  const box = new THREE.Box3();
  for (const m of out.children) { m.geometry.computeBoundingBox(); box.union(m.geometry.boundingBox.clone()); }
  const cx = (box.min.x + box.max.x) / 2, cz = (box.min.z + box.max.z) / 2;
  for (const m of out.children) { m.geometry.translate(-cx, -box.min.y, -cz); m.geometry.computeBoundingBox(); m.geometry.computeBoundingSphere(); }
  out.userData.size = box.getSize(new THREE.Vector3()).toArray().map((x) => +x.toFixed(3));
  out.userData.height = +(box.max.y - box.min.y).toFixed(3);
  // recentred lantern bbox in its own space: centre X=0, min Y=0, centre Z=0 (verified by functest)
  out.userData.centered = { x: 0, y: 0, z: 0 };
  return out;
}

export async function loadAssets() {
  const gltf = new GLTFLoader();
  gltf.setMeshoptDecoder(MeshoptDecoder);
  const tex = new THREE.TextureLoader();
  const rgbe = new RGBELoader();

  const L = (u) => gltf.loadAsync(assetUrl(u));
  const T = (u) => tex.loadAsync(assetUrl(u));
  const tasks = {
    playerCar: L(ASSET_FILES.playerCar),
    truck: L(ASSET_FILES.truck),
    sprigA: T(ASSET_FILES.sprigA), sprigASnow: T(ASSET_FILES.sprigASnow),
    sprigB: T(ASSET_FILES.sprigB), sprigBSnow: T(ASSET_FILES.sprigBSnow),
    pineA: T(ASSET_FILES.pineA), pineASnow: T(ASSET_FILES.pineASnow), pineB: T(ASSET_FILES.pineB), pineBSnow: T(ASSET_FILES.pineBSnow),
    jacA: T(ASSET_FILES.jacA), jacC: T(ASSET_FILES.jacC),
    bark: T(ASSET_FILES.bark),
    emblem: T(ASSET_FILES.emblem), emblemMetal: T(ASSET_FILES.emblemMetal),
  };
  for (const [k, u] of Object.entries(TRAFFIC_CARS)) tasks['car_' + k] = L(u);
  for (const [k, u] of Object.entries(PH_TEX)) tasks['tex_' + k] = T(u);
  for (const [k, u] of Object.entries(PH_HDRI)) tasks['hdri_' + k] = rgbe.loadAsync(assetUrl(u));
  for (const [k, [u]] of Object.entries(PH_PROPS)) tasks['ph_' + k] = L(u);

  const keys = Object.keys(tasks);
  const vals = await Promise.all(keys.map((k) => tasks[k]));
  const res = {};
  keys.forEach((k, i) => { res[k] = vals[i]; });

  for (const t of [res.sprigA, res.sprigASnow, res.sprigB, res.sprigBSnow, res.pineA, res.pineASnow, res.pineB, res.pineBSnow, res.jacA, res.jacC]) {
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  }
  res.bark.colorSpace = THREE.SRGBColorSpace; res.bark.wrapS = res.bark.wrapT = THREE.RepeatWrapping; res.bark.anisotropy = 4;

  res.emblem.colorSpace = THREE.SRGBColorSpace; res.emblem.anisotropy = 8; res.emblem.wrapS = res.emblem.wrapT = THREE.ClampToEdgeWrapping;
  res.emblemMetal.anisotropy = 4; res.emblemMetal.wrapS = res.emblemMetal.wrapT = THREE.ClampToEdgeWrapping;

  const texOut = {};
  for (const k of Object.keys(PH_TEX)) {
    const t = res['tex_' + k];
    // albedo maps are sRGB; normal / roughness / AO / ARM data maps stay linear (V4.11: Arm = Poly Haven ARM pack)
    if (!/(N|R|Rough|Ao|Arm)$/.test(k)) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = /^(asphalt|rockFace|seasideRock)/.test(k) ? 8 : 4;
    if (k === 'asphaltAo' || /Arm$/.test(k)) t.channel = 0;
    texOut[k] = t;
  }
  const hdri = {};
  for (const k of Object.keys(PH_HDRI)) {
    const t = res['hdri_' + k];
    t.mapping = THREE.EquirectangularReflectionMapping;
    hdri[k] = t;
  }
  const props = {};
  for (const [k, [, h]] of Object.entries(PH_PROPS)) props[k] = normalizeProp(res['ph_' + k].scene, h);

  const lantern = buildLanternFromPH(res.ph_streetLamp);

  // V3.4: everything loaded once at boot is shared across every car rig / world chunk → protect from disposal
  for (const k of ['playerCar', 'truck', 'car_sedan', 'car_sport', 'car_suv', 'car_hatch']) markGltfShared(res[k]);
  for (const k of ['sprigA', 'sprigASnow', 'sprigB', 'sprigBSnow', 'pineA', 'pineASnow', 'pineB', 'pineBSnow', 'jacA', 'jacC', 'bark', 'emblem', 'emblemMetal']) res[k].userData.shared = true;
  for (const t of Object.values(texOut)) t.userData.shared = true;
  for (const t of Object.values(hdri)) t.userData.shared = true;

  const traffic = {
    sedan: res.car_sedan, sport: res.car_sport, suv: res.car_suv, hatch: res.car_hatch,
    truckGltf: res.truck,
  };

  return {
    playerCar: res.playerCar, truck: res.truck,
    sprigA: res.sprigA, sprigASnow: res.sprigASnow, sprigB: res.sprigB, sprigBSnow: res.sprigBSnow, bark: res.bark,
    veg: { pineA: res.pineA, pineASnow: res.pineASnow, pineB: res.pineB, pineBSnow: res.pineBSnow, jacA: res.jacA, jacC: res.jacC },
    emblem: res.emblem, emblemMetal: res.emblemMetal,
    traffic, tex: texOut, hdri, lantern,
    streetLamp: props.streetLamp, picnicTable: props.picnicTable, bench: props.bench, barrier: props.barrier,
  };
}

// ------------------------------------------------------------------ V4.2.0 non-car Poly Haven CC0 props (lazy, cached)
// 16 GLBs in ./assets/noncar/ (14.34 MB, Poly Haven CC0 1.0) — never part of the boot bundle: each one is
// fetched the first time its key is requested (street / interior / circuit / nature dressing).
// The builder already normalised them to real metres with a bottom-centre pivot, so targetHeight = measured H → scale 1.
export const NONCAR_GLB = {
  street_lamp: ['./assets/noncar/street_lamp.glb', 3.87],
  fire_hydrant: ['./assets/noncar/fire_hydrant.glb', 0.80],
  trash_can: ['./assets/noncar/trash_can.glb', 0.91],
  park_bench: ['./assets/noncar/park_bench.glb', 0.89],
  planter_box: ['./assets/noncar/planter_box.glb', 0.45],
  sofa: ['./assets/noncar/sofa.glb', 0.71],
  lounge_chair: ['./assets/noncar/lounge_chair.glb', 1.17],
  coffee_table: ['./assets/noncar/coffee_table.glb', 0.49],
  pendant_lamp: ['./assets/noncar/pendant_lamp.glb', 0.95],
  industrial_pendant: ['./assets/noncar/industrial_pendant.glb', 1.35],
  potted_plant_large: ['./assets/noncar/potted_plant_large.glb', 1.34],
  fir_sapling: ['./assets/noncar/fir_sapling.glb', 1.30],
  boulder: ['./assets/noncar/boulder.glb', 1.00],
  rock_face: ['./assets/noncar/rock_face.glb', 3.56],
  cliff: ['./assets/noncar/cliff.glb', 4.96],
  tyre_stack: ['./assets/noncar/tyre_stack.glb', 0.61],
};
export const NONCAR_KEYS = Object.keys(NONCAR_GLB);
// measured GLB sizes (KB) for the load stats
export const NONCAR_KB = {
  street_lamp: 562, fire_hydrant: 1111, trash_can: 1346, park_bench: 573, planter_box: 682, sofa: 310,
  lounge_chair: 570, coffee_table: 355, pendant_lamp: 255, industrial_pendant: 910,
  potted_plant_large: 1406, fir_sapling: 3235, boulder: 964, rock_face: 856, cliff: 865, tyre_stack: 685,
};
const noncarCache = {};
const noncarPending = {};
let noncarLoads = 0;
let noncarBytes = 0;
export function noncarStats() {
  return { keys: NONCAR_KEYS.length, loaded: Object.keys(noncarCache).length, loads: noncarLoads, bytes: noncarBytes, pending: Object.keys(noncarPending).length };
}
export function isNoncarLoaded(key) { return !!noncarCache[key]; }
// returns the cached normalised THREE.Group (bottom-centre pivot, castShadow on meshes, userData.shared) — CLONE before placing
export async function loadNoncarGltf(key) {
  if (noncarCache[key]) return noncarCache[key];
  if (noncarPending[key]) return noncarPending[key];
  const entry = NONCAR_GLB[key];
  if (!entry) throw new Error('unknown noncar glb: ' + key);
  const [url, h] = entry;
  const p = (async () => {
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    const gltf = await loader.loadAsync(assetUrl(url));
    markGltfShared(gltf);
    const grp = normalizeProp(gltf.scene, h);
    grp.name = 'noncar:' + key;
    grp.userData.noncarKey = key;
    grp.traverse((o) => { o.userData.shared = true; });
    noncarLoads++; noncarBytes += (NONCAR_KB[key] || 0) * 1024; noncarCache[key] = grp;
    if (noncarPending[key] === p) delete noncarPending[key];
    return grp;
  })();
  noncarPending[key] = p;
  try { return await p; } catch (e) { if (noncarPending[key] === p) delete noncarPending[key]; throw e; }
}
// clone a loaded prop for placement (geometry / material / texture stay shared)
export function cloneNoncar(key) {
  const src = noncarCache[key];
  if (!src) return null;
  const c = src.clone(true);
  c.traverse((o) => { o.userData.shared = true; });
  return c;
}
