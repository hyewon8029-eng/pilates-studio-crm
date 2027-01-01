// SNOW DRIFT 3D — V4.1.5 STAGING MODULE (standalone ES module, zero dependencies)
// tuning_profiles.js — 차급별 맞춤 튜닝 파츠 & 성능 곡선
//
//   기존 공통 파츠 풀(모든 차에 같은 13종) → 5개 그룹으로 분리:
//     supercar(스포츠·슈퍼카) / muscle(머슬·V8) / luxury_sedan(럭셔리 세단·리무진) / suv_offroad(SUV·오프로드·픽업) / commercial_special(상용·긴급·특수)
//   48종 전 차종 ID → TUNING_GROUP_MAP → getTuningProfile(carId)
//   그룹별 전용 파츠(슬롯·티어·가격·5축 물리 배수 top/accel/grip/weight/brake·장착 비주얼 메타) + 그룹별 성능 곡선(상한/하한)
//   computeTuningStats(carId, equippedIds) → 검증(그룹 외 파츠·슬롯 중복 거부) → 축별 곱 → 곡선 클램프 → 무게 상호작용까지 반영한
//     최종 물리 배수 { top, accel, grip, weight, brake } 반환. applyTuningToPhysics(basePhysics, stats) 로 기존 CARS.physics 에 바로 적용.
//
// 주의: 스테이징 전용. 통합 시 src/tuning_profiles.js 로 이동(import 없음).

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const r4 = (v) => Math.round(v * 10000) / 10000;

export const TUNING_GROUPS = ['supercar', 'muscle', 'luxury_sedan', 'suv_offroad', 'commercial_special'];
export const TUNING_AXES = ['top', 'accel', 'grip', 'weight', 'brake'];

export const TUNING_SLOT_NAMES = {
  aero: '에어로', body: '바디', exhaust: '배기', brakes: '브레이크', tires: '타이어', suspension: '서스펜션',
  ecu: 'ECU/엔진', power: '파워', drivetrain: '구동계', wheels: '휠', sound: '오디오', interior: '실내',
  roof: '루프', armor: '아머', light: '라이트', utility: '유틸리티', engine: '엔진', horn: '혼',
};

// ------------------------------------------------------------------ 5 groups: identity + performance curve (clamp bounds per axis)
export const GROUP_INFO = {
  supercar: {
    id: 'supercar', name: '스포츠 · 슈퍼카', nameEn: 'SPORT / SUPERCAR', accent: '#E3C98E',
    desc: '카본 에어로 · 티타늄 배기 · 세라믹 브레이크 — 무게를 줄이고 다운포스를 키우는 트랙 지향 셋업.',
    curve: {
      top: { min: 0.95, max: 1.14 }, accel: { min: 0.94, max: 1.22 }, grip: { min: 0.96, max: 1.12 },
      weight: { min: 0.88, max: 1.06 }, brake: { min: 0.97, max: 1.20 },
    },
  },
  muscle: {
    id: 'muscle', name: '머슬 · V8', nameEn: 'MUSCLE / V8', accent: '#E0684A',
    desc: '슈퍼차저 블로워 · 롱튜브 헤더 · 드래그 슬릭 — 직선 가속과 배기량에 올인하는 셋업.',
    curve: {
      top: { min: 0.94, max: 1.12 }, accel: { min: 0.94, max: 1.30 }, grip: { min: 0.95, max: 1.18 },
      weight: { min: 0.90, max: 1.12 }, brake: { min: 0.95, max: 1.15 },
    },
  },
  luxury_sedan: {
    id: 'luxury_sedan', name: '럭셔리 세단 · 리무진', nameEn: 'LUXURY SEDAN / LIMO', accent: '#C2C7CD',
    desc: 'VIP 립 · 어댑티브 에어 서스펜션 · 이그제큐티브 컨솔 — 승차감과 정숙성, 그리고 품격.',
    curve: {
      top: { min: 0.95, max: 1.10 }, accel: { min: 0.95, max: 1.14 }, grip: { min: 0.96, max: 1.10 },
      weight: { min: 0.90, max: 1.08 }, brake: { min: 0.97, max: 1.18 },
    },
  },
  suv_offroad: {
    id: 'suv_offroad', name: 'SUV · 오프로드 · 픽업', nameEn: 'SUV / OFF-ROAD / PICKUP', accent: '#7FC6C0',
    desc: '리프트 키트 · 루프랙 · AT/MT 타이어 · 불바 — 설산·비포장을 뚫는 유틸리티 셋업.',
    curve: {
      top: { min: 0.94, max: 1.08 }, accel: { min: 0.94, max: 1.15 }, grip: { min: 0.96, max: 1.16 },
      weight: { min: 0.92, max: 1.16 }, brake: { min: 0.95, max: 1.18 },
    },
  },
  commercial_special: {
    id: 'commercial_special', name: '상용 · 긴급 · 특수', nameEn: 'COMMERCIAL / EMERGENCY', accent: '#E0A23A',
    desc: '에어혼 · 보조 LED 바 · 헤비 듀티 브레이크 · 제설 플레이트 — 내구성과 제동, 그리고 작업 장비.',
    curve: {
      top: { min: 0.94, max: 1.09 }, accel: { min: 0.94, max: 1.14 }, grip: { min: 0.96, max: 1.13 },
      weight: { min: 0.93, max: 1.20 }, brake: { min: 0.95, max: 1.28 },
    },
  },
};

// ------------------------------------------------------------------ group-specific parts
// part.mods = 5축 물리 배수(순정 = 1.0). 무게(weight)는 1보다 작으면 경량화. 최종 무게 보정은 computeTuningStats 가 수행.
// part.visual = 통합 시 3D 파츠 메쉬를 붙일 때 쓰는 메타(kind/material/색). part.effect = UI 표시용 요약.
export const GROUP_PARTS = {
  // ─────────────────────────────────────────────── 스포츠 · 슈퍼카
  supercar: [
    { id: 'sc_gt_wing', slot: 'aero', tier: 1, name: 'GT 카본 윙', nameEn: 'GT CARBON WING', price: { coins: 6500000, diamonds: 0 },
      desc: '리어 다운포스를 더하는 카본 GT 윙. 고속 안정성이 좋아진다.', effect: '고속 안정 ↑ · 그립 ↑',
      mods: { top: 1.015, accel: 0.995, grip: 1.03, weight: 1.003, brake: 1.0 },
      visual: { kind: 'wing_gt', material: 'carbon', color: 0x14161b, span: 1.42, height: 0.22 } },
    { id: 'sc_swan_wing', slot: 'aero', tier: 3, name: '카본 스완넥 윙', nameEn: 'CARBON SWAN-NECK WING', price: { coins: 15000000, diamonds: 20 },
      desc: '지지대를 위로 꺾은 스완넥 마운트. 카본 한 장으로 다운포스와 경량을 동시에.', effect: '그립 ↑↑ · 최고속 ↑',
      mods: { top: 1.035, accel: 0.99, grip: 1.065, weight: 0.994, brake: 1.0 },
      visual: { kind: 'wing_swan_neck', material: 'carbon', color: 0x111318, span: 1.56, height: 0.34, swanNeck: true } },
    { id: 'sc_splitter', slot: 'body', tier: 1, name: '카본 프론트 스플리터 + 카나드', nameEn: 'CARBON SPLITTER + CANARDS', price: { coins: 5500000, diamonds: 0 },
      desc: '노즈 밑으로 공기를 깔아주는 카본 스플리터와 카나드.', effect: '프론트 그립 ↑',
      mods: { top: 1.008, accel: 1.0, grip: 1.025, weight: 0.996, brake: 1.0 },
      visual: { kind: 'splitter_canards', material: 'carbon', color: 0x14161b, depth: 0.12 } },
    { id: 'sc_widebody', slot: 'body', tier: 3, name: '드라이 카본 와이드바디 킷', nameEn: 'DRY-CARBON WIDEBODY KIT', price: { coins: 18000000, diamonds: 15 },
      desc: '오버펜더 + 사이드 스커트 + 리어 디퓨저. 카본 패널로 차체 무게까지 줄인다.', effect: '그립 ↑↑ · 경량 · 최고속 소폭 ↓(항력)',
      mods: { top: 0.992, accel: 1.005, grip: 1.055, weight: 0.975, brake: 1.005 },
      visual: { kind: 'widebody', material: 'carbon', color: 0x121418, flare: 0.06 } },
    { id: 'sc_ti_exhaust', slot: 'exhaust', tier: 2, name: '티타늄 배기 시스템', nameEn: 'TITANIUM EXHAUST', price: { coins: 9000000, diamonds: 0 },
      desc: '순정 대비 -40% 무게의 티타늄 풀 배기. 배기 모드는 track 음색과 연동.', effect: '가속 ↑ · 경량',
      mods: { top: 1.015, accel: 1.03, grip: 1.0, weight: 0.98, brake: 1.0 },
      visual: { kind: 'exhaust_titanium', material: 'titanium', color: 0x8d93a0, tips: 4 } },
    { id: 'sc_inconel_exhaust', slot: 'exhaust', tier: 3, name: '인코넬 풀 배기 + 등압 헤더', nameEn: 'INCONEL FULL EXHAUST', price: { coins: 14000000, diamonds: 10 },
      desc: 'F1 머신에서 내려온 인코넬 합금 풀 배기와 등압 헤더.', effect: '가속 ↑↑ · 경량 ↑',
      mods: { top: 1.02, accel: 1.045, grip: 1.0, weight: 0.972, brake: 1.0 },
      visual: { kind: 'exhaust_full', material: 'inconel', color: 0x9aa0ae, tips: 4 } },
    { id: 'sc_steel_brake', slot: 'brakes', tier: 1, name: '슬롯드 스틸 브레이크 키트', nameEn: 'SLOTTED STEEL BRAKE KIT', price: { coins: 4800000, diamonds: 0 },
      desc: '슬롯드 로터 + 내열 패드. 첫 번째 제동 업그레이드.', effect: '제동 ↑',
      mods: { top: 1.0, accel: 1.0, grip: 1.0, weight: 1.004, brake: 1.06 },
      visual: { kind: 'brake_steel', material: 'steel', color: 0x9aa3ad, rotor: 0.36 } },
    { id: 'sc_ceramic_brake', slot: 'brakes', tier: 3, name: '세라믹 카본 브레이크', nameEn: 'CARBON-CERAMIC BRAKES', price: { coins: 14000000, diamonds: 15 },
      desc: '세라믹 카본 로터 + 6피스톤 모노블록 캘리퍼. 열 감쇠가 거의 없다.', effect: '제동 ↑↑ · 경량(스프렁)',
      mods: { top: 1.0, accel: 1.012, grip: 1.005, weight: 0.988, brake: 1.14 },
      visual: { kind: 'brake_ceramic', material: 'ceramic', color: 0xd8c78a, rotor: 0.39 } },
    { id: 'sc_snow_sport', slot: 'tires', tier: 1, name: '스노우 스포츠 컴파운드', nameEn: 'SNOW SPORT COMPOUND', price: { coins: 4200000, diamonds: 0 },
      desc: '설산 노면에 맞춘 소프트 컴파운드. 기본 그립을 지키면서 코너링을 보강.', effect: '그립 ↑ · 제동 ↑',
      mods: { top: 1.0, accel: 1.005, grip: 1.035, weight: 1.0, brake: 1.01 },
      visual: { kind: 'tire_snow_sport', material: 'rubber', color: 0x15171b } },
    { id: 'sc_semi_slick', slot: 'tires', tier: 2, name: '세미 슬릭 트랙 타이어', nameEn: 'SEMI-SLICK TRACK TIRES', price: { coins: 8200000, diamonds: 0 },
      desc: '트레드 패턴이 얕은 세미 슬릭. 마른 노면 그립이 크게 오른다.', effect: '그립 ↑↑ · 가속 ↑',
      mods: { top: 1.005, accel: 1.018, grip: 1.06, weight: 1.0, brake: 1.02 },
      visual: { kind: 'tire_semi_slick', material: 'rubber', color: 0x101216 } },
    { id: 'sc_coilover', slot: 'suspension', tier: 2, name: '3-WAY 코일오버', nameEn: '3-WAY COILOVER', price: { coins: 7800000, diamonds: 0 },
      desc: '압축·리바운드·스프링을 따로 세팅하는 3-WAY 코일오버.', effect: '그립 ↑ · 자세 안정',
      mods: { top: 1.0, accel: 1.006, grip: 1.035, weight: 0.995, brake: 1.02 },
      visual: { kind: 'susp_coilover', material: 'anodized', color: 0xc8a96a, drop: 0.025 } },
    { id: 'sc_ecu_stage3', slot: 'ecu', tier: 3, name: 'ECU 스테이지 3 + 라디에이터', nameEn: 'ECU STAGE 3 + RADIATOR', price: { coins: 16500000, diamonds: 20 },
      desc: '부스트·점화·연료 맵을 전부 다시 쓴 스테이지 3와 보강 라디에이터.', effect: '최고속 ↑ · 가속 ↑↑',
      mods: { top: 1.04, accel: 1.06, grip: 1.0, weight: 1.0, brake: 1.0 },
      visual: { kind: 'ecu_stage', material: 'electronics', color: 0x1d222c } },
  ],

  // ─────────────────────────────────────────────── 머슬 · V8
  muscle: [
    { id: 'mu_cam', slot: 'power', tier: 1, name: '스테이지 2 캠 + 밸브트레인', nameEn: 'STAGE 2 CAM + VALVETRAIN', price: { coins: 7200000, diamonds: 0 },
      desc: '덩커덩커 아이들 럴프가 살아나는 캠샤프트와 밸브트레인.', effect: '가속 ↑ · 최고속 ↑',
      mods: { top: 1.02, accel: 1.035, grip: 1.0, weight: 1.0, brake: 1.0 },
      visual: { kind: 'engine_cam', material: 'steel', color: 0x8a9099 } },
    { id: 'mu_stroker', slot: 'power', tier: 2, name: '스트로커 408 키트', nameEn: 'STROKER 408 KIT', price: { coins: 13000000, diamonds: 0 },
      desc: '크랭크 스트로크를 늘려 배기량을 키우는 스트로커 키트.', effect: '가속 ↑↑ · 최고속 ↑ · 무게 소폭 ↑',
      mods: { top: 1.03, accel: 1.05, grip: 1.0, weight: 1.012, brake: 1.0 },
      visual: { kind: 'engine_stroker', material: 'steel', color: 0x7c838c } },
    { id: 'mu_blower', slot: 'power', tier: 3, name: '슈퍼차저 블로워 (2.3L 루츠)', nameEn: '2.3L ROOTS SUPERCHARGER', price: { coins: 22000000, diamonds: 25 },
      desc: '보닛 위로 솟은 루츠 블로워. 가속이 폭발하고 무게는 앞쪽으로 쏠린다.', effect: '가속 ↑↑↑ · 최고속 ↑ · 무게 ↑',
      mods: { top: 1.05, accel: 1.10, grip: 0.995, weight: 1.035, brake: 1.0 },
      visual: { kind: 'hood_blower', material: 'polished', color: 0xb9bcc2, height: 0.28 } },
    { id: 'mu_longtube', slot: 'exhaust', tier: 2, name: '롱튜브 헤더 + 사이드 파이프', nameEn: 'LONG-TUBE HEADERS + SIDE PIPES', price: { coins: 9500000, diamonds: 0 },
      desc: '프론트 펜더 뒤로 빠지는 사이드 파이프. 배기음이 등 뒤에서 터진다.', effect: '가속 ↑ · 최고속 ↑ · 경량',
      mods: { top: 1.025, accel: 1.035, grip: 1.0, weight: 0.99, brake: 1.0 },
      visual: { kind: 'exhaust_sidetip', material: 'chrome', color: 0xc9cdd3, sideExit: true } },
    { id: 'mu_hood_scoop', slot: 'aero', tier: 1, name: '후드 스쿱 + 셰이커', nameEn: 'HOOD SCOOP + SHAKER', price: { coins: 3800000, diamonds: 0 },
      desc: '보닛을 뚫고 나온 흡기 스쿱. 상징성과 냉각을 함께 챙긴다.', effect: '가속 ↑ · 최고속 ↑',
      mods: { top: 1.005, accel: 1.01, grip: 1.0, weight: 1.004, brake: 1.0 },
      visual: { kind: 'hood_scoop', material: 'matte', color: 0x14161b, height: 0.12 } },
    { id: 'mu_street', slot: 'tires', tier: 1, name: '스트리트 퍼포먼스 타이어', nameEn: 'STREET PERFORMANCE TIRES', price: { coins: 4200000, diamonds: 0 },
      desc: '넓은 접지면의 스트리트 타이어. 일상 주행과 런치 모두 무난하다.', effect: '그립 ↑ · 제동 ↑',
      mods: { top: 1.0, accel: 1.005, grip: 1.04, weight: 1.0, brake: 1.02 },
      visual: { kind: 'tire_street', material: 'rubber', color: 0x15171b } },
    { id: 'mu_slick', slot: 'tires', tier: 3, name: '드래그 슬릭 타이어', nameEn: 'DRAG SLICK TIRES', price: { coins: 11000000, diamonds: 0 },
      desc: '패턴 없는 드래그 슬릭. 런치 그립이 극단적이고, 빗길·설로에는 약하다.', effect: '그립 ↑↑↑ · 가속 ↑ · 최고속 소폭 ↓',
      mods: { top: 0.99, accel: 1.035, grip: 1.12, weight: 1.0, brake: 0.98 },
      visual: { kind: 'tire_drag_slick', material: 'rubber', color: 0x0e1013, wide: true } },
    { id: 'mu_traction_bar', slot: 'suspension', tier: 2, name: '드래그 트랙션 바 + 서브프레임 커넥터', nameEn: 'DRAG TRACTION BARS', price: { coins: 6200000, diamonds: 0 },
      desc: '리프트를 줄이고 뒷바퀴 접지를 지키는 트랙션 바와 서브프레임 커넥터.', effect: '가속 ↑ · 그립 ↑',
      mods: { top: 1.0, accel: 1.025, grip: 1.03, weight: 1.006, brake: 1.01 },
      visual: { kind: 'susp_traction_bar', material: 'steel', color: 0x2a2d33 } },
    { id: 'mu_line_lock', slot: 'drivetrain', tier: 2, name: '라인락 + 쇼트 스로우 시프터', nameEn: 'LINE-LOCK + SHORT THROW SHIFTER', price: { coins: 5600000, diamonds: 0 },
      desc: '번아웃용 라인락과 짧게 꽂히는 시프터. 변속이 빨라진다.', effect: '가속 ↑ · 제동 ↑',
      mods: { top: 1.0, accel: 1.02, grip: 1.0, weight: 0.992, brake: 1.025 },
      visual: { kind: 'drivetrain_linelock', material: 'aluminum', color: 0x9aa3ad } },
    { id: 'mu_shaft', slot: 'drivetrain', tier: 3, name: '강화 알루미늄 드라이브샤프트', nameEn: 'ALUMINUM DRIVESHAFT', price: { coins: 8500000, diamonds: 0 },
      desc: '1피스 알루미늄 샤프트. 회전 관성이 줄어 가속이 가볍다.', effect: '가속 ↑ · 경량',
      mods: { top: 1.01, accel: 1.02, grip: 1.0, weight: 0.985, brake: 1.0 },
      visual: { kind: 'drivetrain_shaft', material: 'aluminum', color: 0xb9bcc2 } },
    { id: 'mu_big_brake', slot: 'brakes', tier: 2, name: '4-피스톤 빅 브레이크', nameEn: '4-PISTON BIG BRAKE', price: { coins: 6800000, diamonds: 0 },
      desc: '4피스톤 캘리퍼와 벤틸레이티드 로터. 무거운 차체를 확실히 세운다.', effect: '제동 ↑',
      mods: { top: 1.0, accel: 1.0, grip: 1.0, weight: 0.996, brake: 1.08 },
      visual: { kind: 'brake_big', material: 'steel', color: 0xd9503f, rotor: 0.37 } },
  ],

  // ─────────────────────────────────────────────── 럭셔리 세단 · 리무진
  luxury_sedan: [
    { id: 'ls_vip_lip', slot: 'body', tier: 1, name: 'VIP 프론트·리어 립', nameEn: 'VIP FRONT & REAR LIP', price: { coins: 7000000, diamonds: 0 },
      desc: '차고를 낮춰 보이는 VIP 스타일 립. 고속 안정감이 더해진다.', effect: '그립 ↑ · 최고속 ↑',
      mods: { top: 1.01, accel: 1.0, grip: 1.02, weight: 1.005, brake: 1.0 },
      visual: { kind: 'body_vip_lip', material: 'painted', color: 0x0d0e11 } },
    { id: 'ls_grille', slot: 'body', tier: 2, name: '익스클루시브 크롬 그릴 패키지', nameEn: 'EXCLUSIVE CHROME GRILLE', price: { coins: 6500000, diamonds: 0 },
      desc: '크롬 그릴과 윈도우 몰딩. 존재감이 달라진다.', effect: '품격 ↑ (성능 영향 미미)',
      mods: { top: 1.004, accel: 1.0, grip: 1.0, weight: 1.003, brake: 1.0 },
      visual: { kind: 'body_grille', material: 'chrome', color: 0xd7dade } },
    { id: 'ls_air_susp', slot: 'suspension', tier: 2, name: '어댑티브 에어 서스펜션', nameEn: 'ADAPTIVE AIR SUSPENSION', price: { coins: 12000000, diamonds: 0 },
      desc: '노면과 속도에 따라 차고와 댐핑을 바꾸는 에어 서스펜션.', effect: '그립 ↑ · 제동 ↑ · 무게 소폭 ↑',
      mods: { top: 0.996, accel: 1.0, grip: 1.04, weight: 1.01, brake: 1.03 },
      visual: { kind: 'susp_air', material: 'rubber', color: 0x1a1d23, drop: -0.02 } },
    { id: 'ls_forged_wheel', slot: 'wheels', tier: 2, name: '단조 알로이 휠 (20인치)', nameEn: 'FORGED ALLOY WHEELS', price: { coins: 9000000, diamonds: 0 },
      desc: '단조 공정 20인치 휠. 스프렁·언스프렁 무게를 함께 줄인다.', effect: '가속 ↑ · 제동 ↑ · 경량',
      mods: { top: 1.005, accel: 1.02, grip: 1.01, weight: 0.976, brake: 1.02 },
      visual: { kind: 'wheel_forged', material: 'alloy', color: 0xc2c7cd, size: 20 } },
    { id: 'ls_caliper_kit', slot: 'brakes', tier: 2, name: '6-피스톤 캘리퍼 + 드릴드 로터', nameEn: '6-PISTON CALIPER KIT', price: { coins: 8200000, diamonds: 0 },
      desc: '6피스톤 캘리퍼와 크로스 드릴드 로터.', effect: '제동 ↑',
      mods: { top: 1.0, accel: 1.0, grip: 1.0, weight: 0.996, brake: 1.09 },
      visual: { kind: 'brake_6piston', material: 'steel', color: 0xc8a96a, rotor: 0.38 } },
    { id: 'ls_ceramic_brake', slot: 'brakes', tier: 3, name: '카본 세라믹 브레이크', nameEn: 'CARBON-CERAMIC BRAKES', price: { coins: 15000000, diamonds: 15 },
      desc: '플래그십 전용 카본 세라믹 브레이크. 무겁고 부드럽게, 그러나 강력하게.', effect: '제동 ↑↑ · 경량',
      mods: { top: 1.0, accel: 1.008, grip: 1.0, weight: 0.985, brake: 1.13 },
      visual: { kind: 'brake_ceramic', material: 'ceramic', color: 0xd8c78a, rotor: 0.40 } },
    { id: 'ls_ecu', slot: 'engine', tier: 1, name: '스테이지 1 스무스 ECU 맵', nameEn: 'STAGE 1 SMOOTH ECU MAP', price: { coins: 6200000, diamonds: 0 },
      desc: '출력보다 매끄러운 토크 곡선을 우선한 스테이지 1 매핑.', effect: '최고속 ↑ · 가속 ↑',
      mods: { top: 1.025, accel: 1.03, grip: 1.0, weight: 1.0, brake: 1.0 },
      visual: { kind: 'ecu_smooth', material: 'electronics', color: 0x1d222c } },
    { id: 'ls_exhaust_valve', slot: 'exhaust', tier: 2, name: '액티브 밸브 배기', nameEn: 'ACTIVE VALVE EXHAUST', price: { coins: 10000000, diamonds: 0 },
      desc: '드라이브 모드에 따라 밸브가 열고 닫히는 액티브 배기.', effect: '가속 ↑ · 최고속 ↑ · 경량',
      mods: { top: 1.015, accel: 1.018, grip: 1.0, weight: 0.995, brake: 1.0 },
      visual: { kind: 'exhaust_valve', material: 'chrome', color: 0xc9cdd3, tips: 2 } },
    { id: 'ls_audio', slot: 'sound', tier: 2, name: '서라운드 프리미엄 오디오 (16스피커)', nameEn: '16-SPEAKER SURROUND AUDIO', price: { coins: 8000000, diamonds: 0 },
      desc: '16스피커 서라운드 사운드와 서브우퍼. 정숙성은 무게로 지불한다.', effect: '실내 음향 ↑ · 무게 소폭 ↑',
      mods: { top: 1.0, accel: 0.998, grip: 1.0, weight: 1.015, brake: 1.0 },
      visual: { kind: 'audio_surround', material: 'electronics', color: 0x23262d } },
    { id: 'ls_console', slot: 'interior', tier: 2, name: '리어 이그제큐티브 컨솔', nameEn: 'REAR EXECUTIVE CONSOLE', price: { coins: 8800000, diamonds: 0 },
      desc: '마사지 시트와 냉장고, 리어 컨솔. VIP 의전의 완성.', effect: '승차감 ↑ · 무게 ↑',
      mods: { top: 1.0, accel: 0.996, grip: 1.0, weight: 1.02, brake: 1.0 },
      visual: { kind: 'interior_console', material: 'leather', color: 0x3a2e24 } },
    { id: 'ls_insulation', slot: 'interior', tier: 1, name: '더블 글레이징 사운드 인슐레이션', nameEn: 'DOUBLE-GLAZING INSULATION', price: { coins: 5200000, diamonds: 0 },
      desc: '이중 유리와 흡음재. 실내가 도서관처럼 조용해진다.', effect: '정숙성 ↑ · 무게 소폭 ↑',
      mods: { top: 1.0, accel: 1.0, grip: 1.0, weight: 1.012, brake: 1.0 },
      visual: { kind: 'interior_insulation', material: 'glass', color: 0x151a22 } },
    { id: 'ls_touring_tire', slot: 'tires', tier: 1, name: '하이그립 투어링 타이어', nameEn: 'HIGH-GRIP TOURING TIRES', price: { coins: 4300000, diamonds: 0 },
      desc: '조용하고 편안하면서 그립을 지키는 투어링 타이어.', effect: '그립 ↑ · 제동 ↑',
      mods: { top: 1.0, accel: 1.005, grip: 1.035, weight: 1.0, brake: 1.02 },
      visual: { kind: 'tire_touring', material: 'rubber', color: 0x15171b } },
  ],

  // ─────────────────────────────────────────────── SUV · 오프로드 · 픽업
  suv_offroad: [
    { id: 'suv_lift_kit', slot: 'suspension', tier: 2, name: '리프트 키트 (+50 mm)', nameEn: 'LIFT KIT (+50 mm)', price: { coins: 9000000, diamonds: 0 },
      desc: '차체를 50 mm 올려 적설과 요철을 넘는다. 무게중심은 조금 높아진다.', effect: '그립 ↑ · 무게 ↑ · 최고속 소폭 ↓',
      mods: { top: 0.995, accel: 0.995, grip: 1.035, weight: 1.015, brake: 1.0 },
      visual: { kind: 'susp_lift', material: 'steel', color: 0xd9503f, lift: 0.05 } },
    { id: 'suv_at_tire', slot: 'tires', tier: 1, name: 'AT 올터레인 타이어', nameEn: 'ALL-TERRAIN TIRES', price: { coins: 5000000, diamonds: 0 },
      desc: '눈·자갈·아스팔트를 가리지 않는 올터레인 타이어.', effect: '그립 ↑ · 제동 ↑',
      mods: { top: 0.995, accel: 1.005, grip: 1.05, weight: 1.005, brake: 1.02 },
      visual: { kind: 'tire_at', material: 'rubber', color: 0x15171b } },
    { id: 'suv_mt_tire', slot: 'tires', tier: 3, name: 'MT 머드 테리어 타이어', nameEn: 'MUD-TERRAIN TIRES', price: { coins: 10000000, diamonds: 0 },
      desc: '깊은 블록 패턴의 머드 타이어. 험지 그립이 최고지만 고속은 손해.', effect: '그립 ↑↑↑ · 가속 ↑ · 최고속 ↓',
      mods: { top: 0.99, accel: 1.025, grip: 1.09, weight: 1.01, brake: 1.0 },
      visual: { kind: 'tire_mt', material: 'rubber', color: 0x101216 } },
    { id: 'suv_roof_rack', slot: 'roof', tier: 1, name: '익스페디션 루프랙 + 램프', nameEn: 'EXPEDITION ROOF RACK', price: { coins: 4600000, diamonds: 0 },
      desc: '플랫폼 루프랙과 LED 램프 4구.', effect: '적재 ↑ (무게 소폭 ↑)',
      mods: { top: 1.0, accel: 1.0, grip: 1.0, weight: 1.008, brake: 1.0 },
      visual: { kind: 'roof_rack', material: 'aluminum', color: 0x2a2d33 } },
    { id: 'suv_bullbar', slot: 'armor', tier: 1, name: '프론트 불바 + 스키드 플레이트', nameEn: 'BULL BAR + SKID PLATE', price: { coins: 6200000, diamonds: 0 },
      desc: '강철 불바와 하부 스키드 플레이트. 충격에 강해지고 앞코가 무거워진다.', effect: '방어 ↑ · 무게 ↑',
      mods: { top: 1.0, accel: 1.0, grip: 1.01, weight: 1.02, brake: 1.015 },
      visual: { kind: 'armor_bullbar', material: 'steel', color: 0x1c1e22 } },
    { id: 'suv_winch', slot: 'utility', tier: 2, name: '12t 전동 윈치', nameEn: '12T ELECTRIC WINCH', price: { coins: 7200000, diamonds: 0 },
      desc: '12톤 전동 윈치와 합성 로프. 눈 구덩이에서 스스로 빠져나온다.', effect: '자력 탈출 ↑ · 무게 ↑',
      mods: { top: 1.0, accel: 0.995, grip: 1.015, weight: 1.025, brake: 1.0 },
      visual: { kind: 'utility_winch', material: 'steel', color: 0x2a2d33 } },
    { id: 'suv_snorkel', slot: 'engine', tier: 1, name: '스노클 + 라이즈드 에어 인테이크', nameEn: 'SNORKEL AIR INTAKE', price: { coins: 3800000, diamonds: 0 },
      desc: 'A필러를 타고 올라가는 스노클. 눈보라와 깊은 물에서도 숨을 쉰다.', effect: '최고속 ↑ · 가속 ↑',
      mods: { top: 1.01, accel: 1.01, grip: 1.0, weight: 1.004, brake: 1.0 },
      visual: { kind: 'engine_snorkel', material: 'matte', color: 0x14161b } },
    { id: 'suv_led_bar', slot: 'light', tier: 1, name: '24인치 보조 LED 라이트 바', nameEn: '24" LED LIGHT BAR', price: { coins: 3500000, diamonds: 0 },
      desc: '24인치 LED 바. 야간 설산 시야가 확보된다.', effect: '야간 시야 ↑',
      mods: { top: 1.0, accel: 1.0, grip: 1.0, weight: 1.002, brake: 1.0 },
      visual: { kind: 'light_led_bar', material: 'led', color: 0xf2f6ff, size: 0.6 } },
    { id: 'suv_ecu_torque', slot: 'engine', tier: 2, name: '토크 ECU 튠 + 인터쿨러', nameEn: 'TORQUE ECU TUNE + INTERCOOLER', price: { coins: 8200000, diamonds: 0 },
      desc: '저회전 토크를 끌어올리는 ECU 튠과 대용량 인터쿨러.', effect: '가속 ↑↑ · 최고속 ↑',
      mods: { top: 1.03, accel: 1.07, grip: 1.0, weight: 1.0, brake: 1.0 },
      visual: { kind: 'ecu_torque', material: 'electronics', color: 0x1d222c } },
    { id: 'suv_hd_brake', slot: 'brakes', tier: 2, name: '빅 브레이크 + 스틸 브레이드 라인', nameEn: 'BIG BRAKE + STEEL LINES', price: { coins: 7000000, diamonds: 0 },
      desc: '무거운 SUV를 세우는 빅 브레이크와 강화 브레이드 라인.', effect: '제동 ↑',
      mods: { top: 1.0, accel: 1.0, grip: 1.0, weight: 1.0, brake: 1.09 },
      visual: { kind: 'brake_big', material: 'steel', color: 0x7fc6c0, rotor: 0.40 } },
    { id: 'suv_underbody', slot: 'armor', tier: 3, name: '언더바디 스틸 아머', nameEn: 'UNDERBODY STEEL ARMOR', price: { coins: 12000000, diamonds: 0 },
      desc: '배터리·오일팬·차동장치까지 감싸는 강철 언더바디 아머.', effect: '방어 ↑↑ · 무게 ↑↑',
      mods: { top: 0.998, accel: 0.998, grip: 1.02, weight: 1.03, brake: 1.015 },
      visual: { kind: 'armor_underbody', material: 'steel', color: 0x1c1e22 } },
  ],

  // ─────────────────────────────────────────────── 상용 · 긴급 · 특수
  commercial_special: [
    { id: 'cs_air_horn', slot: 'horn', tier: 1, name: '트레인 에어혼 (145 dB)', nameEn: 'TRAIN AIR HORN (145 dB)', price: { coins: 5200000, diamonds: 0 },
      desc: '압축공기로 울리는 트레인 에어혼. 경적이 도로를 갈라놓는다.', effect: '경적 ↑ (무게 소폭 ↑)',
      mods: { top: 1.0, accel: 1.0, grip: 1.0, weight: 1.004, brake: 1.0 },
      visual: { kind: 'horn_air', material: 'chrome', color: 0xc9cdd3, length: 0.5 } },
    { id: 'cs_led_bar', slot: 'light', tier: 1, name: '보조 LED 작업등 바', nameEn: 'LED WORK LIGHT BAR', price: { coins: 4200000, diamonds: 0 },
      desc: '루프에 얹는 작업등 바. 심야 제설·구조 작업 시야를 밝힌다.', effect: '야간 시야 ↑',
      mods: { top: 1.0, accel: 1.0, grip: 1.0, weight: 1.003, brake: 1.0 },
      visual: { kind: 'light_led_bar', material: 'led', color: 0xfff2dc, size: 0.9 } },
    { id: 'cs_beacon', slot: 'light', tier: 2, name: '경광등 바 (앰버 · 레드)', nameEn: 'AMBER · RED BEACON BAR', price: { coins: 6000000, diamonds: 0 },
      desc: '교대 점멸 경광등 바. 긴급·작업 차량의 상징.', effect: '경광등 ↑ (무게 소폭 ↑)',
      mods: { top: 1.0, accel: 1.0, grip: 1.0, weight: 1.002, brake: 1.0 },
      visual: { kind: 'light_beacon', material: 'led', color: 0xe0a23a } },
    { id: 'cs_hd_brake', slot: 'brakes', tier: 2, name: '헤비 듀티 브레이크 키트', nameEn: 'HEAVY-DUTY BRAKE KIT', price: { coins: 9500000, diamonds: 0 },
      desc: '대형 차량용 대용량 로터와 4피스톤 캘리퍼.', effect: '제동 ↑',
      mods: { top: 1.0, accel: 1.0, grip: 1.0, weight: 1.005, brake: 1.10 },
      visual: { kind: 'brake_hd', material: 'steel', color: 0xe0a23a, rotor: 0.42 } },
    { id: 'cs_retarder', slot: 'brakes', tier: 3, name: '유체 리타더 브레이크', nameEn: 'FLUID RETARDER BRAKE', price: { coins: 16000000, diamonds: 0 },
      desc: '변속기 뒤에 붙는 유체 리타더. 긴 내리막에서도 페이드가 없다.', effect: '제동 ↑↑ · 무게 ↑',
      mods: { top: 1.0, accel: 1.0, grip: 1.0, weight: 1.012, brake: 1.16 },
      visual: { kind: 'brake_retarder', material: 'steel', color: 0x9aa3ad, rotor: 0.44 } },
    { id: 'cs_hd_tire', slot: 'tires', tier: 1, name: '헤비 듀티 상용 타이어', nameEn: 'HEAVY-DUTY COMMERCIAL TIRES', price: { coins: 6000000, diamonds: 0 },
      desc: '강화 사이드월의 상용 타이어. 하중에 견디고 그립도 지킨다.', effect: '그립 ↑ · 제동 ↑',
      mods: { top: 1.0, accel: 1.0, grip: 1.04, weight: 1.005, brake: 1.015 },
      visual: { kind: 'tire_hd', material: 'rubber', color: 0x15171b } },
    { id: 'cs_winter_tire', slot: 'tires', tier: 2, name: '스터드 겨울 타이어 + 체인', nameEn: 'STUDDED WINTER TIRES + CHAINS', price: { coins: 8200000, diamonds: 0 },
      desc: '스터드와 체인을 더한 겨울용 타이어. 눈·빙판 그립이 크게 오른다.', effect: '그립 ↑↑ · 최고속 소폭 ↓',
      mods: { top: 0.995, accel: 1.015, grip: 1.07, weight: 1.005, brake: 1.02 },
      visual: { kind: 'tire_studded', material: 'rubber', color: 0x101216, chains: true } },
    { id: 'cs_hd_susp', slot: 'suspension', tier: 2, name: '헤비 듀티 오버로드 서스펜션', nameEn: 'HEAVY-DUTY OVERLOAD SUSPENSION', price: { coins: 9000000, diamonds: 0 },
      desc: '과적에도 차체가 주저앉지 않는 오버로드 스프링과 댐퍼.', effect: '그립 ↑ · 제동 ↑ · 무게 ↑',
      mods: { top: 1.0, accel: 1.0, grip: 1.025, weight: 1.012, brake: 1.025 },
      visual: { kind: 'susp_hd', material: 'steel', color: 0x2a2d33, lift: 0.02 } },
    { id: 'cs_diesel_tune', slot: 'engine', tier: 2, name: '디젤 ECU + 가변 터보', nameEn: 'DIESEL ECU + VGT TURBO', price: { coins: 11000000, diamonds: 0 },
      desc: '가변 터보와 디젤 ECU 매핑. 저회전 토크가 두툼해진다.', effect: '가속 ↑↑ · 최고속 ↑',
      mods: { top: 1.04, accel: 1.09, grip: 1.0, weight: 1.0, brake: 1.0 },
      visual: { kind: 'ecu_diesel', material: 'electronics', color: 0x1d222c } },
    { id: 'cs_cargo_box', slot: 'body', tier: 1, name: '강화 화물함 + 램프', nameEn: 'REINFORCED CARGO BOX + RAMP', price: { coins: 6000000, diamonds: 0 },
      desc: '적재함 보강과 경사로. 짐을 더 실을 수 있지만 무겁다.', effect: '적재 ↑ · 무게 ↑',
      mods: { top: 1.0, accel: 1.0, grip: 1.0, weight: 1.012, brake: 1.0 },
      visual: { kind: 'body_cargo_box', material: 'painted', color: 0x3a3d44, height: 0.4 } },
    { id: 'cs_bumper', slot: 'armor', tier: 1, name: '강철 불바 + 범퍼 가드', nameEn: 'STEEL BULL BAR + GUARD', price: { coins: 5600000, diamonds: 0 },
      desc: '전면 강철 불바와 범퍼 가드. 접촉 사고에 강해진다.', effect: '방어 ↑ · 무게 ↑',
      mods: { top: 1.0, accel: 1.0, grip: 1.0, weight: 1.018, brake: 1.015 },
      visual: { kind: 'armor_bullbar', material: 'steel', color: 0x1c1e22 } },
    { id: 'cs_hydraulic_lift', slot: 'utility', tier: 2, name: '유압 테일게이트 리프트', nameEn: 'HYDRAULIC TAIL-LIFT', price: { coins: 7200000, diamonds: 0 },
      desc: '화물 상하차용 유압 리프트 게이트.', effect: '하역 ↑ · 무게 ↑',
      mods: { top: 1.0, accel: 0.998, grip: 1.0, weight: 1.018, brake: 1.0 },
      visual: { kind: 'utility_lift', material: 'steel', color: 0x9aa3ad } },
    { id: 'cs_snowplow', slot: 'utility', tier: 3, name: '유압 제설 플레이트', nameEn: 'HYDRAULIC SNOW PLOW', price: { coins: 19000000, diamonds: 20 },
      desc: '전면 유압 제설판. 눈더미를 밀어내지만 앞코가 크게 무거워진다.', effect: '제설 ↑ · 무게 ↑↑ · 가속/최고속 ↓',
      mods: { top: 0.995, accel: 0.995, grip: 1.03, weight: 1.04, brake: 1.015 },
      visual: { kind: 'utility_plow', material: 'steel', color: 0xe0a23a, width: 2.4 } },
  ],
};

// ------------------------------------------------------------------ 48-car → tuning group
// 근거: config.js CARS 의 cat/sub(스포츠·세단·SUV·특수) + 차명 성격. 핫해치·컴팩트 스포츠는 supercar(스포츠) 그룹으로,
// 픽업·오프로더·몬스터트럭은 suv_offroad, 버스·트럭·긴급·트랙터·밴은 commercial_special.
export const TUNING_GROUP_MAP = {
  // supercar (스포츠 · 슈퍼카) — 16
  '911': 'supercar', 'sport': 'supercar', 'hatch': 'supercar', 'coupe': 'supercar', 'gt': 'supercar', 'city': 'supercar',
  'supercar': 'supercar', 'k_hatchback_sports': 'supercar', 'k_race_future': 'supercar', 'k_race': 'supercar',
  'k_sedan_sports': 'supercar', 'rgs_hatchback': 'supercar', 'rgs_sports': 'supercar', 'redcar': 'supercar',
  'ferrari_288_gto': 'supercar', 'lamborghini_centenario': 'supercar',
  // V4.15 신규 4종
  'db11_gt': 'supercar', 'sturm_m8': 'supercar', 'sturm_m5': 'supercar', 'kaze_miata': 'supercar',

  // muscle (머슬 · V8) — 3
  'muscle': 'muscle', 'rgs_muscle': 'muscle', 'k_police': 'muscle',

  // luxury_sedan (럭셔리 세단 · 리무진) — 7
  'sedan': 'luxury_sedan', 'limo': 'luxury_sedan', 'ev': 'luxury_sedan', 'k_sedan': 'luxury_sedan', 'k_taxi': 'luxury_sedan',
  'rgs_limousine': 'luxury_sedan', 'rgs_sedan': 'luxury_sedan',

  // suv_offroad (SUV · 오프로드 · 픽업) — 9
  'suv': 'suv_offroad', 'offroader': 'suv_offroad', 'k_delivery_flat': 'suv_offroad', 'k_suv_luxury': 'suv_offroad',
  'k_suv': 'suv_offroad', 'rgs_monster_truck': 'suv_offroad', 'rgs_pickup': 'suv_offroad', 'rgs_suv': 'suv_offroad',
  'lyricsz_jeep': 'suv_offroad',

  // commercial_special (상용 · 긴급 · 특수) — 13
  'k_ambulance': 'commercial_special', 'k_delivery': 'commercial_special', 'k_firetruck': 'commercial_special',
  'k_garbage_truck': 'commercial_special', 'k_tractor': 'commercial_special', 'k_truck': 'commercial_special',
  'k_truck_flat': 'commercial_special', 'k_van': 'commercial_special', 'rgs_ambulance': 'commercial_special',
  'rgs_bus': 'commercial_special', 'rgs_firetruck': 'commercial_special', 'rgs_truck': 'commercial_special',
  'rgs_van': 'commercial_special',
};

export const DEFAULT_GROUP = 'supercar';

// ------------------------------------------------------------------ lookup / validation helpers
export function getGroup(groupId) {
  const info = GROUP_INFO[groupId] || GROUP_INFO[DEFAULT_GROUP];
  const parts = (GROUP_PARTS[info.id] || []).map((p) => ({ ...p, group: info.id }));
  const slots = [...new Set(parts.map((p) => p.slot))];
  return { ...info, parts, slots, partCount: parts.length };
}

export function getTuningGroupId(carId) {
  const key = String(carId);
  return Object.prototype.hasOwnProperty.call(TUNING_GROUP_MAP, key) ? TUNING_GROUP_MAP[key] : null;
}

// 48종 전 차종 ID → 그룹 프로파일 (parts 배열 포함). 미등록 ID는 DEFAULT_GROUP 폴백(mapped=false).
export function getTuningProfile(carId) {
  const key = String(carId);
  const mapped = Object.prototype.hasOwnProperty.call(TUNING_GROUP_MAP, key);
  const groupId = mapped ? TUNING_GROUP_MAP[key] : DEFAULT_GROUP;
  const g = getGroup(groupId);
  return { ...g, carId: key, group: g.id, mapped };
}

export function getPart(carId, partId) {
  const g = getTuningProfile(carId);
  return g.parts.find((p) => p.id === partId) || null;
}

export function getPartsForCar(carId) { return getTuningProfile(carId).parts; }

export function getAllParts() {
  const out = [];
  for (const gid of TUNING_GROUPS) for (const p of GROUP_PARTS[gid]) out.push({ ...p, group: gid });
  return out;
}

export function priceOfPart(part) {
  if (!part || !part.price) return { coins: 0, diamonds: 0 };
  return { coins: part.price.coins || 0, diamonds: part.price.diamonds || 0 };
}

// 장착 목록 검증: 그룹 외 파츠 / 슬롯 중복 / 미존재 거부. 반환 { valid, applied: [part], rejected: [{id, reason}] }
export function validateLoadout(carId, equippedIds = []) {
  const prof = getTuningProfile(carId);
  const byId = new Map(prof.parts.map((p) => [p.id, p]));
  const slotMap = new Map();
  const applied = [];
  const rejected = [];
  const seen = new Set();
  for (const rawId of Array.isArray(equippedIds) ? equippedIds : []) {
    const id = String(rawId);
    if (seen.has(id)) { rejected.push({ id, reason: 'duplicate' }); continue; }
    seen.add(id);
    const part = byId.get(id);
    if (!part) { rejected.push({ id, reason: 'not_in_group' }); continue; }
    if (slotMap.has(part.slot)) { rejected.push({ id, reason: 'slot_occupied', slot: part.slot, by: slotMap.get(part.slot).id }); continue; }
    slotMap.set(part.slot, part);
    applied.push(part);
  }
  return { valid: rejected.length === 0, applied, rejected, group: prof.group };
}

// 최종 물리 배수 계산.
//   1) 장착 파츠의 mods 5축을 곱한다(raw)
//   2) 그룹 성능 곡선(curve)의 상·하한으로 클램프한다(mods)
//   3) 무게 상호작용: 가속 = mods.accel / weight^0.75, 제동 = mods.brake / weight^0.5, 그립 = mods.grip * weight^0.10
//   → effective { top, accel, grip, weight, brake }
export function computeTuningStats(carId, equippedIds = []) {
  const prof = getTuningProfile(carId);
  const { applied, rejected, valid } = validateLoadout(carId, equippedIds);
  const raw = { top: 1, accel: 1, grip: 1, weight: 1, brake: 1 };
  for (const p of applied) {
    for (const k of TUNING_AXES) raw[k] *= (p.mods && Number.isFinite(p.mods[k])) ? p.mods[k] : 1;
  }
  const mods = {};
  const clamped = [];
  for (const k of TUNING_AXES) {
    const c = prof.curve[k];
    const v = clamp(raw[k], c.min, c.max);
    if (Math.abs(v - raw[k]) > 1e-9) clamped.push(k);
    mods[k] = r4(v);
  }
  const w = mods.weight;
  const effective = {
    top: r4(mods.top),
    accel: r4(mods.accel / Math.pow(w, 0.75)),
    grip: r4(mods.grip * Math.pow(Math.max(0.85, w), 0.10)),
    weight: r4(w),
    brake: r4(mods.brake / Math.pow(w, 0.5)),
  };
  return {
    carId: prof.carId, group: prof.group, groupName: prof.name, groupNameEn: prof.nameEn,
    equipped: applied.map((p) => p.id),
    applied: applied.map((p) => ({ id: p.id, slot: p.slot, name: p.name, tier: p.tier, mods: p.mods, visual: p.visual })),
    rejected,
    valid,
    raw: { top: r4(raw.top), accel: r4(raw.accel), grip: r4(raw.grip), weight: r4(raw.weight), brake: r4(raw.brake) },
    mods,
    effective,
    clamped,
    powerToWeight: r4(effective.accel / w),
    tierPoints: applied.reduce((s, p) => s + (p.tier || 1), 0),
  };
}

// 최종 물리 배수만 필요할 때
export function getTuningMultipliers(carId, equippedIds = []) {
  return computeTuningStats(carId, equippedIds).effective;
}

// 기존 CARS[].physics ({top, accel, steer, grip, roll}) 에 튜닝 배수를 적용한 새 객체 반환(원본 불변).
// main.js 의 carPhysics() 자리에 끼워 넣고, 브레이크 감속에도 effective.brake 를 곱한다(INTEGRATION.md 참고).
export function applyTuningToPhysics(basePhysics, stats) {
  const e = (stats && stats.effective) || { top: 1, accel: 1, grip: 1, weight: 1, brake: 1 };
  const b = basePhysics || {};
  const weightRoll = 1 + (e.weight - 1) * 0.8;      // 무거울수록 롤 증가
  const weightSteer = 1 - (e.weight - 1) * 0.5;     // 무거울수록 조향 둔해짐(미세)
  return {
    ...b,
    top: r4((b.top === undefined ? 1 : b.top) * e.top),
    accel: r4((b.accel === undefined ? 1 : b.accel) * e.accel),
    grip: r4((b.grip === undefined ? 1 : b.grip) * e.grip),
    roll: r4((b.roll === undefined ? 1 : b.roll) * clamp(weightRoll, 0.85, 1.25)),
    steer: r4((b.steer === undefined ? 1 : b.steer) * clamp(weightSteer, 0.85, 1.1)),
    brake: r4((b.brake === undefined ? 1 : b.brake) * e.brake),
    tuning: { top: e.top, accel: e.accel, grip: e.grip, weight: e.weight, brake: e.brake },
  };
}

// UI 표시용: 축별 대비 문구 (예: "최고속 +3.5%")
export function describeMultiplier(v) {
  const pct = Math.round((v - 1) * 1000) / 10;
  if (Math.abs(pct) < 0.05) return '±0%';
  return (pct > 0 ? '+' : '') + pct.toFixed(1) + '%';
}
export function describePart(part) {
  if (!part || !part.mods) return '';
  return TUNING_AXES.map((k) => `${k.toUpperCase()} ${describeMultiplier(part.mods[k])}`).join(' · ');
}

export function listCarsByGroup(groupId) {
  return Object.keys(TUNING_GROUP_MAP).filter((id) => TUNING_GROUP_MAP[id] === groupId);
}
