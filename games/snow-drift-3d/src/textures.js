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

// V3.3 rain streak sprite (8×64, soft vertical drop) for the weather toggle's rain particle system
export function makeRainTexture() {
  const w = 16, h = 64, c = makeCanvas(w, h), ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, 'rgba(210,228,255,0)'); g.addColorStop(0.35, 'rgba(210,228,255,0.55)'); g.addColorStop(0.85, 'rgba(235,244,255,0.95)'); g.addColorStop(1, 'rgba(235,244,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.ellipse(w / 2, h / 2, w * 0.14, h * 0.48, 0, 0, Math.PI * 2); ctx.fill();
  return canvasTex(c, { srgb: true, repeat: false });
}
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

// ---------------------------------------------------------------- V4.0 premium city facades
// Modern glass curtain-wall tile: 8 bays (4 m) x 6 floors (3.6 m) = 32 m x 21.6 m per repeat.
// 1024px: concrete slab edge + dark spandrel glass + reflective vision glass with mullions/fins,
// asymmetric lit interiors (warm tungsten / cool LED), blinds & furniture silhouettes.
// Returns { map, emissive, litRatio } — litRatio stays in the 20-35 % band.
const FACADE_VARIANTS = [
  { wall: '#20242b', slab: '#3d434c', spandrel: '#0f1620', glassA: '#070c14', glassB: '#243850', warm: 0.78, litTarget: 0.33 }, // residential warm
  { wall: '#1c2128', slab: '#39404a', spandrel: '#0e141d', glassA: '#060b12', glassB: '#22354b', warm: 0.20, litTarget: 0.39 }, // office cool
  { wall: '#1e2127', slab: '#3b4048', spandrel: '#10161f', glassA: '#070c13', glassB: '#223247', warm: 0.52, litTarget: 0.36 }, // mixed
  { wall: '#1f2125', slab: '#3e4247', spandrel: '#0e131a', glassA: '#060a10', glassB: '#1d2b3c', warm: 0.64, litTarget: 0.29 }, // hotel dark glass
];
const FACADE_WARM = ['#ffd9a3', '#ffcf8e', '#ffe2ba', '#f3bd78', '#ffe7c8', '#f7d6a8'];
const FACADE_COOL = ['#cfe0f5', '#bdd4f0', '#dbe8f6', '#aac6e6', '#c8e2e8', '#e6eef8'];

// V4.12: finer office curtain wall — 12 bays × 8 floors per 32 m × 21.6 m tile (2.67 m module) with sub-pane mullions,
// slab/spandrel bands, and realistic interior lighting (ceiling coves · partial blinds · furniture/occupant silhouettes ·
// mixed dim/full rooms) instead of the old flat, oversized yellow panes.
export function makeFacadeTexture(variant = 0) {
  const V = FACADE_VARIANTS[variant % 4];
  const S = 1024, bays = 12, floors = 8, cw = S / bays, ch = S / floors;
  const c = makeCanvas(S, S), ctx = c.getContext('2d');
  const ce = makeCanvas(S, S), ectx = ce.getContext('2d');
  const rnd = mulberry32(4200 + variant * 131);
  const rl = mulberry32(9236 + (variant % 4) * 7);   // dedicated lit-window rng (decoupled from the visual rng stream)
  ectx.fillStyle = '#000000'; ectx.fillRect(0, 0, S, S);
  // curtain-wall backing
  const bg = ctx.createLinearGradient(0, 0, 0, S);
  bg.addColorStop(0, V.glassB); bg.addColorStop(0.5, V.glassA); bg.addColorStop(1, V.glassB);
  ctx.fillStyle = bg; ctx.fillRect(0, 0, S, S);
  // faint sky/building reflection sweep over the whole glass curtain
  {
    const sg = ctx.createLinearGradient(0, 0, S, S);
    sg.addColorStop(0, 'rgba(110,145,190,0.07)'); sg.addColorStop(0.35, 'rgba(110,145,190,0)'); sg.addColorStop(0.7, 'rgba(150,175,210,0.05)'); sg.addColorStop(1, 'rgba(110,145,190,0)');
    ctx.fillStyle = sg; ctx.fillRect(0, 0, S, S);
  }

  // per-floor occupancy bias: some floors mostly dark / cleaning lights only, others busy
  const floorBias = [];
  for (let f = 0; f < floors; f++) floorBias.push([0.35, 1.15, 0.22, 0.85, 1.25, 0.48, 1.05, 0.30][(f * 3 + variant) % 8]);

  let litCount = 0;
  const total = bays * floors;
  const SLAB = 7, SPANDREL = 22;
  for (let f = 0; f < floors; f++) {
    const y0 = Math.round(f * ch);
    const fh = Math.round((f + 1) * ch) - y0;
    // floor-slab edge: lit top face + shadowed underside
    const sg = ctx.createLinearGradient(0, y0, 0, y0 + SLAB);
    sg.addColorStop(0, '#616873'); sg.addColorStop(0.18, V.slab); sg.addColorStop(0.85, V.wall); sg.addColorStop(1, '#0a0c0f');
    ctx.fillStyle = sg; ctx.fillRect(0, y0, S, SLAB);
    // dark spandrel glass band at the base of each floor + thin aluminium cap
    const sp = ctx.createLinearGradient(0, y0 + fh - SPANDREL, 0, y0 + fh);
    sp.addColorStop(0, V.spandrel); sp.addColorStop(0.72, V.glassA); sp.addColorStop(1, V.glassB);
    ctx.fillStyle = sp; ctx.fillRect(0, y0 + fh - SPANDREL, S, SPANDREL);
    ctx.fillStyle = 'rgba(214,222,232,0.20)'; ctx.fillRect(0, y0 + fh - SPANDREL, S, 1.2);
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(0, y0 + fh - 1.6, S, 1.6);
    for (let b = 0; b < bays; b++) {
      const x0 = Math.round(b * cw);
      const bw = Math.round((b + 1) * cw) - x0;
      const wx = x0 + 2, ww = bw - 4, wy = y0 + SLAB + 1.5, wh = fh - SLAB - SPANDREL - 3;
      // ---- unlit vision glass: sky reflection gradient + per-pane tint + subtle sheen
      const gTint = rnd();
      const top = gTint < 0.33 ? '#2f4863' : gTint < 0.66 ? V.glassB : '#1a2837';
      const gg = ctx.createLinearGradient(0, wy, 0, wy + wh);
      gg.addColorStop(0, top); gg.addColorStop(0.42, V.glassA); gg.addColorStop(1, '#080d14');
      ctx.fillStyle = gg; ctx.fillRect(wx, wy, ww, wh);
      if (rnd() < 0.34) {
        ctx.fillStyle = 'rgba(140,170,205,0.08)';
        ctx.beginPath(); ctx.moveTo(wx, wy + wh * (0.45 + rnd() * 0.3)); ctx.lineTo(wx + ww * (0.35 + rnd() * 0.4), wy); ctx.lineTo(wx + ww * 0.9, wy); ctx.lineTo(wx, wy + wh); ctx.closePath(); ctx.fill();
      }
      // closed blinds on some dark offices (horizontal slats catch a little ambient light)
      if (rnd() < 0.26) {
        const drop = wh * (0.2 + rnd() * 0.6);
        ctx.fillStyle = 'rgba(24,29,36,0.78)';
        for (let yy = wy + 1.5; yy < wy + drop; yy += 4.2) ctx.fillRect(wx + 1, yy, ww - 2, 1.7);
        ctx.fillStyle = 'rgba(150,166,186,0.10)';
        for (let yy = wy + 2.6; yy < wy + drop; yy += 4.2) ctx.fillRect(wx + 1, yy, ww - 2, 0.7);
      }
      // dim security / night-light glow behind a few dark panes
      if (rnd() < 0.10) {
        ctx.fillStyle = 'rgba(150,170,195,0.10)'; ctx.fillRect(wx + ww * 0.1, wy + wh * 0.6, ww * 0.8, wh * 0.34);
      }
      // ---- lit room?
      const p = V.litTarget * floorBias[f] * 1.05;
      if (rl() < p) {
        litCount++;
        const warm = rnd() < V.warm;
        const pal = warm ? FACADE_WARM : FACADE_COOL;
        const col = pal[Math.floor(rnd() * pal.length)];
        const bright = 0.30 + rnd() * 0.55;
        // a lit room is rarely a flat fill: ceiling cove bright, back wall mid, floor/furniture dark
        const drawPane = (g, alpha, em) => {
          g.save(); g.globalAlpha = alpha;
          // interior ambient gradient
          const lg = g.createLinearGradient(0, wy, 0, wy + wh);
          lg.addColorStop(0, col); lg.addColorStop(0.28, col); lg.addColorStop(0.72, warm ? '#d9b98c' : '#9fb4cc'); lg.addColorStop(1, warm ? '#7a6244' : '#55677c');
          g.fillStyle = lg; g.fillRect(wx + 0.5, wy + 0.5, ww - 1, wh - 1);
          // ceiling light coves: 1–3 short bright bars just under the ceiling
          const nCove = 1 + Math.floor(rnd() * 3);
          g.fillStyle = 'rgba(255,255,255,0.75)';
          for (let k = 0; k < nCove; k++) g.fillRect(wx + 4 + (k / nCove) * (ww - 8) + 2, wy + 3 + (k % 2) * 2.2, (ww - 10) / nCove - 4, 1.6);
          // back wall / corridor darker band
          g.fillStyle = 'rgba(20,22,28,0.30)';
          g.fillRect(wx + 2, wy + wh * 0.30, ww - 4, wh * 0.16);
          // partial venetian blinds (slats from the top, letting the lower half glow)
          if (rnd() < 0.48) {
            const drop = wh * (0.15 + rnd() * 0.6);
            g.fillStyle = 'rgba(16,19,24,0.55)';
            for (let yy = wy + 1.5; yy < wy + 1.5 + drop; yy += 4.4) g.fillRect(wx + 1, yy, ww - 2, 2.0);
          }
          // furniture silhouettes along the floor line
          const nFurn = Math.floor(rnd() * 3);
          for (let k = 0; k < nFurn; k++) {
            g.fillStyle = 'rgba(12,14,20,0.5)';
            const fx = wx + 3 + rnd() * (ww - 26), fw = 8 + rnd() * 16, fh2 = 6 + rnd() * (wh * 0.24);
            g.fillRect(fx, wy + wh - fh2, fw, fh2);
          }
          // occasional occupant / standing silhouette
          if (rnd() < 0.16) {
            g.fillStyle = 'rgba(10,12,18,0.62)';
            const px = wx + 8 + rnd() * (ww - 20), ph2 = wh * (0.28 + rnd() * 0.14);
            g.fillRect(px, wy + wh - ph2, 4.2, ph2 * 0.72);
            g.beginPath(); g.arc(px + 2.1, wy + wh - ph2 * 0.8, 3.0, 0, 6.283); g.fill();
          }
          // interior partition / column
          if (rnd() < 0.26) { g.fillStyle = 'rgba(10,12,16,0.34)'; g.fillRect(wx + ww * (0.22 + rnd() * 0.5), wy, 2.2, wh); }
          // sub-pane mullions & transom shadow over the lit pane
          g.fillStyle = 'rgba(7,9,13,0.92)';
          g.fillRect(wx + ww / 2 - 1.0, wy, 2.0, wh);
          g.fillRect(wx, wy + wh * 0.32, ww, 1.6);
          g.fillRect(wx, wy, ww, 1.2);
          if (em) { // emissive map: keep only the glow, slightly darker at edges
            g.globalCompositeOperation = 'source-over';
          }
          g.restore();
        };
        drawPane(ctx, bright, false);
        drawPane(ectx, bright * 0.94, true);
      }
      // ---- exterior mullion grid over every pane (centre vertical + transom)
      ctx.fillStyle = 'rgba(9,11,15,0.9)';
      ctx.fillRect(wx + ww / 2 - 0.9, wy, 1.8, wh);
      ctx.fillStyle = 'rgba(186,198,212,0.18)';
      ctx.fillRect(wx + ww / 2 - 0.9, wy, 0.7, wh);
      ctx.fillStyle = 'rgba(8,10,14,0.85)'; ctx.fillRect(wx, wy + wh * 0.32, ww, 1.4);
      ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(wx, wy, ww, 1.4);
      // vertical aluminium fin on the bay line
      ctx.fillStyle = V.wall; ctx.fillRect(x0 - 1.6, y0 + SLAB, 3.2, fh - SLAB - SPANDREL + 2);
      ctx.fillStyle = 'rgba(215,224,236,0.16)'; ctx.fillRect(x0 - 1.6, y0 + SLAB, 1.0, fh - SLAB - SPANDREL + 2);
      ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(x0 + 1.4, y0 + SLAB, 1.0, fh - SLAB - SPANDREL + 2);
      // faint floor-to-floor horizontal mullion at the transom height
      if (b === 0) { ctx.fillStyle = 'rgba(204,214,226,0.08)'; ctx.fillRect(0, y0 + fh - SPANDREL - 1, S, 1); }
    }
  }
  // subtle vertical weather streaks on the slab bands (tileable)
  for (let i = 0; i < 46; i++) {
    const x = Math.floor(rnd() * S);
    ctx.fillStyle = `rgba(0,0,0,${0.03 + rnd() * 0.05})`;
    ctx.fillRect(x, 0, 1 + Math.floor(rnd() * 2), S);
  }
  const map = canvasTex(c, { srgb: true, repeat: true, aniso: 8 });
  const emissive = canvasTex(ce, { srgb: true, repeat: true, aniso: 4 });
  return { map, emissive, litRatio: litCount / total };
}

const RETAIL_SIGN_SETS = [
  [['ATELIER', '#EADFC6'], ['ROASTERY', '#D9B877'], ['BISTRO', '#EADFC6'], ['GALLERY', '#D9B877']],
  [['BOUTIQUE', '#D9B877'], ['LOUNGE', '#EADFC6'], ['STUDIO', '#EADFC6'], ['SALON', '#D9B877']],
  [['BOOKS', '#EADFC6'], ['FLORIST', '#D9B877'], ['TEA ROOM', '#EADFC6'], ['PATISSERIE', '#D9B877']],
  [['MOTORS', '#EADFC6'], ['OPTICS', '#D9B877'], ['PHARMACY', '#EADFC6'], ['CAFE', '#EADFC6']],
];
const RETAIL_STYLES = [
  { facade: '#131519', cornice: '#22252b', trim: '#1d2025', closedP: 0.12, warmP: 0.78 },
  { facade: '#16171a', cornice: '#26282c', trim: '#1f2023', closedP: 0.20, warmP: 0.66 },
  { facade: '#111417', cornice: '#1f2328', trim: '#191d21', closedP: 0.08, warmP: 0.84 },
  { facade: '#15161a', cornice: '#24262b', trim: '#1c1e22', closedP: 0.16, warmP: 0.72 },
];
function spacedText(g, text, cx, cy, spacing) {
  const chars = [...text];
  let w = 0; const ws = chars.map((ch) => { const m = g.measureText(ch).width; w += m + spacing; return m; });
  w -= spacing;
  let x = cx - w / 2;
  const prevAlign = g.textAlign; g.textAlign = 'left'; g.textBaseline = 'middle';
  chars.forEach((ch, i) => { g.fillText(ch, x, cy); x += ws[i] + spacing; });
  g.textAlign = prevAlign;
}
export function makeRetailTexture(variant = 0) {
  const W = 1024, H = 320;
  const v = ((variant % 4) + 4) % 4;
  const c = makeCanvas(W, H), ctx = c.getContext('2d');
  const ce = makeCanvas(W, H), ectx = ce.getContext('2d');
  const rnd = mulberry32(7300 + v * 97);
  ectx.fillStyle = '#000000'; ectx.fillRect(0, 0, W, H);
  const style = RETAIL_STYLES[v];
  ctx.fillStyle = style.facade; ctx.fillRect(0, 0, W, H);
  // top cornice (dark aluminium) + stone plinth
  const cg = ctx.createLinearGradient(0, 0, 0, 30);
  cg.addColorStop(0, style.cornice); cg.addColorStop(0.82, '#181a1e'); cg.addColorStop(1, '#0a0b0d');
  ctx.fillStyle = cg; ctx.fillRect(0, 0, W, 30);
  ctx.fillStyle = 'rgba(220,226,234,0.12)'; ctx.fillRect(0, 1, W, 1.5);
  const pg2 = ctx.createLinearGradient(0, H - 24, 0, H);
  pg2.addColorStop(0, '#17191d'); pg2.addColorStop(1, '#0a0b0d');
  ctx.fillStyle = pg2; ctx.fillRect(0, H - 24, W, 24);
  ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fillRect(0, H - 24, W, 1);

  const signs = RETAIL_SIGN_SETS[v];
  const bays = 4, bw = W / bays;
  const SIGN_Y = 40, SIGN_H = 50;
  for (let b = 0; b < bays; b++) {
    const x0 = Math.round(b * bw);
    // ---- matte sign board with hairline frame
    const [label, col] = signs[(b + v) % signs.length];
    ctx.fillStyle = '#0b0c0f'; ctx.fillRect(x0 + 22, SIGN_Y, bw - 44, SIGN_H);
    ctx.strokeStyle = 'rgba(255,255,255,0.10)'; ctx.lineWidth = 1.5; ctx.strokeRect(x0 + 22.5, SIGN_Y + 0.5, bw - 45, SIGN_H - 1);
    ctx.fillStyle = col; ctx.font = '600 21px "Inter", "Helvetica Neue", Arial, sans-serif';
    spacedText(ctx, label, x0 + bw / 2, SIGN_Y + SIGN_H / 2 + 1, 5.5);
    ectx.fillStyle = col; ectx.font = '600 21px "Inter", "Helvetica Neue", Arial, sans-serif';
    spacedText(ectx, label, x0 + bw / 2, SIGN_Y + SIGN_H / 2 + 1, 5.5);
    // small logo tick beside the wordmark
    ctx.fillStyle = 'rgba(217,184,119,0.55)'; ctx.fillRect(x0 + 22, SIGN_Y + SIGN_H - 5, 26, 1.5);
    ectx.fillStyle = 'rgba(217,184,119,0.45)'; ectx.fillRect(x0 + 22, SIGN_Y + SIGN_H - 5, 26, 1.5);

    // ---- full-height bronze-framed glazing with a warm interior
    const wx = x0 + 26, wy = SIGN_Y + SIGN_H + 22, ww = bw - 52, wh = H - 24 - 8 - wy;
    ctx.fillStyle = '#08090b'; ctx.fillRect(wx - 5, wy - 5, ww + 10, wh + 10);
    const closed = rnd() < style.closedP;
    if (closed) {
      // closed roller shutter: dark slats with faint reflections
      const sgc = ctx.createLinearGradient(0, wy, 0, wy + wh);
      sgc.addColorStop(0, '#1c1e22'); sgc.addColorStop(1, '#0d0e10');
      ctx.fillStyle = sgc; ctx.fillRect(wx, wy, ww, wh);
      for (const g of [ctx, ectx]) { g.fillStyle = 'rgba(0,0,0,0.45)'; for (let yy = wy + 5; yy < wy + wh; yy += 8) g.fillRect(wx, yy, ww, 2.4); }
      ctx.strokeStyle = '#07080a'; ctx.lineWidth = 4; ctx.strokeRect(wx, wy, ww, wh);
      ctx.fillStyle = 'rgba(255,255,255,0.04)'; ctx.fillRect(wx, wy, ww, 2);
    } else {
      const warm = rnd() < style.warmP;
      const ic = warm ? ['#d9a869', '#a8733c', '#efd3a8', '#8e5f34'] : ['#9fbdd4', '#6d8ea8', '#c4d8e6', '#51728c'];
      const ig = ctx.createLinearGradient(0, wy, 0, wy + wh);
      ig.addColorStop(0, ic[2]); ig.addColorStop(0.35, ic[0]); ig.addColorStop(1, ic[1]);
      ctx.fillStyle = ig; ctx.fillRect(wx, wy, ww, wh);
      const eg = ectx.createLinearGradient(0, wy, 0, wy + wh);
      eg.addColorStop(0, ic[2]); eg.addColorStop(0.35, ic[0]); eg.addColorStop(1, ic[1]);
      ectx.fillStyle = eg; ectx.fillRect(wx, wy, ww, wh);
      const dim = 0.22 + rnd() * 0.28;
      for (const g of [ctx, ectx]) {
        g.fillStyle = `rgba(8,9,12,${dim})`; g.fillRect(wx, wy, ww, wh);
        // interior: ceiling cove light, pendant lamps, counter line + a warm back wall
        g.fillStyle = 'rgba(255,244,224,0.85)'; g.fillRect(wx + 8, wy + 6, ww - 16, 3);
        g.fillStyle = 'rgba(255,232,198,0.30)'; g.fillRect(wx + 8, wy + 10, ww - 16, wh * 0.22);
        g.fillStyle = 'rgba(30,20,12,0.42)'; g.fillRect(wx + 6, wy + wh - 22, ww - 12, 22);          // counter
        g.fillStyle = 'rgba(30,20,12,0.50)'; g.fillRect(wx + ww * 0.5 - 2, wy + wh - 44, ww * 0.16, 22);  // till / display
        g.fillStyle = 'rgba(26,18,12,0.42)'; g.fillRect(wx + ww * 0.1, wy + 14, 3, wh - 34); g.fillRect(wx + ww * 0.9 - 3, wy + 14, 3, wh - 34);
        g.fillStyle = 'rgba(255,240,212,0.8)';
        for (let s = 0; s < 4; s++) g.fillRect(wx + ww * (0.12 + s * 0.24), wy + 13, 9, 3);   // pendant lamps
        g.fillStyle = 'rgba(20,14,10,0.35)'; for (let s = 0; s < 4; s++) g.fillRect(wx + ww * (0.12 + s * 0.24) + 4, wy + 15, 1.5, 9);
        // bronze mullions (3-pane shopfront) + door on the right
        g.fillStyle = '#0b0c0e';
        g.fillRect(wx + ww * 0.34 - 2, wy, 4, wh); g.fillRect(wx + ww * 0.68 - 2, wy, 4, wh);
        g.fillRect(wx + ww - 42, wy + 14, 34, wh - 14);
        g.fillStyle = 'rgba(210,190,150,0.5)'; g.fillRect(wx + ww - 16, wy + wh * 0.52, 2.5, 14);
        g.strokeStyle = '#0b0c0e'; g.lineWidth = 6; g.strokeRect(wx, wy, ww, wh);
      }
      // glass sheen
      ctx.fillStyle = 'rgba(190,210,230,0.07)';
      ctx.beginPath(); ctx.moveTo(wx, wy + wh * 0.5); ctx.lineTo(wx + ww * 0.3, wy); ctx.lineTo(wx + ww * 0.46, wy); ctx.lineTo(wx, wy + wh * 0.86); ctx.closePath(); ctx.fill();
    }
    // bay divider pier
    ctx.fillStyle = style.trim; ctx.fillRect(x0 + bw - 12, 30, 24, H - 54);
    ctx.fillStyle = 'rgba(220,228,238,0.08)'; ctx.fillRect(x0 + bw - 12, 30, 1.5, H - 54);
  }
  // thin metal canopy above the shopfronts + warm LED soffit line beneath it
  const cy = SIGN_Y + SIGN_H + 6;
  ctx.fillStyle = '#0d0f12'; ctx.fillRect(0, cy, W, 12);
  ctx.fillStyle = 'rgba(220,228,238,0.18)'; ctx.fillRect(0, cy, W, 1.5);
  ctx.fillStyle = 'rgba(255,226,170,0.55)'; ctx.fillRect(0, cy + 11, W, 1.5);
  ectx.fillStyle = 'rgba(255,214,150,0.55)'; ectx.fillRect(0, cy + 10, W, 3);
  return { map: canvasTex(c, { srgb: true, repeat: true, aniso: 8 }), emissive: canvasTex(ce, { srgb: true, repeat: true, aniso: 4 }) };
}

// V4.0 city sidewalk: dark slate pavers (staggered), deep grout lines, subtle wet sheen speckle — 256px tileable
export function makeSidewalkTexture() {
  const S = 256, c = makeCanvas(S, S), ctx = c.getContext('2d');
  const rnd = mulberry32(8811);
  ctx.fillStyle = '#17181b'; ctx.fillRect(0, 0, S, S);
  const rows = 4, cols = 4, ph = S / rows, pw = S / cols;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * pw * 0.5;
    for (let k = -1; k < cols; k++) {
      const x = Math.round(k * pw + off), y = Math.round(r * ph);
      const g = 0.58 + rnd() * 0.52;
      ctx.fillStyle = `rgb(${Math.round(104 * g)},${Math.round(106 * g)},${Math.round(111 * g)})`;
      ctx.fillRect(x + 2, y + 2, pw - 4, ph - 4);
      ctx.fillStyle = 'rgba(255,255,255,0.09)'; ctx.fillRect(x + 2, y + 2, pw - 4, 1.5);
      ctx.fillStyle = 'rgba(0,0,0,0.30)'; ctx.fillRect(x + 2, y + ph - 4, pw - 4, 2);
      for (let d = 0; d < 10; d++) {
        const dark = rnd() < 0.55;
        ctx.fillStyle = dark ? `rgba(0,0,0,${0.04 + rnd() * 0.07})` : `rgba(255,255,255,${0.03 + rnd() * 0.05})`;
        ctx.fillRect(x + 4 + rnd() * (pw - 12), y + 4 + rnd() * (ph - 12), 2 + rnd() * 5, 2 + rnd() * 4);
      }
      // occasional damp sheen patch (catches the street lights at night)
      if (rnd() < 0.3) {
        ctx.fillStyle = `rgba(150,170,195,${0.03 + rnd() * 0.05})`;
        ctx.beginPath(); ctx.ellipse(x + pw * (0.3 + rnd() * 0.4), y + ph * (0.3 + rnd() * 0.4), pw * 0.28, ph * 0.16, rnd() * 3, 0, 6.283); ctx.fill();
      }
    }
  }
  // grout seams (wrap around seamlessly)
  ctx.fillStyle = 'rgba(10,11,13,0.95)';
  for (let r = 0; r <= rows; r++) ctx.fillRect(0, Math.round(r * ph) - 1, S, 3);
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * pw * 0.5;
    for (let k = 0; k <= cols; k++) {
      const x = Math.round((k * pw + off) % S) - 1;
      ctx.fillRect(x, Math.round(r * ph), 3, Math.round(ph));
      if (x < 0) ctx.fillRect(x + S, Math.round(r * ph), 3, Math.round(ph));
    }
  }
  return canvasTex(c, { srgb: true, repeat: true, aniso: 8 });
}

// V3.2 911 rear deck grille: fine black hex/mesh perforation (alpha-free dark texture with subtle sheen)
export function makeGrilleTexture() {
  const S = 256, c = makeCanvas(S, S), ctx = c.getContext('2d');
  ctx.fillStyle = '#08090b'; ctx.fillRect(0, 0, S, S);
  const step = 16, r = 5.2;
  for (let row = 0; row < S / step + 1; row++) {
    for (let col = 0; col < S / step + 1; col++) {
      const cx = col * step + (row % 2 ? step / 2 : 0), cy = row * step;
      ctx.fillStyle = '#121418';
      ctx.beginPath(); ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r * 0.9, cy - r * 0.5); ctx.lineTo(cx + r * 0.9, cy + r * 0.5); ctx.lineTo(cx, cy + r); ctx.lineTo(cx - r * 0.9, cy + r * 0.5); ctx.lineTo(cx - r * 0.9, cy - r * 0.5); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(95,102,112,0.55)'; ctx.lineWidth = 1.1; ctx.stroke();
    }
  }
  return canvasTex(c, { srgb: true, repeat: true, aniso: 4 });
}

// V4.0 modern illuminated sign board (transparent background) — matte charcoal panel, hairline frame,
// restrained warm cream / champagne / ice typography with wide tracking. No garish glow, no primary colours.
export function makeNeonTexture(text, color = '#EADFC6', vertical = false) {
  const W = vertical ? 160 : 640, H = vertical ? 512 : 160;
  const c = makeCanvas(W, H), ctx = c.getContext('2d');
  ctx.clearRect(0, 0, W, H);
  // matte sign box with thin metal edge
  ctx.fillStyle = 'rgba(11,12,15,0.95)';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 2; ctx.strokeRect(1, 1, W - 2, H - 2);
  ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 2; ctx.strokeRect(5, 5, W - 10, H - 10);
  ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fillRect(2, 2, W - 4, 2);
  const drawTxt = (g, txt, x, y, fs, spacing) => {
    g.font = `600 ${fs}px "Inter", "Noto Sans KR", sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.save(); g.shadowColor = color; g.shadowBlur = 9; g.fillStyle = color; g.fillText(txt, x, y); g.restore();
    g.fillStyle = 'rgba(255,250,238,0.88)'; g.fillText(txt, x, y);
  };
  const spaced = (g, txt, x, y, fs, spacing) => {
    g.font = `600 ${fs}px "Inter", "Noto Sans KR", sans-serif`;
    const chars = [...txt];
    let w = 0; const ws = chars.map((ch) => { const m = g.measureText(ch).width; w += m + spacing; return m; });
    w -= spacing;
    let cx = x - w / 2; g.textAlign = 'left'; g.textBaseline = 'middle';
    chars.forEach((ch, i) => { drawTxt(g, ch, cx + ws[i] / 2, y, fs); cx += ws[i] + spacing; });
  };
  if (vertical) {
    const chars = [...text];
    const fs = Math.min(74, Math.floor((H - 60) / chars.length * 0.82));
    chars.forEach((ch, i) => {
      const y = 30 + (H - 60) * (i + 0.5) / chars.length;
      drawTxt(ctx, ch, W / 2, y, fs);
    });
    ctx.fillStyle = 'rgba(217,184,119,0.7)'; ctx.fillRect(W / 2 - 14, 14, 28, 1.5); ctx.fillRect(W / 2 - 14, H - 16, 28, 1.5);
  } else {
    let fs = 66;
    ctx.font = `600 ${fs}px "Inter", "Noto Sans KR", sans-serif`;
    const track = 9;
    let wid = 0; for (const ch of [...text]) wid += ctx.measureText(ch).width + track;
    while (wid > W - 80 && fs > 26) { fs -= 4; ctx.font = `600 ${fs}px "Inter", "Noto Sans KR", sans-serif`; wid = 0; for (const ch of [...text]) wid += ctx.measureText(ch).width + track; }
    spaced(ctx, text, W / 2, H / 2 + 2, fs, track);
    ctx.fillStyle = 'rgba(217,184,119,0.7)'; ctx.fillRect(36, H - 22, 34, 1.5); ctx.fillRect(W - 70, H - 22, 34, 1.5);
  }
  return canvasTex(c, { srgb: true, repeat: false });
}

// green emergency exit sign (tunnel wall)
export function makeExitSignTexture() {
  const W = 384, H = 128, c = makeCanvas(W, H), ctx = c.getContext('2d');
  ctx.fillStyle = '#0b7b3c'; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#f2fff5'; ctx.lineWidth = 6; ctx.strokeRect(5, 5, W - 10, H - 10);
  // doorway pictogram
  ctx.fillStyle = '#ffffff'; ctx.fillRect(22, 26, 54, 78); ctx.fillStyle = '#0b7b3c'; ctx.fillRect(31, 34, 36, 70);
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(118, 64); ctx.lineTo(160, 34); ctx.lineTo(160, 52); ctx.lineTo(196, 52); ctx.lineTo(196, 76); ctx.lineTo(160, 76); ctx.lineTo(160, 94); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.font = '900 46px "Noto Sans KR", sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('비상구', 210, 50);
  ctx.font = '800 26px "Inter", sans-serif'; ctx.fillStyle = '#d9ffe6'; ctx.fillText('EXIT  →', 212, 96);
  return canvasTex(c, { srgb: true, repeat: false });
}

// static reflection gradient for the rear-view mirror fallback (LOW / FX off)
export function makeMirrorGradientTexture() {
  const W = 256, H = 64, c = makeCanvas(W, H), ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#33445a'); g.addColorStop(0.42, '#5e7489'); g.addColorStop(0.5, '#8ea2b4');
  g.addColorStop(0.56, '#2a3a4c'); g.addColorStop(1, '#0b1017');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const r = ctx.createLinearGradient(0, 0, W, 0);
  r.addColorStop(0, 'rgba(0,0,0,0.35)'); r.addColorStop(0.35, 'rgba(255,255,255,0.08)'); r.addColorStop(0.6, 'rgba(255,255,255,0.13)'); r.addColorStop(1, 'rgba(0,0,0,0.4)');
  ctx.fillStyle = r; ctx.fillRect(0, 0, W, H);
  return canvasTex(c, { srgb: true, repeat: false });
}

// palm frond card (alpha) — V3.2 fuller, overlapping tapered leaflets (no comb/brush look)
export function makePalmFrondTexture() {
  // V4.12: realistic pinnate palm frond card — a slender rachis with ~70 pairs of narrow, tapering pinnae
  // (leaflets) rather than the old blobby painted blades. Base (stem) at the bottom-centre, tip at the top.
  // 512 × 1024 canvas, drawn with anti-aliased quadratic blades + a lighter midrib vein on every leaflet.
  const W = 512, H = 1024, c = makeCanvas(W, H), ctx = c.getContext('2d');
  ctx.clearRect(0, 0, W, H);
  const rnd = mulberry32(9917);
  const bx = W * 0.5;
  const rachisX = (t) => bx + Math.sin(t * 2.2) * 6;           // gentle natural sway of the stem
  // palette: deep tropical green with yellow-green highlights, slightly olive variety per leaflet
  const GREEN = [
    ['#1d3d17', '#2c5c22', '#487f2e', '#6a9a3c'],
    ['#22461a', '#336826', '#528c33', '#79a845'],
    ['#1a3a16', '#285121', '#3f7329', '#5e8f36'],
    ['#26491c', '#3a6d28', '#5a9437', '#82b04c'],
  ];
  const drawPinna = (y0, side, len, droop, w0, pal, shade, bend) => {
    // quadratic blade: leaves the rachis angled toward the tip, arches slightly and narrows to a point
    const x0 = rachisX(1 - y0 / H);
    const p0x = x0, p0y = y0;
    const p1x = x0 + side * len * 0.52, p1y = y0 - len * 0.34 * bend;
    const p2x = x0 + side * len * 0.94, p2y = y0 - len * 0.62 + droop;
    const pt = (t) => { const u = 1 - t; return [u * u * p0x + 2 * u * t * p1x + t * t * p2x, u * u * p0y + 2 * u * t * p1y + t * t * p2y]; };
    const segs = 8;
    for (let j = 0; j < segs; j++) {
      const t0 = j / segs, t1 = (j + 1) / segs, tm = (t0 + t1) / 2;
      const [xa, ya] = pt(t0), [xb2, yb2] = pt(t1);
      const col = tm < 0.4 ? pal[0] : tm < 0.72 ? pal[1] : tm < 0.9 ? pal[2] : pal[3];
      ctx.strokeStyle = col;
      ctx.globalAlpha = shade;
      ctx.lineCap = 'round';
      ctx.lineWidth = Math.max(1.0, (w0 * (1 - tm * 0.86)) * (0.9 + 0.12 * Math.sin(tm * 9)));
      ctx.beginPath(); ctx.moveTo(xa, ya); ctx.lineTo(xb2, yb2); ctx.stroke();
    }
    // midrib vein: a thin lighter line running down the leaflet, plus a slightly darker underside edge
    ctx.globalAlpha = shade * 0.55;
    ctx.strokeStyle = pal[3];
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    for (let j = 0; j <= segs; j++) { const [vx, vy] = pt(j / segs); if (j === 0) ctx.moveTo(vx, vy); else ctx.lineTo(vx, vy); }
    ctx.stroke();
    ctx.globalAlpha = shade;
  };
  // ---- back layer (darker, offset half a step, shorter) so the crown reads dense from every angle
  const drawLayer = (layer) => {
    const N = layer === 0 ? 62 : 74;
    for (let side = -1; side <= 1; side += 2) {
      for (let i = 0; i < N; i++) {
        const t = (i + (layer === 0 ? 0.5 : 0)) / N;             // 0 at stem base .. 1 at tip
        const y = H - 18 - t * (H - 34);
        // width envelope: pinnae longest around 35-55 % up the frond, short near the stem, short at the tip
        const env = Math.pow(Math.sin(Math.PI * Math.min(1, 0.08 + 0.92 * t)), 0.62);
        const len = (W * 0.47) * env * (0.82 + rnd() * 0.28) * (layer === 0 ? 0.86 : 1.0);
        const droop = (rnd() - 0.35) * 26 + t * 10;
        const w0 = layer === 0 ? 5.2 + rnd() * 1.6 : 6.2 + rnd() * 2.2;
        const pal = GREEN[Math.floor(rnd() * GREEN.length)];
        const shade = layer === 0 ? 0.86 : 0.96 + rnd() * 0.04;
        const bend = 0.82 + rnd() * 0.22;
        drawPinna(y, side, len, droop, w0, pal, shade, bend);
      }
    }
  };
  drawLayer(0);
  // ---- stem / rachis drawn between the back and front leaflet layers
  {
    const grad = ctx.createLinearGradient(0, H, 0, 0);
    grad.addColorStop(0, '#5b5226'); grad.addColorStop(0.35, '#4b5a22'); grad.addColorStop(0.8, '#5c7529'); grad.addColorStop(1, '#7d9038');
    ctx.globalAlpha = 1;
    for (let j = 0; j < 14; j++) {
      const t0 = j / 14, t1 = (j + 1) / 14;
      const y0 = H - 6 - t0 * (H - 14), y1 = H - 6 - t1 * (H - 14);
      ctx.strokeStyle = grad; ctx.lineCap = 'round';
      ctx.lineWidth = 11 - 7.5 * (t0 + t1) / 2;
      ctx.beginPath(); ctx.moveTo(rachisX(t0), y0); ctx.lineTo(rachisX(t1), y1); ctx.stroke();
    }
    // highlight rim along the stem
    ctx.strokeStyle = 'rgba(190,205,120,0.35)'; ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let j = 0; j <= 24; j++) { const t = j / 24; const x = rachisX(t) - (4.2 - 2.6 * t), y = H - 6 - t * (H - 14); if (j === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
    ctx.stroke();
  }
  drawLayer(1);
  // tip leaflet spray
  for (let k = 0; k < 5; k++) {
    const pal = GREEN[k % GREEN.length];
    drawPinna(38 + k * 5, k % 2 ? 1 : -1, 34 - k * 4, 2, 3.4, pal, 0.95, 1.0);
  }
  ctx.globalAlpha = 1;
  const t = canvasTex(c, { srgb: true, repeat: false, aniso: 4 });
  return t;
}

// V4.12: palm trunk — leaf-scar rings + fibrous vertical grain (canvas 256 × 512, repeats vertically)
export function makePalmTrunkTexture() {
  const W = 256, H = 512, c = makeCanvas(W, H), ctx = c.getContext('2d');
  const rnd = mulberry32(5123);
  const g = ctx.createLinearGradient(0, 0, W, 0);
  g.addColorStop(0, '#4a3f30'); g.addColorStop(0.35, '#6d5d47'); g.addColorStop(0.62, '#77664d'); g.addColorStop(1, '#3d3428');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // vertical fibre streaks
  for (let i = 0; i < 900; i++) {
    const x = rnd() * W, y = rnd() * H, len = 14 + rnd() * 70;
    const v = rnd() < 0.5 ? 0 : 255;
    ctx.strokeStyle = `rgba(${v},${v * 0.92},${v * 0.78},${0.03 + rnd() * 0.07})`;
    ctx.lineWidth = 1 + rnd() * 2.2;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (rnd() - 0.5) * 4, y + len); ctx.stroke();
  }
  // leaf-scar rings: dark groove + raised lighter band every 46 px (tileable: 11 rings + edge)
  for (let y = 12; y < H; y += 46) {
    const wave = (x) => Math.sin(x * 0.045 + y) * 2.2;
    // shadow groove
    ctx.strokeStyle = 'rgba(22,17,12,0.78)'; ctx.lineWidth = 5;
    ctx.beginPath(); for (let x = 0; x <= W; x += 8) { const yy = y + wave(x); if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy); } ctx.stroke();
    // raised lip below the groove
    ctx.strokeStyle = 'rgba(196,176,140,0.34)'; ctx.lineWidth = 2.4;
    ctx.beginPath(); for (let x = 0; x <= W; x += 8) { const yy = y + 5 + wave(x); if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy); } ctx.stroke();
    // scar diamonds on the ridge
    for (let k = 0; k < 5; k++) {
      const sx = 18 + k * 52 + (rnd() - 0.5) * 16, sy = y - 14 + (rnd() - 0.5) * 6;
      ctx.fillStyle = 'rgba(30,24,16,0.34)';
      ctx.beginPath(); ctx.ellipse(sx, sy, 9 + rnd() * 5, 4 + rnd() * 2, 0.2, 0, 6.283); ctx.fill();
    }
  }
  // darken edges for a cylindrical read
  const sh = ctx.createLinearGradient(0, 0, W, 0);
  sh.addColorStop(0, 'rgba(0,0,0,0.32)'); sh.addColorStop(0.28, 'rgba(0,0,0,0)'); sh.addColorStop(0.72, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,0.36)');
  ctx.fillStyle = sh; ctx.fillRect(0, 0, W, H);
  return canvasTex(c, { srgb: true, repeat: true, aniso: 4 });
}

// car licence plate (white Korean-style plate with dark text)
export function drawPlate(canvas, text, style) {
  const W = canvas.width, H = canvas.height, ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, W, H);
  // V4.7: rare plate styles ('gold' = black plate · gold frame & digits, 'pearl' = pearl white · deep-blue digits & gold frame)
  const rare = style === 'gold' || style === 'pearl';
  let bg = '#f4f5f2', ink = '#141519', border = '#17181c', badge = '#1b4fa8';
  if (style === 'gold') { bg = '#101216'; ink = '#f1d488'; border = '#c8a96a'; badge = '#c8a96a'; }
  else if (style === 'pearl') { bg = '#eef2f7'; ink = '#15294d'; border = '#c8a96a'; badge = '#15294d'; }
  else if (style === 'custom') { bg = '#f4f5f2'; ink = '#141519'; border = '#17181c'; badge = '#8a6f3a'; }
  if (style === 'gold') {
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1b1d24'); g.addColorStop(0.5, '#0d0f13'); g.addColorStop(1, '#191b21'); ctx.fillStyle = g;
  } else ctx.fillStyle = bg;
  roundRect(ctx, 0, 0, W, H, 14); ctx.fill();
  ctx.strokeStyle = border; ctx.lineWidth = rare ? 8 : 6;
  roundRect(ctx, 5, 5, W - 10, H - 10, 11); ctx.stroke();
  if (rare) { ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 2; roundRect(ctx, 14, 14, W - 28, H - 28, 8); ctx.stroke(); }
  ctx.fillStyle = badge;
  roundRect(ctx, 16, 14, 46, 26, 5); ctx.fill();
  ctx.fillStyle = style === 'gold' ? '#101216' : '#f4f5f2';
  ctx.font = '800 16px "Noto Sans CJK KR", "Noto Sans KR", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(rare ? 'R' : 'SD', 39, 28);
  let fs = 66;
  ctx.font = `900 ${fs}px "Noto Sans CJK KR", "Noto Sans KR", sans-serif`;
  const txt = (text || '').slice(0, 12);
  while (ctx.measureText(txt).width > W - 90 && fs > 20) { fs -= 3; ctx.font = `900 ${fs}px "Noto Sans CJK KR", "Noto Sans KR", sans-serif`; }
  if (style === 'gold') {
    const tg = ctx.createLinearGradient(0, 20, 0, H - 20); tg.addColorStop(0, '#fff0be'); tg.addColorStop(0.5, '#e2bd6c'); tg.addColorStop(1, '#b48e45'); ctx.fillStyle = tg;
  } else ctx.fillStyle = ink;
  ctx.fillText(txt, W / 2 + 8, H / 2 + 6);
}
export function makePlateTexture(text, style) {
  const c = makeCanvas(512, 116);
  drawPlate(c, text, style);
  const t = canvasTex(c, { srgb: true, repeat: false });
  t.anisotropy = 8;
  return t;
}

