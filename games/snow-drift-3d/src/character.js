// SNOW DRIFT 3D V4.1.1 — customisable third-person player character (CC0).
// Base models: Quaternius "Ultimate Animated Character Pack" — Casual_Male.glb / Casual_Female.glb
// (CC0 1.0, mirrored by Cinevva CDN). Same 23-bone humanoid rig, 17 clips each (incl. Idle / Walk / Run),
// 6 separate materials (Skin · Shirt · Pants · Belt · Face · Hair) → skin tone, hair style/colour and
// top/bottom colours are pure data. Hairstyles: short (male hair), bob / medium / long (female hair,
// length-scaled around the crown). Spec JSON: { gender, skin, hairStyle, hairColor, topColor, bottomColor }
// persisted in localStorage `snowdrift3d.character.v1` (ready for V4.2 multiplayer sync).
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/GLTFLoader.js';

export const CHAR_STORAGE_KEY = 'snowdrift3d.character.v1';

export const CHARACTER_OPTIONS = {
  gender: [
    { id: 'm', name: '남성', file: './assets/character/character_m.glb' },
    { id: 'f', name: '여성', file: './assets/character/character_f.glb' },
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
    { id: 'short', name: '숏' },
    { id: 'bob', name: '보브' },
    { id: 'medium', name: '미디엄' },
    { id: 'long', name: '롱' },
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
};

export const DEFAULT_SPEC = { gender: 'm', skin: 2, hairStyle: 0, hairColor: 1, topColor: 1, bottomColor: 1 };

function clampIdx(v, n) { const i = Math.round(Number(v)); return Number.isFinite(i) ? Math.max(0, Math.min(n - 1, i)) : 0; }
export function normalizeSpec(raw) {
  const s = { ...DEFAULT_SPEC, ...(raw || {}) };
  const out = {
    gender: s.gender === 'f' ? 'f' : 'm',
    skin: clampIdx(s.skin, CHARACTER_OPTIONS.skin.length),
    hairStyle: clampIdx(s.hairStyle, CHARACTER_OPTIONS.hairStyle.length),
    hairColor: clampIdx(s.hairColor, CHARACTER_OPTIONS.hairColor.length),
    topColor: clampIdx(s.topColor, CHARACTER_OPTIONS.topColor.length),
    bottomColor: clampIdx(s.bottomColor, CHARACTER_OPTIONS.bottomColor.length),
  };
  if (typeof s.hairStyle === 'string') {
    const i = CHARACTER_OPTIONS.hairStyle.findIndex((h) => h.id === s.hairStyle);
    if (i >= 0) out.hairStyle = i;
  }
  return out;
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
export function characterGltfUrl(gender) {
  const o = CHARACTER_OPTIONS.gender.find((g) => g.id === (gender === 'f' ? 'f' : 'm')) || CHARACTER_OPTIONS.gender[0];
  return o.file;
}

// ------------------------------------------------------------------ hair geometry per style (cached, shared)
// male hair = short · female hair scaled around the crown = bob (0.60) / medium (0.80) / long (1.0)
const HAIR_SCALE = { short: 1, bob: 0.6, medium: 0.8, long: 1 };
const hairSource = { short: 'm', long: 'f', bob: 'f', medium: 'f' };
const hairGeoCache = {};
function buildHairGeometry(styleId, localGltf) {
  if (hairGeoCache[styleId]) return hairGeoCache[styleId];
  const gkey = hairSource[styleId] || 'f';
  const gltf = localGltf[gkey];
  if (!gltf) return null;
  let src = null;
  gltf.scene.traverse((o) => { if (o.isSkinnedMesh && o.material && o.material.name === 'Hair') src = o; });
  if (!src) return null;
  const geo = src.geometry.clone();
  const pos = geo.attributes.position;
  geo.computeBoundingBox(); const bb = geo.boundingBox;
  const top = bb.max.y, cx = (bb.min.x + bb.max.x) / 2, cz = (bb.min.z + bb.max.z) / 2;
  const k = HAIR_SCALE[styleId] || 1;
  if (k !== 1) {
    for (let i = 0; i < pos.count; i++) {
      pos.setXYZ(i,
        cx + (pos.getX(i) - cx) * 0.985,
        top - (top - pos.getY(i)) * k,
        cz + (pos.getZ(i) - cz) * 0.985);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
  }
  geo.userData.sharedHair = true;
  hairGeoCache[styleId] = geo;
  return geo;
}

// ------------------------------------------------------------------ character controller
export async function loadPlayerCharacter(scene, opts = {}) {
  let spec = normalizeSpec(opts.spec || loadCharacterSpec());
  const localGltf = {};              // per-instance GLB scenes (never shared between two characters)
  const pending = {};
  const assetsState = { loaded: [], pending: [] };

  function ensure(gender) {
    const g = gender === 'f' ? 'f' : 'm';
    if (localGltf[g]) return Promise.resolve(localGltf[g]);
    if (pending[g]) return pending[g];
    assetsState.pending = Object.keys(pending).concat([g]).filter((v, i, a) => a.indexOf(v) === i);
    pending[g] = new GLTFLoader().loadAsync(characterGltfUrl(g)).then((gltf) => {
      localGltf[g] = gltf; delete pending[g];
      assetsState.loaded = Object.keys(localGltf);
      assetsState.pending = Object.keys(pending);
      return gltf;
    }).catch((e) => { delete pending[g]; assetsState.pending = Object.keys(pending); throw e; });
    return pending[g];
  }

  const group = new THREE.Group(); group.name = opts.name || 'playerCharacter';
  group.visible = false; scene.add(group);

  const state = { loaded: true, clipNames: [], clips: { idle: false, walk: false, run: false }, mode: 'idle', transitions: 0, time: 0 };
  let root = null, mixer = null, actions = {}, mode = 'idle';

  const ctrl = {
    group, state, get root() { return root; }, get mixer() { return mixer; }, get actions() { return actions; },
    get spec() { return { ...spec }; }, height: 1.86, get clipNames() { return state.clipNames; },
    setMode, update, setSpec, apply, dispose, assets: () => ({ loaded: assetsState.loaded.slice(), pending: assetsState.pending.slice() }),
  };

  function buildAvatar(sp) {
    const gltf = localGltf[sp.gender] || localGltf.m;
    if (!gltf) return null;
    const rt = gltf.scene;
    // remove the hair mesh of the previous look (if this same scene was used before) and dispose old materials
    if (rt.userData.charHairMesh) { rt.remove(rt.userData.charHairMesh); rt.userData.charHairMesh = null; }
    const O = CHARACTER_OPTIONS;
    const mats = {};
    rt.traverse((o) => {
      if (!o.isSkinnedMesh) return;
      if (!o.userData.origMaterial) o.userData.origMaterial = o.material;
      const base = o.userData.origMaterial;
      const nm = base.name;
      if (!mats[nm]) {
        const m = base.clone();
        m.metalness = 0; m.roughness = 0.8; m.side = THREE.FrontSide;
        if (nm === 'Skin') { m.color.setHex(O.skin[sp.skin].color); m.roughness = 0.62; }
        else if (nm === 'Shirt') { m.color.setHex(O.topColor[sp.topColor].color); m.roughness = 0.84; }
        else if (nm === 'Pants') { m.color.setHex(O.bottomColor[sp.bottomColor].color); m.roughness = 0.88; }
        else if (nm === 'Belt') { m.color.setHex(0x1a1512); m.roughness = 0.6; }
        else if (nm === 'Face') { m.color.setHex(0xf3f1ea); m.roughness = 0.7; }
        else if (nm === 'Hair') { m.color.setHex(O.hairColor[sp.hairColor].color); m.roughness = 0.78; }
        m.userData.charOwn = true;
        mats[nm] = m;
      }
      if (o.userData.charMat && o.userData.charMat !== mats[nm]) o.userData.charMat.dispose();
      o.material = mats[nm]; o.userData.charMat = mats[nm];
      o.visible = true;
      o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false;
    });
    rt.userData.charMats = mats;

    // hairstyle mesh: own hair hidden, chosen style geometry bound to this scene's skeleton (identity bind —
    // same rest space as the exported hair meshes, verified across both genders)
    let ownHair = null, anySkinned = null;
    rt.traverse((o) => { if (o.isSkinnedMesh) { if (!anySkinned) anySkinned = o; if (o.material && o.material.name === 'Hair') ownHair = o; } });
    const styleId = O.hairStyle[sp.hairStyle].id;
    if (ownHair) ownHair.visible = false;
    const hg = buildHairGeometry(styleId, localGltf);
    if (hg && anySkinned && mats.Hair) {
      const hairMesh = new THREE.SkinnedMesh(hg, mats.Hair);
      hairMesh.bind(anySkinned.skeleton, new THREE.Matrix4());
      hairMesh.name = 'hair_' + styleId;
      hairMesh.frustumCulled = false;
      rt.add(hairMesh);
      rt.userData.charHairMesh = hairMesh;
    }
    return rt;
  }

  function mount() {
    const prevMode = mode;
    if (root) group.remove(root);
    root = buildAvatar(spec);
    if (!root) return;
    group.add(root);
    const gltf = localGltf[spec.gender];
    mixer = new THREE.AnimationMixer(root);
    actions = {};
    const pick = (cands) => { for (const n of cands) { const c = gltf.animations.find((a) => a.name === n); if (c) return c; } return null; };
    const clipOf = { idle: pick(['Idle', 'idle-a', 'idle']), walk: pick(['Walk', 'walk', 'Walking']), run: pick(['Run', 'run', 'jog', 'Run']) };
    for (const k of Object.keys(clipOf)) {
      if (!clipOf[k]) continue;
      const a = mixer.clipAction(clipOf[k]);
      a.setLoop(THREE.LoopRepeat, Infinity); a.enabled = true; a.setEffectiveWeight(0);
      actions[k] = a;
    }
    state.clipNames = gltf.animations.map((a) => a.name);
    state.clips = { idle: !!clipOf.idle, walk: !!clipOf.walk, run: !!clipOf.run };
    mode = 'idle';
    if (actions.idle) { actions.idle.setEffectiveWeight(1); actions.idle.play(); }
    if (prevMode && prevMode !== 'idle' && actions[prevMode]) { setMode(prevMode); }
  }

  function setMode(next) {
    if (!actions[next] || next === mode) return mode;
    const prev = actions[mode], cur = actions[next];
    if (prev) prev.fadeOut(0.18);
    cur.reset(); cur.setEffectiveWeight(1); cur.fadeIn(0.18); cur.play();
    mode = next; state.mode = next; state.transitions++;
    return mode;
  }
  function update(dt) { if (mixer) mixer.update(dt); state.time += dt; }

  async function setSpec(patch, o = {}) {
    const next = normalizeSpec({ ...spec, ...(patch || {}) });
    spec = next;
    try { await ensure(spec.gender); } catch (e) { /* keep current rig */ }
    const hs = hairSource[CHARACTER_OPTIONS.hairStyle[spec.hairStyle].id] || 'f';
    try { await ensure(hs); } catch (e) { /* keep */ }
    mount();
    if (o.persist !== false) saveCharacterSpec(spec);
    return { ...spec };
  }
  async function apply() { return setSpec(spec); }
  function dispose() { if (root) { group.remove(root); root = null; } scene.remove(group); }

  // first load: the look's own gender rig + the hair source rig (female hair for bob/medium/long)
  await ensure(spec.gender);
  const hs0 = hairSource[CHARACTER_OPTIONS.hairStyle[spec.hairStyle].id] || 'f';
  if (!localGltf[hs0]) { try { await ensure(hs0); } catch (e) { /* keep */ } }
  mount();
  return ctrl;
}
