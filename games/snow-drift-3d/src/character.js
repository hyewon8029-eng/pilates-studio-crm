// SNOW DRIFT 3D V4.1.2 — realistic-proportion (adult) customisable third-person character (CC0).
// Base models (Quaternius, CC0 1.0, served by the Morpheo CC0 library — see ASSETS_LICENSE.md):
//   male   assets/character/character_m.glb = "salaryman-commuter" (dark suit + shirt + tie, 1.84 m, 31 bones)
//   female assets/character/character_f.glb = "riverside-jogger"    (tank top + leggings,   1.91 m, 22 bones)
// Both carry baked Idle / Walk / Run clips and are flat-coloured through COLOR_0 vertex colours with separate
// skinned meshes per garment (body · hair · coat/top · bottom · feet), so the look is pure data:
//   skin tone · hair colour · top colour · bottom colour are vertex-colour remaps (no textures, ~0.4 MB each).
// Spec JSON: { gender, skin, hairStyle, hairColor, topColor, bottomColor } → localStorage `snowdrift3d.character.v1`
// (ready for V4.2 multiplayer sync). hairStyle has one baked style per gender (no modular hair meshes available).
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
    { id: 'default', name: '기본' },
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
  return {
    gender: s.gender === 'f' ? 'f' : 'm',
    skin: clampIdx(s.skin, CHARACTER_OPTIONS.skin.length),
    hairStyle: clampIdx(s.hairStyle, CHARACTER_OPTIONS.hairStyle.length),
    hairColor: clampIdx(s.hairColor, CHARACTER_OPTIONS.hairColor.length),
    topColor: clampIdx(s.topColor, CHARACTER_OPTIONS.topColor.length),
    bottomColor: clampIdx(s.bottomColor, CHARACTER_OPTIONS.bottomColor.length),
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
export function characterGltfUrl(gender) {
  const o = CHARACTER_OPTIONS.gender.find((g) => g.id === (gender === 'f' ? 'f' : 'm')) || CHARACTER_OPTIONS.gender[0];
  return o.file;
}

// ------------------------------------------------------------------ vertex-colour remap helpers
// COLORS are stored as normalised uint8 (0..1) in COLOR_0; the authored palette values are used as-is so the
// recoloured parts keep the model's original shading steps (multiplied by relative luminance).
function dominantColor(orig, item, scale) {
  const map = new Map();
  const n = Math.floor(orig.length / item);
  for (let i = 0; i < n; i++) {
    const r = orig[i * item] / scale, g = orig[i * item + 1] / scale, b = orig[i * item + 2] / scale;
    const key = (Math.round(r * 31) << 10) | (Math.round(g * 31) << 5) | Math.round(b * 31);
    let rec = map.get(key);
    if (!rec) { rec = { n: 0, r: 0, g: 0, b: 0 }; map.set(key, rec); }
    rec.n++; rec.r += r; rec.g += g; rec.b += b;
  }
  let best = null;
  for (const rec of map.values()) if (!best || rec.n > best.n) best = rec;
  return { r: best.r / best.n, g: best.g / best.n, b: best.b / best.n, n: best.n };
}
function plainColorAttribute(geo) {
  const c = geo.attributes && geo.attributes.color;
  if (!c) return null;
  const isInterleaved = !!c.isInterleavedBufferAttribute || !!c.data;
  if (!isInterleaved && !c.normalized) return c;         // plain float attribute — use as is
  if (!isInterleaved && c.normalized && c.array instanceof Uint8Array) return c;
  // interleaved / normalized: rebuild as a plain normalized uint8 attribute (COLOR_0 only, nothing else touched)
  const n = c.count, arr = new Uint8Array(n * 3);
  for (let i = 0; i < n; i++) {
    arr[i * 3] = Math.round(Math.max(0, Math.min(1, c.getX(i))) * 255);
    arr[i * 3 + 1] = Math.round(Math.max(0, Math.min(1, c.getY(i))) * 255);
    arr[i * 3 + 2] = Math.round(Math.max(0, Math.min(1, c.getZ(i))) * 255);
  }
  const plain = new THREE.BufferAttribute(arr, 3, true);
  geo.setAttribute('color', plain);
  return plain;
}
function remapColors(mesh, hex, tol, all) {
  const geo = mesh.geometry;
  const col = plainColorAttribute(geo);
  if (!col) return false;
  const n = col.count;
  if (!mesh.userData.origColor) {
    const o = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { o[i * 3] = col.getX(i); o[i * 3 + 1] = col.getY(i); o[i * 3 + 2] = col.getZ(i); }
    mesh.userData.origColor = o;
  }
  const orig = mesh.userData.origColor;
  const isByte = col.normalized;
  const arr = col.array;
  // COLOR_0 is linear RGB — convert the sRGB palette pick to linear so the look matches the swatch on screen
  const toLin = (v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
  const tr = toLin(((hex >> 16) & 255) / 255), tg = toLin(((hex >> 8) & 255) / 255), tb = toLin((hex & 255) / 255);
  const dom = dominantColor(orig, 3, 1);
  const dL = Math.max(0.004, dom.r * 0.2126 + dom.g * 0.7152 + dom.b * 0.0722);
  const cl = (v) => Math.max(0, Math.min(1, v));
  const q = isByte ? 255 : 1;
  for (let i = 0; i < n; i++) {
    let r = orig[i * 3], g = orig[i * 3 + 1], b = orig[i * 3 + 2];
    const inside = all || (Math.abs(r - dom.r) + Math.abs(g - dom.g) + Math.abs(b - dom.b) <= tol);
    if (inside) {
      const L = r * 0.2126 + g * 0.7152 + b * 0.0722;
      const k = Math.max(0.45, Math.min(1.35, L / dL));
      r = cl(tr * k); g = cl(tg * k); b = cl(tb * k);
    }
    arr[i * 3] = isByte ? Math.round(r * q) : r;
    arr[i * 3 + 1] = isByte ? Math.round(g * q) : g;
    arr[i * 3 + 2] = isByte ? Math.round(b * q) : b;
  }
  col.needsUpdate = true;
  return true;
}
// mesh role from node name: hair · top (coat / tank / shirt) · bottom (trousers / leggings) · body (skin)
function meshRole(name) {
  const n = String(name || '').toLowerCase();
  if (/hair/.test(n)) return 'hair';
  if (/coat|tank|top/.test(n)) return 'top';
  if (/bottom|leggings|trouser|pants/.test(n)) return 'bottom';
  if (n === 'body') return 'body';
  return 'other';
}

// ------------------------------------------------------------------ character controller
export async function loadPlayerCharacter(scene, opts = {}) {
  let spec = normalizeSpec(opts.spec || loadCharacterSpec());
  const localGltf = {};
  const pending = {};
  const assetsState = { loaded: [], pending: [] };

  function ensure(gender) {
    const g = gender === 'f' ? 'f' : 'm';
    if (localGltf[g]) return Promise.resolve(localGltf[g]);
    if (pending[g]) return pending[g];
    pending[g] = new GLTFLoader().loadAsync(characterGltfUrl(g)).then((gltf) => {
      localGltf[g] = gltf; delete pending[g];
      assetsState.loaded = Object.keys(localGltf); assetsState.pending = Object.keys(pending);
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
    get spec() { return { ...spec }; }, height: 1.84, get clipNames() { return state.clipNames; },
    measure: () => (root ? measureSkinned(root) : null), get ground() { return root && root.userData ? root.userData.ground || null : null; },
    setMode, update, setSpec, apply, dispose, assets: () => ({ loaded: assetsState.loaded.slice(), pending: assetsState.pending.slice() }),
  };

  function applyLook(rt, sp) {
    const O = CHARACTER_OPTIONS;
    rt.traverse((o) => {
      if (!o.isSkinnedMesh && !o.isMesh) return;
      o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false;
      if (o.material) { o.material.side = THREE.FrontSide; if ('metalness' in o.material) o.material.metalness = 0.0; }
      const role = meshRole(o.name);
      if (role === 'hair') remapColors(o, O.hairColor[sp.hairColor].color, 99, true);
      else if (role === 'top') remapColors(o, O.topColor[sp.topColor].color, 0.09, false);
      else if (role === 'bottom') remapColors(o, O.bottomColor[sp.bottomColor].color, 0.12, false);
      else if (role === 'body') remapColors(o, O.skin[sp.skin].color, 0.14, false);
    });
  }

  // V4.5 grounding fix: the character GLBs use KHR_mesh_quantization (POSITION int16 normalized −1..1), so
  // geometry.boundingBox is just the quantized range (min.y = −1) and multiplying it by matrixWorld floated the
  // avatar +1.10 m. Measure the REAL skinned vertex positions instead (bone transforms applied, rest pose,
  // root space) and drop the root so the lowest vertex (soles) sits exactly on y = 0.
  function measureSkinned(rt) {
    let minY = Infinity, maxY = -Infinity, samples = 0, meshes = 0;
    const v = new THREE.Vector3();
    rt.updateMatrixWorld(true);
    rt.traverse((o) => {
      if (!o.isSkinnedMesh || !o.geometry || !o.geometry.attributes || !o.geometry.attributes.position) return;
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
  function buildAvatar(sp) {
    const gltf = localGltf[sp.gender] || localGltf.m;
    if (!gltf) return null;
    const rt = gltf.scene;
    applyLook(rt, sp);
    // grounding: soles on y = 0 measured from the real skinned vertices (rest pose) in root space
    rt.position.set(0, 0, 0); rt.updateMatrixWorld(true);
    const m = measureSkinned(rt);
    if (isFinite(m.minY)) rt.position.y = -m.minY;
    rt.updateMatrixWorld(true);
    rt.userData.ground = { minY: m.minY, rootY: rt.position.y, height: m.maxY - m.minY };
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
    mount();
    if (o.persist !== false) saveCharacterSpec(spec);
    return { ...spec };
  }
  async function apply() { return setSpec(spec); }
  function dispose() { if (root) { group.remove(root); root = null; } scene.remove(group); }

  await ensure(spec.gender);
  mount();
  return ctrl;
}
