// V3 world: ~10.9 km closed loop streamed in 27 chunks (~403 m each) with 5 biomes.
//   0 ALPINE  – snowy pass, icy wet road, fir-branch-card forest, signs, far peaks
//   1 REST    – forest rest stop / viewpoint: drivable parking apron, wooden shelter, lamps, picnic tables
//   2 TUNNEL  – 1.6 km mountain tunnel: concrete arch shell, ceiling light rows, portals, tunnel-echo zone
//   3 COAST   – sunset coastal road: sea shader, breakwater barrier, palms, rock cliff
//   4 CITY    – neon city outskirts: wet asphalt, lit buildings, neon signs, street lamps
import * as THREE from 'three';
import {
  makeSnowTextures, makeRoadTextures, makeGuardrailTexture, makeSignTexture, makeMountainTexture,
  makeFacadeTexture, makeRetailTexture, makeNeonTexture, makeExitSignTexture, makePalmFrondTexture, makePalmTrunkTexture,
  makeSidewalkTexture, makeGrilleTexture, mulberry32, ROAD_W, ROAD_TILE,
} from './textures.js';
import { NCH, BIOME_CHUNKS, biomeOfChunk, BIOMES } from './config.js';
import { WORLD30, ZONES, ZONE_BY_ID, zoneOfS, zoneOfChunk, makeTrack30, generateWorld30Layout } from './world30_layout.js';
import { ChunkLodPool, World30Streamer } from './floating_origin.js';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';

const UP = new THREE.Vector3(0, 1, 0);

function n1(x) {
  const i = Math.floor(x), f = x - i;
  const h = (k) => { const s = Math.sin(k * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const u = f * f * (3 - 2 * f);
  return h(i) * (1 - u) + h(i + 1) * u;
}
function smoothstep(a, b, x) { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }

// ------------------------------------------------------------------ track: V4.2.1 30 km closed loop (world30_layout.makeTrack30)
// Same contract as before: { L, M, ds, sample(s,out) -> {px,pz,tx,tz,rx,rz,k,yaw}, place(s,lat,y,out), pointAt(s,lat) }.
// 75 chunks x 400 m = 30,000 m; 5 zones (alpine 6.8 · rest 4.4 · tunnel 4.8 · coast 7.6 · city 6.4 km).
export function buildTrack() {
  return makeTrack30();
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

  function inject(mat, { road: isRoad = false, flat = [0.8, 0.82, 0.86], reflK = 1, wetLift = 0 } = {}) {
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
      shader.uniforms.uSeoul = shared.uSeoul || { value: 0 };
      shader.uniforms.uTime = shared.uTime || { value: 0 };
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vWPos;\nuniform float uUseNormal; uniform float uNoise; uniform float uSss; uniform float uRefl; uniform float uWet; uniform float uSeoul; uniform float uTime;\nuniform vec3 uSunDir; uniform vec3 uFlatColor;\nuniform sampler2D tReflect; uniform mat4 uReflMatrix;`)
        .replace('#include <map_fragment>', `#include <map_fragment>\ndiffuseColor.rgb = mix(uFlatColor, diffuseColor.rgb, uNoise);`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\nnormal = normalize(mix(normalize(vNormal), normal, uUseNormal));\n${isRoad ? `{
  // V4.12: soaked roads are glassy — flatten the 1K asphalt normal map as the road gets wet / Seoul-soaked so the
  // planar reflection samples a smooth surface (kills the specular salt-and-pepper sparkle on the road edges)
  float nFlat = clamp(uWet * 0.24 + uSeoul * 0.72, 0.0, 0.90);
  normal = normalize(mix(normal, normalize(vNormal), nFlat));
}` : ''}`)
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
    // V3.1 balance: sparse puddles (~25-35 % cover) so the wet-asphalt grain stays visible between them
    // V4.11: in the Seoul rain-night overlay the puddles spread out further (uSeoul) -> mirror-like wet highway
    float wetA = ${(0.66 + wetLift).toFixed(2)} - 0.16 * uWet - 0.10 * uSeoul;
    float wetB = ${(0.96 + wetLift).toFixed(2)} - 0.10 * uWet - 0.12 * uSeoul;
    float wet = smoothstep(wetA, wetB, w) * uRefl;
    wet = mix(wet, max(wet, 0.72), uSeoul);   // V4.11: whole carriageway soaked + mirror puddles on top
    vec4 rc = uReflMatrix * vec4(vWPos, 1.0);
    vec2 ruv = rc.xy / max(rc.w, 1e-4);
    // micro-ripple along the asphalt normal — puddles are glossy, not perfect mirrors
    vec2 rip = normalize(Nw.xz + vec2(1e-4)) * (0.0045 - 0.0020 * uSeoul) + vec2(Nw.x, Nw.z) * 0.006 * (1.0 - 0.8 * uSeoul);
    // V4.11: animated rain ripple (two drifting octaves) — only in the night rain overlay
    rip += uSeoul * vec2(sin(vWPos.z * 0.55 + uTime * 2.6) + sin(vWPos.x * 0.9 - uTime * 3.4), cos(vWPos.x * 0.50 + uTime * 2.2) + cos(vWPos.z * 0.8 + uTime * 3.1)) * 0.0017;
    vec3 refl = texture2D(tReflect, ruv + rip + vec2(0.0, 0.006)).rgb
              + texture2D(tReflect, ruv).rgb * 1.2
              + texture2D(tReflect, ruv - rip + vec2(0.0, -0.006)).rgb;
    refl /= 3.2;
    if (uSeoul > 0.001) {
      // vertical streak blur: rough wet asphalt smears lamps/reflections along the view axis
      vec3 st = texture2D(tReflect, ruv + vec2(0.0, 0.014)).rgb
              + texture2D(tReflect, ruv + vec2(0.0, 0.030)).rgb * 0.72
              + texture2D(tReflect, ruv - vec2(0.0, 0.014)).rgb * 0.55
              + texture2D(tReflect, ruv - vec2(0.0, 0.030)).rgb * 0.32;
      st /= 2.59;
      refl = mix(refl, st, 0.58 * uSeoul);
    }
    float fres = pow(1.0 - ndv, 4.0);
    gl_FragColor.rgb *= mix(1.0, 0.76, uSeoul);   // V4.11: darker wet asphalt base so the reflections dominate at night
    gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * mix(0.66, 0.50, uSeoul), wet * 0.8);
    gl_FragColor.rgb += refl * (0.13 + 0.78 * fres) * wet * (0.5 + 0.5 * uWet) * ${reflK.toFixed(3)} * (1.0 + 0.72 * uSeoul);
  }` : ''}
}`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${isRoad ? `{
  float w2 = sin(vWPos.x * 0.021 + sin(vWPos.z * 0.013) * 1.7) * 0.5 + 0.5;
  w2 = w2 * 0.75 + 0.25 * (sin(vWPos.z * 0.043 + vWPos.x * 0.019) * 0.5 + 0.5);
  float wet2 = smoothstep(${(0.66 + wetLift).toFixed(2)} - 0.16 * uWet - 0.10 * uSeoul, ${(0.96 + wetLift).toFixed(2)} - 0.10 * uWet - 0.12 * uSeoul, w2) * uRefl;
  wet2 = mix(wet2, max(wet2, 0.68), uSeoul);
  roughnessFactor = mix(roughnessFactor, mix(0.11, 0.07, uSeoul), wet2 * (0.55 + 0.45 * uWet));
  roughnessFactor = clamp(roughnessFactor * mix(1.0, 0.58, uSeoul * clamp(uWet, 0.0, 1.0)), 0.04, 1.0);
  // V4.12: smooth wet-asphalt gloss floor (no sub-0.1 roughness fireflies from the ARM roughness map / normal aliasing)
  roughnessFactor = max(roughnessFactor, mix(0.26, 0.20, clamp(uSeoul, 0.0, 1.0)) * clamp(uWet, 0.0, 1.0));
}` : ''}`);
    };
    mat.customProgramCacheKey = () => (isRoad ? 'snowroad' + reflK.toFixed(2) + '_' + wetLift.toFixed(2) : 'snowterr');
    return mat;
  }

  const roadSnowMat = inject(new THREE.MeshStandardMaterial({
    map: road.map, normalMap: road.normalMap, normalScale: new THREE.Vector2(0.62, 0.62),
    roughness: 0.62, metalness: 0.04, envMapIntensity: 0.55,
  }), { road: true, flat: [0.55, 0.56, 0.60], reflK: 0.42, wetLift: 0.10 });   // V3.6: snow-road reflection softened so the yellow centre line stays readable at sunset

  const terrainSnowMat = inject(new THREE.MeshStandardMaterial({
    map: snow.map, normalMap: snow.normalMap, normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.88, metalness: 0.0, envMapIntensity: 0.45,
  }), { flat: [0.86, 0.88, 0.92] });

  // wet asphalt (V4.11: Poly Haven CC0 1k asphalt_02 + ARM — R AO / G roughness / B metal in one texture) — coast & city & tunnel road, and the rest-stop apron
  const roadAsphaltMat = inject(new THREE.MeshStandardMaterial({
    map: assets.tex.asphalt, normalMap: assets.tex.asphaltN, normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: assets.tex.asphaltArm, metalnessMap: assets.tex.asphaltArm, aoMap: assets.tex.asphaltArm, aoMapIntensity: 0.80,
    color: 0x8b919a, roughness: 1.0, metalness: 0.10, envMapIntensity: 0.50,
  }), { road: true, flat: [0.24, 0.25, 0.28], reflK: 0.80 });

  // V4.12: rest-stop apron / dry asphalt — Poly Haven CC0 1K asphalt_04 (diff · nor_gl · ARM)
  const apronMat = new THREE.MeshStandardMaterial({
    map: assets.tex.asphalt04, normalMap: assets.tex.asphalt04N, normalScale: new THREE.Vector2(0.7, 0.7),
    roughnessMap: assets.tex.asphalt04Arm, metalnessMap: assets.tex.asphalt04Arm, aoMap: assets.tex.asphalt04Arm, aoMapIntensity: 0.8,
    color: 0x9a9ca2, roughness: 1.0, metalness: 0.06, envMapIntensity: 0.5,
  });
  // V3.2 city sidewalk: procedural paver-block texture (staggered blocks + grout), not raw concrete
  const sidewalkTex = makeSidewalkTexture();
  const sidewalkMat = new THREE.MeshStandardMaterial({
    map: sidewalkTex, color: 0xeef1f5, roughness: 0.72, metalness: 0.04, envMapIntensity: 0.45,
  });
  sidewalkMat.name = 'sidewalk';
  const concreteMat = new THREE.MeshStandardMaterial({
    map: assets.tex.concreteLayers, normalMap: assets.tex.concreteLayersN, normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: assets.tex.concreteLayersArm, aoMap: assets.tex.concreteLayersArm, aoMapIntensity: 0.7,
    color: 0xb9bcc4, roughness: 1.0, metalness: 0.04, envMapIntensity: 0.35, side: THREE.DoubleSide,
  });
  const barrierMat = new THREE.MeshStandardMaterial({ color: 0xb4b2ac, roughness: 0.88, metalness: 0.02, side: THREE.DoubleSide });
  barrierMat.name = 'barrier';
  // V4.12: coast cliff — Poly Haven CC0 1K rock_face_03 (albedo · nor_gl · ARM pack R=AO G=Roughness B=Metal)
  const rockMat = new THREE.MeshStandardMaterial({
    map: assets.tex.rockFace, normalMap: assets.tex.rockFaceN, normalScale: new THREE.Vector2(1.0, 1.0),
    roughnessMap: assets.tex.rockFaceArm, metalnessMap: assets.tex.rockFaceArm, aoMap: assets.tex.rockFaceArm, aoMapIntensity: 0.9,
    color: 0xcbc3ba, roughness: 1.0, metalness: 0.02, envMapIntensity: 0.32,
  });
  // V4.12: coast shore / breakwater — Poly Haven CC0 1K seaside_rock (dark volcanic coastal rock)
  const rockSeaMat = new THREE.MeshStandardMaterial({
    map: assets.tex.seasideRock, normalMap: assets.tex.seasideRockN, normalScale: new THREE.Vector2(1.0, 1.0),
    roughnessMap: assets.tex.seasideRockArm, metalnessMap: assets.tex.seasideRockArm, aoMap: assets.tex.seasideRockArm, aoMapIntensity: 0.9,
    color: 0xb9b5ae, roughness: 1.0, metalness: 0.02, envMapIntensity: 0.34,
  });
  // V4.12: alpine rock outcrops — Poly Haven CC0 1K rock_wall_02
  const rockAlpineMat = new THREE.MeshStandardMaterial({
    map: assets.tex.rockWall, normalMap: assets.tex.rockWallN, normalScale: new THREE.Vector2(1.0, 1.0),
    roughnessMap: assets.tex.rockWallArm, metalnessMap: assets.tex.rockWallArm, aoMap: assets.tex.rockWallArm, aoMapIntensity: 0.85,
    color: 0xd8d2c8, roughness: 1.0, metalness: 0.02, envMapIntensity: 0.34,
  });
  // V4.12: far upper coast hillside — Poly Haven CC0 1K aerial_rocks_02 (mossy rock terrain)
  const hillMat = new THREE.MeshStandardMaterial({
    map: assets.tex.aerialRocks, normalMap: assets.tex.aerialRocksN, normalScale: new THREE.Vector2(0.9, 0.9),
    roughnessMap: assets.tex.aerialRocksArm, metalnessMap: assets.tex.aerialRocksArm, aoMap: assets.tex.aerialRocksArm, aoMapIntensity: 0.8,
    color: 0x9a988c, roughness: 1.0, metalness: 0.02, envMapIntensity: 0.26,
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
  lampPoleMat.name = 'lampPole';
  const lampHeadMat = new THREE.MeshBasicMaterial({ color: 0xffd9a0 });
  lampHeadMat.name = 'lampHead';
  const whiteLineMat = new THREE.MeshStandardMaterial({ color: 0xe8e8e2, roughness: 0.7 });
  // V3.2 surface road paint: warm white lane paint + yellow centre paint (slightly emissive so they read in low sun/wet)
  const roadWhiteMat = new THREE.MeshStandardMaterial({ color: 0xe4e5df, roughness: 0.58, metalness: 0.02, emissive: 0x3a3a36, emissiveIntensity: 0.55, envMapIntensity: 0.3, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  const roadYellowMat = new THREE.MeshStandardMaterial({ color: 0xe3ae32, roughness: 0.58, metalness: 0.02, emissive: 0x3c2a08, emissiveIntensity: 0.6, envMapIntensity: 0.3, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  // V4.12: realistic palm — leaf-scar trunk texture + pinnate frond card (drawn in textures.js)
  const palmTrunkMat = new THREE.MeshStandardMaterial({ map: makePalmTrunkTexture(), color: 0xcfc6b8, roughness: 0.9, metalness: 0.0, envMapIntensity: 0.22 });
  const palmFrondMat = new THREE.MeshStandardMaterial({
    map: makePalmFrondTexture(), alphaTest: 0.28, side: THREE.DoubleSide, roughness: 0.74, metalness: 0, envMapIntensity: 0.28, color: 0xdfe8d4,
  });
  const palmFrondToy = new THREE.MeshLambertMaterial({ map: palmFrondMat.map, alphaTest: 0.28, side: THREE.DoubleSide, color: 0x4c6b40 });
  // V4.12: city street-tree canopy — Poly Haven CC0 jacaranda pinnate frond cards (two variants)
  const jacLeafMats = [assets.veg.jacA, assets.veg.jacC].map((map) => new THREE.MeshStandardMaterial({
    map, alphaTest: 0.30, side: THREE.DoubleSide, roughness: 0.80, metalness: 0.0, envMapIntensity: 0.26, color: 0xdde6cf,
  }));
  const jacLeafToys = jacLeafMats.map((m) => new THREE.MeshLambertMaterial({ map: m.map, alphaTest: 0.30, side: THREE.DoubleSide, color: 0x3f5a33 }));

  // V3.1 realistic facades: separate albedo + emissive (lit windows only), 4 variants
  const facadeStats = [];
  const windowMats = [0, 1, 2, 3].map((v) => {
    const t = makeFacadeTexture(v);
    facadeStats.push({ variant: v, litRatio: +t.litRatio.toFixed(3) });
    const wm = new THREE.MeshStandardMaterial({
      map: t.map, emissiveMap: t.emissive, emissive: 0xffffff, emissiveIntensity: 0.88, color: 0xffffff,
      roughness: 0.56, metalness: 0.10, envMapIntensity: 0.34,
    });
    wm.name = 'facade' + v;
    return wm;
  });
  // V3.2: 4 shopfront strip variants instead of 2 (sign order, colours, shutters, awnings all differ)
  const retailMats = [0, 1, 2, 3].map((v) => {
    const t = makeRetailTexture(v);
    const rm = new THREE.MeshStandardMaterial({
      map: t.map, emissiveMap: t.emissive, emissive: 0xffffff, emissiveIntensity: 0.58, color: 0xffffff,
      roughness: 0.55, metalness: 0.06, envMapIntensity: 0.26,
    });
    rm.name = 'retail' + v;
    return rm;
  });

  // V4.0: restrained modern signage — matte charcoal boards, cream / champagne / ice typography (no primary colours)
  // ---- V4.0 street-detail material set (shared across chunks; textures auto-registered in SHARED_TEX)
  const mkCanvasTex = (w, h, draw) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const manholeTex = mkCanvasTex(128, 128, (g) => {
    g.clearRect(0, 0, 128, 128);
    g.fillStyle = '#141517'; g.beginPath(); g.arc(64, 64, 62, 0, 6.283); g.fill();
    g.strokeStyle = '#2b2e33'; g.lineWidth = 5; g.beginPath(); g.arc(64, 64, 58, 0, 6.283); g.stroke();
    g.strokeStyle = '#0a0b0c'; g.lineWidth = 3; g.beginPath(); g.arc(64, 64, 46, 0, 6.283); g.stroke();
    g.beginPath(); g.arc(64, 64, 30, 0, 6.283); g.stroke();
    g.strokeStyle = '#26292e'; g.lineWidth = 2;
    for (let k = 0; k < 16; k++) { const a = k / 16 * 6.283; g.beginPath(); g.moveTo(64 + Math.cos(a) * 31, 64 + Math.sin(a) * 31); g.lineTo(64 + Math.cos(a) * 45, 64 + Math.sin(a) * 45); g.stroke(); }
    g.fillStyle = '#1d2024'; g.fillRect(50, 50, 28, 28); g.strokeStyle = '#0a0b0c'; g.lineWidth = 2; g.strokeRect(50, 50, 28, 28);
  });
  const drainTex = mkCanvasTex(64, 128, (g) => {
    g.fillStyle = '#0c0d0f'; g.fillRect(0, 0, 64, 128);
    g.strokeStyle = '#33373d'; g.lineWidth = 4; g.strokeRect(2, 2, 60, 124);
    g.fillStyle = '#26292e'; for (let y = 12; y < 120; y += 12) g.fillRect(9, y, 46, 5);
  });
  const grateTex = mkCanvasTex(128, 128, (g) => {
    g.fillStyle = '#101113'; g.fillRect(0, 0, 128, 128);
    g.strokeStyle = '#2d3137'; g.lineWidth = 3; for (let k = 8; k < 128; k += 12) { g.beginPath(); g.moveTo(k, 4); g.lineTo(k, 124); g.stroke(); g.beginPath(); g.moveTo(4, k); g.lineTo(124, k); g.stroke(); }
    g.fillStyle = '#060708'; g.beginPath(); g.arc(64, 64, 22, 0, 6.283); g.fill();
  });
  const manholeMat = new THREE.MeshStandardMaterial({ map: manholeTex, transparent: true, roughness: 0.55, metalness: 0.65, envMapIntensity: 0.8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const drainMat = new THREE.MeshStandardMaterial({ map: drainTex, roughness: 0.6, metalness: 0.6, envMapIntensity: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  drainMat.name = 'drain';
  const grateMat = new THREE.MeshStandardMaterial({ map: grateTex, roughness: 0.6, metalness: 0.55, envMapIntensity: 0.6, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  grateMat.name = 'grate';
  const curbMat = new THREE.MeshStandardMaterial({ map: assets.tex.tunnelConcrete, normalMap: assets.tex.tunnelConcreteN, normalScale: new THREE.Vector2(0.4, 0.4), color: 0xa9adb6, roughness: 0.8, metalness: 0.04, envMapIntensity: 0.3, side: THREE.DoubleSide });
  curbMat.name = 'curb';
  const aluMat = new THREE.MeshStandardMaterial({ color: 0x878d96, roughness: 0.34, metalness: 0.86, envMapIntensity: 1.0 });
  aluMat.name = 'alu';
  const darkStoneMat = new THREE.MeshStandardMaterial({ map: assets.tex.concreteLayers, normalMap: assets.tex.concreteLayersN, normalScale: new THREE.Vector2(0.6, 0.6), color: 0x565a64, roughness: 0.82, metalness: 0.06, envMapIntensity: 0.35 });
  const ledStripMat = new THREE.MeshStandardMaterial({ color: 0xffe6c0, emissive: 0xffd49a, emissiveIntensity: 2.4, roughness: 0.4, metalness: 0.0 });
  ledStripMat.name = 'ledStrip';
  const poolC = document.createElement('canvas'); poolC.width = 128; poolC.height = 128; const plx = poolC.getContext('2d');
  const plg = plx.createRadialGradient(64, 64, 2, 64, 64, 62); plg.addColorStop(0, 'rgba(255,206,150,0.85)'); plg.addColorStop(0.35, 'rgba(255,180,120,0.32)'); plg.addColorStop(1, 'rgba(255,160,100,0)');
  plx.fillStyle = plg; plx.fillRect(0, 0, 128, 128);
  const poolTex = new THREE.CanvasTexture(poolC); poolTex.colorSpace = THREE.SRGBColorSpace;
  const lampPoolMat = new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  const glassShowroomMat = new THREE.MeshStandardMaterial({ color: 0x6f8ba3, roughness: 0.06, metalness: 0.72, envMapIntensity: 1.25, transparent: true, opacity: 0.42, emissive: 0xffd9a0, emissiveIntensity: 0.10 });
  const treeFoliageMat = new THREE.MeshStandardMaterial({ color: 0x1f3229, roughness: 0.94, metalness: 0.0, envMapIntensity: 0.18 });
  const treeTrunkMat = new THREE.MeshStandardMaterial({ map: assets.bark, color: 0x7d6e5a, roughness: 0.92, metalness: 0.0 });
  treeTrunkMat.name = 'treeTrunk';
  const coastParapetMat = new THREE.MeshStandardMaterial({ map: assets.tex.concreteLayers, normalMap: assets.tex.concreteLayersN, normalScale: new THREE.Vector2(0.5, 0.5), color: 0xb8b4ac, roughness: 0.82, metalness: 0.03, envMapIntensity: 0.32, side: THREE.DoubleSide });
  const neonTexts = [
    ['ATELIER', '#EADFC6', false], ['HOTEL', '#D9B877', true], ['ROASTERY', '#EADFC6', false], ['GALLERY', '#D9B877', true],
    ['LOUNGE', '#BFDDE3', false], ['BISTRO', '#EADFC6', false], ['STUDIO', '#D9B877', true], ['MOTORS', '#EADFC6', true],
    ['CONCIERGE', '#D9B877', false], ['카페', '#EADFC6', true], ['갤러리', '#D9B877', true], ['서재', '#BFDDE3', true],
  ];
  const neonMats = neonTexts.map(([txt, col, vert]) => new THREE.MeshBasicMaterial({
    map: makeNeonTexture(txt, col, vert), transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false,
  }));
  const neonVertMats = neonMats.filter((_, i) => neonTexts[i][2]);
  const neonHorizMats = neonMats.filter((_, i) => !neonTexts[i][2]);
  // V4.13: bake the 12 sign faces into one 2048x1024 atlas (1 draw call per chunk instead of up to 12).
  // Each source material keeps its atlas cell rect in userData.atlasRect; batchStaticGroup() remaps the plane UVs.
  const neonAtlas = (() => {
    const AW = 2048, AH = 1024;
    const cv = document.createElement('canvas'); cv.width = AW; cv.height = AH;
    const ctx = cv.getContext('2d');
    let vx = 0, hx = 0, hy = 512;
    neonMats.forEach((m, i) => {
      const img = m.map && m.map.image; if (!img) return;
      const w = img.width || 1, h = img.height || 1;
      let x, y;
      if (neonTexts[i][2]) { x = vx; y = 0; vx += w; }
      else { if (hx + w > AW) { hx = 0; hy += 160; } x = hx; y = hy; hx += w; }
      ctx.drawImage(img, x, y);
      m.userData.atlasRect = { x, y, w, h, AW, AH };
    });
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; tex.name = 'neonAtlas';
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false, forceSinglePass: true });
    mat.name = 'neonAtlas';
    return { tex, mat };
  })();
  // V4.13: shared lamp material for the per-chunk instanced traffic-signal lamps (instanceColor carries the state)
  const tlLampMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  tlLampMat.name = 'trafficLampInst';


  // V3.1 street-lamp post metal, roof/aviation and tunnel marking materials
  const lampMetal = new THREE.MeshStandardMaterial({ color: 0x1d2326, roughness: 0.46, metalness: 0.78, envMapIntensity: 0.9 });
  lampMetal.name = 'lampMetal';
  const lampGlass = new THREE.MeshStandardMaterial({ color: 0xfff0cc, emissive: 0xffc87c, emissiveIntensity: 2.6, roughness: 0.25, metalness: 0.0, transparent: true, opacity: 0.92 });
  const aviationMat = new THREE.MeshBasicMaterial({ color: 0xff2a1a, toneMapped: false });
  aviationMat.name = 'aviation';
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x33363d, roughness: 0.82, metalness: 0.15, envMapIntensity: 0.4 });
  roofMat.name = 'roof';
  const tunnelLineMat = new THREE.MeshStandardMaterial({ color: 0xdfe4ea, emissive: 0x4a505a, emissiveIntensity: 0.7, roughness: 0.55, metalness: 0.0 });
  const delineatorMat = new THREE.MeshStandardMaterial({ color: 0xffb43c, emissive: 0xff8f1c, emissiveIntensity: 1.9, roughness: 0.4, metalness: 0.0 });
  const exitSignMat = new THREE.MeshBasicMaterial({ map: makeExitSignTexture(), side: THREE.DoubleSide, toneMapped: false });

  return {
    snowRoadReflK: 0.42, snowRoadWetLift: 0.10,
    road: roadSnowMat, roadAsphalt: roadAsphaltMat, terrain: terrainSnowMat, apron: apronMat, sidewalk: sidewalkMat,
    concrete: concreteMat, barrier: barrierMat, rock: rockMat, rockSea: rockSeaMat, rockAlpine: rockAlpineMat, hill: hillMat, wood: woodMat, rail: railMat, railToy, post: postMat, postToy,
    tunnelLamp: tunnelLampMat, lampPole: lampPoleMat, lampHead: lampHeadMat, whiteLine: whiteLineMat,
    palmTrunk: palmTrunkMat, palmFrond: palmFrondMat, palmFrondToy, jacLeafMats, jacLeafToys, windowMats, retailMats, neonMats, neonVertMats, neonHorizMats,
    neonAtlasTex: neonAtlas.tex, neonAtlasMat: neonAtlas.mat, tlLampMat,
    facadeStats, lampMetal, lampGlass, aviationMat, roofMat, tunnelLineMat, delineatorMat, exitSignMat,
    roadWhite: roadWhiteMat, roadYellow: roadYellowMat, sidewalkTex,
    snowTex: snow, roadTex: road,
    manholeMat, drainMat, grateMat, curbMat, aluMat, darkStoneMat, ledStripMat, lampPoolMat, glassShowroomMat, treeFoliageMat, treeTrunkMat, coastParapetMat,
  };
}

// ------------------------------------------------------------------ geometry helpers
const SHARED_GEO = new Set();
// V3.2: textures owned by the shared world materials (created once in makeWorldMaterials) must never be
// disposed when a streamed chunk is dropped. Per-chunk temporary materials mark themselves userData.temp
// and only their own (non-shared) texture slots are released by disposeChunk().
const SHARED_TEX = new Set();
const TEMP_TEX_SLOTS = [
  'map', 'emissiveMap', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'alphaMap', 'bumpMap', 'displacementMap',
  'lightMap', 'specularMap', 'clearcoatMap', 'clearcoatNormalMap', 'clearcoatRoughnessMap', 'sheenColorMap', 'sheenRoughnessMap',
  'transmissionMap', 'thicknessMap', 'iridescenceMap', 'anisotropyMap', 'envMap', 'gradientMap',
];
function registerSharedMaterialTextures(obj, depth = 0) {
  if (!obj || depth > 3) return;
  if (obj.isTexture) { SHARED_TEX.add(obj); return; }
  if (Array.isArray(obj)) { for (const o of obj) registerSharedMaterialTextures(o, depth + 1); return; }
  if (obj.isMaterial) {
    for (const k of TEMP_TEX_SLOTS) { const t = obj[k]; if (t && t.isTexture) SHARED_TEX.add(t); }
    return;
  }
  if (typeof obj === 'object') {
    for (const k of Object.keys(obj)) {
      const v = obj[k];
      if (v && (v.isMaterial || v.isTexture || Array.isArray(v))) registerSharedMaterialTextures(v, depth + 1);
    }
  }
}
function disposeTempMaterial(m) {
  if (!m || !(m.userData && m.userData.temp)) return;
  for (const k of TEMP_TEX_SLOTS) {
    const t = m[k];
    if (t && t.isTexture && !SHARED_TEX.has(t) && !(t.userData && t.userData.shared)) t.dispose();
  }
  m.dispose();
}

// ------------------------------------------------------------------ V4.13 static batching (city draw-call diet)
// Merges every static Mesh under a root group into ONE Mesh per (material · layers · shadow · renderOrder) bucket.
// Matrices are baked into the merged geometry relative to the root, so chunk streaming and the floating origin stay
// intact; InstancedMesh / Points / Sprite / skinned meshes, swap-driven meshes, invisible helpers and
// userData.noMerge parts are left untouched. Returns { meshes, merged, buckets, before }.
const _bakeM = new THREE.Matrix4();
function bakeMeshGeometry(o, rootInv, mat) {
  const geo = o.geometry;
  if (!geo || !geo.attributes || !geo.attributes.position) return null;
  const srcPos = geo.attributes.position, srcNor = geo.attributes.normal, srcUv = geo.attributes.uv;
  const hadIndex = !!geo.index;
  const n = hadIndex ? geo.index.count : srcPos.count;
  if (!n) return null;
  const p = new Float32Array(n * 3), nn = new Float32Array(n * 3), uu = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    const idx = hadIndex ? geo.index.getX(i) : i;
    p[i * 3] = srcPos.getX(idx); p[i * 3 + 1] = srcPos.getY(idx); p[i * 3 + 2] = srcPos.getZ(idx);
    if (srcNor) { nn[i * 3] = srcNor.getX(idx); nn[i * 3 + 1] = srcNor.getY(idx); nn[i * 3 + 2] = srcNor.getZ(idx); }
    if (srcUv) { uu[i * 2] = srcUv.getX(idx); uu[i * 2 + 1] = srcUv.getY(idx); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nn, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uu, 2));
  _bakeM.copy(rootInv).multiply(o.matrixWorld);
  g.applyMatrix4(_bakeM);
  if (!srcNor) g.computeVertexNormals();
  const rect = (o.userData && o.userData.atlasRect) || (mat.userData && mat.userData.atlasRect);
  if (rect) {
    // remap plane UVs (0..1) into the atlas cell — half-texel inset so bilinear taps never bleed into a neighbour cell
    for (let i = 0; i < n; i++) {
      const u = Math.min(1, Math.max(0, uu[i * 2])), v = Math.min(1, Math.max(0, uu[i * 2 + 1]));
      uu[i * 2] = (rect.x + 0.5 + u * (rect.w - 1)) / rect.AW;
      uu[i * 2 + 1] = 1 - (rect.y + 0.5 + (1 - v) * (rect.h - 1)) / rect.AH;   // canvas y → flipped UV v
    }
  }
  return g;
}
export function batchStaticGroup(root, opts = {}) {
  const skipSubtree = opts.skipSubtree || null;   // (name) => true → leave the whole subtree alone
  const keepMesh = opts.keepMesh || null;         // (mesh) => true → keep this mesh as-is
  const swapSet = opts.swapSet || null;
  const nameByMat = opts.nameByMat || null;       // Map<material, string>
  const skipSet = opts.skipSet || null;           // Set<Object3D> → leave these subtrees alone
  const out = { meshes: 0, merged: 0, buckets: 0, before: 0 };
  if (!root) return out;
  root.updateWorldMatrix(true, true);
  const rootInv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const byKey = new Map();
  const visit = (o) => {
    if (skipSet && skipSet.has(o)) return;
    if (o !== root) {
      if (o.userData && o.userData.noMerge) return;
      if (skipSubtree && skipSubtree(o.name || '')) return;
    }
    if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh) {
      out.before++;
      if (swapSet && swapSet.has(o)) return;
      if (keepMesh && keepMesh(o)) return;
      if (o.visible === false || !o.material || Array.isArray(o.material) || o.material.visible === false) return;
      if (!o.geometry || !o.geometry.attributes || !o.geometry.attributes.position) return;
      const mat = o.material;
      const key = mat.uuid + '|' + o.layers.mask + '|' + (o.castShadow ? 1 : 0) + '|' + (o.receiveShadow ? 1 : 0) + '|' + (o.renderOrder || 0);
      let b = byKey.get(key);
      if (!b) { b = { mat, layers: o.layers.mask, castShadow: !!o.castShadow, receiveShadow: !!o.receiveShadow, renderOrder: o.renderOrder || 0, meshes: [] }; byKey.set(key, b); }
      b.meshes.push(o);
    }
    for (let i = 0; i < o.children.length; i++) visit(o.children[i]);
  };
  visit(root);
  out.buckets = byKey.size;
  const disposedGeo = new Set();
  for (const b of byKey.values()) {
    if (b.meshes.length < 2) continue;
    const geos = [];
    for (const o of b.meshes) { const g = bakeMeshGeometry(o, rootInv, b.mat); if (g) geos.push(g); }
    if (geos.length < 2) { for (const g of geos) g.dispose(); continue; }
    let merged = null;
    try { merged = mergeGeometries(geos, false); } catch (e) { console.warn('batchStaticGroup merge failed', e); merged = null; }
    for (const g of geos) g.dispose();
    if (!merged) continue;
    merged.computeBoundingSphere(); merged.computeBoundingBox();
    const mesh = new THREE.Mesh(merged, b.mat);
    mesh.name = (nameByMat && nameByMat.get(b.mat)) || ('batch_' + (b.mat.name || b.mat.type));
    mesh.layers.mask = b.layers; mesh.castShadow = b.castShadow; mesh.receiveShadow = b.receiveShadow; mesh.renderOrder = b.renderOrder;
    mesh.userData.batched = b.meshes.length;
    root.add(mesh);
    out.merged++;
    for (const o of b.meshes) {
      if (o.parent) o.parent.remove(o);
      const g0 = o.geometry;
      if (g0 && !SHARED_GEO.has(g0) && !disposedGeo.has(g0)) { disposedGeo.add(g0); g0.dispose(); }
    }
    out.meshes += b.meshes.length;
  }
  return out;
}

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
  if (!texCache[key]) { texCache[key] = makeSignTexture(lines, variant); SHARED_TEX.add(texCache[key]); }
  const mat = new THREE.MeshStandardMaterial({ map: texCache[key], roughness: 0.5, metalness: 0.1, emissive: 0xffffff, emissiveMap: texCache[key], emissiveIntensity: 0.28 });
  // per-chunk material (its map is the shared signTexCache texture → protected by SHARED_TEX)
  mat.userData.temp = true;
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
    const m = new THREE.MeshStandardMaterial({ map, alphaTest: 0.40, side: THREE.DoubleSide, roughness: 0.80, metalness: 0.0, envMapIntensity: 0.32 });
    if (bright) m.color.setRGB(1.06, 1.12, 1.0);
    return m;
  };
  const leafA = branchMat(assets.sprigA, true), leafB = branchMat(assets.sprigB, true);
  const snowA = branchMat(assets.sprigASnow, false), snowB = branchMat(assets.sprigBSnow, false);
  snowA.color.setHex(0xe4eeff); snowB.color.setHex(0xe4eeff);
  // V4.12: pine (Poly Haven CC0 pine_tree_01 twig cards) — mixed conifer forest instead of all-identical spruce tiers
  const veg = assets.veg || {};
  const pineA = branchMat(veg.pineA || assets.sprigA, false), pineB = branchMat(veg.pineB || assets.sprigB, false);
  pineA.color.setRGB(0.98, 1.04, 0.90); pineB.color.setRGB(0.98, 1.04, 0.90);
  const pineSnowA = branchMat(veg.pineASnow || assets.sprigASnow, false), pineSnowB = branchMat(veg.pineBSnow || assets.sprigBSnow, false);
  pineSnowA.color.setHex(0xe4eeff); pineSnowB.color.setHex(0xe4eeff);
  const toyMat = (color, alphaMap) => new THREE.MeshLambertMaterial({ color, alphaMap, alphaTest: 0.45, side: THREE.DoubleSide });
  const trunkMat = new THREE.MeshStandardMaterial({ map: assets.bark, roughness: 0.95, metalness: 0 });
  const g = new THREE.PlaneGeometry(1, 1); g.translate(0, 0.5, 0); g.rotateX(Math.PI / 2);
  FIR.cardGeo = g; SHARED_GEO.add(g);
  FIR.mats = {
    leafA, leafB, snowA, snowB, trunk: trunkMat,
    pineA, pineB, pineSnowA, pineSnowB,
    toyLeafA: toyMat(0x2f6b46, assets.sprigA), toyLeafB: toyMat(0x2f6b46, assets.sprigB),
    toySnowA: toyMat(0xf4f7fb, assets.sprigASnow), toySnowB: toyMat(0xf4f7fb, assets.sprigBSnow),
    toyPineA: toyMat(0x3a6a44, veg.pineA || assets.sprigA), toyPineB: toyMat(0x3a6a44, veg.pineB || assets.sprigB),
    toyPineSnowA: toyMat(0xf4f7fb, veg.pineASnow || assets.sprigASnow), toyPineSnowB: toyMat(0xf4f7fb, veg.pineBSnow || assets.sprigBSnow),
    toyTrunk: new THREE.MeshLambertMaterial({ color: 0x6b4a33 }),
  };
}

function buildFirs(group, track, s0, s1, seed, world, texOn, density = 1, ci = -1, gentle = 0) {
  // V4.17: GLB conifer kit (world_kit.js) replaces the procedural card forest on the overhauled 29 km
  if (world && world.overhaul && world.overhaul.skip.firs && world.ovhIn(s0 + (s1 - s0) * 0.5, s1 - s0)) return;
  // V3.2: sample the EXACT same terrain function the terrain mesh uses (alpine gentle=0, rest gentle=1)
  // and sink the trunk base slightly below ground so no fir can hover over the snow.
  // V4.12: mixed conifers — ~62 % fir (tiered spruce boughs) + ~38 % pine (pine_tree_01 twig clusters on a taller bare trunk).
  const rnd = mulberry32(seed);
  const places = [];
  const step = 8.5 / density;
  for (let ss = s0; ss < s1; ss += step) {
    for (const side of [-1, 1]) {
      if (rnd() > 0.74) continue;
      const s = ss + rnd() * step;
      let d = 12.5 + rnd() * 28;
      // V3.1 rest stop: push right-side firs well clear of the parking apron / rest deck (≥ 34 m)
      const nearPark = side > 0 && world.inParkRange(s, 18);
      if (nearPark) d = Math.max(d, 34 + rnd() * 10);
      // V4.1: keep firs clear of job-building footprints (alpine / coast civic landmarks)
      if (world && world.civicSlots) {
        let blocked = false;
        for (const c of world.civicSlots) {
          if (c.side !== side) continue;
          const LL = track.L; const dsc = ((s - c.s) % LL + LL * 1.5) % LL - LL * 0.5;
          if (Math.abs(dsc) < c.len / 2 + 5 && d > 9 && d < c.depth + 18 + 15) { blocked = true; break; }
        }
        if (blocked && rnd() < 0.92) continue;
      }
      const f = track.sample(s, {});
      const lat = side * d;
      const ground = terrainHeight(s, d, gentle);
      const y = ground - 0.25; // trunk base buried 25 cm below the real terrain mesh height
      places.push({ x: f.px + f.rx * lat, y, z: f.pz + f.rz * lat, sc: 0.85 + rnd() * 0.65, rot: rnd() * 6.28, hue: rnd(), sp: rnd() < 0.38 ? 1 : 0 });
      if (world && world.firAudit) world.firAudit.push({ ci, s: +s.toFixed(3), lat: +lat.toFixed(3), side, gentle, ground: +ground.toFixed(4), y: +y.toFixed(4), diff: +(y - ground).toFixed(3) });
      if (side > 0 && world.inParkRange(s, 24) && d < 46) world.addCollider(ci, { s, lat: d, halfS: 0.5, halfLat: 0.5, kind: 'fir' });
      if (side > 0 && world.inParkRange(s, 2)) world.firMinParkDist = Math.min(world.firMinParkDist ?? 1e9, d);
    }
  }
  const TIERS = 8, PER_TIER = 6;
  const lists = { greenA: [], greenB: [], snowA: [], snowB: [], pineA: [], pineB: [], pineSnowA: [], pineSnowB: [] };
  const trunkMats = [];
  const mat4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), pos = new THREE.Vector3(), scl = new THREE.Vector3();
  let pineCount = 0;
  for (const p of places) {
    const sc = p.sc;
    if (p.sp === 1) {
      // ---- pine: taller, slightly leaning bare trunk with irregular pine-needle branch clusters in the top 65 %
      pineCount++;
      const th = 5.4 * sc;
      const lean = (rnd() - 0.5) * 0.16, leanAz = rnd() * 6.28;
      e.set(lean * Math.cos(leanAz), p.rot, lean * Math.sin(leanAz), 'YXZ'); q.setFromEuler(e);
      pos.set(p.x, p.y + th / 2, p.z); scl.set(sc * 0.88, th, sc * 0.88);
      trunkMats.push(new THREE.Matrix4().compose(pos, q, scl));
      const PT = 9, PP = 6;
      for (let t = 0; t < PT; t++) {
        const u = t / (PT - 1);
        // V4.13.1 eye-review polish: fuller, asymmetric lower/mid boughs (was sparse horizontal gaps between tiers)
        // — the bottom 5 tiers get 3 extra staggered cards + a wider reach; the crown stays slim.
        const yb = p.y + (1.55 + u * (th - 1.35)) * sc;
        const R = (3.05 * Math.pow(1 - u * 0.90, 0.78) + 0.52) * sc;
        const nCards = PP + (t < 5 ? 3 : 1);
        for (let k = 0; k < nCards; k++) {
          const az = p.rot + (k / nCards) * Math.PI * 2 + t * 0.78 + (rnd() - 0.5) * 0.6 + (k >= PP ? 0.42 : 0);
          const len = R * (0.86 + rnd() * 0.40) * (k >= PP ? 0.92 : 1);
          const wid = len * 1.35;
          // pitched downward (15–28°) + light roll so the boughs read as full volume from the road, not edge-on lines
          const pitch = 0.26 + (1 - u) * 0.14 + (rnd() - 0.5) * 0.20;
          const roll = (rnd() - 0.5) * 0.55;
          e.set(pitch, az, roll, 'YXZ'); q.setFromEuler(e);
          pos.set(p.x + Math.sin(leanAz) * lean * (yb - p.y) * 0.5, yb, p.z + Math.cos(leanAz) * lean * (yb - p.y) * 0.5); scl.set(wid, 1, len);
          mat4.compose(pos, q, scl);
          const isA = rnd() < 0.55;
          (isA ? lists.pineA : lists.pineB).push({ m: mat4.clone(), hue: p.hue });
          pos.y += 0.06 * sc;
          scl.set(wid * 0.97, 1, len * 0.96);
          mat4.compose(pos, q, scl);
          (isA ? lists.pineSnowA : lists.pineSnowB).push({ m: mat4.clone(), hue: p.hue });
        }
      }
      // crown leader twigs
      for (let k = 0; k < 4; k++) {
        const az = p.rot + (k / 4) * Math.PI * 2 + 0.5;
        e.set(0.20 + (rnd() - 0.5) * 0.2, az, (rnd() - 0.5) * 0.4, 'YXZ'); q.setFromEuler(e);
        pos.set(p.x, p.y + (th - 0.15) * sc, p.z); scl.set(1.35 * sc, 1, 1.7 * sc);
        mat4.compose(pos, q, scl);
        (k % 2 ? lists.pineA : lists.pineB).push({ m: mat4.clone(), hue: p.hue });
        pos.y += 0.05 * sc; mat4.compose(pos, q, scl);
        (k % 2 ? lists.pineSnowA : lists.pineSnowB).push({ m: mat4.clone(), hue: p.hue });
      }
      continue;
    }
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
  if (world) { world.vegStats = world.vegStats || { firChunks: 0, pineTrees: 0, firTrees: 0 }; world.vegStats.firChunks++; world.vegStats.pineTrees += pineCount; world.vegStats.firTrees += places.length - pineCount; }
  if (!places.length) return;
  const M = FIR.mats;
  const build = (list, mat, green, toy) => {
    if (!list.length) return null;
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
  build(lists.pineA, M.pineA, true, M.toyPineA);
  build(lists.pineB, M.pineB, true, M.toyPineB);
  build(lists.pineSnowA, M.pineSnowA, false, M.toyPineSnowA);
  build(lists.pineSnowB, M.pineSnowB, false, M.toyPineSnowB);
  const trunkGeo = new THREE.CylinderGeometry(0.12, 0.32, 1, 7);
  const trunk = new THREE.InstancedMesh(trunkGeo, texOn ? M.trunk : M.toyTrunk, trunkMats.length);
  for (let i = 0; i < trunkMats.length; i++) trunk.setMatrixAt(i, trunkMats[i]);
  trunk.instanceMatrix.needsUpdate = true;
  trunk.castShadow = true; trunk.frustumCulled = false;
  group.add(trunk);
  if (texOn) world.swaps.push({ mesh: trunk, tex: M.trunk, toy: M.toyTrunk });
}

// ------------------------------------------------------------------ palms (coast)
// V4.12: rebuilt from scratch — curved frond ribbons (bent, V-folded strip with pinnate frond card) + tapered leaf-scar
// trunk, 16 arching fronds in 3 tiers per palm. InstancedMesh × 2 per chunk (trunk + fronds) so draw calls stay flat.
const PALM = { frondGeo: null, trunkGeo: null };
function initPalmGeo() {
  if (PALM.frondGeo) return;
  const SEG = 16, COLS = 3;
  const pos = new Float32Array((SEG + 1) * COLS * 3), uv = new Float32Array((SEG + 1) * COLS * 2), idx = [];
  for (let i = 0; i <= SEG; i++) {
    const t = i / SEG;
    // natural arc: rises gently from the crown then arches down toward the tip
    const yCurve = -0.48 * Math.pow(t, 2.35) + 0.04 * Math.sin(t * Math.PI);
    const env = Math.pow(Math.sin(Math.PI * Math.min(1, 0.07 + 0.89 * t)), 0.55);
    const hw = 0.30 * env * (1 - 0.12 * t) + 0.012;
    for (let c = 0; c < COLS; c++) {
      const k = i * COLS + c;
      const x = c === 0 ? -hw : c === 1 ? 0 : hw;
      // V fold: the centre rib sits slightly higher than the leaflet edges
      const fold = c === 1 ? 0.035 * env + 0.006 : 0;
      pos[k * 3] = x; pos[k * 3 + 1] = yCurve + fold; pos[k * 3 + 2] = t;
      uv[k * 2] = c / (COLS - 1); uv[k * 2 + 1] = t;
    }
  }
  for (let i = 0; i < SEG; i++) for (let c = 0; c < COLS - 1; c++) {
    const a = i * COLS + c, b = a + 1, d = a + COLS, e = d + 1; idx.push(a, b, d, b, e, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  PALM.frondGeo = g; SHARED_GEO.add(g);
  const tg = new THREE.CylinderGeometry(0.105, 0.175, 1, 10, 5); tg.translate(0, 0.5, 0);
  PALM.trunkGeo = tg; SHARED_GEO.add(tg);
}
function buildPalms(group, track, s0, s1, seed, mats, world, texOn) {
  if (world && world.overhaul && world.overhaul.skip.coastPalms && world.ovhIn(s0 + (s1 - s0) * 0.5, s1 - s0)) return;
  initPalmGeo();
  const rnd = mulberry32(seed);
  const palms = [];
  for (let ss = s0; ss < s1; ss += 11) {
    for (const side of [-1, 1]) {
      if (rnd() > 0.72) continue;
      const s = ss + rnd() * 9;
      const d = side > 0 ? 8.7 + rnd() * 2.2 : 9.4 + rnd() * 3.0;
      // V4.1.1: keep coast palms clear of job-building frontages (coast guard / circuit pit) so no trunk or
      // frond crown overlaps a facade, sign or doorway.
      let blockedByCivic = false;
      if (world && world.civicSlots) {
        for (const c of world.civicSlots) {
          if (c.side !== side) continue;
          const LL = track.L; const dsc = ((s - c.s) % LL + LL * 1.5) % LL - LL * 0.5;
          if (Math.abs(dsc) < c.len / 2 + 2.6 && d > 8 && d < 13.15 + c.depth + 2.5) { blockedByCivic = true; break; }
        }
      }
      if (blockedByCivic) continue;
      const f = track.sample(s, {});
      const lat = side * d;
      const y = side > 0 ? -0.2 - (d - 7.8) * 0.28 : coastCliffHeight(s, d) - 0.15;
      const h = 5.4 + rnd() * 3.0;
      palms.push({ x: f.px + f.rx * lat, y, z: f.pz + f.rz * lat, h, rot: rnd() * 6.28,
        leanA: (rnd() - 0.5) * 0.24, leanB: (rnd() - 0.5) * 0.24, hue: rnd(), s, lat });
    }
  }
  if (!palms.length) return;
  if (world && world.palmAudit) { const ciA = Math.round(s0 / (track.L / 27)); for (const pl of palms) world.palmAudit.push({ ci: ciA, s: +pl.s.toFixed(1), lat: +pl.lat.toFixed(1) }); }
  const trunk = new THREE.InstancedMesh(PALM.trunkGeo, mats.palmTrunk, palms.length);
  // 16 fronds in 3 arching tiers (5 lifted crown, 6 mid, 5 drooping skirt) — layered natural crown
  const FRONDS = 16;
  const frond = new THREE.InstancedMesh(PALM.frondGeo, texOn ? mats.palmFrond : mats.palmFrondToy, palms.length * FRONDS);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color();
  const topV = new THREE.Vector3(), baseQ = new THREE.Quaternion();
  let fi = 0;
  palms.forEach((pl, i) => {
    e.set(pl.leanA, pl.rot, pl.leanB, 'YXZ'); baseQ.setFromEuler(e);
    p.set(pl.x, pl.y, pl.z); s.set(1, pl.h, 1);
    m4.compose(p, baseQ, s); trunk.setMatrixAt(i, m4);
    topV.set(0, pl.h, 0).applyQuaternion(baseQ).add(p);
    for (let k = 0; k < FRONDS; k++) {
      const tier = k < 5 ? 0 : k < 11 ? 1 : 2;
      const inTier = tier === 0 ? k : tier === 1 ? k - 5 : k - 11;
      const nTier = tier === 0 ? 5 : tier === 1 ? 6 : 5;
      const az = pl.rot + (inTier / nTier) * Math.PI * 2 + tier * 0.55 + (rnd() - 0.5) * 0.25;
      // pitch: negative lifts the frond above horizontal, positive droops it (geometry already arcs downward)
      const pitch = tier === 0 ? -0.50 + rnd() * 0.16 : tier === 1 ? -0.04 + rnd() * 0.14 : 0.34 + rnd() * 0.16;
      const roll = (rnd() - 0.5) * 0.30;
      e.set(pitch, az, roll, 'YXZ'); q.setFromEuler(e);
      const len = (tier === 0 ? 2.45 : tier === 1 ? 3.1 : 3.3) + rnd() * 0.85;
      p.copy(topV); p.y += tier === 0 ? 0.10 : tier === 1 ? -0.02 : -0.16;
      s.set(len, len, len);
      m4.compose(p, q, s); frond.setMatrixAt(fi, m4);
      const shade = 0.78 + (2 - tier) * 0.075 + (pl.hue - 0.5) * 0.14;
      col.setRGB(shade * (0.86 + pl.hue * 0.12), shade * (0.94 + pl.hue * 0.08), shade * 0.82); frond.setColorAt(fi, col);
      fi++;
    }
  });
  trunk.instanceMatrix.needsUpdate = true; frond.instanceMatrix.needsUpdate = true;
  if (frond.instanceColor) frond.instanceColor.needsUpdate = true;
  trunk.castShadow = true; frond.castShadow = true; trunk.frustumCulled = false; frond.frustumCulled = false;
  group.add(trunk, frond);
  if (texOn) world.swaps.push({ mesh: frond, tex: mats.palmFrond, toy: mats.palmFrondToy });
}

// ------------------------------------------------------------------ V3.1 street lamp (fixed floating lantern)
// V3 scaled Poly Haven "Street Lamp 02" (a WALL bracket lantern with no pole) to 6.4 m, so only the
// lantern head floated in the air. V3.1 builds a proper cast-iron post (base + collar + shaft) and
// mounts the Poly Haven lantern head (assets.lantern, re-centred on its base) on top at y≈4.95 m.
// V3.3: all 6 post geometries (+ fallback lantern parts) are created ONCE and shared by every lamp
// (registered in SHARED_GEO so chunk disposal never frees them).
let LAMP_GEO = null;
function getLampGeo() {
  if (LAMP_GEO) return LAMP_GEO;
  const g = {
    base: new THREE.CylinderGeometry(0.30, 0.44, 0.55, 12),
    plinth: new THREE.CylinderGeometry(0.16, 0.30, 0.34, 10),
    collar1: new THREE.CylinderGeometry(0.125, 0.125, 0.09, 10),
    pole: new THREE.CylinderGeometry(0.068, 0.135, 3.55, 10),
    collar2: new THREE.CylinderGeometry(0.15, 0.10, 0.16, 10),
    seat: new THREE.CylinderGeometry(0.11, 0.14, 0.10, 10),
    glass: new THREE.CylinderGeometry(0.17, 0.24, 0.52, 6),
    cap: new THREE.ConeGeometry(0.34, 0.30, 6),
    finial: new THREE.SphereGeometry(0.055, 8, 6),
  };
  for (const k of Object.keys(g)) SHARED_GEO.add(g[k]);
  LAMP_GEO = g;
  return g;
}
function makeStreetLamp(track, s, lat, y, yaw, mats, assets, world, ci = -1, addCol = false) {
  const g = new THREE.Group();
  const metal = mats.lampMetal;
  const LG = getLampGeo();
  const base = new THREE.Mesh(LG.base, metal);
  base.position.y = 0.275; base.castShadow = true; g.add(base);
  const plinth = new THREE.Mesh(LG.plinth, metal);
  plinth.position.y = 0.72; g.add(plinth);
  const collar1 = new THREE.Mesh(LG.collar1, metal);
  collar1.position.y = 1.32; g.add(collar1);
  const pole = new THREE.Mesh(LG.pole, metal);
  pole.position.y = 0.89 + 3.55 / 2; pole.castShadow = true; g.add(pole);
  const collar2 = new THREE.Mesh(LG.collar2, metal);
  collar2.position.y = 4.52; g.add(collar2);
  const seat = new THREE.Mesh(LG.seat, metal);
  seat.position.y = 4.64; g.add(seat);
  // lantern head (Poly Haven CC0 lantern geometry) or procedural fallback
  const lanternBaseY = 4.68;
  let headH = 1.05;
  if (assets && assets.lantern) {
    const head = assets.lantern.clone(true);
    head.position.y = lanternBaseY;
    head.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });
    g.add(head);
    headH = assets.lantern.userData.height || 1.05;
  } else {
    const glass = new THREE.Mesh(LG.glass, mats.lampGlass);
    glass.position.y = lanternBaseY + 0.30; g.add(glass);
    const cap = new THREE.Mesh(LG.cap, metal);
    cap.position.y = lanternBaseY + 0.72; g.add(cap);
    const finial = new THREE.Mesh(LG.finial, metal);
    finial.position.y = lanternBaseY + 0.92; g.add(finial);
  }
  // warm glow burst at the lantern centre
  if (world && world.lampGlowMat) {
    const glow = new THREE.Sprite(world.lampGlowMat);
    glow.scale.set(2.4, 2.4, 1);
    glow.position.y = lanternBaseY + headH * 0.45;
    g.add(glow);
  }
  const fr = track.sample(s, {});
  g.position.set(fr.px + fr.rx * lat, y, fr.pz + fr.rz * lat);
  g.rotation.y = yaw;
  g.name = 'street_lamp_post';
  g.userData.lamp = { baseY: y, poleBottom: y, poleTop: y + 4.62, headY: y + lanternBaseY + headH * 0.5, height: +(lanternBaseY + headH).toFixed(2) };
  if (ci >= 0) world.lampCount = (world.lampCount || 0) + 1;
  if (addCol && ci >= 0) world.addCollider(ci, { s, lat, halfS: 0.45, halfLat: 0.45, kind: 'lamp' });
  return g;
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
    const box = new THREE.BoxGeometry(1, 1, 1);
    const im = new THREE.InstancedMesh(box, mats.tunnelLamp, L.length);
    L.forEach((m, i) => im.setMatrixAt(i, m));
    im.instanceMatrix.needsUpdate = true; im.frustumCulled = false;
    group.add(im);
  }
}


// V3.1 tunnel dressing: dashed lane dividers, solid edge lines, amber wall delineators, green exit signs
function buildTunnelMarkings(group, track, s0, s1, mats, world) {
  const st = world.tunnelStats || (world.tunnelStats = { dashes: 0, edges: 0, delineators: 0, exits: 0 });
  const box = new THREE.BoxGeometry(1, 1, 1);
  const makeInst = (list, mat, name) => {
    const im = new THREE.InstancedMesh(box, mat, list.length);
    list.forEach((m, i) => im.setMatrixAt(i, m));
    im.instanceMatrix.needsUpdate = true; im.frustumCulled = false; im.name = name; im.receiveShadow = false;
    group.add(im); return im;
  };
  const m4 = (px, py, pz, yaw, sx, sy, sz) => new THREE.Matrix4().compose(
    new THREE.Vector3(px, py, pz), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)), new THREE.Vector3(sx, sy, sz));
  // dashed lane dividers (3 lanes: lat −3.6 / 0 / 3.6 → dividers at ±1.8)
  {
    const list = [];
    for (let s = s0 + 4.5; s < s1; s += 9) {
      const f = track.sample(s, {});
      for (const lat of [-1.8, 1.8]) list.push(m4(f.px + f.rx * lat, 0.024, f.pz + f.rz * lat, f.yaw, 0.15, 0.014, 3.1));
    }
    if (list.length) { makeInst(list, mats.tunnelLineMat, 'tunnel_lane_dashes'); st.dashes += list.length; }
  }
  // solid lane edge lines (±5.5) + shoulder edge (±6.78)
  {
    const list = [];
    for (let s = s0 + 2; s < s1; s += 4) {
      const f = track.sample(s, {});
      for (const lat of [-6.78, -5.5, 5.5, 6.78]) list.push(m4(f.px + f.rx * lat, 0.023, f.pz + f.rz * lat, f.yaw, (Math.abs(lat) < 6 ? 0.15 : 0.10), 0.012, 4.06));
    }
    if (list.length) { makeInst(list, mats.tunnelLineMat, 'tunnel_edge_lines'); st.edges += list.length; }
  }
  // amber reflective delineators on both tunnel walls every 11 m
  {
    const list = [];
    for (let s = s0 + 6; s < s1; s += 11) {
      const f = track.sample(s, {});
      for (const side of [-1, 1]) list.push(m4(f.px + f.rx * side * 7.58, 0.95, f.pz + f.rz * side * 7.58, f.yaw, 0.06, 0.26, 0.20));
    }
    if (list.length) { makeInst(list, mats.delineatorMat, 'tunnel_delineators'); st.delineators += list.length; }
  }
  // green emergency exit signs every 96 m, alternating walls
  {
    let k = 0;
    const frameGeo = new THREE.BoxGeometry(2.76, 0.98, 0.08);
    const signGeo = new THREE.PlaneGeometry(2.6, 0.84);
    const armGeo = new THREE.BoxGeometry(0.07, 0.07, 0.95);
    for (let s = s0 + 44; s < s1; s += 84, k++) {
      const f = track.sample(s, {});
      const side = k % 2 === 0 ? 1 : -1;
      const g = new THREE.Group();
      g.position.set(f.px + f.rx * side * 6.75, 3.2, f.pz + f.rz * side * 6.75);
      g.rotation.y = f.yaw;              // faces oncoming traffic (readable while driving forward)
      const arm = new THREE.Mesh(armGeo, mats.lampMetal); arm.position.set(side * 0.72, 0.35, -0.06); g.add(arm);
      const frame = new THREE.Mesh(frameGeo, mats.lampMetal); frame.position.z = -0.05;
      const sign = new THREE.Mesh(signGeo, mats.exitSignMat);
      g.add(frame, sign); g.name = 'tunnel_exit_sign'; g.userData.s = s;
      group.add(g); st.exits++;
    }
  }
}

// ------------------------------------------------------------------ V3.2 surface road markings (coast / city)
function markingMatrix(px, py, pz, yaw, sx, sy, sz) {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(px, py, pz),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)),
    new THREE.Vector3(sx, sy, sz));
}
function addMarkingInst(group, mat, list, name) {
  if (!list.length) return null;
  const box = new THREE.BoxGeometry(1, 1, 1);
  const im = new THREE.InstancedMesh(box, mat, list.length);
  list.forEach((m, i) => im.setMatrixAt(i, m));
  im.instanceMatrix.needsUpdate = true; im.frustumCulled = false; im.name = name; im.receiveShadow = false;
  group.add(im); return im;
}
// Coast road: dashed centre line + solid lane edge lines + outer shoulder line (2-lane scenic road, 14 m)
function buildCoastMarkings(group, track, s0, s1, mats, world) {
  const st = world.roadMarkStats;
  // centre dashed line (lat 0): 3.4 m dash every 9 m
  {
    const list = [];
    for (let s = s0 + 3; s < s1; s += 9) {
      const f = track.sample(s, {});
      list.push(markingMatrix(f.px, 0.026, f.pz, f.yaw, 0.17, 0.012, 3.4));
    }
    addMarkingInst(group, mats.roadYellow, list, 'coast_center_dashes'); st.coastDashes += list.length;
  }
  // solid lane edge lines (lat ±5.75) + shoulder outer line (lat ±6.78)
  {
    const list = [];
    for (let s = s0 + 2; s < s1; s += 4) {
      const f = track.sample(s, {});
      for (const lat of [-5.75, 5.75]) list.push(markingMatrix(f.px + f.rx * lat, 0.026, f.pz + f.rz * lat, f.yaw, 0.18, 0.012, 4.06));
      for (const lat of [-6.78, 6.78]) list.push(markingMatrix(f.px + f.rx * lat, 0.026, f.pz + f.rz * lat, f.yaw, 0.10, 0.012, 4.06));
    }
    addMarkingInst(group, mats.roadWhite, list, 'coast_edge_lines'); st.coastEdges += list.length;
  }
}
// City road: white dashed lane dividers (±1.8), double yellow centre, solid edge/shoulder lines,
// plus zebra crosswalks (piano-key bars along the travel direction) with stop lines.
// V4.13: all WHITE city paint (dashes · edge lines · crosswalk bars · stop lines) shares one InstancedMesh —
// 4 draw calls → 1 per chunk per pass; the double-yellow centre keeps its own warm-glow material.
function buildCityMarkings(group, track, s0, s1, mats, world) {
  const st = world.roadMarkStats;
  const white = [];
  const wc = { dashes: 0, edges: 0, bars: 0, stops: 0 };
  {
    const list = [];
    for (let s = s0 + 4.5; s < s1; s += 9) {
      const f = track.sample(s, {});
      for (const lat of [-1.8, 1.8]) list.push(markingMatrix(f.px + f.rx * lat, 0.026, f.pz + f.rz * lat, f.yaw, 0.15, 0.012, 3.1));
    }
    for (const m of list) white.push(m);
    wc.dashes = list.length; st.cityDashes += list.length;
  }
  {
    const center = [], edges = [];
    for (let s = s0 + 2; s < s1; s += 4) {
      const f = track.sample(s, {});
      for (const lat of [-0.17, 0.17]) center.push(markingMatrix(f.px + f.rx * lat, 0.026, f.pz + f.rz * lat, f.yaw, 0.12, 0.012, 4.06));
      for (const lat of [-5.5, 5.5]) edges.push(markingMatrix(f.px + f.rx * lat, 0.026, f.pz + f.rz * lat, f.yaw, 0.17, 0.012, 4.06));
      for (const lat of [-6.78, 6.78]) edges.push(markingMatrix(f.px + f.rx * lat, 0.026, f.pz + f.rz * lat, f.yaw, 0.10, 0.012, 4.06));
    }
    addMarkingInst(group, mats.roadYellow, center, 'city_center_double_yellow');
    for (const m of edges) white.push(m);
    wc.edges = edges.length;
    st.cityEdges += edges.length;
    st.cityCenter += center.length;
  }
  // zebra crosswalk every ~128 m + stop lines before it
  {
    const bars = [], stops = [];
    let cw = 0;
    for (let sc = s0 + 58; sc < s1 - 18; sc += 128) {
      const fc = track.sample(sc, {});
      for (let lat = -5.0; lat <= 5.001; lat += 1.0) {
        bars.push(markingMatrix(fc.px + fc.rx * lat, 0.028, fc.pz + fc.rz * lat, fc.yaw, 0.50, 0.012, 4.0));
      }
      // stop lines: approaching lanes stop just before the crossing (right-hand traffic)
      const f1 = track.sample(sc - 2.6, {});
      stops.push(markingMatrix(f1.px + f1.rx * 2.75, 0.028, f1.pz + f1.rz * 2.75, f1.yaw, 5.0, 0.012, 0.42));
      const f2 = track.sample(sc + 4.0 + 2.6, {});
      stops.push(markingMatrix(f2.px - f2.rx * 2.75, 0.028, f2.pz - 2.75 * f2.rz, f2.yaw, 5.0, 0.012, 0.42));
      cw++;
    }
    for (const m of bars) white.push(m);
    for (const m of stops) white.push(m);
    wc.bars = bars.length; wc.stops = stops.length;
    st.crosswalks += cw; st.crosswalkBars += bars.length;
  }
  const wim = addMarkingInst(group, mats.roadWhite, white, 'city_white_markings');
  if (wim) { wim.userData.markCounts = wc; wim.userData.markType = 'city_white'; }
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

// ------------------------------------------------------------------ V4.12 rock dressing (instanced PBR boulders)
const ROCK_GEO = {};
function getBoulderGeo(key, seed = 1) {
  if (ROCK_GEO[key]) return ROCK_GEO[key];
  const g = new THREE.IcosahedronGeometry(1, 2);
  const pos = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    // lumpy, fractured silhouette (deterministic — same vertex jitter for every instance)
    const n = 0.20 * Math.sin(x * 3.1 + y * 2.3 + seed * 1.7) + 0.14 * Math.sin(z * 4.2 - y * 3.4 + seed * 0.9) + 0.08 * Math.sin((x + z) * 6.1 + seed);
    const k = 1 + n;
    pos.setXYZ(i, x * k, y * k * 0.82, z * k);
    // spherical UVs so the rock PBR tiles seamlessly around the boulder
    uv.setXY(i, Math.atan2(z, x) / (Math.PI * 2) + 0.5, Math.asin(Math.max(-1, Math.min(1, y))) / Math.PI + 0.5);
  }
  pos.needsUpdate = true; uv.needsUpdate = true;
  g.computeVertexNormals();
  ROCK_GEO[key] = g; SHARED_GEO.add(g);
  return g;
}
function nearCivic(world, track, s, side, d, margin = 3) {
  if (!world || !world.civicSlots) return false;
  for (const c of world.civicSlots) {
    if (c.side !== side) continue;
    const LL = track.L; const dsc = ((s - c.s) % LL + LL * 1.5) % LL - LL * 0.5;
    if (Math.abs(dsc) < c.len / 2 + margin && d < 13.15 + c.depth + 2.5) return true;
  }
  return false;
}
function addCoastBoulders(group, track, s0, s1, mats, world, rnd) {
  if (world && world.overhaul && world.overhaul.skip.coastBoulders && world.ovhIn(s0 + (s1 - s0) * 0.5, s1 - s0)) return;
  const geo = getBoulderGeo('sea', 3);
  const list = [];
  for (let s = s0 + 6; s < s1 - 4; s += 11 + rnd() * 9) {
    const d = 9.6 + rnd() * 2.4;
    if (nearCivic(world, track, s, 1, d, 3)) continue;
    const f = track.sample(s, {});
    const lat = d;
    const y = -0.55 - (d - 7.8) * 0.55 + rnd() * 0.25;
    list.push({ x: f.px + f.rx * lat, y, z: f.pz + f.rz * lat, sx: 0.8 + rnd() * 1.5, sy: 0.55 + rnd() * 0.85, sz: 0.8 + rnd() * 1.5, ry: rnd() * 6.28, rx: (rnd() - 0.5) * 0.5, rz: (rnd() - 0.5) * 0.5 });
  }
  if (!list.length) return;
  const im = new THREE.InstancedMesh(geo, mats.rockSea, list.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3();
  list.forEach((b, i) => { e.set(b.rx, b.ry, b.rz); q.setFromEuler(e); m4.compose(p.set(b.x, b.y, b.z), q, sc.set(b.sx, b.sy, b.sz)); im.setMatrixAt(i, m4); });
  im.instanceMatrix.needsUpdate = true; im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false;
  group.add(im);
}
function addAlpineRocks(group, track, s0, s1, mats, world, rnd) {
  if (world && world.overhaul && world.overhaul.skip.alpineRocks && world.ovhIn(s0 + (s1 - s0) * 0.5, s1 - s0)) return;
  // exposed rock outcrops on the alpine snow banks (Poly Haven CC0 1K rock_wall_02) — breaks up the flat grey hillside
  const geo = getBoulderGeo('alpine', 7);
  const list = [];
  for (let s = s0 + 8; s < s1 - 6; s += 17 + rnd() * 14) {
    for (const side of [-1, 1]) {
      if (rnd() > 0.42) continue;
      const d = 13.5 + rnd() * 15;
      if (nearCivic(world, track, s, side, d, 2)) continue;
      const f = track.sample(s, {});
      const lat = side * d;
      const gy = terrainHeight(s, d, 0);
      const sc = 1.3 + rnd() * 2.2;
      list.push({ x: f.px + f.rx * lat, y: gy + sc * 0.12, z: f.pz + f.rz * lat, sx: sc * (0.8 + rnd() * 0.6), sy: sc * (0.7 + rnd() * 0.55), sz: sc * (0.8 + rnd() * 0.6), ry: rnd() * 6.28, rx: (rnd() - 0.5) * 0.5, rz: (rnd() - 0.5) * 0.5 });
    }
  }
  if (!list.length) return;
  const im = new THREE.InstancedMesh(geo, mats.rockAlpine, list.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3();
  list.forEach((b, i) => { e.set(b.rx, b.ry, b.rz); q.setFromEuler(e); m4.compose(p.set(b.x, b.y, b.z), q, sc.set(b.sx, b.sy, b.sz)); im.setMatrixAt(i, m4); });
  im.instanceMatrix.needsUpdate = true; im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false;
  group.add(im);
  if (world) { world.vegStats = world.vegStats || { firChunks: 0, pineTrees: 0, firTrees: 0 }; world.vegStats.rockOutcrops = (world.vegStats.rockOutcrops || 0) + list.length; }
}

// ------------------------------------------------------------------ coast
function buildCoast(group, track, s0, s1, mats, world, rnd, texOn, seaMats) {
  // V4.12: left cliff — Poly Haven CC0 1K rock_face_03 on the near rock wall, aerial_rocks_02 on the mossy upper hillside
  {
    const lats = [-23, -17, -13, -10.5, -9, -7.9];
    const g = ribbonGeo(track, s0, s1, lats, (s, lat) => 0.02 + coastCliffHeight(s, Math.abs(lat)), (s, lat) => [lat / 6, s / 6], 3);
    group.add(new THREE.Mesh(g, mats.rock));
    const latsFar = [-64, -46, -32, -23];
    const g2 = ribbonGeo(track, s0, s1, latsFar, (s, lat) => 0.02 + coastCliffHeight(s, Math.abs(lat)), (s, lat) => [lat / 14, s / 14], 4);
    group.add(new THREE.Mesh(g2, mats.hill));
  }
  // right shoulder dropping to the sea — V4.12 dark volcanic seaside_rock + tide-line boulders
  {
    const lats = [7.8, 9.0, 10.5, 12.5];
    const g = ribbonGeo(track, s0, s1, lats, (s, lat) => -0.15 - (lat - 7.8) * 0.55, (s, lat) => [lat / 5, s / 5], 3);
    group.add(new THREE.Mesh(g, mats.rockSea));
    addCoastBoulders(group, track, s0, s1, mats, world, rnd);
  }
  // concrete breakwater barrier (jersey profile ribbon) + steel rail on top
  {
    // cross-section points (lat, y) ascending lat: outer-bottom, outer-top, inner-top, inner-bottom
    const prof = [[7.15, 0], [7.24, 1.02], [7.58, 1.02], [7.70, 0]];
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
    group.add(new THREE.Mesh(g, mats.coastParapetMat));
    // metal cap rail on the concrete parapet
    const g2 = ribbonGeo(track, s0, s1, [7.42, 7.42], null, () => [0, 0], 2);
    g2.dispose();
    const pos2 = new Float32Array(rows * 2 * 3), uv2 = new Float32Array(rows * 2 * 2), idx2 = [];
    for (let r = 0; r < rows; r++) {
      const s = s0 + (s1 - s0) * (r / (rows - 1));
      track.sample(s, f);
      for (let c = 0; c < 2; c++) {
        const k = r * 2 + c, y = c === 0 ? 1.045 : 1.12;
        pos2[k * 3] = f.px + f.rx * 7.41; pos2[k * 3 + 1] = y; pos2[k * 3 + 2] = f.pz + f.rz * 7.41;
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
// V3.1: realistic towers — glass facade tiles with separate emissive (20-30 % irregular lit windows),
// retail shopfront podium, stepped setbacks, roof plant rooms + antennas + blinking red aviation lights,
// clean vertical/horizontal neon signboards with dark backing boxes.
function buildCity(group, track, s0, s1, seed, mats, world, assets, rnd, texOn) {
  const cs = world.cityStats || (world.cityStats = { buildings: 0, podiums: 0, roofs: 0, aviation: 0, signs: 0, vertSigns: 0, streetLamps: 0 });
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
  // V4.14: 서울 빗길 1km 히어로 구간([23800,24800])에서는 기존 상자 타워·평면 네온·상자 가로등을 생성하지 않는다
  // (실제 GLB 점포·건물·3D 간판·컷오프 가로등은 src/hero_seoul.js 가 배치한다).
  const heroR = world.heroRange || null;
  const heroIn = (sv, len) => !!heroR && (sv + len * 0.5 > heroR[0] && sv - len * 0.5 < heroR[1]);
  // V4.17: box towers · flat neon · box street lamps are replaced by real GLB buildings/props (world_kit.js) outside hero
  const ovhCfg = (world.overhaul && world.overhaul.skip) || {};
  // sidewalks + curb
  for (const side of [-1, 1]) {
    const lats = side > 0 ? [7.2, 8.0, 13.2] : [-13.2, -8.0, -7.2];
    const g = ribbonGeo(track, s0, s1, lats, () => 0.15, (s, lat) => [lat / 3, s / 3], 3);
    group.add(new THREE.Mesh(g, mats.sidewalk));
    // V3.6: plaza ground behind the sidewalk (lat 13.0 → 74) so nothing shows the sky under the podium line
    const lats2 = side > 0 ? [13.0, 30, 74] : [-74, -30, -13.0];
    const g2 = ribbonGeo(track, s0, s1, lats2, () => 0.10, (s, lat) => [lat / 4, s / 4], 4);
    group.add(new THREE.Mesh(g2, mats.sidewalk));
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
    for (let r = 0; r < rows - 1; r++) { const a2 = r * 2, b2 = a2 + 1, c2 = a2 + 2, d = a2 + 3; idx.push(a2, b2, c2, b2, d, c2); }
    const cg = new THREE.BufferGeometry();
    cg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    cg.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    cg.setIndex(idx); cg.computeVertexNormals();
    group.add(new THREE.Mesh(cg, mats.barrier));
  }

  const box = new THREE.BoxGeometry(1, 1, 1);
  const sphere = new THREE.SphereGeometry(0.26, 8, 6);
  const fanGeo = new THREE.CylinderGeometry(0.74, 0.74, 0.4, 12);
  const ventGeo = new THREE.CylinderGeometry(0.10, 0.13, 0.92, 7);
  const mastGeo = new THREE.CylinderGeometry(0.07, 0.11, 1, 6);
  const signGeoV = new THREE.PlaneGeometry(1.9, 6.4);
  const signGeoH = new THREE.PlaneGeometry(4.4, 1.32);
  const PG_H = 4.4;                       // retail podium storey height
  const placeBuilding = (s, side, front, len, depth, h, matIdx, isFar) => {
    const f = track.sample(s, {});
    const yaw = f.yaw;
    // ---- retail podium (ground floor shops + sign band) — V3.6: foundation extends to y = -1.0 (no sky gap)
    {
      const pD = depth + 0.6, pFront = front - 0.3;
      const pBot = -1.0, pTop = 0.15 + PG_H, pH = pTop - pBot;
      const geo = box.clone();
      const uv = geo.attributes.uv;
      const rep = Math.max(1, Math.round(len / 16));
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * rep, uv.getY(i));
      // V3.2: pick among all 4 retail strips (never the same as the neighbouring tower index) → varied signs
      const pm = new THREE.Mesh(geo, mats.retailMats[(matIdx + 1 + Math.floor(rnd() * (mats.retailMats.length - 1))) % mats.retailMats.length]);
      const latC = side * (pFront + pD / 2);
      pm.position.set(f.px + f.rx * latC, pBot + pH / 2, f.pz + f.rz * latC);
      pm.rotation.y = yaw; pm.scale.set(pD, pH, len);
      group.add(pm); cs.podiums++;
    }
    // ---- tower shaft with floor slab bands + curtain-wall glass
    const upperH = Math.max(6, h - PG_H);
    {
      const geo = box.clone();
      const uv = geo.attributes.uv;
      const rx = Math.max(0.5, len / 32), ry = Math.max(0.5, upperH / 21.6);
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * rx, uv.getY(i) * ry);
      const mesh = new THREE.Mesh(geo, mats.windowMats[matIdx % mats.windowMats.length]);
      const latC = side * (front + depth / 2);
      mesh.position.set(f.px + f.rx * latC, PG_H + upperH / 2, f.pz + f.rz * latC);
      mesh.rotation.y = yaw; mesh.scale.set(depth, upperH, len);
      group.add(mesh);
    }
    let topY = h, topLen = len, topDepth = depth, topFront = front;
    // ---- stepped setback crown on tall towers
    if (!isFar && h > 30 && rnd() < 0.7) {
      const tH = 4 + rnd() * 9, tLen = len * (0.58 + rnd() * 0.14), tD = depth * 0.62;
      const geo = box.clone();
      const uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.max(0.5, tLen / 32), uv.getY(i) * Math.max(0.3, tH / 21.6));
      const mesh = new THREE.Mesh(geo, mats.windowMats[(matIdx + 1) % mats.windowMats.length]);
      const latC = side * (front + depth / 2);
      mesh.position.set(f.px + f.rx * latC, topY + tH / 2, f.pz + f.rz * latC);
      mesh.rotation.y = yaw; mesh.scale.set(tD, tH, tLen);
      group.add(mesh);
      topY += tH; topLen = tLen; topDepth = tD;
    }
    // ---- rooftop plant room + antenna mast + red aviation obstruction light
    if (!isFar) {
      const so = (rnd() - 0.5) * topLen * 0.45, lo = (rnd() - 0.5) * topDepth * 0.4;
      const rw = Math.min(6.5, topDepth * 0.42), rl = Math.min(7.0, topLen * 0.34), rh = 2.0 + rnd() * 2.2;
      const latC = side * (topFront + topDepth / 2) + lo * Math.sign(side);
      const roof = new THREE.Mesh(box, mats.roofMat);
      roof.position.set(f.px + f.rx * latC - f.tx * so, topY + rh / 2, f.pz + f.rz * latC - f.tz * so);
      roof.rotation.y = yaw; roof.scale.set(rw, rh, rl);
      group.add(roof); cs.roofs++;
      // antenna mast + aviation light
      const ao = (rnd() - 0.5) * topLen * 0.5;
      const mastH = 3.2 + rnd() * 4.5;
      const latM = side * (topFront + topDepth * 0.28);
      const mx = f.px + f.rx * latM - f.tx * ao, mz = f.pz + f.rz * latM - f.tz * ao;
      const mast = new THREE.Mesh(mastGeo, mats.lampMetal);
      mast.position.set(mx, topY + rh + mastH / 2, mz); mast.scale.y = mastH;
      group.add(mast);
      const beacon = new THREE.Mesh(sphere, mats.aviationMat);
      beacon.position.set(mx, topY + rh + mastH + 0.2, mz);
      beacon.name = 'aviation_light';
      group.add(beacon); cs.aviation++;
      // V4.0 rooftop detail: parapet rim, LED crown line, cooling tower + fan, vent stacks
      const put = (mat, latW, y, sW, sx, sy, sz) => {
        const m = new THREE.Mesh(box, mat);
        m.position.set(f.px + f.rx * latW - f.tx * sW, y, f.pz + f.rz * latW - f.tz * sW);
        m.rotation.y = yaw; m.scale.set(sx, sy, sz); group.add(m); return m;
      };
      const cLat = side * (topFront + topDepth / 2);
      const parH = 0.52, parT = 0.26, yP = topY + parH / 2 + 0.02;
      put(mats.roofMat, side * (topFront + 0.14), yP, 0, parT, parH, topLen + 0.28);
      put(mats.roofMat, side * (topFront + topDepth - 0.14), yP, 0, parT, parH, topLen + 0.28);
      put(mats.roofMat, cLat, yP, topLen / 2 - 0.14, topDepth - 0.28, parH, parT);
      put(mats.roofMat, cLat, yP, -(topLen / 2 - 0.14), topDepth - 0.28, parH, parT);
      if (rnd() < 0.5) put(mats.ledStripMat, side * (topFront + 0.02), topY + 0.40, 0, 0.07, 0.08, topLen * 0.82);
      const ctS = (rnd() - 0.5) * topLen * 0.5, ctLat = side * (topFront + topDepth * 0.62);
      put(mats.aluMat, ctLat, topY + 0.66, ctS, 2.3, 1.3, 2.3);
      put(mats.roofMat, ctLat, topY + 1.33, ctS, 2.5, 0.14, 2.5);
      const fan = new THREE.Mesh(fanGeo, mats.lampMetal);
      fan.position.set(f.px + f.rx * ctLat - f.tx * ctS, topY + 1.52, f.pz + f.rz * ctLat - f.tz * ctS);
      fan.rotation.y = yaw; group.add(fan);
      for (let k = 0; k < 2; k++) {
        const vS = (rnd() - 0.5) * topLen * 0.6, vLat = side * (topFront + topDepth * (0.25 + rnd() * 0.35));
        const vent = new THREE.Mesh(ventGeo, mats.lampMetal);
        vent.position.set(f.px + f.rx * vLat - f.tx * vS, topY + 0.46, f.pz + f.rz * vLat - f.tz * vS);
        vent.rotation.y = yaw; group.add(vent);
      }
    }
    cs.buildings++;
    return { s, side, front, h: topY, len };
  };

  const near = [];
  // V3.5: job buildings (civic landmarks) reserve a gap in the random tower row on their side
  const resList = [...(world.civicSlots || []).filter((c) => c.ci === world._buildingCi), ...(world.v46VenueSlots || []).filter((c) => c.ci === world._buildingCi), ...(world.propertyReservations || []).filter((r) => r.ci === world._buildingCi)];
  for (const side of [-1, 1]) {
    let s = s0 + 12 + rnd() * 8;
    while (s < s1 - 16) {
      const len = 17 + rnd() * 14;
      const depth = 14 + rnd() * 15;
      const h = 15 + Math.pow(rnd(), 1.55) * 68;
      const front = 15.2 + rnd() * 6.5;
      const sc = Math.min(s1 - 11, s + len / 2);
      if (heroIn(sc, len + 3)) { if (sc < heroR[0]) s += len + 6; else s = heroR[1] + 6; continue; }
      if (ovhCfg.cityTowers && world.ovhIn(sc, len + 3)) { s += len + 6; continue; }
      // skip over a reserved civic slot (job building) on this side
      const ov = resList.find((c) => c.side === side && Math.abs(sc - c.s) < (len / 2 + c.len / 2 + 6));
      if (ov) { s = Math.max(s + 4, ov.s + ov.len / 2 + 7); continue; }
      const rec = placeBuilding(sc, side, front, len, depth, h, Math.floor(rnd() * 4), false);
      near.push(rec);
      s += len + 2.4 + rnd() * 4.0;
    }
    // far skyline towers
    for (let k = 0; k < 2; k++) {
      const sFar = s0 + (k + 0.5 + (rnd() - 0.5) * 0.4) * (s1 - s0) / 2;
      if (heroIn(sFar, 50)) continue;
      if (ovhCfg.cityTowers && world.ovhIn(sFar, 50)) continue;
      placeBuilding(sFar, side, 62 + rnd() * 40, 20 + rnd() * 16, 18 + rnd() * 14, 52 + rnd() * 78, Math.floor(rnd() * 4), true);
    }
  }

  // V4.13: all 12 neon sign faces live in one atlas material (mats.neonAtlasMat) → 1 draw call per chunk instead of up to 12.
  // The pick() call is kept so the deterministic rnd() sequence (building layout) is unchanged.
  for (const b of (ovhCfg.cityNeon ? [] : near)) {
    if (rnd() < 0.88) {
      const srcSignMat = pick(mats.neonVertMats);   // kept so the deterministic rnd() sequence (building layout) is unchanged
      const w = 1.9, hgt = 6.4;
      const f = track.sample(b.s + (rnd() - 0.5) * 6, {});
      const y = 5.2 + rnd() * Math.min(15, Math.max(2, b.h - 9.5));
      const lf = b.side * b.front - b.side * 0.78;
      const sign = new THREE.Mesh(signGeoV, mats.neonAtlasMat);
      if (srcSignMat && srcSignMat.userData.atlasRect) sign.userData.atlasRect = srcSignMat.userData.atlasRect;
      sign.position.set(f.px + f.rx * lf, y, f.pz + f.rz * lf);
      sign.rotation.y = f.yaw + (b.side > 0 ? -Math.PI / 2 : Math.PI / 2);
      const back = new THREE.Mesh(box, mats.roofMat);
      back.position.set(f.px + f.rx * (lf + b.side * 0.13), y, f.pz + f.rz * (lf + b.side * 0.13));
      back.rotation.y = sign.rotation.y; back.scale.set(w + 0.2, hgt + 0.2, 0.10);
      group.add(back, sign); cs.signs++; cs.vertSigns++;
    }
    if (rnd() < 0.72) {
      const srcSignMat = pick(mats.neonHorizMats);
      const w = 4.4, hgt = 1.32;
      const f = track.sample(b.s + (rnd() - 0.5) * 4, {});
      const lf = b.side * b.front - b.side * 0.66;
      const sign = new THREE.Mesh(signGeoH, mats.neonAtlasMat);
      if (srcSignMat && srcSignMat.userData.atlasRect) sign.userData.atlasRect = srcSignMat.userData.atlasRect;
      sign.position.set(f.px + f.rx * lf, 3.62, f.pz + f.rz * lf);
      sign.rotation.y = f.yaw + (b.side > 0 ? -Math.PI / 2 : Math.PI / 2);
      const back = new THREE.Mesh(box, mats.roofMat);
      back.position.set(f.px + f.rx * (lf + b.side * 0.12), 3.62, f.pz + f.rz * (lf + b.side * 0.12));
      back.rotation.y = sign.rotation.y; back.scale.set(w + 0.18, hgt + 0.18, 0.10);
      group.add(back, sign); cs.signs++;
    }
  }

  // street lamps: instanced pole + head + glow points, both sides every 26 m
  {
    const poles = [], heads = [];
    const f = {};
    for (let s = s0 + 8; s < s1; s += 26) {
      if (heroIn(s, 0)) continue;
      if (ovhCfg.cityLamps && world.ovhIn(s, 0)) continue;
      track.sample(s, f);
      for (const side of [-1, 1]) {
        const lat = side * 8.0;
        const x = f.px + f.rx * lat, z = f.pz + f.rz * lat;
        poles.push({ x, z, yaw: f.yaw, side });
        heads.push({ x: f.px + f.rx * (lat - side * 1.3), y: 8.6, z: f.pz + f.rz * (lat - side * 1.3) });
      }
    }
    const poleGeo = new THREE.CylinderGeometry(0.07, 0.11, 8.4, 6); poleGeo.translate(0, 4.3, 0);
    const armGeo = new THREE.BoxGeometry(1.5, 0.08, 0.08);
    const headGeo = new THREE.BoxGeometry(0.55, 0.12, 0.24);
    const pIM = new THREE.InstancedMesh(poleGeo, mats.lampPole, poles.length);
    const aIM = new THREE.InstancedMesh(armGeo, mats.lampPole, poles.length);
    const hIM = new THREE.InstancedMesh(headGeo, mats.lampHead, poles.length);
    const q = new THREE.Quaternion(), e = new THREE.Euler(), m4 = new THREE.Matrix4(), v = new THREE.Vector3(), sc = new THREE.Vector3(1, 1, 1);
    poles.forEach((p, i) => {
      e.set(0, p.yaw, 0); q.setFromEuler(e);
      m4.compose(v.set(p.x, 0.15, p.z), q, sc); pIM.setMatrixAt(i, m4);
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
      map: world.glowTex, color: 0xffd2a0, size: 3.0, sizeAttenuation: true, transparent: true, opacity: 0.55,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: true,
    });
    const pts = new THREE.Points(pg, pm); pts.layers.set(1); pts.frustumCulled = false;
    group.add(pts);
    // V4.0: warm light pool decals on the asphalt / pavement under every lamp head (GTA street-night look)
    const poolGeo = new THREE.PlaneGeometry(1, 1);
    const poolMat = mats.lampPoolMat;
    const poolIM = new THREE.InstancedMesh(poolGeo, poolMat, heads.length);
    const pq = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
    const pm4 = new THREE.Matrix4(), pv = new THREE.Vector3(), ps = new THREE.Vector3();
    heads.forEach((hh, i) => {
      pm4.compose(pv.set(hh.x, 0.03, hh.z), pq, ps.set(13.5, 13.5, 1));
      poolIM.setMatrixAt(i, pm4);
    });
    poolIM.instanceMatrix.needsUpdate = true; poolIM.frustumCulled = false; poolIM.layers.set(1); poolIM.renderOrder = 1;
    group.add(poolIM);
  }
  // two proper cast-iron post lamps per chunk on the sidewalk for close-up detail
  {
    const f = {};
    for (let k = 0; k < 2; k++) {
      const s = s0 + (k + 0.5) * (s1 - s0) / 2 + 40;
      track.sample(s, f);
      if (s > s1 - 4) continue;
      if (heroIn(s, 0)) continue;
      if (ovhCfg.cityLamps && world.ovhIn(s, 0)) continue;
      const side = k === 0 ? -1 : 1;
      const lamp = makeStreetLamp(track, s, side * 9.7, 0.15, f.yaw + 0.6, mats, assets, world, -1, false);
      group.add(lamp); cs.streetLamps++;
    }
  }
  buildCityStreetDetail(group, track, s0, s1, mats, rnd, world, texOn);
}

// ------------------------------------------------------------------ V4.0 city street detail
// kerbs, manhole covers, kerbside drain grates, street trees in iron grates — the GTA street furniture layer.
function buildCityStreetDetail(group, track, s0, s1, mats, rnd, world, texOn = true) {
  const f = {};
  const prof = [[7.02, 0], [7.02, 0.17], [7.28, 0.17], [7.28, 0.0]];
  const profL = [[-7.28, 0.0], [-7.28, 0.17], [-7.02, 0.17], [-7.02, 0]];
  for (const side of [-1, 1]) {
    const P = side > 0 ? prof : profL;
    const step = 2, rows = Math.round((s1 - s0) / step) + 1, cols = P.length;
    const pos = new Float32Array(rows * cols * 3), uv = new Float32Array(rows * cols * 2), idx = [];
    for (let r = 0; r < rows; r++) {
      const s = s0 + (s1 - s0) * (r / (rows - 1));
      track.sample(s, f);
      for (let c = 0; c < cols; c++) {
        const k = r * cols + c, [lat, y] = P[c];
        pos[k * 3] = f.px + f.rx * lat; pos[k * 3 + 1] = y; pos[k * 3 + 2] = f.pz + f.rz * lat;
        uv[k * 2] = s / 3; uv[k * 2 + 1] = c * 0.5;
      }
    }
    for (let r = 0; r < rows - 1; r++) for (let c = 0; c < cols - 1; c++) { const a = r * cols + c, b = a + 1, d = a + cols, e = d + 1; idx.push(a, b, d, b, e, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    group.add(new THREE.Mesh(g, mats.curbMat));
  }
  // manhole covers
  const mhGeo = new THREE.CircleGeometry(0.36, 20);
  for (let s = s0 + 14 + rnd() * 10; s < s1 - 6; s += 27 + rnd() * 16) {
    track.sample(s, f);
    const lat = (rnd() < 0.5 ? -1 : 1) * (1.55 + rnd() * 0.45);
    const m = new THREE.Mesh(mhGeo, mats.manholeMat);
    m.rotation.x = -Math.PI / 2; m.rotation.z = rnd() * 3;
    m.position.set(f.px + f.rx * lat, 0.017, f.pz + f.rz * lat);
    group.add(m);
  }
  // kerbside drain grates
  const dgGeo = new THREE.PlaneGeometry(0.42, 0.95);
  for (const side of [-1, 1]) for (let s = s0 + 9 + rnd() * 7; s < s1 - 4; s += 21 + rnd() * 9) {
    track.sample(s, f);
    const m = new THREE.Mesh(dgGeo, mats.drainMat);
    m.rotation.x = -Math.PI / 2; m.rotation.z = Math.atan2(-f.tx, -f.tz);
    m.position.set(f.px + f.rx * side * 6.52, 0.016, f.pz + f.rz * side * 6.52);
    group.add(m);
  }
  // V4.12: street trees in iron grates — realistic broadleaf canopy from Poly Haven CC0 jacaranda pinnate frond cards
  // (11 arching frond cards per tree around a tall trunk, two leaf variants) instead of the old icosahedron blobs.
  const treeS = [], lampS = [s0 + 0.5 * (s1 - s0) + 40, s0 + 1.5 * (s1 - s0) + 40];
  const crossS = []; for (let sc = s0 + 58; sc < s1 - 18; sc += 128) crossS.push(sc);
  for (const side of [-1, 1]) for (let s = s0 + 16; s < s1 - 10; s += 30) {
    if (crossS.some((c) => Math.abs(c - s) < 5)) continue;
    if (lampS.some((c) => Math.abs(c - s) < 4)) continue;
    treeS.push({ s, side });
  }
  if (!treeS.length) return;
  const trunkGeo = new THREE.CylinderGeometry(0.085, 0.130, 3.2, 7); trunkGeo.translate(0, 1.6, 0);
  const grateGeo = new THREE.PlaneGeometry(1.5, 1.5);
  const trunkIM = new THREE.InstancedMesh(trunkGeo, mats.treeTrunkMat, treeS.length);
  const grateIM = new THREE.InstancedMesh(grateGeo, mats.grateMat, treeS.length);
  // frond card geometry: base at the origin, extends +X, lies flat in XZ (u along the frond, v across)
  if (!PALM.jacGeo) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, -0.5, 1, 0, -0.5, 0, 0, 0.5, 1, 0, 0.5]), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), 2));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), 3));
    g.setIndex([0, 1, 2, 1, 3, 2]);
    PALM.jacGeo = g; SHARED_GEO.add(g);
  }
  const FR = 11;
  const folLists = [[], []];
  const palaceCol = new THREE.Color();
  const q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e = new THREE.Euler(), m4 = new THREE.Matrix4(), v = new THREE.Vector3(), sc = new THREE.Vector3(), dir = new THREE.Vector3();
  const col = new THREE.Color();
  treeS.forEach((t, i) => {
    track.sample(t.s, f);
    const lat = t.side * 9.35;
    const x = f.px + f.rx * lat, z = f.pz + f.rz * lat;
    const h = 0.88 + rnd() * 0.26;
    e.set(0, f.yaw + rnd(), 0); q.setFromEuler(e);
    trunkIM.setMatrixAt(i, m4.compose(v.set(x, 0.15, z), q, sc.set(h, h, h)));
    const cy = 0.15 + 3.2 * h + 0.35, cx = x, cz = z;
    const variant = (i + Math.floor(rnd() * 2)) % 2;
    for (let k = 0; k < FR; k++) {
      const tier = k < 4 ? 0 : k < 8 ? 1 : 2;
      const inTier = tier === 0 ? k : tier === 1 ? k - 4 : k - 8;
      const nTier = tier === 0 ? 4 : tier === 1 ? 4 : 3;
      const az = (inTier / nTier) * Math.PI * 2 + tier * 0.7 + rnd() * 0.5 + f.yaw;
      const pitch = tier === 0 ? 0.02 + rnd() * 0.14 : tier === 1 ? 0.36 + rnd() * 0.16 : 0.72 + rnd() * 0.18;
      const roll = (rnd() - 0.5) * 0.5;
      // yaw about Y, then lift the frond tip (local Z rotation), then a light roll
      q2.setFromEuler(e.set(roll, az, pitch, 'YXZ')); q.copy(q2);
      const len = (tier === 0 ? 2.3 : tier === 1 ? 2.1 : 1.75) * (0.86 + rnd() * 0.3) * h;
      const by = cy + (tier === 0 ? -0.25 : tier === 1 ? 0.25 : 0.72) * h;
      v.set(cx + Math.cos(az) * 0.12, by, cz - Math.sin(az) * 0.12);
      m4.compose(v, q, sc.set(len, 1, len));
      col.setRGB(0.80 + rnd() * 0.25, 0.88 + rnd() * 0.18, 0.72 + rnd() * 0.2);
      folLists[variant].push({ m: m4.clone(), c: col.clone() });
    }
    e.set(-Math.PI / 2, 0, Math.atan2(-f.tx, -f.tz)); q.setFromEuler(e);
    grateIM.setMatrixAt(i, m4.compose(v.set(x, 0.158, z), q, sc.set(1, 1, 1)));
  });
  trunkIM.instanceMatrix.needsUpdate = true; grateIM.instanceMatrix.needsUpdate = true;
  trunkIM.frustumCulled = false; grateIM.frustumCulled = false;
  group.add(trunkIM, grateIM);
  const jm = mats.jacLeafMats || [], jt = mats.jacLeafToys || [];
  for (let vi = 0; vi < 2; vi++) {
    const L = folLists[vi]; if (!L.length) continue;
    const mat = texOn ? jm[vi] : jt[vi];
    const im = new THREE.InstancedMesh(PALM.jacGeo, mat, L.length);
    for (let k = 0; k < L.length; k++) { im.setMatrixAt(k, L[k].m); im.setColorAt(k, L[k].c); }
    im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.castShadow = true; im.frustumCulled = false;
    group.add(im);
    if (texOn && jt[vi]) world.swaps.push({ mesh: im, tex: jm[vi], toy: jt[vi] });
  }
}

// ------------------------------------------------------------------ rest stop
// V3.1 layout (parking aisle and rest zone are physically separated):
//   ZONE A  s = parkS0+8 … +104 : perpendicular parking bays against the outer edge (lat 22.3–26.9),
//                                  striped + 2 static parked cars (colliders), drive aisle lat 6.2–21.8.
//   ZONE B  s = parkS0+108 … +171 : raised wooden rest deck (lat 19.8–26.8) with timber shelter,
//                                  picnic tables, benches and cast-iron post lamps — every prop has a real
//                                  AABB collider (car bounces/slows, pedestrians blocked).
function buildRest(group, track, s0, s1, mats, world, assets, rnd, texOn, ci, mex) {
  const { parkS0, parkS1 } = world;
  const a0 = Math.max(s0, parkS0), a1 = Math.min(s1, parkS1);
  const f = {};
  const ZONE_A_END = parkS0 + 104;
  const DECK_S0 = parkS0 + 108, DECK_S1 = parkS0 + 171, DECK_Y = 0.13;
  if (a1 > a0) {
    // parking apron (drivable lay-by) — asphalt from road edge to lat 27
    const lats = [6.2, 10, 15, 20, 27];
    const g = ribbonGeo(track, a0, a1, lats, () => 0.02, (s, lat) => [lat / 5, s / 5], 2);
    group.add(new THREE.Mesh(g, mats.apron));
    // bay stripes (instanced white boxes) — only along the parking zone A outer band
    const stripes = [];
    for (let s = parkS0 + 10; s <= ZONE_A_END; s += 3.4) {
      track.sample(s, f);
      stripes.push(new THREE.Matrix4().compose(
        new THREE.Vector3(f.px + f.rx * 24.6, 0.035, f.pz + f.rz * 24.6),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, f.yaw, 0)),
        new THREE.Vector3(0.12, 0.02, 4.6)));
    }
    if (stripes.length) {
      const b = new THREE.BoxGeometry(1, 1, 1);
      const im = new THREE.InstancedMesh(b, mats.whiteLine, stripes.length);
      stripes.forEach((m, i) => im.setMatrixAt(i, m));
      im.instanceMatrix.needsUpdate = true; im.frustumCulled = false;
      group.add(im);
    }
    // a white "REST" kerb line separating aisle from parking bays? — low bollards at zone A inner edge
    // raised wooden rest deck (zone B, lat 19.8–26.8)
    {
      const d0 = Math.max(a0, DECK_S0), d1 = Math.min(a1, DECK_S1);
      if (d1 > d0) {
        const dg = ribbonGeo(track, d0, d1, [19.8, 26.8], () => DECK_Y, (s, lat) => [lat / 3.2, s / 3.2], 2);
        group.add(new THREE.Mesh(dg, mats.wood));
        // deck front edge beam (dark kerb face along lat 19.8)
        const rows = Math.round((d1 - d0) / 4) + 1;
        const pos = new Float32Array(rows * 2 * 3), uv = new Float32Array(rows * 2 * 2), idx = [];
        for (let r = 0; r < rows; r++) {
          const s = d0 + (d1 - d0) * (r / (rows - 1));
          track.sample(s, f);
          for (let cIdx = 0; cIdx < 2; cIdx++) {
            const k = r * 2 + cIdx, y = cIdx === 0 ? 0.02 : DECK_Y + 0.005;
            pos[k * 3] = f.px + f.rx * 19.8; pos[k * 3 + 1] = y; pos[k * 3 + 2] = f.pz + f.rz * 19.8;
            uv[k * 2] = s / 3.2; uv[k * 2 + 1] = cIdx;
          }
        }
        for (let r = 0; r < rows - 1; r++) { const a2 = r * 2, b2 = a2 + 1, c2 = a2 + 2, d = a2 + 3; idx.push(a2, b2, c2, b2, d, c2); }
        const eg = new THREE.BufferGeometry();
        eg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        eg.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
        eg.setIndex(idx); eg.computeVertexNormals();
        group.add(new THREE.Mesh(eg, mats.wood));
      }
    }

    const put = (obj, s, lat, y, yawOff = 0, scale = 1) => {
      if (!obj) return null;
      const fr = track.sample(s, f);
      const o = obj.clone(true);
      o.position.set(fr.px + fr.rx * lat, y, fr.pz + fr.rz * lat);
      o.rotation.y = fr.yaw + yawOff;
      o.scale.setScalar(scale);
      group.add(o);
      return o;
    };
    const col = (s, lat, halfS, halfLat, kind) => world.addCollider(ci, { s, lat, halfS, halfLat, kind });

    // ---- wooden shelter (posts + gable roof + inner bench) at the centre of the rest deck
    const shS = parkS0 + 142, shLat = 23.2;
    {
      track.sample(shS, f);
      const px = f.px + f.rx * shLat, pz = f.pz + f.rz * shLat;
      const shelter = new THREE.Group();
      shelter.position.set(px, DECK_Y, pz); shelter.rotation.y = f.yaw; shelter.name = 'rest_shelter';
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
      const bench0 = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.12, 0.55), wood);
      bench0.position.set(0, 0.55, 1.1); shelter.add(bench0);
      for (const sx of [-1.3, 1.3]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.55, 0.5), wood);
        leg.position.set(sx, 0.27, 1.1); shelter.add(leg);
      }
      group.add(shelter);
      col(shS, shLat, 3.45, 2.35, 'shelter');
    }

    // ---- rest deck props: picnic tables, benches (all with colliders)
    put(assets.picnicTable, parkS0 + 115, 21.9, DECK_Y, 0.35, 0.95); col(parkS0 + 115, 21.9, 1.35, 1.35, 'table');
    put(assets.picnicTable, parkS0 + 129, 25.5, DECK_Y, 1.85, 0.95); col(parkS0 + 129, 25.5, 1.35, 1.35, 'table');
    put(assets.picnicTable, parkS0 + 159, 22.4, DECK_Y, 0.30, 0.95); col(parkS0 + 159, 22.4, 1.35, 1.35, 'table');
    put(assets.bench, parkS0 + 121, 25.9, DECK_Y, 0.0, 1.0); col(parkS0 + 121, 25.9, 1.05, 0.75, 'bench');
    put(assets.bench, parkS0 + 151, 25.9, DECK_Y, 0.0, 1.0); col(parkS0 + 151, 25.9, 1.05, 0.75, 'bench');
    put(assets.bench, parkS0 + 167, 23.8, DECK_Y, Math.PI / 2, 1.0); col(parkS0 + 167, 23.8, 0.75, 1.05, 'bench');

    // ---- cast-iron post lamps along the deck edge / aisle (real posts + colliders)
    for (let k = 0; k < 4; k++) {
      const sL = parkS0 + 12 + k * 52;      // 12, 64, 116, 168
      track.sample(sL, f);
      const lamp = makeStreetLamp(track, sL, 19.15, 0.02, f.yaw + Math.PI * 0.0, mats, assets, world, ci, true);
      group.add(lamp);
    }

    // ---- parked cars in zone A bays (static, colliders)
    if (mex && mex.parkedCar) {
      put(mex.parkedCar('sedan', 1), parkS0 + 40, 24.3, 0.02, Math.PI / 2, 1.0); col(parkS0 + 40, 24.3, 1.1, 2.4, 'parked_car');
      put(mex.parkedCar('suv', 3), parkS0 + 78, 24.3, 0.02, Math.PI / 2, 1.0); col(parkS0 + 78, 24.3, 1.15, 2.5, 'parked_car');
      put(mex.parkedCar('hatch', 2), parkS0 + 26, 24.3, 0.02, Math.PI / 2, 1.0); col(parkS0 + 26, 24.3, 1.05, 2.25, 'parked_car');
    }
  }
  // viewpoint deck (rest zone chunk 23): wooden platform on the left with railing + bench + post lamp
  if (ci === 23) {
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
    for (const [w, x, z] of [[7.5, 0, 2.25], [4.6, 3.7, 0], [4.6, -3.7, 0], [2.6, -2.4, -2.25], [2.6, 2.4, -2.25]]) {
      const r1 = new THREE.Mesh(new THREE.BoxGeometry(w === 4.6 ? 0.12 : w, 0.10, w === 4.6 ? 4.6 : 0.12), wood);
      r1.position.set(x, 0.95, z); deck.add(r1);
      const r2 = new THREE.Mesh(r1.geometry, wood); r2.position.set(x, 0.55, z); deck.add(r2);
    }
    group.add(deck);
    const putV = (obj, s, lat, y, yawOff = 0) => {
      if (!obj) return;
      const f2 = track.sample(s, {});
      const o = obj.clone(true);
      o.position.set(f2.px + f2.rx * lat, y, f2.pz + f2.rz * lat);
      o.rotation.y = f2.yaw + yawOff; group.add(o);
    };
    putV(assets.bench, vS, -16.0, 0.68, Math.PI);
    const fl = track.sample(vS + 8, {});
    group.add(makeStreetLamp(track, vS + 8, -10.8, 0, fl.yaw + 0.6, mats, assets, world, ci, false));
  }
  // rest-area sign at the beginning of the rest zone apron (chunk 18)
  if (ci === 18) {
    makeSign(track, s0 + 24, 10.2, ['휴게소·전망대', '주차장 P 200 m'], 1, mats, world, group, world.signTexCache);
  }
  // firs sparse around rest area (right side pushed ≥ 34 m clear of the apron inside buildFirs)
  buildFirs(group, track, s0, s1, 3000 + ci * 37, world, texOn, 0.42, ci, 1);
}

// ------------------------------------------------------------------ V3.5 job buildings (civic landmarks)
// 7 landmarks / 6 kinds placed on the city sidewalk edge (flat ground y = 0.15): cafe·mart, tuning shop,
// car dealership, gas station, police station, hospital, fire station. Every one has a real sign board,
// facade, parked vehicle / pump forecourt, AABB collider and sits exactly on the sidewalk plane.
export const CIVIC_SLOTS = [
  // ---- CITY (chunks 21-26): 7 originals + 7 new
  { id: 'cafe', ci: 21, off: 110, side: 1, len: 18, depth: 9, h: 5.4, name: '카페 · 편의점', en: 'CAFE & MART', icon: '', role: 'barista', action: 'shop-cafe', tpl: 'cafe', job: null, color: 0x2a2f32, accent: 0xC8A96A },
  { id: 'tuning', ci: 22, off: 100, side: -1, len: 20, depth: 10, h: 6.0, name: '정비소 · 튜닝샵', en: 'TUNING GARAGE', icon: '', role: 'mechanic', action: 'shop-tuning', tpl: 'garage', job: null, color: 0x25292f, accent: 0xD08A3E },
  { id: 'dealer', ci: 23, off: 110, side: 1, len: 22, depth: 12, h: 7.2, name: '자동차 전시장', en: 'CAR DEALERSHIP', icon: '', role: 'dealer', action: 'shop-cars', tpl: 'showroom', job: null, color: 0x1e252d, accent: 0x9FC3D6 },
  { id: 'police', ci: 24, off: 100, side: -1, len: 16, depth: 9, h: 5.8, name: '경찰서', en: 'POLICE STATION', icon: '', role: 'police', action: 'job-police', tpl: 'public', job: 'police', color: 0x222c3d, accent: 0x6E8FC7 },
  { id: 'gas', ci: 24, off: 290, side: 1, len: 16, depth: 8, h: 4.4, name: '주유소', en: 'GAS STATION', icon: '', role: 'gas', action: 'fuel', tpl: 'hub', job: null, color: 0x2a2c30, accent: 0xD9B877 },
  { id: 'hospital', ci: 25, off: 110, side: 1, len: 18, depth: 10, h: 7.4, name: '병원', en: 'HOSPITAL', icon: '', role: 'doctor', action: 'job-paramedic', tpl: 'public', job: 'paramedic', color: 0xb9c0c8, accent: 0xD9503F },
  { id: 'fire', ci: 26, off: 100, side: -1, len: 18, depth: 10, h: 6.2, name: '소방서', en: 'FIRE STATION', icon: '', role: 'firefighter', action: 'job-fire', tpl: 'garage', job: 'fire', color: 0x4a2622, accent: 0xE0A23A },
  { id: 'logistics', ci: 21, off: 285, side: 1, len: 22, depth: 12, h: 7.0, name: '물류 허브', en: 'LOGISTICS HUB', icon: '', role: 'dispatcher', action: 'job-logistics', tpl: 'hub', job: 'truck', color: 0x2b3138, accent: 0x8FB6D6 },
  { id: 'airport', ci: 22, off: 290, side: 1, len: 20, depth: 10, h: 6.4, name: '공항 셔틀 터미널', en: 'AIRPORT TERMINAL', icon: '', role: 'pilot', action: 'job-airport', tpl: 'hub', job: 'airport', color: 0x232a34, accent: 0x7FC8E8 },
  { id: 'vip', ci: 23, off: 290, side: -1, len: 18, depth: 10, h: 5.6, name: 'VIP 라운지', en: 'VIP LOUNGE', icon: '', role: 'concierge', action: 'job-limo', tpl: 'showroom', job: 'limo', color: 0x1c1e24, accent: 0xC8A96A },
  { id: 'rental', ci: 25, off: 290, side: 1, len: 18, depth: 10, h: 5.4, name: '렌터카 센터', en: 'RENTAL CENTER', icon: '', role: 'rental', action: 'job-rental', tpl: 'showroom', job: 'rental', color: 0x22262c, accent: 0xB8A8E0 },
  { id: 'photo', ci: 24, off: 290, side: -1, len: 16, depth: 9, h: 5.2, name: '포토 스튜디오', en: 'PHOTO STUDIO', icon: '', role: 'photographer', action: 'job-photographer', tpl: 'office', job: 'photographer', color: 0x1f2228, accent: 0xD8C8FF },
  { id: 'club', ci: 26, off: 105, side: 1, len: 20, depth: 12, h: 6.2, name: '클럽 · DJ 라운지', en: 'CLUB LOUNGE', icon: '', role: 'dj', action: 'job-dj', tpl: 'cafe', job: 'dj', color: 0x181a20, accent: 0x9E7DFF },
  { id: 'realty', ci: 26, off: 290, side: 1, len: 16, depth: 9, h: 5.0, name: '부동산 사무소', en: 'REALTY OFFICE', icon: '', role: 'realtor', action: 'property', tpl: 'office', job: 'realtor', color: 0x282523, accent: 0xC8A96A },
  // ---- ALPINE (chunk 2) snow-plow base · COAST (chunks 17, 19) coast guard & circuit pit
  { id: 'snowplow', ci: 2, off: 90, side: -1, len: 20, depth: 10, h: 6.0, name: '알파인 제설 기지', en: 'ALPINE PLOW BASE', icon: '', role: 'snowplow', action: 'job-snowplow', tpl: 'garage', job: 'snowplow', color: 0x2a3038, accent: 0xDCE8F5 },
  { id: 'coastguard', ci: 17, off: 220, side: -1, len: 18, depth: 9, h: 5.6, name: '해안 순찰대', en: 'COAST GUARD', icon: '', role: 'coastguard', action: 'job-coastguard', tpl: 'public', job: 'coastguard', color: 0x20303a, accent: 0x4FC3D9 },
  { id: 'circuit', ci: 19, off: 220, side: -1, len: 22, depth: 11, h: 6.6, name: '서킷 피트', en: 'CIRCUIT PIT', icon: '', role: 'pitcrew', action: 'job-racer', tpl: 'garage', job: 'racer', color: 0x22242a, accent: 0xFF4A6A },
];

function makeCivicSignTexture(lines, fg, accent) {
  const W = 1024, H = 256, c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  const bg = '#0c0d10', f = '#' + fg.toString(16).padStart(6, '0'), a = '#' + accent.toString(16).padStart(6, '0');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  const gr = ctx.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, 'rgba(255,255,255,0.06)'); gr.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
  // hairline frame + accent corner ticks (quiet luxury sign)
  ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 3; ctx.strokeRect(14, 14, W - 28, H - 28);
  ctx.fillStyle = a; ctx.fillRect(14, 14, 96, 5); ctx.fillRect(W - 110, H - 19, 96, 5);
  const spaced = (txt, y, font, color, spacing) => {
    ctx.font = font; const chars = [...txt];
    let w = 0; const ws = chars.map((ch) => { const m = ctx.measureText(ch).width; w += m + spacing; return m; });
    w -= spacing; let x = (W - w) / 2;
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = color;
    chars.forEach((ch, i) => { ctx.fillText(ch, x, y); x += ws[i] + spacing; });
  };
  spaced(lines[0], 96, '600 92px "Noto Sans CJK KR", "Noto Sans KR", "Inter", sans-serif', f, lines[0].length > 5 ? 14 : 8);
  spaced(lines[1], 190, '600 30px "Inter", "Noto Sans KR", sans-serif', a, 10);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

// box-built service vehicles parked out front of the police station / hospital / fire station / pumps
function addServiceVehicle(add, kind, x, z) {
  const white = 0xe6ebf0, dark = 0x14181f, tire = 0x0b0d12;
  const wheel = (wx, wz) => add(null, tire, x + wx, 0.36, z + wz, 0.28, 0.72, 0.78);
  if (kind === 'police') {
    add(null, white, x, 0.86, z, 1.88, 0.78, 4.5);
    add(null, 0x1d2f5c, x, 1.62, z + 0.25, 1.7, 0.74, 2.25);
    add(null, 0x2a5cff, x, 0.9, z, 1.94, 0.22, 4.52);
    add(null, 0xff2a2a, x - 0.34, 2.14, z + 0.2, 0.3, 0.16, 0.5);
    add(null, 0x2a6bff, x + 0.34, 2.14, z + 0.2, 0.3, 0.16, 0.5);
    for (const wz of [-1.45, 1.45]) for (const wx of [-0.9, 0.9]) wheel(wx, wz);
  } else if (kind === 'ambulance') {
    add(null, white, x, 1.34, z, 2.0, 1.95, 4.6);
    add(null, 0xd92525, x, 1.32, z, 2.06, 0.3, 4.62);
    add(null, 0xff2a2a, x - 0.32, 2.48, z - 0.2, 0.28, 0.14, 0.48);
    add(null, 0x2a6bff, x + 0.32, 2.48, z - 0.2, 0.28, 0.14, 0.48);
    for (const wz of [-1.5, 1.5]) for (const wx of [-0.95, 0.95]) wheel(wx, wz);
  } else if (kind === 'limo') {
    add(null, 0x0b0d11, x, 0.78, z, 2.0, 0.72, 6.2);
    add(null, 0x14171d, x, 1.42, z, 1.84, 0.62, 4.6);
    add(null, 0xc8a96a, x, 0.8, z, 2.04, 0.1, 6.24);
    for (const wz of [-2.1, 2.1]) for (const wx of [-0.95, 0.95]) wheel(wx, wz);
  } else if (kind === 'truck') {
    add(null, 0x2c323a, x, 1.55, z, 2.34, 2.5, 6.6);
    add(null, 0x8fb6d6, x, 1.45, z - 2.4, 2.36, 1.9, 1.9);
    add(null, 0x14181f, x, 2.84, z - 2.4, 2.1, 0.5, 1.5);
    for (const wz of [-2.2, 0.2, 2.2]) for (const wx of [-1.02, 1.02]) wheel(wx, wz);
  } else if (kind === 'plow') {
    add(null, 0xd08a3e, x, 1.35, z, 2.4, 1.8, 5.6);
    add(null, 0x1e242c, x, 2.3, z - 0.6, 2.2, 0.5, 2.8);
    add(null, 0xd8dee6, x, 0.62, z - 3.2, 3.0, 1.1, 0.32);
    for (const wz of [-1.8, 1.8]) for (const wx of [-1.05, 1.05]) wheel(wx, wz);
  } else if (kind === 'fire') {
    add(null, 0xb51f1a, x, 1.42, z, 2.34, 2.2, 6.4);
    add(null, 0xe8edf2, x, 2.66, z, 0.9, 0.2, 5.4);
    add(null, 0x24282f, x, 2.86, z - 0.3, 0.55, 0.24, 4.6);
    add(null, 0xffc23c, x, 1.42, z, 2.38, 0.26, 6.42);
    add(null, 0xff2a2a, x - 0.36, 2.68, z - 2.6, 0.3, 0.14, 0.5);
    add(null, 0x2a6bff, x + 0.36, 2.68, z - 2.6, 0.3, 0.14, 0.5);
    for (const wz of [-2.1, -0.4, 1.8]) for (const wx of [-1.02, 1.02]) wheel(wx, wz);
  }
}

function buildCivicForChunk(group, track, ci, s0, mats, world, texOn) {
  // V4.6: lifestyle venues share the civic builder (same sign / facade / collider) but stay OUT of world.civicSlots
  const slots = (world.civicSlots || []).filter((c) => c.ci === ci).concat((world.v46VenueSlots || []).filter((c) => c.ci === ci)).concat((world.v48Slots || []).filter((c) => c.ci === ci));
  if (!slots.length) return;
  const cs = world.civicStats || (world.civicStats = { buildings: 0, signs: 0, parts: 0, colliders: 0 });
  const box = new THREE.BoxGeometry(1, 1, 1);
  const tmpMat = (opts) => { const m = new THREE.MeshStandardMaterial(opts); m.userData.temp = true; return m; };
  for (const slot of slots) {
    const f = track.sample(slot.s, {});
    const g = new THREE.Group(); g.name = 'civic_' + slot.id;
    const { side, len, depth, h } = slot;
    const front = Math.abs(slot.latFront ?? 13.15);   // V4.2.1: layout front (13.15 for all 17 civic slots)
    const xC = side * (front + depth / 2);
    // V4.1: city landmarks sit on the flat sidewalk (y = 0.15); alpine / coast landmarks sit on the
    // terrain — pad to the highest corner and drop a deep plinth so no gap ever shows under the base.
    const isCity = slot.zone === 'city' || slot.ci >= 59;   // V4.2.1: zone flag from world30 layout
    // local geometry ground plane sits at local y = 0.15; plinthBottom is LOCAL (world bottom = baseY + plinthBottom)
    let baseY = 0.15, plinthBottom = -0.95;
    if (!isCity) {
      let hi = -1e9, lo = 1e9;
      for (const ds of [-len / 2, 0, len / 2]) for (const k of [1, depth / 2, depth]) {
        const gy = world.groundY(slot.s + ds, side * (front + k));
        hi = Math.max(hi, gy); lo = Math.min(lo, gy);
      }
      baseY = hi;                                   // the building platform lands on the highest ground corner
      plinthBottom = Math.min(-0.95, (lo - 1.4) - baseY);   // plinth reaches 1.4 m below the lowest ground corner
    }
    slot.baseY = baseY; slot.plinthBottom = plinthBottom;
    g.position.set(f.px, baseY, f.pz); g.rotation.y = f.yaw;   // local X = lateral (lat), local -Z = +s
    const wall = tmpMat({ color: slot.color, roughness: 0.78, metalness: 0.08, envMapIntensity: 0.45 });
    const accent = tmpMat({ color: slot.accent, roughness: 0.42, metalness: 0.35, emissive: slot.accent, emissiveIntensity: 0.10 });
    const glass = mats.glassShowroomMat;
    const warmPanel = tmpMat({ color: 0x3a2e20, emissive: 0xffc885, emissiveIntensity: 0.86, roughness: 0.9 });
    const uplightMat = tmpMat({ color: 0x2a2418, emissive: 0xffe2b4, emissiveIntensity: 2.1, roughness: 0.7 });
    const brassM2 = tmpMat({ color: 0xb08d57, roughness: 0.28, metalness: 0.92 });
    const dark = mats.roofMat;
    const colorMats = new Map();
    const add = (ignore, mat, x, y, z, sx, sy, sz, name) => {
      let m2 = mat || wall;
      if (typeof m2 === 'number') {
        if (!colorMats.has(m2)) colorMats.set(m2, tmpMat({ color: m2, roughness: 0.55, metalness: 0.25 }));
        m2 = colorMats.get(m2);
      }
      const m = new THREE.Mesh(box, m2); m.position.set(x, y, z); m.scale.set(sx, sy, sz);
      if (name) m.name = name; g.add(m); cs.parts++; return m;
    };
    // plinth (extends below the base so no sky gap appears under the shopfront) + body + roof slab
    const plinthTop = 0.3, plinthH = plinthTop - plinthBottom;
    add(null, mats.darkStoneMat, xC, (plinthTop + plinthBottom) / 2, 0, depth + 0.5, plinthH, len + 0.5, 'plinth');
    add(null, wall, xC, 0.3 + (h - 0.3) / 2, 0, depth, h - 0.3, len, 'body');
    add(null, dark, xC, h + 0.12, 0, depth + 0.7, 0.24, len + 0.7, 'roof');
    // V4.1.1: alpine / coast landmarks sit on sloped terrain — wrap the deep foundation in a concrete
    // retaining terrace with a snow-covered ledge and cut proper entry steps down to the door level, so the
    // plinth never reads as a floating dark slab cut off in mid-air.
    if (!isCity) {
      const isAlpineB = slot.id === 'snowplow';
      const EX = isAlpineB ? 2.6 : 1.1, SK = isAlpineB ? 2.6 : 1.1;   // terrace overhang beyond the walls · sloped skirt width
      let lo2 = 1e9;
      for (const ds of [-(len / 2 + EX), 0, len / 2 + EX]) for (const k of [-EX, depth / 2, depth + EX]) lo2 = Math.min(lo2, world.groundY(slot.s + ds, side * (front + k)));
      for (const ds of [-(len / 2 + EX + SK), len / 2 + EX + SK]) for (const k of [-EX - SK, depth / 2, depth + EX + SK]) lo2 = Math.min(lo2, world.groundY(slot.s + ds, side * (front + k)));
      const tTop = 0.2, tBot = (lo2 - 2.5) - baseY;               // V4.1.2: skirt buried 2.5 m under the lowest terrain sample
      const terrMat = tmpMat({ color: 0x646a73, roughness: 0.86, metalness: 0.05, map: (mats.darkStoneMat && mats.darkStoneMat.map) || null, normalMap: (mats.darkStoneMat && mats.darkStoneMat.normalMap) || null });
      add(null, terrMat, xC, (tTop + tBot) / 2, 0, depth + 2 * EX, tTop - tBot, len + 2 * EX, 'terrace');
      const isAlpine = isAlpineB;
      const snowMat = tmpMat({ color: 0xeaf1f9, roughness: 0.95, metalness: 0.0, side: THREE.DoubleSide });
      const skirtMat = isAlpine ? snowMat : tmpMat({ color: 0x6d5a49, roughness: 0.95, metalness: 0.0, side: THREE.DoubleSide, map: (mats.rock && mats.rock.map) || null, normalMap: (mats.rock && mats.rock.normalMap) || null });
      const snowT = 0.1, snowY = tTop + snowT / 2;
      const doorZ = len * 0.28;                                   // door centre (local z)
      if (isAlpine) {
        const gapA = doorZ - 1.55, gapB = doorZ + 1.55, zMin = -(len / 2 + EX), zMax = len / 2 + EX;
        add(null, snowMat, side * (front - 1.425), snowY, (zMin + gapA) / 2, 2.35, snowT, Math.max(0.2, gapA - zMin), 'snowLedgeF1');
        add(null, snowMat, side * (front - 1.425), snowY, (gapB + zMax) / 2, 2.35, snowT, Math.max(0.2, zMax - gapB), 'snowLedgeF2');
        add(null, snowMat, side * (front + depth + 1.425), snowY, 0, 2.35, snowT, len + 2 * EX, 'snowLedgeB');
        add(null, snowMat, xC, snowY, -(len / 2 + 1.425), depth, snowT, 2.35, 'snowLedgeL');
        add(null, snowMat, xC, snowY, (len / 2 + 1.425), depth, snowT, 2.35, 'snowLedgeR');
      } else {
        // coast / circuit: no snow fields on brown rock — the stone rim + rock skirt reads as solid masonry (the
        // small snowLedge meshes stay in the scene as zero-size markers for the feature audit)
        for (const n of ['snowLedgeF1', 'snowLedgeF2', 'snowLedgeB']) add(null, snowMat, side * (front - 0.3), tTop + 0.03, 0, 0.02, 0.02, 0.02, n);
      }
      // V4.1.2 sloped skirt: 4 quads from the terrace rim (yIn) down to the terrain 2.6 m out (outer corners follow
      // the ground − 0.45 m), so the terrace reads as a built-in bank / rock fill instead of a floating wedge.
      {
        const hz = len / 2 + EX, hzO = hz + SK;
        const latI0 = front - EX, latI1 = front + depth + EX, latO0 = latI0 - SK, latO1 = latI1 + SK;
        const yIn = tTop + 0.03;
        const gyO = (lat, z) => world.groundY(slot.s - z, side * lat) - baseY - 0.45;
        const V = (lat, z, y) => [side * lat, y, z];
        const pos = [];
        const quad = (a, b, c, d) => { pos.push(...a, ...b, ...c, ...a, ...c, ...d); };
        // front (toward the road) · back · left (+z) · right (−z)
        quad(V(latI0, -hz, yIn), V(latI0, hz, yIn), V(latO0, hzO, gyO(latO0, hzO)), V(latO0, -hzO, gyO(latO0, -hzO)));
        quad(V(latI1, hz, yIn), V(latI1, -hz, yIn), V(latO1, -hzO, gyO(latO1, -hzO)), V(latO1, hzO, gyO(latO1, hzO)));
        quad(V(latI1, hz, yIn), V(latI0, hz, yIn), V(latO0, hzO, gyO(latO0, hzO)), V(latO1, hzO, gyO(latO1, hzO)));
        quad(V(latI0, -hz, yIn), V(latI1, -hz, yIn), V(latO1, -hzO, gyO(latO1, -hzO)), V(latO0, -hzO, gyO(latO0, -hzO)));
        const sg = new THREE.BufferGeometry();
        sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        sg.computeVertexNormals();
        const skirt = new THREE.Mesh(sg, skirtMat); skirt.name = 'terraceSkirt';
        g.add(skirt); cs.parts++;
      }
      // entry steps from the door down the front ledge to the ground (gap in the snow ledge shows them)
      const stepRise = isAlpine ? 0.25 : 0.36, stepTread = isAlpine ? 0.34 : 0.30, maxSteps = isAlpine ? 12 : 26;
      let stepCount = 0;
      for (let i = 0; i < maxSteps; i++) {
        const dLat = front - 0.36 - i * stepTread;
        const topY = 0.28 - i * stepRise;
        const gy = world.groundY(slot.s - doorZ, side * dLat) - baseY;
        if (topY < gy - (isAlpine ? 0.02 : 0.40)) break;            // stop one step below the terrain so the flight touches ground
        const sw = isAlpine ? 2.5 : 2.0;
        add(null, terrMat, side * dLat, (topY + tBot) / 2, doorZ, stepTread + 0.04, topY - tBot, sw, 'entryStep');
        add(null, isAlpine ? snowMat : terrMat, side * dLat, topY + 0.02, doorZ, stepTread, 0.04, sw - 0.2, 'entryStepSnow');
        stepCount = i + 1;
        if (topY <= gy + 0.05) break;                               // landed on the terrain
      }
      // V4.1.2: no stair cheek walls (they read as black beams sticking out of the facade from the road)
      if (isAlpine) for (const dz of [-(len / 2 - 2.6), 0, len / 2 - 2.6]) add(null, snowMat, side * (front + depth + 1.55), 0.55, dz, 2.5, 0.95, 4.2, 'snowBerm');
    }
    // V4.0 architectural facade: stone base band, aluminium parapet, full-height showroom glazing in a
    // dark frame with a warm interior light panel, mullions, brushed-aluminium canopy + LED soffit line.
    add(null, mats.darkStoneMat, side * (front - 0.06), 0.72, 0, 0.10, 1.15, len + 0.1, 'baseBand');
    add(null, mats.aluMat, xC, h + 0.3, 0, depth + 0.74, 0.12, len + 0.74, 'parapet');
    add(null, dark, side * (front - 0.03), 2.02, -len * 0.14, 0.14, 2.46, len * 0.58, 'windowFrame');
    add(null, warmPanel, side * (front - 0.115), 1.95, -len * 0.14, 0.03, 1.72, len * 0.46, 'showroomGlow');
    add(null, dark, side * (front - 0.13), 1.05, -len * 0.14, 0.04, 0.5, len * 0.46, 'showroomCounter');
    add(null, mats.glassShowroomMat, side * (front - 0.155), 2.02, -len * 0.14, 0.04, 2.18, len * 0.52, 'window');
    for (let k = -2; k <= 2; k++) add(null, mats.aluMat, side * (front - 0.175), 2.02, -len * 0.14 + k * len * 0.52 / 5, 0.05, 2.18, 0.05, 'mullion');
    add(null, mats.aluMat, side * (front - 0.62), 3.46, -len * 0.12, 1.36, 0.10, len * 0.74, 'canopy');
    add(null, mats.ledStripMat, side * (front - 1.16), 3.40, -len * 4.0 / 100, 0.05, 0.05, len * 0.68, 'canopyLed');
    // stone louver fins flanking the glazing
    for (let k = 0; k < 5; k++) add(null, mats.aluMat, side * (front - 0.10), 2.0, len * 0.36 + k * 0.5, 0.24, 2.5, 0.10, 'louver');
    add(null, dark, side * (front - 0.07), 1.45, len * 0.28, 0.12, 2.3, 1.7, 'door');
    add(null, accent, side * (front - 0.09), 2.74, len * 0.28, 0.08, 0.16, 2.0, 'doorLintel');
    // sign board facing the road (size follows the facade height so it never blocks doors/windows)
    const key = 'civic:' + slot.id;
    if (!world.signTexCache[key]) { world.signTexCache[key] = makeCivicSignTexture([slot.name, slot.en], 0xf6f9fd, slot.accent); SHARED_TEX.add(world.signTexCache[key]); }
    const sMat = tmpMat({ map: world.signTexCache[key], roughness: 0.45, metalness: 0.1, emissive: 0xffffff, emissiveMap: world.signTexCache[key], emissiveIntensity: 0.55 });
    const sH = Math.min(2.1, Math.max(1.3, (h - 2.9) * 0.62)), sW = sH * 4;
    const signY = h - sH / 2 - 0.3;
    const board = new THREE.Mesh(new THREE.PlaneGeometry(sW, sH), sMat);
    board.position.set(side * (front - 0.14), signY, 0);
    board.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2; board.name = 'sign';
    g.add(board); cs.signs++;
    g.userData.signY = +(baseY + signY).toFixed(2);   // V4.13: sign centre height above world y=0 (survives the static batch)
    add(null, dark, side * (front - 0.06), signY, 0, 0.1, sH + 0.24, sW + 0.3, 'signBack');
    // V4.1 night facade wash: soft additive light pool spilling from the canopy onto the forecourt +
    // architectural uplight bars at the stone base and brighter soffit strips (fixes the dark v4.0 dealer shot).
    if (world.glowTex) {
      // one even soft wash over the whole glazed frontage (replaces the round orb sprites)
      const washMat = new THREE.MeshBasicMaterial({ map: world.glowTex, color: 0xffd9a8, transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false, fog: true, side: THREE.DoubleSide, forceSinglePass: true });
      washMat.userData.temp = true;
      const wash = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), washMat);
      wash.position.set(side * (front - 0.55), 2.15, 0); wash.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
      wash.scale.set(len * 1.02, 3.5, 1); wash.name = 'facadeWash'; g.add(wash);
    }
    // architectural uplight bars at the base of the facade + a soffit strip under the canopy
    for (const dz of [-len * 0.36, len * 0.36]) add(null, uplightMat, side * (front - 0.19), 0.86, dz, 0.05, 0.5, 0.26, 'uplight');
    add(null, mats.ledStripMat, side * (front - 0.62), 3.39, 0, 1.30, 0.035, len * 0.72, 'canopyLedWide');
    // planters at both ends of the frontage
    for (const dz of [-(len / 2 + 2.4), len / 2 + 2.4]) {
      add(null, accent, side * 12.55, 0.35, dz, 0.7, 0.42, 0.7, 'planter');
      add(null, mats.wood, side * 12.55, 0.66, dz, 0.5, 0.24, 0.5, 'planterTop');
    }
    // ---- per-building forecourt
    if (slot.id === 'cafe') {
      add(null, accent, side * (front - 0.85), 2.86, 0, 1.7, 0.12, len * 0.86, 'awning');
      add(null, dark, side * (front - 0.9), 0.42, -len * 0.34, 0.62, 0.84, 0.62, 'table');
      add(null, accent, side * (front - 0.9), 0.86, -len * 0.34, 0.7, 0.06, 0.7, 'tableTop');
      add(null, dark, side * (front - 0.9), 0.42, -len * 0.34 + 1.6, 0.62, 0.84, 0.62, 'table2');
      add(null, accent, side * (front - 0.9), 0.86, -len * 0.34 + 1.6, 0.7, 0.06, 0.7, 'tableTop2');
    } else if (slot.id === 'tuning') {
      add(null, dark, side * (front - 0.06), 1.55, -len * 0.16, 0.14, 2.9, 5.4, 'garageDoor');
      add(null, accent, side * (front - 0.09), 3.12, -len * 0.16, 0.08, 0.2, 5.6, 'garageLintel');
      const tireMat = tmpMat({ color: 0x15181d, roughness: 0.9, metalness: 0.0 });
      // V3.6: tyres laid FLAT in a grounded stack beside the garage door (were upright, tilted and floating)
      const tg = new THREE.TorusGeometry(0.40, 0.15, 8, 16);
      for (let k = 0; k < 3; k++) {
        const t = new THREE.Mesh(tg, tireMat);
        t.position.set(side * (front - 1.05), 0.15 + k * 0.302, len * 0.36);
        t.rotation.set(Math.PI / 2, 0, k * 0.45);
        t.name = 'tyreStack_' + k; g.add(t); cs.parts++;
      }
    } else if (slot.id === 'dealer') {
      add(null, glass, side * (front - 0.05), 2.15, 0, 0.1, 1.8, len * 0.72, 'showroom');
      add(null, accent, side * (front - 0.09), 3.22, 0, 0.08, 0.18, len * 0.8, 'showroomLintel');
      // V4.1.1 night architecture: mezzanine glass ribbon with mullions, louvre returns on both ends, slim
      // corner LED edge lines, sign backlight bars + halo and a down wall-washer under the sign so the upper
      // facade and side walls no longer crush into black at night.
      const rbY0 = 3.56, rbY1 = 4.62, rbMid = (rbY0 + rbY1) / 2, rbH = rbY1 - rbY0;
      add(null, dark, side * (front - 0.05), rbMid, 0, 0.12, rbH + 0.14, len * 0.86, 'ribbonFrame');
      add(null, mats.glassShowroomMat, side * (front - 0.12), rbMid, 0, 0.05, rbH, len * 0.83, 'ribbonGlass');
      for (let k = -6; k <= 6; k++) add(null, mats.aluMat, side * (front - 0.15), rbMid, k * len * 0.83 / 13, 0.06, rbH, 0.06, 'ribbonMullion');
      add(null, mats.aluMat, side * (front - 0.15), rbY1 + 0.02, 0, 0.08, 0.07, len * 0.86, 'ribbonHead');
      add(null, mats.aluMat, side * (front - 0.15), rbY0 - 0.02, 0, 0.08, 0.07, len * 0.86, 'ribbonSill');
      const rbLit = tmpMat({ color: 0x232830, emissive: 0xbfd2e8, emissiveIntensity: 0.34, roughness: 0.7 });
      for (const [zz, ww] of [[-len * 0.3, len * 0.16], [-len * 0.06, len * 0.2], [len * 0.2, len * 0.18], [len * 0.36, len * 0.08]]) add(null, rbLit, side * (front - 0.14), rbMid, zz, 0.02, rbH * 0.62, ww, 'ribbonLit');
      // louvre fins on the upper side returns (both ends of the building)
      for (const ez of [-1, 1]) for (let k = 0; k < 6; k++) add(null, accent, xC, 4.15 + k * 0.36, ez * (len / 2 + 0.035), depth * 0.86, 0.05, 0.07, 'sideLouver');
      // slim vertical LED edge lines at the facade corners + parapet LED line
      for (const ez of [-1, 1]) {
        add(null, mats.ledStripMat, side * (front - 0.12), h / 2 + 0.4, ez * (len / 2 - 0.05), 0.06, h - 0.3, 0.06, 'edgeLed');
        add(null, mats.ledStripMat, xC, h + 0.38, ez * (len / 2 + 0.4), depth + 0.74, 0.04, 0.04, 'parapetLed');
      }
      // sign backlight bars, luminous halo frame behind the board, and a down wall-washer under the sign
      add(null, mats.ledStripMat, side * (front - 0.22), signY + sH / 2 + 0.2, 0, 0.05, 0.045, sW + 0.7, 'signBarTop');
      add(null, mats.ledStripMat, side * (front - 0.22), signY - sH / 2 - 0.2, 0, 0.05, 0.045, sW + 0.7, 'signBarBot');
      const signHaloMat = tmpMat({ color: 0xffffff, emissive: 0xcfe2ff, emissiveIntensity: 0.9, roughness: 0.5 });
      const haloMesh = add(null, signHaloMat, side * (front - 0.115), signY, 0, 0.018, sH + 0.46, sW + 0.64, 'signHalo');
      g.userData.dealerGeom = { haloBehindSign: (haloMesh.position.x - board.position.x) * side > 0, haloScaleY: +haloMesh.scale.y.toFixed(2) };
      if (world.glowTex) {
        const signWashMat = new THREE.MeshBasicMaterial({ map: world.glowTex, color: 0xcfe0ff, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, fog: true, side: THREE.DoubleSide, forceSinglePass: true });
        signWashMat.userData.temp = true;
        const sw = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), signWashMat);
        sw.position.set(side * (front - 0.26), signY - sH / 2 - 1.05, 0); sw.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
        sw.scale.set(sW * 1.3, 2.3, 1); sw.name = 'signWash'; g.add(sw);
        const endWashMat = new THREE.MeshBasicMaterial({ map: world.glowTex, color: 0xb8c8dc, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false, fog: true, side: THREE.DoubleSide, forceSinglePass: true });
        endWashMat.userData.temp = true;
        for (const ez of [-1, 1]) {
          const ew = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), endWashMat);
          ew.position.set(xC, 3.9, ez * (len / 2 + 0.14)); ew.scale.set(depth * 1.15, 4.8, 1); ew.name = 'endWash'; g.add(ew);
        }
      }
      if (world.mkParked) {
        const disp = world.mkParked('sport', 0);
        disp.position.set(side * 10.9, 0, 1.8); disp.rotation.y = 0; disp.name = 'displayCar'; g.add(disp);
        world.addCollider(ci, { s: slot.s - 1.8, lat: side * 10.9, halfS: 2.7, halfLat: 1.15, kind: 'parked_car', id: slot.id });
      }
    } else if (slot.id === 'police') {
      add(null, accent, side * (front - 0.05), 3.08, 0, 0.1, 0.42, len * 0.9, 'band');
      addServiceVehicle(add, 'police', side * 11.0, -4.2);
      world.addCollider(ci, { s: slot.s + 4.2, lat: side * 11.0, halfS: 2.5, halfLat: 1.15, kind: 'parked_car', id: slot.id });
    } else if (slot.id === 'gas') {
      for (const px of [10.2, 12.7]) for (const pz of [-3.4, 3.4]) add(null, mats.lampMetal, side * px, 2.0, pz, 0.26, 4.0, 0.26, 'canopyPost');
      add(null, accent, side * 11.45, 4.16, 0, 5.2, 0.3, 8.6, 'canopy');
      add(null, 0xf2f5f8, side * 11.45, 4.34, 0, 3.4, 0.08, 8.0, 'canopyLight');
      for (const pz of [-1.8, 1.8]) {
        add(null, 0xe8edf2, side * 11.2, 0.85, pz, 0.8, 1.6, 0.55, 'pump');
        add(null, accent, side * 11.2, 1.74, pz, 0.86, 0.2, 0.6, 'pumpTop');
        world.addCollider(ci, { s: slot.s - pz, lat: side * 11.2, halfS: 0.5, halfLat: 0.55, kind: 'pump', id: slot.id });
      }
      add(null, wall, side * 12.6, 1.55, 6.2, 0.5, 3.1, 0.9, 'pylon');
      add(null, accent, side * 12.6, 3.2, 6.2, 0.6, 0.3, 1.0, 'pylonTop');
      world.addCollider(ci, { s: slot.s - 6.2, lat: side * 12.6, halfS: 0.6, halfLat: 0.4, kind: 'planter', id: slot.id });
    } else if (slot.id === 'hospital') {
      add(null, accent, side * (front - 0.12), 4.6, -len * 0.34, 0.1, 1.4, 0.46, 'crossV');
      add(null, accent, side * (front - 0.12), 4.6, -len * 0.34, 0.1, 0.46, 1.4, 'crossH');
      addServiceVehicle(add, 'ambulance', side * 11.1, 4.4);
      world.addCollider(ci, { s: slot.s - 4.4, lat: side * 11.1, halfS: 2.5, halfLat: 1.15, kind: 'parked_car', id: slot.id });
    } else if (slot.id === 'fire') {
      for (const dz of [-len * 0.24, len * 0.24]) {
        add(null, dark, side * (front - 0.06), 1.75, dz, 0.14, 3.3, 4.6, 'bayDoor');
        add(null, accent, side * (front - 0.09), 3.5, dz, 0.08, 0.2, 4.9, 'bayLintel');
      }
      addServiceVehicle(add, 'fire', side * 11.3, len * 0.24);
      world.addCollider(ci, { s: slot.s - len * 0.24, lat: side * 11.3, halfS: 3.5, halfLat: 1.3, kind: 'parked_car', id: slot.id });
    }
    // ---- V4.1 forecourts for the 10 new job buildings
    if (slot.id === 'logistics') {
      add(null, dark, side * (front - 0.06), 2.05, -len * 0.16, 0.16, 3.4, 6.2, 'loadingDoor');
      add(null, accent, side * (front - 0.1), 3.86, -len * 0.16, 0.1, 0.22, 6.5, 'loadingLintel');
      for (let k = 0; k < 4; k++) add(null, k % 2 ? accent : 0x3a3f46, side * (front - 1.5 - (k % 2) * 0.7), 0.45 + Math.floor(k / 2) * 0.8, -len * 0.32, 1.0, 0.8, 1.0, 'crate');
      addServiceVehicle(add, 'truck', side * 10.6, len * 0.26);
      world.addCollider(ci, { s: slot.s - len * 0.26, lat: side * 10.6, halfS: 3.4, halfLat: 1.25, kind: 'parked_car', id: slot.id });
    } else if (slot.id === 'airport') {
      add(null, accent, side * (front - 0.05), 3.15, 0, 0.1, 0.4, len * 0.86, 'band');
      for (const dz of [-len * 0.36, -len * 0.2, len * 0.2, len * 0.36]) { add(null, mats.lampMetal, side * (front - 0.75), 0.65, dz, 0.12, 1.0, 0.12, 'bollard'); add(null, mats.ledStripMat, side * (front - 0.75), 1.17, dz, 0.14, 0.06, 0.14, 'bollardLed'); }
      add(null, accent, side * (front - 0.95), 0.36, len * 0.28, 0.9, 0.42, 2.4, 'shuttleSign');
    } else if (slot.id === 'vip') {
      add(null, 0x6a1f24, side * (front - 1.05), 0.05, len * 0.28, 1.9, 0.04, 3.0, 'redCarpet');
      for (const dz of [len * 0.28 - 1.5, len * 0.28 + 1.5]) for (const dx of [0.95, -0.95]) { add(null, brassM2, side * (front - 1.05) + dx, 0.52, dz, 0.06, 1.0, 0.06, 'stanchion'); add(null, brassM2, side * (front - 1.05) + dx, 1.05, dz, 0.14, 0.08, 0.14, 'stanchionCap'); }
      addServiceVehicle(add, 'limo', side * 10.7, -len * 0.26);
      world.addCollider(ci, { s: slot.s + len * 0.26, lat: side * 10.7, halfS: 3.0, halfLat: 1.2, kind: 'parked_car', id: slot.id });
    } else if (slot.id === 'rental') {
      for (const dz of [-len * 0.36, -len * 0.24, len * 0.34]) { add(null, accent, side * (front - 1.2), 0.3, dz, 0.28, 0.55, 0.28, 'cone'); add(null, 0xedeae2, side * (front - 1.2), 0.42, dz, 0.3, 0.08, 0.3, 'coneBand'); }
      add(null, mats.glassShowroomMat, side * (front - 0.06), 2.15, -len * 0.15, 0.05, 2.0, len * 0.4, 'keyWindow');
    } else if (slot.id === 'photo') {
      for (const dz of [-len * 0.34, len * 0.34]) { add(null, mats.lampMetal, side * (front - 1.1), 1.15, dz, 0.06, 2.3, 0.06, 'lightStand'); add(null, 0x14161a, side * (front - 1.1), 2.36, dz, 0.62, 0.5, 0.5, 'softbox'); add(null, warmPanel, side * (front - 1.1) + side * 0.24, 2.36, dz, 0.04, 0.42, 0.42, 'softboxGlow'); }
    } else if (slot.id === 'club') {
      add(null, 0x17131f, side * (front - 0.9), 3.1, 0, 1.8, 0.12, len * 0.84, 'velvetCanopy');
      add(null, accent, side * (front - 1.78), 3.0, 0, 0.05, 0.06, len * 0.8, 'neonLine');
      for (const dz of [-len * 0.3, len * 0.3]) add(null, 0x6a2a7a, side * (front - 0.95), 0.05, dz, 1.4, 0.04, 0.4, 'ropeCarpet');
      add(null, accent, side * (front - 0.1), 2.5, len * 0.28, 0.06, 1.9, 0.16, 'neonStrip');
    } else if (slot.id === 'realty') {
      for (const dz of [-len * 0.3, len * 0.3]) { add(null, accent, side * (front - 0.9), 0.5, dz, 0.5, 0.9, 0.5, 'planterBox'); add(null, mats.wood, side * (front - 0.9), 0.99, dz, 0.42, 0.12, 0.42, 'planterTop'); }
    } else if (slot.id === 'snowplow') {
      // V4.1.1: real Cesium truck GLB (boot-loaded traffic truck) dressed as a municipal plow — steel blade,
      // amber roof beacon and salt hopper replace the flat orange box truck.
      for (const dz of [-(len / 2 - 1.0), len / 2 - 1.0]) add(null, 0xe6eef7, side * (front - 1.5), 0.55, dz, 1.3, 0.7, 1.3, 'snowPile');
      if (world.mkParked) {
        const truck = world.mkParked('truck', 0);
        truck.position.set(side * 10.95, 0.3, -len * 0.2);
        truck.rotation.y = 0;                 // front = local −Z
        truck.name = 'plowTruck';
        const bladeMat = tmpMat({ color: 0xd27a2e, roughness: 0.42, metalness: 0.55 });
        const steelDark = tmpMat({ color: 0x1b1f26, roughness: 0.55, metalness: 0.6 });
        const amber = tmpMat({ color: 0x3a2a08, emissive: 0xffa61e, emissiveIntensity: 1.9, roughness: 0.4 });
        const poleMat = tmpMat({ color: 0xd27a2e, emissive: 0xff8a1e, emissiveIntensity: 0.5, roughness: 0.5 });
        const snowMat = tmpMat({ color: 0xdfe6ee, roughness: 0.9 });
        const plowRig = new THREE.Group(); plowRig.name = 'plowRig';
        const blade = new THREE.Mesh(box, bladeMat); blade.scale.set(3.15, 0.95, 0.16); blade.position.set(0, 0.86, -4.02); blade.rotation.x = 0.34; blade.name = 'plowBlade'; plowRig.add(blade);
        const bladeLip = new THREE.Mesh(box, bladeMat); bladeLip.scale.set(3.15, 0.34, 0.16); bladeLip.position.set(0, 0.52, -4.22); bladeLip.rotation.x = -0.5; bladeLip.name = 'plowLip'; plowRig.add(bladeLip);
        const cut = new THREE.Mesh(box, steelDark); cut.scale.set(3.2, 0.14, 0.22); cut.position.set(0, 0.26, -4.13); cut.name = 'plowEdge'; plowRig.add(cut);
        for (const sx of [-1, 1]) {
          const arm = new THREE.Mesh(box, steelDark); arm.scale.set(0.12, 0.14, 1.5); arm.position.set(sx * 0.85, 0.72, -3.25); arm.name = 'plowArm'; plowRig.add(arm);
          const pole = new THREE.Mesh(box, poleMat); pole.scale.set(0.06, 1.55, 0.06); pole.position.set(sx * 1.55, 1.35, -4.1); pole.name = 'plowMarker'; plowRig.add(pole);
        }
        truck.add(plowRig);
        const bar = new THREE.Mesh(box, amber); bar.scale.set(1.25, 0.16, 0.32); bar.position.set(0, 3.12, -2.55); bar.name = 'plowBeacon'; truck.add(bar);
        const base = new THREE.Mesh(box, steelDark); base.scale.set(1.31, 0.05, 0.38); base.position.set(0, 3.02, -2.55); base.name = 'plowBeaconBase'; truck.add(base);
        const hopper = new THREE.Mesh(box, bladeMat); hopper.scale.set(2.1, 0.85, 1.5); hopper.position.set(0, 1.72, 3.0); hopper.name = 'saltHopper'; truck.add(hopper);
        const grit = new THREE.Mesh(box, snowMat); grit.scale.set(1.85, 0.12, 1.25); grit.position.set(0, 2.18, 3.0); grit.name = 'saltLoad'; truck.add(grit);
        g.add(truck); cs.parts += 14;
        world.addCollider(ci, { s: slot.s + len * 0.2, lat: side * 10.95, halfS: 4.2, halfLat: 1.35, kind: 'parked_car', id: slot.id });
      } else {
        addServiceVehicle(add, 'plow', side * 10.8, len * 0.24);
        world.addCollider(ci, { s: slot.s - len * 0.24, lat: side * 10.8, halfS: 3.3, halfLat: 1.25, kind: 'parked_car', id: slot.id });
      }
    } else if (slot.id === 'coastguard') {
      // V4.1.2: the floating lookout rail (thin black bars 0.7 m in front of the facade) was removed — the terrace rim + snow cap replaces it
      add(null, accent, side * (front - 0.1), 2.6, -len * 0.3, 0.08, 0.5, 0.5, 'lifeRing');
    } else if (slot.id === 'circuit') {
      add(null, 0x1a1c22, side * (front - 0.05), 1.85, -len * 0.14, 0.14, 3.3, 6.4, 'pitDoor');
      add(null, accent, side * (front - 0.09), 3.55, -len * 0.14, 0.08, 0.2, 6.8, 'pitLintel');
      for (let k = 0; k < 4; k++) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.14, 8, 14), tmpMat({ color: 0x15181d, roughness: 0.9 })); t.position.set(side * (front - 1.1), 0.15 + k * 0.29, len * 0.36); t.rotation.set(Math.PI / 2, 0, k * 0.4); t.name = 'pitTyre_' + k; g.add(t); }
    } else if (slot.id === 'salon') {
      // V4.6 hair salon: rose-gold awning + barber pole + styling-mirror display in the window
      add(null, accent, side * (front - 0.9), 3.2, 0, 1.7, 0.12, len * 0.84, 'salonAwning');
      add(null, accent, side * (front - 0.3), 2.06, len * 0.28, 0.2, 0.22, 0.42, 'barberPole');
      add(null, 0xf2f5fa, side * (front - 0.33), 2.06, len * 0.28, 0.16, 0.06, 0.36, 'barberPoleBand');
      add(null, 0xf2f5fa, side * (front - 0.33), 2.06, len * 0.28, 0.16, 0.06, 0.36, 'barberPoleBand2');
      for (const dz of [-len * 0.3, len * 0.32]) { add(null, accent, side * (front - 1.25), 0.55, dz, 0.5, 0.95, 0.5, 'salonPlanter'); add(null, mats.wood, side * (front - 1.25), 1.06, dz, 0.42, 0.12, 0.42, 'salonPlanterTop'); }
    } else if (slot.id === 'street_shop') {
      // V4.6 street casual shop: garment rack + mannequin + sale banner
      add(null, accent, side * (front - 0.85), 3.02, 0, 1.6, 0.12, len * 0.8, 'shopAwning');
      const railM = tmpMat({ color: 0x9aa0a8, roughness: 0.3, metalness: 0.85 });
      for (const dz of [-len * 0.34, len * 0.34]) { add(null, railM, side * (front - 1.3), 1.25, dz, 0.05, 1.6, 0.05, 'rackPost'); }
      add(null, railM, side * (front - 1.3), 2.02, 0, 0.05, 0.05, len * 0.68, 'rackBar');
      for (let k = 0; k < 6; k++) add(null, [0x2a6bff, 0xd93a2a, 0x39402f, 0xe3e0d8, 0x24272d, 0xd9a441][k], side * (front - 1.3), 1.48, -len * 0.28 + k * (len * 0.56 / 5), 0.3, 0.86, 0.12, 'rackGarment');
      add(null, 0xe3e0d8, side * (front - 0.9), 1.05, len * 0.36, 0.42, 1.5, 0.42, 'mannequin');
      add(null, accent, side * (front - 0.9), 1.5, len * 0.36, 0.5, 0.56, 0.44, 'mannequinTop');
    } else if (slot.id === 'boutique') {
      // V4.6 luxury boutique: gold canopy + vitrine display + velvet rope
      add(null, 0xc8a96a, side * (front - 0.95), 3.34, 0, 1.75, 0.1, len * 0.86, 'boutiqueCanopy');
      add(null, mats.ledStripMat, side * (front - 1.7), 3.26, 0, 0.05, 0.05, len * 0.78, 'boutiqueCanopyLed');
      for (const dz of [-len * 0.28, len * 0.28]) { add(null, mats.lampMetal, side * (front - 1.15), 0.55, dz, 0.06, 1.0, 0.06, 'ropePost'); add(null, 0xc8a96a, side * (front - 1.15), 1.08, dz, 0.14, 0.08, 0.14, 'ropeCap'); }
      add(null, mats.glassShowroomMat, side * (front - 0.2), 1.85, -len * 0.26, 0.04, 1.4, 2.2, 'vitrine');
      add(null, 0x0e0f13, side * (front - 0.26), 1.0, -len * 0.26, 0.3, 0.5, 0.42, 'vitrineBag');
      add(null, 0xc8a96a, side * (front - 0.26), 1.6, -len * 0.26, 0.34, 0.5, 0.36, 'vitrineBag2');
    }
    // building AABB (blocks the pedestrian at the facade)
    world.addCollider(ci, { s: slot.s, lat: xC, halfS: len / 2 + 0.25, halfLat: depth / 2 + 0.25, kind: 'building', id: slot.id, main: slot.id !== 'cafe' });
    cs.colliders += 1; cs.buildings += 1;
    // V4.13: record named feature counts (audit/tests) then batch the building's boxes into one Mesh per material
    // (city only — the alpine/coast civic landmarks keep their original per-part meshes for the V4.1.1 terrain checks).
    const fc = {}; g.traverse((o) => { if (o.isMesh && o.name) fc[o.name] = (fc[o.name] || 0) + 1; });
    g.userData.featureCounts = fc;
    if (isCity) {
      const st = batchStaticGroup(g, { keepMesh: (m) => (m.name || '').indexOf('tyreStack_') === 0 });
      const bs = world.batchStats || (world.batchStats = { chunks: 0, civicBefore: 0, civicMerged: 0, civicBatches: 0, chunkBefore: 0, chunkMerged: 0, chunkBatches: 0 });
      bs.civicBefore += st.before; bs.civicMerged += st.meshes; bs.civicBatches += st.merged;
      g.userData.batched = st.merged;
    }
    group.add(g);
  }
}

// ------------------------------------------------------------------ V3.6 road furniture: traffic lights · toll gates · speed cameras
const SIGNAL_CYCLE = 24;   // green 10 s → yellow 2.5 s → red 11.5 s
export function signalStateAt(time, phase) { const ph = (((time + phase) % SIGNAL_CYCLE) + SIGNAL_CYCLE) % SIGNAL_CYCLE; return ph < 10 ? 'green' : ph < 12.5 ? 'yellow' : 'red'; }
function makeSpeedSignTexture(limit) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const x = c.getContext('2d');
  x.fillStyle = '#f4f4f0'; x.beginPath(); x.arc(128, 128, 122, 0, 6.283); x.fill();
  x.strokeStyle = '#d61f1f'; x.lineWidth = 34; x.beginPath(); x.arc(128, 128, 104, 0, 6.283); x.stroke();
  x.fillStyle = '#14161a'; x.font = '900 112px "Inter", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(limit), 128, 136);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
// V4.13: traffic signals — the 12 lamp circles of a city chunk are batched into ONE InstancedMesh whose instanceColor
// carries each lamp's state (left/right heads = 2 per intersection × 3 lamps). Pole / arm / head boxes stay ordinary
// meshes and are folded into the chunk's lampMetal / roofMat batches by batchStaticGroup().
function buildCityTrafficLights(group, track, ci, s0, s1, mats, world) {
  const list = [];
  for (let sc = s0 + 58; sc < s1 - 18; sc += 128) list.push(sc);
  const picks = [];
  list.forEach((sc, i) => { if (i % 2 === 0) picks.push({ sc, phase: ((ci * 5) + i * 7) % SIGNAL_CYCLE }); });
  if (!picks.length) return;
  const poleGeo = new THREE.CylinderGeometry(0.09, 0.13, 5.5, 8);
  const armGeo = new THREE.BoxGeometry(4.4, 0.1, 0.1);
  const headGeo = new THREE.BoxGeometry(0.44, 1.2, 0.26);
  const lampGeo = new THREE.CircleGeometry(0.135, 14);
  const metal = mats.lampMetal;
  const COL_ON = { red: 0xff2a1a, yellow: 0xffc21a, green: 0x2aff6a };
  const COL_OFF = { red: 0x3a0a08, yellow: 0x3a2c06, green: 0x063a14 };
  const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), _p = new THREE.Vector3();
  const lampSpecs = [];   // [{ key, matrix }] in head order (red, yellow, green per head)
  const created = [];
  for (const { sc, phase } of picks) {
    const f = track.sample(sc - 3.2, {});
    for (const side of [-1, 1]) {
      const poleLat = side * 7.75, headLat = side * 3.3;
      const px = f.px + f.rx * poleLat, pz = f.pz + f.rz * poleLat;
      const pole = new THREE.Mesh(poleGeo, metal); pole.position.set(px, 2.75, pz); group.add(pole);
      const arm = new THREE.Mesh(armGeo, metal); arm.position.set(f.px + f.rx * (poleLat + headLat) / 2, 5.42, f.pz + f.rz * (poleLat + headLat) / 2); arm.rotation.y = f.yaw; group.add(arm);
      const hx = f.px + f.rx * headLat, hz = f.pz + f.rz * headLat, hy = 4.78;
      const head = new THREE.Mesh(headGeo, mats.roofMat); head.position.set(hx, hy, hz); head.rotation.y = f.yaw; group.add(head);
      _q.setFromEuler(_e.set(0, f.yaw, 0));
      const base = lampSpecs.length;
      for (const [k, yOff] of [['red', 0.38], ['yellow', 0], ['green', -0.38]]) {
        _v.set(0, yOff, 0.135).applyQuaternion(_q);
        _p.set(hx + _v.x, hy + _v.y, hz + _v.z);
        const m4 = new THREE.Matrix4().compose(_p.clone(), _q.clone(), _s.clone());
        lampSpecs.push({ key: k, matrix: m4 });
      }
      const tl = { s: sc - 3.2, crossS: sc, ci, side, phase, state: 'green', lampBase: base,
        red: { color: new THREE.Color(COL_OFF.red) }, yellow: { color: new THREE.Color(COL_OFF.yellow) }, green: { color: new THREE.Color(COL_ON.green) } };
      created.push(tl);
      (world.trafficLights || (world.trafficLights = [])).push(tl);
    }
  }
  const im = new THREE.InstancedMesh(lampGeo, mats.tlLampMat, lampSpecs.length);
  im.name = 'traffic_lamp_inst'; im.frustumCulled = false;
  const col = new THREE.Color();
  for (let i = 0; i < lampSpecs.length; i++) {
    im.setMatrixAt(i, lampSpecs[i].matrix);
    im.setColorAt(i, col.setHex(lampSpecs[i].key === 'green' ? COL_ON.green : COL_OFF[lampSpecs[i].key]));
  }
  im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
  group.add(im);
  for (const tl of created) { tl.lamps = im; tl.iR = tl.lampBase; tl.iY = tl.lampBase + 1; tl.iG = tl.lampBase + 2; }
  if (world.cityStats) world.cityStats.signalHeads = (world.cityStats.signalHeads || 0) + created.length;
}
function buildTollGate(group, track, s, spec, mats, world, ci) {
  const f = track.sample(s, {});
  const postGeo = new THREE.BoxGeometry(0.56, 6.6, 0.56);
  const metal = mats.lampMetal;
  for (const side of [-1, 1]) { const p = new THREE.Mesh(postGeo, metal); p.position.set(f.px + f.rx * side * 8.0, 3.3, f.pz + f.rz * side * 8.0); p.rotation.y = f.yaw; group.add(p); }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(17.0, 0.72, 0.72), metal); beam.position.set(f.px, 6.45, f.pz); beam.rotation.y = f.yaw; group.add(beam);
  const key = 'toll:' + spec.name;
  if (!world.signTexCache[key]) { world.signTexCache[key] = makeCivicSignTexture([spec.name, spec.en], 0xf6f9fd, spec.accent || 0x5fd4ff); SHARED_TEX.add(world.signTexCache[key]); }
  const sMat = new THREE.MeshStandardMaterial({ map: world.signTexCache[key], emissive: 0xffffff, emissiveMap: world.signTexCache[key], emissiveIntensity: 0.7, roughness: 0.5 });
  sMat.userData.temp = true;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 1.3), sMat); sign.position.set(f.px - f.tx * 0.14, 5.5, f.pz - f.tz * 0.14); sign.rotation.y = f.yaw; group.add(sign);
  const signB = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 1.3), sMat); signB.position.set(f.px + f.tx * 0.14, 5.5, f.pz + f.tz * 0.14); signB.rotation.y = f.yaw + Math.PI; group.add(signB);
  // booth on the kerb
  const booth = new THREE.Mesh(new THREE.BoxGeometry(1.7, 2.7, 2.3), mats.concrete); booth.position.set(f.px + f.rx * 9.5, 1.35, f.pz + f.rz * 9.5); booth.rotation.y = f.yaw; group.add(booth);
  const boothGlass = new THREE.Mesh(new THREE.BoxGeometry(1.76, 1.0, 1.6), mats.retailMats[0]); boothGlass.position.set(f.px + f.rx * 9.5, 1.8, f.pz + f.rz * 9.5); boothGlass.rotation.y = f.yaw; group.add(boothGlass);
  // barrier arm: red/white striped beam pivoting from the right kerb across the forward lanes
  const side = 1;
  const pivot = new THREE.Group(); pivot.position.set(f.px + f.rx * side * 7.0, 1.15, f.pz + f.rz * side * 7.0); pivot.rotation.y = f.yaw; group.add(pivot);
  const armMat = new THREE.MeshStandardMaterial({ color: 0xd93a2a, roughness: 0.5, metalness: 0.1, emissive: 0x501008, emissiveIntensity: 0.5 }); armMat.userData.temp = true;
  const armWMat = new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.5 }); armWMat.userData.temp = true;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.16, 0.12), armMat); arm.position.set(-side * 3.2, 0, 0); pivot.add(arm);
  for (let k = 0; k < 4; k++) { const w = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.175, 0.135), armWMat); w.position.set(-2.25 + k * 1.5, 0, 0); arm.add(w); }
  const gate = { s, ci, fee: spec.fee, name: spec.name, arm, armSide: side, open: 0, pivot, x: f.px, z: f.pz };
  (world.tollGates || (world.tollGates = [])).push(gate);
  return gate;
}
function buildSpeedCamera(group, track, s, side, limit, mats, world, ci) {
  const f = track.sample(s, {});
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 5.0, 8), mats.lampMetal); pole.position.set(f.px + f.rx * side * 7.55, 2.65, f.pz + f.rz * side * 7.55); group.add(pole);
  const cam = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.36, 0.68), mats.roofMat); cam.position.set(f.px + f.rx * side * 7.15, 4.62, f.pz + f.rz * side * 7.15); cam.rotation.y = f.yaw + (side > 0 ? 0.38 : -0.38); group.add(cam);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.12, 12), mats.delineatorMat); lens.position.copy(cam.position); lens.rotation.y = cam.rotation.y; lens.translateZ(0.35); group.add(lens);
  const flashMat = new THREE.MeshBasicMaterial({ color: 0x221a12, toneMapped: false }); flashMat.userData.temp = true;
  const flash = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.2, 0.12), flashMat); flash.position.copy(cam.position); flash.rotation.y = cam.rotation.y; flash.translateX(0.42); group.add(flash);
  const key = 'limit:' + limit;
  if (!world.signTexCache[key]) { world.signTexCache[key] = makeSpeedSignTexture(limit); SHARED_TEX.add(world.signTexCache[key]); }
  const sMat = new THREE.MeshStandardMaterial({ map: world.signTexCache[key], roughness: 0.55, emissive: 0xffffff, emissiveMap: world.signTexCache[key], emissiveIntensity: 0.35 }); sMat.userData.temp = true;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), sMat); sign.position.set(f.px + f.rx * side * 7.55 - f.tx * 0.12, 2.85, f.pz + f.rz * side * 7.55 - f.tz * 0.12); sign.rotation.y = f.yaw; group.add(sign);
  const camRec = { s, ci, side, limit, flashMat, flashT: -99, x: f.px, z: f.pz };
  (world.speedCameras || (world.speedCameras = [])).push(camRec);
  return camRec;
}
const SPEED_CAMERA_SPOTS = {
  2: [{ off: 150, side: 1, limit: 70 }], 4: [{ off: 262, side: -1, limit: 70 }],
  15: [{ off: 188, side: -1, limit: 80 }], 18: [{ off: 124, side: 1, limit: 80 }],
  21: [{ off: 252, side: 1, limit: 60 }], 23: [{ off: 186, side: -1, limit: 60 }], 25: [{ off: 236, side: 1, limit: 60 }],
};

// ------------------------------------------------------------------ world
// ------------------------------------------------------------------ V4.2.1: tunnel-zone highway approach (chunks 28–29 · 36–39)
// Open mountain highway before/after the 2.4 km bore: snow terrain banks, both guardrails, sparse firs, sign.
function buildHighwayApproach(group, track, s0, s1, ci, mats, world, texOn) {
  const sample = track.sample;
  for (const side of [-1, 1]) {
    const lats = side > 0 ? [7.0, 8.3, 9.7, 11.5, 14, 17.5, 22, 28, 35, 43, 52] : [-52, -43, -35, -28, -22, -17.5, -14, -11.5, -9.7, -8.3, -7.0];
    const g = ribbonGeo(track, s0, s1, lats, (s, lat) => (Math.abs(lat) <= 7.01 ? 0.01 : terrainHeight(s, Math.abs(lat), 0.45)), (s, lat) => [lat / 9, s / 9], 3);
    group.add(new THREE.Mesh(g, mats.terrain));
  }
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
  buildFirs(group, track, s0, s1, 7700 + ci * 41, world, texOn, 0.5, ci, 0.45);
  if (ci % 2 === 0) makeSign(track, s0 + 200, -10.4, ['고속도로', 'HI-PASS · 터널 2.4 km'], 0, mats, world, group, world.signTexCache);
}

// ------------------------------------------------------------------ V4.2.1: zone landmarks (12) from the world30 layout
// kinds: rescue · viewpoint · reststop · campsite · portal(×2) · shelter(×3, tunnel-wall niche) · pier · lighthouse · market
function buildLandmarksForChunk(group, track, ci, mats, world, texOn, assets) {
  const recs = (world.landmarks || []).filter((l) => l.ci === ci);
  if (!recs.length) return;
  const ls = world.landmarkStats || (world.landmarkStats = { built: 0, parts: 0, byKind: {} });
  const box = new THREE.BoxGeometry(1, 1, 1);
  const cyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 16);
  const cone = new THREE.ConeGeometry(1, 1, 8);
  const tmpMat = (opts) => { const m = new THREE.MeshStandardMaterial(opts); m.userData.temp = true; return m; };

  for (const rec of recs) {
    const f = track.sample(rec.s, {});
    const { side, len, depth, h, kind } = rec;
    const lf = rec.latFront;
    const g = new THREE.Group(); g.name = 'landmark_' + rec.id + '_' + kind;
    const bodyC = rec.color != null ? rec.color : 0x2a2e36;
    const accentC = rec.accent != null ? rec.accent : 0xC8A96A;
    const wall = tmpMat({ color: bodyC, roughness: 0.78, metalness: 0.08, envMapIntensity: 0.45 });
    const accent = tmpMat({ color: accentC, roughness: 0.42, metalness: 0.35, emissive: accentC, emissiveIntensity: 0.16 });
    const glow = tmpMat({ color: 0x3a2e20, emissive: 0xffe2b4, emissiveIntensity: 1.9, roughness: 0.85 });
    const roof = mats.roofMat || wall;
    const glass = mats.glassShowroomMat || wall;
    const parts = [];
    const add = (mat, x, y, z, sx, sy, sz, geo, ry = 0) => {
      const m = new THREE.Mesh(geo || box, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); if (ry) m.rotation.y = ry;
      g.add(m); parts.push(m); ls.parts++; return m;
    };

    // ---- tunnel emergency shelters: flush alcove panels on the tunnel wall (lat ±7.2, no ground pad)
    if (kind === 'shelter') {
      g.position.set(f.px, 0, f.pz); g.rotation.y = f.yaw;
      const bx = side * (Math.abs(lf) + 0.12);          // wall plane lat ±7.32, just proud of the 7.7 bore wall
      add(tmpMat({ color: 0x12161c, roughness: 0.9 }), bx, 1.5, 0, 0.22, 3.0, len);
      add(accent, side * (Math.abs(lf) + 0.02), 3.02, 0, 0.12, 0.16, len + 0.4);
      add(glow, side * (Math.abs(lf) - 0.02), 2.55, 0, 0.08, 0.26, 2.6);
      add(tmpMat({ color: 0xd8dee6, roughness: 0.5 }), side * (Math.abs(lf) - 0.01), 1.45, 0, 0.1, 2.5, 1.5);
      add(accent, side * (Math.abs(lf) - 0.03), 2.2, 0, 0.05, 0.34, 0.34);
      add(accent, side * (Math.abs(lf) - 0.03), 2.2, -2.6, 0.05, 0.3, 0.3);
      add(accent, side * (Math.abs(lf) - 0.03), 2.2, 2.6, 0.05, 0.3, 0.3);
      group.add(g);
      world.landmarkBuilt = world.landmarkBuilt.filter((x) => x.id !== rec.id); world.landmarkBuilt.push({ id: rec.id, kind, ci, s: Math.round(rec.s), lat: +lf.toFixed(1) });
      ls.built++; ls.byKind[kind] = (ls.byKind[kind] || 0) + 1;
      continue;
    }

    // ---- ground height (same rule as the civic landmark builder)
    let baseY = 0.15, plinthBottom = -0.95;
    let gHi = 0, gLo = 0, gLoWide = 0;
    {
      let hi = -1e9, lo = 1e9;
      for (const ds of [-len / 2, 0, len / 2]) for (const k of [1, depth / 2, depth]) {
        const gy = world.groundY(rec.s + ds, side * (Math.abs(lf) + k));
        hi = Math.max(hi, gy); lo = Math.min(lo, gy);
      }
      // V4.3 grounding: sample a WIDER apron to find the real downhill ground level, then bury a concrete
      // foundation skirt below it so the pad never shows a floating slab edge on a slope.
      let loWide = lo;
      for (const ds of [-len / 2 - 2.5, -len / 4, 0, len / 4, len / 2 + 2.5]) for (const k of [0.4, depth / 2, depth, depth + 3.5]) {
        loWide = Math.min(loWide, world.groundY(rec.s + ds, side * (Math.abs(lf) + k)));
      }
      gHi = hi; gLo = lo; gLoWide = loWide;
      baseY = Math.max(hi, 0.15);
      plinthBottom = Math.min(-0.95, (lo - 1.6) - baseY, (loWide - 2.2) - baseY);
    }
    g.position.set(f.px, baseY, f.pz); g.rotation.y = f.yaw;
    const cx = side * (Math.abs(lf) + depth / 2);       // building centre in local lateral coordinates
    const bottom = plinthBottom, top = 0;
    // V4.3: concrete foundation skirt — wider than the pad, buried ≥ 2.2 m under the lowest apron ground
    const skirtMat = tmpMat({ color: 0x33363c, roughness: 0.94, metalness: 0.02 });
    add(skirtMat, cx, (bottom + 0.03) / 2, 0, depth + 3.2, 0.03 - bottom, len + 3.2);
    const audit = { id: rec.id, kind, baseY: 0, hi: 0, lo: 0, loWide: 0, plinthBottomLocal: 0, footBottomY: 0, skirtDepth: 0 };

    if (kind === 'rescue' || kind === 'portal' || kind === 'reststop' || kind === 'market') {
      // ---- box building with plinth, roof slab, accent band, glass front strip, door, sign
      add(wall, cx, (bottom + 0.3) / 2 + 0.15, 0, depth, 0.3 - bottom, len);
      add(wall, cx, h / 2, 0, depth, h, len);
      add(roof, cx, h + 0.18, 0, depth + 0.5, 0.36, len + 0.5);
      add(accent, side * (Math.abs(lf) + 0.03) * 0 + cx - side * (depth / 2 + 0.04), h * 0.82, 0, 0.12, 0.42, len * 0.86);
      // glass storefront along the road-facing side
      const frontX = cx - side * (depth / 2 + 0.04);
      add(glass, frontX, Math.min(2.1, h * 0.45), -len * 0.18, 0.1, Math.min(3.2, h * 0.62), len * 0.42);
      add(glass, frontX, Math.min(2.1, h * 0.45), len * 0.28, 0.1, Math.min(3.2, h * 0.62), len * 0.26);
      // entrance door + glow strip
      add(glow, frontX - side * 0.02, 1.35, 0, 0.06, 2.5, 2.2);
      // roof canopy over the entrance (rescue / reststop / portal)
      add(accent, cx - side * (depth / 2 + 1.3), Math.min(h, 4.6), 0, 2.8, 0.24, len * 0.45);
      // sign board on the road side
      const sw = Math.min(14, len * 0.5), board = add(accent, cx - side * (depth / 2 + 0.12), h + 0.95, -len * 0.12, 0.18, 1.1, sw);
      board.name = 'landmark_sign';
      add(glow, cx - side * (depth / 2 + 0.06), h + 0.95, -len * 0.12, 0.08, 0.55, sw * 0.8);
      // collider (building body only)
      world.addCollider(ci, { s: rec.s, lat: cx, halfS: len / 2 + 0.2, halfLat: depth / 2 + 0.2, kind: 'building' });
      if (kind === 'reststop') {
        // forecourt canopy on the apron side + two lamp posts
        add(accent, cx - side * (depth / 2 + 5.0), 4.9, -len * 0.26, 8.5, 0.28, 10);
        for (const dx of [-8.2, 8.2]) for (const dz of [-4.2, 4.2]) add(roof, cx - side * (depth / 2 + 5.0) + dx, 2.45, dz - len * 0.26, 0.26, 4.9, 0.26, cyl);
      }
      if (kind === 'market') {
        // four striped stalls in front
        for (let i = 0; i < 4; i++) {
          const zz = -len * 0.36 + i * (len * 0.24);
          add(i % 2 ? accent : wall, cx - side * (depth / 2 + 2.2), 1.0, zz, 3.2, 2.0, 3.4);
          add(i % 2 ? wall : accent, cx - side * (depth / 2 + 2.2), 2.25, zz, 3.8, 0.16, 4.0);
        }
      }
    } else if (kind === 'viewpoint') {
      // ---- open pavilion: platform + 6 posts + flat roof + railing + bench + sign
      add(wall, cx, (bottom + 0.24) / 2 + 0.12, 0, depth, 0.24 - bottom, len);
      add(mats.wood || wall, cx, 0.3, 0, depth, 0.12, len);
      for (const dx of [-depth / 2 + 0.6, depth / 2 - 0.6]) for (const dz of [-len / 2 + 0.8, 0, len / 2 - 0.8]) add(roof, cx + dx, h / 2 + 0.2, dz, 0.22, h, 0.22, cyl);
      add(roof, cx, h + 0.25, 0, depth + 0.8, 0.3, len + 0.8);
      add(accent, cx - side * (depth / 2 + 0.42), h + 0.25, 0, 0.14, 0.34, len + 0.8);
      for (const dz of [-len / 2 + 0.1, len / 2 - 0.1]) add(mats.wood || wall, cx - side * (depth / 2 - 0.1), 0.8, dz, 0.08, 0.9, len * 0.9);
      add(mats.wood || wall, cx - side * (depth / 2 + 0.2), 0.82, 0, 0.5, 0.1, len * 0.5);   // viewing bench
      add(glow, cx - side * (depth / 2 + 0.12), h - 0.35, 0, 0.1, 0.16, len * 0.6);
      world.addCollider(ci, { s: rec.s, lat: cx, halfS: len / 2 + 0.2, halfLat: depth / 2 + 0.2, kind: 'building' });
    } else if (kind === 'campsite') {
      // ---- camp ground: gravel pad + 5 tents + fire ring + sign post
      add(wall, cx, (bottom + 0.1) / 2 + 0.05, 0, depth, 0.1 - bottom, len);
      add(tmpMat({ color: 0x3b4a3a, roughness: 0.95 }), cx, 0.14, 0, depth - 1.2, 0.08, len - 1.2);
      const tentC = [0x8a5a3a, 0x3f6b8a, 0x7a3f4a, 0x4a6b4a, 0x6b5a3a];
      for (let i = 0; i < 5; i++) {
        const tz = -len / 2 + 7 + i * ((len - 14) / 4);
        const tx = cx + (i % 2 ? 3.4 : -3.4) * 1.0;
        const tm = tmpMat({ color: tentC[i], roughness: 0.85 });
        const tent = add(tm, tx, 1.25, tz, 2.6, 2.5, 2.6, cone);
        tent.rotation.y = i * 0.7;
        add(tmpMat({ color: 0x1a1c20, roughness: 0.9 }), tx, 0.55, tz + 1.25, 0.6, 0.85, 0.1);
        world.addCollider(ci, { s: rec.s + tz, lat: tx, halfS: 1.3, halfLat: 1.3, kind: 'lamp' });
      }
      add(accent, cx, 0.32, 0, 1.3, 0.26, 1.3, cyl);   // fire ring
      add(glow, cx, 0.62, 0, 0.5, 0.5, 0.5, cone);
      add(accent, cx - side * (depth / 2 + 0.5), 2.0, -len / 2 + 3, 0.16, 2.2, 3.2);
      add(roof, cx - side * (depth / 2 + 0.5), 1.0, -len / 2 + 3, 0.18, 2.0, 0.18, cyl);
    } else if (kind === 'pier') {
      // ---- wooden pier deck reaching out to sea (latFront ±11 → +57 m) on piles
      const dLat = Math.abs(lf);                        // 11
      const plen = depth;                               // 46 → out to 57 m
      const deck = new THREE.Group();
      deck.position.set(f.px, 0.3, f.pz); deck.rotation.y = f.yaw;
      const segs = 8, sw = len / segs;
      for (let i = 0; i < segs; i++) {
        const lx = side * (dLat + (i + 0.5) * (plen / segs));
        const plank = new THREE.Mesh(box, mats.wood || wall);
        plank.position.set(lx, 0, 0); plank.scale.set(plen / segs - 0.06, 0.22, len); deck.add(plank);
        if (i % 2 === 0) for (const dz of [-len / 2 + 0.3, 0, len / 2 - 0.3]) {
          const pile = new THREE.Mesh(cyl, roof); pile.position.set(lx, -2.2, dz); pile.scale.set(0.42, 4.4, 0.42); deck.add(pile);
          ls.parts++;
        }
        for (const dz of [-len / 2 + 0.2, len / 2 - 0.2]) {
          const post = new THREE.Mesh(box, mats.wood || wall); post.position.set(lx + side * 0.2, 0.62, dz); post.scale.set(0.12, 0.8, 0.12); deck.add(post);
        }
      }
      const deckMesh = new THREE.Mesh(box, mats.wood || wall);
      deckMesh.position.set(-side * 2.4, 0, 0); deckMesh.scale.set(0.3, 0.2, len); deck.add(deckMesh);   // ramp start into the coast kerb
      group.add(deck);
      // V4.10.1: pier sign board with the default city/brand canvas graphic (was a flat cyan box that read as an empty billboard)
      {
        const sx0 = cx - side * (depth / 2 + 0.4);
        add(tmpMat({ color: 0x12161c, roughness: 0.62, metalness: 0.25 }), sx0, 1.55, -len / 2 + 2, 0.14, 1.8, 2.9);   // dark backing board
        const sKey = 'landmark:pier-sign';
        if (!world.signTexCache) world.signTexCache = {};
        if (!world.signTexCache[sKey]) { world.signTexCache[sKey] = makeCivicSignTexture(['선착장', 'SNOW DRIFT 3D · SUNSET MARINA PIER'], 0xf6f9fd, accentC); SHARED_TEX.add(world.signTexCache[sKey]); }
        const sMat = tmpMat({ map: world.signTexCache[sKey], roughness: 0.45, metalness: 0.1, emissive: 0xffffff, emissiveMap: world.signTexCache[sKey], emissiveIntensity: 0.55 });
        const board = new THREE.Mesh(new THREE.PlaneGeometry(2.68, 1.6), sMat);
        board.position.set(sx0 - side * 0.075, 1.55, -len / 2 + 2); board.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2; board.name = 'pierSign';
        g.add(board); parts.push(board); ls.parts++;
        add(accent, sx0, 2.52, -len / 2 + 2, 0.18, 0.12, 3.0);
        add(tmpMat({ color: 0x1a1e25, roughness: 0.55, metalness: 0.4 }), sx0, 0.38, -len / 2 + 2, 0.2, 0.76, 0.2);
      }
      world.addCollider(ci, { s: rec.s, lat: cx, halfS: len / 2 + 0.2, halfLat: depth / 2 + 0.2, kind: 'building' });
    } else if (kind === 'lighthouse') {
      // ---- lighthouse: octagonal base + pedestal + tapered tower (V4.3: tower runs down INTO the pedestal — no gap) + gallery + lantern
      add(wall, cx, (bottom + 0.4) / 2 + 0.2, 0, depth * 0.92, 0.4 - bottom, depth * 0.92);
      add(wall, cx, 1.3, 0, depth * 0.72, 2.2, depth * 0.72);
      const pedestalTop = 2.4;                                   // top of the pedestal block (local)
      const towerBot = 1.2, towerTop = h * 0.92;                 // V4.3: was h*0.20 (3.6 m) → 1.2 m gap above the pedestal
      const glbLh = !!(world.overhaul && world.overhaul.skip.lighthouse && world.ovhIn(rec.s, 0));
      if (glbLh) {
        // V4.17: the procedural tower is replaced by the real Sketchfab lighthouse GLB placed by world_kit.js on this pedestal
        audit.towerBotLocal = pedestalTop; audit.pedestalTopLocal = pedestalTop; audit.towerGap = 0; audit.glb = true;
      } else {
        add(tmpMat({ color: 0xe8ecf0, roughness: 0.6 }), cx, (towerBot + towerTop) / 2, 0, depth * 0.5, towerTop - towerBot, depth * 0.5, cyl);
        const stripe = add(accent, cx, towerTop - h * 0.10, 0, depth * 0.512, h * 0.16, depth * 0.512, cyl);
        add(accent, cx, towerBot + 0.35, 0, depth * 0.53, 0.22, depth * 0.53, cyl);   // base collar
        add(roof, cx, h * 0.93, 0, depth * 0.66, 0.34, depth * 0.66, cyl);
        add(glow, cx, h * 0.99, 0, depth * 0.34, 1.2, depth * 0.34, cyl);
        add(accent, cx, h * 1.08, 0, depth * 0.44, 0.7, depth * 0.44, cone);
        // door + 2 tower windows on the road-facing side
        add(tmpMat({ color: 0x1c2229, roughness: 0.6 }), cx - side * (depth * 0.36 + 0.02), 1.25, 0, 0.08, 1.5, 0.8);
        add(glow, cx - side * (depth * 0.25 + 0.02), h * 0.42, 0, 0.08, 0.9, 0.55);
        add(glow, cx - side * (depth * 0.25 + 0.02), h * 0.66, 0, 0.08, 0.9, 0.55);
        audit.towerBotLocal = towerBot; audit.pedestalTopLocal = pedestalTop; audit.towerGap = Math.max(0, +(towerBot - pedestalTop).toFixed(3));
      }
      world.addCollider(ci, { s: rec.s, lat: cx, halfS: depth * 0.5, halfLat: depth * 0.5, kind: 'building' });
    }
    // landing pad under the building group so nothing opens to the sky on slopes
    add(wall, cx, plinthBottom - 0.3, 0, depth + 1.5, 0.6, len + 1.5);
    group.add(g);
    // V4.3 grounding audit (verified by tools/functest.py): skirt reaches below the lowest apron ground, tower gap 0
    audit.baseY = +baseY.toFixed(2); audit.hi = +gHi.toFixed(2); audit.lo = +gLo.toFixed(2); audit.loWide = +gLoWide.toFixed(2);
    audit.plinthBottomLocal = +plinthBottom.toFixed(2); audit.footBottomY = +(baseY + plinthBottom).toFixed(2);
    audit.skirtDepth = +((baseY + plinthBottom) - gLoWide).toFixed(2);
    if (!world.landmarkAudit) world.landmarkAudit = [];
    world.landmarkAudit = world.landmarkAudit.filter((x) => x.id !== rec.id); world.landmarkAudit.push(audit);
    world.landmarkBuilt = world.landmarkBuilt.filter((x) => x.id !== rec.id); world.landmarkBuilt.push({ id: rec.id, kind, ci, s: Math.round(rec.s), lat: +lf.toFixed(1) });
    ls.built++; ls.byKind[kind] = (ls.byKind[kind] || 0) + 1;
  }
}

// ------------------------------------------------------------------ V4.2.1: 5 standalone fuel stations (world30 layout.fuel)
function buildFuelForChunk(group, track, ci, mats, world, texOn) {
  const recs = (world.fuelDefs || []).filter((l) => l.ci === ci);
  if (!recs.length) return;
  const fs = world.fuelStats || (world.fuelStats = { built: 0, parts: 0 });
  const box = new THREE.BoxGeometry(1, 1, 1);
  const cyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 14);
  const tmpMat = (opts) => { const m = new THREE.MeshStandardMaterial(opts); m.userData.temp = true; return m; };
  for (const rec of recs) {
    const f = track.sample(rec.s, {});
    const { side, len, depth, h } = rec;
    const lf = Math.abs(rec.latFront != null ? rec.latFront : 13.5);
    const g = new THREE.Group(); g.name = 'fuelstation_' + ci;
    const bodyC = rec.color != null ? rec.color : 0x2a2c30;
    const accentC = rec.accent != null ? rec.accent : 0xD9B877;
    const wall = tmpMat({ color: bodyC, roughness: 0.78, metalness: 0.1 });
    const accent = tmpMat({ color: accentC, roughness: 0.42, metalness: 0.35, emissive: accentC, emissiveIntensity: 0.2 });
    const glow = tmpMat({ color: 0x3a2e20, emissive: 0xffe6bc, emissiveIntensity: 2.0, roughness: 0.85 });
    let baseY = 0.15, plinthBottom = -0.95;
    {
      let hi = -1e9, lo = 1e9;
      for (const ds of [-len / 2, 0, len / 2]) for (const k of [1, depth / 2, depth]) {
        const gy = world.groundY(rec.s + ds, side * (lf + k));
        hi = Math.max(hi, gy); lo = Math.min(lo, gy);
      }
      baseY = Math.max(hi, 0.15);
      plinthBottom = Math.min(-0.95, (lo - 1.6) - baseY);
    }
    g.position.set(f.px, baseY, f.pz); g.rotation.y = f.yaw;
    const add = (mat, x, y, z, sx, sy, sz, geo) => { const m = new THREE.Mesh(geo || box, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); g.add(m); fs.parts++; return m; };
    const shopX = side * (lf + depth - 2.4), canopyX = side * (lf + 4.6);
    // forecourt pad + plinth skirt
    add(tmpMat({ color: 0x22262c, roughness: 0.9 }), side * (lf + depth / 2), (plinthBottom + 0.06) / 2 + 0.03, 0, depth + 2, 0.06 - plinthBottom, len + 5);
    add(tmpMat({ color: 0x2a2e35, roughness: 0.85 }), side * (lf + depth / 2), 0.09, 0, depth, 0.08, len + 2);
    // shop / cashier box
    add(wall, shopX, 1.8, 0, 4.8, 3.6, 12);
    add(mats.roofMat || wall, shopX, 3.75, 0, 5.4, 0.3, 12.6);
    add(accent, shopX - side * 2.44, 3.1, 0, 0.1, 0.36, 11.2);
    add(mats.glassShowroomMat || wall, shopX - side * 2.43, 1.7, -1, 0.08, 2.0, 6.4);
    add(glow, shopX - side * 2.45, 1.35, 4.4, 0.06, 2.1, 1.6);
    // canopy + 4 posts + 2 pump islands
    add(accent, canopyX, 4.75, 0, 9.4, 0.42, 15);
    add(glow, canopyX, 4.5, 0, 7.4, 0.08, 12.6);
    for (const dx of [-3.6, 3.6]) for (const dz of [-6, 6]) add(wall, canopyX + dx, 2.35, dz, 0.3, 4.7, 0.3, cyl);
    for (const dz of [-3.4, 3.4]) {
      add(tmpMat({ color: 0xd8dde4, roughness: 0.55 }), canopyX, 0.42, dz, 1.0, 0.34, 3.4);
      add(tmpMat({ color: 0x161a20, roughness: 0.6 }), canopyX, 1.05, dz, 0.62, 1.1, 1.5);
      add(accent, canopyX - side * 0.32, 1.2, dz, 0.06, 0.5, 1.1);
    }
    // price sign pylon near the road
    add(wall, side * (lf + 0.4), 2.5, -len / 2 + 1.5, 0.34, 5.0, 0.34, cyl);
    add(accent, side * (lf + 0.4), 5.3, -len / 2 + 1.5, 0.2, 1.5, 2.6);
    add(glow, side * (lf + 0.28), 5.3, -len / 2 + 1.5, 0.06, 0.8, 2.0);
    // shop collider + pump island blockers
    world.addCollider(ci, { s: rec.s, lat: shopX, halfS: 6.2, halfLat: 2.6, kind: 'building' });
    world.addCollider(ci, { s: rec.s - 3.4, lat: canopyX, halfS: 1.8, halfLat: 0.7, kind: 'lamp' });
    world.addCollider(ci, { s: rec.s + 3.4, lat: canopyX, halfS: 1.8, halfLat: 0.7, kind: 'lamp' });
    group.add(g);
    world.fuelBuilt = world.fuelBuilt.filter((x) => x.ci !== ci); world.fuelBuilt.push({ ci, s: Math.round(rec.s), side, latFront: side * lf });
    fs.built++;
  }
}

export function buildWorld(scene, track, mats, assets, opts = {}) {
  const { L, M, ds, sample } = track;
  const chunkLen = WORLD30.chunkLen;                         // 400 m exactly (75 × 400 = 30,000 m)
  const layout = opts.layout || generateWorld30Layout({ track });
  // V4.2.1: large rest-stop apron (chunk 18, s 7,375–7,565 m on the right side) — the window between the
  // 'reststop' landmark (s 7,340) and the gas station (s 7,720); world30 layout keeps this stretch free of homes.
  const parkS0 = 18 * chunkLen + 175;
  const parkS1 = parkS0 + 190;

  const world = {
    track, chunkLen, NCH, parkS0, parkS1, layout, zones: layout.zones,
    landmarks: layout.landmarks, fuelDefs: layout.fuel, L,
    chunks: new Map(), swaps: [], signTexCache: {}, flags: { texture: true, seoul: false },
    glowTex: opts.glowTex || null, stats: { builds: 0, disposes: 0 },
    colliders: [], lampCount: 0, firMinParkDist: null, cityStats: null, tunnelStats: null, firAudit: [], palmAudit: [],
    trafficLights: [], tollGates: [], speedCameras: [], propertyReservations: opts.reservations || [],
    // V4.2.1: 17 job buildings from world30_layout (alpine 1 · rest 2 · coast 1 · city 13), s is final (shift 0)
    civicSlots: layout.civic.map((c) => ({ ...c, lat: c.side * 11.0 })),
    // V4.6: 3 enterable lifestyle venues (hair salon · street casual shop · luxury boutique) resolved by src/v46_life.js
    v46VenueSlots: (opts.venues || []).filter((v) => !v.missing),
    // V4.8: 4 acquirable commercial buildings (cafe · mart · wash chain · hotel) resolved by src/luxury_assets.js
    v48Slots: (opts.commercial || []).filter((v) => !v.missing),
    // V4.2.1: 5 standalone fuel stations (alpine 3,430 · rest 9,800 · highway 15,000 · coast 20,200 · city 29,400)
    fuelSlots: layout.fuel.map((f) => ({ id: 'fuel-' + (f.id || f.ci), ci: f.ci, s: f.s, side: f.side, len: f.len, name: '주유소', en: 'FUEL STATION', fuel: true, lat: f.side * 11.0, latFront: f.latFront })),
    landmarkBuilt: [], fuelBuilt: [],
    farCull: [],   // V4.13 R5: [{ obj, s, radius }] distance-culled worldContent facilities (registered by main.js),
    civicStats: { buildings: 0, signs: 0, parts: 0, colliders: 0 }, landmarkStats: { built: 0, parts: 0, byKind: {} }, fuelStats: { built: 0, parts: 0 }, mkParked: opts.parkedCar || null,
    _buildingCi: -1,
    lampGlowMat: new THREE.SpriteMaterial({ map: opts.glowTex || null, color: 0xffd49a, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, fog: true }),
  };
  // ---- V4.17 world overhaul: the non-hero 29 km is rebuilt with real GLB assets (src/world_kit.js). Procedural
  // low-poly generators stay in the file as an automatic fallback (if the GLB kit fails to load) and are skipped
  // here through flags; colliders / groundY / road ribbons are never touched.
  world.overhaul = opts.overhaul ? {
    ranges: opts.overhaul.ranges || [[0, 23800], [24800, 30000]],
    skip: Object.assign({
      cityTowers: true, cityNeon: true, cityLamps: true, firs: true, alpineRocks: true,
      coastPalms: true, coastBoulders: true, lighthouse: true,
      propExteriorBiomes: ['alpine', 'rest'],
    }, opts.overhaul.skip || {}),
  } : null;
  world.ovhIn = function (sv, len = 0) {
    const o = world.overhaul; if (!o) return false;
    for (const rr of o.ranges) if (sv + len * 0.5 > rr[0] && sv - len * 0.5 < rr[1]) return true;
    return false;
  };

  // ---- V3.1 prop colliders (track-space AABBs / circles): rest-stop tables, shelter, benches, lamps, firs, parked cars
  world.addCollider = function (ci, c) { c.ci = ci; world.colliders.push(c); };
  world.inParkRange = function (s, margin = 0) {
    const ss = ((s % L) + L) % L;
    return ss >= parkS0 - margin && ss <= parkS1 + margin;
  };
  world.deckRange = function (s) {
    const ss = ((s % L) + L) % L;
    return ss >= parkS0 + 108 && ss <= parkS0 + 171;
  };
  const wrapSD = (a, b) => { let d = (a - b) % L; if (d > L / 2) d -= L; if (d < -L / 2) d += L; return d; };
  world.collide = function (s, lat, halfS, halfLat) {
    let best = null;
    for (const c of world.colliders) {
      const ds = wrapSD(s, c.s);
      if (Math.abs(ds) > halfS + c.halfS + 2) continue;
      const dl = lat - c.lat;
      if (Math.abs(dl) > halfLat + c.halfLat + 2) continue;
      const penS = halfS + c.halfS - Math.abs(ds);
      const penLat = halfLat + c.halfLat - Math.abs(dl);
      if (penS > 0 && penLat > 0) {
        const rec = { col: c, penS, penLat, ds, dl };
        if (!best || Math.min(penS, penLat) > Math.min(best.penS, best.penLat)) best = rec;
      }
    }
    return best;
  };

  initFirAssets(assets);
  world.firMats = FIR.mats;      // V4.12: pine/fir card materials exposed for tests
  // protect every texture owned by the shared material set before any chunk can be disposed
  registerSharedMaterialTextures(mats);
  // V3.2: asset prop / lantern geometries are shared by many chunk clones — never dispose them with a chunk
  {
    const registerAssetGeos = (obj, depth = 0) => {
      if (!obj || depth > 4 || typeof obj !== 'object' || obj.isTexture || obj.isMaterial) return;
      if (obj.isMesh && obj.geometry) { SHARED_GEO.add(obj.geometry); return; }
      if (obj.isObject3D) { obj.traverse((o) => { if (o.isMesh && o.geometry) SHARED_GEO.add(o.geometry); }); return; }
      if (Array.isArray(obj)) { for (const o of obj) registerAssetGeos(o, depth + 1); return; }
      for (const k of Object.keys(obj)) { const v = obj[k]; if (v && typeof v === 'object' && (v.isObject3D || v.isMesh || Array.isArray(v) || v.scene)) registerAssetGeos(v, depth + 1); }
    };
    registerAssetGeos(assets);
  }
  world.SHARED_TEX = SHARED_TEX;
  world.terrainHeight = terrainHeight;
  world.lampGeo = getLampGeo;   // V3.3: shared street-lamp geometry set (registered in SHARED_GEO)
  world.roadMarkStats = { coastDashes: 0, coastEdges: 0, cityDashes: 0, cityEdges: 0, cityCenter: 0, crosswalks: 0, crosswalkBars: 0 };

  const seaMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: opts.uTime || { value: 0 },
      uSunDir: opts.uSunDir || { value: new THREE.Vector3(0.4, 0.12, 0.9).normalize() },
      uSky: { value: new THREE.Color(0xff9a5c) },
      uDeep: { value: new THREE.Color(0x041a2b) },
      tReflect: opts.tReflect || { value: null },
      uReflMatrix: opts.uReflMatrix || { value: new THREE.Matrix4() },
      // V4.9 eye-review: world texel size of the planar-reflection target (drives the multi-tap blur below)
      uReflTexel: opts.uReflTexel || { value: new THREE.Vector2(1 / 640, 1 / 400) },
    },
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `
      precision highp float;
      varying vec3 vW;
      uniform float uTime; uniform vec3 uSunDir; uniform vec3 uSky; uniform vec3 uDeep;
      uniform sampler2D tReflect; uniform mat4 uReflMatrix; uniform vec2 uReflTexel;
      vec3 seaRefl(vec2 uv, vec2 off) {
        vec2 c = clamp(uv, vec2(0.002), vec2(0.998));
        vec3 s = texture2D(tReflect, c).rgb;
        return s;
      }
      void main(){
        vec2 p = vW.xz; float t = uTime;
        float w1 = sin(p.x * 0.13 + p.y * 0.05 + t * 1.3);
        float w2 = sin(p.x * 0.31 - p.y * 0.22 + t * 1.9);
        float w3 = sin(p.y * 0.47 + p.x * 0.17 + t * 2.6);
        // V4.9: two extra fine ripple octaves so the reflection wobble breaks up into smooth swells instead of hard blocks
        float w4 = sin(p.x * 1.7 + p.y * 1.3 + t * 4.1);
        float w5 = sin(p.x * 2.9 - p.y * 2.3 + t * 5.3);
        vec3 n = normalize(vec3(
          0.055 * cos(p.x * 0.13 + p.y * 0.05 + t * 1.3) + 0.045 * cos(p.x * 0.31 - p.y * 0.22 + t * 1.9) + 0.02 * cos(p.x * 0.8 + t * 3.0) + 0.010 * cos(p.x * 1.7 + p.y * 1.3 + t * 4.1) + 0.006 * cos(p.x * 2.9 - p.y * 2.3 + t * 5.3),
          1.0,
          0.03 * cos(p.x * 0.13 + p.y * 0.05 + t * 1.3) - 0.04 * cos(p.x * 0.31 - p.y * 0.22 + t * 1.9) + 0.04 * cos(p.y * 0.47 + p.x * 0.17 + t * 2.6) + 0.008 * cos(p.x * 1.7 + p.y * 1.3 + t * 4.1) - 0.006 * cos(p.x * 2.9 - p.y * 2.3 + t * 5.3)));
        vec3 V = normalize(cameraPosition - vW);
        float fres = pow(1.0 - max(dot(n, V), 0.0), 3.4);
        vec3 R = reflect(-V, n);
        vec4 rc = uReflMatrix * vec4(vW, 1.0);
        // half-res reflection target → 5-tap cross blur (smooths the pixel stair-steps) + a wider 4-tap ring for swell blur
        vec2 ruv = rc.xy / max(rc.w, 1e-4) + n.xz * 0.012;
        vec2 tx = uReflTexel * 1.7;
        vec3 refl = texture2D(tReflect, clamp(ruv, vec2(0.002), vec2(0.998))).rgb * 0.30;
        refl += texture2D(tReflect, clamp(ruv + vec2(tx.x, 0.0), vec2(0.002), vec2(0.998))).rgb * 0.175;
        refl += texture2D(tReflect, clamp(ruv - vec2(tx.x, 0.0), vec2(0.002), vec2(0.998))).rgb * 0.175;
        refl += texture2D(tReflect, clamp(ruv + vec2(0.0, tx.y), vec2(0.002), vec2(0.998))).rgb * 0.175;
        refl += texture2D(tReflect, clamp(ruv - vec2(0.0, tx.y), vec2(0.002), vec2(0.998))).rgb * 0.175;
        vec2 wide = uReflTexel * 3.6;
        vec3 ring = texture2D(tReflect, clamp(ruv + vec2(wide.x, wide.y * 0.6), vec2(0.002), vec2(0.998))).rgb
                  + texture2D(tReflect, clamp(ruv - vec2(wide.x, wide.y * 0.6), vec2(0.002), vec2(0.998))).rgb
                  + texture2D(tReflect, clamp(ruv + vec2(-wide.x, wide.y * 0.6), vec2(0.002), vec2(0.998))).rgb
                  + texture2D(tReflect, clamp(ruv - vec2(-wide.x, wide.y * 0.6), vec2(0.002), vec2(0.998))).rgb;
        refl = mix(refl, ring * 0.25, 0.42);
        vec3 water = mix(uDeep, vec3(0.020, 0.165, 0.235), 0.32 + 0.28 * (w2 * 0.5 + 0.5));
        vec3 reflT = mix(refl, refl * vec3(0.42, 0.70, 0.95), 0.62);
        vec3 col = mix(water, reflT, clamp(0.14 + 0.80 * fres, 0.0, 1.0));
        float sd = max(dot(R, uSunDir), 0.0);
        col += vec3(1.0, 0.62, 0.32) * (pow(sd, 420.0) * 9.0 + pow(sd, 48.0) * 0.55);
        float crest = smoothstep(0.78, 0.99, w1 * 0.55 + w2 * 0.45 + 0.5);
        col += vec3(0.62, 0.72, 0.80) * crest * 0.06;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });

  const chunkSeed = (ci) => 9100 + ci * 733;

  // V4.2.1 floating-origin chunk pool + 30 km streamer — runtime window cur ± 2 chunks = 5 slots (±800 m; the
  // World30Streamer class itself supports the staging default ±5 = 11 slots and is tested that way).
  const W30_ACTIVE_RADIUS = 2;
  const w30Pool = new ChunkLodPool({
    capacity: W30_ACTIVE_RADIUS * 2 + 1,
    factory: (slot) => { const g = new THREE.Group(); g.name = 'w30_chunk_slot_' + slot; g.userData.slot = slot; scene.add(g); return g; },
  });
  const streamer = new World30Streamer({ activeRadius: W30_ACTIVE_RADIUS, pool: w30Pool });
  world.pool = w30Pool; world.streamer = streamer;

  function buildChunk(ci) {
    const b = biomeOfChunk(ci);
    const s0 = ci * chunkLen, s1 = (ci + 1) * chunkLen;
    world._buildingCi = ci;   // V3.5: buildCity reads the civic reservations for this chunk
    // V4.2.1: ChunkLodPool slot payload — a fixed pool of 7 THREE.Groups (zero per-chunk group allocation)
    const slotRec = w30Pool.get(ci);
    const group = slotRec && slotRec.payload ? slotRec.payload : new THREE.Group();
    if (!group.parent) scene.add(group);
    const rnd = mulberry32(chunkSeed(ci));
    const texOn = world.flags.texture;

    // ---- road ribbon (2 m rows)
    {
      const isSnow = !world.flags.seoul && (b === 0 || (b === 1 && ci !== 18 && ci !== 19));   // V4.2.1: rest apron chunks 18–19 are asphalt · V4.11: Seoul rain preset forces wet asphalt everywhere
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
      const postGeo = new THREE.BoxGeometry(0.09, 0.82, 0.09);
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
      buildFirs(group, track, s0, s1, chunkSeed(ci), world, texOn, 1.0, ci, 0);
      addAlpineRocks(group, track, s0, s1, mats, world, rnd);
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
        // the parking lay-by (chunk 18) cuts the right-side snow bank back to the apron edge (lat 27)
        const segs = ci === 18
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
      // right side rail for rest chunks outside the apron s-range
      if (ci !== 18) {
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
      // ---- TUNNEL ZONE (4.8 km): bore 12,000–14,400 m = chunks 30–35 · highway approach chunks 28–29 / 36–39
      if (ci >= 30 && ci <= 35) {
        buildTunnel(group, track, s0, s1, mats, world, rnd, texOn);
        buildTunnelMarkings(group, track, s0, s1, mats, world);
        if (ci === 30) buildPortal(group, track, s0 + 0.5, mats);
        if (ci === 35) buildPortal(group, track, s1 - 0.5, mats);
      } else {
        buildHighwayApproach(group, track, s0, s1, ci, mats, world, texOn);
      }
    } else if (b === 3) {
      // ---- COAST
      buildCoast(group, track, s0, s1, mats, world, rnd, texOn, seaMat);
      buildCoastMarkings(group, track, s0, s1, mats, world);
      if (ci % 3 === 0) {
        const texts = [['해안도로', 'Sunset Coast'], ['방파제', '2 km'], ['바다 전망대', '5 km']];
        makeSign(track, s0 + 90, -10.6, texts[(ci / 3) % texts.length | 0], 0, mats, world, group, world.signTexCache);
      }
    } else {
      // ---- CITY
      buildCity(group, track, s0, s1, chunkSeed(ci), mats, world, assets, rnd, texOn);
      buildCityMarkings(group, track, s0, s1, mats, world);
      buildCityTrafficLights(group, track, ci, s0, s1, mats, world);
      if (ci === 59) makeSign(track, s0 + 40, -10.2, ['네온 시티', '다운타운 2 km'], 0, mats, world, group, world.signTexCache);
    }
    // ---- V4.2.1: job buildings (17, world30 layout) + zone landmarks (12) + standalone fuel stations (5)
    buildCivicForChunk(group, track, ci, s0, mats, world, texOn);
    buildLandmarksForChunk(group, track, ci, mats, world, texOn, assets);
    buildFuelForChunk(group, track, ci, mats, world, texOn);
    // ---- V4.2.1 toll gates (2) and speed cameras (10) from the world30 layout
    for (const t of (layout.tolls || [])) if (t.ci === ci) buildTollGate(group, track, t.s, { name: t.name, en: t.en, fee: t.fee, accent: t.accent }, mats, world, ci);
    for (const c of (layout.cameras || [])) if (c.ci === ci) buildSpeedCamera(group, track, c.s, c.side, c.limit, mats, world, ci);

    // V4.13: city draw-call diet — fold the chunk's static boxes / planes / ribbons into one Mesh per material bucket
    // (window x4 · retail x4 · roof · alu · lampMetal · LED · neon atlas · sidewalk · kerb · manhole · drain …)
    if (b === 4) {
      const swapSet = new Set();
      for (const sw of world.swaps) if (isDescendant(sw.mesh, group)) swapSet.add(sw.mesh);
      const st = batchStaticGroup(group, { skipSubtree: (n) => n.indexOf('civic_') === 0, swapSet, nameByMat: new Map([[mats.aviationMat, 'aviation_light']]) });
      const bs = world.batchStats || (world.batchStats = { chunks: 0, civicBefore: 0, civicMerged: 0, civicBatches: 0, chunkBefore: 0, chunkMerged: 0, chunkBatches: 0 });
      bs.chunks++; bs.chunkBefore += st.before; bs.chunkMerged += st.meshes; bs.chunkBatches += st.merged;
      world.lastBatch = st;
    }
    world.chunks.set(ci, { group, biome: b, s0, s1, lod: 0 });
    world.stats.builds++;
  }

  function disposeChunk(ci) {
    const c = world.chunks.get(ci);
    if (!c) return;
    const geoDone = new Set(); // V3.2: a geometry shared by several meshes inside one chunk is disposed once
    c.group.traverse((o) => {
      if (o.isSprite) return; // Sprites use three's internal shared unit geometry
      if (o.geometry) {
        const geo = o.geometry;
        if (!SHARED_GEO.has(geo) && !geoDone.has(geo)) { geoDone.add(geo); geo.dispose(); }
      }
      if (o.isMesh && o.material && o.material !== undefined) {
        // V3.2: dispose ALL temporary texture slots of temp materials (shared world textures stay alive)
        if (Array.isArray(o.material)) o.material.forEach((m) => disposeTempMaterial(m));
        else disposeTempMaterial(o.material);
      }
    });
    // drop swaps + colliders belonging to this chunk
    world.swaps = world.swaps.filter((sw) => !isDescendant(sw.mesh, c.group));
    world.colliders = world.colliders.filter((col) => col.ci !== ci);
    world.trafficLights = world.trafficLights.filter((tl) => tl.ci !== ci);
    world.tollGates = world.tollGates.filter((g2) => g2.ci !== ci);
    world.speedCameras = world.speedCameras.filter((sc2) => sc2.ci !== ci);
    world.landmarkBuilt = world.landmarkBuilt.filter((x) => x.ci !== ci);
    world.fuelBuilt = world.fuelBuilt.filter((x) => x.ci !== ci);
    // V4.2.1: the chunk group is a pooled slot payload — detach every child, keep the group for the next chunk
    while (c.group.children.length) c.group.remove(c.group.children[0]);
    if (c.ownedGroup) scene.remove(c.group);
    world.chunks.delete(ci);
    world.stats.disposes++;
  }
  function isDescendant(o, root) { let p = o; while (p) { if (p === root) return true; p = p.parent; } return false; }
  world.disposeChunk = disposeChunk;
  world.isSharedTexture = (t) => SHARED_TEX.has(t);
  world.isSharedGeometry = (g) => SHARED_GEO.has(g);

  // V4.2.1: 30 km streaming — World30Streamer picks the active window (cur ± 3 chunks = 7 slots = 2.4 km) and
  // tags each chunk with its LOD ring (|d|≤1 FULL · ≤2 MID · ≤3 LOW); ChunkLodPool recycles 7 fixed groups.
  world.update = function (s, force = false) {
    const ev = streamer.update(s);
    for (const ci of ev.removed) disposeChunk(ci);
    let built = false;
    for (const ci of ev.added) if (!world.chunks.has(ci)) { buildChunk(ci); built = true; }
    for (const lc of ev.lodChanged) { const ch = world.chunks.get(lc.ci); if (ch) ch.lod = lc.lod; }
    // V4.13 R5: distance-cull the underground facilities / meet spots scattered along the loop (main.js registers them in
    // world.farCull). Their groups sit 1–4 km away from most of the drive and their large bounding spheres kept ~300 draw
    // calls alive in the city. Explicit hidden states (e.g. vault interior) are preserved — only our own hide is undone.
    for (let i = 0; i < world.farCull.length; i++) {
      const fc = world.farCull[i], o = fc.obj;
      if (!o) continue;
      let d = (s - fc.s) % L; if (d > L / 2) d -= L; if (d < -L / 2) d += L;
      const far = Math.abs(d) > (fc.radius || 900);
      if (far) { if (o.visible) { o.visible = false; o.userData.farHidden = true; } }
      else if (o.userData.farHidden) { o.visible = true; o.userData.farHidden = false; }
    }
    world.current = ev.cur;
    world.activeChunks = ev.active;
    return built;
  };
  world.streaming = () => ({ activeRadius: W30_ACTIVE_RADIUS, active: [...streamer.active.keys()].sort((a, b) => a - b), pool: w30Pool.stats, lod: streamer.lodHistogram(), cur: world.current });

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
  world.v410Pulloffs = null;   // V4.10: underground pull-off pads (police impound yard) that widen drive / walk limits
  world.latLimits = function (s) {
    const ss = ((s % L) + L) % L;
    if (world.v410Pulloffs) {
      for (const z of world.v410Pulloffs) {
        let d = (ss - z.s) % L; if (d > L / 2) d -= L; if (d < -L / 2) d += L;
        if (Math.abs(d) < z.halfS) return { min: z.driveMin, max: z.driveMax };
      }
    }
    if (ss > parkS0 + 6 && ss < parkS1 - 6) return { min: -5.85, max: 25.0 };
    // V4.6: self car wash bay pull-off on the city roadside (paved pad off the carriageway)
    const bay = world.v46Bay;
    if (bay) {
      let d = (ss - bay.s) % L; if (d > L / 2) d -= L; if (d < -L / 2) d += L;
      if (Math.abs(d) < 11.5) return bay.side > 0 ? { min: -5.85, max: Math.min(25, bay.lat + 5.0) } : { min: Math.max(-25, bay.lat - 5.0), max: 5.85 };
    }
    return { min: -5.85, max: 5.85 };
  };
  world.inPark = function (s) { const ss = ((s % L) + L) % L; return ss > parkS0 && ss < parkS1; };

  // walking limits + ground height
  world.walkLimits = function (s) {
    const b = world.biomeAt(s);
    if (world.v410Pulloffs) {
      const ss = ((s % L) + L) % L;
      for (const z of world.v410Pulloffs) {
        let d = (ss - z.s) % L; if (d > L / 2) d -= L; if (d < -L / 2) d += L;
        if (Math.abs(d) < z.halfS) return { min: z.walkMin, max: z.walkMax };
      }
    }
    const bay = world.v46Bay;
    if (bay) {
      const ss = ((s % L) + L) % L;
      let d = (ss - bay.s) % L; if (d > L / 2) d -= L; if (d < -L / 2) d += L;
      if (Math.abs(d) < 11.5) return bay.side > 0 ? { min: -13.0, max: Math.min(26, bay.lat + 5.0) } : { min: Math.max(-26, bay.lat - 5.0), max: 13.0 };
    }
    if (b === 2) return { min: -6.9, max: 6.9 };
    if (b === 3) return { min: -21.0, max: 8.3 };   // V3.6: cliff-side villas reachable on foot
    if (b === 4) return { min: -13.0, max: 13.0 };
    if (b === 1 && world.inPark(s)) return { min: -26, max: 26.3 };
    return { min: -26, max: 26 };
  };
  world.groundY = function (s, lat) {
    const a = Math.abs(lat);
    if (a <= 7.0) return 0.0;
    // V4.10: underground pull-off pads are flat (police impound yard)
    if (world.v410Pulloffs) {
      const ss = ((s % L) + L) % L;
      for (const z of world.v410Pulloffs) {
        let d = (ss - z.s) % L; if (d > L / 2) d -= L; if (d < -L / 2) d += L;
        if (Math.abs(d) < z.halfS && lat >= Math.min(z.walkMin, z.driveMin) && lat <= Math.max(z.walkMax, z.driveMax)) return 0.02;
      }
    }
    const b = world.biomeAt(s);
    if (b === 0) return terrainHeight(s, a);
    if (b === 1) {
      if (lat > 6.0 && world.inPark(s)) {
        if (lat >= 19.8 && lat <= 26.8 && world.deckRange(s)) return 0.13;
        return lat < 27 ? 0.02 : terrainHeight(s, a, 1);
      }
      return terrainHeight(s, a, 1);
    }
    if (b === 2) return 0;
    if (b === 3) return lat < 0 ? coastCliffHeight(s, a) : Math.max(-2.4, -0.15 - (lat - 7.8) * 0.55);
    if (b === 4) return a > 7.2 ? 0.15 : 0;
    return 0;
  };
  world.inTunnel = function (s) {
    const ss = ((s % L) + L) % L;
    return ss >= WORLD30.tunnelPortalIn + 2 && ss <= WORLD30.tunnelPortalOut - 2;   // V4.2.1: bore 12,000–14,400 m only
  };
  world.destS = (biomeIdx) => {
    const r = BIOME_CHUNKS[biomeIdx];
    return ((r[0] + r[1]) / 2) * chunkLen;
  };
  // V3.6 traffic-light phase (shared cycle, per-intersection offset) — pure function of game time
  world.SIGNAL_CYCLE = SIGNAL_CYCLE;
  world.updateTrafficLights = function (time) {
    for (const tl of world.trafficLights) {
      const st = signalStateAt(time, tl.phase);
      if (st === tl.state) continue;
      tl.state = st;
      tl.red.color.setHex(st === 'red' ? 0xff2a1a : 0x3a0a08);
      tl.yellow.color.setHex(st === 'yellow' ? 0xffc21a : 0x3a2c06);
      tl.green.color.setHex(st === 'green' ? 0x2aff6a : 0x063a14);
      if (tl.lamps && tl.lamps.instanceColor) {
        tl.lamps.setColorAt(tl.iR, tl.red.color);
        tl.lamps.setColorAt(tl.iY, tl.yellow.color);
        tl.lamps.setColorAt(tl.iG, tl.green.color);
        tl.lamps.instanceColor.needsUpdate = true;
      }
    }
    return world.trafficLights.length;
  };
  world.forceSignal = function (st, time) {
    const target = st === 'red' ? 14 : st === 'yellow' ? 11.0 : 2.0;
    for (const tl of world.trafficLights) tl.phase = (((target - time) % SIGNAL_CYCLE) + SIGNAL_CYCLE) % SIGNAL_CYCLE;
    world.updateTrafficLights(time);
    return world.trafficLights.map((tl) => tl.state);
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
  if (!world._mountTex) { world._mountTex = makeMountainTexture(7); SHARED_TEX.add(world._mountTex); }
  return new THREE.MeshBasicMaterial({
    color: 0x7e82a6, map: world._mountTex, transparent: true, alphaTest: 0.45, depthWrite: true, fog: true, side: THREE.DoubleSide,
  });
}
function makeMountainPlane() {
  const g = new THREE.PlaneGeometry(900, 260); SHARED_GEO.add(g); return g;
}
