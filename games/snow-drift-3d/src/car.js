// Vehicles (V3).
//  • Player: CC BY 4.0 "2018 Porsche 911 Carrera GTS" GLB (de-branded, see ASSETS_LICENSE.md)
//    + original Gold Alpine emblem (hood / rear tailgate / steering-wheel hub), curved LED tail lamps
//    hugging the rear housing, 3D steering wheel pivot, digital cluster, cabin ambient light,
//    custom plate, 3 wing variants and the full 13-category garage tuning hook (applyGarage).
//  • Traffic: Kenney Car Kit CC0 sedan/SUV/taxi/van/hatch GLBs + Cesium truck & milk van.
import * as THREE from 'three';
import { makeCarbonTexture, makeGlowTexture, drawPlate, makePlateTexture, makeMirrorGradientTexture, makeGrilleTexture, mulberry32 } from './textures.js';
import {
  findOpt, PAINTS, CALIPERS, WHEELS, WINGS, TINTS, DRLS, SUSPENSIONS, CAMBERS, AMBIENTS,
} from './config.js';

export const CAR_LENGTH = 4.42;
let wheelRadius = 0.345;

const MAT_KEY = {
  'carpaint': 'paint', 'carbon': 'carbon', 'glass': 'glass',
  'car_porsche_carrera_911Default1': 'detail', 'under': 'trim', 'calipers': 'caliper',
  'tyre': 'tyre', 'phong8': 'rim', 'phong6': 'trim',
};

// De-branding: drop the modelled "PORSCHE" / "911 Carrera GTS" lettering + small side trim badges
function stripRearBadges(mesh, body) {
  const geo = mesh.geometry, pos = geo.attributes.position, index = geo.index;
  if (!pos || !index) return 0;
  const inv = new THREE.Matrix4().copy(body.matrixWorld).invert();
  const toCar = new THREE.Matrix4().multiplyMatrices(inv, mesh.matrixWorld);
  const v = new THREE.Vector3();
  const nTri = index.count / 3;
  const keyOf = (i) => { v.fromBufferAttribute(pos, i); return Math.round(v.x * 1e4) + ',' + Math.round(v.y * 1e4) + ',' + Math.round(v.z * 1e4); };
  const parent = new Map();
  const find = (a) => { let r = a; while (parent.get(r) !== r) r = parent.get(r); while (parent.get(a) !== r) { const nx = parent.get(a); parent.set(a, r); a = nx; } return r; };
  const uni = (a, b) => { const ra = find(a), rb = find(b); if (ra !== rb) parent.set(ra, rb); };
  const triKey = new Array(nTri);
  for (let t = 0; t < nTri; t++) {
    const ka = keyOf(index.getX(t * 3)), kb = keyOf(index.getX(t * 3 + 1)), kc = keyOf(index.getX(t * 3 + 2));
    triKey[t] = ka;
    for (const k of [ka, kb, kc]) if (!parent.has(k)) parent.set(k, k);
    uni(ka, kb); uni(kb, kc);
  }
  const comps = new Map();
  for (let t = 0; t < nTri; t++) {
    const rk = find(triKey[t]);
    let rec = comps.get(rk);
    if (!rec) { rec = { min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9] }; comps.set(rk, rec); }
    for (let k = 0; k < 3; k++) {
      v.fromBufferAttribute(pos, index.getX(t * 3 + k)).applyMatrix4(toCar);
      rec.min[0] = Math.min(rec.min[0], v.x); rec.max[0] = Math.max(rec.max[0], v.x);
      rec.min[1] = Math.min(rec.min[1], v.y); rec.max[1] = Math.max(rec.max[1], v.y);
      rec.min[2] = Math.min(rec.min[2], v.z); rec.max[2] = Math.max(rec.max[2], v.z);
    }
  }
  const isBadge = (r) => {
    if (r.max[0] < 0.50 && r.min[0] > -0.50 && r.min[1] > 0.50 && r.max[1] < 0.84 && r.min[2] > 1.76 && r.max[2] < 2.24) return true;
    const dx = r.max[0] - r.min[0], dy = r.max[1] - r.min[1], dz = r.max[2] - r.min[2];
    if (Math.max(dx, dy, dz) < 0.26 && Math.min(Math.abs(r.min[0]), Math.abs(r.max[0])) > 0.70 && r.min[1] > 0.18 && r.max[1] < 0.50 && r.min[2] > -1.0 && r.max[2] < 1.0) return true;
    return false;
  };
  const keep = [];
  for (let t = 0; t < nTri; t++) {
    if (isBadge(comps.get(find(triKey[t])))) continue;
    keep.push(index.getX(t * 3), index.getX(t * 3 + 1), index.getX(t * 3 + 2));
  }
  geo.setIndex(keep);
  geo.index.needsUpdate = true;
  return nTri - keep.length / 3;
}

const Z_AXIS = new THREE.Vector3(0, 0, 1);

// V3.4 GT3 wing endplates: a slim 14 mm carbon plate (10 mm extrusion + 2 mm bevels on both faces) with
// beveled edges and a swept/taped profile — the tall vertical rear edge tapers down toward a sharp, low
// front leading edge, instead of the V3.3 30 mm box slab that read as chunky in the rear close-up.
const WING_ENDPLATE_THICK = 0.010;
const WING_ENDPLATE_BEVEL = 0.002;
function makeWingEndplateGeo() {
  const z0 = -0.225, z1 = 0.230;      // front → rear along the car
  const y0 = -0.095, y1 = 0.100;       // lower / upper edge (20 cm tall plate)
  const s = new THREE.Shape();
  s.moveTo(z0 + 0.055, y0);            // front-bottom chamfer
  s.lineTo(z1, y0);                    // straight bottom edge → rear-bottom corner
  s.lineTo(z1, y1);                    // tall vertical rear edge
  s.lineTo(z1 - 0.065, y1);            // short flat rear top
  s.lineTo(z0 + 0.012, y1 - 0.072);    // swept top → leading edge (aerofoil drop, ~4.1° slope)
  s.lineTo(z0, y0 + 0.052);            // sharp front leading edge
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {
    depth: WING_ENDPLATE_THICK, bevelEnabled: true, bevelThickness: WING_ENDPLATE_BEVEL,
    bevelSize: 0.0022, bevelSegments: 1, curveSegments: 1,
  });
  g.rotateY(-Math.PI / 2);             // shape X → car Z (depth), extrusion → car X (thickness)
  g.translate(WING_ENDPLATE_THICK / 2, 0, 0);  // centre the 14 mm plate on x = 0
  g.computeBoundingBox(); g.computeBoundingSphere();
  return g;
}

export function makePlayerCar(gltf, assets) {
  const car = new THREE.Group();
  const body = new THREE.Group();     // suspension lean / pitch + height
  car.add(body);

  const root = gltf.scene.clone(true);   // V3.3: clone so the 911 rig can be rebuilt after switching to another car
  root.updateMatrixWorld(true);
  const bb0 = new THREE.Box3().setFromObject(root);
  const sz0 = bb0.getSize(new THREE.Vector3());
  const S = CAR_LENGTH / sz0.z;

  const modelRoot = new THREE.Group();
  modelRoot.rotation.y = Math.PI;
  modelRoot.scale.setScalar(S);
  modelRoot.position.y = -bb0.min.y * S + 0.004;
  body.add(modelRoot);

  const orig = {};
  root.traverse((o) => { if (o.isMesh && o.material && !(o.material.name in orig)) orig[o.material.name] = o.material; });
  // V3.3: cache the bounding box of the untouched model for rebuilds (stripRearBadges mutates shared geometry once)

  // ---- wheel pivots: steerPivot (yaw + camber) → spinPivot (axle X) → glTF wheel meshes
  const wheelDefs = [['fl', 'wheelFL', true], ['fr', 'wheelFR', true], ['rl', 'wheelBR', false], ['rr', 'wheelBL', false]];
  const wheels = {};
  for (const [key, frag, isFront] of wheelDefs) {
    const group = [];
    root.traverse((o) => { if (o.isMesh && o.name.includes(frag)) group.push(o); });
    const tyre = group.find((m) => m.name.includes('tire')) || group[0];
    const tb = new THREE.Box3().setFromObject(tyre);
    const c = tb.getCenter(new THREE.Vector3());
    const rWorld = tb.getSize(new THREE.Vector3()).y * 0.5 * S;
    wheelRadius = rWorld;
    const steer = new THREE.Group(); steer.position.copy(c); root.add(steer);
    const spin = new THREE.Group(); steer.add(spin);
    for (const m of group) { if (m.name.includes('caliper')) steer.attach(m); else spin.attach(m); }
    wheels[key] = { pivot: steer, mesh: spin, isFront, radius: rWorld };
  }
  modelRoot.add(root);
  car.updateMatrixWorld(true);

  // PBR materials
  const carbonTex = makeCarbonTexture();
  const M = {}, T = {};
  M.paint = new THREE.MeshPhysicalMaterial({ color: 0xb00d14, metalness: 0.74, roughness: 0.22, clearcoat: 1.0, clearcoatRoughness: 0.03, envMapIntensity: 1.35 });
  M.carbon = new THREE.MeshPhysicalMaterial({ color: 0x2b2e34, metalness: 0.45, roughness: 0.34, map: carbonTex, clearcoat: 0.9, clearcoatRoughness: 0.06, envMapIntensity: 1.2 });
  M.glass = new THREE.MeshPhysicalMaterial({ color: 0x0a1018, metalness: 0.92, roughness: 0.04, clearcoat: 1.0, clearcoatRoughness: 0.02, envMapIntensity: 1.9, transparent: true, opacity: 0.34, depthWrite: false, side: THREE.DoubleSide });
  M.detail = new THREE.MeshStandardMaterial({ map: orig['car_porsche_carrera_911Default1'] ? orig['car_porsche_carrera_911Default1'].map : null, color: 0xffffff, roughness: 0.46, metalness: 0.35, envMapIntensity: 0.9 });
  M.trim = new THREE.MeshStandardMaterial({ color: 0x0c0d10, metalness: 0.25, roughness: 0.62 });
  M.head = new THREE.MeshStandardMaterial({ color: 0xd8dcea, emissive: 0xfff0d0, emissiveIntensity: 4.0, roughness: 0.1, metalness: 0.2 });
  M.tail = new THREE.MeshStandardMaterial({ color: 0x2a0303, emissive: 0xff1208, emissiveIntensity: 5.6, roughness: 0.25, metalness: 0.1, side: THREE.DoubleSide });
  M.signal = new THREE.MeshStandardMaterial({ color: 0x2a1602, emissive: 0xff8a1a, emissiveIntensity: 1.4, roughness: 0.3 });
  M.rim = new THREE.MeshStandardMaterial({ color: 0xc8ccd2, metalness: 0.92, roughness: 0.24, envMapIntensity: 1.4 });
  M.caliper = new THREE.MeshStandardMaterial({ color: 0xc41a1a, metalness: 0.4, roughness: 0.38 });
  M.tyre = new THREE.MeshStandardMaterial({ map: orig['tyre'] ? orig['tyre'].map : null, color: 0x8f9298, roughness: 0.88, metalness: 0.0 });

  const L = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });
  T.paint = L(0xd4281f); T.carbon = L(0x3c3e44); T.glass = L(0x2c3d54); T.trim = L(0x1b1c20);
  T.detail = L(0x2a2c31); T.head = L(0xf4f0dc, { emissive: 0x554422 }); T.tail = L(0xd23a2e); T.signal = L(0xd08a2e);
  T.rim = L(0x3a3c40); T.caliper = L(0xc41a1a); T.tyre = L(0x1b1c20);

  const swapList = [];
  const lampCandidates = [];
  let tris = 0, strippedTris = 0;
  const BADGE_RE = /_Untitled_017_/;
  const STOCK_WING_RE = /_Untitled_(082|149|132)_/;
  let plateOrig = null;
  const stockDuck = [];
  root.traverse((o) => {
    if (!o.isMesh) return;
    if (o.material.name.includes('Default1')) strippedTris += stripRearBadges(o, body);
    if (BADGE_RE.test(o.name)) { o.visible = false; return; }
    if (STOCK_WING_RE.test(o.name)) { o.userData.stockWing = true; stockDuck.push(o); }
    const key = MAT_KEY[o.material.name] || 'detail';
    o.userData.matKey = key;
    o.material = M[key];
    o.castShadow = true;
    o.receiveShadow = key !== 'glass' && key !== 'tail';
    swapList.push({ mesh: o, key });
    if (!o.userData.stockWing && (key === 'paint' || key === 'detail')) lampCandidates.push(o);
    if (/licenseplate/.test(o.name)) plateOrig = o;
    const g = o.geometry;
    tris += (g.index ? g.index.count : g.attributes.position.count) / 3;
  });
  function setPBR(on) { for (const s of swapList) s.mesh.material = on ? M[s.key] : T[s.key]; }

  // ---- GT3-style carbon rear wing (added to the 911 coupe for the GT3 silhouette)
  const wingGt3 = new THREE.Group();
  {
    const wMat = M.carbon;
    for (const sx of [-1, 1]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.30, 0.16), wMat);
      strut.position.set(sx * 0.52, 0.99, 1.66); strut.rotation.x = 0.18; strut.castShadow = true; wingGt3.add(strut);
      const endp = new THREE.Mesh(makeWingEndplateGeo(), wMat);
      endp.name = sx < 0 ? 'gt3_endplate_L' : 'gt3_endplate_R';
      endp.position.set(sx * 0.86, 1.17, 1.70); endp.rotation.x = -0.14; endp.castShadow = true;
      endp.userData.wingEndplate = { thickness: WING_ENDPLATE_THICK + 2 * WING_ENDPLATE_BEVEL, bevel: WING_ENDPLATE_BEVEL };
      wingGt3.add(endp);
    }
    const plane = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.045, 0.36), wMat);
    plane.position.set(0, 1.16, 1.71); plane.rotation.x = -0.14; plane.castShadow = true; wingGt3.add(plane);
    const gurney = new THREE.Mesh(new THREE.BoxGeometry(1.70, 0.035, 0.03), wMat);
    gurney.position.set(0, 1.17, 1.885); gurney.rotation.x = -0.14; wingGt3.add(gurney);
    wingGt3.traverse((o) => { if (o.isMesh) { swapList.push({ mesh: o, key: 'carbon' }); } });
    body.add(wingGt3);
  }
  // stock ducktail spoiler (carpaint mesh 082 + detail meshes 149/132)
  const stockDuckMeshes = stockDuck;

  // ---- headlights / beams anchored to real lamp position
  const hc = new THREE.Vector3(0, 0.69, -1.94);
  const spotL = [];
  for (const sx of [-0.58, 0.58]) {
    const sp = new THREE.SpotLight(0xffe9c4, 0, 90, 0.36, 0.8, 1.6);
    sp.position.set(sx, hc.y, hc.z);
    sp.target.position.set(sx * 1.5, 0.0, -22);
    car.add(sp); car.add(sp.target);
    spotL.push(sp);
  }
  const BEAM_LEN = 26;
  const beamGeo = new THREE.ConeGeometry(1.95, BEAM_LEN, 24, 1, true);
  beamGeo.rotateX(Math.PI / 2);
  beamGeo.translate(0, 0, -BEAM_LEN / 2);
  const beamMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uOpacity: { value: 1.0 }, uColor: { value: new THREE.Color(0xffe2b0) } },
    vertexShader: `
      varying float vT; varying vec3 vN; varying vec3 vV;
      void main() {
        vT = clamp(-position.z / ${BEAM_LEN.toFixed(1)}, 0.0, 1.0);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform float uOpacity; uniform vec3 uColor;
      varying float vT; varying vec3 vN; varying vec3 vV;
      void main() {
        float face = abs(dot(normalize(vN), normalize(vV)));
        float a = pow(1.0 - vT, 2.2) * (0.12 + 0.88 * face) * uOpacity * 0.5;
        gl_FragColor = vec4(uColor * a, a);
      }`,
  });
  const beams = new THREE.Group();
  for (const sx of [-0.58, 0.58]) {
    const b = new THREE.Mesh(beamGeo, beamMat);
    b.position.set(sx, hc.y - 0.02, hc.z - 0.14);
    b.rotation.x = 0.035;
    b.layers.set(1); b.renderOrder = 5;
    beams.add(b);
  }
  const headSprites = [];
  {
    const glowTex = makeGlowTexture('rgba(255,246,225,1)', 'rgba(255,190,110,0.35)');
    for (const sx of [-0.60, 0.60]) {
      const mat = new THREE.SpriteMaterial({ map: glowTex, color: 0xfff0d8, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
      const sp = new THREE.Sprite(mat); sp.scale.set(0.95, 0.72, 1);
      sp.position.set(sx, hc.y + 0.03, hc.z - 0.16);
      sp.layers.set(1);
      beams.add(sp); headSprites.push(sp);
    }
  }
  car.add(beams);

  // ---- curved LED tail lamps hugging the real tail-lamp housing / rear body surface
  const tailParts = [];
  {
    const rc = new THREE.Raycaster();
    const dirBack = new THREE.Vector3(0, 0, -1);
    const zAt = (x, y) => {
      rc.set(new THREE.Vector3(x, y, 5.0), dirBack);
      const hits = rc.intersectObjects(lampCandidates, false);
      for (const h of hits) {
        const k = h.object.userData.matKey;
        if (k === 'paint' || k === 'detail') return { z: h.point.z, n: h.face ? h.face.normal.clone().transformDirection(h.object.matrixWorld).normalize() : new THREE.Vector3(0, 0, 1) };
      }
      return { z: 1.9, n: new THREE.Vector3(0, 0, 1) };
    };
    const buildBar = (x0, x1, y, halfH, segs) => {
      const pos = new Float32Array((segs + 1) * 2 * 3), uv = new Float32Array((segs + 1) * 2 * 2), idx = [];
      for (let i = 0; i <= segs; i++) {
        const x = x0 + (x1 - x0) * (i / segs);
        const { z, n } = zAt(x, y);
        const off = 0.008;
        const k = i * 2;
        pos[k * 3] = x; pos[k * 3 + 1] = y + halfH; pos[k * 3 + 2] = z + n.z * off + 0.004;
        pos[k * 3 + 3] = x; pos[k * 3 + 4] = y - halfH; pos[k * 3 + 5] = z + n.z * off + 0.004 - 0.004;
        uv[k * 2] = i / segs; uv[k * 2 + 1] = 1; uv[k * 2 + 2] = i / segs; uv[k * 2 + 3] = 0;
      }
      for (let i = 0; i < segs; i++) { const a = i * 2, b = a + 1, c = a + 2, d = a + 3; idx.push(a, b, c, b, d, c); }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      g.setIndex(idx); g.computeVertexNormals();
      const m = new THREE.Mesh(g, M.tail);
      body.add(m); swapList.push({ mesh: m, key: 'tail' }); tailParts.push(m);
      return m;
    };
    buildBar(-0.74, -0.30, 0.752, 0.024, 16);
    buildBar(0.30, 0.74, 0.752, 0.024, 16);
    buildBar(-0.29, 0.29, 0.752, 0.009, 10);
  }

  // ---- V3.1 turn-signal blinkers: amber lenses over the outer ends of the LED tail bars
  const blinkerMats = {
    L: new THREE.MeshStandardMaterial({ color: 0xffb24a, emissive: 0xff8a12, emissiveIntensity: 0, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }),
    R: new THREE.MeshStandardMaterial({ color: 0xffb24a, emissive: 0xff8a12, emissiveIntensity: 0, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }),
  };
  const blinkerMeshes = [];
  {
    const rc = new THREE.Raycaster();
    const dirBack = new THREE.Vector3(0, 0, -1);
    const zAt = (x, y) => {
      rc.set(new THREE.Vector3(x, y, 5.0), dirBack);
      const hits = rc.intersectObjects(lampCandidates, false);
      for (const h of hits) { const k = h.object.userData.matKey; if (k === 'paint' || k === 'detail') return h.point.z; }
      return 1.9;
    };
    const mk = (side, x0, x1, y, halfH) => {
      const segs = 5, pos = new Float32Array((segs + 1) * 2 * 3), idx = [];
      for (let i = 0; i <= segs; i++) {
        const x = x0 + (x1 - x0) * (i / segs), z = zAt(x, y) + 0.020;
        const k = i * 2;
        pos[k * 3] = x; pos[k * 3 + 1] = y + halfH; pos[k * 3 + 2] = z;
        pos[k * 3 + 3] = x; pos[k * 3 + 4] = y - halfH; pos[k * 3 + 5] = z;
      }
      for (let i = 0; i < segs; i++) { const a = i * 2, b = a + 1, c = a + 2, d = a + 3; idx.push(a, b, c, b, d, c); }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setIndex(idx); g.computeVertexNormals();
      const m = new THREE.Mesh(g, blinkerMats[side]);
      m.renderOrder = 3; m.name = 'blinker_' + side;
      body.add(m); blinkerMeshes.push(m);
    };
    mk('L', -0.735, -0.565, 0.752, 0.015);
    mk('R', 0.565, 0.735, 0.752, 0.015);
  }

  // ---- V3.1 engine bay cover + intake slats under the rear glass (matt carbon — closes the see-through gap)
  const engineCover = new THREE.Group();
  {
    const ecMat = new THREE.MeshPhysicalMaterial({ color: 0x0b0c0f, metalness: 0.4, roughness: 0.46, map: carbonTex, clearcoat: 0.4, clearcoatRoughness: 0.35, envMapIntensity: 0.75 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.03, 0.46), ecMat);
    base.position.set(0, 0.858, 1.26); base.rotation.x = -0.10; engineCover.add(base);
    for (let i = 0; i < 9; i++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.026, 0.058), ecMat);
      slat.position.set(0, 0.948 - i * 0.0075, 1.06 + i * 0.053);
      slat.rotation.x = 0.52; engineCover.add(slat);
    }
    for (const sx of [-0.51, 0.51]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.48), ecMat);
      rail.position.set(sx, 0.905, 1.27); rail.rotation.x = -0.11; engineCover.add(rail);
    }
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.12, 0.045), ecMat);
    back.position.set(0, 0.925, 1.498); engineCover.add(back);
    const lip = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.045, 0.05), ecMat);
    lip.position.set(0, 0.905, 1.035); engineCover.add(lip);
    engineCover.name = 'engine_cover';
    engineCover.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; swapList.push({ mesh: o, key: 'carbon' }); } });
    body.add(engineCover);
  }

  // ---- V3.3 rear engine bay closure: a curved mesh grille panel that FOLLOWS the 911 rear-deck contour
  // (probed body top line: y≈0.99 at z=1.52 → 0.80 at z=1.99, slight lateral crown) instead of V3.2's flat
  // box raised at y=0.945 with a tall vertical lip at z=1.95 that stuck out past the tail silhouette.
  // The deck is one curved ribbon mesh (no boxy step), side rails run flush along its edges, and the rear
  // lip / side walls / lower baffle are tucked INSIDE the body so the bright inner chassis parts stay hidden
  // from every angle while the rear reads as a clean 911 fastback surface.
  const rearGrille = new THREE.Group();
  {
    const grilleTex = makeGrilleTexture();
    grilleTex.repeat.set(2, 1.0);
    const grilleMat = new THREE.MeshStandardMaterial({ map: grilleTex, color: 0x3a3f47, roughness: 0.46, metalness: 0.55, envMapIntensity: 0.7, side: THREE.DoubleSide });
    const baffleMat = new THREE.MeshStandardMaterial({ color: 0x07080b, roughness: 0.78, metalness: 0.22, envMapIntensity: 0.25, side: THREE.DoubleSide });
    const DZ0 = 1.655, DZ1 = 2.012, HW0 = 0.42;
    const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    // probed body top line: hump rear edge 0.985 @1.655 → 0.888 @1.84 (third brake light) → 0.800 @2.012 (tail edge)
    const baseY = (z) => { const d = z - DZ0; return 0.985 - 0.5498 * d + 0.0605 * d * d; };
    const halfW = (z) => HW0 + 0.06 * sstep(1.72, 1.88, z);
    const deckY = (x, z) => baseY(z) + 0.010 * (1 - (x / halfW(z)) * (x / halfW(z)));
    // curved mesh grille deck: 14 rows along z × 9 columns across x, hugging the body top contour
    {
      const rows = 14, cols = 9;
      const pos = new Float32Array(rows * cols * 3), uv = new Float32Array(rows * cols * 2), idx = [];
      for (let r = 0; r < rows; r++) {
        const z = DZ0 + (DZ1 - DZ0) * (r / (rows - 1));
        const hw = halfW(z);
        for (let c = 0; c < cols; c++) {
          const x = -hw + (2 * hw) * (c / (cols - 1));
          const k = r * cols + c;
          pos[k * 3] = x; pos[k * 3 + 1] = deckY(x, z) + 0.004; pos[k * 3 + 2] = z;
          uv[k * 2] = c / (cols - 1); uv[k * 2 + 1] = r / (rows - 1);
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
      const deck = new THREE.Mesh(g, grilleMat);
      deck.name = 'rear_grille_deck'; rearGrille.add(deck);
    }
    // flush dark edge rails following the deck slope (contain the grille between the fenders)
    const slope = Math.atan((baseY(DZ0) - baseY(DZ1)) / (DZ1 - DZ0));
    const railLen = Math.hypot(DZ1 - DZ0, baseY(DZ0) - baseY(DZ1));
    for (const sx of [-(HW0 + 0.06 - 0.012), HW0 + 0.06 - 0.012]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.024, railLen * 0.72), baffleMat);
      rail.position.set(sx, baseY((DZ0 + DZ1) / 2 + 0.06) + 0.002, (DZ0 + DZ1) / 2 + 0.06);
      rail.rotation.x = slope * 0.94; rearGrille.add(rail);
    }
    // rear lip panel tucked just under the deck's rear edge, inside the tail skin (never protrudes past the body)
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.90, 0.05, 0.022), grilleMat);
    panel.position.set(0, baseY(DZ1) - 0.028, DZ1 - 0.005); panel.name = 'rear_grille_panel'; rearGrille.add(panel);
    // front wall closing the gap between the engine cover back panel and the deck front edge
    const front = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.15, 0.03), baffleMat);
    front.position.set(0, 0.905, DZ0 + 0.005); rearGrille.add(front);
    // sloped side skirts hanging from the deck edges down into the bay (close oblique side views)
    for (const sx of [-1, 1]) {
      const rows = 10, pos = new Float32Array(rows * 2 * 3), idx = [];
      for (let r = 0; r < rows; r++) {
        const z = DZ0 + 0.03 + (DZ1 - DZ0 - 0.04) * (r / (rows - 1));
        const x = sx * (halfW(z) - 0.004), k = r * 2;
        pos[k * 3] = x; pos[k * 3 + 1] = baseY(z) + 0.002; pos[k * 3 + 2] = z;
        pos[k * 3 + 3] = x; pos[k * 3 + 4] = 0.70; pos[k * 3 + 5] = z;
      }
      for (let r = 0; r < rows - 1; r++) { const a = r * 2, b = a + 1, c = a + 2, d = a + 3; idx.push(a, b, c, b, d, c); }
      const sg = new THREE.BufferGeometry();
      sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      sg.setIndex(idx); sg.computeVertexNormals();
      rearGrille.add(new THREE.Mesh(sg, baffleMat));
    }
    // lower baffle floor under the tray
    const floor = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.03, 0.40), baffleMat);
    floor.position.set(0, 0.740, 1.815); floor.name = 'rear_lower_baffle'; rearGrille.add(floor);
    rearGrille.name = 'rear_grille_baffle';
    rearGrille.userData.contour = { z0: DZ0, z1: DZ1, halfW0: HW0, y0: +baseY(DZ0).toFixed(3), y1: +baseY(DZ1).toFixed(3), deckY: (x, z) => +deckY(x, z).toFixed(4) };
    rearGrille.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
    body.add(rearGrille);
  }

  const brakeLight = new THREE.PointLight(0xff2418, 0, 16, 2);
  brakeLight.position.set(0, 0.752, 2.5);
  car.add(brakeLight);

  // ---- emblems (Gold Alpine shield): hood nose, rear tailgate, steering wheel hub
  const emblemMat = new THREE.MeshStandardMaterial({
    map: assets.emblem, alphaTest: 0.4, metalness: 0.88, metalnessMap: assets.emblemMetal, roughness: 0.28,
    emissive: 0xffd88a, emissiveMap: assets.emblem, emissiveIntensity: 0.22, envMapIntensity: 1.6,
  });
  const emblemMeshes = [];
  {
    const rc = new THREE.Raycaster();
    const hitSurface = (origin, dir, want) => {
      rc.set(origin, dir);
      const hits = rc.intersectObjects(lampCandidates, false);
      for (const h of hits) if (h.object.userData.matKey === want && h.face) {
        return { p: h.point.clone(), n: h.face.normal.clone().transformDirection(h.object.matrixWorld).normalize() };
      }
      return null;
    };
    const addEmblem = (w, h, p, n, parent, extra) => {
      const geo = new THREE.PlaneGeometry(w, h);
      const mesh = new THREE.Mesh(geo, emblemMat);
      mesh.position.copy(p); mesh.quaternion.setFromUnitVectors(Z_AXIS, n.clone().normalize());
      if (extra) { mesh.position.copy(extra.p); mesh.quaternion.copy(extra.q); }
      mesh.castShadow = false; mesh.receiveShadow = false;
      parent.add(mesh); emblemMeshes.push(mesh);
      return mesh;
    };
    // 1) hood nose crest
    let h1 = hitSurface(new THREE.Vector3(0, 1.6, -1.80), new THREE.Vector3(0, -1, 0), 'paint');
    if (!h1) h1 = { p: new THREE.Vector3(0, 0.727, -1.80), n: new THREE.Vector3(0, 0.93, -0.36).normalize() };
    addEmblem(0.128, 0.136, h1.p.clone().addScaledVector(h1.n, 0.008), h1.n, body);
    // 2) rear tailgate centre badge (between lamp strip and plate)
    let h2 = hitSurface(new THREE.Vector3(0, 0.655, 4.5), new THREE.Vector3(0, 0, -1), 'paint');
    if (!h2) h2 = { p: new THREE.Vector3(0, 0.655, 2.212), n: new THREE.Vector3(0, 0.34, 0.94).normalize() };
    addEmblem(0.092, 0.098, h2.p.clone().addScaledVector(h2.n, 0.008), h2.n, body);
  }

  // ---- 3D steering wheel pivot + hub emblem
  body.updateMatrixWorld(true);
  const swMeshes = [];
  root.traverse((o) => { if (o.isMesh && /steering_wheel/.test(o.name)) swMeshes.push(o); });
  const steerAxis = new THREE.Vector3(0, 0.30, 0.954).normalize();
  let steerCenter = new THREE.Vector3(-0.326, 0.813, -0.232);
  {
    const v = new THREE.Vector3(); const c = new THREE.Vector3(); let cnt = 0;
    for (const m of swMeshes) {
      const pos = m.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld); c.add(v); cnt++; }
    }
    if (cnt) steerCenter.copy(c.multiplyScalar(1 / cnt));
  }
  const steerPivot = new THREE.Group();
  steerPivot.position.copy(steerCenter);
  body.add(steerPivot);
  body.updateMatrixWorld(true);
  for (const m of swMeshes) { steerPivot.attach(m); m.castShadow = false; }
  // hub emblem (rotates with the wheel)
  {
    const geo = new THREE.PlaneGeometry(0.074, 0.079);
    const hub = new THREE.Mesh(geo, emblemMat);
    hub.position.copy(steerAxis).multiplyScalar(0.047);
    hub.quaternion.setFromUnitVectors(Z_AXIS, steerAxis);
    steerPivot.add(hub); emblemMeshes.push(hub);
  }

  // ---- interior: digital cluster, rear-view mirror, ambient light + strips
  const clusterCanvas = document.createElement('canvas');
  clusterCanvas.width = 512; clusterCanvas.height = 160;
  const clusterTex = new THREE.CanvasTexture(clusterCanvas);
  clusterTex.colorSpace = THREE.SRGBColorSpace; clusterTex.anisotropy = 4;
  const clusterMat = new THREE.MeshBasicMaterial({ map: clusterTex, transparent: true, depthWrite: false });
  const clusterPivot = new THREE.Object3D();
  clusterPivot.position.set(-0.326, 0.888, -0.395);
  clusterPivot.quaternion.setFromUnitVectors(Z_AXIS, new THREE.Vector3(0, 0.34, 0.94).normalize());
  body.add(clusterPivot);
  {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.30, 0.094), clusterMat);
    m.renderOrder = 12; clusterPivot.add(m);
  }
  const mirrorPivot = new THREE.Object3D();
  mirrorPivot.position.set(0.03, 1.175, -0.46);
  mirrorPivot.quaternion.setFromUnitVectors(Z_AXIS, new THREE.Vector3(0, 0.22, 0.975).normalize());
  body.add(mirrorPivot);
  const mirrorGradient = makeMirrorGradientTexture();
  const mirrorStaticMat = new THREE.MeshStandardMaterial({ map: mirrorGradient, color: 0x9fb2c8, metalness: 0.4, roughness: 0.07, envMapIntensity: 0.9 });
  const mirrorRTMat = new THREE.MeshBasicMaterial({ color: 0xb9c4d2 });
  let mirrorMode = 'gradient';
  let mirrorGlass = null;
  {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.334, 0.104, 0.022), M.trim);
    frame.position.z = -0.012; mirrorPivot.add(frame);
    const rim = new THREE.Mesh(new THREE.BoxGeometry(0.315, 0.087, 0.008), new THREE.MeshStandardMaterial({ color: 0x16191e, roughness: 0.6, metalness: 0.4 }));
    rim.position.z = -0.0015; mirrorPivot.add(rim);
    mirrorGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.295, 0.074), mirrorStaticMat);
    mirrorGlass.position.z = 0.0035; mirrorGlass.name = 'rear_view_mirror';
    mirrorPivot.add(mirrorGlass);
    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.11, 0.025), M.trim);
    stalk.position.set(0, 0.085, -0.015); mirrorPivot.add(stalk);
    // dark glass tint coat (subtle translucent gradient layer over the reflection)
    const tintMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.295, 0.074), new THREE.MeshBasicMaterial({ color: 0x0b141e, transparent: true, opacity: 0.22, depthWrite: false }));
    tintMesh.position.z = 0.0045; mirrorPivot.add(tintMesh);
  }
  function setMirrorTexture(tex) {
    if (tex) {
      mirrorRTMat.map = tex; mirrorRTMat.needsUpdate = true;
      if (mirrorGlass.material !== mirrorRTMat) mirrorGlass.material = mirrorRTMat;
      mirrorMode = 'rt';
    } else {
      if (mirrorGlass.material !== mirrorStaticMat) mirrorGlass.material = mirrorStaticMat;
      mirrorMode = 'gradient';
    }
  }
  const ambientLight = new THREE.PointLight(0xff2438, 1.5, 2.6, 2.0);
  ambientLight.position.set(-0.10, 0.99, 0.04);
  body.add(ambientLight);
  const ambientStrips = [];
  for (const sx of [-0.55, 0.55]) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xff2438 });
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.016, 0.86), mat);
    strip.position.set(sx, 0.675, 0.06);
    body.add(strip); ambientStrips.push(mat);
    // footwell glow strips
    const mat2 = new THREE.MeshBasicMaterial({ color: 0xff2438 });
    const s2 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.014, 0.02), mat2);
    s2.position.set(sx * 0.7, 0.5, -0.29);
    body.add(s2); ambientStrips.push(mat2);
  }

  // ---- custom licence plate (own plane, original GLB plate mesh hidden)
  if (plateOrig) plateOrig.visible = false;
  const plateCanvas = document.createElement('canvas');
  plateCanvas.width = 512; plateCanvas.height = 116;
  const plateTex = new THREE.CanvasTexture(plateCanvas);
  plateTex.colorSpace = THREE.SRGBColorSpace; plateTex.anisotropy = 8;
  const plateMat = new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.42, metalness: 0.1, emissive: 0xffffff, emissiveMap: plateTex, emissiveIntensity: 0.22 });
  const plateMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.492, 0.122), plateMat);
  {
    const n = new THREE.Vector3(0, 0.17, 0.985).normalize();
    plateMesh.position.set(0, 0.519, 2.194).addScaledVector(n, 0.006);
    plateMesh.quaternion.setFromUnitVectors(Z_AXIS, n);
    body.add(plateMesh);
  }
  function setPlate(text) {
    drawPlate(plateCanvas, text);
    plateTex.needsUpdate = true;
  }

  // ---- exhaust tips (backfire flames origin)
  const exhaustTips = [new THREE.Vector3(-0.325, 0.325, 2.16), new THREE.Vector3(0.325, 0.325, 2.16)];

  // ---- brake / light control
  let brakeState = 0;
  let pbrOn = true;
  function setBrake(on, pbr = true) {
    brakeState = on ? 1 : 0;
    if (pbr) {
      M.tail.emissiveIntensity = on ? 15.0 : 5.6;
      brakeLight.intensity = on ? 14 : 0;
    } else {
      T.tail.color.setHex(on ? 0xff3a2a : 0xd23a2e);
      brakeLight.intensity = 0;
    }
  }
  function setPBRAll(on) {
    pbrOn = on;
    setPBR(on);
    M.tail.emissiveIntensity = on ? (brakeState ? 15.0 : 5.6) : 1;
    M.head.emissiveIntensity = on ? 4.0 : 0.6;
    M.signal.emissiveIntensity = on ? 1.4 : 0;
    brakeLight.intensity = on && brakeState ? 14 : 0;
  }
  setPBRAll(true);

  function updateWheels(dv, steerAngle) {
    for (const k of ['fl', 'fr']) wheels[k].pivot.rotation.y = steerAngle;
    for (const k of ['fl', 'fr', 'rl', 'rr']) {
      const w = wheels[k];
      w.mesh.rotation.x += dv / (w.radius || wheelRadius);
    }
  }

  // ---- garage tuning setters (all real)
  let cabinGlassMul = 1.0;
  let tintOpacity = 0.34;
  function applyTint() { M.glass.opacity = Math.max(0.03, tintOpacity * cabinGlassMul); }

  const garageSetters = {
    paint(v) { const o = findOpt(PAINTS, v); M.paint.color.setHex(o.hex); T.paint.color.setHex(o.hex); },
    caliper(v) { const o = findOpt(CALIPERS, v); M.caliper.color.setHex(o.hex); T.caliper.color.setHex(o.hex); },
    wheel(v) { const o = findOpt(WHEELS, v); M.rim.color.setHex(o.hex); M.rim.roughness = o.rough; M.rim.metalness = o.metal; T.rim.color.setHex(o.hex); },
    wing(v) {
      const id = findOpt(WINGS, v).id;
      wingGt3.visible = id === 'gt3';
      for (const o of stockDuckMeshes) o.visible = id === 'ducktail';
    },
    tint(v) { tintOpacity = findOpt(TINTS, v).opacity; applyTint(); },
    drl(v) {
      const o = findOpt(DRLS, v);
      M.head.emissive.setHex(o.hex); M.head.color.setHex(o.hex); T.head.color.setHex(o.hex);
      beamMat.uniforms.uColor.value.setHex(o.hex);
      for (const s of spotL) s.color.setHex(o.hex);
      for (const sp of headSprites) sp.material.color.setHex(o.glow);
    },
    plate(v) { setPlate(v); },
    suspension(v) { body.position.y = findOpt(SUSPENSIONS, v).y; },
    camber(v) {
      const a = findOpt(CAMBERS, v).angle;
      for (const k of ['fl', 'fr', 'rl', 'rr']) { wheels[k].pivot.rotation.order = 'YXZ'; wheels[k].pivot.rotation.z = (k === 'fl' || k === 'rl' ? -1 : 1) * a; }
    },
    exhaust() { /* main.js reads exhaust mode for sound + flames */ },
    engine() { /* main.js reads engine map for torque / shift cut */ },
    tires() { /* main.js reads tire grip */ },
    ambient(v) {
      const o = findOpt(AMBIENTS, v);
      ambientLight.color.setHex(o.hex);
      for (const m of ambientStrips) m.color.setHex(o.hex);
      clusterAccent = '#' + o.hex.toString(16).padStart(6, '0');
    },
  };
  let clusterAccent = '#ff2438';
  let clusterLast = '';
  function applyGarage(g) {
    for (const k of Object.keys(garageSetters)) if (g[k] !== undefined) garageSetters[k](g[k]);
  }
  function setCockpitGlass(on) { cabinGlassMul = on ? 0.32 : 1.0; applyTint(); }

  // ---- digital cluster canvas (V3.1: clean 3-row grid — zero text overlap)
  let clusterBoxes = [];
  function roundRectC(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function drawCluster(info) {
    const w = clusterCanvas.width, h = clusterCanvas.height, ctx = clusterCanvas.getContext('2d');
    ctx.clearRect(0, 0, w, h);
    // bezel
    ctx.fillStyle = 'rgba(4,6,10,0.93)';
    roundRectC(ctx, 2, 2, w - 4, h - 4, 22); ctx.fill();
    ctx.strokeStyle = clusterAccent; ctx.lineWidth = 4; ctx.globalAlpha = 0.85;
    roundRectC(ctx, 6, 6, w - 12, h - 12, 18); ctx.stroke();
    ctx.globalAlpha = 1;
    const boxes = [];
    const put = (label, text, x, y, font, color, align) => {
      ctx.font = font; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle';
      ctx.fillText(text, x, y);
      const fs = parseInt((font.match(/(\d+)px/) || [0, 20])[1], 10);
      const m = ctx.measureText(text);
      const asc = m.actualBoundingBoxAscent || fs * 0.72, desc = m.actualBoundingBoxDescent || fs * 0.18;
      const ww = m.width;
      const bx = align === 'center' ? x - ww / 2 : align === 'right' ? x - ww : x;
      boxes.push({ label, text, bx: +bx.toFixed(1), by: +(y - asc).toFixed(1), bw: +ww.toFixed(1), bh: +(asc + desc).toFixed(1) });
    };
    // Layout is kept inside the wheel-opening window (dash brow + steering-wheel rim hide canvas y<60).
    // ROW 1 — single centred status line: AUTO/MANUAL · current biome
    const modeLine = (info.mode || 'MANUAL') + (info.sub ? ' · ' + info.sub : '');
    put('mode', modeLine, w / 2, 72, '800 14px "Inter", "Noto Sans KR", sans-serif', 'rgba(235,242,255,0.9)', 'center');
    // ROW 2 — large speed readout + km/h
    put('speed', String(info.kmh || 0), w / 2 + 26, 107, '900 40px "Inter", sans-serif', '#ffffff', 'right');
    put('unit', 'km/h', w / 2 + 32, 115, '700 14px "Inter", sans-serif', 'rgba(230,238,250,0.74)', 'left');
    // ROW 3 — gear (left, inside the wide lower opening) + segmented RPM bar
    const gl = String(info.gearLabel || 'D');
    const gearTxt = info.gearLabel === 'D' ? `${gl}${info.gear || 1}` : gl;
    put('gear', gearTxt, w - 26, 137, '900 22px "Inter", sans-serif', clusterAccent, 'right');
    const barX = 106, barY = 128, barW = 334, barH = 14;
    ctx.fillStyle = 'rgba(255,255,255,0.10)'; roundRectC(ctx, barX, barY, barW, barH, 6); ctx.fill();
    const rpmN = Math.max(0, Math.min(1, info.rpm));
    const segs = 22, segW = barW / segs;
    for (let i = 0; i < segs; i++) {
      if (i / segs >= rpmN) break;
      const col = i / segs > 0.86 ? '#ff3b30' : i / segs > 0.72 ? '#ffb020' : '#e8ecf4';
      ctx.fillStyle = col; roundRectC(ctx, barX + i * segW + 1, barY + 1, segW - 2, barH - 2, 3); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1.5; roundRectC(ctx, barX, barY, barW, barH, 6); ctx.stroke();
    // row divider
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.fillRect(100, 118, w - 124, 1.5);
    clusterBoxes = boxes;
    clusterTex.needsUpdate = true;
  }
  function updateCluster(info) {
    const key = info.gearLabel + '|' + info.gear + '|' + info.kmh + '|' + Math.round(info.rpm * 40) + '|' + info.mode + '|' + info.sub;
    if (key === clusterLast) return;
    clusterLast = key;
    drawCluster(info);
  }

  // wheels ride on the road (detached from the leaning/suspension body)
  car.updateMatrixWorld(true);
  for (const k of ['fl', 'fr', 'rl', 'rr']) { car.attach(wheels[k].pivot); }
  car.updateMatrixWorld(true);

  function setBlinkers(leftOn, rightOn) {
    blinkerMats.L.opacity = leftOn ? 1 : 0; blinkerMats.L.emissiveIntensity = leftOn ? 6.5 : 0;
    blinkerMats.R.opacity = rightOn ? 1 : 0; blinkerMats.R.emissiveIntensity = rightOn ? 6.5 : 0;
  }
  return {
    group: car, body, wheels, beams, beamMat, spotL, headSprites, brakeLight, tailParts, M, T,
    steerPivot, steerAxis, emblemMeshes, emblemMat, wingGt3, stockDuckMeshes,
    engineCover, rearGrille, blinkerMats, blinkerMeshes, setBlinkers,
    mirrorGlass, mirrorStaticMat, mirrorRTMat, setMirrorTexture, getMirrorMode: () => mirrorMode,
    clusterBoxes: () => clusterBoxes,
    ducktailVisible: () => stockDuckMeshes.some((m) => m.visible),
    clusterMat, clusterCanvas, mirrorPivot, ambientLight, ambientStrips,
    plateMesh, plateCanvas, setPlate, exhaustTips,
    setBrake, setPBRAll, updateWheels, applyGarage, garageSetters, setCockpitGlass, updateCluster,
    getBodyMaterialType() { const s = swapList.find((x) => x.key === 'paint'); return s ? s.mesh.material.type : ''; },
    // V3.3 unified camera rig / collision extents (same fields as the generic vinish cars)
    cameraRig: { cockpit: new THREE.Vector3(-0.326, 1.035, 0.25), hood: new THREE.Vector3(0.0, 1.045, -1.16), cockpitPitch: -0.115, hoodPitch: -0.095,
      mirrorPos: new THREE.Vector3(0, 1.27, 1.52), mirrorLook: new THREE.Vector3(0, 0.72, 26) },
    halfExtents: { collideS: 2.15, collideLat: 0.92, trafficS: 2.25, trafficLat: 1.95 },
    brakeLightMax: 14,
    spec: { id: '911', name: '911 Carrera GTS', len: CAR_LENGTH, width: 1.85, is911: true },
    stats: {
      tris: Math.round(tris), meshes: swapList.length, glb: true, wheelRadius, debrandedTris: strippedTris,
      emblems: emblemMeshes.length, tailLampBars: tailParts.length, steeringWheelMeshes: swMeshes.length,
      engineSlats: 9, blinkers: blinkerMeshes.length, engineCoverKids: engineCover.children.length, rearGrilleKids: rearGrille.children.length,
      steerCenter: steerCenter.toArray().map((x) => +x.toFixed(3)),
    },
  };
}

// ====================================================================== V3.3 GENERIC VINISH PLAYER CAR
// Builds a full player rig (same API surface as the 911 above) from any vinish.dev realistic car GLB
// (CC BY 4.0 — full interior, separate Wheel_FL/FR/RL/RR + Steering_Wheel nodes, front toward +Z).
// Used for the 4 traffic GLBs already in the bundle AND the 8 extra lazy-loaded cars in assets/cars/.
export function makeVinishPlayerCar(gltf, spec, assets) {
  const car = new THREE.Group();
  const body = new THREE.Group(); car.add(body);
  const src = gltf.scene;
  src.updateMatrixWorld(true);
  const bb0 = new THREE.Box3().setFromObject(src);
  const size0 = bb0.getSize(new THREE.Vector3());
  const center0 = bb0.getCenter(new THREE.Vector3());
  const s = spec.len / size0.z;
  const inner = new THREE.Group();
  inner.rotation.y = Math.PI; inner.scale.setScalar(s);
  inner.position.y = -bb0.min.y * s + 0.004;
  const offset = new THREE.Group(); offset.position.set(-center0.x, 0, -center0.z);
  const clone = src.clone(true);
  offset.add(clone); inner.add(offset); body.add(inner);
  car.updateMatrixWorld(true);
  const height = size0.y * s, halfLen = spec.len / 2, halfWidth = Math.min(spec.width, size0.x * s) / 2;

  // ---- pick the main body-paint material: (1) Paint_* with the most triangles (vinish: keeps two-tone accents),
  // (2) 'body *' non-black/non-dark material (rgsdev), (3) the largest opaque non-special material (colormap cars).
  const paintTris = {}, bodyTris = {}, largestTris = {};
  clone.traverse((o) => {
    if (!o.isMesh) return;
    const nm = (o.material && o.material.name) || '';
    const g = o.geometry; const n = (g.index ? g.index.count : g.attributes.position.count) / 3;
    if (/^Paint/i.test(nm)) paintTris[nm] = (paintTris[nm] || 0) + n;
    if (/^body/i.test(nm)) bodyTris[nm] = (bodyTris[nm] || 0) + n;
    const special = /glass|window|tyre|tire|tread|sidewall|alloy|wheels?$|caliper|chrome|disc|seat|under|chassis|exhaust|plate|screenshot|screen|head.?light|rear.?light|lens|led|flasher|amber|mirror|plate_|pedal|trim/i.test(nm);
    if (!special) largestTris[nm] = (largestTris[nm] || 0) + n;
  });
  let mainPaint = '';
  for (const nm of Object.keys(paintTris)) if (!mainPaint || paintTris[nm] > paintTris[mainPaint]) mainPaint = nm;
  let paintMode = 'physical';
  if (!mainPaint) {
    let best = '', bestN = 0;
    for (const nm of Object.keys(bodyTris)) {
      if (/black|dark/i.test(nm)) continue;
      if (bodyTris[nm] > bestN) { best = nm; bestN = bodyTris[nm]; }
    }
    if (!best) for (const nm of Object.keys(bodyTris)) if (bodyTris[nm] > bestN) { best = nm; bestN = bodyTris[nm]; }
    if (best) { mainPaint = best; paintMode = 'physical'; }
  }
  if (!mainPaint) {
    let best = '', bestN = 0;
    for (const nm of Object.keys(largestTris)) if (largestTris[nm] > bestN) { best = nm; bestN = largestTris[nm]; }
    mainPaint = best; paintMode = 'tint';   // single colormap/palette material: paint = colour tint over the baked texture
  }

  // ---- materials (cloned per car; garage setters mutate these)
  const M = {};
  M.paint = new THREE.MeshPhysicalMaterial({ color: 0xb00d14, metalness: 0.70, roughness: 0.24, clearcoat: 1.0, clearcoatRoughness: 0.04, envMapIntensity: 1.3 });
  M.caliper = new THREE.MeshStandardMaterial({ color: 0xc41a1a, metalness: 0.4, roughness: 0.38 });
  M.rim = new THREE.MeshStandardMaterial({ color: 0xc8ccd2, metalness: 0.92, roughness: 0.24, envMapIntensity: 1.4 });
  const matCache = new Map();
  const glassMats = [], tailMats = [], headMats = [], amberMats = [];
  const swapList = [];
  const origList = [];
  let tris = 0, meshCount = 0;
  let glassBase = null;
  clone.traverse((o) => {
    if (!o.isMesh) return;
    meshCount++;
    const g = o.geometry;
    tris += (g.index ? g.index.count : g.attributes.position.count) / 3;
    const om = o.material; const nm = (om && om.name) || 'mat';
    o.castShadow = true; o.receiveShadow = true;
    if (nm === 'Steering_Wheel') o.receiveShadow = false;
    let m;
    if (/^Paint/i.test(nm) || nm === mainPaint) {
      if (nm === mainPaint) {
        if (paintMode === 'tint') { m = om.clone(); m.color = new THREE.Color(0xffffff); M.paint = m; M.paintTint = true; }
        else m = M.paint;
        o.userData.paintMain = true;
      } else { m = om.clone(); m.envMapIntensity = 1.0; }
    } else if (/^Glass/i.test(nm) || /glass|window/i.test(nm)) {
      m = om.clone(); m.color.setHex(0x070b10); m.opacity = 0.34; m.transparent = true; m.depthWrite = false; m.roughness = 0.05; m.metalness = 0.55; m.envMapIntensity = 1.6;
      glassMats.push(m); if (!glassBase || nm === 'Glass') { glassBase = m; }
    } else if (/^Caliper/i.test(nm)) {
      m = M.caliper;
    } else if (/^Alloy/i.test(nm) || /^wheels?$/i.test(nm)) {
      m = M.rim;
    } else if (/^(Tyre|Tread_|Sidewall|Tyre_Block|Tyre_White|tires?|tyres?)/i.test(nm)) {
      m = om.clone(); m.color.multiplyScalar(0.72); m.roughness = Math.max(0.7, m.roughness || 0.8);
    } else if (/^(Lens_Red|Lamp_RedDark|LED_Red)$/i.test(nm) || /rear.?light/i.test(nm)) {
      m = om.clone(); m.color.setHex(0x330404); m.emissive = new THREE.Color(0xff1408); m.emissiveIntensity = 2.2; m.toneMapped = true;
      tailMats.push(m);
    } else if (/^(LED|Projector|Lens)$/i.test(nm) || /head.?light/i.test(nm)) {
      m = om.clone(); m.color.setHex(0xd8dcea); m.emissive = new THREE.Color(0xfff0d0); m.emissiveIntensity = 2.4; m.roughness = 0.15;
      headMats.push(m);
    } else if (/^Lamp_Amber$|flasher/i.test(nm)) {
      m = om.clone(); m.color.setHex(0x3a1f04); m.emissive = new THREE.Color(0xff8a1a); m.emissiveIntensity = 0.9;
      amberMats.push(m);
    } else {
      if (matCache.has(nm)) m = matCache.get(nm); else { m = om.clone(); matCache.set(nm, m); }
    }
    o.material = m;
    swapList.push({ mesh: o, pbr: m, lam: null, orig: m });
    origList.push({ mesh: o, mat: m });
  });
  M.glass = glassBase || new THREE.MeshPhysicalMaterial({ color: 0x0a1018, transparent: true, opacity: 0.34 });
  M.tail = tailMats[0] || new THREE.MeshStandardMaterial({ color: 0x2a0303, emissive: 0xff1208, emissiveIntensity: 2.0 });
  M.head = headMats[0] || new THREE.MeshStandardMaterial({ color: 0xd8dcea, emissive: 0xfff0d0, emissiveIntensity: 2.4 });
  M.signal = amberMats[0] || new THREE.MeshStandardMaterial({ color: 0x2a1602, emissive: 0xff8a1a, emissiveIntensity: 1.0 });
  const lambertOf = (m) => {
    const T = new THREE.MeshLambertMaterial({ color: m.color ? m.color.clone() : 0xffffff, map: m.map || null, transparent: !!m.transparent, opacity: m.opacity !== undefined ? m.opacity : 1, side: m.side, alphaTest: m.alphaTest || 0 });
    if (m.emissive) { T.emissive = m.emissive.clone(); T.emissiveIntensity = m.emissiveIntensity || 1; }
    return T;
  };

  // ---- wheels: Wheel_FL/FR/RL/RR (vinish) or name-matched wheel/tire nodes (Kenney 'wheel-front-left',
  // rgsdev 'Sedan_wheel_front_left', RedCar 'FrontLeftTire') → steer pivot (on car, stays on the road) → spin pivot
  const wheelDefs = [['fl', 'Wheel_FL', true], ['fr', 'Wheel_FR', true], ['rl', 'Wheel_RL', false], ['rr', 'Wheel_RR', false]];
  const WANT = { fl: ['frontleft', 'fl'], fr: ['frontright', 'fr'], rl: ['rearleft', 'backleft', 'rl', 'bl'], rr: ['rearright', 'backright', 'rr', 'br'] };
  const findWheelNode = (key) => {
    let found = null;
    clone.traverse((o) => {
      if (found || !o.isObject3D) return;
      const n = (o.name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      if (!/(wheel|tire|tyre)/.test(n)) return;
      if (WANT[key].some((w) => n.includes(w))) found = o;
    });
    return found;
  };
  const wheels = {};
  let wheelRadius = 0.34;
  car.updateMatrixWorld(true);
  for (const [key, nodeName, isFront] of wheelDefs) {
    const wn = clone.getObjectByName(nodeName) || findWheelNode(key);
    if (!wn) continue;
    const wb = new THREE.Box3().setFromObject(wn);
    const c = wb.getCenter(new THREE.Vector3());
    const rad = Math.max(0.18, Math.min(0.75, (wb.max.y - wb.min.y) * 0.5));
    wheelRadius = rad;
    const pivot = new THREE.Group(); pivot.position.copy(c); car.add(pivot);
    const spin = new THREE.Group(); pivot.add(spin);
    car.updateMatrixWorld(true);
    spin.attach(wn);
    wheels[key] = { pivot, mesh: spin, isFront, radius: rad };
  }
  for (const k of ['fl', 'fr', 'rl', 'rr']) {
    if (wheels[k]) continue;
    const pivot = new THREE.Group(); pivot.position.set((k === 'fl' || k === 'rl' ? -halfWidth + 0.15 : halfWidth - 0.15), wheelRadius, k === 'fl' || k === 'fr' ? -halfLen + 0.75 : halfLen - 0.75);
    car.add(pivot); wheels[k] = { pivot, mesh: new THREE.Group(), isFront: k === 'fl' || k === 'fr', radius: wheelRadius };
  }
  // spare wheel stays on the body; hide it on the player car so it never turns with the wheels
  const spare = clone.getObjectByName('Spare_Wheel'); if (spare) spare.visible = true;

  // ---- steering wheel pivot + axis (garage/auto steering turns the real model steering wheel)
  car.updateMatrixWorld(true);
  let steerCenter = new THREE.Vector3(-spec.width * 0.30, height * 0.64, -spec.len * 0.06);
  let steerAxis = new THREE.Vector3(0, 0.30, 0.954).normalize();
  const swNode = clone.getObjectByName('Steering_Wheel');
  if (swNode) {
    const sb = new THREE.Box3().setFromObject(swNode);
    steerCenter = sb.getCenter(new THREE.Vector3());
    const wq = new THREE.Quaternion(); swNode.getWorldQuaternion(wq);
    steerAxis = new THREE.Vector3(0, 0, 1).applyQuaternion(wq).normalize();
  }
  const steerPivot = new THREE.Group(); steerPivot.position.copy(steerCenter); body.add(steerPivot);
  body.updateMatrixWorld(true);
  if (swNode) { steerPivot.attach(swNode); swNode.castShadow = false; }

  // ---- exterior lights: spot lights, volumetric cones, lens sprites, red brake glow
  const hc = new THREE.Vector3(0, height * 0.62, -halfLen + 0.02);
  const spotL = [];
  for (const sx of [-1, 1]) {
    const sp = new THREE.SpotLight(0xffe9c4, 0, 90, 0.36, 0.8, 1.6);
    sp.position.set(sx * halfWidth * 0.62, hc.y, hc.z);
    sp.target.position.set(sx * halfWidth * 0.9, 0.0, -22);
    car.add(sp); car.add(sp.target); spotL.push(sp);
  }
  const BEAM_LEN = 26;
  const beamGeo = new THREE.ConeGeometry(1.95, BEAM_LEN, 24, 1, true);
  beamGeo.rotateX(Math.PI / 2); beamGeo.translate(0, 0, -BEAM_LEN / 2);
  const beamMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uOpacity: { value: 1.0 }, uColor: { value: new THREE.Color(0xffe2b0) } },
    vertexShader: `varying float vT; varying vec3 vN; varying vec3 vV;
      void main(){ vT = clamp(-position.z / ${BEAM_LEN.toFixed(1)}, 0.0, 1.0); vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uOpacity; uniform vec3 uColor; varying float vT; varying vec3 vN; varying vec3 vV;
      void main(){ float face = abs(dot(normalize(vN), normalize(vV))); float a = pow(1.0 - vT, 2.2) * (0.12 + 0.88 * face) * uOpacity * 0.5; gl_FragColor = vec4(uColor * a, a); }`,
  });
  const beams = new THREE.Group();
  for (const sx of [-1, 1]) {
    const b = new THREE.Mesh(beamGeo, beamMat);
    b.position.set(sx * halfWidth * 0.62, hc.y, hc.z - 0.10); b.rotation.x = 0.035;
    b.layers.set(1); b.renderOrder = 5; beams.add(b);
  }
  const headSprites = [];
  {
    const glowTex = makeGlowTexture('rgba(255,246,225,1)', 'rgba(255,190,110,0.35)');
    for (const sx of [-1, 1]) {
      const mat = new THREE.SpriteMaterial({ map: glowTex, color: 0xfff0d8, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
      const sp = new THREE.Sprite(mat); sp.scale.set(0.95, 0.72, 1);
      sp.position.set(sx * halfWidth * 0.62, hc.y + 0.02, hc.z - 0.05); sp.layers.set(1);
      beams.add(sp); headSprites.push(sp);
    }
  }
  car.add(beams);
  // V3.6: brake glow tuned down for the realistic vinish cars so the rear bloom no longer washes out the plate
  const BRAKE_GLOW = 3.6, BRAKE_EMISSIVE = { on: 4.6, off: 1.6 };
  const brakeLight = new THREE.PointLight(0xff2418, 0, 16, 2);
  brakeLight.position.set(0, height * 0.34, halfLen + 0.62); car.add(brakeLight);

  // ---- amber blinkers (rear corners, same material contract as the 911: opacity + emissiveIntensity)
  const blinkerMats = {
    L: new THREE.MeshStandardMaterial({ color: 0xffb24a, emissive: 0xff8a12, emissiveIntensity: 0, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }),
    R: new THREE.MeshStandardMaterial({ color: 0xffb24a, emissive: 0xff8a12, emissiveIntensity: 0, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }),
  };
  const blinkerMeshes = [];
  for (const sx of [-1, 1]) {
    const geo = new THREE.PlaneGeometry(0.17, 0.035);
    const m = new THREE.Mesh(geo, blinkerMats[sx < 0 ? 'L' : 'R']);
    m.position.set(sx * halfWidth * 0.72, height * 0.52, halfLen - 0.02); m.renderOrder = 3;
    body.add(m); blinkerMeshes.push(m);
  }
  function setBlinkers(leftOn, rightOn) {
    blinkerMats.L.opacity = leftOn ? 1 : 0; blinkerMats.L.emissiveIntensity = leftOn ? 6.5 : 0;
    blinkerMats.R.opacity = rightOn ? 1 : 0; blinkerMats.R.emissiveIntensity = rightOn ? 6.5 : 0;
  }

  // ---- custom licence plate: hide the GLB 'Plate' material meshes, draw ours at the rear plate position
  const plateCanvas = document.createElement('canvas'); plateCanvas.width = 512; plateCanvas.height = 116;
  const plateTex = new THREE.CanvasTexture(plateCanvas); plateTex.colorSpace = THREE.SRGBColorSpace; plateTex.anisotropy = 8;
  const plateMat = new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.42, metalness: 0.1, emissive: 0xffffff, emissiveMap: plateTex, emissiveIntensity: 0.22 });
  const plateMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.492, 0.122), plateMat);
  {
    let pz = halfLen + 0.008, py = height * 0.40;
    const pb = new THREE.Box3(); let found = false;
    clone.traverse((o) => {
      if (!o.isMesh || !o.material || o.material.name !== 'Plate') return;
      o.visible = false; found = true;
      o.geometry.computeBoundingBox(); pb.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld));
    });
    if (found) { const c = pb.getCenter(new THREE.Vector3()); if (c.z > 0) { pz = c.z + 0.014; py = c.y; } }
    const n = new THREE.Vector3(0, 0.08, 0.997).normalize();
    plateMesh.position.set(0, py, pz); plateMesh.quaternion.setFromUnitVectors(Z_AXIS, n);
    body.add(plateMesh);
  }
  function setPlate(text) { drawPlate(plateCanvas, text); plateTex.needsUpdate = true; }

  // ---- exhaust tips (backfire flame origins) from the model's Exhaust material at the rear
  const exhaustTips = [];
  {
    const eb = [];
    clone.traverse((o) => {
      if (o.isMesh && o.material && o.material.name === 'Exhaust') {
        o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld); const c = b.getCenter(new THREE.Vector3());
        if (c.z > halfLen * 0.6) eb.push(c);
      }
    });
    eb.sort((a, b) => b.z - a.z);
    for (const c of eb.slice(0, 2)) exhaustTips.push(new THREE.Vector3(c.x, Math.max(0.2, c.y), c.z + 0.02));
    if (!exhaustTips.length) { exhaustTips.push(new THREE.Vector3(-0.28, 0.3, halfLen - 0.02), new THREE.Vector3(0.28, 0.3, halfLen - 0.02)); }
    if (exhaustTips.length === 1) exhaustTips.push(exhaustTips[0].clone().setX(-exhaustTips[0].x || 0.28));
  }

  // ---- interior: digital cluster (over the model dash), ambient light + strips, rear-view mirror
  const clusterCanvas = document.createElement('canvas'); clusterCanvas.width = 512; clusterCanvas.height = 160;
  const clusterTex = new THREE.CanvasTexture(clusterCanvas); clusterTex.colorSpace = THREE.SRGBColorSpace; clusterTex.anisotropy = 4;
  const clusterMat = new THREE.MeshBasicMaterial({ map: clusterTex, transparent: true, depthWrite: false, depthTest: false });
  const clusterPivot = new THREE.Object3D();
  clusterPivot.position.set(steerCenter.x, steerCenter.y + 0.085, steerCenter.z - 0.165);
  clusterPivot.quaternion.setFromUnitVectors(Z_AXIS, new THREE.Vector3(0, 0.34, 0.94).normalize());
  body.add(clusterPivot);
  { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.30, 0.094), clusterMat); m.renderOrder = 14; clusterPivot.add(m); }
  const mirrorPivot = new THREE.Object3D();
  const eyeBase = new THREE.Vector3(steerCenter.x, Math.min(height - 0.12, Math.max(0.78, steerCenter.y + 0.24)), steerCenter.z + 0.46);
  mirrorPivot.position.set(0, Math.min(height - 0.08, eyeBase.y + 0.20), Math.max(-halfLen * 0.35, eyeBase.z - 0.70));
  mirrorPivot.quaternion.setFromUnitVectors(Z_AXIS, new THREE.Vector3(0, 0.22, 0.975).normalize());
  body.add(mirrorPivot);
  const mirrorStaticMat = new THREE.MeshStandardMaterial({ map: makeMirrorGradientTexture(), color: 0x9fb2c8, metalness: 0.4, roughness: 0.07, envMapIntensity: 0.9 });
  const mirrorRTMat = new THREE.MeshBasicMaterial({ color: 0xb9c4d2 });
  let mirrorMode = 'gradient';
  let mirrorGlass = null;
  {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.334 - 0.02 * 0, 0.104, 0.022), new THREE.MeshStandardMaterial({ color: 0x101216, roughness: 0.6, metalness: 0.4 }));
    frame.position.z = -0.012; mirrorPivot.add(frame);
    mirrorGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.295, 0.074), mirrorStaticMat);
    mirrorGlass.position.z = 0.0035; mirrorGlass.name = 'rear_view_mirror'; mirrorPivot.add(mirrorGlass);
  }
  function setMirrorTexture(tex) {
    if (tex) { mirrorRTMat.map = tex; mirrorRTMat.needsUpdate = true; if (mirrorGlass.material !== mirrorRTMat) mirrorGlass.material = mirrorRTMat; mirrorMode = 'rt'; }
    else { if (mirrorGlass.material !== mirrorStaticMat) mirrorGlass.material = mirrorStaticMat; mirrorMode = 'gradient'; }
  }
  const ambientLight = new THREE.PointLight(0xff2438, 1.5, 2.6, 2.0);
  ambientLight.position.set(0, eyeBase.y - 0.06, eyeBase.z - 0.1); body.add(ambientLight);
  const ambientStrips = [];
  for (const sx of [-1, 1]) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xff2438 });
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.016, 0.8), mat);
    strip.position.set(sx * halfWidth * 0.55, height * 0.42, 0.02); body.add(strip); ambientStrips.push(mat);
  }

  // ---- brake / light control + PBR toggle
  let brakeState = 0;
  function setBrake(on, pbr = true) {
    brakeState = on ? 1 : 0;
    if (pbr) {
      for (const m of tailMats) { const lam = m.isMeshLambertMaterial; m.emissiveIntensity = on ? (lam ? 2.4 : BRAKE_EMISSIVE.on) : (lam ? 1.0 : BRAKE_EMISSIVE.off); }
      brakeLight.intensity = on ? BRAKE_GLOW : 0;
    } else { for (const m of tailMats) m.emissiveIntensity = on ? 2.4 : 1.0; brakeLight.intensity = 0; }
  }
  function setPBRAll(on) {
    for (const sw of swapList) {
      if (on) { sw.mesh.material = sw.pbr; }
      else { if (!sw.lam) sw.lam = lambertOf(sw.pbr); sw.mesh.material = sw.lam; }
    }
    for (const m of tailMats) m.emissiveIntensity = on ? (brakeState ? BRAKE_EMISSIVE.on : BRAKE_EMISSIVE.off) : (brakeState ? 2.4 : 1.0);
    brakeLight.intensity = on && brakeState ? BRAKE_GLOW : 0;
  }

  function updateWheels(dv, steerAngle) {
    for (const k of ['fl', 'fr']) wheels[k].pivot.rotation.y = steerAngle;
    for (const k of ['fl', 'fr', 'rl', 'rr']) { const w = wheels[k]; w.mesh.rotation.x += dv / (w.radius || wheelRadius); }
  }

  // ---- garage setters (paint / caliper / wheel / tint / drl / plate / suspension / camber / ambient are all real)
  let cabinGlassMul = 1.0, tintOpacity = 0.34;
  function applyTint() { for (const m of glassMats) m.opacity = Math.max(0.03, tintOpacity * cabinGlassMul); }
  let clusterAccent = '#ff2438';
  const garageSetters = {
    paint(v) {
      const hex = findOpt(PAINTS, v).hex;
      if (M.paintTint) {
        // single colormap/palette cars: tint the baked texture (white default → keeps modelled colours)
        const c = new THREE.Color(hex);
        M.paint.color.setRGB(0.42 + 0.58 * c.r, 0.42 + 0.58 * c.g, 0.42 + 0.58 * c.b);
      } else M.paint.color.setHex(hex);
    },
    caliper(v) { M.caliper.color.setHex(findOpt(CALIPERS, v).hex); },
    wheel(v) { const o = findOpt(WHEELS, v); M.rim.color.setHex(o.hex); M.rim.roughness = o.rough; M.rim.metalness = o.metal; },
    wing() { /* GT3/ducktail wings are 911-only */ },
    tint(v) { tintOpacity = findOpt(TINTS, v).opacity; applyTint(); },
    drl(v) {
      const o = findOpt(DRLS, v);
      for (const m of headMats) { if (m.emissive) m.emissive.setHex(o.hex); m.color.setHex(o.hex); }
      beamMat.uniforms.uColor.value.setHex(o.hex);
      for (const sp of spotL) sp.color.setHex(o.hex);
      for (const sp of headSprites) sp.material.color.setHex(o.glow);
    },
    plate(v) { setPlate(v); },
    suspension(v) { body.position.y = findOpt(SUSPENSIONS, v).y; },
    camber(v) {
      const a = findOpt(CAMBERS, v).angle;
      for (const k of ['fl', 'fr', 'rl', 'rr']) { wheels[k].pivot.rotation.order = 'YXZ'; wheels[k].pivot.rotation.z = (k === 'fl' || k === 'rl' ? -1 : 1) * a; }
    },
    exhaust() {}, engine() {}, tires() {},
    ambient(v) {
      const o = findOpt(AMBIENTS, v);
      ambientLight.color.setHex(o.hex);
      for (const m of ambientStrips) m.color.setHex(o.hex);
      clusterAccent = '#' + o.hex.toString(16).padStart(6, '0');
    },
  };
  function applyGarage(g) { for (const k of Object.keys(garageSetters)) if (g[k] !== undefined) garageSetters[k](g[k]); }
  function setCockpitGlass(on) { cabinGlassMul = on ? 0.32 : 1.0; applyTint(); }

  // ---- digital cluster (same 3-row layout as the 911)
  let clusterBoxes = [];
  function roundRectC(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  let clusterLast = '';
  function drawCluster(info) {
    const w = clusterCanvas.width, h = clusterCanvas.height, ctx = clusterCanvas.getContext('2d');
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(4,6,10,0.93)'; roundRectC(ctx, 2, 2, w - 4, h - 4, 22); ctx.fill();
    ctx.strokeStyle = clusterAccent; ctx.lineWidth = 4; ctx.globalAlpha = 0.85; roundRectC(ctx, 6, 6, w - 12, h - 12, 18); ctx.stroke(); ctx.globalAlpha = 1;
    const boxes = [];
    const put = (label, text, x, y, font, color, align) => {
      ctx.font = font; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillText(text, x, y);
      const fs = parseInt((font.match(/(\d+)px/) || [0, 20])[1], 10); const m = ctx.measureText(text);
      const asc = m.actualBoundingBoxAscent || fs * 0.72, desc = m.actualBoundingBoxDescent || fs * 0.18; const ww = m.width;
      const bx = align === 'center' ? x - ww / 2 : align === 'right' ? x - ww : x;
      boxes.push({ label, text, bx: +bx.toFixed(1), by: +(y - asc).toFixed(1), bw: +ww.toFixed(1), bh: +(asc + desc).toFixed(1) });
    };
    put('mode', (info.mode || 'MANUAL') + (info.sub ? ' · ' + info.sub : ''), w / 2, 72, '800 14px "Inter", "Noto Sans KR", sans-serif', 'rgba(235,242,255,0.9)', 'center');
    put('speed', String(info.kmh || 0), w / 2 + 26, 107, '900 40px "Inter", sans-serif', '#ffffff', 'right');
    put('unit', 'km/h', w / 2 + 32, 115, '700 14px "Inter", sans-serif', 'rgba(230,238,250,0.74)', 'left');
    const gl = String(info.gearLabel || 'D'); const gearTxt = info.gearLabel === 'D' ? `${gl}${info.gear || 1}` : gl;
    put('gear', gearTxt, w - 26, 137, '900 22px "Inter", sans-serif', clusterAccent, 'right');
    const barX = 106, barY = 128, barW = 334, barH = 14;
    ctx.fillStyle = 'rgba(255,255,255,0.10)'; roundRectC(ctx, barX, barY, barW, barH, 6); ctx.fill();
    const rpmN = Math.max(0, Math.min(1, info.rpm)); const segs = 22, segW = barW / segs;
    for (let i = 0; i < segs; i++) { if (i / segs >= rpmN) break; ctx.fillStyle = i / segs > 0.86 ? '#ff3b30' : i / segs > 0.72 ? '#ffb020' : '#e8ecf4'; roundRectC(ctx, barX + i * segW + 1, barY + 1, segW - 2, barH - 2, 3); ctx.fill(); }
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1.5; roundRectC(ctx, barX, barY, barW, barH, 6); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.10)'; ctx.fillRect(100, 118, w - 124, 1.5);
    clusterBoxes = boxes; clusterTex.needsUpdate = true;
  }
  function updateCluster(info) {
    const key = info.gearLabel + '|' + info.gear + '|' + info.kmh + '|' + Math.round(info.rpm * 40) + '|' + info.mode + '|' + info.sub;
    if (key === clusterLast) return; clusterLast = key; drawCluster(info);
  }

  // ---- 911-only stubs so main.js / tests see the same object shape on every car
  const wingGt3 = new THREE.Group(); wingGt3.visible = false; body.add(wingGt3);
  const engineCover = new THREE.Group(); body.add(engineCover);
  const rearGrille = new THREE.Group(); body.add(rearGrille);
  const emblemMeshes = [];
  const stockDuckMeshes = [];

  setPBRAll(true);

  // camera rig scaled to this body (cockpit eye sits at the model steering wheel, hood eye on the bonnet)
  const cameraRig = {
    cockpit: eyeBase,
    hood: new THREE.Vector3(0, height * 0.84, -spec.len * 0.27),
    cockpitPitch: -0.10, hoodPitch: -0.085,
    mirrorPos: new THREE.Vector3(0, Math.min(height - 0.05, eyeBase.y + 0.24), Math.max(-halfLen * 0.2, eyeBase.z + 1.05)),
    mirrorLook: new THREE.Vector3(0, eyeBase.y - 0.30, eyeBase.z + 26),
  };
  const halfExtents = { collideS: Math.max(1.4, spec.len / 2 - 0.06), collideLat: Math.max(0.8, spec.width / 2 - 0.10), trafficS: spec.len / 2, trafficLat: spec.width / 2 + 0.05 };

  return {
    group: car, body, wheels, beams, beamMat, spotL, headSprites, brakeLight, tailParts: tailMats, M,
    steerPivot, steerAxis, emblemMeshes, emblemMat: null, wingGt3, stockDuckMeshes,
    engineCover, rearGrille, blinkerMats, blinkerMeshes, setBlinkers,
    mirrorGlass, mirrorStaticMat, mirrorRTMat, setMirrorTexture, getMirrorMode: () => mirrorMode,
    clusterBoxes: () => clusterBoxes, ducktailVisible: () => false,
    clusterMat, clusterCanvas, mirrorPivot, ambientLight, ambientStrips,
    plateMesh, plateCanvas, setPlate, exhaustTips,
    setBrake, setPBRAll, updateWheels, applyGarage, garageSetters, setCockpitGlass, updateCluster,
    getBodyMaterialType() { const sw = swapList.find((x) => x.mesh.userData.paintMain); return sw ? sw.mesh.material.type : ''; },
    cameraRig, halfExtents, spec, brakeLightMax: BRAKE_GLOW,
    stats: {
      tris: Math.round(tris), meshes: meshCount, glb: true, wheelRadius, debrandedTris: 0,
      emblems: 0, tailLampBars: tailMats.length, steeringWheelMeshes: swNode ? 1 : 0,
      engineSlats: 0, blinkers: blinkerMeshes.length, engineCoverKids: 0, rearGrilleKids: 0,
      steerCenter: steerCenter.toArray().map((x) => +x.toFixed(3)),
    },
  };
}

// ====================================================================== TRAFFIC
function dressVehicleGLB(gltf, { targetLen, tints, paintMats, variants }) {
  const src = gltf.scene;
  src.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(src);
  const size = box.getSize(new THREE.Vector3());
  const longAxis = Math.max(size.x, size.z);
  const s = targetLen / longAxis;
  const out = [];
  for (let v = 0; v < variants; v++) {
    const g = new THREE.Group();
    const inner = new THREE.Group();
    inner.rotation.y = Math.PI;
    inner.scale.setScalar(s);
    inner.position.y = -box.min.y * s;
    const clone = src.clone(true);
    const tint = tints[v % tints.length];
    clone.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true; o.receiveShadow = false;
      o.material = o.material.clone();
      if (paintMats.includes(o.material.name)) o.material.color.setHex(tint);
    });
    inner.add(clone);
    g.add(inner);
    g.userData.len = longAxis * s;
    out.push(g);
  }
  return out;
}

// V3.1 realistic traffic: vinish.dev CC BY 4.0 cars (sedan / sport sedan / SUV / hatchback).
// Front +Z → flipped to −Z, scaled to real length, paint recoloured to low-saturation realistic tones,
// dark privacy glass, clearcoat paint, dark alloys and darker tyres so they sit beside the 911.
const TRAFFIC_PAINTS = [
  0xdfe1e2, // pearl white
  0xa9adb2, // silver
  0x3c4045, // graphite
  0x18212f, // dark navy
  0x4a1c20, // burgundy
  0x24272b, // charcoal
  0xb6ad9b, // desert sand
  0x46566a, // steel blue
];

function dressReal(gltf, { targetLen, paints }) {
  const src = gltf.scene;
  src.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(src);
  const size = box.getSize(new THREE.Vector3());
  const s = targetLen / size.z;
  const out = [];
  for (const hex of paints) {
    const g = new THREE.Group();
    const inner = new THREE.Group();
    inner.rotation.y = Math.PI;
    inner.scale.setScalar(s);
    inner.position.y = -box.min.y * s;
    const clone = src.clone(true);
    clone.traverse((o) => {
      if (!o.isMesh) return;
      if (/Steering_Wheel/i.test(o.name)) { o.visible = false; return; }
      o.castShadow = true; o.receiveShadow = false;
      const m = o.material.clone();
      const nm = m.name || '';
      if (/^Paint/i.test(nm)) {
        m.color.setHex(hex); m.metalness = 0.62; m.roughness = 0.28;
        if ('clearcoat' in m) { m.clearcoat = 1.0; m.clearcoatRoughness = 0.05; }
        m.envMapIntensity = 1.25;
      } else if (nm === 'Glass') {
        m.color.setHex(0x070b10); m.opacity = 0.72; m.transparent = true; m.roughness = 0.05; m.metalness = 0.55; m.envMapIntensity = 1.6;
      } else if (nm === 'Alloy') {
        m.color.setHex(0x565b61); m.metalness = 0.9; m.roughness = 0.32;
      } else if (/^(Tyre|Tread_Car|Sidewall)$/.test(nm)) {
        m.color.multiplyScalar(0.55);
      }
      o.material = m;
    });
    inner.add(clone);
    g.add(inner);
    g.userData.len = targetLen;
    out.push(g);
  }
  return out;
}

export function makeTrafficFactory(assets) {
  const K = assets.traffic;
  const P = { W: TRAFFIC_PAINTS[0], S: TRAFFIC_PAINTS[1], G: TRAFFIC_PAINTS[2], N: TRAFFIC_PAINTS[3], B: TRAFFIC_PAINTS[4], C: TRAFFIC_PAINTS[5], D: TRAFFIC_PAINTS[6], T: TRAFFIC_PAINTS[7] };
  const protos = {
    sedan: dressReal(K.sedan, { targetLen: 5.01, paints: [P.W, P.S, P.N, P.G] }),
    sport: dressReal(K.sport, { targetLen: 4.81, paints: [P.G, P.T, P.B] }),
    suv: dressReal(K.suv, { targetLen: 4.96, paints: [P.W, P.G, P.S, P.B] }),
    hatch: dressReal(K.hatch, { targetLen: 4.22, paints: [P.S, P.W, P.N, P.C] }),
    truck: dressVehicleGLB(assets.truck, { targetLen: 7.65, variants: 3, tints: [0xffffff, 0x9fb6d8, 0xffcf9e], paintMats: ['CougarOne', 'CougarTwo'] }),
  };
  const LEN = { sedan: 5.01, sport: 4.81, suv: 4.96, hatch: 4.22, truck: 7.65 };
  return function createTraffic(kind, idx) {
    const list = protos[kind] || protos.sedan;
    const g = list[idx % list.length].clone(true);
    g.userData.len = LEN[kind] || 4.8;
    return g;
  };
}
