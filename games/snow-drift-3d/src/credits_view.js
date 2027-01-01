// SNOW DRIFT 3D — V4.1.5 STAGING MODULE (standalone ES module, zero dependencies)
// credits_view.js — 인앱 CC BY 4.0 라이선스·크레딧 모달 컴포넌트
//
//   · CAR_META(각 차량의 credit 문자열)를 읽어 파싱(제목/작가/출처/라이선스/수정 사실)하고 다크 모던 모달로 렌더링.
//   · 모든 DOM 은 createElement + textContent 로만 생성한다(HTML 문자열 주입 없음).
//   · ESC · 닫기 버튼 · 배경 클릭으로 닫기, 포커스 트랩, 열기 전 포커스 복원.
//   · CC BY 4.0 표기 요건(원 제목·작가·출처 링크·라이선스 링크·변경 표시)과 CC0 안내, 가상 브랜드 고지를 포함.
//   · CSS 는 자체 <style> 로 1회 주입(게임 테마 변수 --obsidian/--gold/--ink 등이 있으면 자동으로 맞춤).
//
// 주의: 스테이징 전용. 통합 시 src/credits_view.js 로 이동하고 main.js 에서
//   const credits = createCreditsModal({ carMeta: CAR_META, cars: CARS }); credits.open();
//   (main.js 는 이미 CAR_META 와 CARS 를 import 하고 있다.)

export const CC_BY_URL = 'https://creativecommons.org/licenses/by/4.0/';
export const CC0_URL = 'https://creativecommons.org/publicdomain/zero/1.0/';

// ------------------------------------------------------------------ supplemental credits (13 cars not in CAR_META — all CC BY 4.0)
// src/car_meta.js 의 CAR_META(35종: tevy.dev·mint.gg·Sketchfab)에는 빠져 있지만 실제로 게임에 번들된
// 911(Ddiaz Design) + vinish.dev 실사 12종은 CC BY 4.0 이라 표기 의무가 있다 → ASSETS_LICENSE.md §1·§2·§14·§21 기준 표기.
const VINISH_MOD = 'modified: normalized (+Z front, y=0, m), clearcoat repaint, glass tint, procedural lights/plate, gltfpack (meshopt+WebP)';
const vinishCredit = (title, slug) => `"${title}" by vinish.dev (https://vinish.dev/free-3d-models/) — https://models.vinish.dev/realistic-cars/${slug}.glb — CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/) — ${VINISH_MOD}`;

export const SUPPLEMENTAL_CREDITS = {
  '911': '2018 Porsche 911 Carrera GTS by Ddiaz Design (@ddiaz-design) — https://sketchfab.com/3d-models/2018-porsche-911-carrera-gts-5c5f8627e7d443fbbf2288429d5afad6 — CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/) — modified: de-branded (crest emblem textures painted out, 3D lettering & badges stripped), clearcoat repaint, glass tint, rim/caliper re-material, gltfpack (meshopt+WebP)',
  'sport': vinishCredit('Sport Sedan', 'sport-sedan'),
  'sedan': vinishCredit('Executive Sedan', 'executive-sedan'),
  'suv': vinishCredit('Luxury SUV', 'luxury-suv'),
  'hatch': vinishCredit('Hot Hatchback', 'hot-hatchback'),
  'limo': vinishCredit('Luxury Limousine', 'luxury-limousine'),
  'offroader': vinishCredit('Boxy Off-Roader', 'boxy-off-roader'),
  'coupe': vinishCredit('Rear-Engine Sports Coupe', 'rear-engine-sports-coupe'),
  'gt': vinishCredit('Grand Tourer', 'grand-tourer'),
  'muscle': vinishCredit('Muscle Coupe', 'muscle-coupe'),
  'city': vinishCredit('Retro City Car', 'retro-city-car'),
  'ev': vinishCredit('Electric Fastback', 'electric-fastback'),
  'supercar': vinishCredit('Mid-Engine Supercar', 'mid-engine-supercar'),
};

// ------------------------------------------------------------------ V4.2.0 non-car Poly Haven CC0 props (16) — assets/noncar/*.glb
// CC0 1.0 (public domain) — attribution not required, listed for transparency. Each model was normalised to real metres
// (bottom-centre pivot) and compressed with gltfpack (meshopt + WebP 1024).
export const NONCAR_CREDITS = {
  noncar_street_lamp: '"Street Lamp 01" by Josh Dean — https://polyhaven.com/a/street_lamp_01 — CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/) — modified: normalized bottom-centre pivot, gltfpack (meshopt + WebP 1024)',
  noncar_fire_hydrant: '"Fire Hydrant" by Gonçalo Felício — https://polyhaven.com/a/fire_hydrant — CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/) — modified: normalized bottom-centre pivot, gltfpack (meshopt + WebP 1024)',
  noncar_trash_can: '"Metal Trash Can" by GurJas Studios — https://polyhaven.com/a/metal_trash_can — CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/) — modified: normalized bottom-centre pivot, gltfpack (meshopt + WebP 1024)',
  noncar_park_bench: '"Painted Wooden Bench" by Kirill Sannikov — https://polyhaven.com/a/painted_wooden_bench — CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/) — modified: normalized bottom-centre pivot, gltfpack (meshopt + WebP 1024)',
  noncar_planter_box: '"Planter Box 02" by James Ray Cock — https://polyhaven.com/a/planter_box_02 — CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/) — modified: normalized bottom-centre pivot, gltfpack (meshopt + WebP 1024)',
  noncar_sofa: '"Sofa 02" by Kirill Sannikov — https://polyhaven.com/a/sofa_02 — CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/) — modified: normalized bottom-centre pivot, gltfpack (meshopt + WebP 1024)',
  noncar_lounge_chair: '"Mid Century Lounge Chair" by Kuutti Siitonen — https://polyhaven.com/a/mid_century_lounge_chair — CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/) — modified: normalized bottom-centre pivot, gltfpack (meshopt + WebP 1024)',
  noncar_coffee_table: '"Coffee Table Round 01" by Ulan Cabanilla — https://polyhaven.com/a/coffee_table_round_01 — CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/) — modified: normalized bottom-centre pivot, gltfpack (meshopt + WebP 1024)',
  noncar_pendant_lamp: '"Modern Ceiling Lamp 01" by James Ray Cock — https://polyhaven.com/a/modern_ceiling_lamp_01 — CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/) — modified: normalized bottom-centre pivot, gltfpack (meshopt + WebP 1024)',
  noncar_industrial_pendant: '"Hanging Industrial Lamp" by Kuutti Siitonen — https://polyhaven.com/a/hanging_industrial_lamp — CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/) — modified: normalized bottom-centre pivot, gltfpack (meshopt + WebP 1024)',
  noncar_potted_plant_large: '"Potted Plant 01" by Rico Cilliers — https://polyhaven.com/a/potted_plant_01 — CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/) — modified: normalized bottom-centre pivot, gltfpack (meshopt + WebP 1024)',
  noncar_fir_sapling: '"Fir Sapling" by Rob Tuytel, Rico Cilliers — https://polyhaven.com/a/fir_sapling — CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/) — modified: normalized bottom-centre pivot, gltfpack (meshopt + WebP 1024)',
  noncar_boulder: '"Boulder 01" by Rico Cilliers — https://polyhaven.com/a/boulder_01 — CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/) — modified: normalized bottom-centre pivot, gltfpack (meshopt + WebP 1024)',
  noncar_rock_face: '"Rock Face 01" by Dario Barresi — https://polyhaven.com/a/rock_face_01 — CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/) — modified: normalized bottom-centre pivot, gltfpack (meshopt + WebP 1024)',
  noncar_cliff: '"Namaqualand Cliff 01" by Jenelle van Heerden, Rico Cilliers — https://polyhaven.com/a/namaqualand_cliff_01 — CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/) — modified: normalized bottom-centre pivot, gltfpack (meshopt + WebP 1024)',
  noncar_tyre_stack: '"Old Tyre" by MP — https://polyhaven.com/a/old_tyre — CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/) — modified: 4-high stacked derivative (meshopt + WebP 1024)',
};

// ------------------------------------------------------------------ V4.14 서울 빗길 1km 히어로 에셋 (assets/hero_seoul/*.glb)
// Sketchfab CC BY 4.0 16종 — 실제 사용분만. AI 생성 표기 모델(a4ab70d7)과 AI 텍스처·실존 로고 포함 팩(2f603ad8)은 제외.
// 전부 WebP 재인코딩·감면·정면/바닥 정규화 후 사용.
export const HERO_SEOUL_CREDITS = {
  hero_sf_residential: '"Game-Ready Modern residential building" by Amirchyk (@amirchyk) — https://sketchfab.com/3d-models/game-ready-modern-residential-building-0e1e6c6b1f1d4c5f9922aba7548d9e58 — licensed under CC BY 4.0 (http://creativecommons.org/licenses/by/4.0/) — modified: sidewalk/furniture nodes removed, textures resized+WebP, metre-normalised',
  hero_sf_shop1: '"Asian Shop 1" by @abhayexe — https://sketchfab.com/3d-models/asian-shop-1-0e5f7674f7b048ca83f8a61d2857a621 — licensed under CC BY 4.0 (http://creativecommons.org/licenses/by/4.0/) — modified: textures WebP, metre-normalised',
  hero_sf_shop2: '"Asian Shop 2" by @abhayexe — https://sketchfab.com/3d-models/asian-shop-2-395300bda3f44570b270ed59aa319bd3 — licensed under CC BY 4.0 (http://creativecommons.org/licenses/by/4.0/) — modified: textures WebP, metre-normalised',
  hero_sf_shop4: '"Asian Shop 4" by @abhayexe — https://sketchfab.com/3d-models/asian-shop-4-faf3e64f0c1e4d53bf2e513c2113542e — licensed under CC BY 4.0 (http://creativecommons.org/licenses/by/4.0/) — modified: textures WebP, metre-normalised',
  hero_sf_shop6: '"Asian Shop #6" by @carlcapu9 — https://sketchfab.com/3d-models/asian-shop-6-c33a259c256847f185fbb67580966678 — licensed under CC BY 4.0 (http://creativecommons.org/licenses/by/4.0/) — modified: textures WebP, metre-normalised',
  hero_sf_shop11: '"Asian Shop #11" by @carlcapu9 — https://sketchfab.com/3d-models/asian-shop-11-59ab89e8a6784f20a8f561f8804439d5 — licensed under CC BY 4.0 (http://creativecommons.org/licenses/by/4.0/) — modified: textures WebP, metre-normalised',
  hero_sf_koreanshop: '"Korean-Shop (FREE)" by dmitryFAB (@DomitorifaB) — https://sketchfab.com/3d-models/korean-shop-free-4f4e6f79c1644c83a794c99b893d2609 — licensed under CC BY 4.0 (http://creativecommons.org/licenses/by/4.0/) — modified: textures WebP, metre-normalised',
  hero_sf_samhui: '"Samhui Restaurant" by Gwangju Arts & Culture Humanities Story Platform (@gwangju_inmunstory) — https://sketchfab.com/3d-models/samhui-restaurant-d15ee05e77ed42d7bf474097d149f779 — licensed under CC BY 4.0 (http://creativecommons.org/licenses/by/4.0/) — modified: textures WebP, metre-normalised',
  hero_sf_randomstreet: '"Random Street" by 3DLeon (@ShadowRepulser) — https://sketchfab.com/3d-models/random-street-8c449fbacb754d8eab25f5dc855fa173 — licensed under CC BY 4.0 (http://creativecommons.org/licenses/by/4.0/) — modified: textures WebP, metre-normalised',
  hero_sf_skyscraper: '"SKYSCRAPER" by Mitya Petrov (@mitya-petrov) — https://sketchfab.com/3d-models/skyscraper-659d9c8cb53f48e5a779d75ba039e8fb — licensed under CC BY 4.0 (http://creativecommons.org/licenses/by/4.0/) — modified: textures WebP, scaled to ~180 m skyline height',
  hero_sf_subway: '"Subway Entrance  [Street Assets Vol. 01]" by Alt (@whisper.alt) — https://sketchfab.com/3d-models/subway-entrance-street-assets-vol-01-35c02eee93ea4a2f80af8acb84351d8c — licensed under CC BY 4.0 (http://creativecommons.org/licenses/by/4.0/) — modified: ground mesh removed, textures WebP',
  hero_sf_noparking: '"Korean No Parking Sign (한국 주차금지 표지판)" by @jjj0605 — https://sketchfab.com/3d-models/korean-no-parking-sign-d04fccf3cfc844eeb0569030adf2ce2c — licensed under CC BY 4.0 (http://creativecommons.org/licenses/by/4.0/) — modified: textures WebP, rescaled to 0.95 m',
  hero_sf_roadsigns: '"South Korean Road Signs (39 road signs and more)" by Yanis (@notbadworks) — https://sketchfab.com/3d-models/south-korean-road-signs-39-road-signs-and-more-915e0a6b370d40a092bdd72d5e0b449e — licensed under CC BY 4.0 (http://creativecommons.org/licenses/by/4.0/) — modified: 4 signs extracted (speed 60 · crosswalk · stop · yield), textures WebP',
  hero_sf_firehose: '"Fire Hose Cabinet" by @RED2000 — https://sketchfab.com/3d-models/fire-hose-cabinet-befe18817b094900ad2290654f655cb8 — licensed under CC BY 4.0 (http://creativecommons.org/licenses/by/4.0/) — modified: textures WebP, rescaled to 1.32 m',
  hero_sf_tunnelsos: '"Tunnel SOS Signal Light" by Nguyen Kha (@taplinhvip111) — https://sketchfab.com/3d-models/tunnel-sos-signal-light-c2ae552df70b4380847c63061748556c — licensed under CC BY 4.0 (http://creativecommons.org/licenses/by/4.0/) — modified: simplified (118k→22k tri), textures WebP',
  hero_ph_01: '"Street Lamp 01" by Josh Dean — https://polyhaven.com/a/street_lamp_01 — CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/) — modified: simplified, WebP',
  hero_ph_02: '"Street Lamp 02" by Josh Dean — https://polyhaven.com/a/street_lamp_02 — CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/) — modified: simplified, WebP',
  hero_ph_03: '"Exterior Aircon Unit" by Monsta3D — https://polyhaven.com/a/exterior_aircon_unit — CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/) — modified: simplified, WebP',
  hero_ph_04: '"Utility Box 02" by James Ray Cock — https://polyhaven.com/a/utility_box_02 — CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/) — modified: WebP',
  hero_ph_05: '"Utility Box 01" by James Ray Cock — https://polyhaven.com/a/utility_box_01 — CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/) — modified: WebP',
  hero_ph_06: '"Concrete Road Barrier" by Amal Kumar — https://polyhaven.com/a/concrete_road_barrier — CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/) — modified: simplified, WebP',
  hero_ph_07: '"Concrete Road Barrier 02" by Amal Kumar — https://polyhaven.com/a/concrete_road_barrier_02 — CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/) — modified: simplified, WebP',
  hero_ph_08: '"Water Manhole Cover" by Raunox — https://polyhaven.com/a/water_manhole_cover — CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/) — modified: WebP',
  hero_ph_09: '"Security Camera 01" by Alexander Otterbeck, Yann Kervran — https://polyhaven.com/a/security_camera_01 — CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/) — modified: WebP',
  hero_ph_10: '"Metal Trash Can" by GurJas Studios — https://polyhaven.com/a/metal_trash_can — CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/) — modified: simplified, WebP',
  hero_ph_11: '"Korean Public Payphone 01" by UM JOORIN — https://polyhaven.com/a/korean_public_payphone_01 — CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/) — modified: simplified (48k→15k tri), WebP',
  hero_ph_12: '"Old Tyre" by MP — https://polyhaven.com/a/old_tyre — CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/) — modified: WebP',
  hero_ph_13: '"Trashbag" by Benny Weimer — https://polyhaven.com/a/trashbag — CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/) — modified: WebP',
  hero_ph_14: '"Plastic Crate 02" by Fabi_G — https://polyhaven.com/a/plastic_crate_02 — CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/) — modified: WebP',
  hero_ph_15: '"Wet Floor Sign 01" by Fran Calvente — https://polyhaven.com/a/WetFloorSign_01 — CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/) — modified: WebP',
  hero_ph_16: '"Covered Car" by MP — https://polyhaven.com/a/covered_car — CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/) — modified: simplified, WebP',
  hero_ph_17: '"Outdoor Table Chair Set 01" by James Ray Cock — https://polyhaven.com/a/outdoor_table_chair_set_01 — CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/) — modified: WebP',
  hero_ph_18: '"Security Light" by Maximilian Schuster — https://polyhaven.com/a/security_light — CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/) — modified: WebP',
  hero_ph_19: '"Power Box 01" by Rico Cilliers, Yann Kervran — https://polyhaven.com/a/power_box_01 — CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/) — modified: simplified, WebP',
  hero_ph_20: '"Modular Airduct Circular 01" by Riley Queen — https://polyhaven.com/a/modular_airduct_circular_01 — CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/) — modified: 3 pieces extracted (jet-fan housing), simplified, WebP',
  hero_ph_22: '"Modular Electric Cables" by Kuutti Siitonen — https://polyhaven.com/a/modular_electric_cables — CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/) — modified: 2 bridge pieces extracted, simplified, WebP',
};


// ------------------------------------------------------------------ V4.17 전 권역 실사 GLB (assets/v417/*.glb)
// Sketchfab CC BY 4.0 18종 — AI 표기 0 · 게임 추출 0 · 실존 로고 없음 · 전부 정규화(바닥 y=0·중심)·gltfpack meshopt+WebP.
export const V417_CREDITS = {
  v417_chalet_a: '"Alpine Chalet house" by Gerhald (@Gerhald) — https://sketchfab.com/3d-models/alpine-chalet-house-2ac40506a2d74e60be6e9df6657a6367 — CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/) — modified: normalized (bottom-centre origin, metres), textures WebP, meshopt',
  v417_chalet_b: '"Snowy Wooden Hut" by gecko0307 (@gecko0307) — https://sketchfab.com/3d-models/snowy-wooden-hut-857c02ab61834df8a8d125ccce6fec2a — CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/) — modified: normalized, merged by material, textures WebP, meshopt',
  v417_lighthouse_a: '"Lighthouse" by KarlDufresne (@KarlDufresne) — https://sketchfab.com/3d-models/lighthouse-464af883421f4ac68ede2605f4f1407b — CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/) — modified: normalized to 18 m, textures WebP, meshopt',
  v417_lighthouse_b: '"LightHouse" by Shivansh Singh (@ShivanshSingh) — https://sketchfab.com/3d-models/lighthouse-0c58bdf80b5b4f1cb858dd12fad416c3 — CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/) — modified: normalized, textures WebP, meshopt',
  v417_pine: '"Pine tree" by Andriy Shekh (@Andriy Shekh) — https://sketchfab.com/3d-models/pine-tree-e52769d653cd4e52a4acff3041961e65 — CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/) — modified: normalized to 9.5 m, alpha mask, textures WebP, meshopt',
  v417_spruce: '"Spruce Trees" by INT (@INT) — https://sketchfab.com/3d-models/spruce-trees-43b4157fe30245a88e07141ad39bec27 — CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/) — modified: normalized to 8 m, alpha mask, textures WebP, meshopt',
  v417_palm_a: '"Coconut Palm" by evolveduk (@evolveduk) — https://sketchfab.com/3d-models/coconut-palm-26e787f2ff2e4c0fb004c3b0210805a3 — CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/) — modified: normalized to 8.5 m, alpha mask, textures WebP, meshopt',
  v417_palm_b: '"Realistic Palm Tree 4 Free" by Next Spring (@Next Spring) — https://sketchfab.com/3d-models/realistic-palm-tree-4-free-917c18d6b2d04d33950dea6e20bc074f — CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/) — modified: normalized to 12 m, alpha mask, textures WebP, meshopt',
  v417_bed_a: '"Old Double Bed" by lord_hypersonic (@lord_hypersonic) — https://sketchfab.com/3d-models/old-double-bed-4a9aa945299a45af93bae3b1c1ca886c — CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/) — modified: normalized (2.0 m wide), textures WebP, meshopt',
  v417_bed_b: '"Bed 06" by Doaa Sheha (@DoaaSheha) — https://sketchfab.com/3d-models/bed-06-30a491ca2dab4b61adc04bd51d3f45c1 — CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/) — modified: normalized (2.4 m span with nightstands), textures WebP, meshopt',
  v417_kitchen_a: '"Kitchen Counter" by FordVFX (@FordVFX) — https://sketchfab.com/3d-models/kitchen-counter-e46deaab889548948a31e4264de61e5a — CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/) — modified: normalized (2.5 m long), textures WebP, meshopt',
  v417_kitchen_b: '"Kitchen" by AEN (@aenikl) — https://sketchfab.com/3d-models/kitchen-83492c3bf9b5496aa16306098b188a41 — CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/) — modified: normalized (3.3 m wide), merged by material, textures WebP, meshopt',
  v417_kitchen_c: '"Sink in the kitchen island" by giahanphan (@giahanphan) — https://sketchfab.com/3d-models/sink-in-the-kitchen-island-4919e5cad4814cd58693a597e35ca3fb — CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/) — modified: normalized (1.8 m long), textures WebP, meshopt',
  v417_bath_toilet: '"Toilet (game ready)" by Sean Thomas (@foon.) — https://sketchfab.com/3d-models/toilet-game-ready-d314d5882be14bc5b5a3914feff9382c — CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/) — modified: normalized (0.82 m tall), textures WebP, meshopt',
  v417_bath_vanity: '"Sink and vanity" by Timothy Ahene (@timothyahene) — https://sketchfab.com/3d-models/sink-and-vanity-6e20541ed8f543b28d2e71aef79b7b5e — CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/) — modified: normalized, merged by material, textures WebP, meshopt',
  v417_bath_tub: '"Simple Bathtub" by neverfollow81 (@neverfollow81) — https://sketchfab.com/3d-models/simple-bathtub-4f0df513307e4d8b958345570f6cf5b0 — CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/) — modified: normalized (1.7 m), textures WebP, meshopt',
  v417_bath_tub2: '"Bathtub" by 3ddominator (@roughdominator) — https://sketchfab.com/3d-models/bathtub-3350f81025974c53808a2efd2b31d4fd — CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/) — modified: normalized (1.7 m), textures WebP, meshopt',
  v417_bath_set: '"Bathroom Furniture Set - Game Ready" by Melon Polygons (@Melonpolygons) — https://sketchfab.com/3d-models/bathroom-furniture-set-game-ready-0aabe78df5be407ea48e7ed70afd16a0 — CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/) — modified: normalized (2.0 m), textures WebP, meshopt',
};

// ------------------------------------------------------------------ credit string parser
// 지원 형식:
//   CC0  : "\"Ambulance\" by tevy.dev (https://tevy.dev/models/ambulance), CC0 1.0"
//   CC BY: "2016 | Ford Mustang Police Barricade by kevin (ケビン) (@sohyalebret) — https://sketchfab.com/... — CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/) — modified: normalized (...), simplified & compressed ..."
export function parseCredit(credit) {
  const raw = String(credit == null ? '' : credit).trim();
  const isCCBY = /CC BY 4\.0/i.test(raw);
  const isCC0 = /CC0 1\.0/i.test(raw);
  const license = isCCBY ? 'CC BY 4.0' : isCC0 ? 'CC0 1.0' : raw ? 'UNKNOWN' : 'ORIGINAL';
  const licenseUrl = isCCBY ? CC_BY_URL : isCC0 ? CC0_URL : '';

  const urls = raw.match(/https?:\/\/[^\s),]+/g) || [];
  const sourceUrl = urls.find((u) => !/creativecommons\.org/i.test(u)) || '';

  const segments = raw.split(/\s+[—–]\s+/).map((s) => s.trim()).filter(Boolean);
  let head = segments[0] || raw;
  let modifications = '';
  for (let i = 1; i < segments.length; i++) {
    if (/^modified\s*:/i.test(segments[i])) modifications = segments[i].replace(/^modified\s*:\s*/i, '').trim();
  }
  if (!modifications) {
    const mm = raw.match(/modified\s*:\s*(.+)$/i);
    if (mm) modifications = mm[1].trim();
  }

  head = head.replace(/,?\s*CC0 1\.0\s*$/i, '').replace(/,?\s*CC BY 4\.0.*$/i, '').trim();
  const byIdx = head.lastIndexOf(' by ');
  const titleRaw = byIdx >= 0 ? head.slice(0, byIdx).trim() : head;
  const authorRaw = byIdx >= 0 ? head.slice(byIdx + 4).trim() : '';

  const title = titleRaw.replace(/^["“”'‘’]+|["“”'‘’]+$/g, '').trim();
  const titleDisplay = title.replace(/^\d{4}\s*\|\s*/, '').trim();

  const handleMatch = authorRaw.match(/\((@[^)]+)\)/);
  const authorHandle = handleMatch ? handleMatch[1].trim() : '';
  const authorUrlMatch = authorRaw.match(/\((https?:\/\/[^)]+)\)/);
  const authorUrl = authorUrlMatch ? authorUrlMatch[1] : '';
  let author = authorRaw.replace(/\s*\([^)]*\)/g, '').trim();
  author = author.replace(/[,;]+\s*$/, '').trim();

  return {
    raw, title, titleDisplay, author, authorFull: authorRaw, authorHandle, authorUrl, sourceUrl,
    license, licenseUrl, licenseKind: isCCBY ? 'ccby' : isCC0 ? 'cc0' : 'other',
    isCCBY, isCC0, modifications,
  };
}

// CAR_META(35종) + SUPPLEMENTAL_CREDITS(13종) → 48종 크레딧 소스 병합
function collectCreditIds(carMeta, cars, extraCredits) {
  const ids = new Set(Object.keys(carMeta || {}));
  for (const id of Object.keys(extraCredits || {})) ids.add(id);
  if (Array.isArray(cars)) for (const c of cars) if (c && c.id) ids.add(c.id);
  return [...ids];
}

// 전체 요약: { total, ccby, cc0, other, providers: { sketchfab: n, ... } }
export function summarizeCredits(carMeta, cars = null, extraCredits = SUPPLEMENTAL_CREDITS) {
  const meta = carMeta || {};
  const extra = extraCredits || {};
  const out = { total: 0, ccby: 0, cc0: 0, other: 0, providers: {} };
  for (const id of collectCreditIds(meta, cars, extra)) {
    const credit = (meta[id] && meta[id].credit) || extra[id] || '';
    const p = parseCredit(credit);
    out.total++;
    if (p.isCCBY) out.ccby++; else if (p.isCC0) out.cc0++; else out.other++;
    const prov = (meta[id] && meta[id].provider) || (extra[id] ? 'vinish.dev / Ddiaz Design' : 'unknown');
    out.providers[prov] = (out.providers[prov] || 0) + 1;
  }
  return out;
}

// 행 모델 생성(48종): CAR_META + SUPPLEMENTAL_CREDITS + cars 목록의 합집합. CC BY 4.0(표기가 엄격한 라이선스) 먼저, 그 다음 id 순.
export function buildCreditRows(carMeta, cars = null, extraCredits = SUPPLEMENTAL_CREDITS, displayName = null) {
  const meta = carMeta || {};
  const extra = extraCredits || {};
  const nameById = new Map();
  if (Array.isArray(cars)) for (const c of cars) if (c && c.id) nameById.set(c.id, c.name || c.id);
  const rows = collectCreditIds(meta, cars, extra).map((carId) => {
    const m = meta[carId] || {};
    const credit = m.credit || extra[carId] || '';
    const parsed = parseCredit(credit);
    const title = m.title || parsed.titleDisplay || carId;
    // V4.10.1: collapsed row title = the game's virtual brand / prop label; the original title shows only in the
    // expanded attribution detail (CC BY 4.0 still satisfied: title · author · source · license · changes in detail)
    let virtualName = '';
    if (typeof displayName === 'function') { try { virtualName = displayName(carId, parsed) || ''; } catch (e) { virtualName = ''; } }
    return {
      carId,
      name: virtualName || nameById.get(carId) || title,
      title,
      provider: m.provider || (extra[carId] ? 'supplemental' : ''),
      license: m.license || parsed.license,
      parsed,
    };
  });
  rows.sort((a, b) => {
    const la = a.parsed.isCCBY ? 0 : a.parsed.isCC0 ? 1 : 2;
    const lb = b.parsed.isCCBY ? 0 : b.parsed.isCC0 ? 1 : 2;
    if (la !== lb) return la - lb;
    return String(a.carId).localeCompare(String(b.carId));
  });
  return rows;
}

// ------------------------------------------------------------------ styles (injected once via textContent)
const STYLE_ID = 'sd-credits-style';
const CREDITS_CSS = `
.sd-credits-overlay { position: fixed; inset: 0; z-index: 80; display: none; align-items: center; justify-content: center; padding: 18px;
  background: rgba(3, 4, 7, 0.72); -webkit-backdrop-filter: blur(6px); backdrop-filter: blur(6px);
  font-family: var(--sans, "Inter", "Pretendard", "Noto Sans KR", "Apple SD Gothic Neo", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif);
  color: var(--ink, #F1EFEA); font-weight: 500; letter-spacing: -0.01em; text-align: left; }
.sd-credits-overlay.open { display: flex; }
.sd-credits-modal { width: min(720px, 96vw); max-height: min(88vh, 860px); display: flex; flex-direction: column; outline: none;
  background: linear-gradient(180deg, rgba(18, 20, 27, 0.98), rgba(9, 11, 15, 0.98));
  border: 1px solid var(--line, rgba(255, 255, 255, 0.10)); box-shadow: 0 30px 90px rgba(0, 0, 0, 0.62); }
.sd-credits-head { position: relative; padding: 22px 24px 14px; border-bottom: 1px solid var(--line-soft, rgba(255, 255, 255, 0.06)); flex: none; }
.sd-credits-eyebrow { font-size: 9px; letter-spacing: 0.3em; font-weight: 600; color: var(--gold-hi, #E3C98E); text-transform: uppercase; }
.sd-credits-title { margin: 8px 0 0; font-size: 19px; font-weight: 600; letter-spacing: 0.01em; }
.sd-credits-lead { margin: 8px 0 0; padding-right: 42px; font-size: 11.5px; line-height: 1.65; color: var(--muted, rgba(241, 239, 234, 0.55)); }
.sd-credits-close { position: absolute; top: 16px; right: 16px; width: 34px; height: 34px; display: flex; align-items: center; justify-content: center;
  background: rgba(255, 255, 255, 0.03); border: 1px solid var(--line, rgba(255, 255, 255, 0.12)); color: var(--ink, #F1EFEA);
  font-size: 18px; line-height: 1; cursor: pointer; font-family: inherit; }
.sd-credits-close:hover, .sd-credits-close:focus-visible { border-color: var(--gold, #C8A96A); color: var(--gold-hi, #E3C98E); outline: none; }
.sd-credits-notice { flex: none; display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 8px; padding: 14px 24px 4px; }
.sd-credits-card { border: 1px solid var(--line-soft, rgba(255, 255, 255, 0.07)); background: rgba(255, 255, 255, 0.02); padding: 10px 12px; }
.sd-credits-card b { display: block; font-size: 10px; letter-spacing: 0.2em; color: var(--gold-hi, #E3C98E); font-weight: 600; text-transform: uppercase; }
.sd-credits-card.cc0 b { color: var(--teal, #7FC6C0); }
.sd-credits-card p { margin: 6px 0 0; font-size: 10.5px; line-height: 1.6; color: rgba(241, 239, 234, 0.72); }
.sd-credits-card a { color: var(--gold-hi, #E3C98E); text-decoration: none; border-bottom: 1px solid rgba(200, 169, 106, 0.45); }
.sd-credits-card.cc0 a { color: var(--teal, #7FC6C0); border-bottom-color: rgba(127, 198, 192, 0.45); }
.sd-credits-tabs { flex: none; display: flex; align-items: center; gap: 4px; padding: 12px 24px 8px; flex-wrap: wrap; }
.sd-credits-tab { height: 28px; padding: 0 12px; background: rgba(255, 255, 255, 0.03); border: 1px solid var(--line, rgba(255, 255, 255, 0.10));
  color: rgba(241, 239, 234, 0.78); font-family: inherit; font-size: 10px; font-weight: 600; letter-spacing: 0.12em; cursor: pointer; }
.sd-credits-tab.on { background: var(--gold, #C8A96A); border-color: var(--gold, #C8A96A); color: #0B0C0F; }
.sd-credits-count { margin-left: auto; font-size: 9.5px; letter-spacing: 0.16em; color: var(--muted, rgba(241, 239, 234, 0.52)); }
.sd-credits-list { flex: 1 1 auto; min-height: 120px; margin: 0; padding: 2px 24px 14px; list-style: none; overflow-y: auto; scrollbar-width: thin; }
.sd-credits-row { border-bottom: 1px solid var(--line-soft, rgba(255, 255, 255, 0.06)); }
.sd-credits-row[hidden] { display: none; }
.sd-credits-row-btn { display: flex; align-items: center; gap: 10px; width: 100%; padding: 10px 2px; background: none; border: none; color: inherit; font-family: inherit; text-align: left; cursor: pointer; }
.sd-credits-row-btn:hover, .sd-credits-row-btn:focus-visible { background: rgba(255, 255, 255, 0.03); outline: none; }
.sd-credits-badge { flex: none; min-width: 62px; text-align: center; padding: 3px 6px; font-size: 8px; font-weight: 600; letter-spacing: 0.14em; border: 1px solid; }
.sd-credits-badge.ccby { color: var(--gold-hi, #E3C98E); border-color: rgba(200, 169, 106, 0.6); background: rgba(200, 169, 106, 0.08); }
.sd-credits-badge.cc0 { color: var(--teal, #7FC6C0); border-color: rgba(127, 198, 192, 0.5); background: rgba(127, 198, 192, 0.06); }
.sd-credits-badge.other { color: var(--muted, rgba(241, 239, 234, 0.55)); border-color: rgba(255, 255, 255, 0.2); }
.sd-credits-row-main { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.sd-credits-row-main b { font-size: 12.5px; font-weight: 600; letter-spacing: 0.01em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.sd-credits-row-main span { font-size: 10.5px; color: var(--muted, rgba(241, 239, 234, 0.55)); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.sd-credits-chev { flex: none; width: 18px; text-align: center; font-size: 12px; color: var(--muted, rgba(241, 239, 234, 0.55)); transition: transform 0.15s; }
.sd-credits-row.open .sd-credits-chev { transform: rotate(180deg); color: var(--gold-hi, #E3C98E); }
.sd-credits-detail { display: grid; grid-template-columns: 78px 1fr; gap: 5px 12px; padding: 2px 2px 12px 2px; font-size: 11px; line-height: 1.55; }
.sd-credits-detail[hidden] { display: none; }
.sd-credits-detail dt { color: var(--muted, rgba(241, 239, 234, 0.52)); font-size: 9px; letter-spacing: 0.18em; font-weight: 600; padding-top: 2px; }
.sd-credits-detail dd { margin: 0; color: rgba(241, 239, 234, 0.88); overflow-wrap: anywhere; }
.sd-credits-detail a { color: var(--gold-hi, #E3C98E); text-decoration: none; border-bottom: 1px solid rgba(200, 169, 106, 0.45); }
.sd-credits-mods { color: rgba(241, 239, 234, 0.66); }
.sd-credits-attribution { font-size: 10px; line-height: 1.55; color: rgba(241, 239, 234, 0.6); }
.sd-credits-copy { grid-column: 1 / -1; justify-self: start; margin-top: 4px; height: 28px; padding: 0 12px; background: rgba(255, 255, 255, 0.03);
  border: 1px solid var(--line, rgba(255, 255, 255, 0.12)); color: var(--ink, #F1EFEA); font-family: inherit; font-size: 10px; font-weight: 600; letter-spacing: 0.14em; cursor: pointer; }
.sd-credits-copy:hover, .sd-credits-copy:focus-visible { border-color: var(--gold, #C8A96A); color: var(--gold-hi, #E3C98E); outline: none; }
.sd-credits-foot { flex: none; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 6px 14px; padding: 10px 24px;
  border-top: 1px solid var(--line-soft, rgba(255, 255, 255, 0.06)); font-size: 9px; letter-spacing: 0.14em; color: var(--muted, rgba(241, 239, 234, 0.52)); }
.sd-credits-foot a { color: var(--gold-hi, #E3C98E); text-decoration: none; border-bottom: 1px solid rgba(200, 169, 106, 0.45); }
.sd-credits-empty { padding: 24px 0; text-align: center; font-size: 11px; color: var(--muted, rgba(241, 239, 234, 0.52)); }
@media (max-width: 560px) {
  .sd-credits-overlay { padding: 0; align-items: stretch; }
  .sd-credits-modal { width: 100vw; max-height: 100vh; height: 100%; border-left: none; border-right: none; }
  .sd-credits-head, .sd-credits-tabs, .sd-credits-foot { padding-left: 16px; padding-right: 16px; }
  .sd-credits-notice { padding-left: 16px; padding-right: 16px; }
  .sd-credits-list { padding-left: 16px; padding-right: 16px; }
}
`;

export function injectCreditsStyles(doc) {
  const d = doc || (typeof document !== 'undefined' ? document : null);
  if (!d) return null;
  const old = d.getElementById(STYLE_ID);
  if (old) return old;
  const style = d.createElement('style');
  style.id = STYLE_ID;
  style.textContent = CREDITS_CSS;
  (d.head || d.documentElement).appendChild(style);
  return style;
}

// 작은 DOM 헬퍼 (textContent 만 사용)
function el(doc, tag, className, text) {
  const n = doc.createElement(tag);
  if (className) n.className = className;
  if (text !== undefined && text !== null) n.textContent = String(text);
  return n;
}
function link(doc, href, text) {
  const a = doc.createElement('a');
  a.href = href;
  a.textContent = text;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  return a;
}

// ------------------------------------------------------------------ modal component
// options: { carMeta (필수), cars (선택: CARS 배열 — 한국어 차명 표시), mount (기본 body), title, version, onOpen, onClose }
export function createCreditsModal(options = {}) {
  const doc = options.document || (typeof document !== 'undefined' ? document : null);
  if (!doc) throw new Error('createCreditsModal: document is required');
  if (!options.carMeta || typeof options.carMeta !== 'object') throw new Error('createCreditsModal: options.carMeta is required');
  injectCreditsStyles(doc);

  let carMeta = options.carMeta;
  let cars = options.cars || null;
  let extraCredits = options.extraCredits === undefined ? SUPPLEMENTAL_CREDITS : (options.extraCredits || {});
  let rows = buildCreditRows(carMeta, cars, extraCredits, options.displayName);
  let summary = summarizeCredits(carMeta, cars, extraCredits);
  let filter = 'all';
  let opened = false;
  let lastFocus = null;
  const rowNodes = new Map();
  const tabButtons = new Map();

  // ---- overlay / modal skeleton
  const overlay = el(doc, 'div', 'sd-credits-overlay');
  overlay.setAttribute('data-sd-credits', '1');
  const modal = el(doc, 'div', 'sd-credits-modal');
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-labelledby', 'sd-credits-title');
  modal.setAttribute('tabindex', '-1');
  overlay.appendChild(modal);

  // header
  const head = el(doc, 'header', 'sd-credits-head');
  head.appendChild(el(doc, 'div', 'sd-credits-eyebrow', 'SNOW DRIFT 3D · LICENSE & CREDITS'));
  const titleEl = el(doc, 'h2', 'sd-credits-title', options.title || '라이선스 및 크레딧');
  titleEl.id = 'sd-credits-title';
  head.appendChild(titleEl);
  head.appendChild(el(doc, 'p', 'sd-credits-lead',
    '이 게임의 3D 차량·비차량(가구 · 거리 · 자연) 에셋은 원작자가 CC BY 4.0 또는 CC0 1.0 으로 공개한 모델을 사용합니다. CC BY 4.0 에셋은 원 제목 · 작가 · 출처 · 라이선스 링크와 수정 사실을 함께 표기합니다.'));
  const closeBtn = el(doc, 'button', 'sd-credits-close', '×');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', '라이선스 및 크레딧 닫기');
  head.appendChild(closeBtn);
  modal.appendChild(head);

  // notice cards
  const notice = el(doc, 'section', 'sd-credits-notice');

  const cardBy = el(doc, 'div', 'sd-credits-card ccby');
  cardBy.appendChild(el(doc, 'b', null, 'CC BY 4.0 — 출처 표시'));
  const pBy = el(doc, 'p', null, '원작자 표기 · 출처 링크 · 라이선스 링크 · 수정 여부를 표시해야 하는 라이선스입니다. 아래 목록의 각 모델은 gltfpack(meshopt + WebP)로 정규화·경량화되었습니다. ');
  pBy.appendChild(link(doc, CC_BY_URL, 'CC BY 4.0 전문'));
  cardBy.appendChild(pBy);
  notice.appendChild(cardBy);

  const card0 = el(doc, 'div', 'sd-credits-card cc0');
  card0.appendChild(el(doc, 'b', null, 'CC0 1.0 — 퍼블릭 도메인'));
  const p0 = el(doc, 'p', null, '저작권자가 권리를 포기해 자유롭게 사용할 수 있는 에셋입니다. 원작자와 출처를 함께 표기합니다. ');
  p0.appendChild(link(doc, CC0_URL, 'CC0 1.0 전문'));
  card0.appendChild(p0);
  notice.appendChild(card0);

  const cardMap = el(doc, 'div', 'sd-credits-card');
  cardMap.appendChild(el(doc, 'b', null, '지도 데이터 · DEM — 서울 잠실 1:1 실제 지도 (V4.22)'));
  const pMap = el(doc, 'p', null, '서울 잠실 3×3 km 실제 지도 모드의 도로·건물·수계·랜드마크 데이터는 © OpenStreetMap contributors (ODbL 1.0, 2027-01-02 스냅샷) 를, 고도(DEM)는 AWS Open Data Terrain Tiles (Mapzen/Tilezen Terrarium z15) 를 사용합니다. 좌표계는 EPSG:5179(KGD2002 / Unified CS) 기준 1:1 실측입니다. ');
  pMap.appendChild(link(doc, 'https://www.openstreetmap.org/copyright', 'OpenStreetMap 저작권 (ODbL)'));
  pMap.appendChild(el(doc, 'span', null, ' · '));
  pMap.appendChild(link(doc, 'https://registry.opendata.aws/terrain-tiles/', 'Terrain Tiles (AWS Open Data)'));
  cardMap.appendChild(pMap);
  notice.appendChild(cardMap);

  const cardBrand = el(doc, 'div', 'sd-credits-card');
  cardBrand.appendChild(el(doc, 'b', null, '가상 브랜드 고지'));
  cardBrand.appendChild(el(doc, 'p', null,
    '차량의 브랜드명과 엠블럼(KORSEN · MARVELLA · VALENTE · AEROX · IRONCREST · VALKEN · APEXON · VANGUARD)은 본 게임이 독자적으로 창작한 가상 브랜드이며 실제 제조사·상표와 무관합니다. 라이선스 표기의 원 제목·작가명은 원작자 표기를 위한 것입니다.'));
  notice.appendChild(cardBrand);
  modal.appendChild(notice);

  // tabs
  const tabs = el(doc, 'div', 'sd-credits-tabs');
  tabs.setAttribute('role', 'tablist');
  const tabDefs = [
    { id: 'all', label: '전체' },
    { id: 'ccby', label: 'CC BY 4.0' },
    { id: 'cc0', label: 'CC0 1.0' },
  ];
  for (const t of tabDefs) {
    const b = el(doc, 'button', 'sd-credits-tab', t.label);
    b.type = 'button';
    b.setAttribute('role', 'tab');
    b.dataset.filter = t.id;
    b.addEventListener('click', () => setFilter(t.id));
    tabs.appendChild(b);
    tabButtons.set(t.id, b);
  }
  const countEl = el(doc, 'span', 'sd-credits-count');
  tabs.appendChild(countEl);
  modal.appendChild(tabs);

  // list
  const list = el(doc, 'ul', 'sd-credits-list');
  list.setAttribute('aria-label', '3D 에셋 크레딧 목록');
  modal.appendChild(list);

  // footer
  const foot = el(doc, 'footer', 'sd-credits-foot');
  foot.appendChild(el(doc, 'span', null, options.version || 'SNOW DRIFT 3D · V4.1.5'));
  const footLink = link(doc, CC_BY_URL, 'creativecommons.org/licenses/by/4.0');
  foot.appendChild(footLink);
  const footCount = el(doc, 'span', null, '3D ASSETS LICENSED CC BY 4.0 / CC0');
  foot.appendChild(footCount);
  modal.appendChild(foot);

  // ---- row construction
  function buildRows() {
    while (list.firstChild) list.removeChild(list.firstChild);
    rowNodes.clear();
    for (const row of rows) {
      const li = el(doc, 'li', 'sd-credits-row');
      li.dataset.car = row.carId;
      li.dataset.license = row.parsed.licenseKind;

      const btn = el(doc, 'button', 'sd-credits-row-btn');
      btn.type = 'button';
      btn.setAttribute('aria-expanded', 'false');
      const badge = el(doc, 'span', 'sd-credits-badge ' + row.parsed.licenseKind, row.parsed.license);
      btn.appendChild(badge);
      const main = el(doc, 'span', 'sd-credits-row-main');
      main.appendChild(el(doc, 'b', null, row.name));
      // collapsed row: author only (the original model title stays inside the expanded attribution detail)
      const sub = row.parsed.author
        ? `${row.parsed.author}${row.parsed.authorHandle ? ' · ' + row.parsed.authorHandle : ''}`
        : row.parsed.license;
      main.appendChild(el(doc, 'span', null, sub));
      btn.appendChild(main);
      btn.appendChild(el(doc, 'span', 'sd-credits-chev', '▾'));
      li.appendChild(btn);

      const detail = el(doc, 'dl', 'sd-credits-detail');
      detail.hidden = true;
      detail.appendChild(el(doc, 'dt', null, '원 제목'));
      detail.appendChild(el(doc, 'dd', null, row.parsed.title || row.title));
      detail.appendChild(el(doc, 'dt', null, '작가'));
      const authorText = row.parsed.author + (row.parsed.authorHandle ? ` ${row.parsed.authorHandle}` : '');
      detail.appendChild(el(doc, 'dd', null, authorText || '—'));
      detail.appendChild(el(doc, 'dt', null, '출처'));
      const ddSrc = el(doc, 'dd');
      if (row.parsed.sourceUrl) ddSrc.appendChild(link(doc, row.parsed.sourceUrl, row.parsed.sourceUrl));
      else ddSrc.textContent = '—';
      detail.appendChild(ddSrc);
      detail.appendChild(el(doc, 'dt', null, '라이선스'));
      const ddLic = el(doc, 'dd');
      if (row.parsed.licenseUrl) ddLic.appendChild(link(doc, row.parsed.licenseUrl, row.parsed.license));
      else ddLic.textContent = row.parsed.license;
      detail.appendChild(ddLic);
      if (row.parsed.modifications) {
        detail.appendChild(el(doc, 'dt', null, '수정 사항'));
        detail.appendChild(el(doc, 'dd', 'sd-credits-mods', row.parsed.modifications));
      }
      detail.appendChild(el(doc, 'dt', null, 'attribution'));
      detail.appendChild(el(doc, 'dd', 'sd-credits-attribution', row.parsed.raw));
      const copyBtn = el(doc, 'button', 'sd-credits-copy', '크레딧 원문 복사');
      copyBtn.type = 'button';
      copyBtn.addEventListener('click', (ev) => { ev.stopPropagation(); copyCredit(row, copyBtn); });
      detail.appendChild(copyBtn);
      li.appendChild(detail);

      btn.addEventListener('click', () => toggleRow(row.carId));
      list.appendChild(li);
      rowNodes.set(row.carId, { li, btn, detail, row, copyBtn });
    }
    applyFilter();
  }

  function applyFilter() {
    let shown = 0;
    for (const { li, row } of rowNodes.values()) {
      const show = filter === 'all' || row.parsed.licenseKind === filter;
      li.hidden = !show;
      if (show) shown++;
    }
    for (const [id, b] of tabButtons) {
      b.classList.toggle('on', id === filter);
      b.setAttribute('aria-selected', id === filter ? 'true' : 'false');
    }
    for (const t of tabDefs) {
      const b = tabButtons.get(t.id);
      b.textContent = t.id === 'all' ? `전체 ${summary.total}` : t.id === 'ccby' ? `CC BY 4.0 ${summary.ccby}` : `CC0 1.0 ${summary.cc0}`;
    }
    countEl.textContent = `${shown} / ${summary.total} MODELS`;
    footCount.textContent = `${summary.total} ASSETS (${summary.ccby} CC BY 4.0 · ${summary.cc0} CC0 1.0) · 3D ASSETS LICENSED CC BY 4.0 / CC0`;
    let empty = list.querySelector('.sd-credits-empty');
    if (shown === 0) {
      if (!empty) { empty = el(doc, 'li', 'sd-credits-empty', '해당 라이선스의 에셋이 없습니다.'); list.appendChild(empty); }
    } else if (empty) empty.remove();
  }

  function setFilter(id) {
    filter = id === 'ccby' || id === 'cc0' ? id : 'all';
    applyFilter();
    return filter;
  }

  function toggleRow(carId, force) {
    const n = rowNodes.get(carId);
    if (!n) return;
    const open = force === undefined ? n.detail.hidden : !!force;
    n.detail.hidden = !open;
    n.btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    n.li.classList.toggle('open', open);
  }

  function copyCredit(row, btn) {
    const text = row.parsed.raw;
    const done = (ok) => {
      if (!btn) return;
      btn.textContent = ok ? '복사됨' : '복사 실패 — 길게 눌러 선택하세요';
      clearTimeout(btn._sdCopyTimer);
      btn._sdCopyTimer = setTimeout(() => { btn.textContent = '크레딧 원문 복사'; }, 1600);
    };
    const clip = typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText;
    if (clip) {
      navigator.clipboard.writeText(text).then(() => done(true)).catch(() => done(fallbackCopy(text)));
    } else done(fallbackCopy(text));
  }
  function fallbackCopy(text) {
    try {
      const ta = doc.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      doc.body.appendChild(ta);
      ta.select();
      const ok = doc.execCommand && doc.execCommand('copy');
      doc.body.removeChild(ta);
      return !!ok;
    } catch (e) { return false; }
  }

  // ---- keyboard: ESC to close + Tab focus trap
  function onKeyDown(ev) {
    if (!opened) return;
    if (ev.key === 'Escape') { ev.preventDefault(); close(); return; }
    if (ev.key === 'Tab') {
      const focusables = Array.from(modal.querySelectorAll('button, a[href]')).filter((n) => n.offsetParent !== null && !n.closest('[hidden]'));
      if (focusables.length === 0) return;
      const first = focusables[0], last = focusables[focusables.length - 1];
      if (ev.shiftKey && doc.activeElement === first) { ev.preventDefault(); last.focus(); }
      else if (!ev.shiftKey && doc.activeElement === last) { ev.preventDefault(); first.focus(); }
    }
  }
  function onOverlayClick(ev) { if (ev.target === overlay) close(); }
  closeBtn.addEventListener('click', () => close());
  overlay.addEventListener('click', onOverlayClick);
  modal.addEventListener('click', (ev) => ev.stopPropagation());
  doc.addEventListener('keydown', onKeyDown);

  const host = options.mount || doc.body;
  host.appendChild(overlay);
  buildRows();

  // ---- controller
  const controller = {
    element: overlay,
    modal,
    get isOpen() { return opened; },
    get filter() { return filter; },
    get summary() { return summary; },
    rows,
    open,
    close,
    toggle() { if (opened) close(); else open(); },
    setFilter,
    toggleRow,
    refresh(nextMeta, nextCars) {
      if (nextMeta) carMeta = nextMeta;
      if (nextCars) cars = nextCars;
      rows = buildCreditRows(carMeta, cars, extraCredits, options.displayName);
      summary = summarizeCredits(carMeta, cars, extraCredits);
      controller.rows = rows;
      buildRows();
      return rows.length;
    },
    destroy() {
      close();
      doc.removeEventListener('keydown', onKeyDown);
      if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
    },
  };

  function open() {
    if (opened) return controller;
    opened = true;
    lastFocus = doc.activeElement;
    overlay.classList.add('open');
    overlay.setAttribute('aria-hidden', 'false');
    try { closeBtn.focus(); } catch (e) { /* noop */ }
    if (typeof options.onOpen === 'function') options.onOpen(controller);
    return controller;
  }
  function close() {
    if (!opened) return controller;
    opened = false;
    overlay.classList.remove('open');
    overlay.setAttribute('aria-hidden', 'true');
    if (lastFocus && typeof lastFocus.focus === 'function') { try { lastFocus.focus(); } catch (e) { /* noop */ } }
    lastFocus = null;
    if (typeof options.onClose === 'function') options.onClose(controller);
    return controller;
  }

  overlay.setAttribute('aria-hidden', 'true');
  return controller;
}

// 간편 함수: 문서당 싱글턴 모달을 만들어 열기
const _singletons = new WeakMap();
export function openCreditsModal(options = {}) {
  const doc = options.document || (typeof document !== 'undefined' ? document : null);
  if (!doc) throw new Error('openCreditsModal: document is required');
  let ctrl = _singletons.get(doc);
  if (ctrl && options.carMeta) {
    ctrl.refresh(options.carMeta, options.cars);
  } else if (!ctrl) {
    ctrl = createCreditsModal(options);
    _singletons.set(doc, ctrl);
  }
  return ctrl.open();
}
