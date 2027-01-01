// V4.14 — 서울 빗길 1km · 터널 입구 3D 히어로 쇼케이스
//  · L1 실제 3D GLB 건물·한국 점포·가로 시설·터널 키트 (assets/hero_seoul/*.glb — WebP 재인코딩·감면 반입)
//  · L2 PBR 머티리얼(노멀·러프니스 유지) + 젖은 광택 보정 · 접촉 그림자(AO 데칼)
//  · L3 애니메이션 하늘 셰이더(구름·달·지평선) · 도로 리플 링(Instanced)
//  · L4 따뜻한 나트륨 2200K 가로등 + 네온 + 터널 LED 실제 PointLight 리그 (상한 8기)
//  · L5 타이어 물안개 스프레이 빌보드 + 노면 빗방울 링
//  · L6 포스트프로세싱은 hero_seoul_post.js (UnrealBloom + ACES + Grade)
// 모든 히어로 오브젝트는 worldContent(플로팅 오리진) 아래 절대 좌표로 배치하고, 서울 야간 빗길 프리셋일 때만 표시한다.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';
// V4.20: core ↔ HD pack seam (web = identity / native = PAD · CDN base). See src/asset_loader.js
import { assetUrl } from './asset_loader.js';

export const HERO_S0 = 23800;
export const HERO_S1 = 24800;
export const HERO_SEC_LEN = 200;
export const HERO_SECS = 5;          // 23,800 / 24,000 / 24,200 / 24,400 / 24,600
export const TUNNEL_S0 = 11900, TUNNEL_S1 = 12360;

const MODELS = [
  'korean_shop', 'asian_shop_1', 'asian_shop_2', 'asian_shop_4', 'asian_shop_6', 'asian_shop_11',
  'samhui_restaurant', 'random_street', 'modern_residential', 'skyscraper', 'subway_entrance',
  'no_parking_sign', 'road_sign_speed60', 'road_sign_cross', 'road_sign_stop', 'road_sign_yield',
  'fire_hose_cabinet', 'tunnel_sos',
  'street_lamp_01', 'street_lamp_02', 'exterior_aircon', 'utility_box_02', 'utility_box_01',
  'road_barrier', 'road_barrier_02', 'manhole_cover', 'security_camera_01', 'metal_trash_can', 'payphone',
  'old_tyre', 'trashbag', 'plastic_crate', 'wet_floor_sign', 'covered_car', 'outdoor_table_set',
  'security_light', 'power_box_01', 'airduct_duct', 'airduct_fan', 'electric_cables',
];

// 모델별 정면 보정(로컬 +Z 가 정면이라고 가정). 첫 캡처 눈검수 후 필요하면 여기만 고친다.
const FRONT_FIX = {};

// 가로 간판 문구(가상 상호) — 아틀라스 sign_atlas_h.webp 4col×8row(512×256 셀) 인덱스
const H_TEXT = ['꼼장어', '박옥집밥', '문두이국수', '담미안경', '삼호식당', '서울포차', '24시 편의점', '치킨·호프', '노래방', '당구장', '고기집', 'PC방', '미용실', '부동산', '세탁', '커피', '약국', '주차금지', '내부순환로', '강남대로', '서울역', '올림픽대로', '홍대', '명동', '을지로', '신촌', '종로', '용산', '서울 지하차도'];
const V_TEXT = ['노래방', '서울포차', 'PC방', '당구장'];

const SHOP_MODELS = {
  korean_shop: { fitH: 3.8, hSign: 0, vSign: 1, texts: [0, 5] },
  asian_shop_1: { fitH: 3.8, hSign: 0, texts: [7, 10] },
  asian_shop_2: { fitH: 3.9, hSign: 0, texts: [15, 14] },
  asian_shop_4: { fitH: 3.8, hSign: 0, texts: [16, 12] },
  asian_shop_6: { fitH: 10.2, hSign: 1, vSign: 0, texts: [8, 11] },
  asian_shop_11: { fitH: 7.4, hSign: 1, vSign: 2, texts: [6, 13] },
  samhui_restaurant: { fitH: 9.2, hSign: 1, vSign: 3, texts: [4, 10] },
};

const rngOf = (seed) => { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };

function radialTexture(size, stops) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [t, col] of stops) g.addColorStop(t, col);
  x.fillStyle = g; x.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function ringTexture(size = 128) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const x = c.getContext('2d');
  x.clearRect(0, 0, size, size);
  const g = x.createRadialGradient(size / 2, size / 2, size * 0.20, size / 2, size / 2, size * 0.5);
  g.addColorStop(0.00, 'rgba(255,255,255,0)');
  g.addColorStop(0.58, 'rgba(200,225,255,0)');
  g.addColorStop(0.80, 'rgba(225,240,255,0.85)');
  g.addColorStop(0.94, 'rgba(180,215,255,0.20)');
  g.addColorStop(1.00, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createHeroSeoul(ctx) {
  const { scene, camera, renderer, worldContent, worldRoot, track, state, assets, mats, skyDome } = ctx;
  const L = () => (track && track.L ? track.L : 30000);
  const heroRoot = new THREE.Group(); heroRoot.name = 'heroSeoul';
  heroRoot.visible = false;
  worldContent.add(heroRoot);
  const tunnelRoot = new THREE.Group(); tunnelRoot.name = 'heroSeoulTunnel';
  tunnelRoot.visible = false;
  worldContent.add(tunnelRoot);

  const loader = new GLTFLoader();
  const templates = {};              // name -> { parts:[{geo,mat}], size:Vector3 }
  const materialRegistry = [];       // [{m, normalMap, roughnessMap}]
  const matCache = new Map();
  let loaded = false, active = false;
  let exposureScale = 1, bloomScale = 1;   // 터널 입구/내부 접근 시 과노출·과다 블룸 완화(메인 포스트로 전달)
  let envDimPrev = 1;

  // layers (before/after evidence toggles)
  const layers = { L1_models: true, L2_pbr: true, L3_sky: true, L4_warm: true, L5_splash: true, L6_post: true };

  // ---------- templates ----------
  function sanitizeMaterial(src, tplName, cache) {
    if (!src) return null;
    if (Array.isArray(src)) src = src[0];
    if (cache.has(src.uuid)) return cache.get(src.uuid);
    let m = src.clone();
    if (m.transmission !== undefined && m.transmission > 0) {
      m.transmission = 0; m.transparent = true; m.opacity = 0.5;
      m.roughness = Math.min(m.roughness, 0.12); m.metalness = Math.max(m.metalness, 0.35);
    }
    m.envMapIntensity = 0.38;
    m.side = THREE.FrontSide;
    m.fog = true;
    const nm = (m.name || '').toLowerCase();
    if ((nm.includes('glass') || nm.includes('window')) && m.roughness !== undefined) m.roughness = Math.min(m.roughness, 0.22);
    if (m.emissive && (m.emissiveMap || (m.emissive && m.emissive.getHex && m.emissive.getHex() > 0))) m.emissiveIntensity = Math.min(4.0, (m.emissiveIntensity || 1) * 1.35);
    if (tplName === 'skyscraper') {
      // glTF metallicFactor 생략 = 1.0(완전 금속) → HDRI 반사로 노랗게 번쩍이던 타워를 차가운 커튼월 톤으로 보정
      if (m.map) m.color.setRGB(0.050, 0.080, 0.235);   // 금빛 텍스처를 눌러 밤하늘 실루엣의 차가운 커튼월 타워로
      if (m.metalness !== undefined) m.metalness = Math.min(m.metalness, 0.20);
      if (m.roughness !== undefined) m.roughness = Math.max(0.45, Math.min(m.roughness, 0.62));
      m.emissiveIntensity = Math.min(m.emissiveIntensity || 1, 0.55);
      m.envMapIntensity = 0.42;
    } else if (tplName === 'modern_residential') {
      if (m.map) m.color.setRGB(0.40, 0.45, 0.56);
      if (m.emissiveIntensity !== undefined && m.emissiveIntensity > 0.01) m.emissiveIntensity = Math.min(m.emissiveIntensity, 0.8);
    } else if (tplName === 'samhui_restaurant') {
      if (m.map && !m.emissiveMap) m.color.setRGB(0.60, 0.58, 0.58);
      m.emissiveIntensity = Math.min(m.emissiveIntensity || 1, 1.05);
    } else if (tplName === 'korean_shop' || tplName.startsWith('asian_shop') || tplName === 'random_street') {
      if (m.map) m.color.setRGB(0.58, 0.59, 0.64);
      m.emissiveIntensity = Math.min(m.emissiveIntensity || 1, 1.0);
    }
    if (m.map) { m.map.anisotropy = 4; }
    if (m.normalMap) m.normalMap.anisotropy = 4;
    m.name = tplName + ':' + (src.name || 'mat');
    cache.set(src.uuid, m);
    materialRegistry.push({ m, normalMap: m.normalMap || null, roughnessMap: m.roughnessMap || null });
    return m;
  }

  function bakeTemplate(name, gltf) {
    const root = gltf.scene; root.updateMatrixWorld(true);
    const cache = new Map();
    const byMat = new Map();
    root.traverse((o) => {
      if (!o.isMesh || !o.geometry) return;
      const srcMat = Array.isArray(o.material) ? o.material[0] : o.material;
      if (!srcMat) return;
      let g = o.geometry.clone();
      g.applyMatrix4(o.matrixWorld);
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
      if (!g.attributes.normal) g.computeVertexNormals();
      if (g.index) g = g.toNonIndexed();
      if (!g.attributes.uv) {
        const n = g.attributes.position.count;
        g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
      }
      const m = sanitizeMaterial(srcMat, name, cache);
      if (!byMat.has(m.uuid)) byMat.set(m.uuid, { mat: m, list: [] });
      byMat.get(m.uuid).list.push(g);
    });
    const parts = [];
    const box = new THREE.Box3();
    for (const { mat, list } of byMat.values()) {
      let geo;
      try { geo = list.length === 1 ? list[0] : mergeGeometries(list, false); }
      catch (e) { geo = list[0]; }
      if (!geo) continue;
      geo.computeBoundingBox(); box.union(geo.boundingBox);
      parts.push({ geo, mat });
    }
    const size = new THREE.Vector3(); box.getSize(size);
    const center = new THREE.Vector3(); box.getCenter(center);
    for (const p of parts) { p.geo.translate(-center.x, -box.min.y, -center.z); p.geo.computeBoundingSphere(); }
    templates[name] = { parts, size };
    return templates[name];
  }

  async function load() {
    if (loaded) return;
    const list = await Promise.all(MODELS.map(async (n) => {
      try { const gltf = await loader.loadAsync(assetUrl(`./assets/hero_seoul/${n}.glb`)); return [n, gltf]; }
      catch (e) { console.warn('[hero] load fail', n, e && e.message); return [n, null]; }
    }));
    for (const [n, gltf] of list) if (gltf) bakeTemplate(n, gltf);
    buildStreet();
    buildTunnel();
    buildSky();
    buildLights();
    collectBaseLights();
    buildWeather();
    loaded = true;
    return Object.keys(templates).length;
  }

  // ---------- placement helpers ----------
  const _f = {};
  function frameAt(s) { return track.sample(s, _f); }
  function faceYaw(f, side) { return Math.atan2(-side * f.rx, -side * f.rz); }
  function tangentYaw(f) { return Math.atan2(f.tx, f.tz); }

  const buckets = new Map();   // bucketKey -> Map(tpl -> placements)
  function bucket(key) { if (!buckets.has(key)) buckets.set(key, new Map()); return buckets.get(key); }
  function secOf(s) { return Math.max(0, Math.min(HERO_SECS - 1, Math.floor((s - HERO_S0) / HERO_SEC_LEN))); }
  function addChoice(choice) {
    // choice: {tpl, s, lat, y, yaw, scale(3-tuple) or fitH, layer}
    const key = choice.bucket;
    const b = bucket(key);
    if (!b.has(choice.tpl)) b.set(choice.tpl, []);
    b.get(choice.tpl).push(choice);
  }

  function tplSize(tpl) { const t = templates[tpl]; return t ? t.size : new THREE.Vector3(1, 1, 1); }
  function widthOf(tpl, fitH) { const sz = tplSize(tpl); return sz.x * (fitH / Math.max(0.001, sz.y)); }
  function depthOf(tpl, fitH) { const sz = tplSize(tpl); return sz.z * (fitH / Math.max(0.001, sz.y)); }

  // extra procedural draw lists
  const sodiumLamps = [];        // {s, x, y, z, side}
  const neonLights = [];         // {x,y,z,color,s}
  const tunnelLedLights = [];    // {x,y,z,s}
  const contactSpots = [];       // {x,z,sx,sz,yaw,a}

  function buildStreet() {
    const rnd = rngOf(41400);
    // --- civic/property existing footprints (hero shops는 이 자리를 비워 둔다)
    const blocked = [
      [23820 - 15, 23820 + 15], [24090 - 12, 24090 + 12], [24290 - 11, 24290 + 11], [24510 - 13, 24510 + 13],
      [24440 - 8, 24440 + 8], [24604 - 8, 24604 + 8],
    ];
    const crosswalks = [23914, 24058, 24186, 24314, 24458, 24586, 24714];
    const hitBlock = (a, b) => blocked.some(([x, y]) => b > x && a < y);
    const hitCross = (a, b) => crosswalks.some((c) => b > c - 3.5 && a < c + 3.5);

    // --- 1) 가로벽: 실제 GLB 한국 점포 연속 배치 (양쪽)
    const patternR = ['asian_shop_6', 'korean_shop', 'asian_shop_1', 'asian_shop_11', 'asian_shop_2', 'asian_shop_4', 'samhui_restaurant', 'korean_shop', 'asian_shop_6', 'asian_shop_4', 'asian_shop_11', 'asian_shop_1', 'asian_shop_2'];
    const patternL = ['asian_shop_11', 'asian_shop_2', 'korean_shop', 'asian_shop_6', 'asian_shop_4', 'asian_shop_1', 'samhui_restaurant', 'asian_shop_11', 'asian_shop_6', 'korean_shop', 'asian_shop_2', 'asian_shop_4', 'asian_shop_1'];
    for (const side of [-1, 1]) {
      const pattern = side > 0 ? patternR : patternL;
      let s = HERO_S0 + 8 + (side > 0 ? 0 : 9);
      let pi = side > 0 ? 0 : 3;
      let guard = 0;
      while (s < HERO_S1 - 10 && guard++ < 400) {
        const tpl = pattern[pi % pattern.length]; pi++;
        const info = SHOP_MODELS[tpl];
        if (!templates[tpl]) break;
        const w = widthOf(tpl, info.fitH), d = depthOf(tpl, info.fitH);
        const s1 = s + w;
        if (s1 > HERO_S1 - 4) break;
        if (hitBlock(s, s1) || hitCross(s, s1)) { s += 2.2; continue; }
        const f = frameAt(s + w / 2);
        const lat = side * (13.15 + d / 2 + 0.35);
        const yaw = faceYaw(f, side) + (FRONT_FIX[tpl] || 0);
        const x = f.px + f.rx * lat, z = f.pz + f.rz * lat;
        const key = 'h_all';
        addChoice({ bucket: key, tpl, s: s + w / 2, x, z, y: 0.12, yaw, fitH: info.fitH, layer: 2 });
        // horizontal neon sign on shop front
        const textIdx = info.texts[Math.floor(rnd() * info.texts.length)];
        const sw = Math.min(4.4, Math.max(2.4, w - 0.9));
        const signY = 0.12 + info.fitH + (info.hSign ? -0.85 : 0.32) + 0.42;
        const sy = info.fitH > 6 ? 4.45 : (0.12 + info.fitH + 0.40);
        pushSignH(key, s + w / 2, side, sy, sw, sw * 0.5, textIdx, f);
        // vertical protruding neon sign on some shops
        if (info.vSign !== undefined) pushSignV(key, s + w * 0.14 + 0.2, side, 3.7, 0.92, 3.7, info.vSign, f);
        // contact shadow strip under the shop front
        contactSpots.push({ x: f.px + f.rx * (side * 13.05), z: f.pz + f.rz * (side * 13.05), sx: 1.15, sz: w, yaw: f.yaw, a: 0.55 });
        s = s1 + (rnd() < 0.1 ? 1.6 : 0.15);
      }
    }

    // --- 2) 뒤편 중·고층 건물 (실제 GLB)
    const back = [
      // [tpl, s, side, fitH, setbackLat] — 같은 쪽끼리 s 구간이 겹치지 않게 배치
      ['random_street', 23960, 1, 15.5, 24], ['modern_residential', 24086, 1, 20.0, 24], ['modern_residential', 24176, 1, 19.0, 25],
      ['random_street', 24536, 1, 15.0, 24], ['modern_residential', 24670, 1, 20.0, 24],
      ['random_street', 23915, -1, 15.5, 24], ['modern_residential', 24276, -1, 20.0, 24], ['modern_residential', 24414, -1, 19.0, 25],
      ['random_street', 24534, -1, 15.0, 24], ['modern_residential', 24710, -1, 20.0, 24], ['modern_residential', 24010, -1, 18.5, 25],
    ];
    for (const [tpl, s, side, fitH, setback] of back) {
      if (!templates[tpl]) continue;
      const sz = tplSize(tpl); const sc = fitH / sz.y;
      const d = sz.z * sc, w = sz.x * sc;
      const si = Math.max(HERO_S0 + 8, Math.min(HERO_S1 - 8, s));
      const lat = side * (setback + d / 2);
      const f = frameAt(si);
      const yaw = faceYaw(f, side) + (FRONT_FIX[tpl] || 0);
      addChoice({ bucket: 'h_all', tpl, s: si, x: f.px + f.rx * lat, z: f.pz + f.rz * lat, y: 0.1, yaw, fitH, layer: 2 });
      contactSpots.push({ x: f.px + f.rx * (side * (lat - Math.sign(side) * d * 0.5)), z: f.pz + f.rz * (side * (lat - Math.sign(side) * d * 0.5)), sx: 2.4, sz: w * 0.86, yaw: f.yaw, a: 0.5 });
    }
    // --- 3) 원경 스카이라인: 실제 스카이스크래퍼 GLB
    const towers = [[23906, 1, 52], [24060, 1, 64], [24266, 1, 54], [24426, 1, 68], [24580, 1, 56], [24718, 1, 64], [23952, -1, 60], [24144, -1, 54], [24338, -1, 66], [24498, -1, 56], [24626, -1, 70], [24750, -1, 58]];
    for (const [s, side, latAbs] of towers) {
      if (!templates.skyscraper) break;
      const f = frameAt(s);
      const lat = side * latAbs;
      const hT = 92 + (latAbs % 7) * 7;
      const scT = hT / 985.12;
      addChoice({ bucket: 'h_all', tpl: 'skyscraper', s, x: f.px + f.rx * lat, z: f.pz + f.rz * lat, y: 0, yaw: faceYaw(f, side) + 0.6 * side + 0.35, fitH: hT, sx: scT * 2.35, sy: scT, sz: scT * 2.35, layer: 2 });
    }

    // --- 4) 가로 시설 프롭
    const prop = (tpl, s, side, latAbs, fitH, y, opts = {}) => {
      if (!templates[tpl]) return;
      const f = frameAt(s);
      const lat = side * latAbs;
      addChoice({ bucket: opts.tunnel ? 'tun' : 'h_all', tpl, s, x: f.px + f.rx * lat, z: f.pz + f.rz * lat, y: y == null ? 0.15 : y, yaw: faceYaw(f, side) + (opts.yaw || 0), fitH, layer: 2 });
      if (opts.shadow !== false) contactSpots.push({ x: f.px + f.rx * lat, z: f.pz + f.rz * lat, sx: opts.shadowS || 0.9, sz: opts.shadowS || 0.9, yaw: f.yaw, a: 0.42 });
    };
    // pedestrian lamps (GLB) both sides alternating
    for (let k = 0; k < 11; k++) {
      const s = 23862 + k * 90; const side = k % 2 ? 1 : -1;
      prop('street_lamp_01', s, side, 9.75, 3.87, 0.15, { shadowS: 0.7 });
    }
    // wall lamps
    for (let k = 0; k < 6; k++) prop('street_lamp_02', 23895 + k * 158, k % 2 ? -1 : 1, 12.2, 1.7, 2.6, { shadow: false });
    // utility boxes, cameras, cans, bags, tyres, crates
    const boxes02 = [23842, 24112, 24386, 24532, 24688];
    boxes02.forEach((s, i) => prop('utility_box_02', s, i % 2 ? -1 : 1, 8.55, 1.12, 0.15, { shadowS: 1.1 }));
    prop('utility_box_01', 23962, 1, 8.5, 1.12, 0.15, { shadowS: 0.8 });
    prop('utility_box_01', 24262, -1, 8.5, 1.12, 0.15, { shadowS: 0.8 });
    const cams = [23888, 24044, 24166, 24306, 24448, 24578, 24704];
    cams.forEach((s, i) => prop('security_camera_01', s, i % 2 ? 1 : -1, 12.4, 0.34, 3.55, { shadow: false }));
    const cans = [23948, 24122, 24246, 24402, 24610];
    cans.forEach((s, i) => prop('metal_trash_can', s, i % 2 ? -1 : 1, 9.0, 0.95, 0.15, { shadowS: 0.9 }));
    const bags = [23955, 24130, 24252, 24618];
    bags.forEach((s, i) => prop('trashbag', s, i % 2 ? 1 : -1, 9.55, 0.6, 0.15));
    // tuning shop forecourt (s 24,510 −lat): tyres, crates, covered car, barriers
    prop('covered_car', 24500, -1, 10.9, 1.35, 0.15, { shadowS: 3.4, shadow: true });
    prop('covered_car', 24542, -1, 11.0, 1.3, 0.15, { shadowS: 3.4, shadow: true });
    for (let k = 0; k < 4; k++) prop('old_tyre', 24486 + k * 1.5, -1, 12.35, 0.62, 0.45, { shadowS: 0.7, yaw: k * 0.4 });
    prop('plastic_crate', 24524, -1, 12.1, 0.28, 0.15);
    prop('plastic_crate', 24527, -1, 11.7, 0.28, 0.15, { yaw: 0.4 });
    prop('plastic_crate', 23978, 1, 12.3, 0.28, 0.15);
    // cafe outdoor set (s 24,090 +lat) & wet floor signs
    prop('outdoor_table_set', 24074, 1, 10.4, 0.9, 0.15, { shadowS: 1.4 });
    prop('outdoor_table_set', 24106, 1, 10.5, 0.9, 0.15, { shadowS: 1.4 });
    prop('wet_floor_sign', 24084, 1, 9.5, 0.65, 0.15);
    prop('wet_floor_sign', 24158, -1, 9.6, 0.65, 0.15, { yaw: 0.5 });
    // Korean public payphone (s 24,120 +lat, near subway)
    prop('payphone', 24122, 1, 12.15, 0.74, 0.95, { shadowS: 0.7 });
    // subway entrance (GLB, s 24,068 +lat) — 지면 노드 제외
    prop('subway_entrance', 24068, 1, 10.9, 3.4, 0.05, { shadowS: 3.6 });
    // no-parking signs (Korean GLB)
    [[24280, -1, 8.7], [24524, -1, 8.7], [24082, 1, 8.6], [24690, 1, 8.75]].forEach(([s, side, latAbs]) => prop('no_parking_sign', s, side, latAbs, 0.95, 0.15, { shadowS: 0.5 }));
    // concrete barriers (GLB) — tuning alley & parking entrance
    [[24478, -1, 8.45, 'road_barrier'], [24480.2, -1, 8.45, 'road_barrier_02'], [24551, -1, 8.5, 'road_barrier'], [24324, 1, 8.5, 'road_barrier_02'], [24642, -1, 8.55, 'road_barrier'], [24644.2, -1, 8.55, 'road_barrier_02'], [23976, 1, 8.5, 'road_barrier_02']].forEach(([s, side, latAbs, tpl]) => prop(tpl, s, side, latAbs, 0.86, 0.15, { shadowS: 1.5 }));
    // chainlink fence near covered cars + power boxes
    prop('power_box_01', 24520, -1, 12.9, 0.55, 1.6, { shadow: false });
    prop('power_box_01', 23942, 1, 12.9, 0.55, 1.6, { shadow: false });
    // road signs (South Korean Road Signs — 4종 개별 GLB)
    [[23920, 1, 8.5, 'road_sign_cross', 2.6], [24060, -1, 8.5, 'road_sign_speed60', 2.6], [24186, 1, 8.5, 'road_sign_stop', 2.7], [24314, -1, 8.5, 'road_sign_yield', 2.7], [24458, 1, 8.5, 'road_sign_speed60', 2.6], [24586, -1, 8.5, 'road_sign_cross', 2.6]].forEach(([s, side, latAbs, tpl, fitH]) => prop(tpl, s, side, latAbs, fitH, 0.15, { shadowS: 0.7 }));
    // manhole covers on road (GLB)
    for (let k = 0; k < 12; k++) {
      const s = 23832 + k * 82; const f = frameAt(s);
      const lat = (k % 2 ? 1 : -1) * (1.5 + (k % 3) * 0.25);
      addChoice({ bucket: 'h_all', tpl: 'manhole_cover', s, x: f.px + f.rx * lat, z: f.pz + f.rz * lat, y: 0.016, yaw: f.yaw + k, scale: 1.05, layer: 2 });
    }
    // exterior aircon units on sidewalk against walls (ground-standing, no floating)
    [[23960, 1], [24052, 1], [24172, -1], [24234, 1], [24420, 1], [24534, -1], [24626, 1]].forEach(([s, side], i) => prop('exterior_aircon', s, side, 12.55, 0.95, 0.36, { shadowS: 0.8, yaw: 0.2 * (i % 3) }));

    // --- 6) 나트륨 도로등(절차 3D 컷오프 등기구) 44 m 간격 좌우 교차 · Instanced
    buildSodiumLamps();
    // --- 7) 접촉 그림자(AO 데칼)
    buildContactShadows();
  }

  // ---------- procedural sodium lamps (3D cut-off luminaires) ----------
  const sodiumGroups = new Map();   // secKey -> [{x,y,z,yaw,side}]
  function buildSodiumLamps() {
    for (let s = Math.ceil((HERO_S0 + 6) / 44) * 44; s < HERO_S1; s += 44) {
      const side = (Math.round(s / 44) % 2 === 0) ? 1 : -1;
      const f = frameAt(s);
      const poleLat = side * 8.32, headLat = side * 5.35;
      const x = f.px + f.rx * poleLat, z = f.pz + f.rz * poleLat;
      const key = 'h_all';
      if (!sodiumGroups.has(key)) sodiumGroups.set(key, []);
      sodiumGroups.get(key).push({ s, x, z, y: 0.15, yaw: f.yaw, side });
      sodiumLamps.push({ s, x: f.px + f.rx * headLat, y: 8.2, z: f.pz + f.rz * headLat, side });
      // contact shadow at base of pole
      contactSpots.push({ x, z, sx: 0.75, sz: 0.75, yaw: f.yaw, a: 0.4 });
    }
    // build merged geometry for pole+base+arm+head (local space: base at 0, arm toward -X*side? use world-space per instance)
    const metalParts = [];
    const gPole = new THREE.CylinderGeometry(0.075, 0.13, 8.7, 8); gPole.translate(0, 4.35, 0);
    const gBase = new THREE.CylinderGeometry(0.20, 0.26, 0.9, 8); gBase.translate(0, 0.45, 0);
    // arm & head built toward road centre for side=+1 (local -X), mirrored by scale.x=-1 for side=-1
    const gArm = new THREE.BoxGeometry(3.05, 0.11, 0.12); gArm.translate(-1.46, 8.46 - 0.0, 0);
    const gHead = new THREE.BoxGeometry(1.12, 0.15, 0.36); gHead.translate(-2.97, 8.40, 0);
    const gFin = new THREE.BoxGeometry(0.72, 0.10, 0.44); gFin.translate(-2.97, 8.48, 0);
    for (const g of [gPole, gBase, gArm, gHead, gFin]) { g.deleteAttribute('uv'); metalParts.push(g.toNonIndexed ? g.toNonIndexed() : g); }
    const merged = mergeGeometries(metalParts, false);
    merged.computeBoundingSphere();
    const matMetal = new THREE.MeshStandardMaterial({ color: 0x2e343c, roughness: 0.42, metalness: 0.82, envMapIntensity: 1.0 });
    matMetal.name = 'hero_sodium_metal';
    const gLens = new THREE.BoxGeometry(0.95, 0.05, 0.27); gLens.translate(-2.97, 8.305, 0);
    const matLens = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(1.55, 0.86, 0.38), toneMapped: false });
    matLens.name = 'hero_sodium_lens';
    const glowMat = new THREE.PointsMaterial({ map: radialTexture(64, [[0, 'rgba(255,224,170,0.95)'], [0.22, 'rgba(255,160,80,0.38)'], [1, 'rgba(255,130,70,0)']]), color: 0xffa653, size: 1.15, sizeAttenuation: true, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, fog: true });
    for (const [key, list] of sodiumGroups) {
      const grp = groupFor(key);
      const im = new THREE.InstancedMesh(merged, matMetal, list.length);
      const imL = new THREE.InstancedMesh(gLens, matLens, list.length);
      const pos = [];
      const q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), sc = new THREE.Vector3();
      list.forEach((it, i) => {
        const yaw = it.yaw + (it.side < 0 ? Math.PI : 0);
        q.setFromAxisAngle(up, yaw);
        // local X = right of travel = +lat when yaw is track yaw; arm/head extend toward local -X (road centre for side>0)
        p.set(it.x, it.y, it.z); sc.set(1, 1, 1);
        im.setMatrixAt(i, new THREE.Matrix4().compose(p, q, sc));
        imL.setMatrixAt(i, new THREE.Matrix4().compose(p, q, sc));
        // glow point near head (world)
        const headLat = it.side * 5.35;
        const f = frameAt(it.s);
        pos.push(f.px + f.rx * headLat, 8.16, f.pz + f.rz * headLat);
      });
      im.instanceMatrix.needsUpdate = true; imL.instanceMatrix.needsUpdate = true;
      if (im.computeBoundingSphere) im.computeBoundingSphere();
      if (imL.computeBoundingSphere) imL.computeBoundingSphere();
      imL.layers.set(0);
      grp.add(im, imL);
      const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      const pts = new THREE.Points(pg, glowMat); pg.computeBoundingSphere(); pts.renderOrder = 2; pts.layers.set(0);
      grp.add(pts);
    }
  }

  // ---------- neon sign atlas meshes ----------
  const signGeoH = [], signGeoBack = [], signGeoV = [];
  const _signM4 = new THREE.Matrix4(), _signQ = new THREE.Quaternion(), _signUp = new THREE.Vector3(0, 1, 0), _signV = new THREE.Vector3(), _signS = new THREE.Vector3(1, 1, 1);
  function pushAtlasQuad(list, w, h, x, y, z, yaw, cell, cols, rows) {
    const g = new THREE.PlaneGeometry(w, h);
    const uv = g.attributes.uv;
    const c = cell % (cols * rows), cx = c % cols, cy = Math.floor(c / cols);
    const u0 = cx / cols, u1 = (cx + 1) / cols;
    const vTop = 1 - cy / rows, vBot = 1 - (cy + 1) / rows;
    // PlaneGeometry uv order: 0(0,1) 1(1,1) 2(0,0) 3(1,0) → tl, tr, bl, br
    uv.setXY(0, u0, vTop); uv.setXY(1, u1, vTop); uv.setXY(2, u0, vBot); uv.setXY(3, u1, vBot);
    // inset to avoid atlas bleeding
    const eps = 0.004;
    for (let i = 0; i < uv.count; i++) {
      const u = uv.getX(i), v = uv.getY(i);
      uv.setXY(i, u < (u0 + u1) / 2 ? u0 + eps : u1 - eps, v > (vTop + vBot) / 2 ? vTop - eps : vBot + eps);
    }
    _signQ.setFromAxisAngle(_signUp, yaw);
    _signM4.compose(_signV.set(x, y, z), _signQ, _signS.set(1, 1, 1));
    g.applyMatrix4(_signM4);
    list.push(g);
  }
  function pushSignH(bucketKey, s, side, y, w, h, textIdx, f) {
    const lat = side * (13.15 - 0.14);
    const x = f.px + f.rx * lat, z = f.pz + f.rz * lat;
    const yaw = faceYaw(f, side);
    pushAtlasQuad(signGeoH, w, h, x, y, z, yaw, textIdx, 4, 8);
    if (!_signBuckets.has(bucketKey)) _signBuckets.set(bucketKey, { H: [], V: [], B: [] });
    _signBuckets.get(bucketKey).H.push([w, h, x, y, z, yaw, textIdx]);
    // backing frame box (local: plane at z=0, back at -0.10 local z → toward wall)
    pushBackFrame(bucketKey, w + 0.16, h + 0.16, 0.10, x + f.tx * 0, y, z, yaw, side, lat, f, s);
    // neon light candidates
    const cols = [[1.0, 0.23, 0.18], [1.0, 0.68, 0.23], [1.0, 0.18, 0.53], [0.24, 0.78, 1.0], [0.23, 1.0, 0.54], [1.0, 0.88, 0.75]];
    const col = cols[textIdx % cols.length];
    neonLights.push({ x: x - side * f.rx * 0.9, y: y - 0.6, z: z - side * f.rz * 0.9, color: new THREE.Color().setRGB(col[0], col[1], col[2]), s });
  }
  function pushBackFrame(bucketKey, w, h, t, x, y, z, yaw, side, lat, f, s) {
    // frame sits just behind the sign plane (toward wall = +side * R)
    const bx = f.px + f.rx * (side * (13.15 + 0.02)), bz = f.pz + f.rz * (side * (13.15 + 0.02));
    if (!_signBuckets.has(bucketKey)) _signBuckets.set(bucketKey, { H: [], V: [], B: [] });
    _signBuckets.get(bucketKey).B.push([w, h, t, bx, y, bz, yaw]);
  }
  function pushSignV(bucketKey, s, side, y, w, h, textIdx, f) {
    const lat = side * (13.15 - 0.62);
    const x = f.px + f.rx * lat, z = f.pz + f.rz * lat;
    const yawF = Math.atan2(f.tx, f.tz) + Math.PI;  // +Z faces -T (oncoming driver)
    const off = 0.032;                                // 양면 발광면을 프레임 앞뒤로 살짝 띄워 z-파이팅·민짜 판 노출 제거
    pushAtlasQuad(signGeoV, w, h, x - f.tx * off, y, z - f.tz * off, yawF, textIdx, 4, 1);
    pushAtlasQuad(signGeoV, w, h, x + f.tx * off, y, z + f.tz * off, yawF + Math.PI, textIdx, 4, 1);
    if (!_signBuckets.has(bucketKey)) _signBuckets.set(bucketKey, { H: [], V: [], B: [] });
    _signBuckets.get(bucketKey).V.push([w, h, x, y, z, yawF, textIdx]);
    _signBuckets.get(bucketKey).B.push([w + 0.06, h + 0.06, 0.045, x, y, z, yawF]);
    neonLights.push({ x: x - side * f.rx * 0.6, y: y - 0.8, z: z - side * f.rz * 0.6, color: new THREE.Color().setRGB(1.0, 0.2, 0.5), s });
  }
  const _signBuckets = new Map();

  function buildSignMeshes() {
    // backing frames geometry (boxes) per bucket + merged sign planes per bucket
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x1a1d22, roughness: 0.5, metalness: 0.72, envMapIntensity: 0.8 });
    frameMat.name = 'hero_sign_frame';
    const loadAtlases = (paths) => Promise.all(paths.map((p) => new Promise((res) => {
      const tex = new THREE.TextureLoader().load(assetUrl(p), () => res(tex), undefined, () => res(null));
      tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    })));
    // textures are async — build meshes immediately, assign maps when loaded
    const matH = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(1.06, 1.06, 1.06), transparent: false, side: THREE.DoubleSide, depthWrite: true, fog: true, toneMapped: true });
    matH.name = 'hero_sign_atlas_h';
    const matV = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(1.06, 1.06, 1.06), transparent: false, side: THREE.DoubleSide, depthWrite: true, fog: true, toneMapped: true });
    matV.name = 'hero_sign_atlas_v';
    loadAtlases(['./assets/hero_seoul/tex/sign_atlas_h.webp', './assets/hero_seoul/tex/sign_atlas_v.webp']).then(([th, tv]) => {
      if (th) { matH.map = th; matH.needsUpdate = true; }
      if (tv) { matV.map = tv; matV.needsUpdate = true; }
    });
    for (const [key, rec] of _signBuckets) {
      const grp = groupFor(key);
      if (rec.H.length) {
        const g = mergeGeometries(signGeoH.filter((gg) => gg), false);
        if (g) { g.computeBoundingSphere(); const m = new THREE.Mesh(g, matH); m.layers.set(0); m.name = 'heroSignsH_' + key; grp.add(m); }
      }
      if (rec.V.length) {
        const g = mergeGeometries(signGeoV, false);
        if (g) { g.computeBoundingSphere(); const m = new THREE.Mesh(g, matV); m.layers.set(0); m.name = 'heroSignsV_' + key; grp.add(m); }
      }
      if (rec.B.length) {
        const boxes = rec.B.map((b) => {
          const [w, h, t, x, y, z, yaw] = b;
          const bg = new THREE.BoxGeometry(w, h, t);
          _signQ.setFromAxisAngle(_signUp, yaw);
          _signM4.compose(_signV.set(x, y, z), _signQ, _signS.set(1, 1, 1));
          bg.applyMatrix4(_signM4);
          return bg.toNonIndexed();
        });
        const g = mergeGeometries(boxes, false);
        if (g) { g.computeBoundingSphere(); const m = new THREE.Mesh(g, frameMat); m.layers.set(2); grp.add(m); }
      }
    }
    // free source quads
    signGeoH.length = 0; signGeoV.length = 0;
  }

  // ---------- contact shadow AO decals ----------
  function buildContactShadows() {
    if (!contactSpots.length) return;
    const tex = radialTexture(128, [[0, 'rgba(0,0,0,0.72)'], [0.45, 'rgba(0,0,0,0.46)'], [0.82, 'rgba(0,0,0,0.12)'], [1, 'rgba(0,0,0,0)']]);
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.92, depthWrite: false, color: 0x000000, fog: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    mat.name = 'hero_contact_shadow';
    const geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2);
    const im = new THREE.InstancedMesh(geo, mat, contactSpots.length);
    const q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3(), m4 = new THREE.Matrix4();
    contactSpots.forEach((c, i) => {
      e.set(0, c.yaw, 0); q.setFromEuler(e);
      m4.compose(p.set(c.x, 0.168, c.z), q, sc.set(c.sx * 2.2, 1, c.sz * 1.6));
      im.setMatrixAt(i, m4);
    });
    im.instanceMatrix.needsUpdate = true; if (im.computeBoundingSphere) im.computeBoundingSphere(); im.renderOrder = 1; im.layers.set(2);
    im.name = 'heroContactShadows';
    heroRoot.add(im);
  }

  let heroGroups = new Map();
  function groupFor(key) {
    if (heroGroups.has(key)) return heroGroups.get(key);
    const g = new THREE.Group(); g.name = 'heroSec_' + key;
    heroRoot.add(g); heroGroups.set(key, g); return g;
  }

  // ---------- build instanced GLB buckets ----------
  function buildInstancedBuckets() {
    const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpP = new THREE.Vector3(), tmpS = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    for (const [key, tmap] of buckets) {
      const grp = groupFor(key);
      for (const [tpl, list] of tmap) {
        const t = templates[tpl]; if (!t) continue;
        for (const part of t.parts) {
          const im = new THREE.InstancedMesh(part.geo, part.mat, list.length);
          list.forEach((pl, i) => {
            const sc = pl.fitH ? pl.fitH / Math.max(0.001, t.size.y) : (pl.scale || 1);
            tmpQ.setFromAxisAngle(up, pl.yaw);
            tmpP.set(pl.x, pl.y, pl.z);
            tmpS.set(pl.sx || sc, pl.sy || sc, pl.sz || sc);
            tmpM.compose(tmpP, tmpQ, tmpS);
            im.setMatrixAt(i, tmpM);
          });
          im.instanceMatrix.needsUpdate = true;
          if (im.computeBoundingSphere) im.computeBoundingSphere();
          im.layers.set(2);
          im.name = 'hero_' + tpl + '_' + key;
          grp.add(im);
        }
      }
    }
  }

  // ---------- tunnel entrance 3D kit ----------
  function buildTunnel() {
    const rnd = rngOf(41401);
    const grp = tunnelRoot;
    const addT = (tpl, s, side, latAbs, fitH, y, yawExtra = 0, scale = null) => {
      if (!templates[tpl]) return null;
      const f = frameAt(s); const lat = side * latAbs;
      addChoice({ bucket: 'tun', tpl, s, x: f.px + f.rx * lat, z: f.pz + f.rz * lat, y, yaw: (side ? faceYaw(f, side) : tangentYaw(f)) + yawExtra, fitH, scale, layer: 2 });
      return { f, x: f.px + f.rx * lat, z: f.pz + f.rz * lat };
    };
    // jet fans: 2 rows × 3 (s 12,020 / 12,110 / 12,200) — 실제 환기 덕트 GLB + 노랑 가드링 + 임펠러
    const fanS = [12020, 12110, 12200, 12290];
    const fanList = [];
    for (const s of fanS) for (const side of [-1, 1]) {
      const f = frameAt(s); const lat = side * 3.3;
      const x = f.px + f.rx * lat, z = f.pz + f.rz * lat;
      fanList.push({ x, z, y: 6.18, s, side });
    }
    if (templates.airduct_duct) {
      const grpFan = groupFor('tun');
      const addFanInst = (tpl, offsets, sx, sy, sz) => {
        const t = templates[tpl]; if (!t) return;
        for (const part of t.parts) {
          const im = new THREE.InstancedMesh(part.geo, part.mat, fanList.length * offsets.length);
          let n = 0;
          for (const fn of fanList) {
            const f = frameAt(fn.s);
            const yaw = tangentYaw(f);
            tmpQ.setFromAxisAngle(upVec, yaw);
            for (const dz of offsets) {
              tmpP.set(fn.x + f.tx * dz, fn.y, fn.z + f.tz * dz);
              tmpS.set(sx, sy, sz);
              im.setMatrixAt(n++, tmpM4.compose(tmpP, tmpQ, tmpS));
            }
          }
          im.instanceMatrix.needsUpdate = true;
          if (im.computeBoundingSphere) im.computeBoundingSphere();
          im.layers.set(2);
          grpFan.add(im);
        }
      };
      // duct triple piece 0.37 dia × 1.42 long → ×3.05 = 1.13 m dia × 4.33 m
      addFanInst('airduct_duct', [0], 3.05, 3.05, 3.05);
      // fan faces on both ends
      addFanInst('airduct_fan', [-2.15, 2.15], 2.35, 2.35, 2.35);
    }
    // guard rings (yellow) + impeller disc — procedural merged per fan
    {
      const ringGeo = new THREE.TorusGeometry(0.64, 0.045, 6, 20);
      const ringList = [];
      fanList.forEach((fn) => {
        const f = frameAt(fn.s);
        for (const dz of [-2.05, 0, 2.05]) {
          const g = ringGeo.clone();
          g.rotateX(0);
          // torus lies in XY plane (normal +Z) → align normal to track tangent
          tmpQ.setFromAxisAngle(upVec, tangentYaw(f));
          tmpM4.compose(tmpP.set(fn.x + f.tx * dz, fn.y, fn.z + f.tz * dz), tmpQ, tmpS.set(1, 1, 1));
          g.applyMatrix4(tmpM4);
          ringList.push(g.toNonIndexed());
        }
      });
      if (ringList.length) {
        const gm = mergeGeometries(ringList, false);
        const mm = new THREE.MeshStandardMaterial({ color: 0xffc21a, roughness: 0.42, metalness: 0.45, emissive: 0x5a3c00, emissiveIntensity: 0.6, envMapIntensity: 0.8 });
        mm.name = 'hero_jetfan_guard';
        gm.computeBoundingSphere(); const mesh = new THREE.Mesh(gm, mm); mesh.layers.set(2); mesh.name = 'heroJetFanRings'; grp.add(mesh);
      }
      // impeller disc (dark hub with 6 blades) — merged
      const blades = [];
      for (const fn of fanList) {
        const f = frameAt(fn.s);
        const disc = new THREE.CylinderGeometry(0.56, 0.56, 0.10, 14); disc.rotateX(Math.PI / 2);
        tmpQ.setFromAxisAngle(upVec, tangentYaw(f));
        tmpM4.compose(tmpP.set(fn.x + f.tx * 2.0, fn.y, fn.z + f.tz * 2.0), tmpQ, tmpS.set(1, 1, 1));
        disc.applyMatrix4(tmpM4); blades.push(disc.toNonIndexed());
      }
      const gm = mergeGeometries(blades, false);
      const mm = new THREE.MeshStandardMaterial({ color: 0x23262b, roughness: 0.5, metalness: 0.75, envMapIntensity: 0.6 });
      gm.computeBoundingSphere(); const mesh = new THREE.Mesh(gm, mm); mesh.layers.set(2); grp.add(mesh);
    }
    // 피난구유도등(발광 초록 패널 + 비상구 문구) — 절차 3D 패널, 양쪽 벽 44m 간격
    {
      const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; const cx2 = cv.getContext('2d');
      cx2.fillStyle = '#0a7a3c'; cx2.fillRect(0, 0, 256, 128);
      cx2.strokeStyle = '#d9ffe8'; cx2.lineWidth = 7; cx2.strokeRect(7, 7, 242, 114);
      cx2.fillStyle = '#f0fff6'; cx2.font = 'bold 50px sans-serif'; cx2.textAlign = 'center'; cx2.textBaseline = 'middle';
      cx2.fillText('비상구 ▶', 124, 68);
      const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
      const em = new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color().setRGB(1.25, 1.25, 1.25), side: THREE.DoubleSide, toneMapped: false, fog: true });
      em.name = 'hero_exit_sign';
      const geos = [];
      for (let k = 0; k < 9; k++) {
        const s = 12028 + k * 44; const side = k % 2 ? 1 : -1;
        const f = frameAt(s); const lat = side * 7.42;
        const g = new THREE.PlaneGeometry(0.62, 0.31);
        tmpQ.setFromAxisAngle(upVec, faceYaw(f, side));
        tmpM4.compose(tmpP.set(f.px + f.rx * lat, 2.75, f.pz + f.rz * lat), tmpQ, tmpS.set(1, 1, 1));
        g.applyMatrix4(tmpM4); geos.push(g.toNonIndexed());
      }
      const gm = mergeGeometries(geos, false);
      gm.computeBoundingSphere(); const mesh = new THREE.Mesh(gm, em); mesh.layers.set(0); mesh.name = 'heroExitSigns'; grp.add(mesh);
    }
    // fire hose cabinets
    [[12034, 1], [12078, -1], [12122, 1], [12166, -1], [12210, 1]].forEach(([s, side]) => addT('fire_hose_cabinet', s, side, 7.12, 1.32, 0.62, 0, 0.115));
    // SOS lights
    [[12056, 1], [12148, -1], [12244, 1]].forEach(([s, side]) => addT('tunnel_sos', s, side, 7.02, 0.9, 1.05, 0));
    // cable bridge trays along both walls
    for (let k = 0; k < 14; k++) {
      const s = 12012 + k * 8; // 보어 안쪽 벽면만
      const tpl = 'electric_cables';
      if (!templates[tpl]) break;
      const f = frameAt(s);
      for (const side of [-1, 1]) {
        const lat = side * 5.9;
        addChoice({ bucket: 'tun', tpl, s, x: f.px + f.rx * lat, z: f.pz + f.rz * lat, y: 5.62, yaw: tangentYaw(f), fitH: 0.55, layer: 2 });
      }
    }
    // LED bars + glow points + lights
    {
      const ledGeo = new THREE.BoxGeometry(1.5, 0.09, 0.26);
      const ledMat = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(1.02, 1.14, 1.42), toneMapped: false });
      ledMat.name = 'hero_tunnel_led';
      const list = [];
      // 터널 보어 안쪽(s >= 12,006)에만 배치 — 포털 바깥 밤하늘로 절대 튀어나오지 않는다
      for (let s = 12006; s < 12420; s += 9) for (const lat of [-2.6, 2.6]) {
        const f = frameAt(s);
        list.push({ x: f.px + f.rx * lat, z: f.pz + f.rz * lat, y: 6.56, yaw: tangentYaw(f), s });
      }
      const im = new THREE.InstancedMesh(ledGeo, ledMat, list.length);
      const pos = [];
      list.forEach((it, i) => {
        tmpQ.setFromAxisAngle(upVec, it.yaw);
        im.setMatrixAt(i, tmpM4.compose(tmpP.set(it.x, it.y, it.z), tmpQ, tmpS.set(1, 1, 1)));
        pos.push(it.x, it.y - 0.12, it.z);
      });
      im.instanceMatrix.needsUpdate = true; im.frustumCulled = false; im.layers.set(0); im.name = 'heroTunnelLED';
      grp.add(im);
      const glowMat = new THREE.PointsMaterial({ map: radialTexture(64, [[0, 'rgba(235,244,255,1)'], [0.4, 'rgba(190,215,255,0.4)'], [1, 'rgba(150,190,255,0)']]), color: 0xdfe9ff, size: 1.5, sizeAttenuation: true, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, fog: true });
      const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      const pts = new THREE.Points(pg, glowMat); pg.computeBoundingSphere(); pts.renderOrder = 2; pts.layers.set(0);
      grp.add(pts);
      for (const s of [12024, 12066, 12110, 12198, 12294]) {
        const f = frameAt(s); tunnelLedLights.push({ s, x: f.px, y: 6.4, z: f.pz });
      }
      // green exit glow points + blue SOS glow points
      const gp = [];
      for (let k = 0; k < 9; k++) { const s = 12028 + k * 44; const side = k % 2 ? 1 : -1; const f = frameAt(s); gp.push(f.px + f.rx * side * 7.15, 2.75, f.pz + f.rz * side * 7.15); }
      const gG = new THREE.BufferGeometry(); gG.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3));
      const gM = new THREE.PointsMaterial({ map: radialTexture(64, [[0, 'rgba(120,255,170,1)'], [0.4, 'rgba(40,220,120,0.4)'], [1, 'rgba(20,180,90,0)']]), color: 0x3bff8a, size: 1.1, sizeAttenuation: true, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, fog: true });
      grp.add(Object.assign(new THREE.Points(gG, gM), { frustumCulled: false, renderOrder: 2 }));
      const bp = [];
      [[12056, 1], [12148, -1], [12244, 1]].forEach(([s, side]) => { const f = frameAt(s); bp.push(f.px + f.rx * side * 6.86, 1.1, f.pz + f.rz * side * 6.86); });
      const gB = new THREE.BufferGeometry(); gB.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3));
      const bM = new THREE.PointsMaterial({ map: radialTexture(64, [[0, 'rgba(120,180,255,1)'], [0.4, 'rgba(50,120,255,0.4)'], [1, 'rgba(30,80,220,0)']]), color: 0x3a7bff, size: 1.5, sizeAttenuation: true, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, fog: true });
      grp.add(Object.assign(new THREE.Points(gB, bM), { frustumCulled: false, renderOrder: 2 }));
    }
    // portal Korean sign (서울 지하차도 →) above portal at s 11,994 — atlas cell 28
    {
      const f = frameAt(11994);
      const yaw = Math.atan2(-f.tx, -f.tz);
      pushAtlasQuad(signGeoH, 7.6, 1.9, f.px, 9.0, f.pz, yaw, 28, 4, 8);
      if (!_signBuckets.has('tun')) _signBuckets.set('tun', { H: [], V: [], B: [] });
      _signBuckets.get('tun').H.push([7.6, 1.9, f.px, 9.0, f.pz, yaw, 28]);
      _signBuckets.get('tun').B.push([7.8, 2.1, 0.16, f.px + f.tx * 0.12, 9.0, f.pz + f.tz * 0.12, yaw]);
    }
  }

  // ---------- sky ----------
  let heroSky = null, heroSkyMat = null, heroSkyOn = false, skyHidByHero = false;
  function buildSky() {
    heroSkyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { uTime: { value: 0 }, uInt: { value: 1.0 }, uMoonDir: { value: new THREE.Vector3(-0.42, 0.30, -0.58).normalize() } },
      vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w; }`,
      fragmentShader: `
        precision highp float;
        varying vec3 vDir;
        uniform float uTime; uniform float uInt; uniform vec3 uMoonDir;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
        float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          float a = hash(i), b = hash(i + vec2(1.0, 0.0)), c = hash(i + vec2(0.0, 1.0)), d = hash(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y); }
        float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * vnoise(p); p = p * 2.03 + vec2(17.1, 9.2); a *= 0.5; } return v; }
        void main(){
          vec3 d = normalize(vDir);
          float h = clamp(d.y, -0.12, 1.0);
          // vertical gradient: zenith deep navy → horizon steel blue → warm city haze line
          vec3 zen = vec3(0.0025, 0.0045, 0.012);
          vec3 mid = vec3(0.008, 0.015, 0.034);
          vec3 hor = vec3(0.042, 0.040, 0.048);
          vec3 col = mix(mid, zen, smoothstep(0.05, 0.65, h));
          col = mix(col, hor, pow(smoothstep(0.0, 0.22, 1.0 - h), 3.0) * 0.85);
          // warm sodium haze band right at the city horizon
          col += vec3(0.065, 0.032, 0.012) * pow(max(0.0, 1.0 - abs(h - 0.015) * 9.0), 2.4) * 0.55;
          // two drifting cloud layers (slow wind)
          vec2 uv1 = d.xz / max(0.16, d.y + 0.30) * 0.85 + vec2(uTime * 0.010, uTime * 0.004);
          vec2 uv2 = d.xz / max(0.20, d.y + 0.34) * 1.95 + vec2(uTime * 0.017 + 3.1, -uTime * 0.006);
          float c1 = smoothstep(0.42, 0.86, fbm(uv1));
          float c2 = smoothstep(0.48, 0.92, fbm(uv2));
          float cloud = clamp(c1 * 0.72 + c2 * 0.45, 0.0, 1.0) * smoothstep(0.02, 0.24, h + 0.06);
          vec3 cloudCol = mix(vec3(0.010, 0.014, 0.026), vec3(0.058, 0.040, 0.028), pow(1.0 - smoothstep(0.05, 0.5, h), 2.0) * 0.8);
          col = mix(col, cloudCol, cloud * 0.78);
          // moon disc + soft halo
          float md = dot(d, normalize(uMoonDir));
          col += vec3(0.95, 0.97, 1.0) * smoothstep(0.99955, 0.9998, md) * 0.9;
          col += vec3(0.32, 0.40, 0.55) * pow(max(md, 0.0), 90.0) * 0.22;
          col += vec3(0.10, 0.13, 0.20) * pow(max(md, 0.0), 8.0) * 0.06;
          // sparse stars in gaps above clouds
          vec2 sg = floor(d.xz / max(0.05, d.y + 0.1) * 46.0);
          float st = step(0.994, hash(sg)) * smoothstep(0.25, 0.7, h) * (1.0 - cloud);
          col += vec3(0.75, 0.82, 1.0) * st * 0.35;
          gl_FragColor = vec4(col * uInt, 1.0);
        }`,
    });
    heroSky = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), heroSkyMat);
    heroSky.scale.setScalar(2400);
    heroSky.frustumCulled = false; heroSky.renderOrder = -9; heroSky.visible = false; heroSky.name = 'heroSeoulSky';
    worldRoot.add(heroSky);
  }

  // ---------- light rig (always present → no shader recompiles) ----------
  const rig = { sodium: [], neon: [], tunnel: [] };
  let baseLights = null;
  let dimMats = null;
  function collectBaseLights() {
    baseLights = []; dimMats = [];
    const seen = new Set();
    scene.traverse((o) => {
      if (o.isPointLight || o.isSpotLight || o.isDirectionalLight) {
        let p = o, isHero = false;
        while (p) { if (p === heroRoot || p === tunnelRoot) { isHero = true; break; } p = p.parent; }
        if (!isHero) baseLights.push(o);
        return;
      }
      // 기존 월드의 가산(Additive) 노면 빛 풀·램프 글로우(터널 입구 과노출 원인) — 터널 부근에서 불투명도만 낮춘다
      if ((o.isMesh || o.isInstancedMesh) && o.material && mats && o.material === mats.lampPoolMat && !seen.has(o.material)) {
        seen.add(o.material); dimMats.push({ m: o.material, base: o.material.opacity, f: 0.06 });
      } else if (o.isPoints && o.material && o.material.isPointsMaterial && !seen.has(o.material)) {
        const hx = o.material.color ? o.material.color.getHex() : 0;
        if (hx === 0xffd2a0) { seen.add(o.material); dimMats.push({ m: o.material, base: o.material.opacity, f: 0.25 }); }
      }
    });
  }
  function buildLights() {
    for (let i = 0; i < 4; i++) {
      const l = new THREE.PointLight(0xffb066, 0, 40, 2.0);
      l.position.set(0, 8, 0); l.name = 'heroSodiumLight' + i; heroRoot.add(l); rig.sodium.push(l);
    }
    for (let i = 0; i < 2; i++) {
      const l = new THREE.PointLight(0xff5a3a, 0, 14, 2.0);
      l.position.set(0, 4, 0); l.name = 'heroNeonLight' + i; heroRoot.add(l); rig.neon.push(l);
    }
    for (let i = 0; i < 2; i++) {
      const l = new THREE.PointLight(0xdfe9ff, 0, 26, 2.0);
      l.position.set(0, 6, 0); l.name = 'heroTunnelLight' + i; tunnelRoot.add(l); rig.tunnel.push(l);
    }
  }

  // ---------- L5 spray & ripple rings ----------
  let sprayMesh = null, sprayParts = null, ringMesh = null, ringPts = null, puffTex = null;
  const SPRAY_N = 200, RING_N = 48;
  function buildWeather() {
    puffTex = radialTexture(128, [[0, 'rgba(226,236,250,0.85)'], [0.45, 'rgba(200,220,246,0.42)'], [0.8, 'rgba(170,196,232,0.10)'], [1, 'rgba(150,180,220,0)']]);
    const smat = new THREE.MeshBasicMaterial({ map: puffTex, color: 0x93a7c0, transparent: true, opacity: 0.19, depthWrite: false, fog: true, side: THREE.DoubleSide, blending: THREE.NormalBlending });
    smat.name = 'hero_spray';
    sprayMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), smat, SPRAY_N);
    sprayMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    sprayMesh.frustumCulled = false; sprayMesh.renderOrder = 4; sprayMesh.layers.set(2); sprayMesh.name = 'heroSpray';
    sprayMesh.count = 0;
    heroRoot.add(sprayMesh);
    sprayParts = []; for (let i = 0; i < SPRAY_N; i++) sprayParts.push({ alive: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, max: 0.6, s0: 0.14, s1: 0.8 });
    // ripple rings on wet asphalt
    const rmat = new THREE.MeshBasicMaterial({ map: ringTexture(128), color: 0xbcd4f2, transparent: true, opacity: 0.55, depthWrite: false, fog: true, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    rmat.name = 'hero_rain_ring';
    const rgeo = new THREE.PlaneGeometry(1, 1); rgeo.rotateX(-Math.PI / 2);
    ringMesh = new THREE.InstancedMesh(rgeo, rmat, RING_N);
    ringMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    ringMesh.frustumCulled = false; ringMesh.renderOrder = 2; ringMesh.layers.set(2); ringMesh.name = 'heroRainRings';
    ringMesh.count = 0;
    heroRoot.add(ringMesh);
    ringPts = []; for (let i = 0; i < RING_N; i++) ringPts.push({ alive: false, x: 0, z: 0, age: 0, dur: 0.42, r0: 0.08, r1: 0.55, lat: 0, s: 0 });
  }

  let _fwd = 0;
  function updateWeatherFx(dt) {
    if (!sprayMesh) return;
    const splashOn = layers.L5_splash && active;
    sprayMesh.visible = splashOn; ringMesh.visible = splashOn;
    if (!splashOn) { sprayMesh.count = 0; ringMesh.count = 0; return; }
    const speed = Math.abs(state.speed || 0);
    const f = frameAt(state.s);
    const cx = f.px + f.rx * state.lat, cz = f.pz + f.rz * state.lat;
    // --- emit tyre spray from rear wheels when moving
    if (state.appMode === 'drive' && speed > 8) {
      const rate = Math.min(190, 22 + 140 * Math.min(1, speed / 34));
      _fwd += rate * dt;
      while (_fwd >= 1) {
        _fwd -= 1;
        const p = sprayParts.find((q) => !q.alive); if (!p) break;
        const side = Math.random() < 0.5 ? -1 : 1;
        p.alive = true;
        p.x = cx - f.tx * 1.32 + f.rx * side * 0.86 + (Math.random() - 0.5) * 0.3;
        p.z = cz - f.tz * 1.32 + f.rz * side * 0.86 + (Math.random() - 0.5) * 0.3;
        p.y = 0.14 + Math.random() * 0.12;
        const back = speed * (0.05 + Math.random() * 0.09);
        const up = 0.45 + Math.random() * 1.35;
        const latR = side * (0.35 + Math.random() * 1.15);
        p.vx = -f.tx * back + f.rx * latR; p.vy = up; p.vz = -f.tz * back + f.rz * latR;
        p.max = 0.5 + Math.random() * 0.45; p.life = p.max;
        p.s0 = 0.09 + Math.random() * 0.07; p.s1 = 0.30 + Math.random() * 0.24;
      }
    }
    // --- update spray
    const q = _q, m4 = _m4, v3 = _v3, s3 = _s3;
    let sc = 0;
    q.copy(camera.quaternion);
    for (const p of sprayParts) {
      if (!p.alive) continue;
      p.life -= dt;
      if (p.life <= 0) { p.alive = false; continue; }
      p.vy -= 3.6 * dt;
      p.vx *= (1 - 1.5 * dt); p.vz *= (1 - 1.5 * dt);
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < 0.06) { p.y = 0.06; p.vy *= -0.25; }
      const k = 1 - p.life / p.max;
      const size = p.s0 + (p.s1 - p.s0) * k;
      m4.compose(v3.set(p.x, p.y + size * 0.42, p.z), q, s3.set(size, size, size));
      sprayMesh.setMatrixAt(sc++, m4);
    }
    sprayMesh.count = sc;
    sprayMesh.instanceMatrix.needsUpdate = true;

    // --- ripple rings near camera on the road
    const camS = state.s;
    for (const r of ringPts) {
      if (!r.alive) {
        if (Math.random() < 8.0 * dt * 6) {
          const ss = camS + 6 + Math.random() * 46;
          const ff = frameAt(ss);
          const lat = (Math.random() * 2 - 1) * 6.4;
          r.alive = true; r.age = 0; r.dur = 0.34 + Math.random() * 0.22;
          r.x = ff.px + ff.rx * lat; r.z = ff.pz + ff.rz * lat;
          r.r0 = 0.06 + Math.random() * 0.05; r.r1 = 0.45 + Math.random() * 0.5;
        } else continue;
      }
      r.age += dt;
      if (r.age >= r.dur) { r.alive = false; continue; }
    }
    let rc = 0;
    const rq = _q2; rq.identity();
    for (const r of ringPts) {
      if (!r.alive) continue;
      const k = r.age / r.dur;
      const rad = r.r0 + (r.r1 - r.r0) * k;
      const fade = Math.sin(Math.min(1, k * 1.15) * Math.PI) * (1 - k * 0.35);
      _m4.compose(_v3.set(r.x, 0.03 + 0.006 * rc, r.z), rq, _s3.set(rad * 2.0, 1, rad * 2.0));
      ringMesh.setMatrixAt(rc, _m4);
      ringMesh.setColorAt(rc, _col.setRGB(0.55 * fade, 0.68 * fade, 0.9 * fade));
      rc++;
    }
    ringMesh.count = rc;
    if (!ringMesh.instanceColor) { ringMesh.setColorAt(0, _col.setRGB(0.3, 0.4, 0.6)); ringMesh.instanceColor.needsUpdate = true; }
    ringMesh.instanceMatrix.needsUpdate = true;
    if (ringMesh.instanceColor) ringMesh.instanceColor.needsUpdate = true;
  }

  const upVec = new THREE.Vector3(0, 1, 0);
  const tmpM4 = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpP = new THREE.Vector3(), tmpS = new THREE.Vector3();
  const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m4 = new THREE.Matrix4(), _v3 = new THREE.Vector3(), _s3 = new THREE.Vector3(), _col = new THREE.Color();

  // ---------- activation / update ----------
  function updateObjectVisibility() {
    const show = active && loaded && layers.L1_models;
    heroRoot.visible = show;
    tunnelRoot.visible = active && loaded;
    const skyOn = active && loaded && layers.L3_sky;
    if (heroSky) heroSky.visible = skyOn;
    heroSkyOn = skyOn;
    if (skyOn) { if (skyDome && skyDome.visible) { skyDome.visible = false; skyHidByHero = true; } }
    else if (skyHidByHero && skyDome) { skyDome.visible = true; skyHidByHero = false; }
  }

  function updateLights() {
    const s = ((state.s % L()) + L()) % L();
    const warmOn = layers.L4_warm && active;
    // sodium: nearest 4 lamps ahead/behind (±80m)
    if (warmOn) {
      const cands = sodiumLamps.map((l) => ({ l, d: Math.abs(l.s - s) })).filter((x) => x.d < 90).sort((a, b) => a.d - b.d).slice(0, 4);
      for (let i = 0; i < 4; i++) {
        const L2 = rig.sodium[i];
        if (cands[i]) {
          const l = cands[i].l; L2.position.set(l.x, l.y, l.z);
          L2.intensity = 34 * (1 - Math.min(1, cands[i].d / 90) * 0.35);
        } else L2.intensity = 0;
      }
    } else for (const l of rig.sodium) l.intensity = 0;
    // neon: nearest 2 signs
    if (warmOn) {
      const nc = neonLights.map((n) => ({ n, d: Math.abs(n.s - s) })).filter((x) => x.d < 60).sort((a, b) => a.d - b.d).slice(0, 2);
      for (let i = 0; i < 2; i++) {
        const L2 = rig.neon[i];
        if (nc[i]) { L2.position.set(nc[i].n.x, nc[i].n.y, nc[i].n.z); L2.color.copy(nc[i].n.color); L2.intensity = 8 * (1 - Math.min(1, nc[i].d / 60) * 0.4); }
        else L2.intensity = 0;
      }
    } else for (const l of rig.neon) l.intensity = 0;
    // tunnel LEDs: nearest 2 lights when player near tunnel
    const nearTun = s > 11850 && s < 12380;
    if (active && layers.L4_warm && nearTun) {
      const tc = tunnelLedLights.map((t) => ({ t, d: Math.abs(t.s - s) })).sort((a, b) => a.d - b.d).slice(0, 2);
      for (let i = 0; i < 2; i++) {
        const l = rig.tunnel[i];
        if (tc[i]) { l.position.set(tc[i].t.x, tc[i].t.y, tc[i].t.z); l.intensity = 12; }
        else l.intensity = 0;
      }
    } else for (const l of rig.tunnel) l.intensity = 0;
  }

  function update(dt) {
    if (!loaded) return;
    const want = state.weather === 'seoul_rain';
    if (want !== active) { active = want; updateObjectVisibility(); }
    if (!active) { if (heroSky && heroSky.visible) updateObjectVisibility(); return; }
    updateObjectVisibility();
    const s = ((state.s % L()) + L()) % L();
    // FogExp2: 서울 도심 안개 (히어로 구간) / 터널 보어
    if (scene.fog) {
      const inHero = s >= HERO_S0 - 30 && s <= HERO_S1 + 30;
      const inBore = s >= 12000 && s <= 14400;
      if (inHero) { scene.fog.color.setHex(0x070c16); scene.fog.density = 0.00094; }
      else if (inBore) { scene.fog.color.setHex(0x05070c); scene.fog.density = 0.0005; }
    }
    // 터널 입구(12,000) 부근은 기존 터널/나트륨/헤드라이트가 겹쳐 하이라이트가 날아가므로 노출·기존 광원을 함께 완화
    const dT = Math.abs(s - 12010); const kT = Math.max(0, 1 - dT / 250);
    exposureScale = 1 - 0.50 * kT;
    bloomScale = 1 - 0.78 * kT;
    if (dimMats) for (const d of dimMats) d.m.opacity = d.base * (1 - (1 - d.f) * kT);
    // 환경(IBL) 반사도 함께 낮춤 — 젖은 노면의 HDRI 스페큘러가 터널 입구에서 새하얗게 날아가는 것 방지
    if (envDimPrev !== 1) { scene.environmentIntensity /= envDimPrev; envDimPrev = 1; }
    if (kT > 0.01) { const fe = 1 - 0.8 * kT; scene.environmentIntensity *= fe; envDimPrev = fe; }
    const ov = worldRoot.getObjectByName('v411SeoulOverlay');
    if (ov) {
      ov.traverse((l) => {
        if (!l.isPointLight) return;
        const prev = l.userData.__heroDim || 1;
        if (prev !== 1) l.intensity /= prev;
        if (kT > 0.01) { const f = 1 - 0.9 * kT; l.intensity *= f; l.userData.__heroDim = f; } else l.userData.__heroDim = 1;
      });
    }
    if (baseLights) {
      for (const l of baseLights) {
        const prev = l.userData.__heroDim || 1;
        if (prev !== 1) l.intensity /= prev;
        if (kT > 0.01 && l.isPointLight) { const f = 1 - 0.86 * kT; l.intensity *= f; l.userData.__heroDim = f; }
        else if (kT > 0.01 && l.isSpotLight) { const f = 1 - 0.55 * kT; l.intensity *= f; l.userData.__heroDim = f; }
        else if (kT > 0.01 && l.isDirectionalLight) { const f = 1 - 0.78 * kT; l.intensity *= f; l.userData.__heroDim = f; }
        else l.userData.__heroDim = 1;
      }
    }
    if (heroSky) {
      heroSky.position.copy(camera.position);
      if (heroSkyMat) heroSkyMat.uniforms.uTime.value = state.time || 0;
    }
    updateLights();
    updateWeatherFx(dt);
  }

  // ---------- layer toggles & stats ----------
  function setLayer(name, on) {
    on = !!on;
    if (!(name in layers)) return false;
    layers[name] = on;
    if (name === 'L1_models' || name === 'L3_sky') updateObjectVisibility();
    if (name === 'L2_pbr') {
      for (const r of materialRegistry) {
        r.m.normalMap = on ? r.normalMap : null;
        r.m.roughnessMap = on ? r.roughnessMap : null;
        r.m.needsUpdate = true;
      }
    }
    if (name === 'L4_warm') updateLights();
    if (name === 'L5_splash') updateWeatherFx(0);
    return true;
  }

  function stats() {
    let inst = 0; const names = [];
    for (const [key, tmap] of buckets) for (const [tpl, list] of tmap) { inst += list.length; names.push(tpl + ':' + list.length); }
    let liveSpray = 0; if (sprayParts) for (const p of sprayParts) if (p.alive) liveSpray++;
    let liveRings = 0; if (ringPts) for (const r of ringPts) if (r.alive) liveRings++;
    let activeLights = 0;
    for (const l of [...rig.sodium, ...rig.neon, ...rig.tunnel]) if (l.intensity > 0.01) activeLights++;
    let missingNormal = 0, missingRough = 0;
    for (const r of materialRegistry) { if (!r.normalMap) missingNormal++; if (!r.roughnessMap) missingRough++; }
    return {
      loaded, modelsLoaded: Object.keys(templates).length, modelsExpected: MODELS.length,
      instances: inst, placements: names,
      layers: { ...layers }, lights: activeLights, triggerLights: { sodium: sodiumLamps.length, neon: neonLights.length, tunnel: tunnelLedLights.length },
      particles: { spray: liveSpray, sprayPool: SPRAY_N, rings: liveRings, ringPool: RING_N },
      materials: { total: materialRegistry.length, missingNormal, missingRoughness: missingRough },
      heroActive: active, skyAnimated: heroSkyOn,
    };
  }

  // call after load(): build the instanced buckets (needs templates already loaded)
  const origLoad = load;
  async function loadAll() {
    const n = await origLoad();
    buildSignMeshes();
    buildInstancedBuckets();
    updateObjectVisibility();
    return n;
  }

  return { load: loadAll, update, setLayer, stats, layers, HERO_S0, HERO_S1, get active() { return active; }, get loaded() { return loaded; }, get postEnabled() { return layers.L6_post; }, get exposureScale() { return exposureScale; }, get bloomScale() { return bloomScale; }, root: heroRoot };
}
