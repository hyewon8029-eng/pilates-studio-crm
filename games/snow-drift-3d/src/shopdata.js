// SNOW DRIFT 3D V3.5 — shop catalog, job definitions (12) and biome stamp rewards.
// Everything here is plain data; billing.js owns the wallet/save and main.js renders the UI.

// V3.6: starter pair = realistic vinish executive sedan + hot hatchback (were k_sedan / rgs_hatchback)
export const STARTER_CAR_IDS = ['sedan', 'hatch'];

// Tuning part prices in coins ( 코인). The stock option of every category is 0 = free (already owned).
// `plate` is a special key: the custom license plate text unlocks with the 'custom' part.
export const PART_PRICES = {
  paint: { factory: 0, carmine_red: 0, chalk_grey: 150, miami_blue: 200, python_green: 200, gt_silver: 250, jet_black: 200, racing_yellow: 300, forest_green: 350 },
  caliper: { red: 0, yellow: 120, black: 120, silver: 150 },
  wheel: { silver: 0, satin_black: 180, gold_bronze: 250 },
  wing: { none: 0, ducktail: 300, gt3: 600 },
  tint: { clear: 0, medium: 100, dark: 150 },
  drl: { white: 0, yellow: 150 },
  plate: { custom: 100 },
  suspension: { stock: 0, low: 250, lift: 200 },
  camber: { stock: 0, drift: 300 },
  exhaust: { stock: 0, sport: 200, track: 500 },
  engine: { stock: 0, stage1: 400, stage2: 900 },
  tires: { snow: 0, drift: 300 },
  ambient: { red: 0, ice: 120, gold: 150, white: 100 },
};

// Optional diamond ( 젬) price for the top-tier parts — a premium shortcut next to the coin price.
export const PART_DIAMONDS = {
  wing: { gt3: 25 },
  exhaust: { track: 20 },
  engine: { stage2: 30 },
};

// Price labels for the garage/shop UI (the 13 tuning categories in config.GARAGE_SPEC order).
export const PART_EXTRA = {
  plate: { label: '커스텀 번호판', freeName: '기본 번호판', shopName: '커스텀 번호판 (자유 입력)', note: '문구를 자유롭게 바꿀 수 있어요' },
};

// Car prices — all 46 cars. 2 starters are free; 5 flagship cars are premium (diamonds slot + coin price);
// the remaining 39 are coin-priced so early driving/jobs unlock cars quickly.
export const COIN_PRICES = {
  sport: 2800, sedan: 1700, suv: 2100, hatch: 1500, limo: 3200, offroader: 2600, city: 1400, ev: 2200,
  k_sedan: 900, rgs_hatchback: 1100,
  k_ambulance: 2400, k_delivery: 1700, k_delivery_flat: 1900, k_firetruck: 3000, k_garbage_truck: 2500,
  k_hatchback_sports: 1600, k_race_future: 3800, k_race: 3400, k_sedan_sports: 2000, k_suv_luxury: 2300,
  k_suv: 2000, k_tractor: 1500, k_truck: 2500, k_truck_flat: 2400, k_van: 1800, k_taxi: 900, k_police: 2600,
  rgs_ambulance: 2300, rgs_bus: 3600, rgs_firetruck: 3100, rgs_limousine: 3500, rgs_monster_truck: 4200,
  rgs_muscle: 3000, rgs_pickup: 2200, rgs_sedan: 1300, rgs_sports: 2900, rgs_suv: 2200, rgs_truck: 2900,
  rgs_van: 2000, redcar: 800, lyricsz_jeep: 2100,
  // V4.1.4 Sketchfab CC BY 4.0 extras (48 cars total)
  ferrari_288_gto: 3600, lamborghini_centenario: 4400,
};

export const PREMIUM_CARS = {
  '911': { diamonds: 80, coins: 12000 },
  supercar: { diamonds: 90, coins: 15000 },
  coupe: { diamonds: 30, coins: 6000 },
  gt: { diamonds: 35, coins: 7000 },
  muscle: { diamonds: 25, coins: 5500 },
};

// Returns { owned:boolean, coins:number|null, diamonds:number|null, free:boolean }
export function priceOfCar(id) {
  if (STARTER_CAR_IDS.includes(id)) return { free: true, coins: 0, diamonds: null };
  if (PREMIUM_CARS[id]) return { free: false, coins: PREMIUM_CARS[id].coins, diamonds: PREMIUM_CARS[id].diamonds };
  return { free: false, coins: COIN_PRICES[id] != null ? COIN_PRICES[id] : 2000, diamonds: null };
}

export function priceOfPart(key, id) {
  const coins = (PART_PRICES[key] && PART_PRICES[key][id]) || 0;
  const diamonds = (PART_DIAMONDS[key] && PART_DIAMONDS[key][id]) || null;
  return { free: coins === 0, coins, diamonds };
}

// Premium slots — real-money purchases go through billing.purchase(sku) (mock today: "프리미엄 결제 준비 중").
export const PACKS = [
  {
    id: 'ad_remove', sku: 'snowdrift3d.pack.ad_remove', icon: '', name: '광고 제거', tag: 'PREMIUM',
    desc: '배너·전면 광고를 모두 제거합니다.', price: '₩ 2,900', benefits: ['앱 내 모든 광고 제거', '오프라인 주행 유지'],
  },
  {
    id: 'starter_pack', sku: 'snowdrift3d.pack.starter', icon: '', name: '스타터 팩', tag: 'PREMIUM',
    desc: '엔진 Stage 1 + 스포츠 배기 + 1,500 코인', price: '₩ 3,900', benefits: ['엔진 Stage 1 파츠', '스포츠 배기 파츠', '1,500 코인'],
  },
  {
    id: 'supercar_pack', sku: 'snowdrift3d.pack.supercar', icon: '', name: '슈퍼카 팩', tag: 'PREMIUM',
    desc: 'KORSEN K-9 Sturm + 미드엔진 슈퍼카 + 그랜드 투어러', price: '₩ 19,000', benefits: ['KORSEN K-9 Sturm 해금', '미드엔진 슈퍼카 해금', '그랜드 투어러 해금'],
  },
];

// 25 playable jobs · 3 categories (drive 운전·물류 10 / public 공공·긴급 7 / life 라이프·특수 8).
// legs = ordered stops: each { label, dist (m ahead of the previous stop), lat (+ kerb side) }.
// `car` is the mission vehicle — if the player does not own it, it is rented for the job and returned afterwards.
export const JOB_CATS = [
  { id: 'all', name: '전체' },
  { id: 'drive', name: '운전·물류' },
  { id: 'public', name: '공공·긴급' },
  { id: 'life', name: '라이프·특수' },
];

export const JOBS = [
  // ---------------- 운전 · 물류 (10)
  {
    id: 'taxi', cat: 'drive', name: '택시 기사', icon: '', car: 'k_taxi', reward: 320, gem: 1, time: 150, color: 0xffc21a,
    desc: '승객을 픽업해 목적지까지 모셔다 드립니다.',
    legs: [{ label: '승객 픽업', dist: 220, lat: 5.2 }, { label: '목적지 도착', dist: 900, lat: 5.2 }],
  },
  {
    id: 'limo', cat: 'drive', name: 'VIP 리무진', icon: '', car: 'rgs_limousine', reward: 460, gem: 1, time: 140, color: 0xc8a96a,
    desc: 'VIP 의전 — 호텔 픽업 후 연회장까지 정중하게 모십니다.',
    legs: [{ label: 'VIP 탑승', dist: 240, lat: 5.2 }, { label: '연회장 도착', dist: 820, lat: 5.2 }],
  },
  {
    id: 'courier', cat: 'drive', name: '퀵 배달', icon: '', car: 'k_delivery', reward: 360, gem: 1, time: 150, color: 0x5fd4ff,
    desc: '물품을 싣고 납품처로 운송합니다.',
    legs: [{ label: '물품 상차', dist: 200, lat: 5.2 }, { label: '납품처 도착', dist: 1000, lat: 5.2 }],
  },
  {
    id: 'truck', cat: 'drive', name: '화물 트럭', icon: '', car: 'rgs_truck', reward: 440, gem: 1, time: 170, color: 0x9fb4c8,
    desc: '대형 화물을 항만 물류창고까지 운송합니다.',
    legs: [{ label: '화물 적재', dist: 230, lat: 5.2 }, { label: '물류창고 하차', dist: 1050, lat: 5.2 }],
  },
  {
    id: 'bus', cat: 'drive', name: '대형 버스', icon: '', car: 'rgs_bus', reward: 380, gem: 1, time: 200, color: 0x3aa0ff,
    desc: '정류장 3곳을 순회합니다.',
    legs: [{ label: '정류장 1', dist: 420, lat: 5.2 }, { label: '정류장 2', dist: 400, lat: 5.2 }, { label: '정류장 3', dist: 420, lat: 5.2 }],
  },
  {
    id: 'airport', cat: 'drive', name: '공항 셔틀', icon: '', car: 'rgs_van', reward: 400, gem: 1, time: 165, color: 0x6fc6e8,
    desc: '터미널 정류장 2곳을 돌며 승객을 태웁니다.',
    legs: [{ label: '터미널 승객', dist: 260, lat: 5.2 }, { label: '게이트 하차', dist: 760, lat: 5.2 }],
  },
  {
    id: 'tow', cat: 'drive', name: '견인차', icon: '', car: 'k_truck_flat', reward: 340, gem: 1, time: 145, color: 0xe0a23a,
    desc: '고장 차량을 발견해 정비소까지 견인합니다.',
    legs: [{ label: '고장 차량 발견', dist: 300, lat: 5.2 }, { label: '정비소 인계', dist: 680, lat: 5.2 }],
  },
  {
    id: 'camper', cat: 'drive', name: '캠핑카 투어', icon: '', car: 'rgs_van', reward: 420, gem: 1, time: 190, color: 0x8fd08a,
    desc: '전망대 캠핑지까지 여행객을 안내합니다.',
    legs: [{ label: '캠핑 장비 적재', dist: 210, lat: 5.2 }, { label: '캠핑지 도착', dist: 880, lat: 5.2 }],
  },
  {
    id: 'rental', cat: 'drive', name: '렌터카 탁송', icon: '', car: 'ev', reward: 300, gem: 1, time: 135, color: 0xbfa9ff,
    desc: '렌터카 센터의 차량을 고객에게 탁송합니다.',
    legs: [{ label: '차량 인수', dist: 220, lat: 5.2 }, { label: '고객 인도', dist: 640, lat: 5.2 }],
  },
  {
    id: 'dump', cat: 'drive', name: '덤프트럭', icon: '', car: 'k_truck', reward: 400, gem: 1, time: 160, color: 0xb08d57,
    desc: '자갈을 적재해 공사 현장으로 운반합니다.',
    legs: [{ label: '자갈 적재', dist: 240, lat: 5.2 }, { label: '공사 현장 납품', dist: 720, lat: 5.2 }],
  },
  // ---------------- 공공 · 긴급 (7)
  {
    id: 'police', cat: 'public', name: '경찰 순찰', icon: '', car: 'k_police', reward: 420, gem: 1, time: 170, color: 0x4a8cff,
    desc: '순찰 체크포인트 3곳을 점검합니다.',
    legs: [{ label: '순찰 체크포인트 1', dist: 380, lat: 5.2 }, { label: '순찰 체크포인트 2', dist: 420, lat: 5.2 }, { label: '순찰 체크포인트 3', dist: 450, lat: 5.2 }],
  },
  {
    id: 'chase', cat: 'public', name: '고속도로 추격', icon: '', car: 'rgs_sports', reward: 520, gem: 1, time: 85, color: 0xff5a5a,
    desc: '도주 차량을 추적해 고속도로 검문 지점으로 유도합니다.',
    legs: [{ label: '도주 차량 발견', dist: 520, lat: 5.2 }, { label: '검문 지점 봉쇄', dist: 700, lat: 5.2 }],
  },
  {
    id: 'paramedic', cat: 'public', name: '구급대원', icon: '', car: 'k_ambulance', reward: 480, gem: 1, time: 120, color: 0xff5a5a,
    desc: '현장에서 환자를 인수해 골든타임 안에 응급실로 이송합니다.',
    legs: [{ label: '긴급 출동 지점 · 환자 인수', dist: 560, lat: 5.2 }, { label: '병원 응급실 인계', dist: 760, lat: 5.2 }],
  },
  {
    id: 'fire', cat: 'public', name: '소방관', icon: '', car: 'k_firetruck', reward: 480, gem: 1, time: 85, color: 0xff7a2a,
    desc: '화재 출동 지점으로 신속히 이동해 물대포로 진압합니다.',
    legs: [{ label: '화재 출동 지점', dist: 900, lat: 5.2 }],
  },
  {
    id: 'cleaner', cat: 'public', name: '환경미화', icon: '', car: 'k_garbage_truck', reward: 360, gem: 1, time: 190, color: 0x5fe0b8,
    desc: '도로 정비 구간 3곳을 순회합니다.',
    legs: [{ label: '정비 구간 1', dist: 330, lat: 5.2 }, { label: '정비 구간 2', dist: 380, lat: 5.2 }, { label: '정비 구간 3', dist: 380, lat: 5.2 }],
  },
  {
    id: 'snowplow', cat: 'public', name: '알파인 제설차', icon: '', car: 'k_truck', reward: 460, gem: 1, time: 150, color: 0xdce8f5,
    desc: '폭설 구간 2곳을 제설하며 도로를 확보합니다.',
    legs: [{ label: '제설 구간 1', dist: 280, lat: 5.2 }, { label: '제설 구간 2', dist: 560, lat: 5.2 }],
  },
  {
    id: 'coastguard', cat: 'public', name: '해안 순찰대', icon: '', car: 'lyricsz_jeep', reward: 430, gem: 1, time: 160, color: 0x4fc3d9,
    desc: '해안 순찰 지점 3곳을 점검합니다.',
    legs: [{ label: '해안 초소 1', dist: 320, lat: 5.2 }, { label: '해안 초소 2', dist: 400, lat: 5.2 }, { label: '해안 초소 3', dist: 420, lat: 5.2 }],
  },
  // ---------------- 라이프 · 특수 (8)
  {
    id: 'mechanic', cat: 'life', name: '정비사', icon: '', car: 'k_van', reward: 280, gem: 1, time: 130, color: 0xff9a3c,
    desc: '출장 점검 포인트 2곳을 방문합니다.',
    legs: [{ label: '출장 점검 1', dist: 300, lat: 5.2 }, { label: '출장 점검 2', dist: 500, lat: 5.2 }],
  },
  {
    id: 'dealer', cat: 'life', name: '카 딜러', icon: '', car: 'k_sedan_sports', reward: 340, gem: 1, time: 110, color: 0xb48cff,
    desc: '시승 차량을 고객에게 인도합니다.',
    legs: [{ label: '시승 차량 인도', dist: 900, lat: 5.2 }],
  },
  {
    id: 'barista', cat: 'life', name: '바리스타', icon: '', car: 'k_delivery_flat', reward: 260, gem: 1, time: 140, color: 0x7ddc8a,
    desc: '커피 2곳을 배달합니다.',
    legs: [{ label: '커피 배달 1', dist: 220, lat: 5.2 }, { label: '커피 배달 2', dist: 480, lat: 5.2 }],
  },
  {
    id: 'realtor', cat: 'life', name: '부동산 중개인', icon: '', car: 'rgs_sedan', reward: 380, gem: 1, time: 170, color: 0xc8a96a,
    desc: '매물 투어 — 고객을 데리고 매물 3곳을 보여 드립니다.',
    legs: [{ label: '매물 1 투어', dist: 260, lat: 5.2 }, { label: '매물 2 투어', dist: 420, lat: 5.2 }, { label: '매물 3 투어', dist: 460, lat: 5.2 }],
  },
  {
    id: 'photographer', cat: 'life', name: '사진가', icon: '', car: 'rgs_van', reward: 350, gem: 1, time: 155, color: 0xd8c8ff,
    desc: '명소 촬영 — 전망 좋은 포인트 3곳에서 촬영합니다.',
    legs: [{ label: '촬영지 1', dist: 300, lat: 5.2 }, { label: '촬영지 2', dist: 380, lat: 5.2 }, { label: '촬영지 3', dist: 420, lat: 5.2 }],
  },
  {
    id: 'foodtruck', cat: 'life', name: '푸드트럭', icon: '', car: 'k_van', reward: 300, gem: 1, time: 150, color: 0xffb36a,
    desc: '푸드트럭 — 야시장 2곳에서 영업합니다.',
    legs: [{ label: '야시장 1', dist: 240, lat: 5.2 }, { label: '야시장 2', dist: 460, lat: 5.2 }],
  },
  {
    id: 'dj', cat: 'life', name: 'DJ · 클럽 배송', icon: '', car: 'k_delivery_flat', reward: 330, gem: 1, time: 130, color: 0xa07dff,
    desc: '클럽 장비를 라운지 2곳에 긴급 배송합니다.',
    legs: [{ label: '라운지 1 장비 전달', dist: 230, lat: 5.2 }, { label: '라운지 2 장비 전달', dist: 470, lat: 5.2 }],
  },
  {
    id: 'racer', cat: 'life', name: '테스트 드라이버', icon: '', car: 'k_race_future', reward: 520, gem: 1, time: 50, color: 0xff4a6a,
    desc: '타임어택 — 3-2-1 카운트다운 후 1.4 km 구간을 섹터 스플릿과 함께 질주합니다.',
    legs: [{ label: '타임어택 피니시', dist: 1400, lat: 5.2 }],
  },
];

// biome stamps — first visit to each of the 5 biomes pays coins + 1 diamond
export const STAMP_REWARD = { coins: 300, diamonds: 1 };
export const STAMP_IDS = ['alpine', 'rest', 'tunnel', 'coast', 'city'];

export const PHOTO_FILTERS = [
  { id: 'none', name: '기본', css: 'none' },
  { id: 'film', name: '필름', css: 'contrast(1.08) saturate(0.9) sepia(0.18) brightness(1.02)' },
  { id: 'mono', name: '흑백', css: 'grayscale(1) contrast(1.14) brightness(1.03)' },
  { id: 'sunset', name: '노을', css: 'sepia(0.34) saturate(1.4) hue-rotate(-14deg) brightness(1.05) contrast(1.05)' },
];
