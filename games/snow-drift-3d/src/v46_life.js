// SNOW DRIFT 3D — V4.6 「디테일 · 라이프 · 수익화」 pure-logic module (no three.js / DOM dependency).
//
//   · REAL KOREA TIME & WEATHER — Asia/Seoul clock (solar elevation → day / sunset / night) and Open-Meteo
//     current weather (free, no API key, Seoul coordinates) mapped to the game's weather states + V4.5 road states.
//   · 3D HAIR SALON catalog — the 4 CC0 hair meshes already owned (short02 · short04 · long01 · ponytail01)
//     + 12 dye colours (real hair-material tint + _CCEDGE highlight) with coin prices.
//   · 3D FASHION catalog — street casual shop (low price) + luxury boutique (high price) over the real CC0
//     clothing meshes (tshirt · hoodie · jeans · shoes): colour · ccMask secondary · pattern texture · gloss.
//   · 3D SELF CAR WASH bay — placement + paint dirt/foam visual curve (dust/mud → tint, roughness, foam white-out).
//   · V4.6 city venue placement (hair salon · street shop · boutique) resolved against the V4.2.1 world30 layout
//     footprints with the same OBB SAT separation rules (no overlap with the road, civic buildings or 76 homes).
//
// All numbers here are the single source of truth used by main.js, the 3D scene, the panels and functest.

import { WORLD30, makeObb, obbSeparation, obbRoadDistance } from './world30_layout.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const r2 = (v) => Math.round(v * 100) / 100;

// =====================================================================================
// 1) REAL KOREA TIME (Asia/Seoul) + Open-Meteo weather (free, no key)
// =====================================================================================
export const SEOUL = Object.freeze({ lat: 37.5665, lon: 126.9780, name: '서울', tz: 'Asia/Seoul' });
export const KST_OFFSET_MS = 9 * 3600 * 1000;
export const OPEN_METEO_URL = 'https://api.open-meteo.com/v1/forecast?latitude=37.5665&longitude=126.9780&current=temperature_2m,weather_code,is_day,precipitation,wind_speed_10m&timezone=Asia%2FSeoul';
export const REALTIME_FETCH_MS = 10 * 60 * 1000;    // refresh real weather every 10 minutes
export const REALTIME_STALE_MS = 30 * 60 * 1000;    // cached forecast older than 30 min is labelled stale

// Calendar parts in KST, independent of the device timezone.
export function kstParts(ms = Date.now()) {
  const d = new Date(Number(ms) + KST_OFFSET_MS);
  const y = d.getUTCFullYear(), mo = d.getUTCMonth() + 1, da = d.getUTCDate();
  const hh = d.getUTCHours(), mi = d.getUTCMinutes(), ss = d.getUTCSeconds();
  const p = (n) => String(n).padStart(2, '0');
  const startOfYear = Date.UTC(y, 0, 1);
  const dayOfYear = Math.floor((Date.UTC(y, mo - 1, da) - startOfYear) / 86400000) + 1;
  return { y, mo, da, hh, mi, ss, hour: hh + mi / 60 + ss / 3600, dayOfYear, hhmm: `${p(hh)}:${p(mi)}`, hhmmss: `${p(hh)}:${p(mi)}:${p(ss)}`, date: `${y}-${p(mo)}-${p(da)}` };
}

// Rough NOAA solar elevation for Seoul (deg) — enough to separate day / sunset / night by the real sun.
export function solarElevationDeg(hour, dayOfYear, latDeg = SEOUL.lat) {
  const lat = latDeg * Math.PI / 180;
  const decl = 23.44 * Math.PI / 180 * Math.sin(2 * Math.PI * (284 + dayOfYear) / 365);
  const H = (hour - 12.5) * 15 * Math.PI / 180;      // solar noon ≈ 12:30 KST for Seoul (longitude 127°E vs 135°E meridian)
  const sinEl = Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(H);
  return Math.asin(clamp(sinEl, -1, 1)) * 180 / Math.PI;
}

// day: sun above +8° · sunset: −6°..+8° (golden hour / civil twilight) · night: below −6°
export function timeOfDayFor(ms = Date.now()) {
  const k = kstParts(ms);
  const elev = solarElevationDeg(k.hour, k.dayOfYear);
  const period = elev > 8 ? 'day' : elev >= -6 ? 'sunset' : 'night';
  const label = period === 'day' ? '낮' : period === 'sunset' ? '노을' : '밤';
  return { hour: +k.hour.toFixed(2), hhmm: k.hhmm, hhmmss: k.hhmmss, date: k.date, dayOfYear: k.dayOfYear, elevDeg: +elev.toFixed(1), period, label };
}

// WMO weather code (Open-Meteo) → game weather state + honest label.
// gameWeather: 'clear' | 'rain' | 'snowstorm' | 'fog' (the V3.3 WEATHER states already used by setWeather)
export function weatherFromCode(code) {
  const c = Number(code);
  if (!Number.isFinite(c)) return null;
  const m = (kind, label, gameWeather, road) => ({ code: c, kind, label, gameWeather, road });
  if (c === 0) return m('clear', '맑음', 'clear', 'dry');
  if (c === 1 || c === 2) return m('cloudy', '구름 조금', 'clear', 'dry');
  if (c === 3) return m('cloudy', '흐림', 'clear', 'dry');
  if (c === 45 || c === 48) return m('fog', '안개', 'auto', 'wet');
  if (c === 51 || c === 53 || c === 55 || c === 56 || c === 57) return m('rain', '이슬비', 'rain', 'wet');
  if (c === 61 || c === 63 || c === 65 || c === 80 || c === 81 || c === 82) return m('rain', c >= 65 || c === 82 ? '강한 비' : '비', 'rain', 'wet');
  if (c === 66 || c === 67) return m('rain', '어는 비', 'rain', 'ice');
  if (c === 71 || c === 73 || c === 75 || c === 77 || c === 85 || c === 86) return m('snow', c >= 75 || c === 86 ? '폭설' : '눈', 'snowstorm', 'snow');
  if (c >= 95) return m('rain', '뇌우', 'rain', 'wet');
  return m('cloudy', `코드 ${c}`, 'clear', 'dry');
}

// Parse an Open-Meteo `/v1/forecast` current block. Returns null when unusable.
export function parseOpenMeteo(json) {
  if (!json || typeof json !== 'object' || !json.current) return null;
  const cur = json.current;
  const code = Number(cur.weather_code);
  if (!Number.isFinite(code)) return null;
  const w = weatherFromCode(code);
  const temp = Number(cur.temperature_2m);
  return {
    ok: true, code: w.code, kind: w.kind, label: w.label, gameWeather: w.gameWeather, road: w.road,
    tempC: Number.isFinite(temp) ? Math.round(temp * 10) / 10 : null,
    isDay: cur.is_day === 1 || cur.is_day === true,
    precip: Number.isFinite(Number(cur.precipitation)) ? Math.round(Number(cur.precipitation) * 10) / 10 : 0,
    windKmh: Number.isFinite(Number(cur.wind_speed_10m)) ? Math.round(Number(cur.wind_speed_10m) * 10) / 10 : null,
  };
}

// Compose the live state string shown in the panel/HUD (honest about the source).
export function realtimeEnvState(nowMs, forecast, opts = {}) {
  const tod = timeOfDayFor(nowMs);
  const f = forecast && forecast.ok ? forecast : null;
  let source = 'none', weatherText = '날씨 정보 없음 — 시간대만 반영', kind = null, gameWeather = null, road = null;
  if (f) {
    const age = Number.isFinite(f.atMs) ? Math.max(0, nowMs - f.atMs) : 0;
    kind = f.kind; gameWeather = f.gameWeather; road = f.road;
    const tempTxt = f.tempC == null ? '' : ` ${f.tempC.toFixed(1)}°`;
    if (opts.liveError) { source = 'cache'; weatherText = `이전 캐시 · ${f.label}${tempTxt} (실시간 실패 — ${opts.liveError})`; }
    else if (age > REALTIME_STALE_MS) { source = 'stale'; weatherText = `캐시 오래됨 · ${f.label}${tempTxt}`; }
    else { source = 'live'; weatherText = `${f.label}${tempTxt} · ${f.road === 'snow' ? '눈길' : f.road === 'wet' ? '젖은 노면' : f.road === 'ice' ? '결빙' : '건조'}`; }
  } else if (opts.liveError) {
    source = 'fallback'; weatherText = `실시간 실패 — ${opts.liveError} · 기존 날씨 설정 유지`;
  }
  return {
    nowMs, date: tod.date, hhmm: tod.hhmm, hhmmss: tod.hhmmss, period: tod.period, periodLabel: tod.label, elevDeg: tod.elevDeg,
    kind, gameWeather, road, source, weatherText,
    tempC: f ? f.tempC : null,
    clockText: `${tod.hhmm} KST · ${tod.label}`,
  };
}

// =====================================================================================
// 2) 3D HAIR SALON — 4 CC0 hair meshes (sex-matched) + 12 dye colours
// =====================================================================================
// Dye colours are applied to the real hair material (sRGB swatch × gain 2.0, same pipeline as hairColor) and the
// `_CCEDGE` vertex stream blends a lighter highlight toward the hair tips (no fake items — the 4 meshes exist).
export const HAIR_DYES = Object.freeze([
  { id: 'noir', name: '시크 블랙', en: 'NOIR BLACK', color: 0x14110f, highlight: 0x3a3430, price: 60000 },
  { id: 'espresso', name: '에스프레소', en: 'ESPRESSO', color: 0x2a1d16, highlight: 0x5a4332, price: 60000 },
  { id: 'ash', name: '애쉬 그레이', en: 'ASH GREY', color: 0x55565c, highlight: 0x9a9da6, price: 90000 },
  { id: 'honey', name: '허니 블론드', en: 'HONEY BLONDE', color: 0xd9a441, highlight: 0xf3d58a, price: 100000 },
  { id: 'platinum', name: '플래티넘', en: 'PLATINUM SILVER', color: 0xc9ced6, highlight: 0xf2f5fa, price: 110000 },
  { id: 'wine', name: '와인 버건디', en: 'WINE BURGUNDY', color: 0x5c1f2a, highlight: 0x9a3a4a, price: 100000 },
  { id: 'rose', name: '로즈 핑크', en: 'ROSE PINK', color: 0xc96b8a, highlight: 0xf0a6bd, price: 110000 },
  { id: 'copper', name: '코퍼 오렌지', en: 'COPPER', color: 0xb4552a, highlight: 0xe58a55, price: 100000 },
  { id: 'emerald', name: '딥 에메랄드', en: 'EMERALD', color: 0x1f6b4f, highlight: 0x45b085, price: 120000 },
  { id: 'violet', name: '울트라 바이올렛', en: 'VIOLET', color: 0x5b3b8c, highlight: 0x9a76d6, price: 120000 },
  { id: 'cobalt', name: '코발트 블루', en: 'COBALT BLUE', color: 0x24457f, highlight: 0x5b86c9, price: 120000 },
  { id: 'mint', name: '민트 실버', en: 'MINT SILVER', color: 0x7fb8aa, highlight: 0xd0f0e6, price: 110000 },
]);
export const HAIR_DYE_IDS = HAIR_DYES.map((d) => d.id);
export const HAIR_DYE_GAIN = 2.0;

// The 4 CC0 hair styles already in assets/character/cc/ (index = CHARACTER_OPTIONS.hairStyle index).
export const SALON_STYLES = Object.freeze([
  { idx: 0, id: 'short02', name: '숏 컷', en: 'SHORT CUT', sex: 'm', file: 'hair_short02.glb', price: 150000 },
  { idx: 1, id: 'short04', name: '슬릭 숏', en: 'SLEEK SHORT', sex: 'm', file: 'hair_short04.glb', price: 180000 },
  { idx: 2, id: 'long01', name: '롱', en: 'LONG', sex: 'f', file: 'hair_long01.glb', price: 200000 },
  { idx: 3, id: 'ponytail01', name: '포니테일', en: 'PONYTAIL', sex: 'f', file: 'hair_ponytail01.glb', price: 220000 },
]);
export const salonStyleBySex = (sex) => SALON_STYLES.filter((s) => s.sex === (sex === 'f' ? 'f' : 'm'));
export const dyeById = (id) => HAIR_DYES.find((d) => d.id === id) || null;
export const dyeByIdx = (i) => (Number.isInteger(i) && i >= 0 && i < HAIR_DYES.length ? HAIR_DYES[i] : null);

// Coin price for a salon appointment: changing the style costs the style price (free if it is the current one),
// dyeing costs the dye price — re-picking what is already worn is free.
export function salonQuote(cur, next, owned = []) {
  const isCurStyle = next.styleIdx === cur.styleIdx;
  const isCurDye = next.dyeId === cur.dyeId;
  const st = isCurStyle ? 0 : (owned.includes('style:' + (SALON_STYLES[next.styleIdx] || {}).id) ? 0 : (SALON_STYLES[next.styleIdx] || {}).price || 0);
  const dy = isCurDye ? 0 : (owned.includes('dye:' + next.dyeId) ? 0 : (dyeById(next.dyeId) || {}).price || 0);
  const legacyStyle = !isCurStyle && cur.legacyStyle && next.styleIdx === cur.legacyStyle ? SALON_STYLES[next.styleIdx].price : st;
  // (a style you were already wearing from the base character is not charged — the appointment only charges a real change)
  const styleCost = isCurStyle ? 0 : (cur.freeStyleIdx === next.styleIdx ? 0 : legacyStyle);
  return { styleCost, dyeCost: dy, total: styleCost + dy, isCurStyle, isCurDye };
}

export function defaultSalonSave() {
  return { styleIdx: null, dyeId: null, owned: [], visits: 0, spent: 0, last: null };
}

// =====================================================================================
// 3) 3D FASHION — street casual shop + luxury boutique (real CC0 clothes: tshirt · hoodie · jeans · shoes)
// =====================================================================================
// pattern: 'solid' (no overlay) · 'stripes' · 'racing' · 'checker' · 'carbon' · 'pinstripe' · 'camo' · 'gradient' · 'goldtrim'
// mesh: which real CC0 clothing mesh the item dresses (top → tshirt/hoodie; bottom → jeans; shoes → shoes).
export const WARDROBE_STORES = Object.freeze({
  street: { id: 'street', name: '스트리트 캐주얼', en: 'STREET CASUAL', venueId: 'street_shop', tagline: '보세 · 데일리 스트리트웨어' },
  boutique: { id: 'boutique', name: '명품 부티크', en: 'MAISON BOUTIQUE', venueId: 'boutique', tagline: '다크 럭셔리 · 테일러드' },
});

export const WARDROBE = Object.freeze([
  // ---------------- STREET (저가 · 12종) ----------------
  { id: 'st_tee_white', store: 'street', slot: 'top', mesh: 'tshirt', name: '베이직 화이트 티', en: 'BASIC WHITE TEE', price: 30000, primary: '#e8e6e1', secondary: '#c9c5bc', pattern: 'solid', patColor: '#ffffff', patScale: 1, patAmt: 0, roughness: 0.92, metalness: 0.0, desc: '무지 코튼 티 — 오프화이트 톤' },
  { id: 'st_tee_racing', store: 'street', slot: 'top', mesh: 'tshirt', name: '레이싱 그래픽 티', en: 'RACING GRAPHIC TEE', price: 70000, primary: '#15171c', secondary: '#d93a2a', pattern: 'racing', patColor: '#d93a2a', patScale: 3, patAmt: 0.92, roughness: 0.86, metalness: 0.02, desc: '가슴 레이싱 스트라이프 + 레드 포인트' },
  { id: 'st_tee_stripe', store: 'street', slot: 'top', mesh: 'tshirt', name: '브레톤 스트라이프 티', en: 'BRETON STRIPE TEE', price: 60000, primary: '#1e2a40', secondary: '#e8e6e1', pattern: 'stripes', patColor: '#e8e6e1', patScale: 6, patAmt: 0.9, roughness: 0.9, metalness: 0.0, desc: '네이비 × 화이트 가로 스트라이프' },
  { id: 'st_hood_olive', store: 'street', slot: 'top', mesh: 'hoodie', name: '올리브 카고 후디', en: 'OLIVE CARGO HOODIE', price: 105000, primary: '#39402f', secondary: '#23261d', pattern: 'camo', patColor: '#2a2f22', patScale: 5, patAmt: 0.55, roughness: 0.95, metalness: 0.0, desc: '카모 패턴 올리브 후디' },
  { id: 'st_hood_checker', store: 'street', slot: 'top', mesh: 'hoodie', name: '체커보드 후디', en: 'CHECKER HOODIE', price: 115000, primary: '#24272d', secondary: '#8a8f98', pattern: 'checker', patColor: '#8a8f98', patScale: 8, patAmt: 0.8, roughness: 0.93, metalness: 0.0, desc: '차콜 × 그레이 체커보드' },
  { id: 'st_jeans_blue', store: 'street', slot: 'bottom', mesh: 'jeans', name: '워시드 데님 진', en: 'WASHED DENIM', price: 80000, primary: '#3d5f8c', secondary: null, pattern: 'pinstripe', patColor: '#5b7eab', patScale: 10, patAmt: 0.28, roughness: 0.88, metalness: 0.0, desc: '워시드 인디고 데님' },
  { id: 'st_jeans_black', store: 'street', slot: 'bottom', mesh: 'jeans', name: '블랙 스키니 진', en: 'BLACK SKINNY JEANS', price: 85000, primary: '#17181c', secondary: null, pattern: 'solid', patColor: '#000000', patScale: 1, patAmt: 0, roughness: 0.82, metalness: 0.02, desc: '블랙 데님 — 살짝 광택' },
  { id: 'st_jeans_khaki', store: 'street', slot: 'bottom', mesh: 'jeans', name: '카키 워크 팬츠', en: 'KHAKI WORK PANTS', price: 75000, primary: '#59523f', secondary: null, pattern: 'camo', patColor: '#433e30', patScale: 4, patAmt: 0.45, roughness: 0.94, metalness: 0.0, desc: '카키 카모 워크 팬츠' },
  { id: 'st_shoes_canvas', store: 'street', slot: 'shoes', mesh: 'shoes', name: '캔버스 스니커즈', en: 'CANVAS SNEAKERS', price: 55000, primary: '#e3e0d8', secondary: '#2a2e35', pattern: 'solid', patColor: '#ffffff', patScale: 1, patAmt: 0, roughness: 0.8, metalness: 0.0, desc: '오프화이트 캔버스 + 블랙 스트라이프' },
  { id: 'st_shoes_running', store: 'street', slot: 'shoes', mesh: 'shoes', name: '러닝 스니커즈', en: 'RUNNING SNEAKERS', price: 65000, primary: '#2a6bff', secondary: '#e8e6e1', pattern: 'stripes', patColor: '#e8e6e1', patScale: 6, patAmt: 0.7, roughness: 0.68, metalness: 0.05, desc: '블루 러너 — 사이드 스트라이프' },
  { id: 'st_shoes_boot', store: 'street', slot: 'shoes', mesh: 'shoes', name: '워크 부츠', en: 'WORK BOOTS', price: 90000, primary: '#3b2a1e', secondary: '#1f1710', pattern: 'solid', patColor: '#000000', patScale: 1, patAmt: 0, roughness: 0.62, metalness: 0.08, desc: '브라운 레더 워크 부츠' },
  { id: 'st_hood_embers', store: 'street', slot: 'top', mesh: 'hoodie', name: '엠버 그라데이션 후디', en: 'EMBER GRADIENT HOODIE', price: 125000, primary: '#3a1c14', secondary: '#ff6b35', pattern: 'gradient', patColor: '#ff6b35', patScale: 2, patAmt: 0.72, roughness: 0.9, metalness: 0.0, desc: '밑단으로 번지는 엠버 그라데이션' },
  // ---------------- BOUTIQUE (고가 · 12종) ----------------
  { id: 'bt_tee_tux', store: 'boutique', slot: 'top', mesh: 'tshirt', name: '턱시도 스트라이프 티', en: 'TUXEDO STRIPE TEE', price: 2160000, primary: '#101216', secondary: '#C8A96A', pattern: 'pinstripe', patColor: '#C8A96A', patScale: 12, patAmt: 0.5, roughness: 0.55, metalness: 0.12, desc: '블랙 × 골드 핀스트라이프 — 새틴 광택' },
  { id: 'bt_tee_mono', store: 'boutique', slot: 'top', mesh: 'tshirt', name: '모노그램 실크 티', en: 'MONOGRAM SILK TEE', price: 2340000, primary: '#1b1d24', secondary: '#d9c08a', pattern: 'goldtrim', patColor: '#d9c08a', patScale: 4, patAmt: 0.62, roughness: 0.42, metalness: 0.25, desc: '실크 터치 + 골드 트림 패턴' },
  { id: 'bt_hood_noir', store: 'boutique', slot: 'top', mesh: 'hoodie', name: '누아르 골드 후디', en: 'NOIR GOLD HOODIE', price: 3105000, primary: '#0d0e12', secondary: '#C8A96A', pattern: 'goldtrim', patColor: '#C8A96A', patScale: 5, patAmt: 0.7, roughness: 0.5, metalness: 0.2, desc: '옵시디언 블랙 + 골드 파이핑 후디' },
  { id: 'bt_hood_carbon', store: 'boutique', slot: 'top', mesh: 'hoodie', name: '카본 다이아몬드 후디', en: 'CARBON DIAMOND HOODIE', price: 3330000, primary: '#15181e', secondary: '#3a3f47', pattern: 'carbon', patColor: '#5a6068', patScale: 14, patAmt: 0.65, roughness: 0.36, metalness: 0.42, desc: '카본 위브 텍스처 — 하이테크 광택' },
  { id: 'bt_jeans_tailor', store: 'boutique', slot: 'bottom', mesh: 'jeans', name: '테일러드 울 진', en: 'TAILORED WOOL TROUSER', price: 2520000, primary: '#191b21', secondary: null, pattern: 'pinstripe', patColor: '#7a7f8c', patScale: 14, patAmt: 0.42, roughness: 0.46, metalness: 0.14, desc: '울 트라우저 — 핀스트라이프 · 드레이프 광택' },
  { id: 'bt_jeans_charcoal', store: 'boutique', slot: 'bottom', mesh: 'jeans', name: '다크 체크 트라우저', en: 'DARK CHECK TROUSER', price: 2430000, primary: '#20232b', secondary: null, pattern: 'checker', patColor: '#4a4f5c', patScale: 12, patAmt: 0.5, roughness: 0.5, metalness: 0.1, desc: '다크 글렌체크 트라우저' },
  { id: 'bt_jeans_midnight', store: 'boutique', slot: 'bottom', mesh: 'jeans', name: '미드나이트 실크 진', en: 'MIDNIGHT SILK DENIM', price: 2655000, primary: '#101826', secondary: null, pattern: 'gradient', patColor: '#2a4a7a', patScale: 2, patAmt: 0.5, roughness: 0.34, metalness: 0.28, desc: '미드나이트 블루 그라데이션 — 실키 광택' },
  { id: 'bt_shoes_oxford', store: 'boutique', slot: 'shoes', mesh: 'shoes', name: '블랙 옥스퍼드', en: 'BLACK OXFORD', price: 2790000, primary: '#0e0f13', secondary: '#C8A96A', pattern: 'solid', patColor: '#000000', patScale: 1, patAmt: 0, roughness: 0.28, metalness: 0.35, desc: '블랙 폴리시드 레더 옥스퍼드 — 골드 아이릿' },
  { id: 'bt_shoes_gold', store: 'boutique', slot: 'shoes', mesh: 'shoes', name: '골드 악센트 로퍼', en: 'GOLD ACCENT LOAFER', price: 2970000, primary: '#1a1410', secondary: '#d9b45c', pattern: 'goldtrim', patColor: '#d9b45c', patScale: 5, patAmt: 0.72, roughness: 0.3, metalness: 0.4, desc: '다크 브라운 로퍼 + 골드 트림' },
  { id: 'bt_shoes_runner', store: 'boutique', slot: 'shoes', mesh: 'shoes', name: '카본 러너', en: 'CARBON RUNNER', price: 2610000, primary: '#111318', secondary: '#9aa0a8', pattern: 'carbon', patColor: '#6a7078', patScale: 12, patAmt: 0.6, roughness: 0.5, metalness: 0.3, desc: '카본 위브 러너 — 테크니컬' },
  { id: 'bt_tee_gold', store: 'boutique', slot: 'top', mesh: 'tshirt', name: '골드 셰브런 티', en: 'GOLD CHEVRON TEE', price: 2250000, primary: '#12141a', secondary: '#C8A96A', pattern: 'racing', patColor: '#C8A96A', patScale: 3, patAmt: 0.8, roughness: 0.5, metalness: 0.18, desc: '골드 셰브런 레이싱 테이프' },
  { id: 'bt_hood_checker', store: 'boutique', slot: 'top', mesh: 'hoodie', name: '모노크롬 체커 후디', en: 'MONOCHROME CHECKER HOODIE', price: 3195000, primary: '#0f1116', secondary: '#c9ccd2', pattern: 'checker', patColor: '#c9ccd2', patScale: 10, patAmt: 0.6, roughness: 0.48, metalness: 0.18, desc: '모노크롬 체크 — 테일러드 후디' },
]);
export const WARDROBE_IDS = WARDROBE.map((w) => w.id);
export const wardrobeById = (id) => WARDROBE.find((w) => w.id === id) || null;
export const wardrobeByStore = (store) => WARDROBE.filter((w) => w.store === store);

export function defaultWardrobeSave() {
  return { owned: [], equipped: { top: null, bottom: null, shoes: null }, spent: 0, last: null };
}
// Effective equipped id per slot — only owned & slot-matching items count.
export function normalizeWardrobe(raw) {
  const base = defaultWardrobeSave();
  if (!raw || typeof raw !== 'object') return base;
  const owned = Array.isArray(raw.owned) ? [...new Set(raw.owned.filter((id) => WARDROBE_IDS.includes(id)))] : [];
  base.owned = owned;
  const eq = raw.equipped && typeof raw.equipped === 'object' ? raw.equipped : {};
  for (const slot of ['top', 'bottom', 'shoes']) {
    const id = eq[slot];
    const it = wardrobeById(id);
    base.equipped[slot] = it && it.slot === slot && owned.includes(id) ? id : null;
  }
  base.spent = Number.isFinite(Number(raw.spent)) ? Math.max(0, Number(raw.spent)) : 0;
  base.last = raw.last && typeof raw.last === 'object' ? raw.last : null;
  return base;
}
// Overlay object for character.js: slot → item definition (null = default outfit tint).
export function outfitOverlay(save) {
  const w = save && save.equipped ? save : defaultWardrobeSave();
  const out = { top: null, bottom: null, shoes: null };
  for (const slot of ['top', 'bottom', 'shoes']) { const it = wardrobeById(w.equipped[slot]); if (it) out[slot] = it; }
  return out;
}

// =====================================================================================
// 4) 3D SELF CAR WASH BAY — dirt → paint material curve + bay definition
// =====================================================================================
export const WASH_BAY = Object.freeze({
  id: 'carwash_bay', name: '셀프 세차 베이', en: 'SELF WASH 24H',
  len: 16, depth: 11.5, h: 4.8, front: WORLD30.front,
  /* lat of the bay centre from the road centreline (the pad starts at the sidewalk edge) */ latOffset: 18.4,
  stopRadiusS: 6.2, stopRadiusLat: 3.0, maxSpeedKmh: 6,
});

// Visual curve for the car paint material — pure numbers (main.js applies them to car.M.paint).
// dust: warm grey film · mud: dark brown slurry · foam: white snow foam · wetness: water film (glossy).
export const DIRT_COLORS = Object.freeze({ dust: 0x7a7166, mud: 0x4a3a2a, foam: 0xf2f6fa });
export function dirtVisual(wash, session) {
  const dust = clamp(Number(wash && wash.dust) || 0, 0, 100);
  const mud = clamp(Number(wash && wash.mud) || 0, 0, 100);
  const dirtMix = clamp((dust * 0.55 + mud * 0.75) / 100, 0, 0.82);      // 0 clean → ~0.8 covered
  const mudShare = (dust + mud) > 0.001 ? mud / (dust + mud) : 0;
  const foam = session ? clamp((Number(session.foam) || 0) / 100, 0, 1) : 0;
  const wet = session ? clamp((Number(session.wetness) || 0) / 100, 0, 1) : 0;
  return {
    dust: r2(dust), mud: r2(mud), dirtMix: Math.round(dirtMix * 1000) / 1000, mudShare: Math.round(mudShare * 1000) / 1000,
    foamMix: Math.round(foam * 1000) / 1000, wetMix: Math.round(wet * 1000) / 1000,
    // paint material response: dirt raises roughness, foam whites the surface out, wet restores gloss (lower roughness)
    roughnessAdd: dirtMix * 0.55,
    metalnessMul: 1 - dirtMix * 0.55,
    envMul: 1 - dirtMix * 0.45 + wet * 0.25,
  };
}

// =====================================================================================
// 5) V4.6 CITY VENUES — hair salon · street casual shop · luxury boutique (enterable 3D buildings)
// =====================================================================================
export const VENUE_DEFS = Object.freeze([
  { id: 'salon', venue: 'salon', name: '헤어 살롱', en: 'HAIR SALON · ATELIER', role: 'stylist', action: 'venue-salon', tpl: 'salon', len: 16, depth: 10, h: 6.2, color: 0x1b1a20, accent: 0xD6A6B8,
    cands: [{ ci: 70, off: 120, side: 1 }, { ci: 70, off: 250, side: -1 }, { ci: 71, off: 120, side: 1 }, { ci: 72, off: 260, side: -1 }, { ci: 74, off: 110, side: 1 }] },
  { id: 'street_shop', venue: 'street', name: '스트리트 캐주얼', en: 'STREET CASUAL', role: 'clerk', action: 'venue-street', tpl: 'shop', len: 16, depth: 9, h: 5.4, color: 0x20242a, accent: 0x7FC6C0,
    cands: [{ ci: 71, off: 240, side: 1 }, { ci: 71, off: 110, side: -1 }, { ci: 70, off: 260, side: -1 }, { ci: 72, off: 120, side: 1 }, { ci: 74, off: 250, side: -1 }] },
  { id: 'boutique', venue: 'boutique', name: '명품 부티크', en: 'MAISON BOUTIQUE', role: 'stylist', action: 'venue-boutique', tpl: 'boutique', len: 18, depth: 11, h: 6.8, color: 0x14151a, accent: 0xD8B876,
    cands: [{ ci: 72, off: 130, side: -1 }, { ci: 72, off: 250, side: 1 }, { ci: 73, off: 110, side: 1 }, { ci: 74, off: 240, side: 1 }, { ci: 70, off: 110, side: 1 }] },
]);

function venueFits(track, placed, cand, len, depth, minGap) {
  const obb = makeObb(track, cand.s, cand.side, cand.side * WORLD30.front, depth, len);
  const clear = obbRoadDistance(track, obb) - WORLD30.roadHalf;
  if (clear < WORLD30.roadClear) return null;
  for (const p of placed) if (obbSeparation(obb, p.obb) < minGap) return null;
  return obb;
}

// Deterministically resolve the 3 venue footprints in the city zone (chunks 70–74) against every existing
// world30 footprint (civic · property · fuel · landmark). Returns the venue slots + an audit.
export function placeV46Venues(track, layout) {
  const placed = (layout.footprints || []).slice();
  const venues = [];
  for (const def of VENUE_DEFS) {
    let found = null;
    for (const c of def.cands) {
      for (const shift of [0, 24, -24, 48, -48, 72, -72]) {
        const cand = { s: c.ci * WORLD30.chunkLen + c.off + shift, side: c.side };
        if (cand.s < c.ci * WORLD30.chunkLen + 40 || cand.s > (c.ci + 1) * WORLD30.chunkLen - 40) continue;
        const obb = venueFits(track, placed, cand, def.len, def.depth, WORLD30.buildingGap);
        if (obb) { found = { ...cand, obb, ci: c.ci }; break; }
      }
      if (found) break;
    }
    if (!found) { venues.push({ id: def.id, missing: true }); continue; }
    const slot = {
      id: def.id, venue: def.venue, kind: 'venue', zone: 'city', ci: found.ci, s: found.s, side: found.side, lat: found.side * 11.0, latFront: found.side * WORLD30.front,
      len: def.len, depth: def.depth, h: def.h, name: def.name, en: def.en, role: def.role, action: def.action, tpl: def.tpl, job: null, color: def.color, accent: def.accent,
    };
    venues.push(slot);
    placed.push({ id: 'venue:' + def.id, kind: 'venue', zone: 'city', ci: found.ci, s: found.s, side: found.side, latFront: slot.latFront, depth: def.depth, len: def.len, roadClearReq: WORLD30.roadClear, obb: found.obb });
  }
  // audit: re-check every venue against road clearance and every other footprint
  const audit = { ok: true, roadOk: 0, overlaps: 0, minGap: Infinity, missing: 0 };
  for (const v of venues) {
    if (v.missing) { audit.missing += 1; audit.ok = false; continue; }
    const fp = placed.find((p) => p.id === 'venue:' + v.id);
    const clear = obbRoadDistance(track, fp.obb) - WORLD30.roadHalf;
    if (clear >= WORLD30.roadClear) audit.roadOk += 1; else audit.ok = false;
    for (const p of placed) {
      if (p === fp) continue;
      const gap = obbSeparation(fp.obb, p.obb);
      if (gap < 0) audit.overlaps += 1;
      if (gap < audit.minGap) audit.minGap = gap;
    }
  }
  audit.minGap = Number.isFinite(audit.minGap) ? Math.round(audit.minGap * 100) / 100 : null;
  return { venues, audit, footprints: placed };
}

// =====================================================================================
// 6) V4.6 save block
// =====================================================================================
export function defaultV46Save() {
  return {
    realtime: { on: false, forecast: null, lastTryAt: 0, lastError: null },
    salon: defaultSalonSave(),
    wardrobe: defaultWardrobeSave(),
    carwash: { washes: 0, spent: 0, bays: 0, last: null },
    tow: { calls: 0, local: 0, online: 0, accepted: 0, spent: 0, last: null },
  };
}
