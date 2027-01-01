// SNOW DRIFT 3D V3.5 — shop catalog, job definitions (12) and biome stamp rewards.
// Everything here is plain data; billing.js owns the wallet/save and main.js renders the UI.

// V3.6: starter pair = realistic vinish executive sedan + hot hatchback (were k_sedan / rgs_hatchback)
export const STARTER_CAR_IDS = ['sedan', 'hatch'];

// Tuning part prices in coins ( 코인). The stock option of every category is 0 = free (already owned).
// `plate` is a special key: the custom license plate text unlocks with the 'custom' part.
export const PART_PRICES = {
  paint: { factory: 0, carmine_red: 0, chalk_grey: 800000, miami_blue: 1000000, python_green: 1000000, gt_silver: 1500000, jet_black: 1000000, racing_yellow: 2000000, forest_green: 2500000 },
  caliper: { red: 0, yellow: 500000, black: 500000, silver: 800000 },
  wheel: { silver: 0, satin_black: 1000000, gold_bronze: 1800000 },
  wing: { none: 0, ducktail: 2000000, gt3: 4500000 },
  tint: { clear: 0, medium: 300000, dark: 500000 },
  drl: { white: 0, yellow: 500000 },
  plate: { custom: 500000 },
  suspension: { stock: 0, low: 1200000, lift: 900000 },
  camber: { stock: 0, drift: 1500000 },
  exhaust: { stock: 0, sport: 800000, track: 2500000 },
  engine: { stock: 0, stage1: 1500000, stage2: 3500000 },
  tires: { snow: 0, drift: 1000000 },
  ambient: { red: 0, ice: 400000, gold: 500000, white: 300000 },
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
  // 입문 소형차 · 경차 (800만 ~ 2,000만 원)
  redcar: 8000000, k_sedan: 9000000, k_taxi: 9000000, rgs_hatchback: 11000000, rgs_sedan: 13000000,
  city: 14000000, hatch: 15000000, k_tractor: 15000000, k_hatchback_sports: 16000000, k_van: 18000000, rgs_van: 20000000,
  // 중형 세단 · SUV · EV · 상용 (2,800만 ~ 6,500만 원)
  k_delivery: 28000000, sedan: 35000000, k_delivery_flat: 35000000, lyricsz_jeep: 36000000,
  k_suv: 38000000, rgs_pickup: 38000000, rgs_suv: 38000000, k_truck_flat: 40000000, ev: 42000000, offroader: 43000000,
  suv: 45000000, k_garbage_truck: 45000000, k_sedan_sports: 46000000, sport: 48000000, k_police: 52000000,
  k_ambulance: 55000000, k_suv_luxury: 55000000, rgs_ambulance: 58000000, rgs_sports: 58000000, rgs_muscle: 65000000,
  // 대형 · 특수 · 트럭 · 버스 · 리무진 (7,500만 ~ 1억 8,000만 원)
  k_truck: 90000000, rgs_truck: 110000000, limo: 120000000, rgs_bus: 120000000, k_firetruck: 130000000,
  k_race: 140000000, rgs_firetruck: 140000000, rgs_limousine: 150000000, k_race_future: 160000000, rgs_monster_truck: 180000000,
  // V4.1.4 Sketchfab CC BY 4.0 extras (48 cars total) — 플래그십 · 슈퍼카
  ferrari_288_gto: 420000000, lamborghini_centenario: 1200000000,
  // V4.15 신규 4종 (52 cars total)
  kaze_miata: 26000000, sturm_m5: 135000000, sturm_m8: 190000000, db11_gt: 450000000,
};

export const PREMIUM_CARS = {
  muscle: { diamonds: 25, coins: 95000000 },      // 9,500만 원
  coupe: { diamonds: 30, coins: 120000000 },      // 1억 2,000만 원
  '911': { diamonds: 80, coins: 220000000 },      // 2억 2,000만 원
  gt: { diamonds: 35, coins: 350000000 },         // 3억 5,000만 원
  supercar: { diamonds: 90, coins: 550000000 },   // 5억 5,000만 원
};

// Returns { owned:boolean, coins:number|null, diamonds:number|null, free:boolean }
export function priceOfCar(id) {
  if (STARTER_CAR_IDS.includes(id)) return { free: true, coins: 0, diamonds: null };
  if (PREMIUM_CARS[id]) return { free: false, coins: PREMIUM_CARS[id].coins, diamonds: PREMIUM_CARS[id].diamonds };
  return { free: false, coins: COIN_PRICES[id] != null ? COIN_PRICES[id] : 35000000, diamonds: null };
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
    desc: '엔진 Stage 1 + 스포츠 배기 + 1,500만 원', price: '₩ 3,900', benefits: ['엔진 Stage 1 파츠', '스포츠 배기 파츠', '1,500만 원'],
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
    id: 'taxi', cat: 'drive', name: '택시 기사', icon: '', car: 'k_taxi', reward: 350000, gem: 1, time: 150, color: 0xffc21a,
    desc: '승객을 픽업해 목적지까지 모셔다 드립니다.',
    legs: [{ label: '승객 픽업', dist: 220, lat: 5.2 }, { label: '목적지 도착', dist: 900, lat: 5.2 }],
  },
  {
    id: 'limo', cat: 'drive', name: 'VIP 리무진', icon: '', car: 'rgs_limousine', reward: 800000, gem: 1, time: 140, color: 0xc8a96a,
    desc: 'VIP 의전 — 호텔 픽업 후 연회장까지 정중하게 모십니다.',
    legs: [{ label: 'VIP 탑승', dist: 240, lat: 5.2 }, { label: '연회장 도착', dist: 820, lat: 5.2 }],
  },
  {
    id: 'courier', cat: 'drive', name: '퀵 배달', icon: '', car: 'k_delivery', reward: 300000, gem: 1, time: 150, color: 0x5fd4ff,
    desc: '물품을 싣고 납품처로 운송합니다.',
    legs: [{ label: '물품 상차', dist: 200, lat: 5.2 }, { label: '납품처 도착', dist: 1000, lat: 5.2 }],
  },
  {
    id: 'truck', cat: 'drive', name: '화물 트럭', icon: '', car: 'rgs_truck', reward: 550000, gem: 1, time: 170, color: 0x9fb4c8,
    desc: '대형 화물을 항만 물류창고까지 운송합니다.',
    legs: [{ label: '화물 적재', dist: 230, lat: 5.2 }, { label: '물류창고 하차', dist: 1050, lat: 5.2 }],
  },
  {
    id: 'bus', cat: 'drive', name: '대형 버스', icon: '', car: 'rgs_bus', reward: 450000, gem: 1, time: 200, color: 0x3aa0ff,
    desc: '정류장 3곳을 순회합니다.',
    legs: [{ label: '정류장 1', dist: 420, lat: 5.2 }, { label: '정류장 2', dist: 400, lat: 5.2 }, { label: '정류장 3', dist: 420, lat: 5.2 }],
  },
  {
    id: 'airport', cat: 'drive', name: '공항 셔틀', icon: '', car: 'rgs_van', reward: 450000, gem: 1, time: 165, color: 0x6fc6e8,
    desc: '터미널 정류장 2곳을 돌며 승객을 태웁니다.',
    legs: [{ label: '터미널 승객', dist: 260, lat: 5.2 }, { label: '게이트 하차', dist: 760, lat: 5.2 }],
  },
  {
    id: 'tow', cat: 'drive', name: '견인차', icon: '', car: 'k_truck_flat', reward: 400000, gem: 1, time: 145, color: 0xe0a23a,
    desc: '고장 차량을 발견해 정비소까지 견인합니다.',
    legs: [{ label: '고장 차량 발견', dist: 300, lat: 5.2 }, { label: '정비소 인계', dist: 680, lat: 5.2 }],
  },
  {
    id: 'camper', cat: 'drive', name: '캠핑카 투어', icon: '', car: 'rgs_van', reward: 500000, gem: 1, time: 190, color: 0x8fd08a,
    desc: '전망대 캠핑지까지 여행객을 안내합니다.',
    legs: [{ label: '캠핑 장비 적재', dist: 210, lat: 5.2 }, { label: '캠핑지 도착', dist: 880, lat: 5.2 }],
  },
  {
    id: 'rental', cat: 'drive', name: '렌터카 탁송', icon: '', car: 'ev', reward: 300000, gem: 1, time: 135, color: 0xbfa9ff,
    desc: '렌터카 센터의 차량을 고객에게 탁송합니다.',
    legs: [{ label: '차량 인수', dist: 220, lat: 5.2 }, { label: '고객 인도', dist: 640, lat: 5.2 }],
  },
  {
    id: 'dump', cat: 'drive', name: '덤프트럭', icon: '', car: 'k_truck', reward: 550000, gem: 1, time: 160, color: 0xb08d57,
    desc: '자갈을 적재해 공사 현장으로 운반합니다.',
    legs: [{ label: '자갈 적재', dist: 240, lat: 5.2 }, { label: '공사 현장 납품', dist: 720, lat: 5.2 }],
  },
  // ---------------- 공공 · 긴급 (7)
  {
    id: 'police', cat: 'public', name: '경찰 순찰', icon: '', car: 'k_police', reward: 500000, gem: 1, time: 170, color: 0x4a8cff,
    desc: '순찰 체크포인트 3곳을 점검합니다.',
    legs: [{ label: '순찰 체크포인트 1', dist: 380, lat: 5.2 }, { label: '순찰 체크포인트 2', dist: 420, lat: 5.2 }, { label: '순찰 체크포인트 3', dist: 450, lat: 5.2 }],
  },
  {
    id: 'chase', cat: 'public', name: '고속도로 추격', icon: '', car: 'rgs_sports', reward: 1100000, gem: 1, time: 85, color: 0xff5a5a,
    desc: '도주 차량을 추적해 고속도로 검문 지점으로 유도합니다.',
    legs: [{ label: '도주 차량 발견', dist: 520, lat: 5.2 }, { label: '검문 지점 봉쇄', dist: 700, lat: 5.2 }],
  },
  {
    id: 'paramedic', cat: 'public', name: '구급대원', icon: '', car: 'k_ambulance', reward: 1000000, gem: 1, time: 120, color: 0xff5a5a,
    desc: '현장에서 환자를 인수해 골든타임 안에 응급실로 이송합니다.',
    legs: [{ label: '긴급 출동 지점 · 환자 인수', dist: 560, lat: 5.2 }, { label: '병원 응급실 인계', dist: 760, lat: 5.2 }],
  },
  {
    id: 'fire', cat: 'public', name: '소방관', icon: '', car: 'k_firetruck', reward: 1000000, gem: 1, time: 85, color: 0xff7a2a,
    desc: '화재 출동 지점으로 신속히 이동해 물대포로 진압합니다.',
    legs: [{ label: '화재 출동 지점', dist: 900, lat: 5.2 }],
  },
  {
    id: 'cleaner', cat: 'public', name: '환경미화', icon: '', car: 'k_garbage_truck', reward: 380000, gem: 1, time: 190, color: 0x5fe0b8,
    desc: '도로 정비 구간 3곳을 순회합니다.',
    legs: [{ label: '정비 구간 1', dist: 330, lat: 5.2 }, { label: '정비 구간 2', dist: 380, lat: 5.2 }, { label: '정비 구간 3', dist: 380, lat: 5.2 }],
  },
  {
    id: 'snowplow', cat: 'public', name: '알파인 제설차', icon: '', car: 'k_truck', reward: 600000, gem: 1, time: 150, color: 0xdce8f5,
    desc: '폭설 구간 2곳을 제설하며 도로를 확보합니다.',
    legs: [{ label: '제설 구간 1', dist: 280, lat: 5.2 }, { label: '제설 구간 2', dist: 560, lat: 5.2 }],
  },
  {
    id: 'coastguard', cat: 'public', name: '해안 순찰대', icon: '', car: 'lyricsz_jeep', reward: 450000, gem: 1, time: 160, color: 0x4fc3d9,
    desc: '해안 순찰 지점 3곳을 점검합니다.',
    legs: [{ label: '해안 초소 1', dist: 320, lat: 5.2 }, { label: '해안 초소 2', dist: 400, lat: 5.2 }, { label: '해안 초소 3', dist: 420, lat: 5.2 }],
  },
  // ---------------- 라이프 · 특수 (8)
  {
    id: 'mechanic', cat: 'life', name: '정비사', icon: '', car: 'k_van', reward: 250000, gem: 1, time: 130, color: 0xff9a3c,
    desc: '출장 점검 포인트 2곳을 방문합니다.',
    legs: [{ label: '출장 점검 1', dist: 300, lat: 5.2 }, { label: '출장 점검 2', dist: 500, lat: 5.2 }],
  },
  {
    id: 'dealer', cat: 'life', name: '카 딜러', icon: '', car: 'k_sedan_sports', reward: 350000, gem: 1, time: 110, color: 0xb48cff,
    desc: '시승 차량을 고객에게 인도합니다.',
    legs: [{ label: '시승 차량 인도', dist: 900, lat: 5.2 }],
  },
  {
    id: 'barista', cat: 'life', name: '바리스타', icon: '', car: 'k_delivery_flat', reward: 250000, gem: 1, time: 140, color: 0x7ddc8a,
    desc: '커피 2곳을 배달합니다.',
    legs: [{ label: '커피 배달 1', dist: 220, lat: 5.2 }, { label: '커피 배달 2', dist: 480, lat: 5.2 }],
  },
  {
    id: 'realtor', cat: 'life', name: '부동산 중개인', icon: '', car: 'rgs_sedan', reward: 420000, gem: 1, time: 170, color: 0xc8a96a,
    desc: '매물 투어 — 고객을 데리고 매물 3곳을 보여 드립니다.',
    legs: [{ label: '매물 1 투어', dist: 260, lat: 5.2 }, { label: '매물 2 투어', dist: 420, lat: 5.2 }, { label: '매물 3 투어', dist: 460, lat: 5.2 }],
  },
  {
    id: 'photographer', cat: 'life', name: '사진가', icon: '', car: 'rgs_van', reward: 350000, gem: 1, time: 155, color: 0xd8c8ff,
    desc: '명소 촬영 — 전망 좋은 포인트 3곳에서 촬영합니다.',
    legs: [{ label: '촬영지 1', dist: 300, lat: 5.2 }, { label: '촬영지 2', dist: 380, lat: 5.2 }, { label: '촬영지 3', dist: 420, lat: 5.2 }],
  },
  {
    id: 'foodtruck', cat: 'life', name: '푸드트럭', icon: '', car: 'k_van', reward: 320000, gem: 1, time: 150, color: 0xffb36a,
    desc: '푸드트럭 — 야시장 2곳에서 영업합니다.',
    legs: [{ label: '야시장 1', dist: 240, lat: 5.2 }, { label: '야시장 2', dist: 460, lat: 5.2 }],
  },
  {
    id: 'dj', cat: 'life', name: 'DJ · 클럽 배송', icon: '', car: 'k_delivery_flat', reward: 350000, gem: 1, time: 130, color: 0xa07dff,
    desc: '클럽 장비를 라운지 2곳에 긴급 배송합니다.',
    legs: [{ label: '라운지 1 장비 전달', dist: 230, lat: 5.2 }, { label: '라운지 2 장비 전달', dist: 470, lat: 5.2 }],
  },
  {
    id: 'racer', cat: 'life', name: '테스트 드라이버', icon: '', car: 'k_race_future', reward: 1200000, gem: 1, time: 50, color: 0xff4a6a,
    desc: '타임어택 — 3-2-1 카운트다운 후 1.4 km 구간을 섹터 스플릿과 함께 질주합니다.',
    legs: [{ label: '타임어택 피니시', dist: 1400, lat: 5.2 }],
  },
];

// biome stamps — first visit to each of the 5 biomes pays coins + 1 diamond
export const STAMP_REWARD = { coins: 3000000, diamonds: 1 };
export const STAMP_IDS = ['alpine', 'rest', 'tunnel', 'coast', 'city'];

export const PHOTO_FILTERS = [
  { id: 'none', name: '기본', css: 'none' },
  { id: 'film', name: '필름', css: 'contrast(1.08) saturate(0.9) sepia(0.18) brightness(1.02)' },
  { id: 'mono', name: '흑백', css: 'grayscale(1) contrast(1.14) brightness(1.03)' },
  { id: 'sunset', name: '노을', css: 'sepia(0.34) saturate(1.4) hue-rotate(-14deg) brightness(1.05) contrast(1.05)' },
];
