// Procedural texture factory — every texture is generated at runtime on a canvas.
// No external image assets, fully offline / WebView friendly.
import * as THREE from 'three';

export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2(ix, iy, seed) {
  let h = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 144665) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967295;
}

// Tileable value noise: (x,y) in lattice units, wraps with integer period.
function vnoise(x, y, period, seed) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const w = (v) => ((v % period) + period) % period;
  const x0 = w(ix), x1 = w(ix + 1), y0 = w(iy), y1 = w(iy + 1);
  const a = hash2(x0, y0, seed), b = hash2(x1, y0, seed);
  const c = hash2(x0, y1, seed), d = hash2(x1, y1, seed);
  return (a + (b - a) * sx) * (1 - sy) + (c + (d - c) * sx) * sy;
}

// Tileable fbm. (u,v) in [0,1) tile space, baseFreq integer, octaves keep integer periods.
export function fbm(u, v, baseFreq, octaves, seed, gain = 0.5) {
  let sum = 0, amp = 1, norm = 0, f = baseFreq;
  for (let o = 0; o < octaves; o++) {
    sum += amp * vnoise(u * f, v * f, f, seed + o * 17);
    norm += amp; amp *= gain; f *= 2;
  }
  return sum / norm;
}

function canvasTex(canvas, { srgb = true, repeat = true, aniso = 8, flipY = true } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (repeat) { t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping; }
  t.anisotropy = aniso;
  t.flipY = flipY;
  t.needsUpdate = true;
  return t;
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

// heightFn(u,v) -> [0..1]; returns RGBA normal map canvas texture (OpenGL convention, +Y up)
function normalFromHeight(heightFn, size, strength, repeat = true) {
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const d = img.data;
  const H = new Float32Array(size * size);
  const step = 1 / size;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      H[y * size + x] = heightFn(x * step, y * step);
    }
  }
  const at = (x, y) => H[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const du = (at(x + 1, y) - at(x - 1, y)) * size * 0.5; // dH/du (u = col)
      const dr = (at(x, y + 1) - at(x, y - 1)) * size * 0.5; // dH/drow
      // v = 1 - row (flipY), so dH/dv = -dr ; green = -dH/dv = dr
      let nx = -du * strength, ny = dr * strength, nz = 1.0;
      const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
      const i = (y * size + x) * 4;
      d[i] = (nx * 0.5 + 0.5) * 255;
      d[i + 1] = (ny * 0.5 + 0.5) * 255;
      d[i + 2] = (nz * 0.5 + 0.5) * 255;
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvasTex(c, { srgb: false, repeat });
}

// ---------------------------------------------------------------- snow (terrain)
export function makeSnowTextures() {
  const size = 512;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size, v = y / size;
      const big = fbm(u, v, 4, 5, 11);
      const fine = fbm(u, v, 32, 3, 23);
      const ridge = Math.abs(fbm(u, v, 8, 4, 37) - 0.5) * 2;
      let t = big * 0.55 + (1 - ridge) * 0.14 + fine * 0.31;
      const spark = hash2(x, y, 5) > 0.9965 ? 20 : 0;
      // cool blue troughs, warm white crests
      const i = (y * size + x) * 4;
      d[i] = Math.min(255, 212 + t * 28 + spark);
      d[i + 1] = Math.min(255, 219 + t * 24 + spark);
      d[i + 2] = Math.min(255, 235 + t * 15 + spark * 0.8);
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const map = canvasTex(c, { srgb: true });
  const normalMap = normalFromHeight((u, v) => fbm(u, v, 6, 4, 51) * 0.62 + fbm(u, v, 28, 3, 73) * 0.38, 256, 0.010);
  return { map, normalMap };
}

// ---------------------------------------------------------------- road (3 lanes, 14m wide x 16m tile)
export const ROAD_W = 14;
export const ROAD_TILE = 16;

function trackMaskAt(u, v) {
  // three lanes, two wheel ruts each, with gentle waviness along v (tileable)
  const lanes = [0.5 - 3.6 / ROAD_W, 0.5, 0.5 + 3.6 / ROAD_W];
  const wig = Math.sin(v * Math.PI * 2 * 2) * 0.004 + Math.sin(v * Math.PI * 2 * 5 + 1.3) * 0.002;
  let m = 0;
  for (let i = 0; i < 3; i++) {
    for (const s of [-1, 1]) {
      const cu = lanes[i] + s * (0.78 / ROAD_W) + wig;
      let du = Math.abs(u - cu) * ROAD_W; // meters
      m = Math.max(m, Math.exp(-(du * du) / (0.62 * 0.62)));
    }
  }
  return m;
}

export function makeRoadTextures() {
  const W = 1024, Hh = 1024;
  const c = makeCanvas(W, Hh);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(W, Hh);
  const d = img.data;
  for (let y = 0; y < Hh; y++) {
    for (let x = 0; x < W; x++) {
      const u = x / W, v = y / Hh; // u across road, v along road
      const track = trackMaskAt(u, v);
      const lumps = fbm(u, v, 8, 4, 91);
      const fine = fbm(u, v, 48, 3, 97);
      const packed = fbm(u, v, 16, 3, 131);
      const edgeSnow = Math.max(0, (Math.abs(u - 0.5) - 0.40) / 0.1); // 0 center .. 1 shoulder
      // packed snow base (blue-white)
      let r = 196 + packed * 38 + fine * 10;
      let g = 204 + packed * 34 + fine * 10;
      let b = 220 + packed * 26 + fine * 8;
      // slushy rut → wet dark asphalt showing through
      const wet = Math.max(0, track - 0.25) / 0.75;
      const asW = Math.min(1, wet * (0.55 + 0.5 * lumps) + edgeSnow * 0.0);
      const ar = 46 + lumps * 22, ag = 50 + lumps * 22, ab = 60 + lumps * 24;
      // ice sheen inside ruts (bluish glass)
      const ice = wet * (1 - lumps) * 0.55;
      r = r * (1 - asW) + ar * asW; g = g * (1 - asW) + ag * asW; b = b * (1 - asW) + ab * asW;
      r = r * (1 - ice) + 120 * ice; g = g * (1 - ice) + 140 * ice; b = b * (1 - ice) + 170 * ice;
      // deeper snow near the guardrails
      const es = Math.min(1, edgeSnow * 1.6);
      r = r * (1 - es * 0.5) + 235 * es * 0.5;
      g = g * (1 - es * 0.5) + 238 * es * 0.5;
      b = b * (1 - es * 0.5) + 244 * es * 0.5;
      const i = (y * W + x) * 4;
      d[i] = Math.max(0, Math.min(255, r));
      d[i + 1] = Math.max(0, Math.min(255, g));
      d[i + 2] = Math.max(0, Math.min(255, b));
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  // wear the paint / snow speckles over the surface — drawn BEFORE lane markings so paint stays readable
  const rnd = mulberry32(777);
  for (let k = 0; k < 2600; k++) {
    const x = rnd() * W, y = rnd() * Hh, rr = 1 + rnd() * 3.2;
    ctx.fillStyle = `rgba(210,218,232,${0.25 + rnd() * 0.4})`;
    ctx.beginPath(); ctx.arc(x, y, rr, 0, 6.283); ctx.fill();
  }

  // lane markings — dashed dividers, solid worn edges. Road 14m -> 64 px per meter.
  const pxm = W / ROAD_W;
  const drawLineV = (uCenter, widths, alpha, dash, rgb = [240, 243, 248]) => {
    ctx.save();
    ctx.fillStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha})`;
    const x = uCenter * W;
    const wpx = widths * pxm;
    if (!dash) {
      ctx.fillRect(x - wpx / 2, 0, wpx, Hh);
    } else {
      const m2px = Hh / ROAD_TILE;
      for (let k = 0; k < 2; k++) {
        const y0 = (k * 8 + 0.5) * m2px;
        ctx.fillRect(x - wpx / 2, y0, wpx, 3.6 * m2px);
      }
    }
    ctx.restore();
  };
  drawLineV(0.5 - 1.8 / ROAD_W, 0.16, 0.82, true, [246, 203, 92]);
  drawLineV(0.5 + 1.8 / ROAD_W, 0.16, 0.82, true, [246, 203, 92]);
  drawLineV(0.5 - 5.05 / ROAD_W, 0.18, 0.62, false);
  drawLineV(0.5 + 5.05 / ROAD_W, 0.18, 0.62, false);

  const map = canvasTex(c, { srgb: true });
  map.repeat.set(1, 1);

  // normal map: snow lumps + ruts pressed in + tiny chunkiness
  const normalMap = normalFromHeight((u, v) => {
    const track = trackMaskAt(u, v);
    const lumps = fbm(u, v, 4, 4, 91);
    const fine = fbm(u, v, 16, 2, 97);
    // ruts are gentle depressions; soft snow undulation + light packed-chunk grain
    return lumps * 0.6 + fine * 0.14 - track * 0.22;
  }, 512, 0.012);

  return { map, normalMap };
}

// ---------------------------------------------------------------- foliage / bark / guardrail / carbon / rim
export function makeBarkTexture() {
  const s = 256, c = makeCanvas(s, s), ctx = c.getContext('2d');
  const img = ctx.createImageData(s, s), d = img.data;
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const u = x / s, v = y / s;
    const streak = fbm(u, v, 16, 3, 201);
    const streakX = fbm(u, v, 48, 2, 205);
    const t = streak * 0.6 + streakX * 0.4;
    const i = (y * s + x) * 4;
    d[i] = 52 + t * 54; d[i + 1] = 36 + t * 40; d[i + 2] = 26 + t * 30; d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return canvasTex(c, { srgb: true });
}

export function makeNeedlesTexture() {
  const s = 256, c = makeCanvas(s, s), ctx = c.getContext('2d');
  const img = ctx.createImageData(s, s), d = img.data;
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const u = x / s, v = y / s;
    const n = fbm(u, v, 10, 4, 301);
    const n2 = fbm(u, v, 40, 2, 313);
    const t = n * 0.6 + n2 * 0.4;
    const i = (y * s + x) * 4;
    d[i] = 18 + t * 34; d[i + 1] = 52 + t * 62; d[i + 2] = 38 + t * 40; d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return canvasTex(c, { srgb: true });
}

export function makeGuardrailTexture() {
  const W = 256, H = 128, c = makeCanvas(W, H), ctx = c.getContext('2d');
  ctx.fillStyle = '#8e939c'; ctx.fillRect(0, 0, W, H);
  // corrugated W-beam: two bright ridges + shadow valleys, horizontal
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0.0, '#c9ced6'); g.addColorStop(0.12, '#6d727b');
  g.addColorStop(0.30, '#e3e7ee'); g.addColorStop(0.50, '#7c828c');
  g.addColorStop(0.70, '#e8ecf2'); g.addColorStop(0.88, '#666b74');
  g.addColorStop(1.0, '#b9bec6');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // dirt / ice speckles
  const rnd = mulberry32(41);
  for (let k = 0; k < 220; k++) {
    ctx.fillStyle = `rgba(${rnd() > 0.5 ? '255,255,255' : '60,60,70'},${rnd() * 0.22})`;
    ctx.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 8, 1 + rnd() * 2);
  }
  // panel joints
  ctx.fillStyle = 'rgba(40,44,52,0.55)';
  for (let x = 0; x < W; x += 128) ctx.fillRect(x, 0, 3, H);
  return canvasTex(c, { srgb: true });
}

export function makeCarbonTexture() {
  const s = 64, c = makeCanvas(s, s), ctx = c.getContext('2d');
  const img = ctx.createImageData(s, s), d = img.data;
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const cell = ((Math.floor(x / 4) + Math.floor(y / 4)) & 1);
    const strand = cell ? 1 : 0.72;
    const v = 26 + strand * 26 + ((y % 4) === 0 ? 8 : 0);
    const i = (y * s + x) * 4;
    d[i] = v; d[i + 1] = v + 1; d[i + 2] = v + 4; d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const t = canvasTex(c, { srgb: true });
  t.repeat.set(6, 6);
  return t;
}

export function makeRimTexture() {
  const s = 256, c = makeCanvas(s, s), ctx = c.getContext('2d');
  ctx.translate(s / 2, s / 2);
  // barrel / brake disc behind
  ctx.fillStyle = '#0d0e10'; ctx.beginPath(); ctx.arc(0, 0, s * 0.5, 0, 6.283); ctx.fill();
  const disc = ctx.createRadialGradient(0, 0, s * 0.1, 0, 0, s * 0.4);
  disc.addColorStop(0, '#4c4f55'); disc.addColorStop(0.8, '#2b2d31'); disc.addColorStop(1, '#191a1d');
  ctx.fillStyle = disc; ctx.beginPath(); ctx.arc(0, 0, s * 0.4, 0, 6.283); ctx.fill();
  // red caliper (top right)
  ctx.strokeStyle = '#d01a1a'; ctx.lineWidth = s * 0.06; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(0, 0, s * 0.33, -0.9, -0.15); ctx.stroke();
  // rim lip
  const lip = ctx.createRadialGradient(0, 0, s * 0.40, 0, 0, s * 0.5);
  lip.addColorStop(0, '#7f858f'); lip.addColorStop(0.65, '#dfe3ea'); lip.addColorStop(1, '#9a9fa8');
  ctx.fillStyle = lip; ctx.beginPath(); ctx.arc(0, 0, s * 0.5, 0, 6.283); ctx.arc(0, 0, s * 0.4, 0, 6.283, true); ctx.fill();
  // 5 double spokes
  for (let k = 0; k < 5; k++) {
    ctx.save();
    ctx.rotate((k / 5) * Math.PI * 2);
    for (const off of [-0.085, 0.085]) {
      ctx.save(); ctx.rotate(off);
      const g = ctx.createLinearGradient(s * 0.1, 0, s * 0.46, 0);
      g.addColorStop(0, '#b8bdc6'); g.addColorStop(0.5, '#f0f2f6'); g.addColorStop(1, '#8e939d');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(s * 0.10, -s * 0.035); ctx.lineTo(s * 0.455, -s * 0.02);
      ctx.lineTo(s * 0.455, s * 0.02); ctx.lineTo(s * 0.10, s * 0.035); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }
  // hub + center cap
  const hub = ctx.createRadialGradient(-s * 0.03, -s * 0.03, 2, 0, 0, s * 0.14);
  hub.addColorStop(0, '#f4f6f9'); hub.addColorStop(0.7, '#9ea3ac'); hub.addColorStop(1, '#54585f');
  ctx.fillStyle = hub; ctx.beginPath(); ctx.arc(0, 0, s * 0.135, 0, 6.283); ctx.fill();
  ctx.fillStyle = '#1a1c20'; ctx.beginPath(); ctx.arc(0, 0, s * 0.05, 0, 6.283); ctx.fill();
  // lug nuts
  ctx.fillStyle = '#d8dbe0';
  for (let k = 0; k < 5; k++) {
    const a = k / 5 * 6.283 + 0.3;
    ctx.beginPath(); ctx.arc(Math.cos(a) * s * 0.095, Math.sin(a) * s * 0.095, s * 0.014, 0, 6.283); ctx.fill();
  }
  return canvasTex(c, { srgb: true, repeat: false, flipY: false });
}

// windshield / window reflection grid hint (subtle diagonal sheen for glass roughness map) — simple gradient
export function makeGlassSheenTexture() {
  const s = 128, c = makeCanvas(s, s), ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, s, s);
  g.addColorStop(0, '#1a2330'); g.addColorStop(0.45, '#0a0e14'); g.addColorStop(0.55, '#27364a'); g.addColorStop(1, '#07090c');
  ctx.fillStyle = g; ctx.fillRect(0, 0, s, s);
  return canvasTex(c, { srgb: true, repeat: false });
}

// highway sign board
export function makeSignTexture(lines, variant = 0) {
  const W = 512, H = 256, c = makeCanvas(W, H), ctx = c.getContext('2d');
  ctx.fillStyle = variant === 0 ? '#1450a0' : '#0f6a3c';
  roundRect(ctx, 0, 0, W, H, 22); ctx.fill();
  ctx.strokeStyle = '#f2f6fb'; ctx.lineWidth = 9;
  roundRect(ctx, 10, 10, W - 20, H - 20, 16); ctx.stroke();
  ctx.fillStyle = '#f6f9fd';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.font = '700 74px "Noto Sans CJK KR", "Noto Sans KR", sans-serif';
  ctx.fillText(lines[0], 40, 82);
  ctx.font = '600 58px "Noto Sans CJK KR", "Noto Sans KR", sans-serif';
  ctx.fillText(lines[1], 40, 175);
  // arrow up-right
  ctx.save();
  ctx.translate(W - 98, H / 2 + 4);
  ctx.beginPath(); ctx.moveTo(-34, 42); ctx.lineTo(-34, -6); ctx.quadraticCurveTo(-34, -40, 6, -40); ctx.lineTo(26, -40);
  ctx.lineTo(26, -62); ctx.lineTo(68, -28); ctx.lineTo(26, 6); ctx.lineTo(26, -16); ctx.lineTo(8, -16);
  ctx.quadraticCurveTo(-10, -16, -10, 4); ctx.lineTo(-10, 42); ctx.closePath(); ctx.fill(); ctx.restore();
  return canvasTex(c, { srgb: true, repeat: false });
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
}

// soft round sprite for particles
export function makeSoftDotTexture() {
  const s = 64, c = makeCanvas(s, s), ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.75)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, s, s);
  return canvasTex(c, { srgb: false, repeat: false });
}

// six-point snowflake sprite
export function makeFlakeTexture() {
  const s = 64, c = makeCanvas(s, s), ctx = c.getContext('2d');
  ctx.translate(s / 2, s / 2);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, s / 2);
  g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(0.3, 'rgba(255,255,255,0.25)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(-s / 2, -s / 2, s, s);
  ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
  for (let k = 0; k < 6; k++) {
    ctx.save(); ctx.rotate(k * Math.PI / 3);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -s * 0.42); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -s * 0.24); ctx.lineTo(-s * 0.09, -s * 0.33); ctx.moveTo(0, -s * 0.24); ctx.lineTo(s * 0.09, -s * 0.33); ctx.stroke();
    ctx.restore();
  }
  return canvasTex(c, { srgb: true, repeat: false });
}

// ---------------------------------------------------------------- procedural sunset HDRI (equirectangular)
// sunDir: THREE.Vector3 (unit) — where the sun disc sits in the sky
export function makeSkyTexture(sunDir, W = 2048, H = 1024) {
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(W, H);
  const d = img.data;

  // equirect mapping used by three: u = atan2(z,x)/(2PI)+0.5 ; v = asin(y)/PI + 0.5
  // canvas row 0 is the top (zenith) because texture.flipY = true
  const sunU = Math.atan2(sunDir.z, sunDir.x) / (Math.PI * 2) + 0.5;
  const sunV = Math.asin(sunDir.y) / Math.PI + 0.5;
  const sunX = sunU * W, sunRow = (1 - sunV) * H;

  const horizonCol = [255, 146, 70];
  const midCol = [70, 62, 128];
  const zenithCol = [6, 11, 34];
  const belowCol = [92, 76, 108];

  for (let y = 0; y < H; y++) {
    const v = 1 - y / H;               // 0 bottom .. 1 top
    const elev = (v - 0.5) * Math.PI;   // -PI/2 .. PI/2
    const hy = Math.sin(elev);          // -1 .. 1
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const az = (u - 0.5) * Math.PI * 2; // -PI..PI
      const dx = Math.cos(az) * Math.cos(elev), dz = Math.sin(az) * Math.cos(elev);
      // sun angle
      const cosSun = dx * sunDir.x + dz * sunDir.z + hy * sunDir.y;
      const sunAng = Math.acos(Math.max(-1, Math.min(1, cosSun)));

      let r, g, b;
      if (hy >= 0) {
        // sky dome gradient by elevation
        const t1 = Math.min(1, hy / 0.10);           // horizon → 6° warm band
        const t2 = Math.min(1, Math.max(0, (hy - 0.06) / 0.36));
        r = horizonCol[0] + (midCol[0] - horizonCol[0]) * t1;
        g = horizonCol[1] + (midCol[1] - horizonCol[1]) * t1;
        b = horizonCol[2] + (midCol[2] - horizonCol[2]) * t1;
        r = r + (zenithCol[0] - r) * t2; g = g + (zenithCol[1] - g) * t2; b = b + (zenithCol[2] - b) * t2;
      } else {
        const t = Math.min(1, -hy / 0.35);
        r = horizonCol[0] + (belowCol[0] - horizonCol[0]) * t;
        g = horizonCol[1] + (belowCol[1] - horizonCol[1]) * t;
        b = horizonCol[2] + (belowCol[2] - horizonCol[2]) * t;
      }
      // warm glow around sun direction (wide)
      const glow = Math.exp(-sunAng * 2.6) * 0.45 + Math.exp(-sunAng * 7.5) * 0.95;
      r += 255 * glow * 0.55; g += 150 * glow * 0.42; b += 60 * glow * 0.2;
      // hard sun disc
      if (sunAng < 0.034) { r += 900; g += 700; b += 420; }
      else if (sunAng < 0.075) { const k = 1 - (sunAng - 0.034) / 0.041; r += 280 * k; g += 180 * k; b += 70 * k; }

      // clouds: layered fbm in a flat projection around the horizon band
      if (hy > 0.01) {
        const cu = u * 12;
        const cv = 1 / (hy + 0.08) * 0.35;
        const n = fbm(((cu % 12) + 12) % 12 / 12, ((cv % 1) + 1) % 1, 6, 4, 404);
        const n2 = fbm(((cu + 3) % 12 + 12) % 12 / 12, ((cv * 2 + 0.4) % 1 + 1) % 1, 5, 3, 411);
        const band = Math.min(1, Math.max(0, (hy - 0.02) / 0.12)) * Math.min(1, Math.max(0, (0.75 - hy) / 0.35));
        const cloud = Math.max(0, (n * 0.65 + n2 * 0.35) - 0.54) * 2.3 * band;
        if (cloud > 0) {
          // under-lit by sun: brighter and warmer toward the sun side
          const lit = Math.max(0, Math.cos(az - Math.atan2(sunDir.z, sunDir.x)));
          const cr = 58 + 185 * lit, cg = 44 + 108 * lit + 26 * cloud, cb = 78 + 44 * lit + 52 * cloud;
          r = r * (1 - cloud) + cr * cloud; g = g * (1 - cloud) + cg * cloud; b = b * (1 - cloud) + cb * cloud;
        }
      }
      const i = (y * W + x) * 4;
      // soft clip to 0..255 (HDR headroom kept for the sun disc is clipped; disc still bright white)
      d[i] = Math.min(255, Math.max(0, r));
      d[i + 1] = Math.min(255, Math.max(0, g));
      d[i + 2] = Math.min(255, Math.max(0, b));
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.wrapS = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

// soft radial glow sprite (sun haze, lamp)
export function makeGlowTexture(inner, outer) {
  const s = 256, c = makeCanvas(s, s), ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0, inner); g.addColorStop(0.25, inner.replace(/[\d.]+\)$/, '0.55)'));
  g.addColorStop(0.55, outer); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, s, s);
  return canvasTex(c, { srgb: true, repeat: false });
}

// embossed tyre-tread normal map for the skid trail ribbon (u across, v along)
export function makeTreadNormalTexture() {
  const n = normalFromHeight((u, v) => {
    const g1 = Math.exp(-Math.pow((u - 0.27) / 0.065, 2));
    const g2 = Math.exp(-Math.pow((u - 0.73) / 0.065, 2));
    const groove = g1 + g2;
    const lug = 0.5 + 0.5 * Math.sin(v * Math.PI * 2 * 7 + u * Math.PI * 3);
    const edge = Math.min(1, Math.min(u, 1 - u) / 0.12);
    return (0.35 + 0.45 * lug) * (1 - groove * 0.92) * edge;
  }, 256, 0.055);
  n.wrapS = THREE.ClampToEdgeWrapping;
  n.wrapT = THREE.RepeatWrapping;
  return n;
}

// 1x1 flat colour texture (for "no texture" toy swaps)
export function makeFlatTexture(hex) {
  const c = makeCanvas(2, 2), ctx = c.getContext('2d');
  ctx.fillStyle = hex; ctx.fillRect(0, 0, 2, 2);
  const t = canvasTex(c, { srgb: true, repeat: true });
  return t;
}

// simple mountain silhouette alpha texture for the distant range
export function makeMountainTexture(seed = 5) {
  const W = 2048, H = 256, c = makeCanvas(W, H), ctx = c.getContext('2d');
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#fff';
  const rnd = mulberry32(seed);
  for (let layer = 0; layer < 3; layer++) {
    const base = H * (0.55 + layer * 0.13);
    const amp = H * (0.34 - layer * 0.06);
    ctx.beginPath();
    ctx.moveTo(0, H);
    let y = base;
    const seg = 24 + layer * 8;
    for (let k = 0; k <= seg; k++) {
      const x = (k / seg) * W;
      const peak = Math.abs(Math.sin(k * 12.9898 + layer * 3.1 + seed) * 43758.5453) % 1;
      y = base - (Math.sin((k / seg) * Math.PI) ** 0.55) * amp * (0.45 + 0.55 * peak) - rnd() * amp * 0.12;
      y = Math.max(H * 0.08, y);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  }
  const t = canvasTex(c, { srgb: false, repeat: false });
  return t;
}

// ---------------------------------------------------------------- snow spray powder atlas (2x2 soft multi-layer puffs)
// Each 256px cell is a volumetric powder / smoke puff built from many soft overlapping blobs:
// dense white core → warm sunset-tinted fringe → fully transparent edge.
export function makePowderAtlasTexture() {
  const S = 512, cell = 256, c = makeCanvas(S, S), ctx = c.getContext('2d');
  const rnd = mulberry32(4181);
  for (let v = 0; v < 4; v++) {
    const ox = (v % 2) * cell, oy = Math.floor(v / 2) * cell;
    ctx.save();
    ctx.beginPath(); ctx.rect(ox, oy, cell, cell); ctx.clip();
    // big soft body blobs
    const blobs = 16;
    for (let b = 0; b < blobs; b++) {
      const ang = rnd() * 6.283, rad = Math.pow(rnd(), 0.7) * cell * 0.21;
      const cx = ox + cell / 2 + Math.cos(ang) * rad, cy = oy + cell / 2 + Math.sin(ang) * rad * 0.92 + cell * 0.03;
      const br = cell * (0.13 + rnd() * 0.17);
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, br);
      const a = 0.20 + rnd() * 0.22;
      g.addColorStop(0, `rgba(255,255,255,${a})`);
      g.addColorStop(0.45, `rgba(255,255,255,${a * 0.52})`);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, br, 0, 6.283); ctx.fill();
    }
    // fine secondary wisps / spray droplets around the edge
    for (let b = 0; b < 26; b++) {
      const ang = rnd() * 6.283, rad = cell * (0.16 + rnd() * 0.20);
      const cx = ox + cell / 2 + Math.cos(ang) * rad, cy = oy + cell / 2 + Math.sin(ang) * rad * 0.86;
      const br = cell * (0.025 + rnd() * 0.05);
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, br);
      g.addColorStop(0, `rgba(255,255,255,${0.22 + rnd() * 0.3})`);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, br, 0, 6.283); ctx.fill();
    }
    ctx.restore();
  }
  // convert alpha density to colour: white dense core, warm amber fringe
  const img = ctx.getImageData(0, 0, S, S), d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3] / 255;
    // ensure nothing leaks to the cell boundary (avoids atlas bleeding)
    const x = (i / 4) % S, y = Math.floor((i / 4) / S);
    const lx = x % cell, ly = y % cell;
    const edge = Math.min(lx, ly, cell - 1 - lx, cell - 1 - ly) / 10;
    const af = Math.max(0, Math.min(1, a * Math.min(1, edge)));
    const t = Math.max(0, Math.min(1, (af - 0.06) / 0.5));
    d[i] = 255;
    d[i + 1] = Math.round(170 + 78 * t);
    d[i + 2] = Math.round(112 + 122 * t);
    d[i + 3] = Math.round(af * 255);
  }
  ctx.putImageData(img, 0, 0);
  return canvasTex(c, { srgb: false, repeat: false });
}

// ---------------------------------------------------------------- V3 additions

// city building facade (tileable window grid, lit windows act as emissive map too)
export function makeWindowTexture(variant = 0) {
  const S = 256, c = makeCanvas(S, S), ctx = c.getContext('2d');
  const rnd = mulberry32(1000 + variant * 77);
  const palette = [
    [[34, 37, 50], ['#ffd98a', '#ffc46b', '#ffe7b0', '#fff1cf']],
    [[28, 33, 48], ['#7fe3ff', '#4fc9ff', '#b8f1ff', '#e8f7ff']],
    [[38, 32, 48], ['#ff7ad1', '#ff9de0', '#ffc0ee', '#ffd98a']],
    [[32, 37, 42], ['#ffd27a', '#a8f0c8', '#ffe7b0', '#8fe0ff']],
  ][variant % 4];
  ctx.fillStyle = `rgb(${palette[0].join(',')})`;
  ctx.fillRect(0, 0, S, S);
  // facade seams / floors
  const cols = 12, rows = 12, cw = S / cols, ch = S / rows;
  for (let r = 0; r < rows; r++) {
    ctx.fillStyle = 'rgba(0,0,0,0.42)'; ctx.fillRect(0, r * ch, S, 3);
    const floorLit = rnd() < 0.22;          // occasional dark floor
    for (let col = 0; col < cols; col++) {
      const x = col * cw + 3, y = r * ch + 5, w = cw - 6, h = ch - 10;
      const lit = !floorLit && rnd() < 0.46;
      if (lit) {
        ctx.fillStyle = palette[1][Math.floor(rnd() * palette[1].length)];
        ctx.globalAlpha = 0.62 + rnd() * 0.38;
      } else { ctx.fillStyle = '#0a0d16'; ctx.globalAlpha = 1; }
      ctx.fillRect(x, y, w, h);
      ctx.globalAlpha = 1;
    }
  }
  // vertical mullions
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  for (let col = 0; col < cols; col++) ctx.fillRect(col * cw, 0, 2, S);
  const t = canvasTex(c, { srgb: true, repeat: true });
  t.anisotropy = 4;
  return t;
}

// glowing neon sign board (transparent background)
export function makeNeonTexture(text, color = '#38e8ff', vertical = false) {
  const W = vertical ? 160 : 512, H = vertical ? 512 : 160;
  const c = makeCanvas(W, H), ctx = c.getContext('2d');
  ctx.clearRect(0, 0, W, H);
  // dark backing tube frame
  ctx.fillStyle = 'rgba(6,6,12,0.55)';
  roundRect(ctx, 4, 4, W - 8, H - 8, 18); ctx.fill();
  ctx.strokeStyle = color; ctx.lineWidth = 5; ctx.shadowColor = color; ctx.shadowBlur = 18;
  roundRect(ctx, 9, 9, W - 18, H - 18, 14); ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff'; ctx.shadowColor = color; ctx.shadowBlur = 26;
  if (vertical) {
    const chars = [...text];
    const fs = Math.min(92, Math.floor((H - 44) / chars.length));
    ctx.font = `900 ${fs}px "Noto Sans CJK KR", "Noto Sans KR", sans-serif`;
    chars.forEach((ch, i) => {
      const y = 22 + (H - 44) * (i + 0.5) / chars.length;
      ctx.fillStyle = color; ctx.fillText(ch, W / 2, y);
      ctx.fillStyle = 'rgba(255,255,255,0.86)'; ctx.shadowBlur = 10; ctx.fillText(ch, W / 2, y);
      ctx.shadowBlur = 26;
    });
  } else {
    ctx.font = `900 84px "Noto Sans CJK KR", "Noto Sans KR", sans-serif`;
    ctx.fillStyle = color; ctx.fillText(text, W / 2, H / 2 + 4);
    ctx.fillStyle = 'rgba(255,255,255,0.82)'; ctx.shadowBlur = 8;
    ctx.fillText(text, W / 2, H / 2 + 4);
  }
  return canvasTex(c, { srgb: true, repeat: false });
}

// palm frond card (alpha)
export function makePalmFrondTexture() {
  const W = 128, H = 256, c = makeCanvas(W, H), ctx = c.getContext('2d');
  ctx.clearRect(0, 0, W, H);
  const rnd = mulberry32(991);
  // central rib from bottom centre upward
  ctx.strokeStyle = '#2e4a20'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(W / 2, H - 6); ctx.quadraticCurveTo(W / 2 + 4, H * 0.5, W / 2, 8); ctx.stroke();
  // leaflets along both sides, longest mid-frond, arching down
  for (let side = -1; side <= 1; side += 2) {
    for (let i = 0; i < 34; i++) {
      const t = i / 33;
      const y = H - 14 - t * (H - 30);
      const len = (24 + 48 * Math.sin(Math.PI * (0.12 + 0.82 * t))) * (0.85 + rnd() * 0.25);
      const g = ctx.createLinearGradient(W / 2, y, W / 2 + side * len, y + 26);
      const gcol = rnd() < 0.5 ? '#2f6a2c' : '#3d7d34';
      g.addColorStop(0, '#28561f'); g.addColorStop(0.5, gcol); g.addColorStop(1, '#557f37');
      ctx.strokeStyle = g; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(W / 2, y);
      ctx.quadraticCurveTo(W / 2 + side * len * 0.55, y + 4, W / 2 + side * len, y + 20 + rnd() * 14);
      ctx.stroke();
    }
  }
  return canvasTex(c, { srgb: true, repeat: false });
}

// car licence plate (white Korean-style plate with dark text)
export function drawPlate(canvas, text) {
  const W = canvas.width, H = canvas.height, ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#f4f5f2';
  roundRect(ctx, 0, 0, W, H, 14); ctx.fill();
  ctx.strokeStyle = '#17181c'; ctx.lineWidth = 6;
  roundRect(ctx, 5, 5, W - 10, H - 10, 11); ctx.stroke();
  ctx.fillStyle = '#1b4fa8';
  roundRect(ctx, 16, 14, 46, 26, 5); ctx.fill();
  ctx.fillStyle = '#f4f5f2';
  ctx.font = '800 16px "Noto Sans CJK KR", "Noto Sans KR", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('SD', 39, 28);
  let fs = 66;
  ctx.font = `900 ${fs}px "Noto Sans CJK KR", "Noto Sans KR", sans-serif`;
  const txt = (text || '').slice(0, 12);
  while (ctx.measureText(txt).width > W - 90 && fs > 20) { fs -= 3; ctx.font = `900 ${fs}px "Noto Sans CJK KR", "Noto Sans KR", sans-serif`; }
  ctx.fillStyle = '#141519';
  ctx.fillText(txt, W / 2 + 8, H / 2 + 6);
}
export function makePlateTexture(text) {
  const c = makeCanvas(512, 116);
  drawPlate(c, text);
  const t = canvasTex(c, { srgb: true, repeat: false });
  t.anisotropy = 8;
  return t;
}

