// V3 world: ~10.9 km closed loop streamed in 27 chunks (~403 m each) with 5 biomes.
//   0 ALPINE  – snowy pass, icy wet road, fir-branch-card forest, signs, far peaks
//   1 REST    – forest rest stop / viewpoint: drivable parking apron, wooden shelter, lamps, picnic tables
//   2 TUNNEL  – 1.6 km mountain tunnel: concrete arch shell, ceiling light rows, portals, tunnel-echo zone
//   3 COAST   – sunset coastal road: sea shader, breakwater barrier, palms, rock cliff
//   4 CITY    – neon city outskirts: wet asphalt, lit buildings, neon signs, street lamps
import * as THREE from 'three';
import {
  makeSnowTextures, makeRoadTextures, makeGuardrailTexture, makeSignTexture, makeMountainTexture,
  makeWindowTexture, makeNeonTexture, makePalmFrondTexture, mulberry32, ROAD_W, ROAD_TILE,
} from './textures.js';
import { NCH, BIOME_CHUNKS, biomeOfChunk, BIOMES } from './config.js';

const UP = new THREE.Vector3(0, 1, 0);

function n1(x) {
  const i = Math.floor(x), f = x - i;
  const h = (k) => { const s = Math.sin(k * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const u = f * f * (3 - 2 * f);
  return h(i) * (1 - u) + h(i + 1) * u;
}
function smoothstep(a, b, x) { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }

// ------------------------------------------------------------------ track: ~10.9 km closed loop
export function buildTrack() {
  const pts = [];
  const N = 168;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const r = 1700 + 130 * Math.sin(a * 3 + 0.5) + 45 * Math.sin(a * 5 + 1.2) + 18 * Math.cos(a * 9);
    pts.push(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r));
  }
  const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal', 0.5);
  const L = curve.getLength();
  const M = Math.floor(L); // 1 m spacing
  const ds = L / M;
  const pos = new Float32Array(M * 3), tan = new Float32Array(M * 3), right = new Float32Array(M * 3);
  const yaw = new Float32Array(M), curv = new Float32Array(M);
  const tmp = new THREE.Vector3();
  for (let i = 0; i < M; i++) {
    curve.getPointAt((i / M) % 1, tmp);
    pos[i * 3] = tmp.x; pos[i * 3 + 1] = tmp.y; pos[i * 3 + 2] = tmp.z;
  }
  for (let i = 0; i < M; i++) {
    const a = (i * 3), b = (((i + 1) % M) * 3), c = (((i - 1 + M) % M) * 3);
    let tx = pos[b] - pos[c], tz = pos[b + 2] - pos[c + 2];
    const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
    tan[a] = tx; tan[a + 1] = 0; tan[a + 2] = tz;
    right[a] = -tz; right[a + 1] = 0; right[a + 2] = tx;
    yaw[i] = Math.atan2(-tx, -tz);
  }
  for (let i = 0; i < M; i++) {
    const a = (((i + 1) % M) * 3), c = (((i - 1 + M) % M) * 3);
    const dtx = tan[a] - tan[c], dtz = tan[a + 2] - tan[c + 2];
    const r = right[i * 3], rz = right[i * 3 + 2];
    curv[i] = (dtx * r + dtz * rz) / (2 * ds);
  }
  function sample(s, out) {
    let f = (s / ds) % M; if (f < 0) f += M;
    const i0 = Math.floor(f) % M, i1 = (i0 + 1) % M, t = f - Math.floor(f);
    const i3 = i0 * 3, j3 = i1 * 3;
    out.px = pos[i3] + (pos[j3] - pos[i3]) * t;
    out.pz = pos[i3 + 2] + (pos[j3 + 2] - pos[i3 + 2]) * t;
    let tx = tan[i3] + (tan[j3] - tan[i3]) * t, tz = tan[i3 + 2] + (tan[j3 + 2] - tan[i3 + 2]) * t;
    const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
    out.tx = tx; out.tz = tz;
    out.rx = -tz; out.rz = tx;
    out.k = curv[i0] + (curv[i1] - curv[i0]) * t;
    out.yaw = Math.atan2(-tx, -tz);
    return out;
  }
  const _f = {};
  function place(s, lat, y, out) {
    const f = sample(s, _f);
    out.set(f.px + f.rx * lat, y, f.pz + f.rz * lat);
    return out;
  }
  return { curve, L, M, ds, sample, place };
}

// alpine / rest snow terrain height (V2 shape, gentler for rest)
export function terrainHeight(s, d, gentle = 0) {
  const amp = 1 - gentle * 0.55;
  const bank = smoothstep(7.05, 9.6 + gentle * 1.2, d) * (0.72 + 0.55 * n1(s * 0.06 + 11.3) + 0.2 * Math.sin(s * 0.31)) * amp;
  const hill = smoothstep(9.5, 30, d) * ((d - 9) * 0.13 * amp + (n1(s * 0.011 + 3.7) - 0.5) * 4.2 * amp + (n1(s * 0.033 + d * 0.02) - 0.5) * 1.6) + smoothstep(9.5, 30, d) * 0.4 * amp;
  return bank + Math.max(0, hill);
}
// coast cliff on the left side
function coastCliffHeight(s, d) {
  const t = smoothstep(8.0, 13.0, d);
  return t * ((d - 8) * 0.46 + (n1(s * 0.017 + 5.1) - 0.5) * 5.5 * Math.min(1, (d - 8) / 12) + 0.6);
}
// tunnel mountain roof
function tunnelRoofHeight(s, lat) {
  const a = Math.abs(lat);
  const base = smoothstep(7.0, 11.0, a) * (3.2 + (a - 8) * 0.32);
  return 10.2 + base + (n1(s * 0.02 + 2.3) - 0.5) * 2.2 * Math.min(1, a / 6 + 0.2);
}

// ------------------------------------------------------------------ materials
export function makeWorldMaterials(shared, assets) {
  const snow = makeSnowTextures();
  const road = makeRoadTextures();
  const guardTex = makeGuardrailTexture();

  function inject(mat, { road: isRoad = false, flat = [0.8, 0.82, 0.86] } = {}) {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uUseNormal = shared.uUseNormal;
      shader.uniforms.uNoise = shared.uNoise;
      shader.uniforms.uSss = shared.uSss;
      shader.uniforms.uRefl = shared.uRefl;
      shader.uniforms.uSunDir = shared.uSunDir;
      shader.uniforms.uFlatColor = { value: new THREE.Color(flat[0], flat[1], flat[2]) };
      shader.uniforms.tReflect = shared.tReflect;
      shader.uniforms.uReflMatrix = shared.uReflMatrix;
      shader.uniforms.uWet = shared.uWet;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vWPos;\nuniform float uUseNormal; uniform float uNoise; uniform float uSss; uniform float uRefl; uniform float uWet;\nuniform vec3 uSunDir; uniform vec3 uFlatColor;\nuniform sampler2D tReflect; uniform mat4 uReflMatrix;`)
        .replace('#include <map_fragment>', `#include <map_fragment>\ndiffuseColor.rgb = mix(uFlatColor, diffuseColor.rgb, uNoise);`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\nnormal = normalize(mix(normalize(vNormal), normal, uUseNormal));`)
        .replace('#include <opaque_fragment>', `#include <opaque_fragment>\n{
  vec3 Nw = inverseTransformDirection(normal, viewMatrix);
  vec3 Vw = normalize(cameraPosition - vWPos);
  float ndv = clamp(dot(Nw, Vw), 0.0, 1.0);
  float ndl = dot(Nw, uSunDir);
  if (uSss > 0.001) {
    float rim = pow(1.0 - ndv, 3.2);
    float wrap = clamp(ndl * 0.5 + 0.5, 0.0, 1.0);
    vec3 sss = vec3(1.0, 0.46, 0.22) * rim * wrap * wrap * 0.34 + vec3(0.22, 0.40, 0.95) * (1.0 - wrap) * (0.03 + rim * 0.06);
    gl_FragColor.rgb += sss * uSss;
  }
  ${isRoad ? `
  if (uRefl > 0.001) {
    float w = sin(vWPos.x * 0.021 + sin(vWPos.z * 0.013) * 1.7) * 0.5 + 0.5;
    w = w * 0.75 + 0.25 * (sin(vWPos.z * 0.043 + vWPos.x * 0.019) * 0.5 + 0.5);
    float wet = smoothstep(0.52 - 0.32 * uWet, 0.86 - 0.30 * uWet, w) * uRefl;
    vec4 rc = uReflMatrix * vec4(vWPos, 1.0);
    vec2 ruv = rc.xy / max(rc.w, 1e-4);
    vec3 refl = texture2D(tReflect, ruv + vec2(0.0, 0.0045)).rgb
              + texture2D(tReflect, ruv).rgb
              + texture2D(tReflect, ruv + vec2(0.0, -0.0045)).rgb;
    refl /= 3.0;
    float fres = pow(1.0 - ndv, 3.2);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * 0.52, wet * 0.85);
    gl_FragColor.rgb += refl * (0.20 + 0.95 * fres) * wet * (0.55 + 0.65 * uWet);
  }` : ''}
}`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${isRoad ? `{
  float w2 = sin(vWPos.x * 0.021 + sin(vWPos.z * 0.013) * 1.7) * 0.5 + 0.5;
  w2 = w2 * 0.75 + 0.25 * (sin(vWPos.z * 0.043 + vWPos.x * 0.019) * 0.5 + 0.5);
  float wet2 = smoothstep(0.52 - 0.32 * uWet, 0.86 - 0.30 * uWet, w2) * uRefl;
  roughnessFactor = mix(roughnessFactor, 0.07, wet2 * (0.6 + 0.4 * uWet));
}` : ''}`);
    };
    mat.customProgramCacheKey = () => (isRoad ? 'snowroad' : 'snowterr');
    return mat;
  }

  const roadSnowMat = inject(new THREE.MeshStandardMaterial({
    map: road.map, normalMap: road.normalMap, normalScale: new THREE.Vector2(0.62, 0.62),
    roughness: 0.62, metalness: 0.04, envMapIntensity: 0.55,
  }), { road: true, flat: [0.55, 0.56, 0.60] });

  const terrainSnowMat = inject(new THREE.MeshStandardMaterial({
    map: snow.map, normalMap: snow.normalMap, normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.88, metalness: 0.0, envMapIntensity: 0.45,
  }), { flat: [0.86, 0.88, 0.92] });

  // wet asphalt (Poly Haven CC0 asphalt_04) — coast & city & tunnel road, and the rest-stop apron
  const roadAsphaltMat = inject(new THREE.MeshStandardMaterial({
    map: assets.tex.asphalt, normalMap: assets.tex.asphaltN, normalScale: new THREE.Vector2(0.7, 0.7),
    color: 0x9a9aa2, roughness: 0.42, metalness: 0.06, envMapIntensity: 0.9,
  }), { road: true, flat: [0.22, 0.23, 0.26] });

  const apronMat = new THREE.MeshStandardMaterial({
    map: assets.tex.asphalt, normalMap: assets.tex.asphaltN, normalScale: new THREE.Vector2(0.5, 0.5),
    color: 0x8c8c92, roughness: 0.62, metalness: 0.05, envMapIntensity: 0.6,
  });
  const sidewalkMat = new THREE.MeshStandardMaterial({
    map: assets.tex.tunnelConcrete, color: 0x9fa0a6, roughness: 0.7, metalness: 0.04, envMapIntensity: 0.5,
  });
  const concreteMat = new THREE.MeshStandardMaterial({
    map: assets.tex.tunnelConcrete, normalMap: assets.tex.tunnelConcreteN, normalScale: new THREE.Vector2(0.8, 0.8),
    color: 0xb9bcc4, roughness: 0.86, metalness: 0.02, envMapIntensity: 0.35, side: THREE.DoubleSide,
  });
  const barrierMat = new THREE.MeshStandardMaterial({ color: 0xb4b2ac, roughness: 0.88, metalness: 0.02, side: THREE.DoubleSide });
  const rockMat = new THREE.MeshStandardMaterial({
    map: assets.tex.coastRock, normalMap: assets.tex.coastRockN, normalScale: new THREE.Vector2(0.9, 0.9),
    color: 0x9d9a94, roughness: 0.92, metalness: 0.02, envMapIntensity: 0.3,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    map: assets.tex.shelterWood, normalMap: assets.tex.shelterWoodN, normalScale: new THREE.Vector2(0.7, 0.7),
    color: 0xd9c09a, roughness: 0.82, metalness: 0.0, envMapIntensity: 0.3,
  });
  const railMat = new THREE.MeshStandardMaterial({ map: guardTex, roughness: 0.42, metalness: 0.72, side: THREE.DoubleSide, envMapIntensity: 1.0 });
  const railToy = new THREE.MeshLambertMaterial({ color: 0xb9bec6, side: THREE.DoubleSide });
  const postMat = new THREE.MeshStandardMaterial({ color: 0x4b4f57, roughness: 0.6, metalness: 0.5 });
  const postToy = new THREE.MeshLambertMaterial({ color: 0x777777 });
  const tunnelLampMat = new THREE.MeshBasicMaterial({ color: 0xfff1d6 });
  const lampPoleMat = new THREE.MeshStandardMaterial({ color: 0x2c3138, roughness: 0.55, metalness: 0.6 });
  const lampHeadMat = new THREE.MeshBasicMaterial({ color: 0xffd9a0 });
  const whiteLineMat = new THREE.MeshStandardMaterial({ color: 0xe8e8e2, roughness: 0.7 });
  const palmTrunkMat = new THREE.MeshStandardMaterial({ map: assets.bark, color: 0xa5855f, roughness: 0.92 });
  const palmFrondMat = new THREE.MeshStandardMaterial({
    map: makePalmFrondTexture(), alphaTest: 0.36, side: THREE.DoubleSide, roughness: 0.82, metalness: 0, envMapIntensity: 0.35,
  });
  const palmFrondToy = new THREE.MeshLambertMaterial({ map: palmFrondMat.map, alphaTest: 0.36, side: THREE.DoubleSide, color: 0x2f6b46 });

  const windowMats = [0, 1, 2, 3].map((v) => {
    const t = makeWindowTexture(v);
    return new THREE.MeshStandardMaterial({
      map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 1.05, color: 0x8a8f9c,
      roughness: 0.8, metalness: 0.1, envMapIntensity: 0.4,
    });
  });

  const neonTexts = [
    ['NEON', '#38e8ff'], ['호텔', '#ff4fd0'], ['카페', '#ffd23c'], ['24H', '#7dff6a'],
    ['MOTEL', '#ff5a3c'], ['CLUB', '#b06bff'], ['치킨', '#ffb13c'], ['PC방', '#4fb8ff'],
    ['BAR', '#ff4fd0'], ['주유소', '#7dff6a'], ['SAUNA', '#38e8ff'], ['노래방', '#ffd23c'],
  ];
  const neonMats = neonTexts.map(([txt, col], i) => new THREE.MeshBasicMaterial({
    map: makeNeonTexture(txt, col, i % 3 === 1), transparent: true, side: THREE.DoubleSide, depthWrite: false,
  }));

  return {
    road: roadSnowMat, roadAsphalt: roadAsphaltMat, terrain: terrainSnowMat, apron: apronMat, sidewalk: sidewalkMat,
    concrete: concreteMat, barrier: barrierMat, rock: rockMat, wood: woodMat, rail: railMat, railToy, post: postMat, postToy,
    tunnelLamp: tunnelLampMat, lampPole: lampPoleMat, lampHead: lampHeadMat, whiteLine: whiteLineMat,
    palmTrunk: palmTrunkMat, palmFrond: palmFrondMat, palmFrondToy, windowMats, neonMats,
    snowTex: snow, roadTex: road,
  };
}

// ------------------------------------------------------------------ geometry helpers
const SHARED_GEO = new Set();

function ribbonGeo(track, s0, s1, lats, yFn, uvFn, step = 2) {
  const rows = Math.max(1, Math.round((s1 - s0) / step)) + 1;
  const cols = lats.length;
  const pos = new Float32Array(rows * cols * 3);
  const uv = new Float32Array(rows * cols * 2);
  const idx = [];
  const f = {};
  for (let r = 0; r < rows; r++) {
    const s = s0 + (s1 - s0) * (r / (rows - 1));
    track.sample(s, f);
    for (let c = 0; c < cols; c++) {
      const lat = lats[c];
      const k = r * cols + c;
      const y = yFn ? yFn(s, lat) : 0;
      pos[k * 3] = f.px + f.rx * lat; pos[k * 3 + 1] = y; pos[k * 3 + 2] = f.pz + f.rz * lat;
      const t = uvFn ? uvFn(s, lat) : [lat / 8, s / 8];
      uv[k * 2] = t[0]; uv[k * 2 + 1] = t[1];
    }
  }
  for (let r = 0; r < rows - 1; r++) for (let c = 0; c < cols - 1; c++) {
    const a = r * cols + c, b = a + 1, d = a + cols, e = d + 1;
    idx.push(a, b, d, b, e, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// sign board (canvas texture) on posts
function makeSign(track, s, lat, lines, variant, mats, world, group, texCache) {
  const f = track.sample(s, {});
  const g = new THREE.Group();
  const box = new THREE.BoxGeometry(5.2, 2.6, 0.08);
  const key = lines.join('|') + '|' + variant;
  if (!texCache[key]) texCache[key] = makeSignTexture(lines, variant);
  const mat = new THREE.MeshStandardMaterial({ map: texCache[key], roughness: 0.5, metalness: 0.1, emissive: 0xffffff, emissiveMap: texCache[key], emissiveIntensity: 0.28 });
  const toy = new THREE.MeshLambertMaterial({ color: variant === 1 ? 0x1f7a4c : 0x1d5cb0 });
  const board = new THREE.Mesh(box, world.flags.texture ? mat : toy);
  board.position.y = 4.9; board.castShadow = true;
  g.add(board);
  for (const px of [-1.7, 1.7]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 4.4, 8), mats.post);
    post.position.set(px, 2.2, 0); g.add(post);
  }
  g.position.set(f.px + f.rx * lat, 0, f.pz + f.rz * lat);
  g.rotation.y = f.yaw;
  group.add(g);
  world.swaps.push({ mesh: board, tex: mat, toy });
}

// ------------------------------------------------------------------ fir trees (Poly Haven CC0 branch cards) — instanced per chunk
const FIR = { cardGeo: null, mats: null };
function initFirAssets(assets) {
  if (FIR.cardGeo) return;
  const branchMat = (map, bright) => {
    const m = new THREE.MeshStandardMaterial({ map, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.84, metalness: 0.0, envMapIntensity: 0.35 });
    if (bright) m.color.setRGB(1.12, 1.18, 1.02);
    return m;
  };
  const leafA = branchMat(assets.sprigA, true), leafB = branchMat(assets.sprigB, true);
  const snowA = branchMat(assets.sprigASnow, false), snowB = branchMat(assets.sprigBSnow, false);
  snowA.color.setHex(0xe4eeff); snowB.color.setHex(0xe4eeff);
  const toyMat = (color, alphaMap) => new THREE.MeshLambertMaterial({ color, alphaMap, alphaTest: 0.45, side: THREE.DoubleSide });
  const trunkMat = new THREE.MeshStandardMaterial({ map: assets.bark, roughness: 0.95, metalness: 0 });
  const g = new THREE.PlaneGeometry(1, 1); g.translate(0, 0.5, 0); g.rotateX(Math.PI / 2);
  FIR.cardGeo = g; SHARED_GEO.add(g);
  FIR.mats = {
    leafA, leafB, snowA, snowB, trunk: trunkMat,
    toyLeafA: toyMat(0x2f6b46, assets.sprigA), toyLeafB: toyMat(0x2f6b46, assets.sprigB),
    toySnowA: toyMat(0xf4f7fb, assets.sprigASnow), toySnowB: toyMat(0xf4f7fb, assets.sprigBSnow),
    toyTrunk: new THREE.MeshLambertMaterial({ color: 0x6b4a33 }),
  };
}

function buildFirs(group, track, s0, s1, seed, world, texOn, density = 1) {
  const rnd = mulberry32(seed);
  const places = [];
  const step = 8.5 / density;
  for (let ss = s0; ss < s1; ss += step) {
    for (const side of [-1, 1]) {
      if (rnd() > 0.74) continue;
      const s = ss + rnd() * step;
      const d = 12.5 + rnd() * 28;
      const f = track.sample(s, {});
      const lat = side * d;
      const y = terrainHeight(s, d) - 0.15;
      places.push({ x: f.px + f.rx * lat, y, z: f.pz + f.rz * lat, sc: 0.85 + rnd() * 0.65, rot: rnd() * 6.28, hue: rnd() });
    }
  }
  const TIERS = 8, PER_TIER = 6;
  const lists = { greenA: [], greenB: [], snowA: [], snowB: [] };
  const trunkMats = [];
  const mat4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), pos = new THREE.Vector3(), scl = new THREE.Vector3();
  for (const p of places) {
    const sc = p.sc;
    const th = 4.4 * sc;
    e.set(0, p.rot, 0); q.setFromEuler(e);
    pos.set(p.x, p.y + th / 2, p.z); scl.set(sc, th, sc);
    trunkMats.push(new THREE.Matrix4().compose(pos, q, scl));
    for (let t = 0; t < TIERS; t++) {
      const u = t / (TIERS - 1);
      const yb = p.y + (0.95 + u * 8.35) * sc;
      const R = (3.05 * Math.pow(1 - u, 0.95) + 0.40) * sc;
      for (let k = 0; k < PER_TIER; k++) {
        const az = p.rot + (k / PER_TIER) * Math.PI * 2 + t * 0.62 + (rnd() - 0.5) * 0.5;
        const len = R * (1.0 + (rnd() - 0.5) * 0.3);
        const wid = len * 1.18;
        const droop = 0.26 - 0.14 * u + (rnd() - 0.5) * 0.10;
        const roll = (rnd() - 0.5) * 0.34;
        e.set(droop, az, roll, 'YXZ'); q.setFromEuler(e);
        pos.set(p.x, yb, p.z); scl.set(wid, 1, len);
        mat4.compose(pos, q, scl);
        const isA = rnd() < 0.5;
        (isA ? lists.greenA : lists.greenB).push({ m: mat4.clone(), hue: p.hue });
        pos.y += 0.065 * sc;
        scl.set(wid * 0.97, 1, len * 0.96);
        mat4.compose(pos, q, scl);
        (isA ? lists.snowA : lists.snowB).push({ m: mat4.clone(), hue: p.hue });
      }
    }
    for (let t = 0; t < 2; t++) {
      const yb = p.y + (9.58 + t * 0.36) * sc;
      const R = (0.40 - t * 0.14) * sc;
      const n = 4 - t;
      for (let k = 0; k < n; k++) {
        const az = p.rot + (k / n) * Math.PI * 2 + t * 0.95 + (rnd() - 0.5) * 0.4;
        const len = R * (1.25 + (rnd() - 0.5) * 0.3);
        const wid = len * 1.25;
        const droop = 0.16 - t * 0.10 + (rnd() - 0.5) * 0.08;
        const roll = (rnd() - 0.5) * 0.3;
        e.set(droop, az, roll, 'YXZ'); q.setFromEuler(e);
        pos.set(p.x, yb, p.z); scl.set(wid, 1, len);
        mat4.compose(pos, q, scl);
        const isA = rnd() < 0.5;
        (isA ? lists.greenA : lists.greenB).push({ m: mat4.clone(), hue: p.hue });
        pos.y += 0.05 * sc;
        scl.set(wid * 0.97, 1, len * 0.96);
        mat4.compose(pos, q, scl);
        (isA ? lists.snowA : lists.snowB).push({ m: mat4.clone(), hue: p.hue });
      }
    }
  }
  if (!places.length) return;
  const M = FIR.mats;
  const build = (list, mat, green, toy) => {
    const im = new THREE.InstancedMesh(FIR.cardGeo, texOn ? mat : toy, list.length);
    const col = new THREE.Color();
    for (let i = 0; i < list.length; i++) {
      im.setMatrixAt(i, list[i].m);
      if (green) { const h = list[i].hue; col.setRGB(0.80 + 0.20 * h, 0.86 + 0.14 * h, 0.80 + 0.16 * h); im.setColorAt(i, col); }
    }
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.castShadow = true; im.receiveShadow = false; im.frustumCulled = false;
    group.add(im);
    if (texOn) world.swaps.push({ mesh: im, tex: mat, toy });
    return im;
  };
  build(lists.greenA, M.leafA, true, M.toyLeafA);
  build(lists.greenB, M.leafB, true, M.toyLeafB);
  build(lists.snowA, M.snowA, false, M.toySnowA);
  build(lists.snowB, M.snowB, false, M.toySnowB);
  const trunkGeo = new THREE.CylinderGeometry(0.12, 0.32, 1, 7);
  const trunk = new THREE.InstancedMesh(trunkGeo, texOn ? M.trunk : M.toyTrunk, trunkMats.length);
  for (let i = 0; i < trunkMats.length; i++) trunk.setMatrixAt(i, trunkMats[i]);
  trunk.instanceMatrix.needsUpdate = true;
  trunk.castShadow = true; trunk.frustumCulled = false;
  group.add(trunk);
  if (texOn) world.swaps.push({ mesh: trunk, tex: M.trunk, toy: M.toyTrunk });
}

// ------------------------------------------------------------------ palms (coast)
const PALM = { cardGeo: null };
function buildPalms(group, track, s0, s1, seed, mats, world, texOn) {
  if (!PALM.cardGeo) { const g = new THREE.PlaneGeometry(1, 1); g.translate(0, 0.5, 0); g.rotateX(Math.PI / 2); PALM.cardGeo = g; SHARED_GEO.add(g); }
  const rnd = mulberry32(seed);
  const palms = [];
  for (let ss = s0; ss < s1; ss += 11) {
    for (const side of [-1, 1]) {
      if (rnd() > 0.72) continue;
      const s = ss + rnd() * 9;
      const d = side > 0 ? 8.7 + rnd() * 2.2 : 9.4 + rnd() * 3.0;
      const f = track.sample(s, {});
      const lat = side * d;
      const y = side > 0 ? -0.2 - (d - 7.8) * 0.28 : coastCliffHeight(s, d) - 0.15;
      const h = 5.2 + rnd() * 3.0;
      palms.push({ x: f.px + f.rx * lat, y, z: f.pz + f.rz * lat, h, rot: rnd() * 6.28, lean: (rnd() - 0.5) * 0.22, hue: rnd() });
    }
  }
  if (!palms.length) return;
  const trunkGeo = new THREE.CylinderGeometry(0.13, 0.24, 1, 7);
  trunkGeo.translate(0, 0.5, 0); SHARED_GEO.add(trunkGeo);
  const trunk = new THREE.InstancedMesh(trunkGeo, mats.palmTrunk, palms.length);
  const frond = new THREE.InstancedMesh(PALM.cardGeo, texOn ? mats.palmFrond : mats.palmFrondToy, palms.length * 9);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color();
  let fi = 0;
  palms.forEach((pl, i) => {
    e.set(pl.lean * 0.5, pl.rot, pl.lean, 'YXZ'); q.setFromEuler(e);
    p.set(pl.x, pl.y, pl.z); s.set(1, pl.h, 1);
    m4.compose(p, q, s); trunk.setMatrixAt(i, m4);
    const topX = pl.x + Math.sin(pl.lean) * pl.h * 0.45, topZ = pl.z + pl.lean * pl.h * 0.35;
    for (let k = 0; k < 9; k++) {
      const az = (k / 9) * Math.PI * 2 + pl.rot;
      const droop = 0.36 + (k % 3) * 0.22 + rnd() * 0.12;
      e.set(droop, az, (rnd() - 0.5) * 0.3, 'YXZ'); q.setFromEuler(e);
      p.set(topX, pl.y + pl.h, topZ);
      const len = 2.9 + rnd() * 1.1;
      s.set(len * 0.72, 1, len);
      m4.compose(p, q, s); frond.setMatrixAt(fi, m4);
      col.setRGB(0.78 + pl.hue * 0.22, 0.84 + pl.hue * 0.16, 0.72 + pl.hue * 0.2); frond.setColorAt(fi, col);
      fi++;
    }
  });
  trunk.instanceMatrix.needsUpdate = true; frond.instanceMatrix.needsUpdate = true;
  if (frond.instanceColor) frond.instanceColor.needsUpdate = true;
  trunk.castShadow = true; frond.castShadow = true; trunk.frustumCulled = false; frond.frustumCulled = false;
  group.add(trunk, frond);
  if (texOn) world.swaps.push({ mesh: frond, tex: mats.palmFrond, toy: mats.palmFrondToy });
}

// ------------------------------------------------------------------ tunnel interior + lights + outer mountain shell
const TUNNEL_PROFILE = [
  [-7.7, 0], [-7.7, 3.5], [-7.15, 4.85], [-5.65, 5.95], [-3.05, 6.65], [0, 6.85],
  [3.05, 6.65], [5.65, 5.95], [7.15, 4.85], [7.7, 3.5], [7.7, 0],
];
function buildTunnel(group, track, s0, s1, mats, world, rnd, texOn) {
  // interior shell ribbon
  {
    const prof = TUNNEL_PROFILE;
    // cumulative profile length for v coordinate
    const plen = [0];
    for (let i = 1; i < prof.length; i++) plen.push(plen[i - 1] + Math.hypot(prof[i][0] - prof[i - 1][0], prof[i][1] - prof[i - 1][1]));
    const step = 2, rows = Math.round((s1 - s0) / step) + 1, cols = prof.length;
    const pos = new Float32Array(rows * cols * 3), uv = new Float32Array(rows * cols * 2);
    const idx = [];
    const f = {};
    for (let r = 0; r < rows; r++) {
      const s = s0 + (s1 - s0) * (r / (rows - 1));
      track.sample(s, f);
      for (let c = 0; c < cols; c++) {
        const k = r * cols + c;
        const [lat, y] = prof[c];
        pos[k * 3] = f.px + f.rx * lat; pos[k * 3 + 1] = y; pos[k * 3 + 2] = f.pz + f.rz * lat;
        uv[k * 2] = s / 9; uv[k * 2 + 1] = plen[c] / 6;
      }
    }
    for (let r = 0; r < rows - 1; r++) for (let c = 0; c < cols - 1; c++) {
      const a = r * cols + c, b = a + 1, d = a + cols, e = d + 1;
      idx.push(a, b, d, b, e, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    const shell = new THREE.Mesh(g, mats.concrete);
    shell.receiveShadow = false; group.add(shell);
    // kerb floor strips closing the gap between road edge and tunnel wall
    for (const side of [-1, 1]) {
      const fg = ribbonGeo(track, s0, s1, side > 0 ? [7.0, 7.72] : [-7.72, -7.0], () => 0.015, (s, lat) => [s / 3, lat / 3], 4);
      group.add(new THREE.Mesh(fg, mats.concrete));
    }
  }
  // outer mountain shell (hides the tunnel from outside): side walls + roof
  {
    const lats = [-60, -36, -22, -14, -8.2, 8.2, 14, 22, 36, 60];
    const roofY = (s, lat) => {
      const a = Math.abs(lat);
      if (a <= 8.2) return tunnelRoofHeight(s, lat);
      return tunnelRoofHeight(s, lat) + (a - 8.2) * 0.5;
    };
    const g = ribbonGeo(track, s0, s1, lats, roofY, (s, lat) => [lat / 9, s / 9], 4);
    const roof = new THREE.Mesh(g, mats.terrain);
    group.add(roof);
    // vertical skirts on both sides from ground to roof edge
    for (const side of [-1, 1]) {
      const g2 = ribbonGeo(track, s0, s1, [side * 8.2, side * 8.2], null, () => [0, 0], 4); // placeholder (not used)
      g2.dispose();
      // build skirt manually
      const step = 4, rows = Math.round((s1 - s0) / step) + 1;
      const pos = new Float32Array(rows * 2 * 3), uv = new Float32Array(rows * 2 * 2), idx = [];
      const f = {};
      for (let r = 0; r < rows; r++) {
        const s = s0 + (s1 - s0) * (r / (rows - 1));
        track.sample(s, f);
        const x = f.px + f.rx * side * 8.2, z = f.pz + f.rz * side * 8.2;
        pos.set([x, 0, z, x, tunnelRoofHeight(s, 8.2) + 1.5, z], r * 6);
        uv.set([s / 9, 0, s / 9, 1], r * 4);
      }
      for (let r = 0; r < rows - 1; r++) { const a = r * 2, b = a + 1, c = a + 2, d = a + 3; idx.push(a, b, c, b, d, c); }
      const gg = new THREE.BufferGeometry();
      gg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      gg.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      gg.setIndex(idx); gg.computeVertexNormals();
      const skirt = new THREE.Mesh(gg, mats.rock);
      group.add(skirt);
    }
  }
  // ceiling lamps: two rows, every 22 m (instanced)
  {
    const L = [];
    const f = {};
    for (let s = s0 + 11; s < s1; s += 22) {
      track.sample(s, f);
      for (const lat of [-2.6, 2.6]) {
        const y = 6.62;
        const m = new THREE.Matrix4().compose(
          new THREE.Vector3(f.px + f.rx * lat, y, f.pz + f.rz * lat),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(0.12 * Math.sign(lat), f.yaw, 0, 'YXZ')),
          new THREE.Vector3(0.26, 0.07, 1.7),
        );
        L.push(m);
      }
    }
    const box = new THREE.BoxGeometry(1, 1, 1); SHARED_GEO.add(box);
    const im = new THREE.InstancedMesh(box, mats.tunnelLamp, L.length);
    L.forEach((m, i) => im.setMatrixAt(i, m));
    im.instanceMatrix.needsUpdate = true; im.frustumCulled = false;
    group.add(im);
  }
}

// portal facade at tunnel mouth (s = boundary), placed in the chunk group
function buildPortal(group, track, s, mats) {
  const f = track.sample(s, {});
  const shape = new THREE.Shape();
  shape.moveTo(-10.5, -0.6); shape.lineTo(10.5, -0.6); shape.lineTo(10.5, 11.6); shape.lineTo(-10.5, 11.6); shape.closePath();
  const hole = new THREE.Path();
  const prof = TUNNEL_PROFILE;
  hole.moveTo(prof[0][0], -0.01);
  for (let i = 0; i < prof.length; i++) hole.lineTo(prof[i][0], prof[i][1]);
  hole.lineTo(prof[prof.length - 1][0], -0.01);
  hole.closePath();
  shape.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 1.6, bevelEnabled: false, curveSegments: 6 });
  geo.translate(0, 0, -0.8);
  // scale uv for concrete texture
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 6, uv.getY(i) / 6);
  const mesh = new THREE.Mesh(geo, mats.concrete);
  mesh.position.set(f.px, 0, f.pz);
  mesh.rotation.y = f.yaw;
  group.add(mesh);
}

// ------------------------------------------------------------------ coast
function buildCoast(group, track, s0, s1, mats, world, rnd, texOn, seaMats) {
  // left cliff (rock) — lats ascending from far to road
  {
    const lats = [-64, -46, -32, -23, -17, -13, -10.5, -9, -7.9];
    const g = ribbonGeo(track, s0, s1, lats, (s, lat) => 0.02 + coastCliffHeight(s, Math.abs(lat)), (s, lat) => [lat / 7, s / 7], 3);
    group.add(new THREE.Mesh(g, mats.rock));
  }
  // right shoulder dropping to the sea
  {
    const lats = [7.8, 9.0, 10.5, 12.5];
    const g = ribbonGeo(track, s0, s1, lats, (s, lat) => -0.15 - (lat - 7.8) * 0.55, (s, lat) => [lat / 5, s / 5], 3);
    group.add(new THREE.Mesh(g, mats.rock));
  }
  // concrete breakwater barrier (jersey profile ribbon) + steel rail on top
  {
    // cross-section points (lat, y) ascending lat: outer-bottom, outer-top, inner-top, inner-bottom
    const prof = [[7.15, 0], [7.28, 0.86], [7.62, 0.86], [7.75, 0]];
    const step = 2, rows = Math.round((s1 - s0) / step) + 1, cols = prof.length;
    const pos = new Float32Array(rows * cols * 3), uv = new Float32Array(rows * cols * 2), idx = [];
    const f = {};
    for (let r = 0; r < rows; r++) {
      const s = s0 + (s1 - s0) * (r / (rows - 1));
      track.sample(s, f);
      for (let c = 0; c < cols; c++) {
        const k = r * cols + c, [lat, y] = prof[c];
        pos[k * 3] = f.px + f.rx * lat; pos[k * 3 + 1] = y; pos[k * 3 + 2] = f.pz + f.rz * lat;
        uv[k * 2] = s / 4; uv[k * 2 + 1] = y / 2;
      }
    }
    for (let r = 0; r < rows - 1; r++) for (let c = 0; c < cols - 1; c++) {
      const a = r * cols + c, b = a + 1, d = a + cols, e = d + 1; idx.push(a, b, d, b, e, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    group.add(new THREE.Mesh(g, mats.barrier));
    // steel rail above the barrier
    const g2 = ribbonGeo(track, s0, s1, [7.42, 7.42], null, () => [0, 0], 2);
    g2.dispose();
    const pos2 = new Float32Array(rows * 2 * 3), uv2 = new Float32Array(rows * 2 * 2), idx2 = [];
    for (let r = 0; r < rows; r++) {
      const s = s0 + (s1 - s0) * (r / (rows - 1));
      track.sample(s, f);
      for (let c = 0; c < 2; c++) {
        const k = r * 2 + c, y = c === 0 ? 1.18 : 1.48;
        pos2[k * 3] = f.px + f.rx * 7.42; pos2[k * 3 + 1] = y; pos2[k * 3 + 2] = f.pz + f.rz * 7.42;
        uv2[k * 2] = s / 5; uv2[k * 2 + 1] = c;
      }
    }
    for (let r = 0; r < rows - 1; r++) { const a = r * 2, b = a + 1, c = a + 2, d = a + 3; idx2.push(a, b, c, b, d, c); }
    const gg = new THREE.BufferGeometry();
    gg.setAttribute('position', new THREE.BufferAttribute(pos2, 3));
    gg.setAttribute('uv', new THREE.BufferAttribute(uv2, 2));
    gg.setIndex(idx2); gg.computeVertexNormals();
    const rail = new THREE.Mesh(gg, texOn ? mats.rail : mats.railToy);
    group.add(rail);
    if (texOn) world.swaps.push({ mesh: rail, tex: mats.rail, toy: mats.railToy });
  }
  // sea strip (wave shader)
  {
    const lats = [12.5, 40, 140, 480, 1500];
    const rows = Math.round((s1 - s0) / 20) + 1, cols = lats.length;
    const pos = new Float32Array(rows * cols * 3), idx = [];
    const f = {};
    for (let r = 0; r < rows; r++) {
      const s = s0 + (s1 - s0) * (r / (rows - 1));
      track.sample(s, f);
      for (let c = 0; c < cols; c++) {
        const k = r * cols + c, lat = lats[c];
        pos[k * 3] = f.px + f.rx * lat; pos[k * 3 + 1] = -2.55; pos[k * 3 + 2] = f.pz + f.rz * lat;
      }
    }
    for (let r = 0; r < rows - 1; r++) for (let c = 0; c < cols - 1; c++) {
      const a = r * cols + c, b = a + 1, d = a + cols, e = d + 1; idx.push(a, b, d, b, e, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setIndex(idx); g.computeVertexNormals();
    const sea = new THREE.Mesh(g, seaMats);
    sea.frustumCulled = false;
    sea.layers.set(1); // not rendered into the reflection target it samples
    group.add(sea);
  }
  buildPalms(group, track, s0, s1, 7000 + Math.floor(s0), mats, world, texOn);
}

// ------------------------------------------------------------------ city
function buildCity(group, track, s0, s1, seed, mats, world, assets, rnd, texOn) {
  // sidewalks + curb
  for (const side of [-1, 1]) {
    const lats = side > 0 ? [7.2, 8.0, 13.2] : [-13.2, -8.0, -7.2];
    const g = ribbonGeo(track, s0, s1, lats, () => 0.15, (s, lat) => [lat / 3, s / 3], 3);
    group.add(new THREE.Mesh(g, mats.sidewalk));
    // curb face
    const geo = ribbonGeo(track, s0, s1, [side * 7.2, side * 7.2], (s, lat) => 0, () => [0, 0], 3);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, i % 2 === 0 ? 0 : 0.15);
    geo.dispose();
    // simple curb: thin box ribbon
    const rows = Math.round((s1 - s0) / 4) + 1;
    const pos = new Float32Array(rows * 2 * 3), uv = new Float32Array(rows * 2 * 2), idx = [];
    const f = {};
    for (let r = 0; r < rows; r++) {
      const s = s0 + (s1 - s0) * (r / (rows - 1));
      track.sample(s, f);
      for (let c = 0; c < 2; c++) {
        const k = r * 2 + c, y = c === 0 ? 0 : 0.15;
        pos[k * 3] = f.px + f.rx * side * 7.2; pos[k * 3 + 1] = y; pos[k * 3 + 2] = f.pz + f.rz * side * 7.2;
        uv[k * 2] = s / 2; uv[k * 2 + 1] = c;
      }
    }
    for (let r = 0; r < rows - 1; r++) { const a = r * 2, b = a + 1, c = a + 2, d = a + 3; idx.push(a, b, c, b, d, c); }
    const cg = new THREE.BufferGeometry();
    cg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    cg.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    cg.setIndex(idx); cg.computeVertexNormals();
    group.add(new THREE.Mesh(cg, mats.barrier));
  }
  // buildings (near + far skyline)
  const box = new THREE.BoxGeometry(1, 1, 1); SHARED_GEO.add(box);
  const placeBuilding = (s, lat, len, depth, h, matIdx) => {
    const f = track.sample(s, {});
    const geo = box.clone(); // per-building uv scale
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.max(1, Math.round(len / 7)), uv.getY(i) * Math.max(1, Math.round(h / 3.6)));
    const mesh = new THREE.Mesh(geo, mats.windowMats[matIdx % mats.windowMats.length]);
    mesh.position.set(f.px + f.rx * lat, h / 2 + 0.15, f.pz + f.rz * lat);
    mesh.rotation.y = f.yaw;
    mesh.scale.set(depth, h, len);
    group.add(mesh);
    return { f, mesh };
  };
  const near = [];
  for (const side of [-1, 1]) {
    let s = s0 + 14 + rnd() * 8;
    while (s < s1 - 16) {
      const len = 18 + rnd() * 16;
      const depth = 14 + rnd() * 14;
      const h = 14 + rnd() * 58;
      const front = 14.6 + rnd() * 4;          // lat of the facade facing the road
      const lat = side * (front + depth / 2);
      placeBuilding(Math.min(s1 - 12, s + len / 2), lat, len, depth, h, Math.floor(rnd() * 4));
      near.push({ s: s + len / 2, side, latFace: side * front, h, len });
      s += len + 2.5 + rnd() * 4;
    }
    // far skyline towers
    for (let k = 0; k < 2; k++) {
      const sFar = s0 + (k + 0.5 + (rnd() - 0.5) * 0.4) * (s1 - s0) / 2;
      placeBuilding(sFar, side * (66 + rnd() * 46), 22 + rnd() * 18, 20 + rnd() * 14, 50 + rnd() * 70, Math.floor(rnd() * 4));
    }
  }
  // neon signs on building faces facing the road
  for (const b of near) {
    if (rnd() > 0.9) continue;
    const mat = mats.neonMats[Math.floor(rnd() * mats.neonMats.length)];
    const vert = rnd() < 0.45;
    const w = vert ? 2.0 : 5.4, hgt = vert ? 6.4 : 1.8;
    const geo = new THREE.PlaneGeometry(w, hgt);
    const sign = new THREE.Mesh(geo, mat);
    const f = track.sample(b.s + (rnd() - 0.5) * 8, {});
    const y = 4.2 + rnd() * Math.min(14, Math.max(3, b.h - 12));
    const lf = b.latFace - b.side * 0.35;    // just in front of the facade
    sign.position.set(f.px + f.rx * lf, y, f.pz + f.rz * lf);
    sign.rotation.y = f.yaw + (b.side > 0 ? -Math.PI / 2 : Math.PI / 2);
    group.add(sign);
  }
  // street lamps: instanced pole + head + glow points, both sides every 26 m
  {
    const poles = [], heads = [];
    const f = {};
    for (let s = s0 + 8; s < s1; s += 26) {
      track.sample(s, f);
      for (const side of [-1, 1]) {
        const lat = side * 8.0;
        const x = f.px + f.rx * lat, z = f.pz + f.rz * lat;
        poles.push({ x, z, yaw: f.yaw, side });
        heads.push({ x: f.px + f.rx * (lat - side * 1.3), y: 8.6, z: f.pz + f.rz * (lat - side * 1.3) });
      }
    }
    const poleGeo = new THREE.CylinderGeometry(0.07, 0.11, 8.4, 6); poleGeo.translate(0, 4.3, 0); SHARED_GEO.add(poleGeo);
    const armGeo = new THREE.BoxGeometry(1.5, 0.08, 0.08); SHARED_GEO.add(armGeo);
    const headGeo = new THREE.BoxGeometry(0.55, 0.12, 0.24); SHARED_GEO.add(headGeo);
    const pIM = new THREE.InstancedMesh(poleGeo, mats.lampPole, poles.length);
    const aIM = new THREE.InstancedMesh(armGeo, mats.lampPole, poles.length);
    const hIM = new THREE.InstancedMesh(headGeo, mats.lampHead, poles.length);
    const q = new THREE.Quaternion(), e = new THREE.Euler(), m4 = new THREE.Matrix4(), v = new THREE.Vector3(), sc = new THREE.Vector3(1, 1, 1);
    poles.forEach((p, i) => {
      e.set(0, p.yaw, 0); q.setFromEuler(e);
      m4.compose(v.set(p.x, 0.15, p.z), q, sc); pIM.setMatrixAt(i, m4);
      m4.compose(v.set(p.x - Math.cos(p.yaw) * 0 + (p.side > 0 ? -1 : 1) * 0, 8.35, p.z), q, sc);
      // place arm from pole toward road centre: local X = right; side>0 (right) arm points to -R
      const ax = p.x + (p.side > 0 ? -0.7 : 0.7) * Math.cos(p.yaw), az = p.z - (p.side > 0 ? -0.7 : 0.7) * Math.sin(p.yaw);
      m4.compose(v.set(ax, 8.4, az), q, sc); aIM.setMatrixAt(i, m4);
      const hx = p.x + (p.side > 0 ? -1.4 : 1.4) * Math.cos(p.yaw), hz = p.z - (p.side > 0 ? -1.4 : 1.4) * Math.sin(p.yaw);
      m4.compose(v.set(hx, 8.42, hz), q, sc); hIM.setMatrixAt(i, m4);
      heads[i].x = hx; heads[i].z = hz;
    });
    pIM.instanceMatrix.needsUpdate = true; aIM.instanceMatrix.needsUpdate = true; hIM.instanceMatrix.needsUpdate = true;
    pIM.frustumCulled = false; aIM.frustumCulled = false; hIM.frustumCulled = false;
    group.add(pIM, aIM, hIM);
    // lamp glow points (additive)
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.Float32BufferAttribute(heads.flatMap((h) => [h.x, h.y, h.z]), 3));
    const pm = new THREE.PointsMaterial({
      map: world.glowTex, color: 0xffc27a, size: 4.2, sizeAttenuation: true, transparent: true, opacity: 0.85,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: true,
    });
    const pts = new THREE.Points(pg, pm); pts.layers.set(1); pts.frustumCulled = false;
    group.add(pts);
  }
  // two Poly Haven street lamp props per chunk on the sidewalk for close-up detail
  if (assets.streetLamp) {
    const f = {};
    for (let k = 0; k < 2; k++) {
      const s = s0 + (k + 0.5) * (s1 - s0) / 2 + 40;
      track.sample(s, f);
      const side = k === 0 ? -1 : 1;
      const lamp = assets.streetLamp.clone(true);
      lamp.position.set(f.px + f.rx * side * 9.6, 0.15, f.pz + f.rz * side * 9.6);
      lamp.rotation.y = f.yaw + (side > 0 ? Math.PI / 2 : -Math.PI / 2);
      group.add(lamp);
    }
  }
}

// ------------------------------------------------------------------ rest stop
function buildRest(group, track, s0, s1, mats, world, assets, rnd, texOn, ci, mex) {
  const { parkS0, parkS1 } = world;
  // parking apron (drivable lay-by) — asphalt
  const a0 = Math.max(s0, parkS0), a1 = Math.min(s1, parkS1);
  if (a1 > a0) {
    const lats = [6.2, 10, 15, 20, 27];
    const g = ribbonGeo(track, a0, a1, lats, () => 0.02, (s, lat) => [lat / 5, s / 5], 2);
    group.add(new THREE.Mesh(g, mats.apron));
    // bay stripes (instanced white boxes)
    const stripes = [];
    const f = {};
    for (let s = a0 + 10; s < a1 - 6; s += 3.4) {
      track.sample(s, f);
      stripes.push(new THREE.Matrix4().compose(
        new THREE.Vector3(f.px + f.rx * 24.6, 0.035, f.pz + f.rz * 24.6),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, f.yaw, 0)),
        new THREE.Vector3(0.12, 0.02, 4.6)));
    }
    if (stripes.length) {
      const b = new THREE.BoxGeometry(1, 1, 1); SHARED_GEO.add(b);
      const im = new THREE.InstancedMesh(b, mats.whiteLine, stripes.length);
      stripes.forEach((m, i) => im.setMatrixAt(i, m));
      im.instanceMatrix.needsUpdate = true; im.frustumCulled = false;
      group.add(im);
    }
    // wooden shelter (posts + gable roof) at lat 20.5
    const shS = (parkS0 + parkS1) / 2 - 6;
    track.sample(shS, f);
    const px = f.px + f.rx * 20.5, pz = f.pz + f.rz * 20.5;
    const shelter = new THREE.Group();
    shelter.position.set(px, 0.02, pz); shelter.rotation.y = f.yaw;
    const wood = mats.wood;
    for (const sx of [-2.8, 2.8]) for (const sz of [-1.9, 1.9]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.1, 0.22), wood);
      post.position.set(sx, 1.55, sz); post.castShadow = true; shelter.add(post);
    }
    for (const sx of [-2.8, 2.8]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 4.2), wood);
      beam.position.set(sx, 3.05, 0); shelter.add(beam);
    }
    for (const sd of [-1, 1]) {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.14, 2.65), wood);
      slab.position.set(0, 3.55, sd * 1.08); slab.rotation.x = sd * 0.44; slab.castShadow = true; shelter.add(slab);
    }
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(6.7, 0.16, 0.22), wood);
    ridge.position.set(0, 4.36, 0); shelter.add(ridge);
    // bench inside
    const bench0 = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.12, 0.55), wood);
    bench0.position.set(0, 0.55, 1.1); shelter.add(bench0);
    for (const sx of [-1.3, 1.3]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.55, 0.5), wood);
      leg.position.set(sx, 0.27, 1.1); shelter.add(leg);
    }
    group.add(shelter);

    // PH props: picnic tables + benches + street lamps
    const put = (obj, s, lat, y, yawOff = 0, scale = 1) => {
      if (!obj) return;
      const fr = track.sample(s, f);
      const o = obj.clone(true);
      o.position.set(fr.px + fr.rx * lat, y, fr.pz + fr.rz * lat);
      o.rotation.y = fr.yaw + yawOff;
      o.scale.setScalar(scale);
      group.add(o);
    };
    put(assets.picnicTable, parkS0 + 26, 17.5, 0.02, 0.4, 1.0);
    put(assets.picnicTable, parkS0 + 48, 15.5, 0.02, 2.1, 1.0);
    put(assets.picnicTable, parkS0 + 132, 17.0, 0.02, 1.2, 1.0);
    put(assets.bench, parkS0 + 92, 25.2, 0.02, Math.PI / 2, 1.0);
    put(assets.bench, parkS0 + 106, 25.2, 0.02, Math.PI / 2, 1.0);
    put(assets.bench, parkS0 + 150, 24.8, 0.02, Math.PI / 2, 1.0);
    for (let k = 0; k < 4; k++) put(assets.streetLamp, parkS0 + 14 + k * 48, 8.7, 0.02, Math.PI / 2, 1.0);
    // parked cars (static) in two bays
    if (mex && mex.parkedCar) {
      put(mex.parkedCar('sedan', 1), parkS0 + 40, 22.8, 0.02, Math.PI / 2, 1.0);
      put(mex.parkedCar('suv', 3), parkS0 + 78, 22.8, 0.02, Math.PI / 2, 1.0);
    }
    // lamp glow at apron lamps
    const gp = [];
    for (let k = 0; k < 4; k++) {
      const fr = track.sample(parkS0 + 14 + k * 48, f);
      gp.push(fr.px + fr.rx * 8.3, 5.6, fr.pz + fr.rz * 8.3);
    }
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3));
    const pm = new THREE.PointsMaterial({ map: world.glowTex, color: 0xffc98a, size: 3.6, sizeAttenuation: true, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, fog: true });
    const pts = new THREE.Points(pg, pm); pts.layers.set(1); pts.frustumCulled = false; group.add(pts);
  }
  // viewpoint deck (chunk 8): wooden platform on the left with railing + bench + lamp
  if (ci === 8) {
    const vS = s0 + 190;
    const fr = track.sample(vS, {});
    const deck = new THREE.Group();
    deck.position.set(fr.px - fr.rx * 15.5, 0.55, fr.pz - fr.rz * 15.5);
    deck.rotation.y = fr.yaw;
    const wood = mats.wood;
    const floor = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.22, 4.6), wood); floor.receiveShadow = true; deck.add(floor);
    for (const sx of [-3.6, 3.6]) for (const sz of [-2.1, 2.1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.4, 0.22), wood); leg.position.set(sx, -0.82, sz); deck.add(leg);
    }
    // railing on 4 edges (gap on road side)
    for (const [w, x, z] of [[7.5, 0, 2.25], [4.6, 3.7, 0], [4.6, -3.7, 0], [2.6, -2.4, -2.25], [2.6, 2.4, -2.25]]) {
      const r1 = new THREE.Mesh(new THREE.BoxGeometry(w === 4.6 ? 0.12 : w, 0.10, w === 4.6 ? 4.6 : 0.12), wood);
      r1.position.set(x, 0.95, z); deck.add(r1);
      const r2 = new THREE.Mesh(r1.geometry, wood); r2.position.set(x, 0.55, z); deck.add(r2);
    }
    group.add(deck);
    const put = (obj, s, lat, y, yawOff = 0) => {
      if (!obj) return;
      const f2 = track.sample(s, {});
      const o = obj.clone(true);
      o.position.set(f2.px + f2.rx * lat, y, f2.pz + f2.rz * lat);
      o.rotation.y = f2.yaw + yawOff; group.add(o);
    };
    put(assets.bench, vS, -16.0, 0.68, Math.PI); // facing valley (away from road)
    put(assets.streetLamp, vS + 8, -10.8, 0, 0.6);
  }
  // rest-area sign at the beginning
  if (ci === 6) {
    makeSign(track, s0 + 24, 10.2, ['휴게소·전망대', '주차장 P 200 m'], 1, mats, world, group, world.signTexCache);
  }
  // firs sparse around rest area (skip the parking side)
  buildFirs(group, track, s0, s1, 3000 + ci * 37, world, texOn, 0.42);
}

// ------------------------------------------------------------------ world
export function buildWorld(scene, track, mats, assets, opts = {}) {
  const { L, M, ds, sample, curve } = track;
  const chunkLen = L / NCH;
  const parkS0 = 6 * chunkLen + 42;
  const parkS1 = parkS0 + 172;

  const world = {
    track, chunkLen, NCH, parkS0, parkS1,
    chunks: new Map(), swaps: [], signTexCache: {}, flags: { texture: true },
    glowTex: opts.glowTex || null, stats: { builds: 0, disposes: 0 },
  };

  initFirAssets(assets);

  const seaMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: opts.uTime || { value: 0 },
      uSunDir: opts.uSunDir || { value: new THREE.Vector3(0.4, 0.12, 0.9).normalize() },
      uSky: { value: new THREE.Color(0xff8a4a) },
      uDeep: { value: new THREE.Color(0x06283c) },
      tReflect: opts.tReflect || { value: null },
      uReflMatrix: opts.uReflMatrix || { value: new THREE.Matrix4() },
    },
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `
      precision highp float;
      varying vec3 vW;
      uniform float uTime; uniform vec3 uSunDir; uniform vec3 uSky; uniform vec3 uDeep;
      uniform sampler2D tReflect; uniform mat4 uReflMatrix;
      void main(){
        vec2 p = vW.xz; float t = uTime;
        float w1 = sin(p.x * 0.13 + p.y * 0.05 + t * 1.3);
        float w2 = sin(p.x * 0.31 - p.y * 0.22 + t * 1.9);
        float w3 = sin(p.y * 0.47 + p.x * 0.17 + t * 2.6);
        vec3 n = normalize(vec3(
          0.055 * cos(p.x * 0.13 + p.y * 0.05 + t * 1.3) + 0.045 * cos(p.x * 0.31 - p.y * 0.22 + t * 1.9) + 0.02 * cos(p.x * 0.8 + t * 3.0),
          1.0,
          0.03 * cos(p.x * 0.13 + p.y * 0.05 + t * 1.3) - 0.04 * cos(p.x * 0.31 - p.y * 0.22 + t * 1.9) + 0.04 * cos(p.y * 0.47 + p.x * 0.17 + t * 2.6)));
        vec3 V = normalize(cameraPosition - vW);
        float fres = pow(1.0 - max(dot(n, V), 0.0), 3.4);
        vec3 R = reflect(-V, n);
        vec4 rc = uReflMatrix * vec4(vW, 1.0);
        vec2 ruv = rc.xy / max(rc.w, 1e-4) + n.xz * 0.018;
        vec3 refl = texture2D(tReflect, clamp(ruv, vec2(0.002), vec2(0.998))).rgb;
        vec3 water = mix(uDeep, vec3(0.025, 0.22, 0.32), 0.35 + 0.30 * (w2 * 0.5 + 0.5));
        vec3 reflT = mix(refl, refl * vec3(0.42, 0.70, 0.95), 0.62);
        vec3 col = mix(water, reflT, clamp(0.14 + 0.80 * fres, 0.0, 1.0));
        float sd = max(dot(R, uSunDir), 0.0);
        col += vec3(1.0, 0.60, 0.30) * (pow(sd, 350.0) * 8.0 + pow(sd, 40.0) * 0.8);
        float crest = smoothstep(0.78, 0.99, w1 * 0.55 + w2 * 0.45 + 0.5);
        col += vec3(0.60, 0.74, 0.86) * crest * 0.08;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });

  const chunkSeed = (ci) => 9100 + ci * 733;

  function buildChunk(ci) {
    const b = biomeOfChunk(ci);
    const s0 = ci * chunkLen, s1 = (ci + 1) * chunkLen;
    const group = new THREE.Group();
    scene.add(group);
    const rnd = mulberry32(chunkSeed(ci));
    const texOn = world.flags.texture;

    // ---- road ribbon (2 m rows)
    {
      const isSnow = b === 0 || (b === 1 && ci === 6) || (b === 1 && ci === 9);
      const mat = isSnow ? mats.road : mats.roadAsphalt;
      const g = ribbonGeo(track, s0, s1, [-7.05, -5.3, -3.5, -1.75, 0, 1.75, 3.5, 5.3, 7.05],
        () => 0, (s, lat) => [lat / 14 + 0.5, s / 16], 2);
      const road = new THREE.Mesh(g, mat);
      road.receiveShadow = true; road.layers.set(1); road.renderOrder = 0;
      group.add(road);
    }

    if (b === 0) {
      // ---- ALPINE
      for (const side of [-1, 1]) {
        const lats = (side > 0 ? [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1].map((_, i) => [7.0, 8.3, 9.7, 11.5, 14, 17.5, 22, 28, 35, 43, 52][i])
          : [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1].map((_, i) => -[52, 43, 35, 28, 22, 17.5, 14, 11.5, 9.7,8.3, 7.0][i]));
        const g = ribbonGeo(track, s0, s1, lats, (s, lat) => (Math.abs(lat) <= 7.01 ? 0.01 : terrainHeight(s, Math.abs(lat))), (s, lat) => [lat / 9, s / 9], 3);
        group.add(new THREE.Mesh(g, mats.terrain));
      }
      // guardrails both sides
      for (const side of [-1, 1]) {
        const rows = Math.round((s1 - s0) / 2) + 1;
        const pos = new Float32Array(rows * 2 * 3), uv = new Float32Array(rows * 2 * 2), idx = [];
        const f = {};
        for (let r = 0; r < rows; r++) {
          const s = s0 + (s1 - s0) * (r / (rows - 1));
          sample(s, f);
          for (let c = 0; c < 2; c++) {
            const k = r * 2 + c, y = c === 0 ? 0.30 : 0.78;
            pos[k * 3] = f.px + f.rx * side * 7.35; pos[k * 3 + 1] = y; pos[k * 3 + 2] = f.pz + f.rz * side * 7.35;
            uv[k * 2] = s / 5; uv[k * 2 + 1] = c;
          }
        }
        for (let r = 0; r < rows - 1; r++) { const a = r * 2, b2 = a + 1, c = a + 2, d = a + 3; idx.push(a, b2, c, b2, d, c); }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
        g.setIndex(idx); g.computeVertexNormals();
        const rail = new THREE.Mesh(g, texOn ? mats.rail : mats.railToy);
        group.add(rail);
        if (texOn) world.swaps.push({ mesh: rail, tex: mats.rail, toy: mats.railToy });
      }
      // posts
      const step = 4, n = Math.floor((s1 - s0) / step);
      const postGeo = new THREE.BoxGeometry(0.09, 0.82, 0.09); SHARED_GEO.add(postGeo);
      const posts = new THREE.InstancedMesh(postGeo, texOn ? mats.post : mats.postToy, n * 2);
      const dummy = new THREE.Object3D(); let pi = 0; const f = {};
      for (const side of [-1, 1]) for (let k = 0; k < n; k++) {
        sample(s0 + k * step, f);
        dummy.position.set(f.px + f.rx * side * 7.52, 0.39, f.pz + f.rz * side * 7.52);
        dummy.rotation.set(0, f.yaw, 0); dummy.updateMatrix();
        posts.setMatrixAt(pi++, dummy.matrix);
      }
      posts.frustumCulled = false; group.add(posts);
      if (texOn) world.swaps.push({ mesh: posts, tex: mats.post, toy: mats.postToy });
      buildFirs(group, track, s0, s1, chunkSeed(ci), world, texOn, 1.0);
      // signs
      if (ci % 2 === 0) {
        const texts = [['서울', '84 km'], ['양양', '32 km'], ['속초', '48 km'], ['대관령', '12 km'], ['평창', '19 km'], ['춘천', '36 km']];
        makeSign(track, s0 + 110 + (ci % 3) * 60, 10.2, texts[ci % texts.length], ci % 4 === 3 ? 1 : 0, mats, world, group, world.signTexCache);
      }
      // far mountain billboards
      const mountMat = world.mountainMat || (world.mountainMat = makeMountainMat(world));
      const f2 = sample(s0 + chunkLen * 0.5, {});
      for (const side of [-1, 1]) {
        const m = new THREE.Mesh(world.mountainGeo || (world.mountainGeo = makeMountainPlane()), mountMat);
        const dist = 520 + (ci % 3) * 70;
        m.position.set(f2.px + f2.rx * side * dist, 34, f2.pz + f2.rz * side * dist);
        m.scale.set(1.5, 1.1, 1.0);
        m.lookAt(f2.px, 34, f2.pz);
        group.add(m);
      }
    } else if (b === 1) {
      // ---- REST
      {
        const leftLats = [-43, -31, -23, -17, -13, -10.4, -8.6, -7.0];
        const gL = ribbonGeo(track, s0, s1, leftLats, (s, lat) => (Math.abs(lat) <= 7.01 ? 0.01 : terrainHeight(s, Math.abs(lat), 1)), (s, lat) => [lat / 9, s / 9], 3);
        group.add(new THREE.Mesh(gL, mats.terrain));
        const rightLats = [7.0, 8.6, 10.4, 13, 17, 23, 31, 43];
        const hFn = (s, lat) => (Math.abs(lat) <= 7.01 ? 0.01 : terrainHeight(s, Math.abs(lat), 1));
        // the parking lay-by (chunk 6) cuts the right-side snow bank back to the apron edge (lat 27)
        const segs = ci === 6
          ? [[s0, parkS0, rightLats], [parkS0, parkS1, [27.0, 31, 43]], [parkS1, s1, rightLats]]
          : [[s0, s1, rightLats]];
        for (const [sa, sb, lats] of segs) {
          if (sb - sa < 1) continue;
          const g = ribbonGeo(track, sa, sb, lats, lats[0] >= 27 ? (s, lat) => (lat <= 27.01 ? 0.02 : terrainHeight(s, lat, 1)) : hFn, (s, lat) => [lat / 9, s / 9], 3);
          group.add(new THREE.Mesh(g, mats.terrain));
        }
      }
      buildRest(group, track, s0, s1, mats, world, assets, rnd, texOn, ci, opts);
      // guardrail: left side always; right side except at the apron
      for (const side of [-1, 1]) {
        if (side === 1) continue; // right side rail replaced by apron kerb in rest stop
        const rows = Math.round((s1 - s0) / 2) + 1;
        const pos = new Float32Array(rows * 2 * 3), uv = new Float32Array(rows * 2 * 2), idx = [];
        const f = {};
        for (let r = 0; r < rows; r++) {
          const s = s0 + (s1 - s0) * (r / (rows - 1));
          sample(s, f);
          for (let c = 0; c < 2; c++) {
            const k = r * 2 + c, y = c === 0 ? 0.30 : 0.78;
            pos[k * 3] = f.px + f.rx * side * 7.35; pos[k * 3 + 1] = y; pos[k * 3 + 2] = f.pz + f.rz * side * 7.35;
            uv[k * 2] = s / 5; uv[k * 2 + 1] = c;
          }
        }
        for (let r = 0; r < rows - 1; r++) { const a = r * 2, b2 = a + 1, c = a + 2, d = a + 3; idx.push(a, b2, c, b2, d, c); }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
        g.setIndex(idx); g.computeVertexNormals();
        const rail = new THREE.Mesh(g, texOn ? mats.rail : mats.railToy);
        group.add(rail);
        if (texOn) world.swaps.push({ mesh: rail, tex: mats.rail, toy: mats.railToy });
      }
      // right side rail for chunks 7..9 outside the apron s-range
      if (ci !== 6) {
        const rows = Math.round((s1 - s0) / 2) + 1;
        const pos = new Float32Array(rows * 2 * 3), uv = new Float32Array(rows * 2 * 2), idx = [];
        const f = {};
        for (let r = 0; r < rows; r++) {
          const s = s0 + (s1 - s0) * (r / (rows - 1));
          sample(s, f);
          for (let c = 0; c < 2; c++) {
            const k = r * 2 + c, y = c === 0 ? 0.30 : 0.78;
            pos[k * 3] = f.px + f.rx * 7.35; pos[k * 3 + 1] = y; pos[k * 3 + 2] = f.pz + f.rz * 7.35;
            uv[k * 2] = s / 5; uv[k * 2 + 1] = c;
          }
        }
        for (let r = 0; r < rows - 1; r++) { const a = r * 2, b2 = a + 1, c = a + 2, d = a + 3; idx.push(a, b2, c, b2, d, c); }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
        g.setIndex(idx); g.computeVertexNormals();
        const rail = new THREE.Mesh(g, texOn ? mats.rail : mats.railToy);
        group.add(rail);
        if (texOn) world.swaps.push({ mesh: rail, tex: mats.rail, toy: mats.railToy });
      }
      const mountMat = world.mountainMat || (world.mountainMat = makeMountainMat(world));
      const f2 = sample(s0 + chunkLen * 0.5, {});
      for (const side of [-1, 1]) {
        const m = new THREE.Mesh(world.mountainGeo || (world.mountainGeo = makeMountainPlane()), mountMat);
        const dist = 540 + (ci % 2) * 70;
        m.position.set(f2.px + f2.rx * side * dist, 30, f2.pz + f2.rz * side * dist);
        m.scale.set(1.6, 1.05, 1.0);
        m.lookAt(f2.px, 30, f2.pz);
        group.add(m);
      }
    } else if (b === 2) {
      // ---- TUNNEL
      buildTunnel(group, track, s0, s1, mats, world, rnd, texOn);
      if (ci === 10) buildPortal(group, track, s0 + 0.5, mats);
      if (ci === 13) buildPortal(group, track, s1 - 0.5, mats);
    } else if (b === 3) {
      // ---- COAST
      buildCoast(group, track, s0, s1, mats, world, rnd, texOn, seaMat);
      if (ci % 3 === 0) {
        const texts = [['해안도로', 'Sunset Coast'], ['방파제', '2 km'], ['바다 전망대', '5 km']];
        makeSign(track, s0 + 90, -10.6, texts[(ci / 3) % texts.length | 0], 0, mats, world, group, world.signTexCache);
      }
    } else {
      // ---- CITY
      buildCity(group, track, s0, s1, chunkSeed(ci), mats, world, assets, rnd, texOn);
      if (ci === 21) makeSign(track, s0 + 40, -10.2, ['네온 시티', '다운타운 2 km'], 0, mats, world, group, world.signTexCache);
    }

    world.chunks.set(ci, { group, biome: b, s0, s1 });
    world.stats.builds++;
  }

  function disposeChunk(ci) {
    const c = world.chunks.get(ci);
    if (!c) return;
    c.group.traverse((o) => {
      if (o.isMesh) {
        if (o.geometry && !SHARED_GEO.has(o.geometry)) o.geometry.dispose();
        if (o.material && o.material !== undefined) {
          if (Array.isArray(o.material)) o.material.forEach((m) => { if (m.userData.temp) { m.map?.dispose(); m.dispose(); } });
          else if (o.material.userData && o.material.userData.temp) { o.material.map?.dispose(); o.material.dispose(); }
        }
      }
    });
    // drop swaps belonging to this chunk
    world.swaps = world.swaps.filter((sw) => !isDescendant(sw.mesh, c.group));
    scene.remove(c.group);
    world.chunks.delete(ci);
    world.stats.disposes++;
  }
  function isDescendant(o, root) { let p = o; while (p) { if (p === root) return true; p = p.parent; } return false; }

  world.update = function (s, force = false) {
    const cur = Math.floor(((s % L) + L) % L / chunkLen) % NCH;
    const want = new Set();
    for (let d = -1; d <= 3; d++) want.add((cur + d + NCH) % NCH);
    if (force) { want.add((cur + 4) % NCH); want.add((cur + 5) % NCH); }
    let built = false;
    for (const ci of want) if (!world.chunks.has(ci)) { buildChunk(ci); built = true; }
    // dispose chunks outside [-2, +8]
    for (const ci of [...world.chunks.keys()]) {
      let d = (ci - cur + NCH) % NCH;
      if (d > NCH / 2) d -= NCH;
      if (d < -2 || d > (force ? 7 : 3)) disposeChunk(ci);
    }
    world.current = cur;
    return built;
  };

  world.biomeAt = function (s) {
    const u = (((s % L) + L) % L) / chunkLen;
    return biomeOfChunk(Math.floor(u) % NCH);
  };
  // smooth blend: returns {a, b, t}
  world.blendAt = function (s) {
    const u = (((s % L) + L) % L) / chunkLen;
    const i = Math.floor(u) % NCH, f = u - Math.floor(u);
    let a = biomeOfChunk(i), b = a, t = 0;
    if (f < 0.30) { b = a; a = biomeOfChunk((i - 1 + NCH) % NCH); t = 0.5 + 0.5 * (f / 0.30); }
    else if (f > 0.70) { b = biomeOfChunk((i + 1) % NCH); a = biomeOfChunk(i); t = (f - 0.70) / 0.30 * 0.5; }
    return { a, b, t };
  };
  world.smoothstepBlend = (s) => {
    const { a, b, t } = world.blendAt(s);
    const k = t * t * (3 - 2 * t);
    return { a, b, t: k };
  };

  // lateral driving limits (rest-stop apron widens the right side)
  world.latLimits = function (s) {
    const ss = ((s % L) + L) % L;
    if (ss > parkS0 + 6 && ss < parkS1 - 6) return { min: -5.85, max: 25.0 };
    return { min: -5.85, max: 5.85 };
  };
  world.inPark = function (s) { const ss = ((s % L) + L) % L; return ss > parkS0 && ss < parkS1; };

  // walking limits + ground height
  world.walkLimits = function (s) {
    const b = world.biomeAt(s);
    if (b === 2) return { min: -6.9, max: 6.9 };
    if (b === 3) return { min: -12.5, max: 8.3 };
    if (b === 4) return { min: -13.0, max: 13.0 };
    if (b === 1 && world.inPark(s)) return { min: -26, max: 25.5 };
    return { min: -26, max: 26 };
  };
  world.groundY = function (s, lat) {
    const a = Math.abs(lat);
    if (a <= 7.0) return 0.0;
    const b = world.biomeAt(s);
    if (b === 0) return terrainHeight(s, a);
    if (b === 1) {
      if (lat > 6.0 && world.inPark(s)) return lat < 27 ? 0.02 : terrainHeight(s, a, 1);
      return terrainHeight(s, a, 1);
    }
    if (b === 2) return 0;
    if (b === 3) return lat < 0 ? coastCliffHeight(s, a) : Math.max(-2.4, -0.15 - (lat - 7.8) * 0.55);
    if (b === 4) return a > 7.2 ? 0.15 : 0;
    return 0;
  };
  world.inTunnel = function (s) {
    const ss = ((s % L) + L) % L;
    return ss >= BIOME_CHUNKS[2][0] * chunkLen + 2 && ss <= BIOME_CHUNKS[2][1] * chunkLen - 2;
  };
  world.destS = (biomeIdx) => {
    const r = BIOME_CHUNKS[biomeIdx];
    return ((r[0] + r[1]) / 2) * chunkLen;
  };

  world.setTextureFX = function (on) {
    world.flags.texture = on;
    for (const sw of world.swaps) sw.mesh.material = on ? sw.tex : sw.toy;
  };

  // build initial chunks around start
  world.update(0);
  return world;
}

function makeMountainMat(world) {
  if (!world._mountTex) world._mountTex = makeMountainTexture(7);
  return new THREE.MeshBasicMaterial({
    color: 0x7e82a6, map: world._mountTex, transparent: true, alphaTest: 0.45, depthWrite: true, fog: true, side: THREE.DoubleSide,
  });
}
function makeMountainPlane() {
  const g = new THREE.PlaneGeometry(900, 260); SHARED_GEO.add(g); return g;
}
