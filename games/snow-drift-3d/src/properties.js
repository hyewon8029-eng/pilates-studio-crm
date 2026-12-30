// SNOW DRIFT 3D V4.0 — real-estate system: 76 drivable-walkable homes across the 5 biomes
// (alpine / rest / tunnel / coast / city), 7 exterior templates × themes, shared geometry/material caches
// (bounded, never re-allocated per house), streamed per chunk, plus full 3D walk-in interiors remastered as
// hotel-suite rooms: PBR herringbone wood floor · plaster + marble feature walls · cedar joinery ·
// beige modular sofa · glass + brass coffee table · wall-mounted TV on the wall facing the sofa ·
// ceiling cove lighting + pendant lamps · panoramic floor-to-ceiling window with a golden-hour view.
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

// V4.0 modern material palettes — stone / white stucco / cedar / graphite + brass, no primary colour blocks
const THEMES = [
  { id: 'nordic',  wall: 0xe9e5dd, accent: 0x8a6a4c, roof: 0x2f3338, floor: 0x9a7e60, sofa: 0xcfc4b2, bed: 0xefeae0 },
  { id: 'pine',    wall: 0xcfc8bb, accent: 0x4c5a4a, roof: 0x2a2f2c, floor: 0x8a6c4c, sofa: 0x9aa08c, bed: 0xe6e2d6 },
  { id: 'sunset',  wall: 0xe6d6c2, accent: 0xb0763c, roof: 0x3a3430, floor: 0xa07c54, sofa: 0xc4a58a, bed: 0xf0e6d6 },
  { id: 'marine',  wall: 0xdfe4e6, accent: 0x5c7a88, roof: 0x2c343c, floor: 0x9c8466, sofa: 0x8fa3ac, bed: 0xeaf0f2 },
  { id: 'neon',    wall: 0x3a3e45, accent: 0xc8a96a, roof: 0x202328, floor: 0x54585e, sofa: 0x8a8f98, bed: 0xd8d4ce },
  { id: 'sakura',  wall: 0xece2e0, accent: 0x9a6a72, roof: 0x3f3a3c, floor: 0xb08a6e, sofa: 0xc9b0ae, bed: 0xf4ecea },
  { id: 'amber',   wall: 0xe6dcc6, accent: 0xb8862e, roof: 0x35302a, floor: 0x9a7448, sofa: 0xbfa77e, bed: 0xf2ead8 },
  { id: 'slate',   wall: 0xa9b0b6, accent: 0x5a6f82, roof: 0x2a2e34, floor: 0x6f7680, sofa: 0x8e98a2, bed: 0xdce2e6 },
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
  // ---- unique price curve (cheapest studio = 1,000 coins, top penthouse near 20,000); every home has its own price
  const used = new Set();
  defs.forEach((p, i) => {
    const f = 0.82 + 0.42 * (i / defs.length);
    let price = Math.round((p.priceBase * f + p.garage * 240 + p.floors * 180) / 10) * 10;
    if (p.template === 'studio' && i === 0) price = 1000;
    while (used.has(price)) price += 10;
    used.add(price);
    p.price = price;
  });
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
  cyl: new THREE.CylinderGeometry(1, 1, 1, 14),
  sphere: new THREE.SphereGeometry(1, 14, 10),
  ico: new THREE.IcosahedronGeometry(1, 1),
  plane: new THREE.PlaneGeometry(1, 1),
};
let ASSETS = null;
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
function glowMat(hex, ei = 1.0, base = 0x1a1a1a) {
  return mat(`g:${hex}:${ei}:${base}`, { color: base, roughness: 0.4, metalness: 0.0, emissive: hex, emissiveIntensity: ei });
}
// ---- V4.0 PBR interior textures (Poly Haven CC0, cloned once per surface so repeat can follow the room size)
const TEXK = {};
function pbrTex(kind, rx, ry) {
  if (!ASSETS || !ASSETS.tex) return null;
  const src = { floor: 'woodFloor', floorN: 'woodFloorN', floorR: 'woodFloorR', marble: 'marble', marbleN: 'marbleN', marbleR: 'marbleR', plaster: 'plaster', plasterN: 'plasterN', plasterR: 'plasterR', cedar: 'cedar', cedarN: 'cedarN', cedarR: 'cedarR' }[kind];
  const base = ASSETS.tex[src];
  if (!base) return null;
  let t = TEXK[kind];
  if (!t) { t = base.clone(); t.userData.shared = true; t.wrapS = t.wrapT = THREE.RepeatWrapping; TEXK[kind] = t; }
  t.repeat.set(rx, ry);
  return t;
}
const INTERIOR_MATS = new Set();
function imat(key, opts) {
  if (!matCache.has(key)) { const m = new THREE.MeshStandardMaterial(opts); m.userData.shared = true; matCache.set(key, m); INTERIOR_MATS.add(m); }
  return matCache.get(key);
}
function setTexRepeat(m, keys, rx, ry) { for (const k of keys) if (m[k] && m[k].repeat) m[k].repeat.set(rx, ry); }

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

// ------------------------------------------------------------------ panoramic golden-hour views behind the suite windows
const VIEW_TEX = {};
function viewTexture(kind) {
  if (VIEW_TEX[kind]) return VIEW_TEX[kind];
  const W = 1024, H = 512;
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  const sky = x.createLinearGradient(0, 0, 0, H);
  const ridge = (pts, fill, alpha = 1) => { x.save(); x.globalAlpha = alpha; x.fillStyle = fill; x.beginPath(); x.moveTo(0, H); for (const [px, py] of pts) x.lineTo(px, py); x.lineTo(W, H); x.closePath(); x.fill(); x.restore(); };
  const sun = (sx, sy, r, c1, c2) => { const g = x.createRadialGradient(sx, sy, 0, sx, sy, r); g.addColorStop(0, c1); g.addColorStop(0.25, c2); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.beginPath(); x.arc(sx, sy, r, 0, 6.283); x.fill(); };
  if (kind === 'alpine') {
    // rose-gold dusk over slate snow peaks — deep blue zenith, warm horizon, dark forest foreground
    sky.addColorStop(0, '#132444'); sky.addColorStop(0.38, '#3a5078'); sky.addColorStop(0.58, '#8e6862');
    sky.addColorStop(0.70, '#d0905c'); sky.addColorStop(0.80, '#e9b684'); sky.addColorStop(1, '#6c7180');
    x.fillStyle = sky; x.fillRect(0, 0, W, H);
    sun(700, 318, 210, 'rgba(255,208,150,0.92)', 'rgba(255,136,76,0.40)');
    ridge([[0, 350], [110, 262], [215, 318], [350, 205], [455, 296], [590, 224], [710, 306], [840, 244], [1024, 318]], '#3c4f7a');
    ridge([[0, 404], [140, 336], [292, 388], [420, 312], [556, 376], [694, 322], [836, 388], [1024, 346]], '#26375e');
    ridge([[350, 205], [396, 256], [372, 298], [455, 296]], '#a9b6d0', 0.55);
    ridge([[590, 224], [640, 266], [604, 300], [710, 306]], '#b3bfd6', 0.5);
    // dark conifer foreground + valley mist
    ridge([[0, 512], [0, 452], [180, 434], [420, 458], [700, 438], [1024, 452], [1024, 512]], '#0e191a');
    x.fillStyle = 'rgba(233,182,132,0.14)'; x.fillRect(0, 372, W, 20);
    for (let i = 0; i < 44; i++) { const px = 14 + i * 24, ph = 40 + ((i * 7) % 4) * 14; x.fillStyle = i % 2 ? '#0c1718' : '#122020'; x.beginPath(); x.moveTo(px, 466); x.lineTo(px + 8, 466 - ph); x.lineTo(px + 16, 466); x.closePath(); x.fill(); }
  } else if (kind === 'coast') {
    // amber sun on a deep teal sea — sunset coast
    sky.addColorStop(0, '#1e2c4a'); sky.addColorStop(0.4, '#6a5a72'); sky.addColorStop(0.62, '#e88a52'); sky.addColorStop(0.72, '#ffcb86'); sky.addColorStop(1, '#28405a');
    x.fillStyle = sky; x.fillRect(0, 0, W, H);
    sun(430, 350, 260, 'rgba(255,232,190,1)', 'rgba(255,150,80,0.5)');
    x.fillStyle = '#0d2436'; x.fillRect(0, 372, W, H - 372);
    const sea = x.createLinearGradient(0, 372, 0, H); sea.addColorStop(0, '#ffb070'); sea.addColorStop(0.18, '#a4625a'); sea.addColorStop(0.55, '#1c3a52'); sea.addColorStop(1, '#0a1c2c');
    x.fillStyle = sea; x.fillRect(0, 372, W, H - 372);
    for (let i = 0; i < 26; i++) { x.fillStyle = `rgba(255,196,140,${0.55 - i * 0.02})`; x.fillRect(430 - (80 + i * 14) / 2 + Math.sin(i * 1.7) * 12, 382 + i * 5, 80 + i * 14, 2); }
    ridge([[0, 512], [0, 428], [90, 404], [190, 432], [260, 470], [300, 512]], '#0c1622');
    // palms
    for (const [px, hh] of [[220, 120], [250, 96]]) { x.strokeStyle = '#0b1420'; x.lineWidth = 5; x.beginPath(); x.moveTo(px, 430); x.quadraticCurveTo(px + 8, 430 - hh * 0.6, px + 20, 430 - hh); x.stroke(); for (let k = 0; k < 7; k++) { const a = -2.6 + k * 0.45; x.beginPath(); x.moveTo(px + 20, 430 - hh); x.quadraticCurveTo(px + 20 + Math.cos(a) * 34, 430 - hh + Math.sin(a) * 26, px + 20 + Math.cos(a) * 58, 430 - hh + Math.sin(a) * 30 + 22); x.lineWidth = 4; x.stroke(); } }
  } else if (kind === 'rest') {
    // forest dusk — layered conifer ridges, misty valley
    sky.addColorStop(0, '#3b5474'); sky.addColorStop(0.5, '#9aa7b4'); sky.addColorStop(0.75, '#e8c39a'); sky.addColorStop(1, '#5c6a5c');
    x.fillStyle = sky; x.fillRect(0, 0, W, H);
    sun(640, 300, 200, 'rgba(255,230,190,0.9)', 'rgba(255,170,110,0.4)');
    ridge([[0, 330], [200, 290], [420, 320], [640, 280], [860, 318], [1024, 296]], '#5d6b78');
    ridge([[0, 390], [180, 356], [380, 388], [600, 350], [820, 388], [1024, 362]], '#3c4e54');
    x.fillStyle = 'rgba(235,215,190,0.20)'; x.fillRect(0, 372, W, 26);
    ridge([[0, 512], [0, 430], [260, 408], [520, 432], [780, 408], [1024, 430], [1024, 512]], '#1d2c2a');
    for (let i = 0; i < 46; i++) { const px = i * 22 + (i % 3) * 5, ph = 66 + ((i * 5) % 5) * 22; x.fillStyle = i % 2 ? '#15221f' : '#1b2a26'; x.beginPath(); x.moveTo(px, 470); x.lineTo(px + 11, 470 - ph); x.lineTo(px + 22, 470); x.closePath(); x.fill(); }
  } else {
    // city night — deep navy sky, restrained amber/white/teal windows
    sky.addColorStop(0, '#070b16'); sky.addColorStop(0.55, '#0e1730'); sky.addColorStop(0.85, '#1c2a44'); sky.addColorStop(1, '#141b2a');
    x.fillStyle = sky; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(220,230,250,${0.2 + (i % 5) * 0.1})`; x.fillRect((i * 137) % W, (i * 53) % 220, 1.5, 1.5); }
    const cols = ['#0d1422', '#111a2c', '#0b101c'];
    for (let i = 0; i < 22; i++) {
      const bw = 34 + (i % 4) * 14, bh = 90 + ((i * 67) % 260), px = i * 48 - 10;
      x.fillStyle = cols[i % 3]; x.fillRect(px, H - bh, bw, bh);
      x.fillStyle = 'rgba(160,190,220,0.10)'; x.fillRect(px, H - bh, 2, bh);
      for (let r = H - bh + 10; r < H - 16; r += 14) for (let cc = px + 5; cc < px + bw - 6; cc += 9) if (((r * 7 + cc * 3 + i * 11) % 7) === 0) { x.fillStyle = (r + cc) % 3 === 0 ? '#ffd9a0' : ((r + cc) % 5 === 0 ? '#bfe3ea' : '#f0ead8'); x.fillRect(cc, r, 4, 6); }
    }
    x.fillStyle = '#0a0d14'; x.fillRect(0, H - 30, W, 30);
    x.fillStyle = 'rgba(200,169,106,0.55)'; x.fillRect(0, H - 32, W, 2);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.userData.shared = true;
  VIEW_TEX[kind] = t; return t;
}
const viewMat = {};
function viewMaterial(kind) {
  if (!viewMat[kind]) { viewMat[kind] = new THREE.MeshBasicMaterial({ map: viewTexture(kind), fog: false, color: 0xa6a098 }); viewMat[kind].userData.shared = true; }
  return viewMat[kind];
}

// ------------------------------------------------------------------ helpers
function box(group, material, x, y, z, sx, sy, sz) {
  const m = new THREE.Mesh(G.box, material); m.position.set(x, y, z); m.scale.set(sx, sy, sz); group.add(m); return m;
}

// ------------------------------------------------------------------ exterior of a single property (shared geometry)
function buildExterior(def, world, mats) {
  const g = new THREE.Group(); g.name = 'property_' + def.id;
  const T = PROP_TEMPLATES[def.template], th = def.theme;
  const { w, d, h } = def;
  const wallM = colMat(th.wall, 0.88, 0.03), accentM = colMat(th.accent, 0.72, 0.06), roofM = colMat(th.roof, 0.78, 0.12), floorM = colMat(th.floor, 0.74, 0.04);
  const winM = glowMat(0xffdca8, 0.95, 0x2a2118), darkM = colMat(0x15181d, 0.5, 0.35), doorM = colMat(0x1c2026, 0.5, 0.2);
  const trimM = colMat(0x272b31, 0.45, 0.5);
  const glassM = mat('glass', { color: 0x7e98ae, roughness: 0.05, metalness: 0.72, envMapIntensity: 1.25, transparent: true, opacity: 0.46, emissive: 0xffcf96, emissiveIntensity: 0.12 });
  const soffitM = glowMat(0xffd9a2, 1.9, 0x2a2216);
  const f = track_sample(def, world);
  if (def.tunnelWall) {
    // mall-arcade storefront set into the tunnel wall: matte black frame, bronze trim, warm glass, LED sign band
    const pg = g;
    box(pg, darkM, 0, 1.75, -0.22, w * 0.92, 3.3, 0.34);             // frame slab inset in wall
    box(pg, wallM, 0, 1.6, -0.04, w * 0.84, 2.9, 0.2);               // façade panel
    box(pg, doorM, -w * 0.18, 1.12, 0.08, 1.05, 2.24, 0.08);         // door
    box(pg, accentM, -w * 0.18, 2.3, 0.11, 1.35, 0.14, 0.1);         // door lintel
    box(pg, winM, w * 0.2, 1.65, 0.07, 1.9, 1.2, 0.05);              // warm window
    box(pg, trimM, w * 0.2, 1.65, 0.05, 2.14, 1.44, 0.04);           // window frame
    box(pg, accentM, 0, 2.95, 0.1, w * 0.86, 0.18, 0.12);            // awning strip
    box(pg, soffitM, w * 0.02, 3.12, 0.12, 0.62, 0.08, 0.08);        // porch light
    box(pg, soffitM, 0, 2.84, 0.16, w * 0.78, 0.05, 0.05);           // LED soffit line
    box(pg, floorM, 0, 0.2, 0.14, w * 0.84, 0.4, 0.24);              // step / baseboard
    return g;
  }
  const yPad = def.yPad || 0;
  // foundation down to -2.5 m below the pad → no sky gap under any house
  box(g, colMat(0x3d4046, 0.9, 0.06), 0, -1.25 - 0.05, -d * 0.5, w + 0.2, 2.5, d + 0.2);
  box(g, floorM, 0, 0.06, 0, w + 0.24, 0.12, d + 0.24);           // floor slab / porch skirt
  // main walls
  box(g, wallM, 0, h * 0.5 + 0.1, -d * 0.5, w, h, d);
  // cedar / bronze accent posts at the corners (low family homes) — towers get the lobby band instead
  if (def.template !== 'apartment' && def.template !== 'penthouse') {
    for (const sx of [-1, 1]) box(g, accentM, sx * (w * 0.5 - 0.09), h * 0.5 + 0.1, -0.09, 0.18, h, 0.18);
  } else {
    // vertical cedar fins on the podium frontage
    for (let k = 0; k < 7; k++) box(g, accentM, -w * 0.42 + k * (w * 0.84 / 6), 3.1, 0.045, 0.09, 3.4, 0.07);
  }
  // facade (local +Z is the street side): door + framed windows + porch
  const doorX = -w * 0.22;
  box(g, doorM, doorX, 1.18, 0.02, 1.05, 2.16, 0.1);
  box(g, accentM, doorX, 2.32, 0.05, 1.4, 0.12, 0.16);
  box(g, glowMat(0xffe2a8, 1.8, 0x2a2216), doorX + 0.78, 2.42, 0.12, 0.14, 0.14, 0.1); // porch lamp
  box(g, soffitM, doorX + 0.2, 2.5, 0.16, 1.9, 0.05, 0.07);                            // warm soffit light strip over the porch
  // big warm window with dark frame + mullion + sill
  box(g, winM, w * 0.18, 1.72, 0.015, w * 0.34, 1.15, 0.06);
  box(g, darkM, w * 0.18, 1.72, 0.005, w * 0.34 + 0.18, 1.15 + 0.16, 0.03);
  box(g, trimM, w * 0.18, 1.72, 0.05, 0.06, 1.15, 0.05);
  box(g, trimM, w * 0.18, 1.72, 0.05, w * 0.34, 0.05, 0.05);
  box(g, accentM, w * 0.18, 1.10, 0.09, w * 0.34 + 0.3, 0.07, 0.2);                     // sill
  if (h > 4.5) {
    box(g, winM, w * 0.18, 3.7, 0.015, w * 0.34, 1.0, 0.06);
    box(g, darkM, w * 0.18, 3.7, 0.005, w * 0.34 + 0.18, 1.16, 0.03);
  }
  // porch step
  box(g, colMat(0x8c9199, 0.85), doorX, 0.1, 0.42, 1.5, 0.18, 0.62);
  // roof / storeys by template
  if (def.template === 'chalet') {
    const rh = 2.4;
    const rg = new THREE.Mesh(G.gable, roofM); rg.position.set(0, h + 0.1, -d * 0.5); rg.scale.set(w + 1.3, rh, d + 1.0); g.add(rg);
    box(g, accentM, 0, h + 0.42, 0.14, w + 0.3, 0.24, 0.2);         // timber fascia
    // roof overhang soffit with warm LED line (indirect eave lighting)
    box(g, floorM, 0, h + 0.14, 0.42, w + 1.2, 0.1, 0.72);
    box(g, soffitM, 0, h + 0.085, 0.62, w * 0.9, 0.04, 0.05);
    // balcony with glass balustrade + timber rail on the 2nd level
    box(g, floorM, 0, h * 0.56, 0.24, w * 0.95, 0.12, 0.6);
    box(g, glassM, 0, h * 0.56 + 0.55, 0.5, w * 0.95, 0.86, 0.05);
    box(g, accentM, 0, h * 0.56 + 1.0, 0.5, w * 0.95, 0.07, 0.09);
    box(g, soffitM, 0, h * 0.56 + 0.9, 0.24, w * 0.84, 0.035, 0.05);
    // cedar cladding strip on the upper facade
    box(g, accentM, 0, h * 0.56 + 1.05, 0.03, w * 0.58, 0.9, 0.05);
    // stone chimney
    box(g, colMat(0x4a4d52, 0.9, 0.05), w * 0.28, h + rh * 0.72, -d * 0.78, 0.6, 1.7, 0.6);
  } else if (def.template === 'house') {
    const rg = new THREE.Mesh(G.gable, roofM); rg.position.set(0, h + 0.1, -d * 0.5); rg.scale.set(w + 1.2, 2.0, d + 0.9); g.add(rg);
    box(g, floorM, 0, h + 0.14, 0.42, w + 1.1, 0.1, 0.7);
    box(g, soffitM, 0, h + 0.085, 0.62, w * 0.86, 0.04, 0.05);
    box(g, colMat(0x4a4d52, 0.9, 0.05), -w * 0.24, h + 1.35, -d * 0.62, 0.55, 1.3, 0.55);
  } else if (!T.flatRoof) {
    const rg = new THREE.Mesh(G.gable, roofM); rg.position.set(0, h + 0.1, -d * 0.5); rg.scale.set(w + 1.2, 2.0, d + 0.9); g.add(rg);
  } else {
    box(g, roofM, 0, h + 0.22, -d * 0.5, w + 0.9, 0.3, d + 0.9);    // flat roof slab with overhang
    box(g, trimM, 0, h + 0.42, -d * 0.5, w + 0.94, 0.08, d + 0.94); // aluminium coping
    box(g, soffitM, 0, h + 0.05, 0.62, w * 0.84, 0.04, 0.05);       // warm soffit LED under the front overhang
    if (def.template === 'townhouse') {
      box(g, floorM, 0, h * 0.5 + 0.1, 0.24, w * 0.9, 0.1, 0.56);
      box(g, glassM, 0, h * 0.5 + 0.62, 0.48, w * 0.88, 0.8, 0.05);
      box(g, accentM, 0, h * 0.5 + 1.04, 0.48, w * 0.9, 0.07, 0.08);
    }
    if (def.template === 'villa') {
      box(g, glassM, 0.03, h * 0.5 + 1.05, 0.36, w * 0.86, 1.05, 0.08);   // upper glass balustrade
      box(g, accentM, 0.03, h * 0.5 + 1.62, 0.36, w * 0.88, 0.06, 0.1);   // bronze handrail
      box(g, accentM, w * 0.5 + 0.35, h * 0.5 + 0.55, -d * 0.3, 0.5, 5.2, d * 0.74); // side wing
      box(g, roofM, w * 0.5 + 0.35, h + 0.22, -d * 0.3, 0.9, 0.3, d * 0.8);
      box(g, winM, w * 0.5 + 0.62, h * 0.5 + 1.6, -d * 0.3, 0.06, 1.2, d * 0.5);
      box(g, soffitM, w * 0.5 + 0.35, h + 0.05, -d * 0.02, 0.86, 0.04, d * 0.68);
    }
    if (def.template === 'apartment' || def.template === 'penthouse') {
      // tower shaft with lit facade window grid (shared world facade textures) + lobby band
      const upperH = Math.max(4, h - 4.4);
      const vi = (def.num + (def.template === 'penthouse' ? 1 : 0)) % mats.windowMats.length;
      const shaft = new THREE.Mesh(facadeGeo(w - 0.3, upperH, vi), mats.windowMats[vi]);
      shaft.position.set(0, 4.4 + upperH / 2, -d / 2); g.add(shaft);
      box(g, roofM, 0, 4.4 + upperH + 0.2, -d * 0.5, w + 0.9, 0.35, d + 0.9);
      box(g, trimM, 0, 4.4 + upperH + 0.44, -d * 0.5, w + 0.94, 0.08, d + 0.94);
      box(g, colMat(0x1b1f26, 0.85), 0, 2.2, -d * 0.5, w + 0.06, 4.4, d + 0.06);   // podium
      box(g, glassM, w * 0.16, 1.95, 0.06, w * 0.5, 2.2, 0.1);                      // lobby glass
      box(g, trimM, w * 0.16, 1.95, 0.09, 0.07, 2.2, 0.08);
      box(g, accentM, 0, 3.5, 0.09, w * 0.94, 0.26, 0.14);                          // lobby band
      box(g, soffitM, 0, 3.32, 0.2, w * 0.86, 0.05, 0.06);                          // lobby soffit LED
      box(g, accentM, 0, h + 0.55, -d * 0.5, w * 0.6, 0.4, d * 0.5);               // rooftop plant room
      box(g, glowMat(th.accent === 0xc8a96a ? 0xffd9a2 : 0xd9b877, 1.7, 0x1a1712), 0, h - 0.15, 0.1, w * 0.9, 0.14, 0.1); // crown light
      if (def.template === 'penthouse') {
        box(g, glassM, 0, h - 1.6, 0.28, w * 0.9, 1.0, 0.08);
        box(g, glowMat(0xffd27a, 1.8, 0x1a1712), w * 0.38, h - 2.6, 0.12, 0.3, 0.5, 0.12);
      }
    }
  }
  // brass address plate beside the door
  box(g, darkM, doorX + 1.02, 1.78, 0.05, 0.56, 0.24, 0.06);
  box(g, glowMat(th.accent, 1.4, 0x1a1712), doorX + 1.02, 1.86, 0.085, 0.4, 0.045, 0.02);
  return g;
}
function track_sample(def, world) { return world.track.sample(def.s, {}); }

// ------------------------------------------------------------------ interior builder (walk-in hotel-suite room)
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
  const w = R.w, d = R.d, h = R.h, t = 0.14;
  const hw = w / 2, hd = d / 2;

  // ---------------- shell materials (PBR from Poly Haven CC0 textures; repeat follows the room size)
  const floorTex = pbrTex('floor', w / 2.0, d / 2.0), floorN = pbrTex('floorN', w / 2.0, d / 2.0), floorR = pbrTex('floorR', w / 2.0, d / 2.0);
  const wallTex = pbrTex('plaster', w / 2.6, h / 2.6), wallN = pbrTex('plasterN', w / 2.6, h / 2.6), wallR = pbrTex('plasterR', w / 2.6, h / 2.6);
  const sideTex = pbrTex('plaster', d / 2.6, h / 2.6), sideN = pbrTex('plasterN', d / 2.6, h / 2.6), sideR = pbrTex('plasterR', d / 2.6, h / 2.6);
  const marbTex = pbrTex('marble', 1.05, 0.85), marbN = pbrTex('marbleN', 1.05, 0.85), marbR = pbrTex('marbleR', 1.05, 0.85);
  const cedTex = pbrTex('cedar', 3.0, 1.0), cedN = pbrTex('cedarN', 3.0, 1.0), cedR = pbrTex('cedarR', 3.0, 1.0);

  const floorM = floorTex ? imat('i:floor', { map: floorTex, normalMap: floorN, roughnessMap: floorR, color: 0xdcc6ac, roughness: 1.0, metalness: 0.02, envMapIntensity: 0.5 })
    : colMat(th.floor, 0.68, 0.04);
  const wallFrontM = wallTex ? imat('i:wallF', { map: wallTex, normalMap: wallN, roughnessMap: wallR, color: 0xc6bcab, roughness: 0.95, metalness: 0.0, envMapIntensity: 0.32 })
    : colMat(th.wall, 0.9);
  const wallSideM = sideTex ? imat('i:wallS', { map: sideTex, normalMap: sideN, roughnessMap: sideR, color: 0xbdb3a1, roughness: 0.95, metalness: 0.0, envMapIntensity: 0.32 })
    : colMat(th.wall, 0.9);
  const wallAccentM = wallTex ? imat('i:wallA', { map: wallTex, normalMap: wallN, roughnessMap: wallR, color: 0xc3b49c, roughness: 0.95, metalness: 0.0, envMapIntensity: 0.32 })
    : colMat(th.wall, 0.9);
  const marbleM = marbTex ? imat('i:marble', { map: marbTex, normalMap: marbN, roughnessMap: marbR, color: 0xf1ede6, roughness: 0.55, metalness: 0.05, envMapIntensity: 0.95 })
    : colMat(0xe8e4dc, 0.4, 0.05);
  const ceilM = colMat(0x8b8376, 0.95);
  const cedarM = cedTex ? imat('i:cedar', { map: cedTex, normalMap: cedN, roughnessMap: cedR, color: 0x9a7654, roughness: 1.0, metalness: 0.0, envMapIntensity: 0.4 })
    : colMat(0x7a5a3c, 0.7, 0.04);
  const darkWoodM = colMat(0x2e2620, 0.62, 0.05);
  const brassM = colMat(0xb08d57, 0.28, 0.92);
  const steelM = colMat(0x9aa0a8, 0.32, 0.85);
  const blackM = colMat(0x101216, 0.45, 0.35);
  const fabricM = colMat(0x7a6955, 0.96, 0.0);           // taupe modular sofa
  const fabricLtM = colMat(0x93806a, 0.96, 0.0);
  const fabricAccM = colMat(th.accent, 0.95, 0.0);       // accent cushions / throw
  const linenM = colMat(0xf1ece2, 0.95, 0.0);
  const duvetM = colMat(0xdfd6c6, 0.95, 0.0);
  const headM = colMat(th.accent, 0.92, 0.0);
  const rugM = colMat(0x8f8070, 0.98, 0.0);
  const glassM = mat('i:glass', { color: 0xcfe0ea, roughness: 0.04, metalness: 0.25, envMapIntensity: 1.3, transparent: true, opacity: 0.16 });
  const tvGlassM = mat('i:tvglass', { color: 0x6a7e92, roughness: 0.05, metalness: 0.6, envMapIntensity: 1.3, transparent: true, opacity: 0.22 });
  const lampM = glowMat(0xffd9a8, 2.2, 0x2a2318);
  const ledM = glowMat(0xffd7a0, 2.0, 0x2a2318);
  const ledCoolM = glowMat(0xe8f0ff, 1.5, 0x22242a);
  const screenCanvas = (() => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 144; const x = c.getContext('2d');
    const sk = x.createLinearGradient(0, 0, 0, 144); sk.addColorStop(0, '#0b1a2e'); sk.addColorStop(0.55, '#1d3d5c'); sk.addColorStop(0.75, '#d9793e'); sk.addColorStop(1, '#ffca86'); x.fillStyle = sk; x.fillRect(0, 0, 256, 144);
    x.fillStyle = 'rgba(255,226,180,0.9)'; x.beginPath(); x.arc(170, 88, 14, 0, 6.283); x.fill();
    x.fillStyle = '#0c1a26'; x.fillRect(0, 104, 256, 40); x.fillStyle = 'rgba(255,190,130,0.5)'; for (let i = 0; i < 6; i++) x.fillRect(150 - i * 8, 108 + i * 5, 40 + i * 16, 2);
    x.fillStyle = '#0a1018'; x.beginPath(); x.moveTo(0, 144); x.lineTo(0, 100); x.lineTo(60, 92); x.lineTo(90, 112); x.lineTo(40, 144); x.closePath(); x.fill();
    const tt = new THREE.CanvasTexture(c); tt.colorSpace = THREE.SRGBColorSpace; tt.userData.shared = true; return tt;
  })();
  const tvScreenM = imat('i:tvscreen', { color: 0x000000, emissive: 0xffffff, emissiveMap: screenCanvas, emissiveIntensity: 0.75, roughness: 0.2, metalness: 0.1 });

  // ---------------- shell: floor · ceiling · walls
  box(g, floorM, 0, -0.05, 0, w + t * 2, 0.1, d + t * 2);
  box(g, ceilM, 0, h + 0.05, 0, w + t * 2, 0.1, d + t * 2);
  // back wall (-Z): window zone left/centre (accent plaster), bed feature wall right (marble)
  const winX = -hw + 1.0 , winW = Math.min(3.5, w * 0.46), winH = h - 0.62, winY = 0.30 + winH / 2;
  // marble feature panel behind the bed: spans from the window's right edge to the right wall
  const featX0 = winX + winW / 2 + 0.06, featX1 = hw;
  const featX = (featX0 + featX1) / 2, featW = featX1 - featX0;
  box(g, wallAccentM, (winX - winW / 2 - hw) / 2, h / 2, -hd - t / 2, Math.max(0.4, (winX - winW / 2) + hw), h, t);   // left of window
  box(g, marbleM, featX, h / 2, -hd - t / 2 + 0.045, featW, h, t + 0.09);                                             // marble feature wall (bed)
  box(g, wallAccentM, winX, 0.14, -hd - t / 2, winW, 0.28, t);                                                                        // sill wall under the panorama
  box(g, wallAccentM, winX, h - 0.14, -hd - t / 2, winW, 0.28, t);                                                                    // header above the panorama
  // front wall (+Z) with door opening (door at -w*0.3) — two piers + lintel band
  const doorX = -w * 0.3;
  box(g, wallFrontM, (doorX - 0.55 - hw) / 2, h / 2, hd + t / 2, Math.max(0.2, (doorX - 0.55) + hw), h, t);
  box(g, wallFrontM, (doorX + 0.55 + hw) / 2, h / 2, hd + t / 2, Math.max(0.2, hw - (doorX + 0.55)), h, t);
  box(g, wallFrontM, doorX, h - 0.2, hd + t / 2, 1.1, 0.4, t);
  // side walls
  box(g, wallSideM, -hw - t / 2, h / 2, 0, t, h, d + t * 2);
  box(g, wallSideM, hw + t / 2, h / 2, 0, t, h, d + t * 2);
  // skirting boards (dark)
  box(g, darkWoodM, 0, 0.06, hd - 0.02, w, 0.12, 0.04);
  box(g, darkWoodM, -hw + 0.02, 0.06, 0, 0.04, 0.12, d);
  box(g, darkWoodM, hw - 0.02, 0.06, 0, 0.04, 0.12, d);

  // ---------------- panoramic floor-to-ceiling window (back wall, facing -Z)
  const winKind = def.biome === 'tunnel' ? 'city' : (def.biome === 'rest' ? 'rest' : def.biome);
  const view = new THREE.Mesh(G.plane, viewMaterial(winKind));
  view.position.set(winX, winY, -hd - 1.6); view.scale.set(winW * 2.6 + 4.0, winH * 2.2 + 1.6, 1); g.add(view);
  const glassPane = box(g, tvGlassM, winX, winY, -hd + 0.05, winW, winH, 0.02);
  // aluminium frame + mullions
  box(g, blackM, winX, winY + winH / 2 + 0.03, -hd + 0.02, winW + 0.12, 0.08, 0.1);
  box(g, blackM, winX, winY - winH / 2 - 0.03, -hd + 0.02, winW + 0.12, 0.08, 0.1);
  for (const sx of [-1, 1]) box(g, blackM, winX + sx * (winW / 2 + 0.03), winY, -hd + 0.02, 0.08, winH + 0.1, 0.1);
  for (const mx of [-winW / 6, winW / 6]) box(g, blackM, winX + mx, winY, -hd + 0.04, 0.05, winH, 0.06);
  box(g, blackM, winX, winY + winH * 0.34, -hd + 0.04, winW, 0.045, 0.06);
  // sheer curtains at both edges + rail
  box(g, blackM, winX, h - 0.1, -hd + 0.2, winW + 0.9, 0.04, 0.06);
  for (const sx of [-1, 1]) {
    for (let k = 0; k < 2; k++) box(g, linenM, winX + sx * (winW / 2 + 0.18 + k * 0.09), h / 2 + 0.02, -hd + 0.2, 0.09, h - 0.24, 0.08);
  }

  // ---------------- ceiling: perimeter cove lighting + linear slot
  const coveY = h - 0.09, ins = 0.35;
  box(g, ledM, 0, coveY, -hd + ins, w - ins * 2, 0.035, 0.05);
  box(g, ledM, 0, coveY, hd - ins, w - ins * 2, 0.035, 0.05);
  box(g, ledM, -hw + ins, coveY, 0, 0.05, 0.035, d - ins * 2);
  box(g, ledM, hw - ins, coveY, 0, 0.05, 0.035, d - ins * 2);
  box(g, ceilM, 0, h - 0.02, 0, w * 0.62, 0.05, d * 0.5);             // recessed ceiling tray (reads as a cove step)
  box(g, ledCoolM, 0, h - 0.055, 0, 0.05, 0.02, d * 0.42);            // slim linear light slot

  // ---------------- bed zone (right-back), headboard on the marble feature wall
  const bx = featX, bz = -hd + 1.28;
  const bedW = Math.min(1.9, featW - 0.42);                    // mattress width fitted to the feature wall
  const bwK = bedW / 1.9;
  box(g, darkWoodM, bx, 0.16, bz, bedW + 0.1, 0.28, 2.22);            // platform frame
  box(g, brassM, bx, 0.035, bz, bedW - 0.02, 0.05, 2.1);              // brass plinth shadow gap
  box(g, linenM, bx, 0.42, bz, bedW, 0.26, 2.1);                      // mattress
  box(g, duvetM, bx, 0.585, bz + 0.18, bedW + 0.04, 0.10, 1.66);      // duvet
  box(g, duvetM, bx, 0.52, bz + 1.0, bedW + 0.04, 0.24, 0.1);         // duvet drape at the foot
  box(g, fabricAccM, bx, 0.65, bz + 0.72, bedW + 0.08, 0.05, 0.5);    // throw / bed runner
  for (const px of [-0.52 * bwK, 0.52 * bwK]) {
    box(g, linenM, bx + px, 0.68, bz - 0.82, 0.78 * bwK, 0.16, 0.42);    // pillows (white)
    box(g, fabricLtM, bx + px * 0.9, 0.80, bz - 0.66, 0.62 * bwK, 0.14, 0.34); // accent pillow
  }
  box(g, headM, bx, 0.82, bz - 1.13, bedW + 0.26, 1.28, 0.1);          // upholstered headboard panel
  box(g, brassM, bx, 1.49, bz - 1.13, bedW + 0.28, 0.035, 0.11);       // brass cap line
  // bedside tables + pendant lamps (only where the wall has room beside the bed)
  for (const sx of [-1, 1]) {
    const nx = bx + sx * (bedW / 2 + 0.34), nz = bz - 0.86;
    if (nx + 0.28 > hw - 0.04 || nx - 0.28 < featX0 + 0.02) continue;
    box(g, darkWoodM, nx, 0.28, nz, 0.52, 0.42, 0.44);
    box(g, marbleM, nx, 0.505, nz, 0.54, 0.035, 0.46);
    box(g, brassM, nx, 0.62, nz, 0.1, 0.18, 0.1);                        // small object
    box(g, blackM, nx, h - 0.5, nz, 0.022, 0.98, 0.022);                 // pendant rod
    box(g, blackM, nx, h - 0.36, nz, 0.16, 0.04, 0.16);                  // shade cap
    const bulb = new THREE.Mesh(G.sphere, lampM); bulb.scale.setScalar(0.075); bulb.position.set(nx, 1.48, nz); g.add(bulb);
  }

  // ---------------- lounge zone: modular sofa facing the left wall, glass + brass coffee table, wall-mounted TV
  const tvX = -hw + 0.05, tvZ = -0.15;
  const sxc = -w * 0.06, sz = -0.15;                                  // sofa centre (seat faces -X toward the TV wall)
  // sofa: base, back, arms, 3 seat + 3 back cushions, scatter pillows
  box(g, darkWoodM, sxc, 0.07, sz, 0.98, 0.14, 2.42);                  // plinth
  box(g, fabricM, sxc, 0.26, sz, 1.0, 0.24, 2.38);                     // base
  box(g, fabricM, sxc + 0.42, 0.62, sz, 0.2, 0.62, 2.38);              // backrest
  box(g, fabricM, sxc, 0.5, sz - 1.13, 1.0, 0.5, 0.16);                // arm (far)
  box(g, fabricM, sxc, 0.5, sz + 1.13, 1.0, 0.5, 0.16);                // arm (near)
  for (const c of [-0.72, 0, 0.72]) {
    box(g, fabricLtM, sxc - 0.02, 0.45, sz + c, 0.86, 0.18, 0.70);    // seat cushion
    const bc = box(g, fabricLtM, sxc + 0.30, 0.74, sz + c, 0.17, 0.46, 0.69); bc.rotation.z = -0.16; // back cushion, leaning
  }
  for (const c of [-0.84, 0.84]) { const sp = box(g, fabricAccM, sxc + 0.14, 0.68, sz + c, 0.13, 0.34, 0.34); sp.rotation.x = c > 0 ? 0.3 : -0.3; }  // scatter pillows
  for (const c of [-0.4, 0.4]) { const sp = box(g, linenM, sxc + 0.18, 0.66, sz + c, 0.12, 0.3, 0.3); sp.rotation.x = c > 0 ? -0.22 : 0.22; }
  box(g, fabricAccM, sxc, 0.55, sz + 1.215, 0.86, 0.05, 0.06);        // throw draped over the near arm
  // rounded rolls soften the modular silhouette (seat front, backrest top, arm bolsters)
  const roll = (x, y, z, r, len, axis) => { const m = new THREE.Mesh(G.cyl, fabricLtM); m.position.set(x, y, z); if (axis === 'z') { m.rotation.x = Math.PI / 2; m.scale.set(r, len, r); } else { m.rotation.z = Math.PI / 2; m.scale.set(r, len, r); } g.add(m); return m; };
  roll(sxc - 0.45, 0.50, sz, 0.085, 2.06, 'z');
  const backRoll = new THREE.Mesh(G.cyl, fabricM); backRoll.position.set(sxc + 0.43, 0.95, sz); backRoll.rotation.x = Math.PI / 2; backRoll.scale.set(0.11, 2.36, 0.11); g.add(backRoll);
  for (const sgn of [-1, 1]) roll(sxc, 0.78, sz + sgn * 1.13, 0.085, 0.98, 'x');
  // rug under the lounge
  box(g, rugM, sxc - 0.45, 0.012, sz, 2.5, 0.012, 3.0);
  // glass + brass coffee table
  const ctx0 = sxc - 1.15, ctz = sz;
  box(g, glassM, ctx0, 0.40, ctz, 0.72, 0.025, 1.24);
  box(g, brassM, ctx0, 0.385, ctz, 0.74, 0.02, 1.26).visible = false;  // (frame reads from the rails below)
  for (const dz of [-0.58, 0.58]) for (const dx of [-0.32, 0.32]) box(g, brassM, ctx0 + dx, 0.20, ctz + dz, 0.03, 0.40, 0.03);
  box(g, brassM, ctx0, 0.38, ctz - 0.58, 0.68, 0.025, 0.025);
  box(g, brassM, ctx0, 0.38, ctz + 0.58, 0.68, 0.025, 0.025);
  box(g, brassM, ctx0, 0.1, ctz, 0.03, 0.025, 1.16);
  box(g, blackM, ctx0 - 0.08, 0.44, ctz - 0.18, 0.34, 0.05, 0.26);      // coffee-table book stack
  box(g, colMat(0xb9a88f, 0.5, 0.1), ctx0 + 0.08, 0.475, ctz + 0.24, 0.28, 0.11, 0.28); // ceramic bowl
  // wall-mounted TV on the left wall (opposite the sofa) + media console + soundbar + bias light
  box(g, blackM, tvX + 0.07, 1.52, tvZ, 0.07, 1.0, 1.78);
  box(g, blackM, tvX + 0.10, 1.52, tvZ, 0.02, 1.08, 1.88);              // bezel
  box(g, tvScreenM, tvX + 0.115, 1.52, tvZ, 0.012, 0.94, 1.72);         // screen (shows a golden-hour scene)
  box(g, ledCoolM, tvX + 0.05, 2.12, tvZ, 0.02, 0.03, 1.8);             // TV bias light strip
  box(g, darkWoodM, tvX + 0.28, 0.30, tvZ, 0.46, 0.40, 2.2);            // media console
  box(g, cedarM, tvX + 0.28, 0.52, tvZ, 0.48, 0.035, 2.24);             // cedar top
  box(g, blackM, tvX + 0.28, 0.63, tvZ, 0.09, 0.06, 1.2);               // soundbar
  box(g, colMat(0xd6cfc2, 0.6, 0.05), tvX + 0.5, 0.78, tvZ - 0.7, 0.14, 0.42, 0.22);   // vase
  box(g, colMat(0x2a3a30, 0.9, 0.0), tvX + 0.5, 1.12, tvZ - 0.7, 0.3, 0.32, 0.3);      // plant sprigs in vase

  // ---------------- armchair near the window + floor lamp
  const ax = -w * 0.38, az = -hd + 1.0;
  box(g, fabricM, ax, 0.24, az, 0.78, 0.34, 0.78);
  box(g, fabricLtM, ax, 0.44, az, 0.68, 0.1, 0.66);
  box(g, fabricM, ax, 0.62, az - 0.33, 0.78, 0.62, 0.16);
  box(g, fabricM, ax - 0.36, 0.44, az, 0.12, 0.42, 0.7);
  box(g, fabricM, ax + 0.36, 0.44, az, 0.12, 0.42, 0.7);
  const lpx = Math.max(-hw + 0.32, ax - 0.62), lpz = az - 0.05;
  box(g, blackM, lpx, 0.9, lpz, 0.04, 1.8, 0.04);                       // floor lamp pole
  box(g, blackM, lpx, 0.02, lpz, 0.32, 0.04, 0.32);
  box(g, lampM, lpx, 1.86, lpz, 0.34, 0.26, 0.34);                      // lamp shade (emissive)
  // tall plant in the front-left corner (by the entry, clear of the lounge)
  const plX = -hw + 0.4, plZ = hd - 0.42;
  box(g, colMat(0x3a3632, 0.8, 0.1), plX, 0.24, plZ, 0.42, 0.48, 0.42);
  box(g, colMat(0x24382c, 0.9, 0.0), plX, 0.95, plZ, 0.5, 0.95, 0.5);
  const fl1 = new THREE.Mesh(G.ico, colMat(0x2c4536, 0.9, 0.0)); fl1.position.set(plX - 0.2, 1.32, plZ + 0.1); fl1.scale.setScalar(0.34); g.add(fl1);
  const fl2 = new THREE.Mesh(G.ico, colMat(0x24382c, 0.9, 0.0)); fl2.position.set(plX + 0.18, 1.45, plZ - 0.08); fl2.scale.setScalar(0.3); g.add(fl2);

  // ---------------- kitchen (front-right): cedar base cabinets, marble counter + backsplash, sink, faucet, fridge
  const fridgeX = hw - 0.44, fridgeZ = hd - 0.44;
  const kx0 = doorX + 2.38, kx1 = hw - 0.95;
  const kw = Math.max(0.9, kx1 - kx0), kx = (kx0 + kx1) / 2, kz = hd - 0.36;
  box(g, cedarM, kx, 0.44, kz, kw, 0.82, 0.62);                         // base cabinets
  box(g, marbleM, kx, 0.885, kz - 0.01, kw + 0.06, 0.05, 0.66);         // stone counter
  box(g, marbleM, kx, 1.32, hd - 0.045, kw, 0.84, 0.04);                // backsplash slab
  box(g, blackM, kx, 1.86, hd - 0.2, kw, 0.36, 0.36);                   // upper cabinets (matte black)
  box(g, ledM, kx, 1.66, hd - 0.24, kw * 0.9, 0.03, 0.04);              // under-cabinet warm LED line
  // sink + faucet
  box(g, steelM, kx - kw * 0.2, 0.915, kz - 0.02, Math.min(0.52, kw * 0.34), 0.02, 0.42);
  box(g, steelM, kx - kw * 0.2, 1.06, kz + 0.24, 0.035, 0.3, 0.035);
  box(g, steelM, kx - kw * 0.2, 1.2, kz + 0.16, 0.035, 0.035, 0.2);
  // stool pair (brass + fabric)
  for (const dz of [-Math.min(0.6, kw * 0.28), Math.min(0.6, kw * 0.28)]) {
    box(g, fabricAccM, kx + dz, 0.66, kz - 0.74, 0.42, 0.08, 0.42);
    box(g, brassM, kx + dz, 0.33, kz - 0.74, 0.04, 0.64, 0.04);
    box(g, brassM, kx + dz, 0.02, kz - 0.74, 0.32, 0.03, 0.32);
  }
  // fridge: brushed steel with a black glass panel
  box(g, steelM, fridgeX, 1.02, fridgeZ, 0.8, 2.02, 0.72);
  box(g, blackM, fridgeX, 1.02, fridgeZ - 0.37, 0.7, 1.9, 0.02);
  box(g, steelM, fridgeX - 0.3, 1.2, fridgeZ - 0.39, 0.03, 0.6, 0.04);

  // ---------------- entry (front wall) — door, hardware, console table
  box(g, darkWoodM, doorX, 1.08, hd - 0.02, 1.0, 2.16, 0.08);
  box(g, cedarM, doorX, 1.08, hd - 0.07, 0.86, 1.96, 0.04);
  box(g, brassM, doorX + 0.36, 1.05, hd - 0.11, 0.035, 0.24, 0.05);     // handle
  box(g, glowMat(0xffe2a8, 1.6, 0x2a2318), doorX, 2.36, hd - 0.1, 0.14, 0.1, 0.06); // entry downlight
  box(g, darkWoodM, doorX + 1.55, 0.82, hd - 0.24, 1.15, 0.06, 0.32);   // entry console
  box(g, brassM, doorX + 1.55, 0.42, hd - 0.24, 0.04, 0.8, 0.04);
  box(g, colMat(0xd6cfc2, 0.6, 0.05), doorX + 1.2, 0.99, hd - 0.24, 0.12, 0.28, 0.12);

  // ---------------- lights (warm key + soft fill; enabled only while inside)
  const key = new THREE.PointLight(0xffdcb0, 0, 18, 1.15); key.position.set(0.2, 1.75, 0.5); g.add(key);
  const fill = new THREE.PointLight(0xffc890, 0, 9, 1.6); fill.position.set(tvX + 0.7, 1.35, tvZ); g.add(fill);
  const cove = new THREE.PointLight(0xffd2a0, 0, 12, 1.3); cove.position.set(winX + 0.4, 1.9, -hd + 1.4); g.add(cove);
  let items = 0; g.traverse((o) => { if (o.isMesh) items++; });
  return { group: g, bounds: { w, d, h }, door: { x: doorX, z: hd - 0.62 }, lights: { key, fill, cove }, items, viewKind: winKind };
}

// ------------------------------------------------------------------ property system (streaming + colliders + interior)
export function createProperties(scene, track, world, opts = {}) {
  const defs = opts.defs;
  ASSETS = opts.assets || null;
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
    const cLat = p.centerLat;
    let y = -1e9;
    for (const ds of [-p.w / 2, 0, p.w / 2]) y = Math.max(y, world.groundY(p.s + ds, p.latFront - p.side * 0.6));
    for (const ds of [-p.w / 2, 0, p.w / 2]) y = Math.max(y, world.groundY(p.s + ds, cLat));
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
