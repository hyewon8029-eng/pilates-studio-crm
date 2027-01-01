// SNOW DRIFT 3D — V4.1.5 STAGING MODULE (standalone ES module, zero dependencies)
// brand_map.js — GTA식 독자 가상 브랜드 10종 + 기하학 SVG 엠블럼 + 52종 차종 매핑 (상표권 안전)
//
//   원칙: 실제 브랜드의 로고 도형·동물·색 배합·폰트·모델명을 모방하지 않는다.
//         차종의 "국가·차급·디자인 감성"만 유지하고 브랜드명·모델명·엠블럼은 전부 독자 창작.
//   브랜드: KORSEN(독일 리어엔진 스포츠) · MARVELLA / VALENTE(이탈리아 슈퍼카·V12) · AEROX(영국 에어로·F1 하이퍼카)
//           IRONCREST(미국 머슬·픽업) · VALKEN(독일/유럽 럭셔리 세단·SUV) · APEXON(아시아 컴팩트·클래식·EV) · VANGUARD(상용·긴급·특수)
//   사용: getBrandInfo(carId) → { brand, modelName, svgEmblem, country, ... }
//         createEmblemNode(carId|brand) → 안전하게 파싱한 <svg> DOM 노드(innerHTML 불필요)
//         brandEmblemDataUri(brand) → CSS background 용 data URI
//
// 주의: 스테이징 전용. 통합 시 src/brand_map.js 로 이동(import 없음).

// ------------------------------------------------------------------ 8 original geometric emblems (viewBox 0 0 120 120)
const SVG_KORSEN = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" role="img" aria-label="KORSEN emblem">
  <title>KORSEN</title>
  <defs>
    <linearGradient id="sd-korsen-plate" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c1f26"/><stop offset="1" stop-color="#090a0e"/></linearGradient>
    <linearGradient id="sd-korsen-ink" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#efd9a4"/><stop offset="0.55" stop-color="#c8a96a"/><stop offset="1" stop-color="#8c713d"/></linearGradient>
  </defs>
  <path d="M60 6 L104 32 V88 L60 114 L16 88 V32 Z" fill="url(#sd-korsen-plate)" stroke="url(#sd-korsen-ink)" stroke-width="2"/>
  <path d="M60 16 L95 36.5 V83.5 L60 104 L25 83.5 V36.5 Z" fill="none" stroke="#c8a96a" stroke-opacity="0.42" stroke-width="1.2"/>
  <path d="M49 35 V85 M51 60 L73 35 M51 60 L75 85" fill="none" stroke="url(#sd-korsen-ink)" stroke-width="7" stroke-linecap="square"/>
  <path d="M60 24 L65 29 L60 34 L55 29 Z" fill="#e3c98e"/>
  <circle cx="60" cy="95" r="2.4" fill="#e3c98e" fill-opacity="0.8"/>
</svg>`;

const SVG_MARVELLA = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" role="img" aria-label="MARVELLA emblem">
  <title>MARVELLA</title>
  <defs>
    <linearGradient id="sd-marvella-plate" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b1114"/><stop offset="1" stop-color="#120609"/></linearGradient>
    <linearGradient id="sd-marvella-ink" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff7a66"/><stop offset="0.55" stop-color="#d0483a"/><stop offset="1" stop-color="#8e1f1a"/></linearGradient>
  </defs>
  <path d="M60 8 L110 98 H10 Z" fill="url(#sd-marvella-plate)" stroke="url(#sd-marvella-ink)" stroke-width="2.6"/>
  <path d="M60 26 L94 86 H26 Z" fill="none" stroke="#f1efe4" stroke-opacity="0.32" stroke-width="1.4"/>
  <path d="M46 80 V60 L53 68 L60 54 L67 68 L74 60 V80" fill="none" stroke="#f1efe4" stroke-width="5.5" stroke-linejoin="miter" stroke-linecap="square"/>
  <circle cx="60" cy="89" r="2.2" fill="#d0483a"/>
</svg>`;

const SVG_VALENTE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" role="img" aria-label="VALENTE emblem">
  <title>VALENTE</title>
  <defs>
    <linearGradient id="sd-valente-plate" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#10201c"/><stop offset="1" stop-color="#070c0b"/></linearGradient>
    <linearGradient id="sd-valente-ink" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a6f0d8"/><stop offset="0.55" stop-color="#3ba884"/><stop offset="1" stop-color="#1d6a52"/></linearGradient>
  </defs>
  <path d="M60 6 L102 60 L60 114 L18 60 Z" fill="url(#sd-valente-plate)" stroke="url(#sd-valente-ink)" stroke-width="2.4"/>
  <path d="M60 18 L92 60 L60 102 L28 60 Z" fill="none" stroke="#7fc6c0" stroke-opacity="0.35" stroke-width="1.4"/>
  <path d="M40 42 L60 86 L80 42" fill="none" stroke="url(#sd-valente-ink)" stroke-width="7" stroke-linejoin="miter" stroke-linecap="square"/>
  <path d="M60 96 L64 101 L60 106 L56 101 Z" fill="#c8a96a"/>
</svg>`;

const SVG_AEROX = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" role="img" aria-label="AEROX emblem">
  <title>AEROX</title>
  <defs>
    <linearGradient id="sd-aerox-plate" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0f1a22"/><stop offset="1" stop-color="#060b10"/></linearGradient>
    <linearGradient id="sd-aerox-ink" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c8f5f0"/><stop offset="0.55" stop-color="#7fc6c0"/><stop offset="1" stop-color="#3a7f8a"/></linearGradient>
  </defs>
  <path d="M60 8 L106 100 H70 L60 78 L50 100 H14 Z" fill="url(#sd-aerox-plate)" stroke="url(#sd-aerox-ink)" stroke-width="2.2" stroke-linejoin="miter"/>
  <path d="M60 34 L86 84 H74 L60 60 L46 84 H34 Z" fill="url(#sd-aerox-ink)" fill-opacity="0.92"/>
  <path d="M7 44 H24 M96 44 H113 M5 58 H18 M102 58 H115" stroke="#7fc6c0" stroke-opacity="0.6" stroke-width="2" stroke-linecap="square"/>
</svg>`;

const SVG_IRONCREST = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" role="img" aria-label="IRONCREST emblem">
  <title>IRONCREST</title>
  <defs>
    <linearGradient id="sd-ironcrest-plate" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#22242a"/><stop offset="1" stop-color="#0b0c0f"/></linearGradient>
    <linearGradient id="sd-ironcrest-ink" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff9a6e"/><stop offset="0.55" stop-color="#e0684a"/><stop offset="1" stop-color="#9c3524"/></linearGradient>
  </defs>
  <path d="M30 10 H90 L112 60 L90 110 H30 L8 60 Z" fill="url(#sd-ironcrest-plate)" stroke="#9aa3ad" stroke-opacity="0.75" stroke-width="2.4"/>
  <path d="M34 20 H86 L102 60 L86 100 H34 L18 60 Z" fill="none" stroke="#9aa3ad" stroke-opacity="0.32" stroke-width="1.2"/>
  <path d="M40 47 L60 31 L80 47" fill="none" stroke="url(#sd-ironcrest-ink)" stroke-width="7" stroke-linejoin="miter" stroke-linecap="square"/>
  <path d="M55 45 H65 V77 H55 Z" fill="url(#sd-ironcrest-ink)"/>
  <path d="M40 78 H80 V89 H40 Z" fill="url(#sd-ironcrest-ink)"/>
</svg>`;

const SVG_VALKEN = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" role="img" aria-label="VALKEN emblem">
  <title>VALKEN</title>
  <defs>
    <linearGradient id="sd-valken-plate" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#191c22"/><stop offset="1" stop-color="#08090c"/></linearGradient>
    <linearGradient id="sd-valken-ink" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f0f2f5"/><stop offset="0.55" stop-color="#c2c7cd"/><stop offset="1" stop-color="#7d848d"/></linearGradient>
  </defs>
  <circle cx="60" cy="60" r="44" fill="url(#sd-valken-plate)"/>
  <path d="M60 10 A50 50 0 0 0 60 110" fill="none" stroke="url(#sd-valken-ink)" stroke-width="2.4"/>
  <path d="M60 10 A50 50 0 0 1 60 110" fill="none" stroke="url(#sd-valken-ink)" stroke-width="2.4"/>
  <path d="M60 30 L82 60 L60 90 L38 60 Z" fill="none" stroke="#c2c7cd" stroke-width="2"/>
  <path d="M60 44 L72 60 L60 76 L48 60 Z" fill="#c8a96a"/>
  <path d="M60 18 V36 M60 84 V102" stroke="#c8a96a" stroke-width="2" stroke-linecap="square"/>
</svg>`;

const SVG_APEXON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" role="img" aria-label="APEXON emblem">
  <title>APEXON</title>
  <defs>
    <linearGradient id="sd-apexon-plate" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#131a2c"/><stop offset="1" stop-color="#070a13"/></linearGradient>
    <linearGradient id="sd-apexon-ink" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a8c4ff"/><stop offset="0.55" stop-color="#5c8cff"/><stop offset="1" stop-color="#2c4fb8"/></linearGradient>
  </defs>
  <path d="M60 6 L112 60 L60 114 L8 60 Z" fill="url(#sd-apexon-plate)" stroke="url(#sd-apexon-ink)" stroke-width="2.2"/>
  <path d="M60 20 L99 60 L60 100 L21 60 Z" fill="none" stroke="#5c8cff" stroke-opacity="0.35" stroke-width="1.2"/>
  <path d="M38 78 L60 42 L82 78" fill="none" stroke="url(#sd-apexon-ink)" stroke-width="7" stroke-linejoin="miter" stroke-linecap="square"/>
  <path d="M49 70 H71" stroke="#c8a96a" stroke-width="3"/>
  <circle cx="60" cy="89" r="3" fill="#8fb4ff"/>
</svg>`;

const SVG_VANGUARD = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" role="img" aria-label="VANGUARD emblem">
  <title>VANGUARD</title>
  <defs>
    <linearGradient id="sd-vanguard-plate" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#22252b"/><stop offset="1" stop-color="#0b0c0f"/></linearGradient>
    <linearGradient id="sd-vanguard-ink" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffd08a"/><stop offset="0.55" stop-color="#e0a23a"/><stop offset="1" stop-color="#9a651c"/></linearGradient>
  </defs>
  <path d="M60 6 L104 22 V60 C104 86 84 104 60 114 C36 104 16 86 16 60 V22 Z" fill="url(#sd-vanguard-plate)" stroke="url(#sd-vanguard-ink)" stroke-width="2.2"/>
  <path d="M60 16 L94 28.5 V60 C94 81 78 96 60 104 C42 96 26 81 26 60 V28.5 Z" fill="none" stroke="#9aa3ad" stroke-opacity="0.4" stroke-width="1.2"/>
  <path d="M55 28 H65 V50 H86 V60 H65 V82 H55 V60 H34 V50 H55 Z" fill="url(#sd-vanguard-ink)"/>
  <path d="M44 98 L60 90 L76 98" fill="none" stroke="#9aa3ad" stroke-opacity="0.85" stroke-width="3" stroke-linejoin="miter"/>
</svg>`;


// V4.15: STURM (독일 스포츠 세단·쿠페) — graphite disc, silver ring, copper twin-blade S (독자 기하 문양)
const SVG_STURM = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" role="img" aria-label="STURM emblem">
  <title>STURM</title>
  <defs>
    <linearGradient id="sd-sturm-plate" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1e222a"/><stop offset="1" stop-color="#0a0c10"/></linearGradient>
    <linearGradient id="sd-sturm-ink" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f1f3f6"/><stop offset="0.55" stop-color="#c6cbd3"/><stop offset="1" stop-color="#7d848e"/></linearGradient>
  </defs>
  <circle cx="60" cy="60" r="50" fill="url(#sd-sturm-plate)" stroke="url(#sd-sturm-ink)" stroke-width="2.6"/>
  <circle cx="60" cy="60" r="40" fill="none" stroke="#8a9099" stroke-opacity="0.45" stroke-width="1.2"/>
  <path d="M34 40 L52 33 L76 52 L48 63 Z" fill="#E8833A"/>
  <path d="M44 55 L70 46 L86 62 L60 74 Z" fill="#D5DAE2" fill-opacity="0.92"/>
  <path d="M46 76 L66 70 L84 84 L62 93 Z" fill="#E8833A"/>
  <path d="M60 20 V30 M60 90 V100" stroke="#E8833A" stroke-width="2.2" stroke-linecap="square"/>
</svg>`;

// V4.15: KAZE (일본 로드스터·컴팩트) — dark disc, cyan wind-wave arcs (독자 기하 문양)
const SVG_KAZE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" role="img" aria-label="KAZE emblem">
  <title>KAZE</title>
  <defs>
    <linearGradient id="sd-kaze-plate" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#111826"/><stop offset="1" stop-color="#060a12"/></linearGradient>
    <linearGradient id="sd-kaze-ink" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#bfe9ff"/><stop offset="0.55" stop-color="#6FD0FF"/><stop offset="1" stop-color="#2b7fb8"/></linearGradient>
  </defs>
  <circle cx="60" cy="60" r="50" fill="url(#sd-kaze-plate)" stroke="url(#sd-kaze-ink)" stroke-width="2.6"/>
  <path d="M26 46 Q60 26 94 46" fill="none" stroke="#6FD0FF" stroke-width="6" stroke-linecap="round"/>
  <path d="M28 62 Q60 44 92 62" fill="none" stroke="#e2e8f2" stroke-width="5" stroke-linecap="round"/>
  <path d="M26 78 Q60 60 94 78" fill="none" stroke="#6FD0FF" stroke-width="6" stroke-linecap="round"/>
  <circle cx="60" cy="90" r="3" fill="#bfe9ff"/>
</svg>`;

// ------------------------------------------------------------------ brand registry
export const BRANDS = {
  KORSEN: {
    name: 'KORSEN', nameKo: '코르센', emblemId: 'korsen', svgEmblem: SVG_KORSEN,
    country: 'Germany', countryKo: '독일', hq: 'Kronwald', founded: 1931, accent: '#C8A96A',
    segment: '리어엔진 스포츠 쿠페', segmentEn: 'REAR-ENGINE SPORTS COUPES',
    tagline: '이성 없는 완벽한 균형', taglineEn: 'Rear-engine precision, unreasonable price.',
  },
  MARVELLA: {
    name: 'MARVELLA', nameKo: '마벨라', emblemId: 'marvella', svgEmblem: SVG_MARVELLA,
    country: 'Italy', countryKo: '이탈리아', hq: 'Vallerossa', founded: 1947, accent: '#D0483A',
    segment: '미드엔진 슈퍼카', segmentEn: 'MID-ENGINE SUPERCARS',
    tagline: '트랙 위의 광기, 도로 위의 허세', taglineEn: 'Track-bred madness, road-legal arrogance.',
  },
  VALENTE: {
    name: 'VALENTE', nameKo: '발렌테', emblemId: 'valente', svgEmblem: SVG_VALENTE,
    country: 'Italy', countryKo: '이탈리아', hq: 'Costaverde', founded: 1963, accent: '#3BA884',
    segment: 'V12 그란 투어러 · V10 플래그십', segmentEn: 'V12 GRAND TOURERS',
    tagline: 'V12는 사치가 아니라 종교다', taglineEn: 'Twelve cylinders of devotion.',
  },
  AEROX: {
    name: 'AEROX', nameKo: '에어록스', emblemId: 'aerox', svgEmblem: SVG_AEROX,
    country: 'United Kingdom', countryKo: '영국', hq: 'Wingmere', founded: 1958, accent: '#7FC6C0',
    segment: '에어로 하이퍼카 · F1 레이스카', segmentEn: 'AERO HYPERCARS & FORMULA RACERS',
    tagline: '바람을 설계하다', taglineEn: 'Engineered by the wind tunnel.',
  },
  IRONCREST: {
    name: 'IRONCREST', nameKo: '아이언크레스트', emblemId: 'ironcrest', svgEmblem: SVG_IRONCREST,
    country: 'United States', countryKo: '미국', hq: 'Rustfield', founded: 1924, accent: '#E0684A',
    segment: '머슬 쿠페 · 픽업 · 오프로더', segmentEn: 'MUSCLE COUPES, PICKUPS & 4x4s',
    tagline: '배기량이 곧 자존심', taglineEn: 'Displacement is dignity.',
  },
  VALKEN: {
    name: 'VALKEN', nameKo: '발켄', emblemId: 'valken', svgEmblem: SVG_VALKEN,
    country: 'Germany', countryKo: '독일', hq: 'Eisenhafen', founded: 1938, accent: '#C2C7CD',
    segment: '럭셔리 세단 · 리무진 · SUV', segmentEn: 'LUXURY SEDANS, LIMOUSINES & SUVs',
    tagline: '조용히 압도하라', taglineEn: 'Silence, then dominance.',
  },
  APEXON: {
    name: 'APEXON', nameKo: '에이펙손', emblemId: 'apexon', svgEmblem: SVG_APEXON,
    country: 'Japan', countryKo: '일본', hq: 'Kazehara', founded: 1952, accent: '#5C8CFF',
    segment: '컴팩트 · 클래식 · 전기차', segmentEn: 'COMPACTS, CLASSICS & EVs',
    tagline: '작고 정직한 기계', taglineEn: 'Small, honest machines.',
  },
  VANGUARD: {
    name: 'VANGUARD', nameKo: '뱅가드', emblemId: 'vanguard', svgEmblem: SVG_VANGUARD,
    country: 'United States', countryKo: '미국', hq: 'Fort Meridian', founded: 1909, accent: '#E0A23A',
    segment: '상용 트럭 · 버스 · 긴급 · 특수', segmentEn: 'COMMERCIAL, EMERGENCY & SPECIAL VEHICLES',
    tagline: '출근길을 지키는 중장비', taglineEn: 'Heavy duty, zero excuses.',
  },
  // V4.15 신규 가상 브랜드 2종 (신규 4종 CC BY 4.0 차량용 — 실차 상표·로고와 무관한 독자 창작)
  STURM: {
    name: 'STURM', nameKo: '스투름', emblemId: 'sturm', svgEmblem: SVG_STURM,
    country: 'Germany', countryKo: '독일', hq: 'Eisenfeld', founded: 1972, accent: '#E8833A',
    segment: '스포츠 세단 · 쿠페', segmentEn: 'SPORT SEDANS & COUPÉS',
    tagline: '비틀리는 순간, 압도한다', taglineEn: 'Storm the apex.',
  },
  KAZE: {
    name: 'KAZE', nameKo: '카제', emblemId: 'kaze', svgEmblem: SVG_KAZE,
    country: 'Japan', countryKo: '일본', hq: 'Hamanaka', founded: 1961, accent: '#6FD0FF',
    segment: '로드스터 · 컴팩트', segmentEn: 'ROADSTERS & COMPACTS',
    tagline: '바람처럼 가볍게', taglineEn: 'Light as the wind.',
  },
};

export const BRAND_NAMES = Object.keys(BRANDS);
export const DEFAULT_BRAND = 'APEXON';

// ------------------------------------------------------------------ 48-car → [brand, modelName]
// 모델명은 전부 독자 창작(실제 상표·모델명 사용 금지). 국가는 브랜드에서 파생.
const CAR_MODEL_TABLE = {
  // KORSEN — 독일 리어엔진 스포츠
  '911': ['KORSEN', 'K-9 Sturm'],
  'coupe': ['KORSEN', 'K-4 Wirbel'],
  'rgs_sports': ['KORSEN', 'K-7 Alpsee'],

  // MARVELLA — 이탈리아 미드엔진 슈퍼카
  'supercar': ['MARVELLA', 'M-12 Freccia'],
  'ferrari_288_gto': ['MARVELLA', 'M-8 Lampo'],

  // VALENTE — 이탈리아 V12/V10 플래그십
  'gt': ['VALENTE', 'V-12 Corsa Lunga'],
  'lamborghini_centenario': ['VALENTE', 'V-10 Fiamma'],

  // AEROX — 영국 에어로·F1
  'k_race_future': ['AEROX', 'AX-1 Slipstream'],
  'k_race': ['AEROX', 'AX-0 Monoposto'],

  // IRONCREST — 미국 머슬·픽업·오프로더
  'muscle': ['IRONCREST', 'IC-8 Torquehound'],
  'rgs_muscle': ['IRONCREST', 'IC-6 Bruiser'],
  'k_police': ['IRONCREST', 'IC-8 Warden'],
  'k_taxi': ['IRONCREST', 'IC-4 Citycab'],
  'offroader': ['IRONCREST', 'IC-4 Cliffwalker'],
  'lyricsz_jeep': ['IRONCREST', 'IC-4 Trailhand'],
  'k_delivery_flat': ['IRONCREST', 'IC-4 Dustrunner'],
  'rgs_pickup': ['IRONCREST', 'IC-5 Packmule'],
  'rgs_monster_truck': ['IRONCREST', 'IC-M1 Behemoth'],

  // VALKEN — 독일/유럽 럭셔리 세단·리무진·SUV
  'sport': ['VALKEN', 'V-4 Nordwind'],
  'sedan': ['VALKEN', 'V-8 Kanzler'],
  'suv': ['VALKEN', 'V-X7 Gipfel'],
  'limo': ['VALKEN', 'V-12 Palast'],
  'k_suv_luxury': ['VALKEN', 'V-X5 Dom'],
  // V4.15 신규 4종 (CC BY 4.0 풀 3D 실내 차량)
  'db11_gt': ['VALKEN', 'DB-V12 GT'],
  'sturm_m8': ['STURM', 'S8 Coupé'],
  'sturm_m5': ['STURM', 'S5 Sedan'],
  'kaze_miata': ['KAZE', 'MX-90 Roadster'],
  'rgs_limousine': ['VALKEN', 'V-12 Palast L'],
  'rgs_suv': ['VALKEN', 'V-X5 Familie'],

  // APEXON — 일본/아시아 컴팩트·클래식·EV
  'hatch': ['APEXON', 'A-2 Turbo'],
  'city': ['APEXON', 'A-1 Retro'],
  'ev': ['APEXON', 'AE-1 Amp'],
  'k_sedan_sports': ['APEXON', 'AE-7 Touring'],
  'k_sedan': ['APEXON', 'AS-4 Family'],
  'k_hatchback_sports': ['APEXON', 'A-3 Rallye'],
  'rgs_hatchback': ['APEXON', 'A-90 Hatch'],
  'k_van': ['APEXON', 'AK-1 Kei'],
  'rgs_sedan': ['APEXON', 'A-70 Klasik'],
  'redcar': ['APEXON', 'A-1 Compact'],
  'rgs_van': ['APEXON', 'AE-V Cargo'],

  // VANGUARD — 미국 상용·긴급·특수
  'k_ambulance': ['VANGUARD', 'VG-A1 Rescua'],
  'rgs_ambulance': ['VANGUARD', 'VG-A2 Lifeline'],
  'k_firetruck': ['VANGUARD', 'VG-F9 Flameguard'],
  'rgs_firetruck': ['VANGUARD', 'VG-F4 Rescuehaul'],
  'k_garbage_truck': ['VANGUARD', 'VG-G7 Tidyhaul'],
  'k_delivery': ['VANGUARD', 'VG-D2 Cargolink'],
  'k_truck': ['VANGUARD', 'VG-C6 Movex'],
  'rgs_truck': ['VANGUARD', 'VG-S18 Longhaul'],
  'k_truck_flat': ['VANGUARD', 'VG-38 Heritage'],
  'k_tractor': ['VANGUARD', 'VG-T1 Furrow'],
  'k_suv': ['VANGUARD', 'VG-M1 Bastion'],
  'rgs_bus': ['VANGUARD', 'VG-B12 Cityline'],
};

export const CAR_BRAND_MAP = Object.keys(CAR_MODEL_TABLE).reduce((acc, carId) => {
  const [brand, modelName] = CAR_MODEL_TABLE[carId];
  acc[carId] = { brand, modelName };
  return acc;
}, {});

// ------------------------------------------------------------------ lookups
export function getBrand(brandName) {
  return BRANDS[brandName] || null;
}

export function getBrandList() {
  return BRAND_NAMES.map((n) => ({ ...BRANDS[n], modelCount: listModels(n).length }));
}

// 48종 전 차종 ID → { brand, modelName, svgEmblem, country, ... }. 미등록 ID는 APEXON Concept 폴백(mapped=false).
export function getBrandInfo(carId) {
  const key = String(carId);
  const entry = CAR_BRAND_MAP[key];
  const mapped = !!entry;
  const brandName = entry ? entry.brand : DEFAULT_BRAND;
  const b = BRANDS[brandName];
  const modelName = entry ? entry.modelName : 'Concept';
  return {
    carId: key,
    brand: b.name,
    brandKo: b.nameKo,
    modelName,
    fullName: `${b.name} ${modelName}`,
    svgEmblem: b.svgEmblem,
    country: b.country,
    countryKo: b.countryKo,
    emblemId: b.emblemId,
    accent: b.accent,
    segment: b.segment,
    tagline: b.tagline,
    mapped,
  };
}

export function listModels(brandName) {
  return Object.keys(CAR_BRAND_MAP)
    .filter((id) => CAR_BRAND_MAP[id].brand === brandName)
    .map((id) => ({ carId: id, modelName: CAR_BRAND_MAP[id].modelName }));
}

// 안전 DOM 헬퍼: SVG 문자열 → DOMParser 로 파싱한 <svg> 노드 (innerHTML 미사용)
export function createEmblemNode(carIdOrBrand, opts = {}) {
  const doc = opts.document || (typeof document !== 'undefined' ? document : null);
  const DP = opts.DOMParser || (typeof DOMParser !== 'undefined' ? DOMParser : null);
  if (!doc || !DP) return null;
  const isBrand = Object.prototype.hasOwnProperty.call(BRANDS, carIdOrBrand);
  const svgText = isBrand ? BRANDS[carIdOrBrand].svgEmblem : getBrandInfo(carIdOrBrand).svgEmblem;
  const emblemId = isBrand ? BRANDS[carIdOrBrand].emblemId : getBrandInfo(carIdOrBrand).emblemId;
  const parsed = new DP().parseFromString(svgText, 'image/svg+xml').documentElement;
  const node = doc.importNode(parsed, true);
  if (opts.size) { node.setAttribute('width', String(opts.size)); node.setAttribute('height', String(opts.size)); }
  node.setAttribute('class', `${opts.className || 'sd-emblem'} sd-emblem--${emblemId}`);
  if (opts.title) {
    const t = node.querySelector('title');
    if (t) t.textContent = opts.title;
  }
  return node;
}

// CSS background-image 용 data URI (색상표·로딩 화면 등)
export function brandEmblemDataUri(brandName) {
  const b = BRANDS[brandName];
  if (!b) return '';
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(b.svgEmblem);
}

// 차종 표시명(가상 브랜드명) — 실사 에셋의 실제 상표명은 라이선스/크레딧 화면에만 원문 표기.
export function displayName(carId) {
  const i = getBrandInfo(carId);
  return i.fullName;
}
