// SNOW DRIFT 3D V4.5.1 — CC0 realistic third-person character (adult MakeHuman proportions).
// Assets: kblood/CharacterCreator CC0-1.0 output (https://github.com/kblood/CharacterCreator, master 2026-12-14 —
// built on MakeHuman system assets). Output .glb/.json are CC0-1.0; the generator repository's GPL code is NOT used.
//   assets/character/cc/base_body_anim.glb   one gender-neutral skinned base (53 bones, 12 clips, 11 morphs, _CCZONE)
//   assets/character/cc/hair_*.glb           hair parts (short02 · short04 · long01 · ponytail01)
//   assets/character/cc/clothing_*.glb       clothes (tshirt · hoodie · jeans · shoes · briefs · panties · bra)
//   assets/character/cc/base_body.joints.json  per-morph joint-head offsets (skeleton follows the gender morphs)
//   assets/character/cc/clothing.json · hair.json   catalogs (bodyZone bits, layer/hides rules, colors)
//
// Pipeline (see INTEGRATION_NOTES.md §2):
//   1 load base → 2 catalogs → 3 zero ALL morph influences then apply gender weights → 4 tint materials →
//   5 skeleton offsets at rest from the joints sidecar → 6 mount hair/underwear/outfit parts (rebound to the body
//   skeleton) → 7 `_cczone` triangle mask (body skin under clothes · higher-layer garment covers lower layer) →
//   8 real skinned-vertex grounding (root.y = −minY) → 9 AnimationMixer with the 12 lowercase clips.
//
// Spec JSON: { gender, skin, hairStyle, hairColor, topColor, bottomColor, topStyle } → localStorage `snowdrift3d.character.v1`
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/GLTFLoader.js';

export const CHAR_STORAGE_KEY = 'snowdrift3d.character.v1';
const CC_DIR = './assets/character/cc/';
const BASE_FILE = 'base_body_anim.glb';

export const CHARACTER_OPTIONS = {
  gender: [
    { id: 'm', name: '남성' },
    { id: 'f', name: '여성' },
  ],
  skin: [
    { name: '페일', color: 0xf2d0b8 },
    { name: '라이트', color: 0xe2b592 },
    { name: '웜 베이지', color: 0xd39c72 },
    { name: '허니', color: 0xc0875c },
    { name: '탠', color: 0x9b6746 },
    { name: '딥 브라운', color: 0x6f4933 },
  ],
  hairStyle: [
    { id: 'short02', name: '숏 컷', sex: 'm', file: 'hair_short02.glb' },
    { id: 'short04', name: '슬릭 숏', sex: 'm', file: 'hair_short04.glb' },
    { id: 'long01', name: '롱', sex: 'f', file: 'hair_long01.glb' },
    { id: 'ponytail01', name: '포니테일', sex: 'f', file: 'hair_ponytail01.glb' },
  ],
  hairColor: [
    { name: '블랙', color: 0x14110f },
    { name: '다크 브라운', color: 0x2a1d16 },
    { name: '애쉬 브라운', color: 0x4b4038 },
    { name: '블론드', color: 0xb08e57 },
    { name: '실버', color: 0xb9bfc6 },
    { name: '버건디', color: 0x5c1f2a },
  ],
  topColor: [
    { name: '블랙', color: 0x16181c },
    { name: '차콜', color: 0x2a2e35 },
    { name: '네이비', color: 0x1e2a40 },
    { name: '올리브', color: 0x39402f },
    { name: '버건디', color: 0x4a1f28 },
    { name: '스톤', color: 0xc7c1b4 },
  ],
  bottomColor: [
    { name: '블랙', color: 0x121418 },
    { name: '차콜', color: 0x24272d },
    { name: '슬레이트', color: 0x2e3644 },
    { name: '카키', color: 0x59523f },
  ],
  topStyle: [
    { id: 'tshirt', name: '티셔츠', file: 'clothing_tshirt.glb' },
    { id: 'hoodie', name: '후디', file: 'clothing_hoodie.glb' },
  ],
};

export const DEFAULT_SPEC = { gender: 'm', skin: 2, hairStyle: 0, hairColor: 1, topColor: 1, bottomColor: 1, topStyle: 0 };

// gender morph weights of the two MakeHuman macro corners (INTEGRATION_NOTES §3 — exact values)
export const GENDER_MORPHS = {
  m: { gender_male: 1 },
  f: { gender_female: 1, breast_cup_max: 0.35, breast_firm_max: 0.45, corr_breast_cup_max__breast_firm_max: 0.1575 },
};

function clampIdx(v, n) { const i = Math.round(Number(v)); return Number.isFinite(i) ? Math.max(0, Math.min(n - 1, i)) : 0; }
function hex6(c) { return '#' + (Number(c) & 0xffffff).toString(16).padStart(6, '0'); }

export function normalizeSpec(raw) {
  const s = { ...DEFAULT_SPEC, ...(raw || {}) };
  const gender = s.gender === 'f' ? 'f' : 'm';
  let hairStyle = clampIdx(s.hairStyle, CHARACTER_OPTIONS.hairStyle.length);
  // switching sex remaps a hair index that belongs to the other sex to that sex's first style
  if (CHARACTER_OPTIONS.hairStyle[hairStyle].sex !== gender) {
    const k = CHARACTER_OPTIONS.hairStyle.findIndex((h) => h.sex === gender);
    hairStyle = k >= 0 ? k : 0;
  }
  return {
    gender, skin: clampIdx(s.skin, CHARACTER_OPTIONS.skin.length), hairStyle,
    hairColor: clampIdx(s.hairColor, CHARACTER_OPTIONS.hairColor.length),
    topColor: clampIdx(s.topColor, CHARACTER_OPTIONS.topColor.length),
    bottomColor: clampIdx(s.bottomColor, CHARACTER_OPTIONS.bottomColor.length),
    topStyle: clampIdx(s.topStyle, CHARACTER_OPTIONS.topStyle.length),
  };
}

export function loadCharacterSpec() {
  try {
    const raw = localStorage.getItem(CHAR_STORAGE_KEY);
    if (raw) return normalizeSpec(JSON.parse(raw));
  } catch (e) { /* ignore */ }
  return { ...DEFAULT_SPEC };
}
export function saveCharacterSpec(spec) {
  try { localStorage.setItem(CHAR_STORAGE_KEY, JSON.stringify(normalizeSpec(spec))); return true; } catch (e) { return false; }
}
export function characterGltfUrl() { return CC_DIR + BASE_FILE; }

// ── catalogs (clothing.json / hair.json · copied from the CC0 output) ────────────────────────────────────────
const FALLBACK_ZONES = { feet: 1, legs: 2, hips: 4, torso: 8, coat: 16, underwear_m: 32, underwear_f: 64, bra: 128, shorts: 256, shirt: 512, hoodie: 1024, dress: 2048, jacket: 4096, boots: 8192 };
const FALLBACK_ITEMS = {
  briefs: { id: 'briefs', file: 'clothing_briefs.glb', slot: 'underwear', layer: 0, hidesBodyZones: ['underwear_m'], sex: 'male', colors: { primary: '#2b2b30', secondary: '#c9c9cc' } },
  panties: { id: 'panties', file: 'clothing_panties.glb', slot: 'underwear', layer: 0, hidesBodyZones: ['underwear_f'], sex: 'female', colors: { primary: '#2a2630', secondary: '#b58a9c' } },
  bra: { id: 'bra', file: 'clothing_bra.glb', slot: 'bra', layer: 0, hidesBodyZones: ['bra'], sex: 'female', colors: { primary: '#2a2630', secondary: '#b58a9c' } },
  tshirt: { id: 'tshirt', file: 'clothing_tshirt.glb', slot: 'top', layer: 3, hidesBodyZones: ['torso'], colors: { primary: '#2f5f9e', secondary: '#e08a2c' } },
  hoodie: { id: 'hoodie', file: 'clothing_hoodie.glb', slot: 'top', layer: 4, hidesBodyZones: ['hoodie'], colors: { primary: '#6b7480', secondary: '#4f5660' } },
  jeans: { id: 'jeans', file: 'clothing_jeans.glb', slot: 'bottom', layer: 2, hidesBodyZones: ['legs'], colors: { primary: '#3d5f8c' } },
  shoes: { id: 'shoes', file: 'clothing_shoes.glb', slot: 'shoes', layer: 1, hidesBodyZones: ['feet'], colors: { primary: '#6b3f24', secondary: '#d9d9d9' } },
};
const FALLBACK_UNDERWEAR = { male: ['briefs'], female: ['panties', 'bra'] };

function loadCatalog() {
  const get = (f) => fetch(CC_DIR + f).then((r) => (r.ok ? r.json() : Promise.reject(new Error(f)))).catch(() => null);
  return Promise.all([get('clothing.json'), get('hair.json'), get('base_body.joints.json')]).then(([clothing, hair, joints]) => {
    const cat = { bodyZones: { ...FALLBACK_ZONES }, items: {}, defaultUnderwear: { ...FALLBACK_UNDERWEAR }, hair: hair || null, joints: joints || null };
    if (clothing) {
      if (clothing.bodyZones) Object.assign(cat.bodyZones, clothing.bodyZones);
      for (const it of (clothing.items || [])) if (it && it.id) cat.items[it.id] = it;
      if (clothing.defaultUnderwear) Object.assign(cat.defaultUnderwear, clothing.defaultUnderwear);
    }
    for (const id of Object.keys(FALLBACK_ITEMS)) if (!cat.items[id]) cat.items[id] = FALLBACK_ITEMS[id];
    return cat;
  });
}

// ── material helpers ─────────────────────────────────────────────────────────────────────────────────────────
function eachMat(mesh, fn) {
  const m = mesh && mesh.material;
  if (!m) return;
  if (Array.isArray(m)) m.forEach(fn); else fn(m);
}
function tintGain(mat, fallback) {
  const g = mat && mat.userData && mat.userData.tint ? Number(mat.userData.tint.gain) : NaN;
  return g > 0 ? g : fallback;
}
// color = sRGB(hex) → working(linear) × gain  (normalised neutral textures × color average to the swatch)
function applyTintColor(mat, hex, fallbackGain) {
  if (!mat || !mat.color) return;
  mat.color.set(hex);
  const g = tintGain(mat, fallbackGain);
  if (g && g !== 1) mat.color.multiplyScalar(g);
}
// secondary-colour mask (material extras `ccMask`): red channel × secondary colour · `tint.lining` for back faces
function upgradeCloth(mat, maskTex) {
  if (!mat || mat.userData.__ccCloth) return;
  mat.userData.__ccCloth = true;
  const lining = Math.min(1, Math.max(0, Number(mat.userData && mat.userData.tint && mat.userData.tint.lining) || 0));
  const U = { uSecColor: { value: new THREE.Color(1, 1, 1) }, uSecMask: { value: maskTex }, uSecLining: { value: lining } };
  mat.userData.secUniforms = U;
  if (maskTex) {
    maskTex.colorSpace = THREE.NoColorSpace;
    mat.onBeforeCompile = (program) => {
      program.uniforms.uSecColor = U.uSecColor; program.uniforms.uSecMask = U.uSecMask; program.uniforms.uSecLining = U.uSecLining;
      const hook = '#include <map_fragment>';
      const decl = 'uniform vec3 uSecColor;\nuniform sampler2D uSecMask;\nuniform float uSecLining;\n';
      const body = [
        hook,
        '#ifdef USE_MAP',
        '  float secW = texture2D(uSecMask, vMapUv).r;',
        '  if (!gl_FrontFacing) secW = max(secW, uSecLining);',
        '  diffuseColor.rgb = mix(diffuseColor.rgb, sampledDiffuseColor.rgb * uSecColor, secW);',
        '#endif',
      ].join('\n');
      program.fragmentShader = decl + program.fragmentShader.replace(hook, body);
    };
    mat.customProgramCacheKey = () => 'ccClothMask';
  }
  mat.side = THREE.DoubleSide;
  mat.needsUpdate = true;
}
function setClothColors(mat, primary, secondary) {
  if (!mat || !mat.color) return;
  const g = tintGain(mat, 1);
  mat.color.set(primary); mat.color.multiplyScalar(g);
  const U = mat.userData && mat.userData.secUniforms;
  if (U && secondary) U.uSecColor.value.set(secondary).multiplyScalar(g);
}

// the base (skin/eyes/etc.) mesh materials from the CharacterCreator output
function baseMatRole(mat) {
  const n = (mat && mat.name) || '';
  if (n === 'Skin') return 'skin';
  if (n.startsWith('Hair')) return 'hair';
  if (n === 'Eyebrow') return 'brow';
  if (n === 'Eyelash') return 'lash';
  if (n === 'Iris') return 'iris';
  return null;
}

// ── character controller ─────────────────────────────────────────────────────────────────────────────────────
const CLIP_NAMES = ['idle', 'walk', 'run', 'jump', 'fall', 'land', 'walk_back', 'strafe_left', 'strafe_right', 'idle_look', 'idle_breathe', 'idle_fidget'];
const ONESHOT_CLIPS = { jump: true, land: true };

export async function loadPlayerCharacter(scene, opts = {}) {
  let spec = normalizeSpec(opts.spec || loadCharacterSpec());
  const loader = new GLTFLoader();
  const catalog = await loadCatalog();
  const assetsState = { loaded: [], pending: [] };
  const partCache = {};                    // file → { gltf, meshes }  (raw part GLBs + created SkinnedMeshes)
  const pendingParts = {};

  const group = new THREE.Group(); group.name = opts.name || 'playerCharacter';
  group.visible = false; scene.add(group);

  const state = {
    loaded: true, clipNames: [], clips: {}, mode: 'idle', transitions: 0, time: 0,
    blinks: 0, blinkValue: 0, blinkPeak: 0, blinkActive: false, nextBlinkIn: 2 + Math.random() * 4, blinkDur: 0.15,
    hiddenMask: 0, baseTris: { before: 0, after: 0 }, girls: 0,
  };
  let root = null, mixer = null, actions = {}, mode = 'idle';
  let base = null;                         // { root, body, skinned, sk, rest, origIndex, zones }
  const mounted = { hair: null, clothes: {} };
  let morphState = { gender_male: 0, gender_female: 0, breast_cup_max: 0, breast_firm_max: 0, corr_breast_cup_max__breast_firm_max: 0, blink_left: 0, blink_right: 0 };
  let skelInfo = { bones: 0, maxOffset: 0, neckOffset: 0, neckY: 0 };
  let lookQueue = Promise.resolve();
  let lastTints = {};

  const ctrl = {
    group, state,
    get root() { return root; }, get mixer() { return mixer; }, get actions() { return actions; },
    get spec() { return { ...spec }; }, height: 1.676,
    get clipNames() { return state.clipNames; },
    get ground() { return root && root.userData ? root.userData.ground || null : null; },
    measure: () => (root ? measureSkinned(root) : null),
    setMode, update, setSpec, apply, dispose, forceBlink, info, assets,
  };

  // ── real skinned-vertex measure (morph + skinning + bone transforms applied) ──────────────────────────────
  function measureSkinned(rt) {
    let minY = Infinity, maxY = -Infinity, samples = 0, meshes = 0;
    const v = new THREE.Vector3();
    rt.updateMatrixWorld(true);
    rt.traverse((o) => {
      if (!o.isSkinnedMesh || !o.visible || !o.geometry || !o.geometry.attributes || !o.geometry.attributes.position) return;
      if (o.userData && o.userData.v451Detached) return;
      meshes += 1;
      if (o.skeleton && typeof o.skeleton.update === 'function') o.skeleton.update();
      const pos = o.geometry.attributes.position; const count = pos.count;
      for (let i = 0; i < count; i += 1) {
        v.fromBufferAttribute(pos, i);
        if (typeof o.applyBoneTransform === 'function') o.applyBoneTransform(i, v);
        v.applyMatrix4(o.matrixWorld);
        if (v.y < minY) minY = v.y;
        if (v.y > maxY) maxY = v.y;
        samples += 1;
      }
    });
    return { minY, maxY, samples, meshes };
  }

  // ── morph weights: every SkinnedMesh carries the same 11 lowercase names ──────────────────────────────────
  function setMeshMorphs(mesh, weights) {
    const inf = mesh.morphTargetInfluences, dict = mesh.morphTargetDictionary;
    if (!inf || !dict) return;
    inf.fill(0);
    for (const k of Object.keys(weights)) { const i = dict[k]; if (i !== undefined) inf[i] = weights[k]; }
  }
  function pushMorphs() {
    if (!root) return;
    root.traverse((o) => { if (o.isSkinnedMesh && !o.userData.v451Detached) setMeshMorphs(o, morphState); });
  }
  function setBlinkValue(v) {
    state.blinkValue = v;
    if (v > state.blinkPeak) state.blinkPeak = v;
    if (!root) return;
    root.traverse((o) => {
      if (!o.isSkinnedMesh || o.userData.v451Detached) return;
      const d = o.morphTargetDictionary, inf = o.morphTargetInfluences;
      if (!d || !inf) return;
      const a = d.blink_left, b = d.blink_right;
      if (a !== undefined) inf[a] = v;
      if (b !== undefined) inf[b] = v;
    });
  }
  function triggerBlink() {
    state.blinkActive = true; state.blinkDur = 0.12 + Math.random() * 0.06; state.blinkT = state.blinkDur; state.blinks += 1;
  }
  function forceBlink() { triggerBlink(); return { blinkDur: state.blinkDur, nextBlinkIn: state.nextBlinkIn }; }

  // ── skeleton offsets: joint heads follow the gender morphs (base_body.joints.json, applied at rest) ────────
  function takeRestSnapshot() {
    const bones = base.sk.bones;
    root.updateMatrixWorld(true);
    const rootInv = new THREE.Matrix4().copy(root.matrixWorld).invert();
    const restPos = bones.map((b) => b.position.clone());
    const restRel = bones.map((b) => new THREE.Matrix4().multiplyMatrices(rootInv, b.matrixWorld));
    const origInv = base.sk.boneInverses.map((m) => m.clone());
    const toParent = bones.map((b) => {
      if (!b.parent) return new THREE.Matrix4();
      const rel = new THREE.Matrix4().multiplyMatrices(rootInv, b.parent.matrixWorld);
      rel.setPosition(0, 0, 0);
      return rel.invert();
    });
    base.rest = { restPos, restRel, origInv, toParent, boneIdx: new Map(bones.map((b, i) => [b, i])), nameIdx: new Map(bones.map((b, i) => [b.name, i])) };
  }
  function applySkeletonOffsets(weights) {
    const joints = catalog.joints;
    if (!joints || !base || !base.rest) return;
    const bones = base.sk.bones, R = base.rest;
    const delta = bones.map(() => new THREE.Vector3());
    for (const morph of Object.keys(weights)) {
      const w = weights[morph]; if (!w) continue;
      const offs = joints.morphs && joints.morphs[morph]; if (!offs) continue;
      for (const name of Object.keys(offs)) {
        const i = R.nameIdx.get(name); if (i === undefined) continue;
        const d = offs[name];
        delta[i].x += w * d[0]; delta[i].y += w * d[1]; delta[i].z += w * d[2];
      }
    }
    let maxOff = 0;
    bones.forEach((b, i) => {
      const pi = R.boneIdx.get(b.parent);
      const t = delta[i].clone();
      if (pi !== undefined) t.sub(delta[pi]);
      t.applyMatrix4(R.toParent[i]);
      b.position.copy(R.restPos[i]).add(t);
      const l = delta[i].length(); if (l > maxOff) maxOff = l;
    });
    root.updateMatrixWorld(true);
    const tr = new THREE.Matrix4(), m = new THREE.Matrix4();
    bones.forEach((b, i) => {
      const d = delta[i];
      tr.makeTranslation(-d.x, -d.y, -d.z);
      m.copy(R.restRel[i]).invert().multiply(tr).multiply(R.restRel[i]).multiply(R.origInv[i]);
      base.sk.boneInverses[i].copy(m);
    });
    base.sk.needsUpdate = true;
    const neckI = R.nameIdx.get('neck_01');
    skelInfo = { bones: bones.length, maxOffset: +maxOff.toFixed(5), neckOffset: neckI !== undefined ? +(delta[neckI].y).toFixed(5) : 0, neckY: 0 };
  }

  // ── parts (hair · clothes): rebind the part's own skeleton copy onto the body skeleton ─────────────────────
  function bindToSkeleton(part, body) {
    const skel = body.skeleton, own = part.skeleton;
    if (!own) return [];
    if (part.userData.v451Bound) return [];
    const idx = new Map(); skel.bones.forEach((b, i) => idx.set(b.name, i));
    const map = own.bones.map((b) => idx.get(b.name));
    const missing = own.bones.filter((b, i) => map[i] === undefined).map((b) => b.name);
    if (missing.length) return missing;
    const a = part.geometry.attributes.skinIndex;
    if (a) {
      let remapped = false;
      for (let i = 0; i < a.array.length; i += 1) { const nv = map[a.array[i]]; if (nv !== a.array[i]) { a.array[i] = nv; remapped = true; } }
      if (remapped) a.needsUpdate = true;
    }
    part.bind(skel, body.bindMatrix);
    part.userData.v451Bound = true;
    return [];
  }

  async function loadPartGltf(file) {
    if (partCache[file]) return partCache[file];
    if (!pendingParts[file]) {
      assetsState.pending = Object.keys(pendingParts).concat([file]);
      pendingParts[file] = loader.loadAsync(CC_DIR + file).then((gltf) => {
        partCache[file] = { gltf, inst: null };
        delete pendingParts[file];
        if (!assetsState.loaded.includes(file)) assetsState.loaded.push(file);
        assetsState.pending = Object.keys(pendingParts);
        return partCache[file];
      }).catch((e) => { delete pendingParts[file]; assetsState.pending = Object.keys(pendingParts); throw e; });
    }
    return pendingParts[file];
  }

  async function ensurePartInstance(file, kind, id, item) {
    const rec = await loadPartGltf(file);
    if (rec.inst) return rec.inst;
    const list = []; rec.gltf.scene.traverse((o) => { if (o.isSkinnedMesh) list.push(o); });
    const meshes = [];
    for (const m of list) {
      m.removeFromParent();
      m.position.copy(base.body.position); m.quaternion.copy(base.body.quaternion); m.scale.copy(base.body.scale);
      base.body.parent.add(m);
      m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true;
      bindToSkeleton(m, base.body);
      setMeshMorphs(m, morphState);
      if (kind === 'hair') {
        eachMat(m, (mat) => applyTintColor(mat, hex6(CHARACTER_OPTIONS.hairColor[spec.hairColor].color), 2.0));
      } else {
        const mats = []; eachMat(m, (mat) => mats.push(mat));
        for (const mat of mats) {
          const mi = mat.userData && mat.userData.ccMask ? mat.userData.ccMask.index : undefined;
          let tex = null;
          if (mi !== undefined && rec.gltf.parser && rec.gltf.parser.getDependency) {
            try { tex = await rec.gltf.parser.getDependency('texture', mi); } catch (e) { tex = null; }
          }
          upgradeCloth(mat, tex);
        }
      }
      m.userData.v451Part = { kind, id, file };
      meshes.push(m);
    }
    rec.inst = { kind, id, file, meshes, item: item || null };
    return rec.inst;
  }

  function unmountPart(inst) {
    if (!inst) return;
    for (const m of inst.meshes) { m.userData.v451Detached = true; if (m.parent) m.parent.remove(m); }
  }
  function remountPart(inst) {
    if (!inst) return;
    for (const m of inst.meshes) {
      m.userData.v451Detached = false;
      if (m.parent !== base.body.parent) base.body.parent.add(m);
    }
  }

  function wantedClothes(sp) {
    const ids = [];
    const uw = catalog.defaultUnderwear[sp.gender === 'f' ? 'female' : 'male'] || [];
    for (const id of uw) ids.push(id);
    ids.push(CHARACTER_OPTIONS.topStyle[sp.topStyle].id);
    ids.push('jeans', 'shoes');
    return ids;
  }
  function clothItem(id) { return catalog.items[id] || FALLBACK_ITEMS[id] || null; }
  function zoneMaskOf(item) {
    let m = 0;
    for (const z of (item && item.hidesBodyZones) || []) m |= (catalog.bodyZones[z] || 0);
    return m;
  }

  function reconcileLook() {
    const sp = spec;
    const hairDef = CHARACTER_OPTIONS.hairStyle[sp.hairStyle];
    // hair
    if (mounted.hair && mounted.hair.id !== hairDef.id) { unmountPart(mounted.hair); mounted.hair = null; }
    const wantClothes = wantedClothes(sp);
    for (const id of Object.keys(mounted.clothes)) if (!wantClothes.includes(id)) { unmountPart(mounted.clothes[id]); delete mounted.clothes[id]; }
    // (re)mount — async loads may be pending; mount them in parallel then re-check the spec
    const jobs = [];
    if (!mounted.hair) jobs.push(ensurePartInstance(hairDef.file, 'hair', hairDef.id, null).then((inst) => { if (spec === sp) { remountPart(inst); mounted.hair = inst; } }));
    for (const id of wantClothes) if (!mounted.clothes[id]) {
      const it = clothItem(id); if (!it) continue;
      jobs.push(ensurePartInstance(it.file, 'cloth', id, it).then((inst) => { if (spec === sp && wantedClothes(spec).includes(id)) { remountPart(inst); mounted.clothes[id] = inst; } }));
    }
    return Promise.all(jobs).then(() => {
      if (spec !== sp) return reconcileLook();
      applyClothRules();
      applyAllTints();
      pushMorphs();
      return true;
    });
  }

  // hidden body zones (body skin triangles removed) + layer covering (a higher-layer garment cuts the lower one)
  function hiddenMaskFor() {
    let mask = 0;
    for (const id of Object.keys(mounted.clothes)) {
      const it = clothItem(id);
      mask |= zoneMaskOf(it);
      // the hoodie is a single-layer top swap: it covers the tee area of the torso as well
      if (id === 'hoodie') mask |= (catalog.bodyZones.torso || 0);
    }
    return mask;
  }
  function applyClothRules() {
    if (!base) return;
    // 1) body skin triangles under the worn garments
    const mask = hiddenMaskFor();
    if (mask !== state.hiddenMask) {
      state.hiddenMask = mask;
      const src = base.origIndex, z = base.zones;
      const keep = [];
      for (let i = 0; i < src.length; i += 3) {
        const a = src[i], b = src[i + 1], c = src[i + 2];
        if (((z[a] & mask) !== 0) && ((z[b] & mask) !== 0) && ((z[c] & mask) !== 0)) continue;
        keep.push(a, b, c);
      }
      const T = src.constructor;
      base.body.geometry.setIndex(new THREE.BufferAttribute(T.from(keep), 1));
      state.baseTris = { before: src.length / 3, after: keep.length / 3, hiddenMask: mask };
    }
    // 2) layer covering — a garment drops triangles whose _cczone carries a worn higher-layer garment's zone bits
    const worn = Object.keys(mounted.clothes).map((id) => ({ id, item: clothItem(id), layer: (clothItem(id) || {}).layer || 0 })).sort((a, b) => a.layer - b.layer);
    for (const g of worn) {
      let cut = 0;
      for (const h of worn) if (h.layer > g.layer) cut |= zoneMaskOf(h.item);
      applyPartZoneCut(g.id, cut);
    }
  }
  function applyPartZoneCut(id, cutMask) {
    const inst = mounted.clothes[id]; if (!inst) return;
    for (const m of inst.meshes) {
      const geo = m.geometry;
      const zAttr = geo.attributes && geo.attributes._cczone;
      if (!geo.index) continue;
      if (!m.userData.v451OrigIndex) m.userData.v451OrigIndex = geo.index.array.slice();
      const orig = m.userData.v451OrigIndex;
      if (m.userData.v451CutMask === cutMask) continue;
      m.userData.v451CutMask = cutMask;
      if (!cutMask || !zAttr) { geo.setIndex(new THREE.BufferAttribute(orig.constructor.from(orig), 1)); continue; }
      const z = zAttr.array; const keep = [];
      for (let i = 0; i < orig.length; i += 3) {
        const a = orig[i], b = orig[i + 1], c = orig[i + 2];
        if (((z[a] & cutMask) !== 0) && ((z[b] & cutMask) !== 0) && ((z[c] & cutMask) !== 0)) continue;
        keep.push(a, b, c);
      }
      geo.setIndex(new THREE.BufferAttribute(orig.constructor.from(keep), 1));
    }
  }

  function applyAllTints() {
    const O = CHARACTER_OPTIONS;
    const skinHex = hex6(O.skin[spec.skin].color), hairHex = hex6(O.hairColor[spec.hairColor].color);
    const topHex = hex6(O.topColor[spec.topColor].color), bottomHex = hex6(O.bottomColor[spec.bottomColor].color);
    for (const m of base.skinned) {
      eachMat(m, (mat) => {
        const r = baseMatRole(mat); if (!r) return;
        if (r === 'skin') applyTintColor(mat, skinHex, 1.6129);
        else if (r === 'hair') applyTintColor(mat, hairHex, 2.0);
        else if (r === 'brow') applyTintColor(mat, hairHex, 1.8182);
        else if (r === 'lash') applyTintColor(mat, '#1c1510', 1.8182);
        else if (r === 'iris') applyTintColor(mat, '#4a2f19', 2.2222);
      });
    }
    if (mounted.hair) for (const m of mounted.hair.meshes) eachMat(m, (mat) => applyTintColor(mat, hairHex, 2.0));
    for (const id of Object.keys(mounted.clothes)) {
      const inst = mounted.clothes[id];
      for (const m of inst.meshes) eachMat(m, (mat) => {
        const tint = (mat.userData && mat.userData.tint) || {};
        const item = clothItem(id) || {};
        let primary = tint.default || (item.colors && item.colors.primary) || '#808080';
        if (id === 'tshirt' || id === 'hoodie') primary = topHex;
        else if (id === 'jeans') primary = bottomHex;
        const secondary = tint.secondaryDefault || (item.colors && item.colors.secondary) || null;
        setClothColors(mat, primary, secondary);
      });
    }
    lastTints = { skin: skinHex, hair: hairHex, top: topHex, bottom: bottomHex };
  }

  function allSkinned() { const a = []; if (root) root.traverse((o) => { if (o.isSkinnedMesh && !o.userData.v451Detached) a.push(o); }); return a; }

  // ── animations ────────────────────────────────────────────────────────────────────────────────────────────
  function buildActions(gltf) {
    mixer = new THREE.AnimationMixer(root);
    actions = {};
    const byName = {};
    for (const a of gltf.animations) byName[a.name] = a;
    state.clipNames = gltf.animations.map((a) => a.name);
    state.clips = {};
    for (const name of CLIP_NAMES) {
      const clip = byName[name]; if (!clip) { state.clips[name] = false; continue; }
      const act = mixer.clipAction(clip);
      if (ONESHOT_CLIPS[name]) { act.setLoop(THREE.LoopOnce, 1); act.clampWhenFinished = true; }
      else act.setLoop(THREE.LoopRepeat, Infinity);
      act.enabled = true; act.setEffectiveWeight(0);
      actions[name] = act; state.clips[name] = true;
    }
    mixer.addEventListener('finished', (e) => {
      if (mode !== 'idle' && actions[mode] && e.action === actions[mode]) setMode('idle');
    });
    for (const name of CLIP_NAMES) if (actions[name] && !state.clips[name]) state.clips[name] = false;
    mode = 'idle'; state.mode = 'idle';
    if (actions.idle) { actions.idle.reset(); actions.idle.setEffectiveWeight(1); actions.idle.play(); }
  }

  function setMode(next) {
    if (!actions[next] || next === mode) return mode;
    const prev = actions[mode], cur = actions[next];
    if (prev) prev.fadeOut(0.18);
    cur.reset(); cur.enabled = true; cur.setEffectiveWeight(1); cur.fadeIn(0.18); cur.play();
    mode = next; state.mode = next; state.transitions += 1;
    return mode;
  }

  function update(dt) {
    state.time += dt;
    // natural blink: 2–6 s random interval, eyes close 120–180 ms
    if (state.blinkActive) {
      state.blinkT -= dt;
      const p = 1 - Math.max(0, state.blinkT) / state.blinkDur;
      const w = Math.sin(Math.PI * Math.min(1, Math.max(0, p)));
      setBlinkValue(w);
      if (state.blinkT <= 0) { setBlinkValue(0); state.blinkActive = false; state.nextBlinkIn = 2 + Math.random() * 4; }
    } else {
      state.nextBlinkIn -= dt;
      if (state.nextBlinkIn <= 0) triggerBlink();
    }
    if (mixer) mixer.update(dt);
  }

  async function setSpec(patch, o = {}) {
    const prev = spec;
    const next = normalizeSpec({ ...spec, ...(patch || {}) });
    spec = next;
    if (next.gender !== prev.gender) {
      // gender morphs move the skeleton (neck ±6.9 cm) — re-apply the rest-pose offsets from the sidecar
      morphState.gender_male = GENDER_MORPHS[next.gender].gender_male || 0;
      morphState.gender_female = GENDER_MORPHS[next.gender].gender_female || 0;
      morphState.breast_cup_max = GENDER_MORPHS[next.gender].breast_cup_max || 0;
      morphState.breast_firm_max = GENDER_MORPHS[next.gender].breast_firm_max || 0;
      morphState.corr_breast_cup_max__breast_firm_max = GENDER_MORPHS[next.gender].corr_breast_cup_max__breast_firm_max || 0;
      applySkeletonOffsets(GENDER_MORPHS[next.gender]);
      state.girls += 1;
    }
    lookQueue = lookQueue.then(() => reconcileLook(), () => reconcileLook());
    await lookQueue;
    if (o.persist !== false) saveCharacterSpec(spec);
    return { ...spec };
  }
  async function apply() { return setSpec(spec); }

  function info() {
    const O = CHARACTER_OPTIONS;
    let neckY = null, neckRestY = null;
    if (base) {
      const i = base.rest.nameIdx.get('neck_01');
      if (i !== undefined) { root.updateMatrixWorld(true); const v = new THREE.Vector3(); base.sk.bones[i].getWorldPosition(v); neckY = +v.y.toFixed(4); }
      neckRestY = +(base.rest.restPos.length ? base.rest.restPos[base.rest.nameIdx.get('neck_01')].y : 0).toFixed(4);
    }
    const meshList = allSkinned().map((m) => ({ name: m.name, tris: m.geometry.index ? m.geometry.index.count / 3 : m.geometry.attributes.position.count / 3, verts: m.geometry.attributes.position.count, part: (m.userData.v451Part || null) }));
    const matColors = {};
    if (root) {
      for (const m of [base.body]) eachMat(m, (mat) => { if (baseMatRole(mat) === 'skin') matColors.Skin = '#' + mat.color.getHexString(); });
      if (mounted.hair) eachMat(mounted.hair.meshes[0], (mat) => { matColors.Hair = '#' + mat.color.getHexString(); });
      for (const id of Object.keys(mounted.clothes)) eachMat(mounted.clothes[id].meshes[0], (mat) => { matColors['Cloth_' + id] = '#' + mat.color.getHexString(); });
    }
    return {
      gender: spec.gender, spec: { ...spec }, rootY: root ? +root.position.y.toFixed(4) : 0, ground: root && root.userData ? root.userData.ground || null : null,
      height: state.ground ? +state.ground.height.toFixed(4) : null,
      morphs: { ...morphState, blink_left: state.blinkValue, blink_right: state.blinkValue },
      blink: { count: state.blinks, value: +state.blinkValue.toFixed(3), peak: +state.blinkPeak.toFixed(3), active: state.blinkActive, nextIn: +state.nextBlinkIn.toFixed(2), dur: +state.blinkDur.toFixed(3) },
      skeleton: { ...skelInfo, neckY, neckRestY },
      parts: { hair: mounted.hair ? mounted.hair.id : null, clothes: Object.keys(mounted.clothes), hairFile: mounted.hair ? mounted.hair.file : null, clothFiles: Object.keys(mounted.clothes).map((k) => mounted.clothes[k].file) },
      hiddenMask: state.hiddenMask, baseTris: { ...state.baseTris },
      clips: { ...state.clips }, clipNames: state.clipNames.slice(), actions: Object.keys(actions), mode: state.mode, transitions: state.transitions,
      timeScales: Object.fromEntries(Object.entries(actions).map(([k, a]) => [k, +a.timeScale.toFixed(3)])),
      meshes: meshList, totalTris: Math.round(meshList.reduce((s, m) => s + m.tris, 0)),
      tints: { ...lastTints }, matColors,
      options: { hairStyles: O.hairStyle.map((h) => ({ id: h.id, name: h.name, sex: h.sex })), topStyle: O.topStyle.map((t) => ({ id: t.id, name: t.name })) },
      assets: assets(),
    };
  }

  function assets() {
    return { loaded: assetsState.loaded.slice(), pending: assetsState.pending.slice(), base: !!base, gender: spec.gender };
  }
  function dispose() { if (root) { group.remove(root); root = null; } if (mixer) { try { mixer.stopAllAction(); } catch (e) { /* */ } } scene.remove(group); }

  // ── load: base → morph init (all zero!) → tints → rest snapshot → skeleton offsets → parts → ground → mixer ──
  assetsState.pending.push(BASE_FILE);
  const gltf = await loader.loadAsync(CC_DIR + BASE_FILE);
  assetsState.loaded.push(BASE_FILE); assetsState.pending = [];
  root = gltf.scene; root.name = 'ccArmature';
  const skinned = []; root.traverse((o) => { if (o.isSkinnedMesh) skinned.push(o); });
  const body = skinned.find((o) => o.name === 'Body') || skinned[0];
  for (const m of skinned) {
    m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true;
    if (m.morphTargetInfluences) m.morphTargetInfluences.fill(0);      // GLB default weights can be all 1 → zero first
  }
  const zAttr = body.geometry.attributes._cczone || body.geometry.attributes._CCZONE || null;
  const zones = zAttr ? zAttr.array : null;
  base = { root, body, skinned, sk: body.skeleton, zones, origIndex: body.geometry.index ? body.geometry.index.array.slice() : null };
  state.baseTris = { before: base.origIndex ? base.origIndex.length / 3 : 0, after: base.origIndex ? base.origIndex.length / 3 : 0, hiddenMask: 0 };
  // gender morph weights
  const gw = GENDER_MORPHS[spec.gender];
  morphState.gender_male = gw.gender_male || 0; morphState.gender_female = gw.gender_female || 0;
  morphState.breast_cup_max = gw.breast_cup_max || 0; morphState.breast_firm_max = gw.breast_firm_max || 0;
  morphState.corr_breast_cup_max__breast_firm_max = gw.corr_breast_cup_max__breast_firm_max || 0;
  pushMorphs();
  // rest snapshot (before any animation) → skeleton offsets
  group.add(root);
  takeRestSnapshot();
  applySkeletonOffsets(gw);
  // parts + rules + tints
  await (lookQueue = lookQueue.then(() => reconcileLook(), () => reconcileLook()));
  // rest-pose grounding from the real skinned vertices (morph · skeleton offsets · parts applied)
  root.position.set(0, 0, 0); root.updateMatrixWorld(true);
  const restM = measureSkinned(root);
  root.position.y = -restM.minY; root.updateMatrixWorld(true);
  state.ground = { minY: restM.minY, rootY: root.position.y, height: restM.maxY - restM.minY, samples: restM.samples, meshes: restM.meshes };
  root.userData.ground = state.ground;
  ctrl.height = restM.maxY - restM.minY;
  // animation clips
  buildActions(gltf);
  if (!actions.idle) { /* fall back to the first loop clip */ }
  return ctrl;
}
