// SNOW DRIFT 3D V3.6 — real-estate system: 76 drivable-walkable homes across the 5 biomes
// (alpine / rest / tunnel / coast / city), 7 exterior templates × themes, shared geometry/material caches
// (bounded, never re-allocated per house), streamed per chunk, plus full 3D walk-in interiors
// (bed · sofa · TV · table · kitchen · rug · lamp · window view) with free walking and an exit door.
import * as THREE from 'three';
import { mulberry32 } from './textures.js';
import { CIVIC_SLOTS } from './world.js';

export const PROP_TEMPLATES = {
  studio:    { name: '원룸·오피스텔', en: 'STUDIO', w: 6.6, d: 5.4, h: 3.4, flatRoof: true,  base: 1000, room: { w: 5.8, d: 4.8, h: 2.75 } },
  townhouse: { name: '타운하우스',   en: 'TOWNHOUSE', w: 7.2, d: 6.6, h: 6.4, flatRoof: true,  base: 2600, room: { w: 6.4, d: 5.8, h: 2.8 } },
  house:     { name: '단독주택',     en: 'DETACHED HOUSE', w: 8.6, d: 7.2, h: 3.9, flatRoof: false, base: 3400, room: { w: 7.4, d: 6.2, h: 2.85 } },
  chalet:    { name: '산장 샬레',    en: 'ALPINE CHALET', w: 9.6, d: 7.6, h: 5.6, flatRoof: false, base: 4200, room: { w: 8.2, d: 6.6, h: 3.0 } },
  villa:     { name: '해안 빌라',    en: 'COAST VILLA', w: 9.2, d: 7.8, h: 6.8, flatRoof: true,  base: 5800, room: { w: 8.2, d: 6.8, h: 3.0 } },
  apartment: { name: '도심 아파트',  en: 'CITY APARTMENT', w: 7.4, d: 10.5, h: 15.0, flatRoof: true, base: 6500, room: { w: 7.0, d: 6.2, h: 2.9 } },
  penthouse: { name: '펜트하우스',   en: 'PENTHOUSE', w: 8.6, d: 11.5, h: 24.0, flatRoof: true, base: 9200, room: { w: 8.4, d: 7.2, h: 3.1 } },
};
export const TEMPLATE_IDS = Object.keys(PROP_TEMPLATES);

const BIOME_NAMES = { alpine: ['설산 알파인 패스', 1.00], rest: ['숲속 휴게소', 1.08], tunnel: ['산악 터널', 0.86], coast: ['노을 해안도로', 1.28], city: ['네온 도심', 1.42] };

const THEMES = [
  { id: 'nordic',  wall: 0xe8e3da, accent: 0xc8553d, roof: 0x3b4250, floor: 0xb08968, sofa: 0x6b7f95, bed: 0xe6e1d6 },
  { id: 'pine',    wall: 0xd8cfc0, accent: 0x2f6b4f, roof: 0x2c3a34, floor: 0x8a6844, sofa: 0x7a5c48, bed: 0xdfe6da },
  { id: 'sunset',  wall: 0xf0dcc8, accent: 0xe0713c, roof: 0x4a3a3c, floor: 0xa67448, sofa: 0x9b5a4a, bed: 0xf2e6d4 },
  { id: 'marine',  wall: 0xdfe8ee, accent: 0x2f7fa8, roof: 0x2f3d4c, floor: 0x9c8466, sofa: 0x3f6a88, bed: 0xe8f0f4 },
  { id: 'neon',    wall: 0x3a3f4e, accent: 0xff4fa8, roof: 0x22252e, floor: 0x4a4d58, sofa: 0x5a4a7a, bed: 0xd8d4e6 },
  { id: 'sakura',  wall: 0xf2e4e8, accent: 0xc94f78, roof: 0x4a3f46, floor: 0xb98a6a, sofa: 0x8a6a7a, bed: 0xf6ecf0 },
  { id: 'amber',   wall: 0xeadfc8, accent: 0xd99a2b, roof: 0x3d3830, floor: 0x9a7448, sofa: 0x7a6440, bed: 0xf4ecdc },
  { id: 'slate',   wall: 0xb8c0c8, accent: 0x3c6e8f, roof: 0x2b3038, floor: 0x6f7680, sofa: 0x4a5a68, bed: 0xdce4ea },
];

const BIOME_TEMPLATES = {
  alpine: ['chalet', 'chalet', 'house', 'chalet', 'house', 'townhouse'],
  rest:   ['house', 'chalet', 'townhouse', 'house', 'townhouse', 'studio'],
  tunnel: ['studio', 'townhouse', 'studio', 'townhouse', 'studio', 'studio'],
  coast:  ['villa', 'villa', 'house', 'villa', 'townhouse', 'villa'],
  city:   ['apartment', 'penthouse', 'apartment', 'townhouse', 'apartment', 'penthouse'],
};
const BIOME_PREFIX = {
  alpine: ['설산', '알파인', '스노우', '프로스트', '글레이셔', '아이스'],
  rest:   ['숲속', '휴게소', '전망대', '숲가', '숲나루', '데크'],
  tunnel: ['터널', '아케이드', '산악', '벙커', '터널가', '아치'],
  coast:  ['해안', '노을', '바다', '선셋', '파도', '해변'],
  city:   ['네온', '도심', '다운타운', '시티', '미드타운', '스카이'],
};
const TYPE_WORD = { studio: '스튜디오', townhouse: '타운하우스', house: '하우스', chalet: '샬레', villa: '빌라', apartment: '아파트', penthouse: '펜트하우스' };

// ------------------------------------------------------------------ deterministic placement (76 homes / 5 biomes)
export function buildPropertyDefs(track, chunkLen, L) {
  const rnd = mulberry32(36076);
  const defs = [];
  const cityCivic = CIVIC_SLOTS.filter((c) => c.ci >= 21);
  const push = (o) => { defs.push(o); };

  const add = (biome, ci, s, side, latFront, extra = {}) => {
    const idx = defs.length;
    const tplList = BIOME_TEMPLATES[biome];
    const template = extra.template || tplList[idx % tplList.length];
    const T = PROP_TEMPLATES[template];
    const theme = THEMES[(idx * 3 + Math.floor(rnd() * 2)) % THEMES.length];
    const floors = template === 'apartment' ? 4 + (idx % 5) : template === 'penthouse' ? 7 + (idx % 4) : template === 'townhouse' || template === 'villa' ? 2 : 1;
    const garage = template === 'penthouse' ? 4 : template === 'villa' || template === 'chalet' || template === 'apartment' ? 2 + (idx % 2) * 1 + (template === 'villa' && idx % 3 === 0 ? 1 : 0) : template === 'house' || template === 'townhouse' ? 2 : 1 + (idx % 2);
    const garageSlots = Math.max(1, Math.min(4, garage));
    const [bName, bMul] = BIOME_NAMES[biome];
    const num = idx + 1;
    const prefix = BIOME_PREFIX[biome][idx % BIOME_PREFIX[biome].length];
    const word = TYPE_WORD[template];
    push({
      id: 'prop-' + String(num).padStart(3, '0'), num, biome, biomeName: bName, ci, s: ((s % L) + L) % L, side,
      latFront, template, templateName: T.name, templateEn: T.en, floors, garage: garageSlots, w: T.w, d: T.d, h: T.h,
      theme: { ...theme }, name: `${prefix} ${word} ${num}호`, address: `${bName} ${num}번지 (${T.name})`,
      priceBase: Math.round(T.base * bMul), price: 0, ...extra,
    });
  };

  // ---- ALPINE (chunks 0-5): 18 homes, 3 per chunk, alternating sides, front lat 12.8
  for (let ci = 0; ci < 6; ci++) {
    const offs = [62, 196, 318];
    for (let k = 0; k < 3; k++) {
      const side = ((ci * 3 + k) % 2 === 0) ? 1 : -1;
      const s = ci * chunkLen + offs[k] + (rnd() - 0.5) * 26;
      add('alpine', ci, s, side, side * (12.6 + rnd() * 0.8));
    }
  }
  // ---- REST (chunks 6-9): 12 homes — chunk 6 outside the rest-stop apron, chunks 7-9 along the forest road
  {
    add('rest', 6, 6 * chunkLen + 22, -1, -12.7);
    add('rest', 6, 6 * chunkLen + (chunkLen - 26), 1, 13.2);
    for (let ci = 7; ci <= 9; ci++) {
      const offs = [80, 205, 330];
      for (let k = 0; k < 3; k++) {
        const side = ((ci + k) % 2 === 0) ? -1 : 1;
        add('rest', ci, ci * chunkLen + offs[k] + (rnd() - 0.5) * 22, side, side * (12.7 + rnd() * 0.8));
      }
    }
    add('rest', 9, 9 * chunkLen + 395, -1, -13.4);
  }
  // ---- TUNNEL (chunks 10-13): 6 tunnel-arcade studios built into the tunnel wall (lat ±7.66)
  {
    const spots = [[10, 86, 1], [11, 218, -1], [12, 104, 1], [12, 338, -1], [13, 176, 1], [13, 318, -1]];
    for (const [ci, off, side] of spots) add('tunnel', ci, ci * chunkLen + off, side, side * 7.66, { template: 'studio', tunnelWall: true });
  }
  // ---- COAST (chunks 14-20): 22 cliff-side villas/homes on the landward (left) side
  {
    const counts = [3, 3, 3, 3, 3, 3, 3];
    for (let ci = 14; ci <= 20; ci++) {
      let n = counts[ci - 14] || 3;
      const offs = [58, 182, 318];
      for (let k = 0; k < n; k++) {
        const s = ci * chunkLen + offs[k] + (rnd() - 0.5) * 24;
        add('coast', ci, s, -1, -(12.8 + rnd() * 1.4));
      }
    }
    add('coast', 14, 14 * chunkLen + 392, -1, -13.6); // 22nd
  }
  // ---- CITY (chunks 21-26): 18 sidewalk-front apartments / penthouses / townhouses
  for (let ci = 21; ci <= 26; ci++) {
    const cands = [30, 140, 250, 352];
    const civs = cityCivic.filter((c) => c.ci === ci);
    let placed = 0;
    for (let k = 0; k < cands.length && placed < 3; k++) {
      const side = ((ci + k) % 2 === 0) ? 1 : -1;
      const s = ci * chunkLen + cands[k];
      const clash = civs.find((c) => c.side === side && Math.abs(c.s - s) < (c.len / 2 + 12));
      if (clash) continue;
      add('city', ci, s, side, side * 13.15, { cityFront: true });
      placed++;
    }
  }
  // ---- unique price curve (cheapest studio = 1,000🪙, top penthouse near 20,000🪙); every home has its own price
  const used = new Set();
  defs.forEach((p, i) => {
    const f = 0.82 + 0.42 * (i / defs.length);
    let price = Math.round((p.priceBase * f + p.garage * 240 + p.floors * 180) / 10) * 10;
    if (p.template === 'studio' && i === 0) price = 1000;
    while (used.has(price)) price += 10;
    used.add(price);
    p.price = price;
  });
  // cheapest first in the catalogue numbering is not needed; store a sorted helper
  defs.sort((a, b) => a.num - b.num);
  return defs;
}

// ------------------------------------------------------------------ shared geometry / material caches (bounded)
const G = {
  box: new THREE.BoxGeometry(1, 1, 1),
  pyr: new THREE.ConeGeometry(1, 1, 4),          // 4-sided pyramid roof (rotate y by 45°)
  gable: (() => {                                // triangular prism (gable roof): unit size x∈[-.5,.5], y∈[0,1], z∈[-.5,.5]
    const g = new THREE.BufferGeometry();
    const v = [
      -0.5, 0, -0.5, 0.5, 0, -0.5, 0, 1, -0.5,      // back triangle
      -0.5, 0, 0.5, 0.5, 0, 0.5, 0, 1, 0.5,          // front triangle
    ];
    const idx = [0, 1, 2, 3, 5, 4, 0, 3, 4, 0, 4, 1, 1, 4, 5, 1, 5, 2, 0, 2, 5, 0, 5, 3];
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    g.setIndex(idx); g.computeVertexNormals();
    return g;
  })(),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 10),
  sphere: new THREE.SphereGeometry(1, 10, 8),
  plane: new THREE.PlaneGeometry(1, 1),
};
const matCache = new Map();
function mat(key, opts) {
  if (!matCache.has(key)) {
    const m = new THREE.MeshStandardMaterial(opts);
    m.userData.shared = true; matCache.set(key, m);
  }
  return matCache.get(key);
}
function colMat(hex, rough = 0.82, metal = 0.04, emissive = 0, ei = 0) {
  return mat(`c:${hex}:${rough}:${metal}:${emissive}:${ei}`, { color: hex, roughness: rough, metalness: metal, emissive, emissiveIntensity: ei });
}
function glowMat(hex, ei = 1.0) {
  return mat(`g:${hex}:${ei}`, { color: hex, roughness: 0.4, metalness: 0.0, emissive: hex, emissiveIntensity: ei });
}
const FACADE_GEO = new Map();
function facadeGeo(w, h, variant) {
  const key = `${w.toFixed(1)}:${h.toFixed(1)}:${variant}`;
  if (!FACADE_GEO.has(key)) {
    const g = new THREE.BoxGeometry(w, h, 0.22);
    const uv = g.attributes.uv; const rx = Math.max(1, Math.round(w / 8)), ry = Math.max(1, Math.round(h / 11));
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * rx, uv.getY(i) * ry);
    FACADE_GEO.set(key, g);
  }
  return FACADE_GEO.get(key);
}
const VIEW_TEX = {};
function viewTexture(kind) {
  if (VIEW_TEX[kind]) return VIEW_TEX[kind];
  const c = document.createElement('canvas'); c.width = 512; c.height = 320; const x = c.getContext('2d');
  const sky = x.createLinearGradient(0, 0, 0, 320);
  if (kind === 'alpine') { sky.addColorStop(0, '#7fa6d8'); sky.addColorStop(0.55, '#f2c9a0'); sky.addColorStop(1, '#f7efe4'); }
  else if (kind === 'coast') { sky.addColorStop(0, '#402b63'); sky.addColorStop(0.5, '#e8794a'); sky.addColorStop(1, '#ffd08a'); }
  else if (kind === 'rest') { sky.addColorStop(0, '#8fb3d9'); sky.addColorStop(0.6, '#d8e6d2'); sky.addColorStop(1, '#4a6b4a'); }
  else { sky.addColorStop(0, '#0c0f1e'); sky.addColorStop(0.55, '#2a2350'); sky.addColorStop(1, '#3d2a55'); }
  x.fillStyle = sky; x.fillRect(0, 0, 512, 320);
  if (kind === 'alpine') {
    x.fillStyle = '#e9eef6'; x.beginPath(); x.moveTo(0, 320); x.lineTo(90, 130); x.lineTo(190, 235); x.lineTo(300, 95); x.lineTo(420, 215); x.lineTo(512, 150); x.lineTo(512, 320); x.closePath(); x.fill();
    x.fillStyle = '#c8d6ea'; x.beginPath(); x.moveTo(0, 320); x.lineTo(140, 205); x.lineTo(260, 260); x.lineTo(400, 180); x.lineTo(512, 250); x.lineTo(512, 320); x.closePath(); x.fill();
    x.fillStyle = '#2f5a44';
    for (let i = 0; i < 18; i++) { const px = 20 + i * 28, ph = 60 + (i % 3) * 26; x.beginPath(); x.moveTo(px, 320); x.lineTo(px + 16, 320 - ph); x.lineTo(px + 32, 320); x.closePath(); x.fill(); }
  } else if (kind === 'coast') {
    x.fillStyle = 'rgba(255,225,170,0.95)'; x.beginPath(); x.arc(340, 150, 42, 0, 6.283); x.fill();
    x.fillStyle = '#1d3d5c'; x.fillRect(0, 205, 512, 115);
    x.fillStyle = 'rgba(255,170,100,0.55)'; for (let i = 0; i < 9; i++) x.fillRect(120 + i * 9, 214 + i * 9, 200 - i * 18, 4);
    x.fillStyle = '#12233a'; x.beginPath(); x.moveTo(0, 320); x.lineTo(0, 200); x.lineTo(120, 196); x.lineTo(170, 230); x.lineTo(60, 250); x.lineTo(0, 262); x.closePath(); x.fill();
  } else if (kind === 'rest') {
    x.fillStyle = '#2c5137'; for (let i = 0; i < 24; i++) { const px = i * 22, ph = 110 + (i % 4) * 30; x.beginPath(); x.moveTo(px, 320); x.lineTo(px + 14, 320 - ph); x.lineTo(px + 28, 320); x.closePath(); x.fill(); }
    x.fillStyle = '#e8dcc0'; x.fillRect(330, 190, 110, 130); x.fillStyle = '#8a4a3a'; x.beginPath(); x.moveTo(320, 190); x.lineTo(385, 140); x.lineTo(450, 190); x.closePath(); x.fill();
  } else {
    x.fillStyle = '#0a0c18';
    for (let i = 0; i < 12; i++) { const bw = 30 + (i % 3) * 12, bh = 70 + ((i * 37) % 140), px = i * 44; x.fillStyle = i % 2 ? '#171c30' : '#1e1830'; x.fillRect(px, 320 - bh, bw, bh); x.fillStyle = i % 3 ? '#ffd27a' : '#5fd4ff'; for (let r = 0; r < bh; r += 14) for (let cc = 0; cc < bw; cc += 10) if ((r * 7 + cc * 3 + i) % 5 === 0) x.fillRect(px + cc + 2, 320 - bh + r + 3, 5, 6); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.userData.shared = true;
  VIEW_TEX[kind] = t; return t;
}
const viewMat = {};
function viewMaterial(kind) {
  if (!viewMat[kind]) { viewMat[kind] = new THREE.MeshBasicMaterial({ map: viewTexture(kind), fog: false }); viewMat[kind].userData.shared = true; }
  return viewMat[kind];
}
const doorMatOwned = { value: null };

// ------------------------------------------------------------------ helpers
function box(group, material, x, y, z, sx, sy, sz) {
  const m = new THREE.Mesh(G.box, material); m.position.set(x, y, z); m.scale.set(sx, sy, sz); group.add(m); return m;
}

// exterior of a single property, built with shared geometry (no per-house allocations beyond Object3D nodes)
function buildExterior(def, world, mats) {
  const g = new THREE.Group(); g.name = 'property_' + def.id;
  const T = PROP_TEMPLATES[def.template], th = def.theme;
  const { w, d, h } = def;
  const wallM = colMat(th.wall, 0.86), accentM = colMat(th.accent, 0.6, 0.1), roofM = colMat(th.roof, 0.8, 0.08), floorM = colMat(th.floor, 0.7, 0.05);
  const winM = glowMat(0xffd88a, 1.15), darkM = colMat(0x20242c, 0.5, 0.3), doorM = colMat(0x2a3038, 0.55, 0.2);
  const glassM = mat('glass', { color: 0x22304a, roughness: 0.08, metalness: 0.55, emissive: 0x6fa8e0, emissiveIntensity: 0.35, transparent: true, opacity: 0.72 });
  const f = track_sample(def, world);
  if (def.tunnelWall) {
    // facade set into the tunnel wall (lat = side*7.66), facing the road
    const pg = g;
    box(pg, darkM, 0, 1.75, -0.22, w * 0.92, 3.3, 0.34);           // frame slab inset in wall
    box(pg, wallM, 0, 1.6, -0.04, w * 0.84, 2.9, 0.2);              // façade panel
    box(pg, doorM, -w * 0.18, 1.12, 0.08, 1.05, 2.24, 0.08);        // door
    box(pg, accentM, -w * 0.18, 2.3, 0.11, 1.35, 0.14, 0.1);        // door lintel
    box(pg, winM, w * 0.2, 1.65, 0.07, 1.9, 1.2, 0.05);             // warm window
    box(pg, darkM, w * 0.2, 1.65, 0.05, 2.14, 1.44, 0.04);          // window frame
    box(pg, accentM, 0, 2.95, 0.1, w * 0.86, 0.18, 0.12);           // awning strip
    box(pg, glowMat(0xffe2a8, 1.4), w * 0.02, 3.12, 0.12, 0.62, 0.12, 0.08); // porch light
    box(pg, floorM, 0, 0.2, 0.14, w * 0.84, 0.4, 0.24);             // step / baseboard
    return g;
  }
  const yPad = def.yPad || 0;   // group origin sits at the pad top (world y)
  // foundation down to -2.5 m below the pad → no sky gap under any house
  box(g, colMat(0x5c6068, 0.9, 0.05), 0, -1.25 - 0.05, -d * 0.5, w + 0.2, 2.5, d + 0.2);
  box(g, floorM, 0, 0.06, 0, w + 0.24, 0.12, d + 0.24);           // floor slab / porch skirt
  // main walls
  box(g, wallM, 0, h * 0.5 + 0.1, -d * 0.5, w, h, d);
  // corner posts (accent) for a bit of silhouette — low family homes only; towers get the lobby band instead
  if (def.template !== 'apartment' && def.template !== 'penthouse') {
    for (const sx of [-1, 1]) box(g, accentM, sx * (w * 0.5 - 0.09), h * 0.5 + 0.1, -0.09, 0.18, h, 0.18);
  }
  // facade (local +Z is the street side): door + windows + porch
  const doorX = -w * 0.22;
  box(g, doorM, doorX, 1.18, 0.02, 1.05, 2.16, 0.1);
  box(g, accentM, doorX, 2.32, 0.05, 1.4, 0.12, 0.16);
  box(g, glowMat(0xffe2a8, 1.4), doorX + 0.78, 2.42, 0.12, 0.16, 0.16, 0.1); // porch lamp
  box(g, winM, w * 0.18, 1.72, 0.015, w * 0.34, 1.15, 0.06);
  box(g, darkM, w * 0.18, 1.72, 0.005, w * 0.34 + 0.18, 1.15 + 0.16, 0.03);
  box(g, winM, w * 0.18, h > 4.5 ? 3.6 : 1.72, 0.015, h > 4.5 ? w * 0.34 : 0.01, h > 4.5 ? 1.0 : 0.01, 0.06);
  // porch step
  box(g, colMat(0x9aa0a8, 0.85), doorX, 0.1, 0.42, 1.5, 0.18, 0.62);
  // roof / storeys by template
  if (def.template === 'chalet') {
    const rh = 2.4;
    const rg = new THREE.Mesh(G.gable, roofM); rg.position.set(0, h + 0.1, -d * 0.5); rg.scale.set(w + 0.9, rh, d + 0.7); g.add(rg);
    box(g, accentM, 0, h + 0.5, 0.02, w + 0.2, 0.28, 0.18);         // timber fascia
    // balcony with timber rail on the 2nd level
    box(g, floorM, 0, h * 0.56, 0.22, w * 0.95, 0.12, 0.55);
    box(g, accentM, 0, h * 0.56 + 0.5, 0.47, w * 0.95, 0.08, 0.08);
    for (let i = 0; i < 9; i++) box(g, accentM, -w * 0.44 + i * (w * 0.88 / 8), h * 0.56 + 0.26, 0.47, 0.07, 0.5, 0.07);
    box(g, colMat(0x777c84, 0.9), w * 0.28, h + rh * 0.72, -d * 0.78, 0.6, 1.5, 0.6); // chimney
    box(g, winM, 0, h * 0.56 + 1.05, 0.02, w * 0.58, 0.9, 0.06);
  } else if (def.template === 'house') {
    const rg = new THREE.Mesh(G.gable, roofM); rg.position.set(0, h + 0.1, -d * 0.5); rg.scale.set(w + 0.8, 2.0, d + 0.6); g.add(rg);
    box(g, colMat(0x777c84, 0.9), -w * 0.24, h + 1.35, -d * 0.62, 0.55, 1.2, 0.55);
  } else if (!T.flatRoof) {
    const rg = new THREE.Mesh(G.gable, roofM); rg.position.set(0, h + 0.1, -d * 0.5); rg.scale.set(w + 0.8, 2.0, d + 0.6); g.add(rg);
  } else {
    box(g, roofM, 0, h + 0.22, -d * 0.5, w + 0.5, 0.3, d + 0.5);    // flat roof slab
    if (def.template === 'townhouse') box(g, accentM, 0, h + 0.5, 0.02, w * 0.95, 0.24, 0.2);       // parapet
    if (def.template === 'townhouse') { box(g, floorM, 0, h * 0.5 + 0.1, 0.22, w * 0.9, 0.1, 0.5); box(g, accentM, 0, h * 0.5 + 0.62, 0.45, w * 0.9, 0.07, 0.07); }
    if (def.template === 'villa') {
      box(g, glassM, 0.03, h * 0.5 + 1.0, 0.35, w * 0.86, 1.1, 0.1);   // upper glass balustrade
      box(g, accentM, w * 0.5 + 0.35, h * 0.5 + 0.55, -d * 0.3, 0.5, 5.2, d * 0.74); // side wing
      box(g, roofM, w * 0.5 + 0.35, h + 0.22, -d * 0.3, 0.9, 0.3, d * 0.8);
      box(g, winM, w * 0.5 + 0.62, h * 0.5 + 1.6, -d * 0.3, 0.06, 1.2, d * 0.5);
    }
    if (def.template === 'apartment' || def.template === 'penthouse') {
      // tower shaft with lit facade window grid (shared world facade textures) + lobby band
      const upperH = Math.max(4, h - 4.4);
      const vi = (def.num + (def.template === 'penthouse' ? 1 : 0)) % mats.windowMats.length;
      const shaft = new THREE.Mesh(facadeGeo(w - 0.3, upperH, vi), mats.windowMats[vi]);
      shaft.position.set(0, 4.4 + upperH / 2, -d / 2); g.add(shaft);
      box(g, roofM, 0, 4.4 + upperH + 0.2, -d * 0.5, w + 0.4, 0.35, d + 0.4);
      box(g, colMat(0x232833, 0.85), 0, 2.2, -d * 0.5, w + 0.06, 4.4, d + 0.06);   // podium
      box(g, glassM, w * 0.16, 1.9, 0.06, w * 0.5, 2.1, 0.1);                      // lobby glass
      box(g, accentM, 0, 3.5, 0.09, w * 0.94, 0.26, 0.14);                          // lobby band
      box(g, accentM, 0, h + 0.55, -d * 0.5, w * 0.6, 0.4, d * 0.5);               // rooftop plant room
      box(g, glowMat(th.accent, 1.3), 0, h - 0.15, 0.1, w * 0.9, 0.16, 0.12);      // crown light
      if (def.template === 'penthouse') {
        box(g, glassM, 0, h - 1.6, 0.28, w * 0.9, 1.0, 0.08);
        box(g, glowMat(0xffd27a, 1.5), w * 0.38, h - 2.6, 0.12, 0.3, 0.5, 0.12);
      }
    }
  }
  // address plate (dark board + accent stripe) beside the door
  box(g, darkM, doorX + 1.02, 1.78, 0.05, 0.56, 0.24, 0.06);
  box(g, glowMat(th.accent, 1.2), doorX + 1.02, 1.86, 0.085, 0.4, 0.05, 0.02);
  return g;
}
function track_sample(def, world) { return world.track.sample(def.s, {}); }

// ------------------------------------------------------------------ interior builder (walk-in 3D room)
let interiorGroup = null, interiorInfo = null;
function disposeInterior() {
  if (!interiorGroup) return;
  interiorGroup.traverse((o) => { if (o.isPointLight) o.dispose && o.dispose(); });
  if (interiorGroup.parent) interiorGroup.parent.remove(interiorGroup);
  interiorGroup = null; interiorInfo = null;
}
const INTERIOR_ORIGIN = new THREE.Vector3(0, 420, 0);
function buildInterior(def, world) {
  disposeInterior();
  const T = PROP_TEMPLATES[def.template], th = def.theme, R = T.room;
  const g = new THREE.Group(); g.name = 'interior_' + def.id; g.position.copy(INTERIOR_ORIGIN);
  const wallM = colMat(th.wall, 0.9), floorM = colMat(th.floor, 0.68, 0.04), ceilM = colMat(0xf2efe8, 0.92);
  const accentM = colMat(th.accent, 0.6, 0.1), woodM = colMat(0x7a5a3c, 0.7, 0.04), darkM = colMat(0x23262d, 0.5, 0.2);
  const sofaM = colMat(th.sofa, 0.9), bedM = colMat(th.bed, 0.9), pillowM = colMat(0xffffff, 0.9);
  const w = R.w, d = R.d, h = R.h, t = 0.14;
  // shell
  box(g, floorM, 0, -0.05, 0, w + t * 2, 0.1, d + t * 2);
  box(g, ceilM, 0, h + 0.05, 0, w + t * 2, 0.1, d + t * 2);
  box(g, wallM, 0, h / 2, -d / 2 - t / 2, w + t * 2, h, t);           // back wall (window wall)
  box(g, wallM, 0, h / 2, d / 2 + t / 2, w + t * 2, h, t);             // front wall (door wall)
  box(g, wallM, -w / 2 - t / 2, h / 2, 0, t, h, d + t * 2);
  box(g, wallM, w / 2 + t / 2, h / 2, 0, t, h, d + t * 2);
  // window on the back wall + view behind it (left of centre so the TV fits on the right)
  const winW = Math.min(2.7, w * 0.44), winH = Math.min(1.65, h * 0.6);
  const winX = -w * 0.16;
  const viewKind = def.biome === 'tunnel' ? 'city' : (def.biome === 'rest' ? 'rest' : def.biome);
  box(g, darkM, winX, 1.55, -d / 2 + 0.02, winW + 0.22, winH + 0.22, 0.06);
  const view = new THREE.Mesh(G.plane, viewMaterial(viewKind)); view.position.set(winX, 1.55, -d / 2 + 0.06); view.scale.set(winW, winH, 1); g.add(view);
  box(g, mat('glass', { color: 0x22304a, roughness: 0.08, metalness: 0.55, transparent: true, opacity: 0.25 }), winX, 1.55, -d / 2 + 0.1, winW, winH, 0.02);
  // window curtains
  for (const sx of [-1, 1]) box(g, accentM, winX + sx * (winW / 2 + 0.22), 1.55, -d / 2 + 0.12, 0.3, winH + 0.4, 0.05);
  // door on the front wall (+Z) — exit zone
  const doorX = -w * 0.3;
  box(g, woodM, doorX, 1.08, d / 2 - 0.02, 0.98, 2.16, 0.08);
  box(g, glowMat(0xffe2a8, 1.2), doorX, 2.36, d / 2 - 0.08, 0.14, 0.14, 0.08);
  // rug
  box(g, colMat(th.accent, 0.95), 0.2, 0.012, 0.3, w * 0.44, 0.012, d * 0.34);
  // bed (right-back)
  const bx = w * 0.28, bz = -d * 0.02;
  box(g, woodM, bx, 0.18, bz, 1.65, 0.34, 2.15);
  box(g, bedM, bx, 0.44, bz, 1.56, 0.2, 2.06);
  box(g, pillowM, bx - 0.36, 0.58, bz - 0.78, 0.6, 0.14, 0.36); box(g, pillowM, bx + 0.36, 0.58, bz - 0.78, 0.6, 0.14, 0.36);
  box(g, accentM, bx, 0.56, bz + 0.5, 1.58, 0.06, 0.9);                // blanket
  box(g, woodM, bx, 0.55, bz - 1.12, 1.7, 0.95, 0.08);                 // headboard
  // sofa (left side) + coffee table
  const sx0 = -w * 0.24, sz0 = 0.1;
  box(g, sofaM, sx0, 0.26, sz0, 2.05, 0.42, 0.85); box(g, sofaM, sx0, 0.62, sz0 - 0.36, 2.05, 0.62, 0.2);
  box(g, sofaM, sx0 - 1.0, 0.44, sz0, 0.18, 0.42, 0.85); box(g, sofaM, sx0 + 1.0, 0.44, sz0, 0.18, 0.42, 0.85);
  box(g, colMat(0xf2eee6, 0.7, 0.05), sx0, 0.3, sz0 + 0.08, 0.9, 0.08, 0.62); // cushion highlight
  box(g, woodM, sx0 + 0.15, 0.24, sz0 + 1.15, 1.1, 0.08, 0.6); box(g, darkM, sx0 + 0.15, 0.11, sz0 + 1.15, 0.9, 0.22, 0.44);
  // TV on stand (back wall, right of window)
  const tvx = w * 0.30, tvz = -d / 2 + 0.3;
  box(g, darkM, tvx, 0.28, tvz, 1.7, 0.5, 0.4); box(g, darkM, tvx, 1.12, tvz + 0.04, 1.62, 0.9, 0.06);
  box(g, glowMat(0x3b6ea8, 0.9), tvx, 1.12, tvz + 0.085, 1.48, 0.78, 0.02);
  // kitchen counter + fridge (front-right)
  box(g, colMat(0xd9d6cf, 0.6, 0.05), w * 0.24, 0.44, d * 0.36, 2.3, 0.88, 0.66);
  box(g, darkM, w * 0.24, 0.9, d * 0.36, 2.36, 0.06, 0.7);
  box(g, colMat(0xb8bcc4, 0.35, 0.6), w * 0.42, 1.0, d * 0.4, 0.78, 1.96, 0.72); // fridge
  // dining table + 2 chairs (center-left front)
  const tx = -w * 0.26, tz = d * 0.28;
  box(g, woodM, tx, 0.72, tz, 1.3, 0.07, 0.8); box(g, woodM, tx, 0.36, tz, 0.14, 0.72, 0.14);
  for (const cx of [-0.85, 0.85]) { box(g, darkM, tx + cx, 0.44, tz, 0.42, 0.06, 0.42); box(g, darkM, tx + cx * 1.1, 0.7, tz, 0.06, 0.55, 0.42); }
  // lamp + plant + ceiling light
  box(g, darkM, -w / 2 + 0.35, 0.1, -d / 2 + 0.35, 0.36, 0.2, 0.36); box(g, darkM, -w / 2 + 0.35, 0.85, -d / 2 + 0.35, 0.07, 1.5, 0.07);
  box(g, glowMat(0xffe0a0, 1.8), -w / 2 + 0.35, 1.68, -d / 2 + 0.35, 0.42, 0.34, 0.42);
  box(g, colMat(0x6b4a34, 0.8), w / 2 - 0.42, 0.24, d / 2 - 0.5, 0.36, 0.48, 0.36);
  box(g, colMat(0x3f7a4a, 0.85), w / 2 - 0.42, 0.8, d / 2 - 0.5, 0.52, 0.7, 0.52);
  box(g, glowMat(0xfff2d8, 1.0), 0, h - 0.06, 0, w * 0.32, 0.06, 0.22);     // ceiling light panel
  // interior lights (one warm key + one soft fill) — lit only while inside
  const key = new THREE.PointLight(0xffdfb0, 0, 14, 1.6); key.position.set(0, h - 0.4, 0.4); g.add(key);
  const fill = new THREE.PointLight(th.accent, 0, 8, 1.8); fill.position.set(-w * 0.35, 1.4, -d * 0.3); g.add(fill);
  let items = 0; g.traverse((o) => { if (o.isMesh) items++; });
  return { group: g, bounds: { w, d, h }, door: { x: doorX, z: d / 2 - 0.62 }, lights: { key, fill }, items, viewKind };
}

// ------------------------------------------------------------------ property system (streaming + colliders + interior)
export function createProperties(scene, track, world, opts = {}) {
  const defs = opts.defs;
  const byId = {};
  for (const d of defs) byId[d.id] = d;
  const groups = new Map();   // ci -> THREE.Group
  const stats = { builds: 0, disposes: 0, interiors: 0 };

  // static colliders (ci: -1 → never dropped by chunk disposal)
  for (const p of defs) {
    if (p.tunnelWall) continue;
    const T = PROP_TEMPLATES[p.template];
    const cLat = p.cityFront ? p.side * (13.15 + p.d / 2) : p.side * (Math.abs(p.latFront) + p.d / 2);
    p.centerLat = cLat;
    world.colliders.push({ ci: -1, s: p.s, lat: cLat, halfS: p.w / 2 + 0.25, halfLat: p.d / 2 + 0.25, kind: 'property', id: p.id, prop: true });
  }
  function padY(p) {
    // V3.6: pad height follows the FRONT edge (street side) so the door stays visible from the road and the
    // back of the house can tuck into the slope; the 2.5 m foundation closes the downhill side.
    const cLat = p.centerLat;
    let y = -1e9;
    for (const ds of [-p.w / 2, 0, p.w / 2]) y = Math.max(y, world.groundY(p.s + ds, p.latFront - p.side * 0.6));
    for (const ds of [-p.w / 2, 0, p.w / 2]) y = Math.max(y, world.groundY(p.s + ds, cLat));
    // weight the front edge: if the back is much higher, sit halfway so the house does not float
    const frontMax = Math.max(...[-p.w / 2, 0, p.w / 2].map((ds) => world.groundY(p.s + ds, p.latFront - p.side * 0.6)));
    return p.cityFront ? 0.15 : (p.tunnelWall ? 0 : Math.min(y, frontMax + 0.9) + 0.1);
  }
  function buildChunkProps(ci) {
    if (groups.has(ci)) return;
    const list = defs.filter((p) => p.ci === ci);
    if (!list.length) { groups.set(ci, null); return; }
    const grp = new THREE.Group(); grp.name = 'props_ci_' + ci;
    for (const p of list) {
      const ext = buildExterior(p, world, opts.mats);
      const f = track.sample(p.s, {});
      if (p.tunnelWall) {
        p.yPad = 0;
        ext.position.set(f.px + f.rx * p.side * 7.6, 0.05, f.pz + f.rz * p.side * 7.6);
        ext.rotation.y = f.yaw - p.side * Math.PI / 2;
      } else {
        p.yPad = padY(p);
        ext.position.set(f.px + f.rx * p.centerLat, p.yPad, f.pz + f.rz * p.centerLat);
        ext.rotation.y = f.yaw - p.side * Math.PI / 2;
      }
      ext.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
      grp.add(ext);
    }
    scene.add(grp); groups.set(ci, grp); stats.builds++;
  }
  // pre-build all chunks near the start (cheap: shared geos/mats)
  function update(s) {
    const cur = Math.floor(((((s % track.L) + track.L) % track.L) / world.chunkLen)) % world.NCH;
    for (let d = -1; d <= 3; d++) buildChunkProps((cur + d + world.NCH) % world.NCH);
    for (const [ci, grp] of [...groups.entries()]) {
      let dd = (ci - cur + world.NCH) % world.NCH; if (dd > world.NCH / 2) dd -= world.NCH;
      if (dd < -2 || dd > 4) { if (grp && grp.parent) scene.remove(grp); groups.delete(ci); stats.disposes++; }
    }
    world.propsBuilt = [...groups.values()].filter(Boolean).length;
  }
  // nearest front door to a walking point (s, lat) — world-space distance in metres
  function nearestDoor(s, lat, maxDist = 4.6) {
    let best = null, bestD = maxDist;
    for (const p of defs) {
      let ds = (p.s - s) % track.L; if (ds > track.L / 2) ds -= track.L; if (ds < -track.L / 2) ds += track.L;
      const doorLat = p.tunnelWall ? p.side * 7.6 : p.latFront;
      const dl = lat - doorLat;
      const d = Math.hypot(ds, dl);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best ? { prop: best, dist: +bestD.toFixed(2) } : null;
  }
  // target position to stand at (walk s, lat) when leaving an interior
  function doorStandPos(p) {
    const doorLat = p.tunnelWall ? p.side * 6.4 : p.latFront - p.side * 1.3;
    return { s: p.s, lat: doorLat };
  }
  function enter(id) {
    const p = byId[id]; if (!p) return null;
    const built = buildInterior(p, world);
    scene.add(built.group);
    interiorGroup = built.group; interiorInfo = { def: p, ...built };
    stats.interiors++;
    return interiorInfo;
  }
  function exit() { disposeInterior(); }
  function state() {
    return {
      total: defs.length, built: world.propsBuilt || 0, builds: stats.builds, disposes: stats.disposes, interiors: stats.interiors,
      interiorItems: interiorInfo ? interiorInfo.items : 0, interiorGroup: !!interiorGroup,
      biomeCounts: defs.reduce((m, p) => { m[p.biome] = (m[p.biome] || 0) + 1; return m; }, {}),
    };
  }
  update(0);
  return { list: defs, byId, update, nearestDoor, enter, exit, state, group: () => interiorGroup, info: () => interiorInfo, doorStandPos, INTERIOR_ORIGIN };
}
