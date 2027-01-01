// V4.17 — 전 권역(나머지 29 km) 실사 GLB 월드 키트
//  · 권역별 GLB 템플릿(신규 Sketchfab CC BY 4.0 18종 + 기존 hero_seoul 재사용 + noncar 감면 암석)을 지연 로드
//  · 400 m 청크 단위로 InstancedMesh 버킷 구성(같은 템플릿·재질 = 드로우콜 1) · 활성 창(±2청크) 밖은 dispose
//  · 알파인/휴게소: 샬레·통나무 산장(주택 36채 외관 교체) + 소나무·전나무 + 실사 암석
//  · 해안: 야자 2종 + 바위/절벽 암석 + 등대 GLB(랜드마크 52)
//  · 터널·고속 접근: 소나무·전나무 + 8 m 가로등 + 속도 표지
//  · 도심(히어로 1 km 제외 5.2 km): 실제 GLB 점포 7종 · 중층 주거 · 스카이스크래퍼 · 가로등 · 가로 프롭
//  · 주택 실내(properties.js): 침대 2종 · 주방 3종 · 욕실 GLB 배치 (v417FurnReady / v417PlaceFurniture)
// 모든 오브젝트는 worldContent 아래 절대 좌표(플로팅 오리진 규약). 물리 콜라이더·도로 리본·지형 높이는 불변.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { MeshoptDecoder } from '../vendor/meshopt_decoder.module.js';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';
// V4.20: core ↔ HD pack seam (web = identity / native = PAD · CDN base). See src/asset_loader.js
import { assetUrl } from './asset_loader.js';

export const V417_KIT_VERSION = '4.19.0';
const CHUNK = 400, NCH = 75, L = 30000;
const ACTIVE_RADIUS = 2;

const lerp = (a, b, t) => a + (b - a) * t;
function rngOf(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

// ------------------------------------------------------------------ templates
// fitH: 목표 높이(m) 로 정규화(기존 hero_seoul GLB 재사용) · normMax: 원본 최대 변을 이 값(m)으로 정규화(noncar 암석)
// shadow: 청크 그림자 패스 캐스터 여부
const TPL_DEFS = {
  // 신규 V4.17 (이미 정규화되어 있음)
  chalet_a: { url: './assets/v417/chalet_a.glb', shadow: true },
  chalet_b: { url: './assets/v417/chalet_b.glb', shadow: true },
  lighthouse_a: { url: './assets/v417/lighthouse_a.glb', shadow: true },
  lighthouse_b: { url: './assets/v417/lighthouse_b.glb', shadow: false },
  pine: { url: './assets/v417/pine.glb', shadow: true },
  spruce: { url: './assets/v417/spruce.glb', shadow: true },
  palm_a: { url: './assets/v417/palm_a.glb', shadow: true },
  palm_b: { url: './assets/v417/palm_b.glb', shadow: true },
  bed_a: { url: './assets/v417/bed_a.glb' }, bed_b: { url: './assets/v417/bed_b.glb' },
  kitchen_a: { url: './assets/v417/kitchen_a.glb' }, kitchen_b: { url: './assets/v417/kitchen_b.glb' }, kitchen_c: { url: './assets/v417/kitchen_c.glb' },
  bath_toilet: { url: './assets/v417/bath_toilet.glb' }, bath_vanity: { url: './assets/v417/bath_vanity.glb' },
  bath_tub: { url: './assets/v417/bath_tub.glb' }, bath_tub2: { url: './assets/v417/bath_tub2.glb' }, bath_set: { url: './assets/v417/bath_set.glb' },
  rock_boulder: { url: './assets/v417/rock_boulder.glb', normMax: 1.2, shadow: false },
  rock_face: { url: './assets/v417/rock_face.glb', normMax: 3.6, shadow: false },
  rock_cliff: { url: './assets/v417/rock_cliff.glb', normMax: 5.0, shadow: false },
  // 기존 hero_seoul GLB 재사용 (fitH 로 정규화) — 히어로 1km 밖 도심·고속·해안으로 복제
  korean_shop: { url: './assets/hero_seoul/korean_shop.glb', fitH: 4.0, shadow: true },
  asian_shop_1: { url: './assets/hero_seoul/asian_shop_1.glb', fitH: 3.8, shadow: true },
  asian_shop_2: { url: './assets/hero_seoul/asian_shop_2.glb', fitH: 3.9, shadow: true },
  asian_shop_4: { url: './assets/hero_seoul/asian_shop_4.glb', fitH: 3.8, shadow: true },
  asian_shop_6: { url: './assets/hero_seoul/asian_shop_6.glb', fitH: 10.2, shadow: true },
  asian_shop_11: { url: './assets/hero_seoul/asian_shop_11.glb', fitH: 7.4, shadow: true },
  samhui_restaurant: { url: './assets/hero_seoul/samhui_restaurant.glb', fitH: 9.2, shadow: true },
  random_street: { url: './assets/hero_seoul/random_street.glb', fitH: 15.5, shadow: false },
  modern_residential: { url: './assets/hero_seoul/modern_residential.glb', fitH: 20.0, shadow: false },
  skyscraper: { url: './assets/hero_seoul/skyscraper.glb', fitH: 72.0, sxz: 2.35, shadow: false },
  street_lamp_01: { url: './assets/hero_seoul/street_lamp_01.glb', fitH: 8.0, shadow: false },
  utility_box_01: { url: './assets/hero_seoul/utility_box_01.glb', fitH: 1.12, shadow: false },
  metal_trash_can: { url: './assets/hero_seoul/metal_trash_can.glb', fitH: 0.95, shadow: false },
  no_parking_sign: { url: './assets/hero_seoul/no_parking_sign.glb', fitH: 0.95, shadow: false },
  road_sign_speed60: { url: './assets/hero_seoul/road_sign_speed60.glb', fitH: 2.6, shadow: false },
};

const ZONE_TPLS = {
  alpine: ['chalet_a', 'chalet_b', 'pine', 'spruce', 'rock_boulder', 'rock_face'],
  rest: ['chalet_a', 'chalet_b', 'pine', 'spruce', 'rock_boulder', 'rock_face'],
  tunnel: ['pine', 'spruce', 'street_lamp_01', 'road_sign_speed60'],
  coast: ['palm_a', 'palm_b', 'rock_boulder', 'rock_face', 'rock_cliff', 'lighthouse_a'],
  city: ['korean_shop', 'asian_shop_1', 'asian_shop_2', 'asian_shop_4', 'asian_shop_6', 'asian_shop_11', 'samhui_restaurant', 'random_street',
    'street_lamp_01', 'utility_box_01', 'metal_trash_can', 'no_parking_sign'],
};
const ZONE_RANGES = [
  ['alpine', 0, 6800], ['rest', 6800, 11200], ['tunnel', 11200, 16000], ['coast', 16000, 23600], ['city', 23600, 30000],
];
const FURN_TPLS = ['bed_a', 'bed_b', 'kitchen_a', 'kitchen_b', 'kitchen_c', 'bath_toilet', 'bath_vanity', 'bath_tub', 'bath_set'];

function zoneOfS(s) {
  const ss = ((s % L) + L) % L;
  for (const [z, a, b] of ZONE_RANGES) if (ss >= a && ss < b) return z;
  return 'city';
}
function chunkZone(ci) { return zoneOfS(ci * CHUNK + CHUNK / 2); }

// ------------------------------------------------------------------ module-level template store + loader
const TEMPLATES = {};   // name -> { parts:[{geo,mat}], size:Vector3, def }
const TPL_STATUS = {};  // name -> 'loading' | 'ok' | 'fail'
const _loader = new GLTFLoader();
_loader.setMeshoptDecoder(MeshoptDecoder);
const FURN = { ready: false, loading: null };

function sanitizeTemplateMat(src, name, cache) {
  if (!src) return null;
  if (Array.isArray(src)) src = src[0];
  if (cache.has(src.uuid)) return cache.get(src.uuid);
  const m = src.clone();
  if (m.transmission !== undefined && m.transmission > 0) { m.transmission = 0; m.transparent = true; m.opacity = 0.5; m.roughness = Math.min(m.roughness, 0.15); }
  m.envMapIntensity = 0.42;
  if (m.side !== undefined && name !== 'spruce' && name !== 'pine' && name !== 'palm_a' && name !== 'palm_b') m.side = THREE.FrontSide;
  m.fog = true;
  // hero_seoul GLB 들은 히어로 1 km 밖(일반 낮/노을/야간)에서도 같은 톤이 나도록 동일 보정을 재사용
  if (name === 'skyscraper') {
    if (m.map) m.color.setRGB(0.070, 0.105, 0.245);
    if (m.metalness !== undefined) m.metalness = Math.min(m.metalness, 0.22);
    if (m.roughness !== undefined) m.roughness = Math.max(0.45, Math.min(m.roughness, 0.62));
    if (m.emissiveIntensity !== undefined) m.emissiveIntensity = Math.min(m.emissiveIntensity || 1, 0.55);
    m.envMapIntensity = 0.42;
  } else if (name === 'modern_residential') {
    if (m.map) m.color.multiply(new THREE.Color(0.92, 0.94, 1.0));
    if (m.emissiveIntensity !== undefined && m.emissiveIntensity > 0.01) m.emissiveIntensity = Math.min(m.emissiveIntensity, 0.8);
  } else if (name === 'samhui_restaurant') {
    if (m.map && !m.emissiveMap) m.color.multiplyScalar(0.86);
    if (m.emissiveIntensity !== undefined) m.emissiveIntensity = Math.min(m.emissiveIntensity || 1, 1.05);
  } else if (name === 'korean_shop' || name.startsWith('asian_shop') || name === 'random_street') {
    if (m.map) m.color.multiply(new THREE.Color(0.86, 0.88, 0.94));
  }
  if (m.map) m.map.anisotropy = 4;
  m.name = name + ':' + (src.name || 'mat');
  cache.set(src.uuid, m);
  return m;
}

function bakeTemplate(name, gltf) {
  const def = TPL_DEFS[name];
  const root = gltf.scene; root.updateMatrixWorld(true);
  const cache = new Map();
  const byMat = new Map();
  root.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    const srcMat = Array.isArray(o.material) ? o.material[0] : o.material;
    if (!srcMat) return;
    const mat = sanitizeTemplateMat(srcMat, name, cache);
    let g = o.geometry.clone();
    g.applyMatrix4(o.matrixWorld);
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (g.index) g = g.toNonIndexed();
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (!byMat.has(mat.uuid)) byMat.set(mat.uuid, { mat, list: [] });
    byMat.get(mat.uuid).list.push(g);
  });
  const parts = [];
  const box = new THREE.Box3();
  for (const { mat, list } of byMat.values()) {
    let geo;
    try { geo = list.length === 1 ? list[0] : mergeGeometries(list, false); } catch (e) { geo = list[0]; }
    if (!geo) continue;
    geo.computeBoundingBox(); box.union(geo.boundingBox);
    parts.push({ geo, mat });
  }
  if (!parts.length) throw new Error('empty template ' + name);
  const size = new THREE.Vector3(); box.getSize(size);
  const center = new THREE.Vector3(); box.getCenter(center);
  // normalize: x/z centre, min-Y -> 0, scale to target
  let s = 1, sxz = 1;
  if (def.fitH) s = def.fitH / Math.max(1e-4, size.y);
  else if (def.normMax) s = def.normMax / Math.max(1e-4, Math.max(size.x, size.y, size.z));
  if (def.sxz) sxz = def.sxz;
  for (const p of parts) {
    p.geo.translate(-center.x, -box.min.y, -center.z);
    if (s !== 1 || sxz !== 1) p.geo.scale(s * sxz, s, s * sxz);   // skyscraper: fitH height × sxz wider footprint (hero convention)
    p.geo.computeBoundingSphere();
  }
  const finalSize = new THREE.Vector3(size.x * s * sxz, size.y * s, size.z * s * sxz);
  TEMPLATES[name] = { parts, size: finalSize, def };
  return TEMPLATES[name];
}

const TPL_PROMISES = {};
function loadTemplate(name) {
  if (TEMPLATES[name]) return Promise.resolve(TEMPLATES[name]);
  if (TPL_PROMISES[name]) return TPL_PROMISES[name];
  const def = TPL_DEFS[name];
  if (!def) return Promise.resolve(null);
  TPL_STATUS[name] = 'loading';
  TPL_PROMISES[name] = _loader.loadAsync(assetUrl(def.url)).then((gltf) => {
    bakeTemplate(name, gltf);
    TPL_STATUS[name] = 'ok';
    return TEMPLATES[name];
  }).catch((e) => {
    TPL_STATUS[name] = 'fail';
    console.warn('[v417] template load fail', name, e && e.message);
    return null;
  });
  return TPL_PROMISES[name];
}

function loadZone(zone) {
  const list = ZONE_TPLS[zone] || [];
  return Promise.all(list.map((n) => loadTemplate(n)));
}
function loadInterior() {
  if (FURN.ready) return Promise.resolve(true);
  if (FURN.loading) return FURN.loading;
  FURN.loading = Promise.all(FURN_TPLS.map((n) => loadTemplate(n))).then((r) => {
    FURN.ready = r.every((x) => !!x);
    return FURN.ready;
  });
  return FURN.loading;
}
export function v417FurnReady() { return FURN.ready; }
export function v417FurnSize(id) { const t = TEMPLATES[id]; return t ? t.size.clone() : null; }
export function v417PlaceFurniture(group, id, opts = {}) {
  const T = TEMPLATES[id];
  if (!T) return null;
  const g = new THREE.Group(); g.name = 'v417_furn_' + id;
  for (const p of T.parts) {
    const m = new THREE.Mesh(p.geo, p.mat);
    m.castShadow = false; m.receiveShadow = false; m.frustumCulled = false;
    g.add(m);
  }
  g.position.set(opts.x || 0, opts.y || 0, opts.z || 0);
  g.rotation.y = opts.yaw || 0;
  g.scale.setScalar(opts.sc || 1);
  group.add(g);
  return g;
}

// ------------------------------------------------------------------ kit instance
export function createWorldKit(ctx) {
  const { worldContent, track, world, properties, state, camera } = ctx;
  const root = new THREE.Group(); root.name = 'v417Kit';
  worldContent.add(root);
  let enabled = true;
  const stats = { builds: 0, disposes: 0, buckets: 0, instances: 0, tris: 0, byZone: {}, fallbacks: 0, lastBuildMs: 0 };
  const zoneLoaded = {};
  const zoneLoading = {};
  const _f = {};

  function frame(s) { return track.sample(((s % L) + L) % L, _f); }
  function faceYaw(f, side) { return Math.atan2(-side * f.rx, -side * f.rz); }
  function isHeroS(s) { return s >= 23800 && s < 24800; }

  // ---- reservation helpers (civic · landmarks · fuel · v46/v48 venues · city property fronts)
  const RES_LISTS = () => [world.civicSlots, world.landmarks, world.fuelSlots, world.v46VenueSlots, world.v48Slots].filter(Boolean);
  function nearReserved(s, side, latAbs, margin = 2.5) {
    for (const list of RES_LISTS()) {
      for (const c of list) {
        if (c.side != null && c.side !== side) continue;
        let ds = s - c.s; if (ds > L / 2) ds -= L; if (ds < -L / 2) ds += L;
        const half = (c.len || 14) / 2 + margin;
        if (Math.abs(ds) > half) continue;
        const lf = Math.abs(c.latFront != null ? c.latFront : 13.15);
        const dep = c.depth != null ? c.depth : 12;
        if (latAbs > lf - margin && latAbs < lf + dep + margin) return true;
      }
    }
    return false;
  }
  function cityFrontReserved(ci, side, s0, s1, margin = 2) {
    const res = world.propertyReservations || [];
    for (const r of res) {
      if (r.ci !== ci || r.side !== side) continue;
      if (s1 > r.s - (r.len || 8) / 2 - margin && s0 < r.s + (r.len || 8) / 2 + margin) return true;
    }
    // v49 franshise / v410 underground etc. — collider check covers the rest; explicit venue lists checked in nearReserved
    return false;
  }

  // ------------------------------------------------------------------ placement generation (deterministic per chunk)
  function genChunk(ci) {
    const zone = chunkZone(ci);
    const s0 = ci * CHUNK, s1 = s0 + CHUNK;
    const out = [];
    const propList = (properties && properties.list) || [];

    if (zone === 'alpine' || zone === 'rest') {
      // 1) property exteriors -> real GLB chalet / log hut (same footprint, pad, yaw as the V4.0 box house)
      for (const p of propList) {
        if (p.ci !== ci || p.tunnelWall) continue;
        if (p.biome !== 'alpine' && p.biome !== 'rest') continue;
        const tpl = p.template === 'chalet' ? 'chalet_a' : 'chalet_b';
        const T = TEMPLATES[tpl]; if (!T) continue;
        const sc = Math.min((p.w || 9.6) / T.size.x, (p.d || 7.6) / T.size.z);
        const lat = p.centerLat != null ? p.centerLat : p.side * (Math.abs(p.latFront) + p.d / 2);
        const f = frame(p.s);
        const y = (p.yPad != null ? p.yPad : world.groundY(p.s, lat)) + 0.02;
        out.push({ tpl, s: p.s, lat, x: f.px + f.rx * lat, y, z: f.pz + f.rz * lat, yaw: f.yaw - p.side * Math.PI / 2, sc, tag: 'prop' });
      }
      // 2) conifers (real pine & spruce GLB) — replaces the procedural card forest
      const rnd = rngOf(41711 + ci * 977);
      for (let ss = s0 + 3; ss < s1; ss += 11) {
        for (const side of [-1, 1]) {
          if (rnd() > 0.62) continue;
          const s = ss + rnd() * 10;
          let d = 12.5 + rnd() * 27;
          if (zone === 'rest' && side > 0 && world.inParkRange(s, 30)) d = Math.max(d, 34 + rnd() * 10);
          if (nearReserved(s, side, d, 2.5)) continue;
          if (world.collide(s, side * d, 1.5, 1.5)) continue;
          const tpl = rnd() < 0.55 ? 'pine' : 'spruce';
          const sc = tpl === 'pine' ? 0.72 + rnd() * 0.55 : 0.82 + rnd() * 0.5;
          const f = frame(s);
          const lat = side * d;
          const y = world.groundY(s, d) - 0.12;
          out.push({ tpl, s, lat, x: f.px + f.rx * lat, y, z: f.pz + f.rz * lat, yaw: rnd() * 6.283, sc, tag: 'tree' });
        }
      }
      // 3) real rock outcrops (decimated noncar boulder / rock_face GLB)
      for (let s = s0 + 8; s < s1 - 4; s += 58) {
        for (const side of [-1, 1]) {
          if (rnd() > 0.55) continue;
          const s2 = s + rnd() * 30, d = 13.5 + rnd() * 15, lat = side * d;
          if (nearReserved(s2, side, d, 2.5) || world.collide(s2, lat, 2.4, 2.4)) continue;
          const tpl = rnd() < 0.65 ? 'rock_face' : 'rock_boulder';
          const sc = tpl === 'rock_face' ? 0.75 + rnd() * 1.0 : 1.1 + rnd() * 1.6;
          const f = frame(s2);
          out.push({ tpl, s: s2, lat, x: f.px + f.rx * lat, y: world.groundY(s2, d) - 0.18, z: f.pz + f.rz * lat, yaw: rnd() * 6.283, sc, tag: 'rock' });
        }
      }
    } else if (zone === 'tunnel') {
      // tunnel bore chunks 30–35 keep the procedural bore shell; highway approaches get real pines + lamps + speed signs
      if (ci >= 30 && ci <= 35) return out;
      const rnd = rngOf(41723 + ci * 433);
      const tH = (s, d) => world.terrainHeight(s, d, 0.45);
      for (let ss = s0 + 2; ss < s1; ss += 14) {
        for (const side of [-1, 1]) {
          if (rnd() > 0.52) continue;
          const s = ss + rnd() * 12, d = 12.5 + rnd() * 22, lat = side * d;
          if (nearReserved(s, side, d, 3)) continue;
          if (world.collide(s, lat, 1.6, 1.6)) continue;
          const tpl = rnd() < 0.55 ? 'pine' : 'spruce';
          const f = frame(s);
          out.push({ tpl, s, lat, x: f.px + f.rx * lat, y: tH(s, d) - 0.14, z: f.pz + f.rz * lat, yaw: rnd() * 6.283, sc: 0.72 + rnd() * 0.5, tag: 'tree' });
        }
      }
      for (let s = s0 + 24, k = 0; s < s1 - 8; s += 64, k++) {
        const side = k % 2 ? 1 : -1, lat = side * 8.6;
        if (nearReserved(s, side, 8.6, 2) || world.collide(s, lat, 0.5, 0.5)) continue;
        const f = frame(s);
        out.push({ tpl: 'street_lamp_01', s, lat, x: f.px + f.rx * lat, y: 0.02, z: f.pz + f.rz * lat, yaw: faceYaw(f, side), sc: 1, tag: 'lamp' });
      }
      for (let s = s0 + 88, k = 0; s < s1 - 20; s += 176, k++) {
        const side = k % 2 ? -1 : 1, lat = side * 9.4;
        if (nearReserved(s, side, 9.4, 2) || world.collide(s, lat, 0.5, 0.5)) continue;
        const f = frame(s);
        const yaw = Math.atan2(-f.tx, -f.tz);   // face oncoming traffic
        out.push({ tpl: 'road_sign_speed60', s, lat, x: f.px + f.rx * lat, y: 0.02, z: f.pz + f.rz * lat, yaw, sc: 1, tag: 'sign' });
      }
    } else if (zone === 'coast') {
      const rnd = rngOf(41733 + ci * 811);
      // 1) real palms (2 species) along both shoulders
      for (let ss = s0 + 4; ss < s1; ss += 34) {
        for (const side of [-1, 1]) {
          if (rnd() > 0.56) continue;
          const s = ss + rnd() * 30;
          const d = side > 0 ? 8.9 + rnd() * 2.0 : 9.3 + rnd() * 2.8;
          if (nearReserved(s, side, d, 3)) continue;
          if (world.collide(s, side * d, 1.2, 1.2)) continue;
          const tpl = rnd() < 0.5 ? 'palm_a' : 'palm_b';
          const f = frame(s); const lat = side * d;
          out.push({ tpl, s, lat, x: f.px + f.rx * lat, y: world.groundY(s, lat) - 0.08, z: f.pz + f.rz * lat, yaw: rnd() * 6.283, sc: 0.78 + rnd() * 0.35, tag: 'palm' });
        }
      }
      // 2) shoulder boulders (right, sea side) — decimated noncar boulder GLB
      for (let s = s0 + 10; s < s1 - 4; s += 36) {
        if (rnd() > 0.8) continue;
        const s2 = s + rnd() * 20, d = 9.4 + rnd() * 2.2, lat = d;
        if (nearReserved(s2, 1, d, 3)) continue;
        const f = frame(s2);
        out.push({ tpl: 'rock_boulder', s: s2, lat, x: f.px + f.rx * lat, y: world.groundY(s2, lat) - 0.2, z: f.pz + f.rz * lat, yaw: rnd() * 6.283, sc: 1.5 + rnd() * 2.3, tag: 'rock' });
      }
      // 3) cliff-base rocks (left, landward cliff foot)
      for (let s = s0 + 14; s < s1 - 6; s += 54) {
        if (rnd() > 0.85) continue;
        const s2 = s + rnd() * 24, d = 8.7 + rnd() * 1.7, lat = -d;
        if (nearReserved(s2, -1, d, 3)) continue;
        const tpl = rnd() < 0.55 ? 'rock_cliff' : 'rock_face';
        if (world.collide(s2, lat, 1.2, 1.2)) continue;
        const f = frame(s2);
        out.push({ tpl, s: s2, lat, x: f.px + f.rx * lat, y: world.groundY(s2, lat) - 0.35, z: f.pz + f.rz * lat, yaw: faceYaw(f, -1) + (rnd() - 0.5) * 0.8, sc: 0.7 + rnd() * 0.9, tag: 'cliff' });
      }
      // 4) lighthouse GLB on the existing landmark pedestal (procedural tower skipped in world.js)
      const lm = (world.landmarks || []).find((x) => x.kind === 'lighthouse' && x.ci === ci);
      if (lm) {
        const f = frame(lm.s);
        const lf = lm.latFront, dep = lm.depth, len = lm.len;
        const cx = lm.side * (Math.abs(lf) + dep / 2);
        let hi = 0;
        for (const ds of [-len / 2, 0, len / 2]) for (const k of [1, dep / 2, dep]) hi = Math.max(hi, world.groundY(lm.s + ds, lm.side * (Math.abs(lf) + k)));
        const baseY = Math.max(hi, 0.15);
        out.push({ tpl: 'lighthouse_a', s: lm.s, lat: cx, x: f.px + f.rx * cx, y: baseY + 2.25, z: f.pz + f.rz * cx, yaw: f.yaw, sc: 0.96, tag: 'lighthouse' });
      }
    } else if (zone === 'city') {
      // hero 1 km (23800–24800) is handled by hero_seoul.js; kit covers chunk 59's first half + chunks 62–74
      const segs = [];
      if (ci === 59) segs.push([23600, 23800]);
      else if (ci >= 62) segs.push([s0, s1]);
      if (!segs.length) return out;
      const rnd = rngOf(41755 + ci * 733);
      // 1) real GLB shopfront wall along both sides of the road — V4.18: korean_shop(담미안경) repeated 25 % → 8 % (1/12),
      //    6 different shopfront GLBs + slight yaw jitter so the strip no longer reads as one booth repeated forever
      const pattern = ['samhui_restaurant', 'asian_shop_1', 'random_street', 'samhui_restaurant', 'asian_shop_4', 'korean_shop', 'samhui_restaurant', 'asian_shop_11', 'random_street', 'asian_shop_2'];
      for (const side of [-1, 1]) {
        let pi = (ci * 3 + (side > 0 ? 0 : 4)) % pattern.length;
        for (const [a, b] of segs) {
          let s = a + 6 + (side > 0 ? 0 : 7) + rnd() * 5;
          let guard = 0;
          while (s < b - 8 && guard++ < 160) {
            const tpl = pattern[pi++ % pattern.length];
            const T = TEMPLATES[tpl]; if (!T) break;
            const wid = T.size.x, dep = T.size.z;
            const scS = s + wid / 2;
            if (scS > b - 4) break;
            if (isHeroS(scS)) { s += 4; continue; }
            if (nearReserved(scS, side, 15.0, 3.0) || cityFrontReserved(ci, side, s, s + wid, 2.5)) { s += 4; continue; }
            const lat = side * (13.15 + dep / 2 + 0.5);
            if (world.collide(scS, lat, Math.max(1.5, wid * 0.42), Math.max(1.2, dep * 0.42))) { s += 4; continue; }
            const f = frame(scS);
            const yawJit = (rnd() - 0.5) * 0.06;   // ±1.7° skew — breaks the stamp-like row without opening kerb gaps
            out.push({ tpl, s: scS, lat, x: f.px + f.rx * lat, y: 0.15, z: f.pz + f.rz * lat, yaw: faceYaw(f, side) + yawJit, sc: 1, tag: 'shop' });
            s += wid + 4 + rnd() * 8;
          }
        }
      }
      // 2) mid/high-rise back row — V4.18: the spiky old skyscraper GLB is retired from the non-hero city
      //    (it read as a needle-topped relic repeated on every block). Back rows use the 2-material random_street
      //    block + taller shop GLBs rotated & scaled for a varied skyline, and cost far fewer draw calls.
      for (const [a, b] of segs) {
        // mid-rise back row — 3 per chunk, alternating side (setback 22–30 m), mixed templates + scale/yaw variation
        {
          const midTpls = ['random_street', 'asian_shop_6', 'random_street', 'asian_shop_11', 'random_street'];
          for (let k = 0; k < 3; k++) {
            const tpl = midTpls[(ci + k * 3) % midTpls.length];
            const T = TEMPLATES[tpl]; if (!T) continue;
            const side = ((ci + k) % 2 === 0) ? 1 : -1;
            const sB = a + 46 + k * 112 + rnd() * 44;
            const sc = tpl === 'random_street' ? 0.95 + rnd() * 0.4 : 1.0 + rnd() * 0.28;
            const latAbs = 21 + rnd() * 6 + T.size.z * 0.5 * sc;
            const lat = side * latAbs;
            if (sB > b - 26) continue;
            if (world.collide(sB, lat, T.size.x * 0.42 * sc, T.size.z * 0.42 * sc)) continue;
            const f = frame(sB);
            out.push({ tpl, s: sB, lat, x: f.px + f.rx * lat, y: 0.1, z: f.pz + f.rz * lat, yaw: faceYaw(f, side) + (rnd() - 0.5) * 0.18, sc, tag: 'mid' });
          }
        }
        // skyline blocks — 2 per chunk far behind (setback 40–64 m): scaled, rotated random_street blocks (varied massing)
        {
          const SK = TEMPLATES.random_street;
          if (SK) {
            for (let k = 0; k < 2; k++) {
              const side = ((ci + k) % 2 === 0) ? 1 : -1;
              const sB = a + 70 + k * 170 + rnd() * 60;
              const sc = 1.75 + rnd() * 0.85;
              const latAbs = 40 + rnd() * 18 + SK.size.z * 0.5 * sc;
              const lat = side * latAbs;
              if (sB > b - 24) continue;
              if (world.collide(sB, lat, SK.size.x * 0.4 * sc, SK.size.z * 0.4 * sc)) continue;
              const f = frame(sB);
              out.push({ tpl: 'random_street', s: sB, lat, x: f.px + f.rx * lat, y: 0.1, z: f.pz + f.rz * lat, yaw: faceYaw(f, side) + (rnd() < 0.5 ? -1 : 1) * (0.2 + rnd() * 0.45), sc, tag: 'tower' });
            }
          }
        }
        // 3) street lamps (real GLB) every 64 m alternating sides
        for (let s = a + 12, k = 0; s < b - 6; s += 64, k++) {
          if (isHeroS(s)) continue;
          const side = k % 2 ? -1 : 1, lat = side * 9.75;
          if (world.collide(s, lat, 0.35, 0.35)) continue;
          const f = frame(s);
          out.push({ tpl: 'street_lamp_01', s, lat, x: f.px + f.rx * lat, y: 0.15, z: f.pz + f.rz * lat, yaw: faceYaw(f, side), sc: 1, tag: 'lamp' });
        }
        // 4) kerbside props (utility box · trash can · no-parking sign)
        const propsDef = [['utility_box_01', 8.55, 2], ['metal_trash_can', 9.0, 3], ['no_parking_sign', 8.6, 1]];
        for (const [tpl, latAbs, cnt] of propsDef) {
          if (!TEMPLATES[tpl]) continue;
          for (let k = 0; k < cnt; k++) {
            const s = a + 24 + ((k + 0.5) / cnt) * (b - a - 48) + (rnd() - 0.5) * 30;
            if (s < a + 8 || s > b - 8 || isHeroS(s)) continue;
            const side = (k + ci) % 2 ? -1 : 1, lat = side * (latAbs + rnd() * 0.5);
            if (world.collide(s, lat, 0.45, 0.45)) continue;
            if (cityFrontReserved(ci, side, s - 1, s + 1, 1)) continue;
            const f = frame(s);
            out.push({ tpl, s, lat, x: f.px + f.rx * lat, y: 0.15, z: f.pz + f.rz * lat, yaw: faceYaw(f, side) + (rnd() - 0.5) * 0.5, sc: 1, tag: 'prop' });
          }
        }
      }
    }
    return out;
  }

  // ------------------------------------------------------------------ merged active-window build (V4.18 draw-call diet)
  // V4.17 made one InstancedMesh bucket per template·material·CHUNK, so a template repeated over the ±2 chunk
  // window cost 5 buckets. V4.18 merges the whole active window into ONE InstancedMesh per template·material part
  // (rebuilt only when a 400 m chunk boundary is crossed) — identical instances, ~5× fewer kit draw calls.
  const windowGroup = new THREE.Group(); windowGroup.name = 'v417KitWindow'; root.add(windowGroup);
  let windowData = new Map();   // ci -> placements
  let activeCis = [];
  const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _m4 = new THREE.Matrix4(), _v = new THREE.Vector3(), _sc = new THREE.Vector3();
  function clearWindow() {
    for (const o of [...windowGroup.children]) {
      if (o.isInstancedMesh) o.dispose();
      windowGroup.remove(o);
    }
    if (windowData.size) stats.disposes++;
    windowData = new Map(); activeCis = [];
  }
  function rebuildActive(cur) {
    const t0 = performance.now();
    const want = [];
    for (let d = -ACTIVE_RADIUS; d <= ACTIVE_RADIUS; d++) want.push(((cur + d) % NCH + NCH) % NCH);
    clearWindow();
    const byTpl = new Map();
    for (const ci of want) {
      const zone = chunkZone(ci);
      if (!zoneLoaded[zone]) continue;
      const list = genChunk(ci);
      windowData.set(ci, list);
      for (const p of list) {
        if (!TEMPLATES[p.tpl]) { stats.fallbacks++; continue; }
        if (!byTpl.has(p.tpl)) byTpl.set(p.tpl, []);
        byTpl.get(p.tpl).push(p);
      }
    }
    let buckets = 0, inst = 0;
    for (const [tpl, arr] of byTpl) {
      const T = TEMPLATES[tpl];
      for (let pi = 0; pi < T.parts.length; pi++) {
        const part = T.parts[pi];
        const im = new THREE.InstancedMesh(part.geo, part.mat, arr.length);
        for (let i = 0; i < arr.length; i++) {
          const p = arr[i];
          _e.set(0, p.yaw || 0, 0); _q.setFromEuler(_e);
          _v.set(p.x, p.y, p.z); _sc.setScalar(p.sc == null ? 1 : p.sc);
          _m4.compose(_v, _q, _sc); im.setMatrixAt(i, _m4);
        }
        im.instanceMatrix.needsUpdate = true;
        im.frustumCulled = false;
        // layer 2 = main camera only (planar-reflection pass excluded); no shadow pass for kit buckets
        im.layers.set(2);
        im.castShadow = false; im.receiveShadow = false;
        im.userData.v417 = tpl; im.userData.v417Part = pi;
        windowGroup.add(im);
        buckets++; if (pi === 0) inst += arr.length;
      }
    }
    activeCis = [...windowData.keys()].sort((a, b) => a - b);
    stats.builds++; stats.lastBuildMs = Math.round(performance.now() - t0);
    return { buckets, instances: inst };
  }
  function buildChunk(ci) { return rebuildActive(ci); }

  // ---- LRU 2존: 활성 권역 + 직전 권역만 템플릿을 상주시키고 나머지는 GPU/CPU 메모리에서 해제 (모바일 메모리 보호)
  const zoneOrder = [];
  function disposeZone(zone) {
    if (activeCis.some((ci) => chunkZone(ci) === zone)) clearWindow();
    const keepZones = zoneOrder.filter((z) => z !== zone && zoneLoaded[z]);
    const needed = new Set();
    for (const z of keepZones) for (const n of (ZONE_TPLS[z] || [])) needed.add(n);
    for (const n of (ZONE_TPLS[zone] || [])) {
      if (needed.has(n)) continue;
      const T = TEMPLATES[n]; if (!T) continue;
      for (const p of T.parts) {
        p.geo.dispose();
        const maps = new Set();
        for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'alphaMap']) if (p.mat && p.mat[k]) maps.add(p.mat[k]);
        if (p.mat && p.mat.dispose) p.mat.dispose();
        for (const t of maps) t.dispose();
      }
      delete TEMPLATES[n]; delete TPL_PROMISES[n]; delete TPL_STATUS[n];
    }
    zoneLoaded[zone] = false; zoneLoading[zone] = null;
    const i = zoneOrder.indexOf(zone); if (i >= 0) zoneOrder.splice(i, 1);
    stats.evictions = (stats.evictions || 0) + 1;
  }
  function touchZone(zone) {
    const i = zoneOrder.indexOf(zone); if (i >= 0) zoneOrder.splice(i, 1);
    zoneOrder.push(zone);
    let n = 0; for (const z of zoneOrder) if (zoneLoaded[z]) n++;
    while (n > 2) {
      const old = zoneOrder.find((z) => z !== zone && zoneLoaded[z]);
      if (!old) break;
      disposeZone(old); n--;
    }
  }
  function ensureZone(zone) {
    if (zoneLoaded[zone]) { touchZone(zone); return Promise.resolve(true); }
    if (zoneLoading[zone]) return zoneLoading[zone];
    zoneLoading[zone] = loadZone(zone).then((r) => {
      zoneLoaded[zone] = r.every((x) => !!x);
      zoneLoading[zone] = null;
      if (zoneLoaded[zone]) touchZone(zone);
      return zoneLoaded[zone];
    });
    return zoneLoading[zone];
  }

  let lastCur = -1;
  function update(s, force = false) {
    if (!enabled) return;
    const ss = ((s % L) + L) % L;
    const cur = Math.floor(ss / CHUNK) % NCH;
    const zone = chunkZone(cur);
    if (!zoneLoaded[zone]) ensureZone(zone);
    // also prefetch neighbouring zones so crossings are seamless
    for (const d of [-1, 1]) {
      const z2 = chunkZone(((cur + d) % NCH + NCH) % NCH);
      if (!zoneLoaded[z2]) ensureZone(z2);
    }
    if (cur !== lastCur || force) {
      lastCur = cur;
      rebuildActive(cur);
    }
  }

  function recount() {
    stats.buckets = 0; stats.instances = 0; stats.tris = 0; stats.byZone = {}; stats.byTpl = {};
    for (const [ci, list] of windowData) {
      const zone = chunkZone(ci);
      const zs = stats.byZone[zone] || (stats.byZone[zone] = { chunks: 0, buckets: 0, instances: 0, tris: 0 });
      zs.chunks++;
      const seen = new Set();
      for (const p of list) {
        const T = TEMPLATES[p.tpl]; if (!T) continue;
        zs.instances++;
        for (let pi = 0; pi < T.parts.length; pi++) {
          const key = p.tpl + ':' + pi;
          if (!seen.has(key)) { seen.add(key); zs.buckets++; }
          const g = T.parts[pi].geo;
          const n = g.index ? g.index.count : g.attributes.position.count;
          zs.tris += Math.round(n / 3);
        }
      }
    }
    for (const o of windowGroup.children) {
      if (!o.isInstancedMesh) continue;
      stats.buckets++;
      const tpl = o.userData.v417 || '?';
      const ts = stats.byTpl[tpl] || (stats.byTpl[tpl] = { inst: 0, buckets: 0, tris: 0 });
      ts.buckets++;
      if (o.userData.v417Part === 0) { stats.instances += o.count; ts.inst += o.count; }
      const n = o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count;
      const tr = Math.round((n / 3) * o.count);
      stats.tris += tr; ts.tris += tr;
    }
  }

  // ---- preload helpers
  async function preloadAll() {
    const zones = Object.keys(ZONE_TPLS);
    await Promise.all(zones.map((z) => loadZone(z).then((r) => { zoneLoaded[z] = r.every((x) => !!x); })));
    await loadInterior();
    if (lastCur >= 0) rebuildActive(lastCur);
    return true;
  }
  async function preloadInterior() { return loadInterior(); }
  async function readyAll() {
    await preloadAll();
    return statsNow();
  }

  function statsNow() {
    recount();
    const render = ctx.renderer ? { calls: ctx.renderer.info.render.calls, tris: ctx.renderer.info.render.triangles } : null;
    return { ...stats, zone: lastCur >= 0 ? chunkZone(lastCur) : null, activeChunks: activeCis.slice(),
      templatesLoaded: Object.keys(TEMPLATES).length, templatesFailed: Object.keys(TPL_STATUS).filter((k) => TPL_STATUS[k] === 'fail'),
      furnitureReady: FURN.ready, render };
  }
  function setEnabled(v) { enabled = !!v; root.visible = enabled; }

  // awaitable helper for captures/tests: load the zone templates for s, then (re)build the ±2 chunk window synchronously
  async function goto(s) {
    const cur = Math.floor((((s % L) + L) % L) / CHUNK) % NCH;
    await ensureZone(chunkZone(cur));
    for (const d of [-1, 1]) await ensureZone(chunkZone(((cur + d) % NCH + NCH) % NCH));
    lastCur = cur; rebuildActive(cur);
    return statsNow();
  }

  function debugPlacements() {
    const out = [];
    for (const [ci, list] of windowData) {
      const tags = {}; for (const p of list) tags[p.tag] = (tags[p.tag] || 0) + 1;
      out.push({ ci, tags, items: list.map((p) => ({ tpl: p.tpl, tag: p.tag, s: Math.round(p.s), lat: +p.lat.toFixed(1), sc: +(p.sc || 1).toFixed(2) })) });
    }
    return out;
  }
  function debugTpls() {
    const out = {};
    for (const k of Object.keys(TEMPLATES)) { const T = TEMPLATES[k]; out[k] = { size: T.size.toArray().map((v) => +v.toFixed(2)), parts: T.parts.length }; }
    return out;
  }
  return { root, update, stats: statsNow, preloadAll, preloadInterior, readyAll, ensureZone, loadZone, loadInterior, setEnabled, buildChunk, goto, debugPlacements, debugTpls, _ctx: { world, track } };
}
