// SNOW DRIFT 3D — V4.3 STAGING MODULE (standalone ES module, zero dependencies)
// livery_editor.js — 리버리(데칼 · 등번호 · 스폰서) 텍스처 에디터
//
//   · 512x512 Canvas 리버리 텍스처 생성기 — 4개 UV 구역(hood / roof / left / right, 각 256x256)에
//       베이스 컬러 + 클리어코트/무광/사틴 마감 → 레이싱 스트라이프 4종(classic / offset / chevron / pinstripe)
//       → 등번호(00~99) 넘버 플레이트 → 가상 브랜드 로고 6종(KORSEN / MARVELLA / VALENTE / AEROX / IRONCREST / VALKEN)
//       → 드라이버 네임 데칼 순서로 실제 픽셀을 그린다.
//   · createLiveryTexture(THREE, spec) → Three.js CanvasTexture(SRGB) 바로 연결. applyLiveryToMaterial() 은
//       차체 MeshPhysicalMaterial 에 map/color/clearcoat 를 적용하고 restoreLiveryMaterial() 로 원복.
//   · JSON 직렬화/역직렬화 (스키마 snowdrift3d.livery/1) + FNV-1a 해시 + V4.2 멀티 동기화 패킷(해시 검증).
//
//   스테이징 전용. 통합 시 src/livery_editor.js 로 복사만 하면 된다(import 없음 — THREE 는 인자로 받는다).

export const LIVERY_SIZE = 512;
export const LIVERY_SCHEMA = 'snowdrift3d.livery/1';
export const LIVERY_VERSION = 1;

// 512x512 시트의 4개 UV 구역 (각 256x256).
//   hood  : 위에서 본 보닛 (차 앞쪽 = 위)
//   roof  : 위에서 본 루프/트렁크 (차 앞쪽 = 위)
//   left  : 왼쪽 면 (차 앞쪽 = 왼쪽)
//   right : 오른쪽 면 (차 앞쪽 = 오른쪽 — 스트라이프는 좌우 반전, 글자는 정방향)
export const LIVERY_ZONES = {
  hood: { x: 0, y: 0, w: 256, h: 256, label: 'HOOD', labelKo: '보닛' },
  roof: { x: 256, y: 0, w: 256, h: 256, label: 'ROOF', labelKo: '루프' },
  left: { x: 0, y: 256, w: 256, h: 256, label: 'LEFT SIDE', labelKo: '좌측면' },
  right: { x: 256, y: 256, w: 256, h: 256, label: 'RIGHT SIDE', labelKo: '우측면' },
};
export const LIVERY_ZONE_IDS = ['hood', 'roof', 'left', 'right'];

// 레이싱 스트라이프 4종 (+ none)
export const STRIPE_STYLES = [
  { id: 'classic', name: '트윈 센터', nameEn: 'TWIN CENTER', desc: '중앙에 나란히 달리는 두 줄 — 클래식 레이싱.' },
  { id: 'offset', name: '오프셋 블레이드', nameEn: 'OFFSET BLADE', desc: '한쪽으로 치우친 굵은 블레이드 + 핀 라인.' },
  { id: 'chevron', name: '쉐브론', nameEn: 'CHEVRON', desc: '앞쪽을 향한 반복 화살표(V) 패턴.' },
  { id: 'pinstripe', name: '핀스트라이프', nameEn: 'PINSTRIPE', desc: '양쪽 가장자리를 따라가는 가는 3선 스트라이프.' },
];
export const STRIPE_IDS = ['none', ...STRIPE_STYLES.map((s) => s.id)];

// 가상 브랜드 6종 — brand_map.js 의 독자 브랜드와 동일한 세계관/강조색. 로고는 전부 절차적 벡터 도형.
export const LIVERY_BRANDS = {
  KORSEN: { name: 'KORSEN', accent: '#C8A96A', glyph: 'shield', country: 'DE' },
  MARVELLA: { name: 'MARVELLA', accent: '#D0483A', glyph: 'crest', country: 'IT' },
  VALENTE: { name: 'VALENTE', accent: '#3BA884', glyph: 'triangle', country: 'IT' },
  AEROX: { name: 'AEROX', accent: '#7FC6C0', glyph: 'wing', country: 'UK' },
  IRONCREST: { name: 'IRONCREST', accent: '#E0684A', glyph: 'hex', country: 'US' },
  VALKEN: { name: 'VALKEN', accent: '#C2C7CD', glyph: 'ring', country: 'DE' },
};
export const LIVERY_BRAND_IDS = Object.keys(LIVERY_BRANDS);

export const LIVERY_PALETTE = [
  { id: 'jet_black', name: '제트 블랙', hex: '#0D0E11' },
  { id: 'carbon', name: '카본 그레이', hex: '#2A2E35' },
  { id: 'chalk', name: '초크 그레이', hex: '#C6C7C2' },
  { id: 'white', name: '퓨어 화이트', hex: '#F2F6FF' },
  { id: 'carmine', name: '카민 레드', hex: '#B00D14' },
  { id: 'iron', name: '아이언 오렌지', hex: '#E0684A' },
  { id: 'racing_yellow', name: '레이싱 옐로우', hex: '#F2C216' },
  { id: 'python', name: '파이썬 그린', hex: '#4F9E2E' },
  { id: 'forest', name: '다크 포레스트', hex: '#1C3A2C' },
  { id: 'miami', name: '마이애미 블루', hex: '#2A8FDD' },
  { id: 'midocean', name: '미드나잇', hex: '#0B1220' },
  { id: 'gold', name: '골드', hex: '#C8A96A' },
];

export const LIVERY_FINISHES = [
  { id: 'gloss', name: '광택', nameEn: 'GLOSS', roughness: 0.22, metalness: 0.55, clearcoat: 1.0, clearcoatRoughness: 0.04 },
  { id: 'satin', name: '사틴', nameEn: 'SATIN', roughness: 0.42, metalness: 0.45, clearcoat: 0.55, clearcoatRoughness: 0.18 },
  { id: 'matte', name: '무광', nameEn: 'MATTE', roughness: 0.74, metalness: 0.30, clearcoat: 0.08, clearcoatRoughness: 0.55 },
];
export const LIVERY_FINISH_IDS = LIVERY_FINISHES.map((f) => f.id);

export const LIVERY_LIMITS = { nameMax: 14, brandMax: 16 };

export const LIVERY_DEFAULTS = {
  v: LIVERY_VERSION,
  base: '#B00D14',
  stripe: 'classic',
  stripeColor: '#F2F6FF',
  accent: '#C8A96A',
  number: '07',
  numberColor: '#F2F6FF',
  brand: 'KORSEN',
  name: '',
  finish: 'gloss',
};

export const LIVERY_PRESETS = [
  { id: 'korsen_works', name: 'KORSEN WORKS', spec: { base: '#0D0E11', stripe: 'classic', stripeColor: '#C8A96A', accent: '#C8A96A', number: '07', numberColor: '#F2F6FF', brand: 'KORSEN', name: 'K. STURM', finish: 'gloss' } },
  { id: 'marvella_rosso', name: 'MARVELLA ROSSO', spec: { base: '#B00D14', stripe: 'offset', stripeColor: '#F2F6FF', accent: '#C8A96A', number: '12', numberColor: '#F2F6FF', brand: 'MARVELLA', name: 'M. FRECCIA', finish: 'gloss' } },
  { id: 'aerox_aero', name: 'AEROX AERO', spec: { base: '#16202B', stripe: 'chevron', stripeColor: '#7FC6C0', accent: '#7FC6C0', number: '44', numberColor: '#F2F6FF', brand: 'AEROX', name: 'W. MERE', finish: 'satin' } },
  { id: 'ironcrest_427', name: 'IRONCREST 427', spec: { base: '#141518', stripe: 'pinstripe', stripeColor: '#E0684A', accent: '#E0684A', number: '27', numberColor: '#F2F6FF', brand: 'IRONCREST', name: 'R. FIELD', finish: 'gloss' } },
  { id: 'valken_vip', name: 'VALKEN VIP', spec: { base: '#2A2E35', stripe: 'offset', stripeColor: '#C2C7CD', accent: '#C2C7CD', number: '01', numberColor: '#F2F6FF', brand: 'VALKEN', name: 'E. HAFEN', finish: 'satin' } },
  { id: 'valente_gt', name: 'VALENTE GT', spec: { base: '#4F9E2E', stripe: 'classic', stripeColor: '#F2F6FF', accent: '#3BA884', number: '88', numberColor: '#F2F6FF', brand: 'VALENTE', name: 'V. ERDE', finish: 'gloss' } },
  { id: 'race102_track', name: 'RACE 102 TRACK', spec: { base: '#F2C216', stripe: 'chevron', stripeColor: '#0D0E11', accent: '#E0684A', number: '99', numberColor: '#0D0E11', brand: 'KORSEN', name: 'T. RING', finish: 'gloss' } },
  { id: 'midnight_zero', name: 'MIDNIGHT ZERO', spec: { base: '#0B1220', stripe: 'offset', stripeColor: '#2A8FDD', accent: '#7FC6C0', number: '00', numberColor: '#F2F6FF', brand: 'AEROX', name: 'ZERO', finish: 'satin' } },
];

// =====================================================================================
// normalization / validation
// =====================================================================================
const HEX_RE = /^#[0-9a-fA-F]{6}$/;

function normalizeHex(v, fallback) {
  if (typeof v === 'string') {
    let s = v.trim();
    if (/^#[0-9a-fA-F]{3}$/.test(s)) s = '#' + s[1] + s[1] + s[2] + s[2] + s[3] + s[3];
    if (HEX_RE.test(s)) return s.toUpperCase();
  }
  return fallback;
}

// 등번호: 0~99 정수 → 두 자리 문자열 '00'~'99'. 범위 밖/숫자 아님은 ok:false.
export function normalizeNumber(v) {
  if (v === null || v === undefined || v === '') return { ok: false, value: '00', error: 'number_empty' };
  const s = String(v).trim();
  if (!/^\d{1,3}$/.test(s)) return { ok: false, value: '00', error: 'number_not_digits' };
  if (s.length > 2 && Number(s) !== 0) {
    const n0 = Number(s);
    if (n0 > 99 || s.length > 3) return { ok: false, value: '00', error: 'number_out_of_range' };
  }
  const n = Number(s);
  if (!Number.isFinite(n) || n < 0 || n > 99) return { ok: false, value: '00', error: 'number_out_of_range' };
  return { ok: true, value: String(n).padStart(2, '0'), error: null };
}

export function normalizeName(v) {
  const raw = String(v == null ? '' : v).toUpperCase().replace(/[^A-Z0-9 ._-]/g, '').replace(/\s+/g, ' ').trim();
  return raw.slice(0, LIVERY_LIMITS.nameMax);
}

export function normalizeLivery(raw) {
  const r = (raw && typeof raw === 'object') ? raw : {};
  const num = normalizeNumber(r.number);
  const stripe = STRIPE_IDS.includes(r.stripe) ? r.stripe : LIVERY_DEFAULTS.stripe;
  const brand = LIVERY_BRAND_IDS.includes(r.brand) ? r.brand : LIVERY_DEFAULTS.brand;
  const finish = LIVERY_FINISH_IDS.includes(r.finish) ? r.finish : LIVERY_DEFAULTS.finish;
  return {
    v: LIVERY_VERSION,
    base: normalizeHex(r.base, LIVERY_DEFAULTS.base),
    stripe,
    stripeColor: normalizeHex(r.stripeColor, LIVERY_DEFAULTS.stripeColor),
    accent: normalizeHex(r.accent, LIVERY_DEFAULTS.accent),
    number: num.ok ? num.value : LIVERY_DEFAULTS.number,
    numberColor: normalizeHex(r.numberColor, LIVERY_DEFAULTS.numberColor),
    brand,
    name: normalizeName(r.name),
    finish,
  };
}

// 검증: 정규화 결과가 아니라 "원본 스펙"을 그대로 검사한다(잘못된 색/번호/브랜드/스트라이프/이름 길이).
export function validateLivery(spec) {
  const errors = [];
  if (!spec || typeof spec !== 'object') return { valid: false, errors: ['not_object'] };
  for (const k of ['base', 'stripeColor', 'accent', 'numberColor']) {
    if (typeof spec[k] !== 'string' || !HEX_RE.test(spec[k])) errors.push(`invalid_color:${k}`);
  }
  if (!STRIPE_IDS.includes(spec.stripe)) errors.push('invalid_stripe');
  if (!LIVERY_BRAND_IDS.includes(spec.brand)) errors.push('invalid_brand');
  if (!LIVERY_FINISH_IDS.includes(spec.finish)) errors.push('invalid_finish');
  const num = normalizeNumber(spec.number);
  if (!num.ok) errors.push(`invalid_number:${num.error}`);
  if (typeof spec.name !== 'string') errors.push('invalid_name');
  else {
    if (spec.name.length > LIVERY_LIMITS.nameMax) errors.push('name_too_long');
    if (!/^[A-Z0-9 ._-]*$/.test(spec.name)) errors.push('name_bad_chars');
  }
  if (spec.v != null && spec.v !== LIVERY_VERSION) errors.push('unsupported_version');
  return { valid: errors.length === 0, errors };
}

export function cloneLivery(spec) { return { ...normalizeLivery(spec) }; }

// =====================================================================================
// deterministic hash + JSON serialization + V4.2 multiplayer sync packet
// =====================================================================================
function canonical(spec) {
  const s = normalizeLivery(spec);
  return [s.v, s.base, s.stripe, s.stripeColor, s.accent, s.number, s.numberColor, s.brand, s.name, s.finish].join('|');
}

// FNV-1a 32-bit → 8 hex chars
export function fnv1a(str) {
  let h = 0x811c9dc5;
  const t = String(str);
  for (let i = 0; i < t.length; i++) {
    h ^= t.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return ('00000000' + h.toString(16)).slice(-8);
}

export function liveryHash(spec) { return fnv1a(canonical(spec)); }

export function serializeLivery(spec) {
  const s = normalizeLivery(spec);
  return JSON.stringify({ schema: LIVERY_SCHEMA, ...s });
}

// 입력: JSON 문자열 또는 객체. 반환 { ok, spec, errors }
export function deserializeLivery(input) {
  let obj = input;
  const errors = [];
  if (typeof input === 'string') {
    try { obj = JSON.parse(input); } catch (e) { return { ok: false, spec: null, errors: ['json_parse_error'] }; }
  }
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return { ok: false, spec: null, errors: ['not_object'] };
  if (obj.schema != null && obj.schema !== LIVERY_SCHEMA) errors.push('schema_mismatch');
  if (obj.v != null && obj.v !== LIVERY_VERSION) errors.push('version_mismatch');
  const check = validateLivery(obj);
  for (const e of check.errors) if (!errors.includes(e)) errors.push(e);
  if (errors.length) return { ok: false, spec: null, errors };
  return { ok: true, spec: normalizeLivery(obj), errors: [] };
}

// V4.2 중계 서버(WebSocket)로 보내는 리버리 패킷 — compact JSON + 무결성 해시
export function createSyncPacket(spec, rev = 1) {
  const s = normalizeLivery(spec);
  return { type: 'livery', schema: LIVERY_SCHEMA, rev, hash: liveryHash(s), spec: s };
}

export function readSyncPacket(packet) {
  let p = packet;
  if (typeof packet === 'string') {
    try { p = JSON.parse(packet); } catch (e) { return { ok: false, spec: null, hashOk: false, reason: 'json_parse_error' }; }
  }
  if (!p || typeof p !== 'object' || p.type !== 'livery') return { ok: false, spec: null, hashOk: false, reason: 'not_livery_packet' };
  const check = validateLivery(p.spec);
  if (!check.valid) return { ok: false, spec: null, hashOk: false, reason: 'invalid_spec:' + check.errors[0] };
  const spec = normalizeLivery(p.spec);
  const hash = liveryHash(spec);
  if (p.hash !== hash) return { ok: false, spec, hashOk: false, reason: 'hash_mismatch' };
  return { ok: true, spec, hashOk: true, reason: null, rev: p.rev || 0 };
}

// 시드 난수(mulberry32) — 테스트에서 결정적 랜덤 리버리
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randomLivery(rng = Math.random) {
  const pick = (arr) => arr[Math.floor(rng() * arr.length) % arr.length];
  const col = () => pick(LIVERY_PALETTE).hex;
  return normalizeLivery({
    base: col(), stripe: pick(STRIPE_IDS), stripeColor: col(), accent: col(),
    number: String(Math.floor(rng() * 100)), numberColor: pick(['#F2F6FF', '#0D0E11', '#F2C216']),
    brand: pick(LIVERY_BRAND_IDS), name: '', finish: pick(LIVERY_FINISH_IDS),
  });
}

// =====================================================================================
// CANVAS DRAWING (512x512 logical space; size 파라미터로 배율 조정)
// =====================================================================================
const FONT_NUM = '"Arial Black", "Helvetica Neue", Arial, "Noto Sans", sans-serif';
const FONT_UI = '"Arial Narrow", "Helvetica Neue", Arial, "Noto Sans", sans-serif';

function hexToRgb(hex) {
  const s = normalizeHex(hex, '#000000');
  return [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
}
function rgba(hex, a) { const [r, g, b] = hexToRgb(hex); return `rgba(${r},${g},${b},${a})`; }
// color 를 factor 배 밝게(>1) / 어둡게(<1)
export function shade(hex, factor) {
  const [r, g, b] = hexToRgb(hex);
  const c = (v) => Math.max(0, Math.min(255, Math.round(v * factor)));
  return '#' + [c(r), c(g), c(b)].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();
}

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

// 자간(tracking) 있는 텍스트 — canvas.letterSpacing 미지원 환경에서도 동일하게 그린다.
function drawTrackedText(ctx, text, x, y, tracking, align = 'center', outline = null) {
  const t = String(text || '');
  if (!t) return 0;
  const widths = [];
  let total = 0;
  for (const ch of t) { const w = ctx.measureText(ch).width; widths.push(w); total += w + tracking; }
  total -= tracking;
  let start = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
  const prevAlign = ctx.textAlign;
  ctx.textAlign = 'left';
  if (outline) {
    const prevStroke = ctx.strokeStyle, prevLw = ctx.lineWidth;
    ctx.strokeStyle = outline; ctx.lineWidth = 3; ctx.lineJoin = 'round';
    let sx = start;
    widths.forEach((w, i) => { ctx.strokeText(t[i], sx, y); sx += w + tracking; });
    ctx.strokeStyle = prevStroke; ctx.lineWidth = prevLw;
  }
  let i = 0;
  for (const ch of t) { ctx.fillText(ch, start, y); start += widths[i] + tracking; i++; }
  ctx.textAlign = prevAlign;
  return total;
}

// 브랜드 엠블럼 글리프(절차적 도형) — (x,y) 중심, size = 지름
function drawBrandGlyph(ctx, brandId, x, y, size, color) {
  const b = LIVERY_BRANDS[brandId] || LIVERY_BRANDS.KORSEN;
  const s = size / 2;
  ctx.save();
  ctx.translate(x, y);
  ctx.lineWidth = Math.max(1.5, size * 0.09);
  ctx.strokeStyle = color || b.accent;
  ctx.fillStyle = color || b.accent;
  ctx.lineJoin = 'miter';
  if (b.glyph === 'shield') {
    ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(s * 0.85, -s * 0.55); ctx.lineTo(s * 0.85, s * 0.2);
    ctx.lineTo(0, s); ctx.lineTo(-s * 0.85, s * 0.2); ctx.lineTo(-s * 0.85, -s * 0.55); ctx.closePath(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -s * 0.45); ctx.lineTo(s * 0.38, s * 0.05); ctx.lineTo(0, s * 0.55); ctx.lineTo(-s * 0.38, s * 0.05); ctx.closePath(); ctx.fill();
  } else if (b.glyph === 'crest') {
    ctx.beginPath(); ctx.moveTo(-s * 0.9, -s * 0.8); ctx.lineTo(s * 0.9, -s * 0.8); ctx.lineTo(s * 0.9, s * 0.1); ctx.lineTo(0, s); ctx.lineTo(-s * 0.9, s * 0.1); ctx.closePath(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-s * 0.45, -s * 0.35); ctx.lineTo(s * 0.45, -s * 0.35); ctx.lineTo(0, s * 0.45); ctx.closePath(); ctx.fill();
  } else if (b.glyph === 'triangle') {
    ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(s, s * 0.8); ctx.lineTo(-s, s * 0.8); ctx.closePath(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -s * 0.35); ctx.lineTo(s * 0.45, s * 0.45); ctx.lineTo(-s * 0.45, s * 0.45); ctx.closePath(); ctx.fill();
  } else if (b.glyph === 'wing') {
    ctx.beginPath(); ctx.moveTo(-s, -s * 0.45); ctx.lineTo(s * 0.95, 0); ctx.lineTo(-s, s * 0.45); ctx.lineTo(-s * 0.35, 0); ctx.closePath(); ctx.fill();
  } else if (b.glyph === 'hex') {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; const px = Math.cos(a) * s, py = Math.sin(a) * s; if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); }
    ctx.closePath(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, s * 0.32, 0, Math.PI * 2); ctx.fill();
  } else { // ring — VALKEN
    ctx.beginPath(); ctx.arc(0, 0, s * 0.9, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -s * 0.55); ctx.lineTo(s * 0.55, 0); ctx.lineTo(0, s * 0.55); ctx.lineTo(-s * 0.55, 0); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

function drawBrandLogo(ctx, brandId, x, y, size, color, align = 'center', withGlyph = true) {
  const b = LIVERY_BRANDS[brandId] || LIVERY_BRANDS.KORSEN;
  const col = color || b.accent;
  ctx.save();
  ctx.font = `900 ${Math.round(size)}px ${FONT_UI}`;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = col;
  const tracking = size * 0.16;
  // 글자 폭 미리 계산 → 글리프 + 워드마크를 한 블록으로 정렬
  let tw = 0;
  const widths = [];
  for (const ch of b.name) { const w = ctx.measureText(ch).width; widths.push(w); tw += w + tracking; }
  tw -= tracking;
  const glyph = withGlyph ? size * 0.95 : 0;
  const gap = withGlyph ? size * 0.32 : 0;
  const total = glyph + gap + tw;
  let sx = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
  if (withGlyph) drawBrandGlyph(ctx, brandId, sx + glyph / 2, y, glyph, col);
  ctx.textAlign = 'left';
  let tx = sx + glyph + gap;
  // 어두운 테두리로 밝은 스트라이프 위에서도 글자가 읽히게
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.lineWidth = Math.max(2, size * 0.22);
  widths.forEach((w, i) => { ctx.strokeText(b.name[i], tx, y + size * 0.04); tx += w + tracking; });
  ctx.fillStyle = col;
  tx = sx + glyph + gap;
  widths.forEach((w, i) => { ctx.fillText(b.name[i], tx, y + size * 0.04); tx += w + tracking; });
  ctx.restore();
  return total;
}

// ---- stripes in "axis space": u = along car (0..256), v = across car (0..256) ----
function drawStripes(ctx, spec, axis) {
  if (spec.stripe === 'none') return;
  const P = axis === 'vertical' ? (u, v) => [v, u] : (u, v) => [u, v];   // vertical: u→y, v→x
  const col = spec.stripeColor;
  const acc = spec.accent;
  ctx.save();
  ctx.fillStyle = col;
  if (spec.stripe === 'classic') {
    // twin center bands 22 wide, 10 gap
    for (const [a, b] of [[104, 126], [130, 152]]) {
      const [x1, y1] = P(0, a), [x2, y2] = P(256, b);
      ctx.fillRect(x1, y1, x2 - x1, y2 - y1);
    }
    ctx.fillStyle = acc;
    for (const [a, b] of [[97, 101], [155, 159]]) {
      const [x1, y1] = P(0, a), [x2, y2] = P(256, b);
      ctx.fillRect(x1, y1, x2 - x1, y2 - y1);
    }
  } else if (spec.stripe === 'offset') {
    const [x1, y1] = P(0, 36), [x2, y2] = P(256, 110);
    ctx.fillRect(x1, y1, x2 - x1, y2 - y1);
    ctx.fillStyle = acc;
    const [ax1, ay1] = P(0, 120), [ax2, ay2] = P(256, 127);
    ctx.fillRect(ax1, ay1, ax2 - ax1, ay2 - ay1);
    const [bx1, by1] = P(0, 22), [bx2, by2] = P(256, 25);
    ctx.fillStyle = rgba('#FFFFFF', 0.55);
    ctx.fillRect(bx1, by1, bx2 - bx1, by2 - by1);
  } else if (spec.stripe === 'chevron') {
    // 반복 V 화살표 (u = 진행축: 화살표 끝이 u=0 쪽 = 차 앞쪽)
    const n = 5, step = 256 / n;
    ctx.fillStyle = col;
    for (let k = 0; k < n; k++) {
      const uTip = k * step + step * 0.12;           // 화살표 꼭짓점(차 앞쪽)
      const uBack = uTip + step * 0.56;              // 뒤쪽 끝
      const uNotch = uTip + step * 0.30;             // 안쪽 홈
      const vL = 52, vM = 128, vR = 204;
      const pts = [[uBack, vL], [uBack + step * 0.16, vL], [uTip + step * 0.16, vM], [uBack + step * 0.16, vR], [uBack, vR], [uNotch, vM]];
      ctx.beginPath();
      pts.forEach(([u, v], i) => { const [x, y] = P(u, v); if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); });
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = acc;
    const [ax1, ay1] = P(8, 238), [ax2, ay2] = P(248, 243);
    ctx.fillRect(ax1, ay1, ax2 - ax1, ay2 - ay1);
    const [bx1, by1] = P(8, 13), [bx2, by2] = P(248, 18);
    ctx.fillRect(bx1, by1, bx2 - bx1, by2 - by1);
  } else if (spec.stripe === 'pinstripe') {
    // 양쪽 가장자리 3선 (굵은 선 + 가는 선 x2)
    const bands = [[16, 24], [30, 33], [39, 41], [232, 240], [223, 226], [215, 217]];
    bands.forEach(([a, b], i) => {
      ctx.fillStyle = i === 0 || i === 3 ? col : acc;
      const [x1, y1] = P(0, a), [x2, y2] = P(256, b);
      ctx.fillRect(x1, y1, x2 - x1, y2 - y1);
    });
  }
  ctx.restore();
}

// 패널 이음새/명암 — 구역별로 차체 패널 느낌을 준다(턱 없이 은은하게).
function drawPanelDetail(ctx, zoneId, spec) {
  ctx.save();
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = 1.5;
  if (zoneId === 'hood') {
    ctx.beginPath(); ctx.moveTo(52, 0); ctx.lineTo(72, 256); ctx.moveTo(204, 0); ctx.lineTo(184, 256); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.10)';
    ctx.beginPath(); ctx.moveTo(54, 0); ctx.lineTo(74, 256); ctx.moveTo(206, 0); ctx.lineTo(186, 256); ctx.stroke();
  } else if (zoneId === 'roof') {
    roundRect(ctx, 66, 52, 124, 152, 16); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.10)';
    roundRect(ctx, 68, 54, 120, 148, 14); ctx.stroke();
  } else if (zoneId === 'left' || zoneId === 'right') {
    // 도어 이음새 2개 + 핸들 라인
    ctx.beginPath(); ctx.moveTo(96, 26); ctx.lineTo(96, 236); ctx.moveTo(172, 22); ctx.lineTo(172, 240); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.10)';
    ctx.beginPath(); ctx.moveTo(98, 26); ctx.lineTo(98, 236); ctx.moveTo(174, 22); ctx.lineTo(174, 240); ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    roundRect(ctx, 140, 72, 26, 5, 2); ctx.fill();
  }
  ctx.restore();
}

// 폭이 제한된 자리에 맞춰 글자 크기를 줄여 그리는 텍스트 (리어 쿼터 네임) — maxW 안에 들어가게
function drawFitText(ctx, text, cx, y, maxW, size, weight, color, outline) {
  const t = String(text || '');
  if (!t) return;
  const tracking = 1.5;
  ctx.save();
  ctx.font = `${weight} ${size}px ${FONT_UI}`;
  ctx.textBaseline = 'middle';
  let w = 0;
  for (const ch of t) w += ctx.measureText(ch).width + tracking;
  w -= tracking;
  const fit = w > maxW ? Math.max(6, size * maxW / w) : size;
  ctx.font = `${weight} ${Math.round(fit * 10) / 10}px ${FONT_UI}`;
  // 재측정 후 tracking 도 같은 비율로
  const tr = Math.max(0.4, tracking * (fit / size));
  ctx.fillStyle = color;
  drawTrackedText(ctx, t, cx, y, tr, 'center', outline);
  ctx.restore();
}

// 등번호 + 브랜드 + 네임 — 구역별 배치
function drawDecals(ctx, spec, zoneId, mirrored) {
  const mx = mirrored ? (x) => 256 - x : (x) => x;   // 우측면: 글자는 정방향, 위치만 좌우 반전
  const num = spec.number;
  // 스트라이프 색과 액센트 색이 붙으면(밝은 줄 위 금색 글씨 등) 데칼은 화이트로 바꿔 가독성을 지킨다.
  const ar = hexToRgb(spec.accent), sr = hexToRgb(spec.stripeColor);
  const colorGap = Math.abs(ar[0] - sr[0]) + Math.abs(ar[1] - sr[1]) + Math.abs(ar[2] - sr[2]);
  const acc = colorGap < 110 ? spec.numberColor : spec.accent;
  const outline = 'rgba(0,0,0,0.7)';
  ctx.save();
  ctx.textBaseline = 'alphabetic';
  if (zoneId === 'hood') {
    // 큰 아웃라인 번호(중앙) — 번호색 채움 + 차체색 테두리
    ctx.save();
    ctx.translate(128, 162);
    ctx.transform(1, 0, -0.16, 1, 0, 0);   // 이탤릭 전단(shear)
    ctx.font = `900 104px ${FONT_NUM}`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 12;
    ctx.strokeStyle = shade(spec.base, 0.55);
    ctx.strokeText(num, 0, 0);
    ctx.fillStyle = spec.numberColor;
    ctx.fillText(num, 0, 0);
    ctx.restore();
    // 하단 브랜드 워드마크
    drawBrandLogo(ctx, spec.brand, 128, 228, 19, acc);
    // 상단 액센트 라인
    ctx.fillStyle = acc; ctx.fillRect(78, 24, 100, 4);
    if (spec.name) drawFitText(ctx, spec.name, 128, 248, 140, 11, 800, '#F2F6FF', outline);
  } else if (zoneId === 'roof') {
    ctx.save();
    ctx.translate(128, 146);
    ctx.transform(1, 0, -0.14, 1, 0, 0);
    ctx.font = `900 86px ${FONT_NUM}`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 9;
    ctx.strokeStyle = shade(spec.base, 0.55);
    ctx.strokeText(num, 0, 0);
    ctx.fillStyle = spec.numberColor;
    ctx.fillText(num, 0, 0);
    ctx.restore();
    if (!mirrored) {
      ctx.font = `800 12px ${FONT_UI}`;
      ctx.fillStyle = acc;
      drawTrackedText(ctx, LIVERY_BRANDS[spec.brand].name + '  RACING DIVISION', 128, 226, 1.8, 'center', outline);
      drawBrandLogo(ctx, spec.brand, 128, 38, 15, acc);
      if (spec.name) drawFitText(ctx, spec.name, 128, 246, 140, 12, 800, '#F2F6FF', outline);
    }
  } else {
    // sides — 도어 넘버 플레이트(라운드 사각형) + 리어 쿼터 스택(엠블럼 → 워드마크 → 네임)
    const cx = mx(100), cy = 146;
    ctx.save();
    ctx.fillStyle = spec.numberColor;
    roundRect(ctx, cx - 54, cy - 42, 108, 84, 10); ctx.fill();
    ctx.strokeStyle = shade(spec.base, 0.5); ctx.lineWidth = 3;
    roundRect(ctx, cx - 54, cy - 42, 108, 84, 10); ctx.stroke();
    ctx.fillStyle = shade(spec.base, 0.35);
    ctx.font = `900 64px ${FONT_NUM}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.save(); ctx.translate(cx, cy + 4); ctx.transform(1, 0, -0.16, 1, 0, 0); ctx.fillText(num, 0, 0); ctx.restore();
    ctx.restore();
    // 리어 쿼터 (세로 스택)
    const bx = mx(208);
    ctx.save();
    drawBrandGlyph(ctx, spec.brand, bx, 62, 22, acc);
    // 워드마크(글리프 없이) — 폭 76px 안에 맞춤
    ctx.font = `900 12px ${FONT_UI}`; ctx.textBaseline = 'middle';
    const bw = drawBrandLogo(ctx, spec.brand, bx, 88, 12, acc, 'center', false);
    ctx.fillStyle = acc; ctx.fillRect(bx - Math.min(34, bw / 2), 99, Math.min(68, bw), 2);
    if (spec.name) drawFitText(ctx, spec.name, bx, 116, 76, 11, 800, '#F2F6FF', outline);
    ctx.restore();
    // 앞쪽 액센트 태그
    ctx.fillStyle = rgba(acc, 0.92);
    const tx = mx(30);
    roundRect(ctx, tx - 21, 202, 42, 15, 3); ctx.fill();
    ctx.fillStyle = shade(spec.base, 0.4);
    ctx.font = `900 8.5px ${FONT_UI}`;
    ctx.textBaseline = 'middle';
    drawTrackedText(ctx, LIVERY_BRANDS[spec.brand].country + ' · ' + spec.number, tx, 210, 1.0, 'center');
  }
  ctx.restore();
}

function drawFinish(ctx, spec, zone) {
  ctx.save();
  // 위쪽(빛 받는 면) 밝게 → 아래로 어두워지는 클리어코트 그라데이션
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  if (spec.finish === 'gloss') {
    g.addColorStop(0, 'rgba(255,255,255,0.16)'); g.addColorStop(0.32, 'rgba(255,255,255,0.03)');
    g.addColorStop(0.62, 'rgba(0,0,0,0.02)'); g.addColorStop(1, 'rgba(0,0,0,0.22)');
  } else if (spec.finish === 'satin') {
    g.addColorStop(0, 'rgba(255,255,255,0.09)'); g.addColorStop(0.5, 'rgba(255,255,255,0.01)'); g.addColorStop(1, 'rgba(0,0,0,0.16)');
  } else {
    g.addColorStop(0, 'rgba(255,255,255,0.03)'); g.addColorStop(1, 'rgba(0,0,0,0.10)');
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  if (spec.finish === 'gloss') {
    // 대각 하이라이트 스트릭 2개
    ctx.globalAlpha = 0.10;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath(); ctx.moveTo(0, 168); ctx.lineTo(170, 0); ctx.lineTo(210, 0); ctx.lineTo(0, 208); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 0.06;
    ctx.beginPath(); ctx.moveTo(70, 256); ctx.lineTo(256, 72); ctx.lineTo(256, 98); ctx.lineTo(96, 256); ctx.closePath(); ctx.fill();
  } else if (spec.finish === 'matte') {
    // 무광 미세 입자(결정적)
    const rnd = mulberry32(fnv1a(spec.base + spec.stripe + zone.label).split('').reduce((a, c) => a + c.charCodeAt(0), 0) | 0);
    ctx.globalAlpha = 0.05;
    for (let i = 0; i < 260; i++) {
      ctx.fillStyle = i % 2 ? '#FFFFFF' : '#000000';
      ctx.fillRect(rnd() * 256, rnd() * 256, 1.5, 1.5);
    }
  }
  ctx.restore();
}

function drawZone(ctx, spec, zoneId) {
  const zone = LIVERY_ZONES[zoneId];
  const horizontal = zoneId === 'left' || zoneId === 'right';
  const mirrored = zoneId === 'right';
  ctx.save();
  ctx.beginPath(); ctx.rect(zone.x, zone.y, zone.w, zone.h); ctx.clip();
  ctx.translate(zone.x, zone.y);

  // 1) 베이스 컬러(살짝 입체감 있는 수직 그라데이션)
  const bg = ctx.createLinearGradient(0, 0, 0, 256);
  bg.addColorStop(0, shade(spec.base, 1.12));
  bg.addColorStop(0.5, spec.base);
  bg.addColorStop(1, shade(spec.base, 0.82));
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 256);

  // 2) 스트라이프 — 우측면은 좌우 반전해서 그린다(UV 대칭)
  ctx.save();
  if (mirrored) { ctx.translate(256, 0); ctx.scale(-1, 1); }
  ctx.beginPath(); ctx.rect(0, 0, 256, 256); ctx.clip();
  drawStripes(ctx, spec, horizontal ? 'horizontal' : 'vertical');
  ctx.restore();

  // 3) 패널 디테일
  drawPanelDetail(ctx, zoneId, spec);

  // 4) 데칼(번호/브랜드/네임)
  drawDecals(ctx, spec, zoneId, mirrored);

  // 5) 마감(광택/사틴/무광)
  drawFinish(ctx, spec, zone);
  ctx.restore();
}

// 메인 렌더 — 512x512 논리 좌표계. size 로 실제 픽셀 크기 조절(256/512/1024).
export function drawLivery(ctx, spec, size = LIVERY_SIZE) {
  const s = normalizeLivery(spec);
  const scale = size / LIVERY_SIZE;
  ctx.save();
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.clearRect(0, 0, LIVERY_SIZE, LIVERY_SIZE);
  ctx.fillStyle = s.base;
  ctx.fillRect(0, 0, LIVERY_SIZE, LIVERY_SIZE);
  for (const z of LIVERY_ZONE_IDS) drawZone(ctx, s, z);
  // 시트 구분선(UV 경계 표시 — 아주 얇게)
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(256, 0); ctx.lineTo(256, 512); ctx.moveTo(0, 256); ctx.lineTo(512, 256); ctx.stroke();
  ctx.restore();
  return s;
}

// 새 캔버스 생성(브라우저/Offscreen). 반환: HTMLCanvasElement
export function createLiveryCanvas(spec, size = LIVERY_SIZE) {
  const s = normalizeLivery(spec);
  const canvas = (typeof document !== 'undefined')
    ? document.createElement('canvas')
    : new OffscreenCanvas(size, size);
  canvas.width = size; canvas.height = size;
  const ctx = canvas.getContext('2d');
  drawLivery(ctx, s, size);
  return canvas;
}

export function liveryDataURL(spec, size = 256) {
  const c = createLiveryCanvas(spec, size);
  return c.toDataURL('image/png');
}

// UV(0..1, 0..1) → 어느 구역인가 (통합 시 데칼 매핑/디버그용)
export function uvToZone(u, v) {
  if (v < 0.5) return u < 0.5 ? 'hood' : 'roof';
  return u < 0.5 ? 'left' : 'right';
}

// 구역의 UV 사각형(Three.js 텍스처 flipY=true 기준: 캔버스 y=0 → v=1).
// 통합 시 차체 패널 쿼드(PlaneGeometry 등)에 이 UV를 지정하면 해당 구역만 매핑된다.
export function zoneUVRect(zoneId) {
  const z = LIVERY_ZONES[zoneId] || LIVERY_ZONES.hood;
  return { u0: z.x / LIVERY_SIZE, u1: (z.x + z.w) / LIVERY_SIZE, v0: 1 - (z.y + z.h) / LIVERY_SIZE, v1: 1 - z.y / LIVERY_SIZE };
}

// =====================================================================================
// THREE.JS 연결 (THREE 는 인자로 받아 모듈 의존성 0 유지)
// =====================================================================================
// Three.js CanvasTexture 생성. 통합: const tex = createLiveryTexture(THREE, livery); M.paint.map = tex; M.paint.color.setHex(0xffffff);
export function createLiveryTexture(THREE, spec, opts = {}) {
  if (!THREE || typeof THREE.CanvasTexture !== 'function') throw new Error('createLiveryTexture: THREE.CanvasTexture 가 필요합니다');
  const s = normalizeLivery(spec);
  const size = opts.size || LIVERY_SIZE;
  const canvas = createLiveryCanvas(s, size);
  const tex = new THREE.CanvasTexture(canvas);
  if ('colorSpace' in tex && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
  else if ('encoding' in tex && THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
  tex.anisotropy = opts.anisotropy || 8;
  tex.needsUpdate = true;
  tex.userData = { ...(tex.userData || {}), livery: s, hash: liveryHash(s), schema: LIVERY_SCHEMA };
  return tex;
}

// 차체 material 에 리버리 텍스처 적용(원본 상태를 material.liveryPrev 에 보관)
export function applyLiveryToMaterial(material, texture, spec) {
  if (!material) return null;
  const s = normalizeLivery(spec);
  const fin = LIVERY_FINISHES.find((f) => f.id === s.finish) || LIVERY_FINISHES[0];
  if (!material.liveryPrev) {
    material.liveryPrev = {
      map: material.map !== undefined ? material.map : null,
      color: material.color && material.color.getHex ? material.color.getHex() : null,
      roughness: material.roughness, metalness: material.metalness,
      clearcoat: material.clearcoat, clearcoatRoughness: material.clearcoatRoughness,
    };
  }
  if (texture) material.map = texture;
  if (material.color && material.color.setHex) material.color.setHex(0xFFFFFF);
  if (material.roughness !== undefined) material.roughness = fin.roughness;
  if (material.metalness !== undefined) material.metalness = fin.metalness;
  if (material.clearcoat !== undefined) material.clearcoat = fin.clearcoat;
  if (material.clearcoatRoughness !== undefined) material.clearcoatRoughness = fin.clearcoatRoughness;
  material.needsUpdate = true;
  return { material, spec: s, finish: s.finish, hash: liveryHash(s) };
}

export function restoreLiveryMaterial(material) {
  if (!material || !material.liveryPrev) return false;
  const p = material.liveryPrev;
  material.map = p.map;
  if (p.color != null && material.color && material.color.setHex) material.color.setHex(p.color);
  if (p.roughness !== undefined) material.roughness = p.roughness;
  if (p.metalness !== undefined) material.metalness = p.metalness;
  if (p.clearcoat !== undefined) material.clearcoat = p.clearcoat;
  if (p.clearcoatRoughness !== undefined) material.clearcoatRoughness = p.clearcoatRoughness;
  delete material.liveryPrev;
  material.needsUpdate = true;
  return true;
}

// UI/리포트용 요약 문장
export function describeLivery(spec) {
  const s = normalizeLivery(spec);
  const stripe = s.stripe === 'none' ? '스트라이프 없음' : `${(STRIPE_STYLES.find((x) => x.id === s.stripe) || {}).name || s.stripe}`;
  const fin = (LIVERY_FINISHES.find((f) => f.id === s.finish) || {}).name || s.finish;
  return `#${s.number} · ${s.brand} · ${stripe} · ${fin}${s.name ? ' · ' + s.name : ''}`;
}
