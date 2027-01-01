# snow-drift-3d V4.20.0 배포 안내 (V4.19 눈 검수 데칼 폴리시 · Capacitor 8 네이티브 Android 스캐폴드 · 에셋 분할 스트리밍 어댑터)

**V4.20.0 (2027-01-02)** — `snow-drift-3d` 브랜치 전용, `main` 무변경. 웹 빌드는 정적 그대로(런타임 외부 에셋 0) + `mobile/` 네이티브 프로젝트·워크플로 추가.
- **노면 해저드 데칼 폴리시 (`src/surface_physics.js` · `src/main.js`)**: V4.19의 단색 0.9 알파 검은 타원 → 256² CanvasTexture 방사형 알파(중심 0.58 → r0.88 0.07 → r1 0.00) 3종 InstancedMesh. 물웅덩이 `v419SurfaceDecals`(짙은 회청색 rgb(20,34,50) + 하늘 반사 셰인·글린트 2) · 슬러시 `v419SurfaceDecalsSlush`(탁한 회백색 rgb(168,178,188) α0.66 + 입자 1,700·끌림 자국 30) · 블랙아이스 `v419SurfaceDecalsIce`(청빛 rgb(118,186,250) α0.46 + 대각 광택 5줄·기포 90). `SF.decalAlphaAt(id, r)` 순수 함수.
- **Capacitor 8.7.2 Android (`mobile/`)**: `com.snowdrift3d.app` · `SNOW DRIFT 3D` · `versionName 4.20.0`/`versionCode 42000` · minSdk 24 · compile/target **36** · AGP 8.13.0 · Gradle 8.14.3 · 세로 고정·몰입 전체화면·`FLAG_KEEP_SCREEN_ON` · 권한 `INTERNET` 하나 · 골드 엠블럼 아이콘/스플래시 · `www/`는 `mobile/tools/sync_www.py` 생성(gitignore).
- **에셋 분할 스트리밍 (`assets/asset_packs.json` · `src/asset_loader.js`)**: core 137.0 MB(ready) + HD 9팩(planned: city_seoul_hd · coast_alpine_hd · cars_hd_sport/sedan/suv/classic/special/common · exhaust_lossless). `assetUrl()` 6개 로더 배선 — 웹은 입력 그대로(부팅 147회 해석·0회 치환 → errors 0), 네이티브는 설치 팩만 `/packs/<pack>/<rel>`(PAD) 또는 `https://cdn…/packs/<pack>@1/<rel>`(R2)로 치환, 미설치면 코어 1K 폴백. `__game.v4200.assetLoader`.
- **CI**: 워크플로 원본 `games/snow-drift-3d/mobile/ci/github-workflows-android-build.yml` — `workflow_dispatch` + `snow-drift-3d` 경로 필터 push · debug APK 상시 · 서명 AAB/APK는 Secrets 4종 있을 때 · `aapt2`/`apksigner`/AAB 검증 내장. **⚠ 활성화 1회 수동**: 이 GitHub 연결에 `workflows` 권한이 없어 루트 `.github/workflows/android-build.yml` 푸시가 거부됨 → GitHub 웹에서 해당 경로로 새 파일을 만들어 `mobile/ci/github-workflows-android-build.yml` 내용을 붙여넣으면 끝(`docs/ANDROID_BUILD_GUIDE.md` §3-0).
- **실측**: 로컬에서 debug APK **121,676,218 B** (targetSdk 36 · INTERNET만 · apksigner v2 ✓ · zipalign ✓ · 내부 `assets/public/*` md5 = 소스) · 미서명 release AAB **118,390,241 B** · unsigned release APK 118,573,864 B. 빌드된 APK: `/workspace/downloads/snowdrift3d-v4.20.0-debug.apk`.
- **검증**: `tools/capture_v420.py` (puddle · snow · mobile · verify) + `tools/check_v420.py` **30/30** — errors 0 · warnings 0 · NaN 0 · 코인 0 · clipped 0 · overlaps [] · 모바일 390×844 점유율 17.13%/15.03%. 스크린샷 `shots/v420_puddle_soft_fix.png` · `v420_alpine_ice_slush_fix.png` · `v420_mobile_portrait.png`(작업 저장소).
- **문서**: `docs/ANDROID_BUILD_GUIDE.md`($25 Play 등록~IARC·데이터 보안·12명×14일 체크리스트) · `mobile/README.md` · README V4.20 · ROADMAP V4.20 · ASSETS_LICENSE §37 · PRIVACY_POLICY §7.

# snow-drift-3d V4.18.0 배포 안내 (미니멀 HUD 리디자인 · 시네마틱 색보정 · 도심 다양화/드로우콜 절감 · 실녹음 배기음 전 52종)

**V4.18.0 (2027-01-02)** — `snow-drift-3d` 브랜치 전용, `main` 무변경. 정적 빌드(신규 외부 에셋 0).
- **미니멀 다크 글라스 HUD**: 좌상단 스크림 368×258→252×136·플랫 클러스터(속도 58px·2px 게이지), 원형 레이더 176→118px, 코스 배너(`#v411Route`) 3초 `intro` 확장 후 자동 슬림 배지(240×38), 페달·핸들 반투명 알루미늄/카본(데스크톱 138px·페달 58×92/116), 1인칭(`body.cam-cockpit`) 저투명 미니 HUD, 모바일 390×844 재배치, 타이틀·상점·모달 타이포/간격 정리(기존 ID·훅 보존).
  - 점유율 실측(HUD on/off 픽셀 diff): 서울 야간 3인칭 18.34%→8.40%, DB11 1인칭 5.58%, 알파인 낮 9.82%, 모바일 26.21%→15.04%. 전부 `clipped 0 · overlaps []`.
- **시네마틱 라이팅/색보정**: `post.js` 노출 1.14→1.02 · 낮 블룸 문턱/강도 완화 · S커브 0.20→0.34 · 비네트 강화. 낮 프리셋(알파인) 과노출 완화(장면 평균 0.808→0.734, std 0.198→0.220), 노을·야간 대비 강화(히어로 포스트 S커브 0.20→0.27).
- **도심 다양화·경량화 (`world_kit.js`)**: 담미안경(`korean_shop`) 25%→10%, 실체 건물(`samhui_restaurant`·`random_street`) 비중 확대 + `asian_shop_2/6/11` 추가·회전 지터, 뒤편 중층 3동·원경 블록 2동, 뾰족한 옛 `skyscraper` 비히어로 퇴출. 활성 ±2청크 창을 템플릿·재질당 InstancedMesh 1개로 병합(키트 버킷 125→29). 드로우콜: 25,200 808→562 · 26,400 777→732 · 27,500 957→698 · 29,500 891→648.
- **`rgs_bus` 1인칭**: eye [−0.45,1.44,−5.26] · pitch −0.29 (상단 보드 가림 완화).
- **배기음**: `muted.io` CC0 실녹음 레이어 52/52 매핑 — 50종 실녹음(12계열), EV 2종은 합성 인버터 유지.
- **검증 도구**: `tools/capture_v418.py` (seoul · cockpit · alpine · mobile · title_shop · citystats · audio · bus). 콘솔 errors 0 · NaN 0 · 코인 0.

# snow-drift-3d V4.13.1 배포 안내 (도심 드로우콜 다이어트 2,684 → 492 · 정적 배치·네온 아틀라스·신호등 인스턴스·원거리 컬링 + 소나무 수관 보강 — 정적 빌드)

**V4.13.1 (2027-01-01)** — 정적 배포 폴더(`games/snow-drift-3d/`) 기준 갱신 요약 (75 MB · 신규 에셋 0):
- **드로우콜**: 도심 s 24,200 1280×720 HIGH 트래픽 0 기준 V4.12 2,684 → **492 calls (−81.7%)** · tris 1.41M → 0.87M · geo 886 → 385 (s 15,000 598 → 317 · s 18,880 1,173 → 1,062). `world.batchStats`: 도심 청크 6회 빌드 3,201메시 → 142 배치 · civic 426부품 → 79 배치.
- **변경 파일**: `src/world.js`(batchStaticGroup · 네온 아틀라스 2048×1024 · 신호등 InstancedMesh(instanceColor) · civic featureCounts/signY/dealerGeom · 흰색 도로 마킹 단일 InstancedMesh · farCull) · `src/car.js`(911 정적 바디 배치, PBR↔toy 스왑 유지) · `src/main.js`(v410 시설·카밋·전광판 farCull 등록) · `src/npc.js`(상주 NPC 70 m) · `src/properties.js`(청크 ±1) · `src/config.js`(`GAME_VERSION '4.13.1'`) · `index.html`(title·legal-foot) · `README.md` · `ASSETS_LICENSE.md §30`.
- **시각**: 아틀라스 간판 UV(flipY 보정) · 소나무 하단 5단 카드 +3 비대칭 보강 · 건물·도로·마킹·civic·911 외관 회귀 0(스샷 육안 검수).
- **검증**: V4.13.1 7/7 · V4.12 7/7 · V4.11 9/9 · V4.10.2 3/3 · V4.10.1 10/10 · V4.10 11/11 · V4.6 18/18 · V4.4 27/27 · V4.3 17/17 · V4.1 17/17 · V3.6 28/28 · V3.5 21/21 · V3.1 22/22 · V4.9 10/10 · V4.7 12/12 · V4.1.5 14/14 · errors 0 · warnings 0.
- **스크린샷**: `shots/v4131_seoul_drawcall_after.png` · `v4131_alpine_pine_fuller.png` · `v4131_coastal_sunset.png` · `v4131_mobile_portrait.png` (저장소 소스 트리 `games/snow-drift-3d/shots/`).
- 검증: `cd games/snow-drift-3d && python3 tools/functest.py` (V4.13.1 블록 포함) · 프로브 `python3 tools/probe_v413_drawcalls.py after` · 스크린샷 `python3 tools/capture_v4131.py seoul alpine coast mobile`.

---

# snow-drift-3d V4.12 배포 안내 (실사 식생·암석 1K PBR·the_sky_is_on_fire HDRI 스카이 + V4.11 빗줄기/물광 폴리시 — 정적 빌드)

**V4.12 (2027-01-01)** — 정적 배포 폴더(`games/snow-drift-3d/`) 기준 갱신 요약 (74 MB):
- **실사 식생**: 해안 야자 = 곡선 프론드 리본(51정점 16분할 V-폴드) + 핀네이트 야자잎 512×1024(Canvas) 16장/그루 + 잎자국 줄기 텍스처 · 알파인 = 전나무 768px 카드(`fir_tree_01` 2K 크롭) + 소나무 512px 카드(`pine_tree_01`) 혼합 숲 · 도심 가로수 = `jacaranda_tree` 깃꼴 잎 카드 11장/그루(InstancedMesh 2변형) · 수피 `pine_tree_01_bark`.
- **1K PBR 7세트** (`assets/gfx_v412/`, Poly Haven CC0, 6.3 MB): rock_face_03 · seaside_rock · rock_wall_02 · aerial_rocks_02 · asphalt_04 · concrete_layers_02 · concrete_wall_007 (ARM `channel=0`·선형, 알베도 sRGB). `assets/gfx_v411/` 512 콘크리트 2세트 제거(asphalt_02 1K·shanghai_bund HDRI는 유지).
- **HDRI**: `the_sky_is_on_fire_1k.hdr`(1.49 MB) 추가 — 해안 노을·일몰 프리셋 하늘돔(하부 지면 마스킹) + 환경맵(`envMaps.golden`). envMaps 6키·assets.hdri 5키.
- **파사드**: 12×8 bay/floor 커튼월 + 내부 코브라이트·블라인드·실루엣(점등률 21.9~29.2%).
- **V4.11 폴리시**: 빗줄기 LineSegments 2400세그(가는 사선 스트릭) · 젖은 노면 `nFlat` 법선 플래튼 + 러프니스 하한(0.20/0.26) + normalScale 0.55 → 스페큘러 노이즈 제거.
- **검증**: V4.12 7/7 · V4.11 9/9 · V4.10.2 3/3 · V4.10.1 10/10 · V4.10 11/11 · V4.6 18/18 · V4.4 27/27 · V4.3 17/17 · V4.5 24/27(기존 단독 아티팩트 3) · V3.1 22/22 · V3.3 16/18(기존 단독 아티팩트 1 + V4.11 칩 5개로 기대값 동기화) · errors 0 warnings 0.
- **스크린샷**: `shots/v412_coastal_sunset_palms.png` · `v412_seoul_rain_polished.png` · `v412_tunnel_polished.png` · `v412_alpine_forest_pbr.png` · `v412_mobile_portrait.png`.
- 검증: `cd games/snow-drift-3d && python3 tools/functest.py` (V4.12 블록 포함) · 스크린샷 `python3 tools/capture_v412.py all`.

---

# snow-drift-3d V4.11 배포 안내 (서울 야간 빗길 고가도로 — 젖은 노면 반사·암행순찰차·미니멀 루트 맵·영화급 라이팅 + CC0 1K PBR/HDRI)

**V4.11 (2027-01-01)** — V4.10.2(`43f1d04`) 위 프리셋·비주얼·서스펜스 업데이트. 신규 소스 1개 `src/v411_seoul.js` · 신규 에셋 `assets/gfx_v411/` (Poly Haven CC0 1.0 3.0 MB: `asphalt_02` 1K diff/nor_gl/arm · `concrete_layers_02` 512 ×3 · `concrete_wall_007` 512 ×3 · `shanghai_bund_1k.hdr`) · 수정 `index.html` · `src/config.js` · `src/world.js` · `src/post.js` · `src/main.js` · `src/car.js` · `src/assets.js` · `README.md` · `ASSETS_LICENSE.md` §28. 하네스 `tools/functest.py` V4.11 블록 · `tools/capture_v411.py`(작업 저장소). `snow-drift-3d` 브랜치 전용, `main` 무변경.
- **① 프리셋 `서울 야간 빗길 (내부순환로풍)`** — 날씨 모드 `seoul_rain`(`WEATHER_VIS.seoul_rain = rain 1.28 · wet 1.34 · seoul:true`). 진입 시 자동 밤 + 서울 구간(s 23,860 도심) 이동, 이탈 시 이전 시간대 복원·오버레이 페이드아웃. 구간: 고속 진입 [14,400–16,000] · 터널 [12,000–14,400] · 도심 고가 [23,600–30,000].
- **② 고가도로 디테일** — 200 m 스트림 세그먼트(전방 800 m/후방 400 m): 우측 콘크리트 방음벽(`concrete_wall_007` + ARM), 좌측 콘크리트 기단 + 아크릴 방음판 + 금속 포스트, 44 m 간격 나트륨 가로등(HDR 헤드·글로우 포인트·노면 광풀·엣지 램프), 400 m 간격 한국어 도로 안내 표지판, 실제 나트륨 포인트 라이트 2개(최근접 등 추종), 터널 천장등 글로우 + 터널 안 빗줄기 차단.
- **③ 젖은 노면 반사** — `asphalt_02` 1K PBR(ARM 3역할) + `uSeoul` 셰이더(기저 wet 0.72 + 웅덩이 확장 · 빗물 리플 · 반사 4-tap 수직 스트릭 블러 · 반사 ×1.72 · 야간 확산광 ×0.76) · 스트릭 InstancedMesh 1개(최대 84) · 앞차 테일램프 발광 Points 1개(최대 64점) · 타이어 물보라 파티클.
- **④ 암행순찰차** — 일반 세단 위장 순항(LED off) → 120 km/h+ 1초 또는 근접 칼치기(플레이어 충돌 반폭 + 0.85 m, 80 km/h+, 상대 4 m/s+) → 청·적 LED 교대 점등 + 경광등 라이트 + 사이렌 + `addWanted(1, '암행순찰차 · …')` → V4.4 추격 · V4.10.2 원화 벌금(`벌금 30만 원`). 배너 `암행순찰차 발각!`(5초) → 컴팩트 칩, 수배 해제 후 순항 복귀(18초 쿨다운).
- **⑤ 루트 맵·트래픽·칼치기** — 상단 중앙 30.0 km 순환로 SVG(`서울 순환도로` · `30.0 km · 서울 도심 한 바퀴` · 구간명 · 주행 km · 위치 점 4 Hz), 모바일 좌측 지갑 아래·배너 42% 로 겹침 0. 트래픽 풀 18대/프리셋 목표 16대 · 칼치기 콤보 ×1~×5(5,000~25,000 원 · `gainCoins(…, 'bonus')`).
- **⑥ 라이팅** — `post.js` `uNight`(블룸 임계값 1.05→0.82 · 게인 0.30→0.52 · 와이드 헤일로 · 노출 ×1.06 · 쿨/웜 그레이딩 · 비네트), 환경맵 `envMaps.seoul`(`shanghai_bund` 1K HDRI, 하늘돔은 기존 캔버스 야경). env maps 4→5개(테스트 갱신).
- **⑦ 회귀 방지 수정** — `car.js` `mergeStaticMeshes` 가 KHR_mesh_quantization(Uint16) 버텍스를 Float32 로 디퀀타이즈 후 행렬 적용 — V4.10.1 이후 트래픽 차체가 깨진 검은 삼각형으로 보이던 잠복 버그 해결.
- **⑧ 버전** — `GAME_VERSION '4.11.0'` · `<title> SNOW DRIFT 3D — V4.11.0` · 푸터 상수 연동.
- **검증** — **V4.11 9/9 · errors 0 · warnings 0**(프리셋 · 이탈 복원/기존 야간비 · 오버레이+CC0 에셋 · draw call 델타 +140/+137(686/1,126 vs 546/989) · 암행순찰차 과속 발각 · 근접 칼치기 발각·복귀 · 칼치기 콤보 ×2 15,000 원 · 터널 · 모바일 390×844 겹침 0). 회귀(섹션 단독): V4.10.2 3/3 · V4.10.1 10/10 · V4.10 11/11 · V4.6 18/18 · V4.4 27/27 · V4.3 17/17 · V4.5 24/27(기존과 동일한 단독 슬라이스 아티팩트 3건).
- **스크린샷** — `v411_seoul_rain_night.png` · `v411_undercover_police.png` · `v411_tunnel_night.png` · `v411_mobile_rain_night.png` (작업 저장소 `shots/`, `tools/capture_v411.py`, `snowdrift.local` 프로덕션 등가 호스트).
- **한계** — 루트는 가상 30 km 순환로(실제 지형 아님) · 콘크리트 512 px(1K 스테이징은 tmp에 보존) · HDRI 환경맵 전용 · 헤드리스 SwiftShader에서 무거운 섹션 연속 실행 시 ~60–90초 부근 WebGL 컨텍스트 손실(섹션 단독은 0 errors, 실기기 확인 권장) · 암행순찰차는 기존 트래픽 세단 GLB 재사용.
- **배포 절차** — `snow-drift-3d` 브랜치 clone 에 `games/snow-drift-3d/` 런타임 파일(index.html · src/*.js · vendor · assets(`*_staging` 제외, `assets/gfx_v411/` 포함) · docs · README.md · ASSETS_LICENSE.md · .nojekyll) 복사 → 커밋·푸시 → GitHub Pages 재빌드 → `HTTP 200` + `md5` 일치 확인. `main` 무변경.

---

# snow-drift-3d V4.10.2 배포 안내 (한국 원화(원) 경제 리뉴얼 — 전 게임 가격·보상·지갑 원 표기 · formatKRW · 구 세이브 1회성 ×10,000 마이그레이션)

**V4.10.2 (2027-01-01)** — V4.10.1(`d0ed1af`) 위 경제 표기 개편 · **신규 외부 에셋 0 · 신규 소스 `src/currency.js` 1개**(수정 `index.html` · `src/main.js` · `src/billing.js` · `src/config.js` · `src/shopdata.js` · `src/tuning_profiles.js` · `src/luxury_assets.js` · `src/ownership_v49.js` · `src/underground_v410.js` · `src/plate_auction.js` · `src/carwash_dyno.js` · `src/guerrilla_event.js` · `src/used_market.js` · `src/leaderboard.js` · `src/fuel_tires.js` · `src/rest_stop.js` · `src/pursuit_system.js` · `src/season_physics.js` · `src/world30_layout.js` · `src/camping_interior.js` · `src/v46_life.js` · `src/properties.js` · `src/breakdown.js` · `src/npc.js` · `src/v420_ui.js` · `src/job_mechanics.js` · `docs/PRIVACY_POLICY.md` · `README.md`; 하네스 `tools/functest.py` · `tools/capture_v4102.py`). `snow-drift-3d` 브랜치 전용, `main` 무변경.
- **① 원화 포매터** — `src/currency.js`: `formatKRW(n, {short})` · `formatKRWShort(n)` · 별칭 `formatWon` · `formatWonShort` · `legacyCoinsToWon(n)`(=×10,000). 100,000원 미만 정확 표기(`3,500원` · `10,000원`), 이상 `10만 원` · `35만 원` · `125만 원` · `1,500만 원` · `2억 2,000만 원` · `25억 원` · `129억 7,400만 4,331원`; short `0` · `35만` · `1,500만` · `2.2억` · `25억`; `NaN`/`Infinity`/`-Infinity`/`'abc'`/`null`/`undefined` → `0원`(short `0`), 음수 `-35만 원`.
- **② 전 경제 원 단위 통일** — `save.coins` 가 원 단위. 새 세이브 시작 1,500만 원 + 스탬프 300만 원 = HUD `1,800만 원`. 상점 차량·파츠·팩, 튜닝 프로파일, 세차·급유·타이어, 부동산(스튜디오 1,000만~1,490만 · 주택 3,490만~5,580만 · 아파트 1억 2,250만~1억 3,220만 · 펜트하우스 1억 7,190만~1억 8,350만), 상업 빌딩(카페 2,400만 · 마트 3,600만 · 세차 5,800만 · 호텔 1억 2,000만), 요트 25억 · 헬기 48억 · 한정판 슈퍼카 6억 5,000만~42억 · 아일랜드 80억 · 프랜차이즈(도심 6,000만/해안 4,200만/인제 8,000만, 분당 170만/34만/68만, 업그레이드 4,500만·9,000만/3,200만·6,400만/6,000만·1억 2,000만), 전광판(30분 2,400만 · 24시간 1억 2,000만), 번호판 경매(시작가 1,200만 · 900만 등), 게릴라 이벤트, 중고 시장, 직업 보너스·거리 수입(1 km = 1만 원), NPC 보상, 암시장 아이템 3,800만~6,500만 · 밀수 보상 1,800만/3,200만/5,000만(벌금 500만/800만/1,200만, 타임아웃 절반 최소 100만) · 해커 아지트 수배 삭제 2,000만 · 카메라 무력화 2,500만 · 챕샵 부품 460만/580만/700만 · Stage 3 5,500만~7,500만 · 금고 6,000만(경보 1회 −800만, 발각 벌금 800만) · 압류 보증금 1,200만(발각 벌금 400만) · 현상금 1,500만/2,400만/1,800만/3,000만. 벌금 별당 300만 · 카메라 과속 100만 · 견인 300만 · 정비 20만 · NPC 정비 6만 · 커피 +3만.
- **③ 구 세이브 1회성 마이그레이션** — `billing.js` `migrateLegacyKrw` · `migrateSave`: `raw.krwMigrated !== true` 일 때만 `coins · price · cost · fee · total · spent · earned · paid · reward · fines · unclaimed · amount · startPrice · buyNow · bidStep · topBid · soldPrice · refund · payout · value · best · distCoins · driftCoins · jobCoins · stampCoins · styleCost · dyeCost` 를 재귀 ×10,000 후 `krwMigrated: true` 기록. 새 세이브는 기본값 `krwMigrated: true`. 두 번째 로드부터 값 불변.
- **④ 가상 재화 고지** — `#legalModal` 이용약관 2항 · 개인정보처리방침 7항 · `docs/PRIVACY_POLICY.md` 2항에 "게임 내 원화(원) 표시는 실제 화폐가 아닌 가상 재화이며, 현금 환전·출금·환불은 불가능합니다." 명시.
- **⑤ 모바일 390×844** — 원 표기로 길어진 지갑 알약이 레이더와 겹치던 문제 수정: `@media (max-width: 760px) #radarWrap { transition: none; }` → 레이더 즉시 104 px(지갑 rect y 27~39 · 레이더 y 60~164, 클리핑 0).
- **⑥ 버전** — `GAME_VERSION '4.10.2'` · `<title> SNOW DRIFT 3D — V4.10.2`.
- **검증** — **V4.10.2 3/3**(formatKRW 단위 · DOM `'코인'` 0건/`'NaN'` 0건 + 약관·방침 문구 · 구 세이브 ×10,000 후 재로드 불변) · 회귀 V4.10 **11/11** · V4.10.1 **10/10** · V4.9 **10/10** · V4.8 **10/10** · V4.7 **12/12** · V4.6 **18/18** · V4.4 **27/27** · V4.3 **17/17** · V4.2.0 **8/8** · V4.1.5 **17/17** · V4.1.4 **8/8** · V3.6 **28/28** · V3.5 **21/21** · 각 errors 0 · warnings 0. (V4.5 24/27 · V4.5.1 10/11 · V4.1.2 28/29 단독 슬라이스는 GLB 로딩 메시 수/차량 복귀 타이밍 아티팩트.)
- **프로덕션 실측** (`tools/capture_v4102.py`, `snowdrift.local` 호스트 = 프로덕션 등가): HUD `1,800만 원` · 상점 지갑 `1,800만 원 · 젬 1` · 모바일 상점 패널 390×844 전체 폭·클리핑 0 · 상점/자산 패널/본문 `'코인'` 0건 · `'NaN'` 0건 · 콘솔 errors 0 · warnings 0.
- **스크린샷** — (작업 저장소 `shots/`) `v4102_mobile_shop_krw.png`(390×844) · `v4102_desktop_hud_krw.png`(1280×800) · `v4102_luxury_krw.png`(1280×800, 프롬프트 `E 선셋 마리나 · 요트 25억 원`).
- **한계** — 원 표시는 가상 재화(약관·방침 명시) · 마이그레이션은 숫자 키 재귀 스케일(현 스키마 전부 화폐 필드) · V4.1 단독 슬라이스 헤드리스 크래시(기존 특성).
- **배포 절차** — `snow-drift-3d` 브랜치 clone 에 `games/snow-drift-3d/` 런타임 파일(index.html · src/*.js · vendor · assets · README.md · ASSETS_LICENSE.md · docs/PRIVACY_POLICY.md · .nojekyll) 복사 → 커밋·푸시 → GitHub Pages 재빌드 → `HTTP 200` + md5 일치 확인.

# snow-drift-3d V4.10.1 배포 안내 (출시 전 TOP 5 수정 패스 — 센테나리오 1인칭 실내 복구 · 실차 상표 제거 · 프롬프트 중복 제거 · 가상 브랜드 UI · 개발자 표면 분리 + 개인정보/약관 · 모바일 UX · Draw Call 경량화)

**V4.10.1 (2027-01-01)** — V4.10(`795e07d`) 위 품질 패스 · **신규 외부 에셋 0 · 신규 소스 0**(수정 `index.html` · `src/main.js` · `src/car.js` · `src/car_meta.js` · `src/config.js` · `src/credits_view.js` · `src/world.js` · `src/properties.js` · `src/shopdata.js` · `src/luxury_assets.js` · `README.md` · 신규 `docs/PRIVACY_POLICY.md` · 작업 저장소 `tools/functest.py` V4.10.1 블록 · `tools/capture_v4101.py`). `main` 무변경 · `snow-drift-3d` 브랜치 전용.
- **① 센테나리오(VALENTE V-10 Fiamma) 1인칭 실내뷰 복구 + 로고 제거** — eye `[-0.35, 1.28, -0.38]`(대시 디스플레이 mesh_18 1 cm 뒤 → 황소 로고가 화면을 덮음) → **`[-0.35, 1.47, 0.40]` · pitch `-0.05`** · `cockpitHideNodes: [mesh_59]`(앞유리/루프 판, 기존 mesh_62/65 는 차체 셸이라 제거) · `cockpitClearMats: [material_31]` · 로고 메시(`LOGO`/`Steering_Wheel_Logo`/`material_0`) 1인칭·외관 모두 은닉 · `Material.003`/`Material.010` 맵 제거 · `ambientDrop` 0.55. 4광선 fwd/±10° clear · down 0.85 m.
- **② 911 1인칭** — 하단 순빨강 풋웰 박스 2개 삭제 · LED 스트립 ×0.28 · 캐빈 포인트 라이트 cockpit 전용 ×0.26 (추격 V3.6 1.1→2.6 불변).
- **③ 프롬프트 `E  E —` 중복 제거** — `v48PromptLabel` · `v49VehiclePromptTick` 접두 `'E — '` 삭제, `<b>E</b>` 1개만.
- **④ 가상 브랜드 UI** — config 6종(`KORSEN K-9 Sturm` · `IRONCREST IC-4 Dustrunner` · `AEROX AX-1 Slipstream` · `IRONCREST IC-8 Warden` · `MARVELLA M-8 Lampo` · `VALENTE V-10 Fiamma`) · `shopdata.js` 슈퍼카 팩 · `luxury_assets.js` 한정판 `baseCarName` · DYNO 제목 `getBrandInfo(id).fullName` · 크레딧 모달 행 제목 가상명 + 원작 제목/`attribution` 은 펼침 상세만 · 푸터 `SNOW DRIFT 3D · V4.10.1`(`config.js` `GAME_VERSION` 상수) · `<title>SNOW DRIFT 3D — V4.10.1</title>`.
- **⑤ 개발자 표면 프로덕션 분리 + 개인정보/약관** — `DEV = localhost/127.0.0.1/::1 || ?dev=1`. 프로덕션: `?autorun` 무시 · 테스트모드 저장값 무시·삭제 · `테스트 모드 (개발자용)` 메뉴 행 DOM 제거 · `window.__game.testMode/debugGrantAll/gainCoins/gainDiamonds/resetSave` = `undefined` · `setTestMode` 거부. 메뉴 하단 `개인정보처리방침` · `이용약관` 모달(`#legalModal`) + `docs/PRIVACY_POLICY.md`(IARC 체크리스트 · 문의처는 배포 전 기재).
- **⑥ 모바일 UX** — `word-break: keep-all` · 휴대폰 패널 `100vw`(좌측 23 px 틈 제거) · HUD `AREA/ODO` 간격 30 px · 라벨/그림자 보강 · pier 단색 청록 박스 → `선착장 · SNOW DRIFT 3D · SUNSET MARINA PIER` 캔버스 사인(`pierSign`).
- **⑦ Draw Call 경량화** — 트래픽 차량 머티리얼 버킷 병합(차량당 57~59 → 14~18메시, `mergeStaticMeshes` 정점 색 · 인덱스 보존) · 집 외관 병합(청크당 29 → 7~8메시) · 그림자 맵 프레임당 1회(`shadowMap.autoUpdate=false`) · 반사 카메라 `far` 320 m · 압류장 그림자 제외 → **실측 1,349 → 709**(1280×800 HIGH 5청크 s 420 911 + 8 트래픽; 트래픽 0대 445).
- **검증** — V4.10.1 10/10 · V4.10 11/11 · V4.9 10/10 · V4.8 10/10 · V4.4 27/27 · V4.3 17/17(48종 1인칭 시야) · V4.1.5 17/17 · V4.2.0 8/8 · V3.6/V4.0 28/28 · V3.1 22/22 · 각 errors 0 · warnings 0. 프로덕션 등가 호스트 캡처에서 `dev=false` · 치트 5종 `undefined` · 테스트모드 행 없음 확인.
- **스크린샷** — (작업 저장소 `shots/`, `tools/capture_v4101.py`) `v4101_cockpit_centenario.png` · `v4101_cockpit_911.png` · `v4101_marina_prompt_billboard.png` · `v4101_credits_brands.png` · `v4101_mobile_shop_menu.png` · `v4101_mobile_menu.png` · `v4101_hud_himalaya.png`.
- **한계** — 911 실내 원본 붉은 가죽 텍스처는 완전 중성화 안 됨(ambient ×0.26 로 완화) · 트래픽 실내 텍스처 단순화 · 반사 320 m 컷 · 그림자 1프레임 지연 · IARC 설문 제출 · 개인정보 문의처 기재 필요 · 전체 `functest.py` 단일 실행은 셸 300 s 제한으로 섹션 슬라이스 검증.
- **배포 절차** — `snow-drift-3d` 브랜치 clone 에 `games/snow-drift-3d/` 런타임 파일(index.html · src/*.js · vendor · assets(`*_staging` 제외) · README.md · ASSETS_LICENSE.md · docs/PRIVACY_POLICY.md · .nojekyll) 복사 → 커밋·푸시 → GitHub Pages 재빌드 → `HTTP 200` + `<title>SNOW DRIFT 3D — V4.10.1</title>` + `md5` 일치 확인. `main` 브랜치 무변경.
- **개발자 옵션(문서용)** — 로컬 개발/하네스: `http://127.0.0.1:8149/index.html` (localhost = DEV) 또는 원격에서 `?dev=1` · `?dev=1&autorun=1`(테스트 모드 · 치트 API · 자동 시작). 프로덕션 URL 에서는 `?autorun=1` 만으로는 아무 것도 열리지 않으며 `?dev=1` 을 붙여야 개발자 표면이 켜짐(일반 플레이어 화면엔 0 노출).

---

# snow-drift-3d V4.10 배포 안내 (언더그라운드·암시장 — 플레이스토어 안전 픽션: 비밀 부두 암시장 · 극비 화물 운송 · 해커 아지트 · 챕샵/심야 폐공장 Stage 3 · 지하 금고 레이저 잠입 · 압류 보관소 · 로컬 정보상)

**V4.10 (2027-01-01)** — V4.9 대비 신규 소스 1개 `src/underground_v410.js`(순수 로직: 아이템·노선·챕샵·Stage 3·금고 게이트·현상금·배치 감사), 수정 `index.html`(V4.10 패널·프롬프트·HUD·CSS·메뉴 `UNDERGROUND · 암시장` 버튼) · `src/main.js`(V4.10 블록: 3D 건물 5곳 + 해커/챕샵/금고 챔버/압류 야드 + 잠입 런타임 + CC0 캐릭터 3인칭 · V4.8 `assetsBreakdown` 연동) · `src/billing.js`(`save.v410` 기본값·마이그레이션) · `src/luxury_assets.js`(`hiddenParts` 합산) · `src/world.js`(압류장 평탄 패드) · `README.md` · `ASSETS_LICENSE.md` §27 · `tools/functest.py` V4.10 블록 · `tools/capture_v410.py`. 신규 외부 에셋 0(금고 잠입 캐릭터만 기존 V4.5.1 CC0 재사용). `main` 브랜치 무변경 · `snow-drift-3d` 브랜치 전용.
- **① 비밀 부두 암시장** — 노을 해안 s 17,360 · 바다 쪽 lat +19.65 · 목조 부두 데크(판자 11·파일 14·난간 포스트 21·등 8) 위 컨테이너 4동·키오스크·네온 간판 `HIDDEN DOCK`·발광 진열대 4 (177메시) — 히든 아이템 4종: 부스트 오버드라이브 니트로 6,500(니트로 ×1.45 → 실측 ×1.347) · 스텔스 머플러 4,800(감지 40→24 m) · 임시 위장 플레이트 3,800(수배 추격 텀 22→13.2초) · 경찰 무전 도청기 5,200(검문소/단속 카메라 레이다·HUD 마커 + 남은 거리).
- **② 극비 화물 운송 3노선** — 부두→도심(300초·1,800·벌금 500) · 도심→인제(360초·3,200·800) · 부두→인제(600초·5,000·1,200) · 적재 내구도(충돌 −14%·카메라 −25%·검문소 −14%·수배 −12%/★) · 0% 또는 2★ 이상 단속 시 압류 · 시간 초과 절반 벌금 · HUD(노선·남은 거리·제한 시간·내구도 바).
- **③ 해커·브로커 아지트** (도심 s 28,140) — 수배 기록 삭제 2,000 · 단속 카메라 90초 무력화 2,500(실제 단속 정지) · 번호판 스왑 + 3초 긴급 위장 도색(가짜 번호판 3 × 도장 3 · 수배 −1★ · 차량 3D 번호판/도색 실제 교체 · 복원).
- **④ 챕샵 3곳 + 심야 폐공장 Stage 3** — 방치차 3대(460/580/700 · 2.4초 견인 회수 · 300초 쿨다운 · 현금화) · 폐공장(도심 s 24,940 · 밤에만) 히든 파츠 4종(6,000/7,500/5,500/6,500) → 중량 결합 실제 물리(4종 장착 911 최고속 ×1.0664 · 가속 ×1.1451 · 그립 ×1.0908 · 제동 ×1.1402).
- **⑤ 지하 금고 3D 레이저 잠입** (도심 s 28,700 · 6,000 − 경보 800/회 · 180초 쿨다운) — 캔버스 텍스처 챔버(브러시드 스틸·콘크리트·천공 천장·볼트 얼굴) · 리브 7·덕트/케이블·다운라이트 4·회전 경고 비컨 · 방출기 하우징 10쌍 · 얇은 레이저 5줄(코어 r 0.02 + Additive 글로우 r 0.085) · 원형 스틸 뱅크 볼트 도어(볼트 10·핸들 휠·상태 LED·힌지) · 금괴 팔레트 3(금괴 18)·보안 케이스 2 · **CC0 V4.5.1 실사 캐릭터 3인칭 잠입**(run/walk/walk_back/strafe/idle · FK 웅크림 · 발바닥 실측 접지 오차 0 · 오버숄더 카메라 3.25 m) · 24초 탈출.
- **⑥ 경찰 압류 보관소** (도심 s 26,980) — 압류 차 실제 격납(탑승 거부) · 보증금 1,200 또는 30초 잠입(회전 탐조등 2기 콘 감지 55/s 상승·30/s 감소 · 발각 −400 + 5초 쿨다운 · 3.3 m 접근 시 회수 + 자동 탑승).
- **⑦ 정보상·블랙리스트(로컬 AI 라이벌 · 오프라인 정직 라벨)** — AI 타깃 4명 실제 3D 추격(1,500~3,000 · 90초 · 9 m 1.2초 유지 검거 · 쿨다운 180/30초).
- **⑧ V4.8 총자산 연동** — `hiddenParts`(Stage 3 지불가 25,500 + 히든 아이템 20,300 = 45,800) 차량 버킷 합산 → 멤버십·티어·리더보드 반영(V4.8/V4.9 합산식 불변).
- **⑨ 눈 검수 수정 4건** — 챕샵 카드 `s NaN` → 실제 좌표(`s 24,620 · s 25,800 · s 26,880`) + NaN 회귀 체크 · 암시장 절벽→바다 부두 이전(지형 가림 0) · 금고 잠입 씬 전면 업그레이드 · 프롬프트 `E — E —` 중복 제거.
- **검증** — V4.10 단독 11/11 · V4.9 회귀 10/10 · V4.8 회귀 10/10 · errors 0 · warnings 0 · 서버 단위 테스트 174/174(변경 없음).
- **스크린샷** — (작업 저장소 `shots/`, `tools/capture_v410.py all`) `v410_black_market.png` · `v410_smuggling_scanner.png` · `v410_launder_tuning.png` · `v410_vault_laser.png`.
- **한계** — 전부 절차 지오메트리/캔버스 텍스처(신규 외부 에셋 0 · CC0 캐릭터만 기존 재사용) · 정보상·현상금은 로컬 AI 라이벌뿐(다른 플레이어·가짜 온라인 없음) · 멀티 협동 장물·호송 트럭 습격 및 위조 신분증·통행증 브로커 미구현(로드맵 후보) · 숙임 포즈는 본 FK(보행 중 깊이 −0.20 m · 정지 −0.75 m) · 카메라 무력화는 `world.speedCameras` 단속에만 적용 · Play 스토어 IARC 등급 신고는 출시 전 필요 · 서버 멀티 미배포.
- **배포 절차** — `snow-drift-3d` 브랜치 fresh clone(`--depth 1`) → `games/snow-drift-3d/`에 런타임 파일(index.html · src/*.js · vendor · assets(`*_staging` 제외) · README.md · ASSETS_LICENSE.md · .nojekyll) 복사 → 커밋·푸시 → GitHub Pages 재빌드 → `HTTP 200` + `<title>SNOW DRIFT 3D — V4.10</title>` + `md5` 일치 확인. `main` 브랜치 무변경.

---

# snow-drift-3d V4.9 배포 안내 (오너십·랜드마크 과시 — 프라이빗 아일랜드 별장 · 커스텀 브랜드 창업·튜닝샵 프랜차이즈 · 도심 대형 LED 전광판 임대 + V4.8 눈 검수 수정 2건)

**V4.9 (2027-01-01)** — 배포 게임 폴더 64 MB · 180파일 (V4.8 대비 신규 소스 1개 `src/ownership_v49.js`, 수정 `index.html`(V4.9 패널·프롬프트·아일랜드 HUD·CSS·메뉴 버튼) · `src/main.js`(V4.9 블록 + V4.8 요트 곡면 선체·배지 폭 수정) · `src/luxury_assets.js`(`assetsBreakdown` island·brand·billboard 합산) · `src/world.js`(해수면 반사 9탭 블러) · `src/billing.js`(`save.v49` 기본값·마이그레이션) · `README.md` · `ROADMAP_V4.md` · `ASSETS_LICENSE.md` §26 · `tools/functest.py` V4.9 블록 · `tools/capture_v49.py`)
- **① 프라이빗 아일랜드 별장 `AURORA CAY`** — 노을 해안 외해 s 22,400 · lat 104 · 절차 395메시 · **45,000코인** 인수 · **요트 선착장 접안 / 헬기 H 패드 착륙으로만 입장**(차량 진입 시 안내 프롬프트 + `land_blocked`) · 4뷰(도착·거실·침실·인피니티 풀) · 조명 무드 3종(낮/노을/파티) · `R` 휴식(정비·연료·수배 해제·시간 +0.25) · `save.v49.island` 영속.
- **② 커스텀 브랜드 창업 + 튜닝샵 프랜차이즈 3지점** — 이름 2~14자·욕설 필터·색상 8·엠블럼 6 → 캔버스 로고(차량 도어 데칼 2면 · 지점 간판 1024×256 · 파일론) · 도심 6,000(52/96/170)·해안 4,200(34/62/110)·인제 패독 8,000(68/122/210) · 업글 2단계 · 60초 주기 매출 · 수령/자동/12시간 상한 · 인제는 서킷 전용 표시 · `save.v49.brand` 영속.
- **③ 도심 대형 LED 전광판 3곳** — 타워 월(s 28,540) · 스카이 게이트(고가 · s 27,300) · 시티 파일론(s 29,100) · 유휴 `AD SPACE · LED 광고판 임대` · 단기 30분 2,400 / 장기 24h 12,000 · 내 이름·차/시리얼·크루 태그·한 줄 문구·브랜드 로고 실시간 캔버스 송출 + 스크롤 티커(0.12초 리드로) · 만료 자동 복귀 · `save.v49.billboard` 영속.
- **④ V4.8 총자산 연동** — `assetsBreakdown()`에 `island`·`brand`·`billboard` 실시간 합산 → 멤버십 카드·티어·`asset_report` 그대로 반영.
- **⑤ V4.8 눈 검수 수정 2건** — 3D 시리얼 배지 `AURORA V12 · #001/100`(이름 폭 자동 맞춤 · 간격 38 px, 겹침 0) · 요트 26-스테이션 곡면 선체 + 부트 스트라이프·러버레일·두꺼운 티크 수영 플랫폼·브래킷·스트럿·사다리 · 해수면 반사 9탭 블러(`uReflTexel`).
- **검증** — V4.9 단독 10/10 · V4.8 회귀 10/10 · V4.7 회귀 12/12 · V4.8→V4.9 연속 20/20 · errors 0 · warnings 0 · 서버 단위 174/174.
- **스크린샷** — (작업 저장소 `shots/`) `v49_private_island.png` · `v49_brand_franchise.png` · `v49_billboard_ad.png` · `v49_v48_polish.png`.
- **한계** — 전부 절차 지오메트리/캔버스 텍스처(신규 외부 에셋 0) · 섬은 요트 접안·헬기 착륙 상태에서만 입장 · 브랜드 욕설 필터는 내장 목록 · 프랜차이즈 매출 오프라인 12 h 상한 · 전광판 문구 항목별 12~40자·마크업 제거 · 섬·브랜드·전광판 상태는 내 저장 기준(멀티 동기 없음, 총자산만 `asset_report`) · 별장 실내는 방문 카메라 뷰(자유 보행 없음) · 인제 패독 지점은 서킷 진입 시에만 표시.
- **배포 절차** — `snow-drift-3d` 브랜치 fresh clone → `games/snow-drift-3d/`에 런타임 파일(index.html · src/*.js · vendor · assets(`*_staging` 제외) · README.md · ASSETS_LICENSE.md · .nojekyll) 복사 → 커밋·푸시 → GitHub Pages 재빌드 → `HTTP 200` + `<title>SNOW DRIFT 3D — V4.9</title>` + `md5` 일치 확인. `main` 브랜치 무변경.

---

# snow-drift-3d V4.8 배포 안내 (하이엔드 자산·럭셔리 소비 — 상업 빌딩 인수 · 해안 요트 · 헬기 비행 · 한정판 슈퍼카 경매 #001/100 · 억만장자 리더보드 + V4.7 눈 검수 수정 1건)

**V4.8 (2027-01-01)** — 배포 게임 폴더 64 MB · 180파일 (V4.7 대비 신규 소스 1개 `src/luxury_assets.js`, 수정 `src/main.js` · `src/building_interiors.js` · `src/world.js` · `src/billing.js` · `src/mp_client.js`(=`server/client_protocol.js`) · `src/mp_ui.js` · `index.html` · `README.md` · `ASSETS_LICENSE.md` · 서버 `server/src/protocol.js` · `room_core.js` · `client_protocol.js` · `tests/v48_protocol.test.mjs`; 신규 외부 에셋 0 — 전부 절차 지오메트리 + CanvasTexture). `main` 브랜치 무변경 · `snow-drift-3d` 브랜치 전용.
- **① 상업 빌딩 4곳 인수 & 패시브 수익** (`src/luxury_assets.js` `COMMERCIAL_DEFS` / `placeV48`) — 도심 OBB 감사(roadOk 5/5 · overlaps 0 · minGap 24.8 m): 카페 아틀리에(cafe · 2,400코인 · 36/분) · 나이트 마트 24(mart 신규 3D 실내: 곤돌라 3열 + 상품 108 + 음료 냉장고 · 3,600 · 58/분) · 스파 클린 세차 체인(garage · 5,800 · 98/분) · 오로라 그랜드 호텔(public · 12,000 · 215/분). 4곳 모두 실제 입장 가능한 3D 실내 + 리셉션 상호작용 → 경영 패널 · 60초 주기 매출 적립(누적 수익 · 회수율 · 회수까지 남은 분) · `[수령]`/`[자동 적립]`/`[매각]`(70% 환급 + 미수령 일괄) · 오프라인 12시간 상한 · `save.v48.commercial` 영속 + 부팅 시 폐점 시간 정산.
- **② 해안 선착장 + 62 ft 요트 `SUNSET 62`** — 노을 해안 s 19,000 마리나(아치 · `선셋 마리나` 캔버스 발광 간판 · 볼라드 10 · 가로등 12 · 키오스크 · 급유 독 · 44메시) + 요트 68메시(선체 · 살롱 유리 · 플라이브리지 · 레이더 돔 · 마스트 · 네임플레이트 · 항법등 · 웨이크) 실제 바다 정박 · 18,000코인 인수 · `E` 승선 → 데크 투어(19 m 궤도 · 26초) ↔ 수상 조종(W/S 스로틀 45 km/h · A/D 조향 · 얕은 바다 lat 15.5 · 항로 경계 클램프) · 하선 기록(항해 m · 최고 km/h · 횟수) 영속.
- **③ 도심 헬리패드 + `AEROX X1` 헬리콥터** — 24 m 패드(`H` 데칼 · 주변등 12 · 풍향계 · 운항 키오스크 · 충돌체) + 헬기 29메시(4블레이드 로터 + 블러 디스크 · 테일로터 · 스키드 · 비콘) · 32,000코인 · 로터 스풀업 1.6초 후 이륙 · 상승 6.5 m/s(최대 150 m) · 하강 5.2 m/s · 호버 · A/D 선회 · ↑/↓ 전진/후진(최대 97 km/h) · 착륙 후 `E` 하기 → 차량 소환 · 비행 기록(횟수 · 최고 고도 · 최고 속도 · 착륙) 영속 · 온스크린 HUD 버튼.
- **④ 한정판 슈퍼카 3종 × 시리얼 #001~#100** — MARVELLA AURORA V12(supercar · 9,800) · AEROX ONYX RS(lamborghini_centenario · 14,800) · KORSEN PHOENIX GT(ferrari_288_gto · 19,800) · 시리얼 프리미엄(#001 3.0× · #002~010 1.6× · #011~050 1.2× · #051~100 1.0×) · 10분 슬롯 결정적 하우스 경매(입찰 → 180초 정산 · 즉시구매 1.35× · 재입찰 차단) + 시리얼 지정 직접 구매 · 차고 실편입(베이스 차량 해금) · 한정 도장/골드 림·캘리퍼 · `v48SerialBadge` 3D 시리얼 배지(512×128 캔버스 `#001/100`) + HUD `#001 / 100 · 톱 3 한정` · V4.6 세차 오염 레이어 위에도 유지 · `save.v48.limited` 영속.
- **⑤ 억만장자 리더보드 & SILVER → GOLD → BLACK 멤버십 카드** — 총자산 = 현금 + 보유 차량 + 부동산 + 상업 빌딩 + 한정판 + 요트 + 헬기(실시간 · 구성 내역) · 60,000 GOLD · 200,000 BLACK 자동 승급 · DOM 카드 `#v48Card`(등급 클래스 · 총자산 · 카드번호 · 진행 바) · 오프라인 `로컬 기록 — 오프라인 (다른 플레이어 없음 · 가짜 순위 없음)` 1행 · 온라인 `asset_report { total, tier }` → `asset_board`(같은 방 실제 플레이어만 · 1초 레이트리밋 · 상한 48 · disconnect 제거 · welcome에 보드 포함) · `save.v48.board` 영속.
- **⑥ V4.7 눈 검수 수정** — 희귀 번호판 1004/0404 카드 `시작가 NaN코인` → `p.basePrice`로 `시작가 1,200코인` · `시작가 900코인` (+ V4.7 하네스 회귀 체크 1줄).
- **검증** — V4.8 단독 10/10 · V4.7 회귀 12/12 · V4.6 회귀 18/18 · errors 0 · warnings 0 · 서버 단위 174/174 (기존 171 + V4.8 3).
- **스크린샷** — (작업 저장소 `shots/`) `v48_commercial_assets.png` · `v48_yacht_marina.png` · `v48_helipad_flight.png` · `v48_billionaire_card.png`.
- **한계** — 요트·헬기·마리나·헬리패드·한정판 외관은 절차 지오메트리(신규 GLB 0) · 요트는 해안 구역 내만 운항 · 헬기 건물 충돌 없음(고도 150 m 상한) · 한정판은 기존 슈퍼카 3종 베이스 차체 + 한정 도장/배지(`CARS` 48종 불변) · 하우스 경매 입찰자는 나 혼자 · 온라인 자산 보드는 실서버 미배포로 시뮬레이션 + 서버 테스트 검증 · 차량 가치는 보유 차량 현재가 합계(튜닝·리버리 미반영).
- **배포 절차** — `snow-drift-3d` 브랜치 fresh clone → `games/snow-drift-3d/`에 런타임 파일(index.html · src/*.js · vendor · assets(`*_staging` 제외) · README.md · ASSETS_LICENSE.md · .nojekyll) 복사 → 커밋·푸시 → GitHub Pages 자동 재빌드 → HTTP 200 + md5 일치 확인.

---

# snow-drift-3d V4.7 배포 안내 (경매·이벤트·소셜 — 희귀 번호판 경매장 · 게릴라 번개 이벤트 · 내 집 멀티 홈 파티 + V4.6 눈 검수 수정 2건)

**V4.7 (2026-12-31)** — 배포 게임 폴더 63 MB · 178파일 (V4.6 대비 신규 소스 3개 `src/plate_auction.js` · `src/guerrilla_event.js` · `src/home_party.js`, 수정 `src/main.js` · `src/textures.js` · `src/car.js` · `src/billing.js` · `src/building_interiors.js` · `src/mp_client.js`(=`server/client_protocol.js`) · `src/mp_ui.js` · `index.html` · `README.md` · `ASSETS_LICENSE.md`). `main` 브랜치 무변경 · `snow-drift-3d` 브랜치 전용.
- **① 희귀 번호판 경매장** (`src/plate_auction.js` + 서버 `plate_*`) — 희귀 4종 `0001`(gold 2,400/4,200) · `7777`(gold 1,900/3,300) · `1004`(pearl 1,200/2,100) · `0404`(pearl 900/1,600) + 커스텀 문구 발급(150코인 · 2~8자 · 욕설/중복/기본 문구/HTML 필터) · 입찰·즉시구매·3분 정산 낙찰/만료·취소 · **낙찰·장착 번호판이 실제 차량 3D `plateMesh` 캔버스 텍스처에 즉시 반영**(`textures.js drawPlate` gold/pearl/custom + `R` 배지, `car.setPlate(text, style)`) · `save.v47.plates` 영속 · 부팅 재적용 · 오프라인 `로컬 경매`(가짜 입찰자 없음) / 온라인 `plate_sell`·`plate_bid`·`plate_buy`·`plate_cancel` → `plate_list`·`plate_bid`·`plate_sold`·`plate_expired`(방 상한 24).
- **② 게릴라 번개 이벤트** (`src/guerrilla_event.js`) — 30분 슬롯(:00·:30) · 12분 지속 · 슬롯 해시 랜덤 스팟(도로 갓길) · 3D 보물상자(+320코인+부품 `sc_splitter`+스탬프) · 히든 스페셜 랩 차량(트래픽 sport 리그 클론 시안 랩 58메시 · +450코인+랩 `guerrilla_aurora`+스탬프) · 야간 번개 모임(네온 아치+콘 4 · +260코인+스탬프) · 34 m 비콘 기둥·스팟 링·포인트 라이트 · HUD · 반경 8 m·14 km/h 이하 정차 후 `E` · 중복 수령 차단 · `save.v47.guerrilla` 영속 · 테스트 트리거 3종·근처 소환·취소.
- **③ 내 집 멀티 홈 파티** (`src/home_party.js` + 서버 `party_*`) — 소유 5룸 멀티룸 집 실내에서만 열기 · 6자리 초대 코드·문구 복사·강퇴·닫기·코드 참가 · 조명 무드 3종(노을/네온/샴페인 → 실내 key/fill/cove 색 + 3D 파티 키트 5메시) · TV 3채널 ON/OFF · 파티 BGM 4종 → 실제 라디오 · 커피머신 연동 +1잔 · 오프라인 `로컬 홈 파티` / 온라인 `party_open`·`party_join`·`party_leave`·`party_kick`·`party_state`·`party_close` → `party_open`·`party_state`·`party_closed`(방 6 · 손님 8) · `save.v47.party` 영속.
- **④ V4.6 눈 검수 수정 2건** — 살롱·부티크 포디엄: `interactRing` 숨김 + `character.measure().minY` 실측 `footOff`로 발바닥을 `podiumTopY`(0.14)에 정확히 착지(살롱 그룹 y 420.142) + 카메라 눈높이/시선 조정(발끝까지 프레임) · 부티크: 포디엄 3개 좌측 뒤로 이동 + `previewSpot` 중앙 통로 (0.6, 1.5) → 기둥 가림 0.
- **검증** — V4.7 단독 11/11 · V4.6 회귀 18/18 · V4.5 27/27 · V4.5.1 11/11 · errors 0 · warnings 0 · 서버 단위 171/171(162 + V4.7 9).
- **스크린샷** — (작업 저장소 `shots/`) `v47_salon_boutique_fixed.png` · `v47_plate_auction.png` · `v47_guerrilla_event.png` · `v47_home_party.png` (+ `v47_salon_shot.png` · `v47_boutique_shot.png` · `v46_hair_salon.png` · `v46_fashion_boutique.png` 재촬영).
- **한계** — 온라인 경매·파티는 Cloudflare 실서버(V4.2) 미배포로 오프라인 `로컬 경매`/`로컬 홈 파티`가 기본(온라인은 서버 브로드캐스트 시뮬레이션 + 서버 단위 테스트로 검증) · 게스트가 호스트 집 실내로 물리 입장하지 않음(상태 동기화만) · 랩 차량 보상은 해금 기록 · 욕설 필터 내장 목록 · 스페셜 랩 차량은 트래픽풀 클론.
- **배포 절차** — `snow-drift-3d` 브랜치 fresh clone → `games/snow-drift-3d/`에 런타임 파일(index.html · src/*.js · vendor · assets · README.md · ASSETS_LICENSE.md · .nojekyll) 복사 → 커밋·푸시 → GitHub Pages 자동 재빌드 → HTTP 200 + md5 일치 확인.

**V4.6 (2026-12-31)** — 배포 게임 폴더 63 MB · 175파일 (V4.5.1 대비 신규 소스 2개 `src/v46_life.js` · `src/breakdown.js`, 수정 `src/main.js` · `src/character.js` · `src/building_interiors.js` · `src/world.js` · `src/billing.js` · `src/mp_ui.js` · `src/mp_client.js` · `index.html`, 문서 `README.md` · `ASSETS_LICENSE.md` — 신규 외부 에셋 0, assets 변경 없음):
- **① 3D 셀프 세차장 베이** — 도심 도로변(chunk 74 · s 29710 · side +1 · lat 18.4) 90메시(콘크리트 패드 · 배수 그레이팅 34슬랫 · 강철 아치 2+포스트 4 · 캐노피 LED · 노즐 8+제트 8 · 거품/물 탱크 · 키오스크 · 발광 간판 + PointLight 34) · 충돌체 8 · 베이 구간 `latLimits/walkLimits` 개방(23.4 vs 5.85) · 차체 페인트 머티리얼 오염(틴트·roughness +0.35·metalness ×0.65·env ×0.72) → 5단계(프리워시·폼·브러시·헹굼·건조) 파티클 → 광택 97% 복구 · 110코인 · 재충전 42코인 · `save.v46.carwash` 영속.
- **② 차량 고장·방전 & 견인 콜** — `src/breakdown.js`: 연료 0% / 내구도 ≤5% / 과열(내구도 <40% + 스로틀≥0.55 + 50 km/h↑ → engineTemp 0→100 °C) → 실제 정지 · 비상등 · 3D 안전삼각대 · 견인 HUD · 오프라인 `로컬 긴급 출동`(견적 190/244/256코인 → 체력 100 · 연료 ≥40% · 정비소 안전 구역 s 24510 · lat −4.6) · 온라인 서버 `tow_call`/`tow_accept`(실제 플레이어 · 수락 +60코인 · 12 s 무응답 시 로컬 전환 · 요청 배너 `#v46TowAsk`) · `save.v46.tow` 영속.
- **③ 실제 한국 시간·날씨 실시간 연동 토글** — `≡ → 환경 → REAL TIME` 기본 OFF · ON 시 Asia/Seoul 태양 고도(낮/노을/밤) + Open-Meteo 무료 무키 서울 API(10분 캐시 · 30분 stale) WMO 코드 → 게임 날씨·노면(폭설 mu 0.58)·계절 V4.5 물리·강수 파티클 · 캐시/폴백 정직 라벨 · `#v46RealtimeHud`.
- **④ 3D 헤어 살롱** — 실내 100+메시(스테이션 3 · 거울/링라이트 3 · 샴푸 베이스 2 · 진열장 · 데스크 · 펜던트 3 · 360° 포디엄) · CC0 헤어 4종 + 염색 12종(실제 틴트×2.0 + `_CCEDGE` 하이라이트 셰이더) · 360° 궤도 카메라(2.05 m) · 결제 150~220+120~240코인 → `character.v1 hairStyle` · `save.v46.salon` 영속 · 멀티 wire `dye`.
- **⑤ 3D 옷가게(스트리트 캐주얼) & 명품 부티크** — 실내 쇼룸·피팅룸 1/2 · 마네킹 · 샹들리에 · CC0 4메쉬 기반 24종(스트리트 12 · 90~250코인 / 부티크 12 · 480~740코인 · 9 패턴 프리셋 · ccMask · 광택) · 피팅 360° 궤도(1.9 m · FOV 56) · 구매/착용/해제 → `character.v1 topStyle` · `save.v46.wardrobe` 영속 · 멀티 wire `lookTop/lookBottom/lookShoes`.
- **⑥ 보너스** — CC0 피부 웜 알베도 밸런스 + envMapIntensity 0.72 · `stepInterior` 아바타 플로팅 오리진 보정.
- **검증** — V4.6 단독 18/18 · V4.5.1(+V4.6) 29/29 · V4.5 27/27 · V4.4 27/27 · V4.3 17/17 · errors 0 · warnings 0 · 서버 162/162 · 통합 functest 부분 251 OK(FAIL 0).
- **스크린샷** — (작업 저장소 `shots/`) `v46_self_carwash_3d.png` · `v46_breakdown_tow.png` · `v46_realtime_weather.png` · `v46_hair_salon.png` · `v46_fashion_boutique.png`.
- **한계** — 헤어 4종·의류 4메쉬 그대로(신규 메쉬·시계 없음) · 미리보기 카메라가 부스/벽에 가까우면 일부 가려짐 · 온라인 견인은 실서버 배포 시에만 실동작 · 손상 부품 시각 모델 없음.

---

# snow-drift-3d V4.5.1 배포 안내 (CC0 실사 플레이어 캐릭터 전면 교체 + V4.5 눈 검수 폴리시 3건)

**V4.5.1 (2026-12-31)** — `kblood/CharacterCreator` CC0 실사 캐릭터 + 눈 검수 3건 (배포 게임 폴더 62.38 MB · 173파일 — V4.5 대비 `assets/character/cc/` +6.41 MB 15파일, 코드 변경 `src/character.js` 재작성 · `src/main.js` · `index.html` · 문서 2):
- **플레이어 캐릭터 전면 교체** (`src/character.js` 재작성 · `assets/character/cc/` 6,409,778 B = 15파일, 전부 **CC0-1.0**, 생성기 GPL 코드 0줄): 남녀 공용 `base_body_anim.glb` 3,171,020 B(53본 · **12클립** 소문자 `idle/walk/run/jump/fall/land/walk_back/strafe_left/strafe_right/idle_look/idle_breathe/idle_fidget` · 모프 11 · `_CCZONE` 내장 · 텍스처 축소) + 헤어 4(`short02`·`short04`·`long01`·`ponytail01`) + 의류 7(`tshirt`·`hoodie`·`jeans`·`shoes`·`briefs`·`panties`·`bra`) 온디맨드 로딩(첫 로드 = 남성 기본 세트 4,372,660 B · 여성 4,553,760 B) + `base_body.joints.json` 사이드카.
  - **성별 = 모프 스위치**: 남 `gender_male=1` · 여 `gender_female=1, breast_cup_max=0.35, breast_firm_max=0.45, corr_breast_cup_max__breast_firm_max=0.1575`. 로드 직후 모든 `morphTargetInfluences` 0 초기화(원본 기본값 1 폭발 방지) 후 적용.
  - **본 오프셋**: `base_body.joints.json` 을 휴식 자세에서 적용, 성별 전환 시 휴식 스냅샷(restPos/restRel/origInv)에서 재계산 — `neck_01` 남 +0.06885 m · 여 −0.06766 m, 최대 0.0691 m(손가락 3.5~4.5 cm).
  - **틴트 파이프라인**: `color = sRGB(swatch) × material.userData.tint.gain` (Skin 1.6129 · Hair 2.0 · Eyebrow 1.8182 · Eyelash 1.8182 · Iris 2.2222 · Cloth 2.0) + 의류 보조색 `ccMask` 셰이더(흰 R 마스크 × secondary, `tint.lining` 뒷면). 기존 팔레트(피부 6 · 헤어 4[성별별 2] · 헤어색 6 · 상의색 6 · 하의색 4) 그대로 사용 + **상의 종류(티셔츠/후디)** 추가 → 캐릭터 패널 28버튼.
  - **`_CCZONE` 마스크**: 몸 피부 트라이앵글 제거(남 hiddenMask 43 → 26,756→17,171 · 여 203 → 17,199) + 상위 레이어 가림(tshirt↔hoodie·속옷 등 — 각 의류 `_cczone` 로 하위 트라이앵글 컷).
  - **눈 깜빡임**: `blink_left/blink_right` 모프 0→1→0 · 120~180 ms · 2~6 s 랜덤 간격(자연 스케줄).
  - **클립 속도 정합**: 도보 4.6→**1.9 m/s**, 달리기 7.8→**4.3 m/s**, 모드 기준 2.4 m/s · `walk.timeScale = clamp(ms/1.30, 0.85, 1.5)` · `run.timeScale = clamp(ms/2.91, 0.85, 1.5)` (실내 도보 2.7/4.2 m/s 는 walk/run 유지). 1인칭 눈높이 1.57 m · 3인칭 lookAt 그대로.
  - **접지**: `group.position.y = gy` (+0.015 제거) · `root.position.y = −restMinY = +0.002145 m` · 키 남 1.6765 m / 여 1.6710 m · idle/walk/run 발바닥 오차 ±5 mm (검수 ±0.05 m).
- **V4.5 눈 검수 폴리시 3건**:
  - ⓐ **크루 `[BKD]` 데칼 겹침 0** — `v45ApplyCrewTag()` 가 현재 차량의 실제 번호판(`car.plateMesh`, body 자식)과 같은 부모에 붙어 번호판 바로 위 **16 mm 간격**(0.54×0.101 m · z +12 mm)에 배치. 차량 교체(`selectCar`) 시 자동 재부착. sedan/911/k_suv/rx7 전부 `overlap=false · gapY=0.016`.
  - ⓑ **실내 트윈 서브우퍼 위치 정돈** — `v45_subwoofer` (0.27,−0.415,−0.88) → **(0.54,−0.47,−0.95) · 0.8× 스케일**. 콕핏(FOV≈80) 화면 박스 x 871–987 · y 622–681 → 핸들 지오메트리 박스(x ≤ 851) 및 gearBar/pedals/radar HUD 와 겹침 0.
  - ⓒ **`CAR CAMP` HUD 카드 이동** — `#campHud` 하단 중앙 → **좌상단 `left 24px · top 248px · transform:none`** (스피드 클러스터·지갑 아래). 카드 박스 (24,248)–(346,316) → 차체(중앙 ~640, 540)·텐트 시야 가림 0.
- **검증**: V4.5.1 단독 하네스 **11/11 · errors 0 · warnings 0** (CC0 부팅·남성 기본 / 여성 전환·스켈레톤 오프셋 / 헤어·의상 스왑·틴트 / 패널 28버튼 실제 클릭 / 클립 12종·원샷 복귀 / 자연 눈 깜빡임 / idle·walk·run 접지 ±0.05 m·timeScale / 데칼 4차종 / 우퍼 클리어런스 / CAR CAMP HUD / 리로드 영속) · V4.5 구간 회귀 **27/27 · errors 0** · 통합 `tools/functest.py` 300초 상한 안에 **V4.2.2 구간 311체크 전부 OK(FAIL 0)** (V4.1.1 캐릭터 체크는 틴트 파이프라인 기준으로 갱신 후 통과).
- **스크린샷**: `shots/v451_cc_male_walk.png` · `v451_cc_female_idle.png` · `v451_cc_face_closeup.png` · `v451_crew_decal_fixed.png` · `v451_interior_camp_fixed.png`.
- **한계(솔직)**: 헤어 4종만 확보(bob/braid/afro 미포함) · 코트/스커트 XPBD cloth·가슴 지글·헤어 물리 없음(정적 스킨) · 표정/립싱크 없음 · 최적화본 모프 11개(체형 5+눈깜빡임 2+시선 4)만 · 기본 캐릭터 첫 로드 4.37 MB(기존 0.4 MB 대비 무거움) · 기존 `character_m/f.glb` 미사용 잔존(0.78 MB).

---

# snow-drift-3d V4.5 배포 안내 (계절·노면 물리 · 개인 차고 쇼룸 · 북악 와인딩 고스트 타임어택 · 크루 · 차박/실내 소품 + 캐릭터 접지 긴급 수정)

**V4.5 (2026-12-31)** — 실제로 작동하는 5개 축 + 긴급 접지 수정 + V4.4 눈 검수 마감 2건:
- **계절·노면 물리** `src/season_physics.js` 신규: 계절 5종(자동/봄/여름/가을/겨울) = 태양·헤미 톤 · 안개 색/밀도 · 스카이 틴트 실제 오버레이(updateBiome) · 노면 5종(자동/건조/빗길/폭설/결빙) = 마찰 1.00/0.80/0.58/0.36 · 젖음/광택 uWet · 강수 파티클 · 타이어 표면 판정 · **수막현상** 85→132 km/h 그립 −58% + HUD 경고 · **스노우체인** 480코인 구매 → 결빙 ×1.78 · 폭설 ×1.55 · 건조 최고속 ×0.96/노이즈 ×1.6 · `자동` 기본 = 기존 날씨·지형 물리 그대로(기존 동작 100% 보존) · 저장.
- **개인 차고 쇼룸** `src/showroom.js` 신규 + main.js 3D 룸: 보유 차량 3~6대 실제 3D 동시 전시 · 스포트 색온도 3종(2800/4300/6200K) · 바닥 3종(옵시디언/콘크리트/마블 — roughness·metalness·envMapIntensity 실값) · **유압 리프트** 승강(히어로 차량+플랫폼+기둥/암, 1.15 m/1.1 s) · 카메라 4종 · 슬롯 재배정 · body.showroom-mode HUD 정리 · save.v45.showroom 저장.
- **북악 스카이 와인딩 + 실측 고스트 타임어택** `src/winding_ghost.js` 신규: 2,150 m 폐루프 · 헤어핀 2곳(R 11.9 m 146° 좌 / 12.2 m 146° 우) · 도로 12 m · 가로등 41(실광원 11) · 쉐브론 10 · 가드레일 · 나무 150 · 서울 야경 스카이라인(N타워·도시 글로우) + 동해 운해 · 330 오브젝트 · **10 Hz 실녹화**(t,u,lat,kmh) → 완주 시 베스트만 localStorage `snowdrift3d.ghost.v1` 저장 → 다음 랩에서 반투명 고스트 차(opacity 0.34)가 녹화 시각 그대로 재생(가짜 AI 고스트 없음 · 느린 랩은 베스트 유지) · HUD 랩/베스트/고스트 격차 · 인제 서킷과 별도 진입/복귀.
- **크루** `src/crew_system.js` 신규: 크루명·태그 [TAG]·액센트 5색 → 차량 후면 `[TAG] NAME` 데칼 + 해안 아지트(아치·링·간판·조명) · 실제 주행 거리/드리프트 누적·랭킹 보드 · 오프라인 정직하게 '로컬 크루'·멤버 나 1명(가짜 0) · 온라인 서버 `crew_create/join/leave/stats/list` + `crew_state/crew_list` 프로토콜.
- **차박 캠핑 + 실내 소품** `src/camping_interior.js` 신규: 숲속 캠핑장(s≈9000)·해안 차박지(s 20050) 10 km/h 이하 정차 → **Y/[캠프 전개]** → 지상 텐트+루프탑 텐트+랜턴 웜 라이트(실 PointLight)+체어 2+테이블(1.2 s 전개 애니) → 휴식 1.0 s → 차량 체력 +45·피로 0·120 s 버프(피로 증가 ×0.5) · 실내 소품 3슬롯 8종(방향제 펜던트 3 / 대시보드 피규어 3 / 서브우퍼 2) 구매·장착·저장 · 펜던트 횡G 스윙 · 서브우퍼 실측 Web Audio 저역 펄스 · 1인칭 cockpit 전용 렌더.
- **긴급 접지 수정**: `src/character.js buildAvatar()` — `KHR_mesh_quantization`(POSITION int16 −1..1) GLB의 `geometry.boundingBox` 때문에 아바타가 **+1.10 m 공중 부양**하던 버그 → 실제 스킨드 정점 최저 Y(applyBoneTransform, 남 10,731 · 여 14,328 정점 실측)로 발바닥을 y=0에 정렬(root.y = 0, 남 footY −0.012 m / 여 −0.015 m) · 도보 3인칭 캐릭터가 플로팅 오리진 좌표계에서 카메라와 어긋나던 것도 수정.
- **V4.4 눈 검수 마감 2건**: 보라색 리듬 대시 라인 분할(좌 [−0.655,−0.215] + 우 [0.30,0.40] → 다이얼 갭 [−0.215,+0.215] 가림 0) · 모바일 390×844 밝은 하늘 흰 `KM/H`·`AREA/ODO` 가독성 = 부드러운 text-shadow 3겹만(박스·스크림 0) + V4.5 HUD 세로 배치 겹침 0.
- **검증**: `server/tests` **155/155**(144 + V4.5 11) · `tools/functest.py` **V4.5 27체크 27/27 · errors 0 · warnings 0**(단독 하네스) · V4.4 구간 회귀 27/27 · errors 0 · 통합 383체크는 셸 300초 제한에 걸려 V4.2.1 구간(301체크: 299 OK / 낡은 bbox 캐릭터 체크 1건은 테스트 수정 완료 + 스트리밍 타이밍 플레이크 1건)까지 확인.
- **스크린샷**: `shots/v45_season_chain.png` · `v45_showroom_lift.png` · `v45_winding_ghost.png` · `v45_crew_panel.png` · `v45_camping_tent.png` · `v45_interior_props.png` · `v45_mobile_portrait.png` · `v45_character_grounded.png`.
- **한계**: 지형 텍스처(눈밭/풀) 미교체 · 쇼룸 차량은 traffic 프로토타입 클론 · 와인딩 평면 코스(경사·뱅크 없음, 스카이라인/운해는 배경 지오메트리) · 공개 Cloudflare 서버 미배포(크루/고스트 온라인 와이어는 서버 단위 테스트로만 검증) · 캠프 전개 1.2 s/휴식 1.0 s는 테스트 가능한 짧은 연출.

---

# snow-drift-3d V4.4 배포 안내 (멀티 경찰 추격전 · 중고차 거래소 · 드라이브 오디오 리듬 · 새벽 휴게소/포토스팟 + 모바일 390×844 긴급 수정 — 배포 총 56.03 MB · 153파일 (V4.3 55.83 MB · 148파일 + src 4개(pursuit_system·used_market·audio_rhythm·rest_stop)))

**V4.4 (2026-12-31)** — 실제 동작하는 4개 축 + 모바일 세로 긴급 수정:
- **경찰 추격전** `src/pursuit_system.js` 신규: 검문소 3곳(알파인 s3900·숲속 s9500·해안 s17300, 콘·바리케이드 암·경광등 폴·스파이크 스트립·간판 42메시) · 45 km/h 초과 돌파 +1★(최대 5★) · 바리케이드 암 충돌 +1★·속도×0.25 · 스파이크(>18 km/h) 파열 · 16 m 4초 체포 → 벌금 min(코인,250×★) · 75 m/터널 8초 탈출 +120코인 · AI 순찰차/도주차(라벨 스프라이트, 솔로 동작) · 경찰 역할 AI 도주차 체포 +220 · Web Audio 사이렌 · HUD `#pursuitHud` · ≡ → 추격전 패널. 서버 `pursuit_role/state/checkpoint/bust`(서버 권위 heat/체포·rate-limit).
- **중고차 거래소** `src/used_market.js` 신규: 경매/즉시구매 등록(차고 잠금·중복 거부) · 튜닝/리버리/세차/타이어 마모/주행거리 승계 · 입찰·최소가·만료 정산·취소(`has_bids`)·본인 매물 차단 · `localStorage['snowdrift3d.market.v1']`(로컬 활성만) · 오프라인 정직 표기('로컬 매물'·'공개 서버 미배포'·'가짜 유저 없음') · 테스트 모드 한정 [테스트 매물 1건 생성]('테스트 매물' 배지·저장 안 함) · ≡ → 거래소 패널(카드에 튜닝·리버리·세차·주행거리). 서버 `market_list/create/buy/bid/cancel` + tick 정산.
- **드라이브 오디오 리듬** `src/audio_rhythm.js` 신규: 합성 3트랙(로파이 나이트 78 · 신스웨이브 112 · 앰비언트 드라이브 92 BPM) · AnalyserNode fftSize 1024 → 40–160 Hz 저역 RMS·16밴드·비트 게이트 · 1인칭 운전석 대시 5 mm 광섬유 라인(내비 왼쪽까지) + 도어 A필러 4 mm 라인 + 문 쪽 소형 동심 우퍼(위치·두께 슬림화 2회, additive 소프트 글로우) · 무드 3종(violet·ember·ice) · HUD `#rhythmHud` 16바 + BASS · ≡ → 드라이브 오디오 패널 · 무음(M) 존중 · 정지 시 노드 전수 해제(active 0·leaks 0).
- **새벽 휴게소 · 포토스팟** `src/rest_stop.js` 신규: 휴게소 2곳(숲속 s7340·해안 전망 s20050) 32메시(키오스크·카운터·차양·메뉴판·조명 5·벤치·포토 아치) · 20 km/h↓ 14 m 존 정차 HUD · 먹거리 4종(소떡소떡 120: 수배 −1★·체력+10 / 우동 180: 체력+35·연료+15% / 라면 150: 45 s 그립×1.10 / 아메리카노 90: 60 s 앰비언트×1.35·전조등 강제) 실제 코인·섭취 바·쿨다운·만료·저장 · 포토스팟 3곳(숲속 NO.1·해안 NO.2·인제 전망대 NO.3 인제 전용) → P/셔터 → 실제 WebGL 프레임 + Canvas 2D 합성 1280×800 PNG(골드 프레임·스탬프 씰) → 다운로드 + 패널 미리보기 + `save.v44.stamps` 영속 + 첫 스탬프 +200코인 · 내장 PNG 인코더(CompressionStream deflate + CRC32).
- **모바일 390×844 (긴급)**: 닫힌 패널 `visibility:hidden; box-shadow:none; backdrop-filter:none`(+`.open` 복원) → 우측 검은 그라디언트/블러 벽 제거 · `#hudTlScrim` 숨김·`.speedbox` 배경 제거 · `state.v422Hud=false` 기본 OFF + ≡ → 주행 물리 `#physHudBtn` 토글(패널 실시간 수치는 HUD OFF여도 갱신) · 세로 미디어쿼리 재배치(니트로 지갑 아래·기어바 평평·EXIT 좌하단·휴게소 HUD/프롬프트 분리·추격/리듬 HUD) · 바운딩박스 겹침 0.
- **검증**: `server/tests` **144/144**(131 + V4.4 13) · `tools/functest.py` **V4.4 27체크 27/27 · errors 0**(단독 하네스 실행 기준 — 통합 357체크 전체 실행은 호스트 부하로 셸 300초 제한에 걸려 V4.3 구간 328체크 OK까지 확인) · `tools/capture_v44.py` 7장 + 합성 스냅샷 PNG 눈 검수 완료.
- **한계**: 공개 Cloudflare 게임 서버 미배포(온라인 와이어는 서버 단위 테스트·클라이언트 인바운드 처리만 검증) · 추격 탈출은 거리/터널 기준(시야 모델 없음) · AI 순찰차 스크립트 추격 · 거래 내역 히스토리 세션 메모리 · 사진 1280×800 고정.

---

# snow-drift-3d V4.3 배포 안내 (카밋·개폐·동승 · BOV/안티랙 · 관전 드론 · 시즌 랭킹 TOP 10 · 1인칭 시야 48종 전수 수정 · 랜드마크 접지 — 배포 총 55.83 MB · 148파일 (+3 src: bov_system·drone·leaderboard))

**V4.3 (2026-12-31)** — 겉모습이 아니라 실제로 동작하는 5기능 + 긴급 1인칭 시야 수정:
- **1인칭 시야 (긴급 지시)**: 48종 레이캐스트 감사에서 26/48 정면 차단(내비 스크린·핸들 림·격벽 안 eye·준불투명 앞유리 material_7 0.76·헤드레스트·A필러·카본 셸 앞유리) → `car_meta.js` `COCKPIT_FIX`·`VINISH_COCKPIT_FIX` + `car.js` cockpit 전용 hide/clear 재질·공용 리그 생성 전 eye 덮어쓰기 → **0/48 차단**, −8° 최소 히트 0.51 m. `shots/v43_cockpit_visibility_sheet.png`.
- **랜드마크 접지** `src/world.js`: 등대 타워 하단 1.2 m(기단 상단 2.4 m 안으로 매설, gap 0) + 비터널 9곳 콘크리트 기초 스커트 −2.2 m(확장 apron 최저 지반 기준), `w30.landmarkAudit` 기록. `shots/v43_landmarks_grounded.png`.
- **카밋·개폐·동승**: 스팟 3곳(도심 광장 s 25,520 · 해안 주차장 s 19,080 · 인제 패독 s 120) 3D 링·아치·조명·바이스탠더 차 3대, 카밋 HUD·프롬프트·패널. 본넷/트렁크/도어 4종 힌지 피벗(실 GLB 파트 10종 · 오버레이 리드 38종, `BODY_PARTS_META`). 조수석: 솔로 FSD 오토 + 조수석 시점(`cameraMode 'passenger'`, 드래그 둘러보기), 멀티 `passenger` request/accept/decline/leave. `car_meet` 0.25 s 스로틀 동기화. `shots/v43_carmeet_open.png` · `shots/v43_passenger_view.png`.
- **BOV/안티랙** `src/bov_system.js`: 부스트압 모델(터보/디젤 스풀) · 6클래스(super_crisp·sport_crisp·muscle_deep·turbo·diesel·ev 무음) · 4,200 rpm+ 스로틀 오프/변속 시 밴드패스 노이즈 스위프+플러터+휘슬 · 튜닝(track/sport·stage1/2) 또는 카밋 레브 시 팝콘 뱅 1~4연발 + `emitFlames` 화염 · onended disconnect(누수 0) · `audio.master` 경유.
- **관전 드론** `src/drone.js`: FREE/FOLLOW/ORBIT · WASD·Q/E(고도)·드래그 · 대상 전환 · HUD(고도·속도·거리·모드·대상) · 절대 좌표(월드루트 −origin, `updateCamera` 직전 같은 프레임 비행) → Floating Origin 재중심 Δ0.000. `shots/v43_drone_cam.png`.
- **시즌 랭킹** `src/leaderboard.js`: 4보드(인제 랩타임 낮을수록·드리프트·30 km 최고속·직업 누적 수익) TOP 10, 실제 런 자동 등록(`v420OnLapCross`·`v420InjeZoneClose`·`v43Step`·`completeJob`), localStorage `snowdrift3d.leaderboard.v1` + 온라인 스냅샷 합산(출처 배지 로컬/온라인), **가짜 유저 없음**, 오프라인 시 `로컬 기록 (온라인 서버 연동 시 실시간 공유)` 표기, 초기화 2클릭. `shots/v43_leaderboard.png`.
- **서버** `server/src/protocol.js`·`room_core.js`(RoomDO 경유): `car_meet` 중계(송신자 제외)·`passenger` 대상 라우팅·`leaderboard_submit` 보드별 TOP 10 + `welcome.leaderboard` 스냅샷. `src/mp_client.js` = `server/client_protocol.js` 동기화(`sendCarMeet/sendPassenger/sendLeaderboard`, `onCarMeet/onPassenger/onLeaderboard`). 서버 테스트 **131/131**.
- **검증**: `tools/functest.py` **330 체크**(313 + V4.3 17) → **329/330 통과 · errors 0** (실패 1건: 헤드리스 SwiftShader `CONTEXT_LOST_WEBGL` 콘솔 경고 체크 — V4.2.0 이래 동일, 경고 414건은 전부 컨텍스트 손실 연쇄) · 실행 269.7 s · 서버 131/131 · 캡처 `tools/capture_v43.py`.
- **한계**: 실제 파트 노드 10/48(911 포함 38종은 오버레이 리드) · 랭킹 온라인 행은 방 세션 메모리(공개 Cloudflare 서버 미배포) · 절벽 랜드마크(야시장 등)는 도로 쪽 기초 벽이 높다 · 원격 동승은 와이어 흐름·보간 위치 기반 테스트(실서버 2인 실기 검증은 미실시).

---

# snow-drift-3d V4.2.2 배포 안내 (2D 바이시클 핸들링 물리 리뉴얼 · 리얼 ↔ 아케이드 비교 모드 — 배포 총 55.71 MB · 146파일 (V4.2.1 55.66 MB · 145파일 + src/vehicle_dynamics.js 1파일 · main/index/README 증가))

**V4.2.2 (2026-12-31)** — 1D 레일 조향을 2D 다이내믹 바이시클 모델로 교체(껍데기 없음 — 물리 수치·테스트·인게임 캡처로 입증):
- **`src/vehicle_dynamics.js` 신규(18.8 KB, 335줄)**: 240 Hz 서브스텝 · Pacejka 간이 타이어 곡선(B 14.5 · C 1.45 · 하중 민감도 0.16) · 마찰 타원 · 하중 이동(FzF/FzR · 좌우 dFzLat) · 속도 감응 조향비 `δmax = steerLock/(1+(v/5.9)²)` · 셀프 얼라이닝 토크(τ 0.20→0.085 s) · 카운터스티어 권한(+1.25·|β|, 기구학 슬립 초과 시에만) · 핸드브레이크 후륜 그립 0.26× · 스핀 어시스트 0.22 · 롤/피치 2차 스프링-댐퍼 · 퓨어 슈트(FSD).
- **`src/main.js`**: `v422BuildParams`(차급 6종 질량·CG·롤/피치 강성 + 튜닝 하중 배수 + `v420GripNow()` 그립 → μ · 타이어 드리프트 → 후륜 한계) · `v422Step` 적분 결과를 레일 좌표(`state.s`/`state.lat`/`state.latVel`/`state.speed`)로 사상(멀티 계약 유지) · `rotation.y = yaw − θ` · 차체 롤/피치 · `K` 키·`DRIFT` 페달 핸드브레이크 · 텔레메트리 HUD(`#physHud`) · `≡ → 주행 물리` 패널(`#physPanel`) · `__game.v422` API · `mp.localState()` 노출 · 첫 프레임 dt=0 NaN 가드 · `shiftCut` 정지 시 감쇠 버그 수정.
- **`src/billing.js`**: `save.drivePhysics` 기본 `'real'`, 구세이브는 `'arcade'` 명시 시에만 arcade.
- **`index.html`**: `#physPanel`(리얼/아케이드 카드 + 실시간 텔레메트리) · `#physHud`(2D BICYCLE MODEL) · `#pedalHand`(DRIFT) · 메뉴 행 `주행 물리` · title V4.2.2.
- **검증**: `tools/functest.py` **313 체크**(302 + V4.2.2 11) → **312/313 통과 · errors 0** (실패 1건: 헤드리스 SwiftShader `CONTEXT_LOST_WEBGL` 콘솔 경고 — V4.2.0·V4.2.1과 동일). 기존 302 체크는 아케이드 토글로 회귀 검증, V4.2.2 11 체크는 리얼 모드에서 하중 이동·속도 감응 조향·SAT·트레일 브레이크·핸드브레이크 드리프트+카운터스티어·타이어×노면 6조 µ/횡G/슬립각·FSD/플로팅 오리진/멀티 계약·인제/직업 25·새로고침 영속을 실측. 스크린샷 `shots/v422_drift_countersteer.png` · `v422_latg_chart.png` · `v422_menu_physics_toggle.png`(+`v422_physics_panel_arcade.png`) · `v422_telemetry_sheet.png` (`tools/capture_v422.py`).
- **한계**: 리얼 모드는 핸들을 꺾지 않으면 도로 곡률을 따라가지 않는다(실제 물리 · 아케이드로 전환 가능) · 조향비 보정으로 일반 노면 최대 횡G가 ~0.8 g 근처(스노우 타이어 건조/젖음/눈 0.73/0.69/0.67 g, 슬릭 0.75/0.57/0.21 g) · 카운터스티어를 0.4 s 넘게 놓치면 스핀 가능 · SwiftShader context-loss 경고 227건(오류 0).

---

# snow-drift-3d V4.2.1 배포 안내 (30 km Floating-Origin 월드 · 5권역 구역 · Cloudflare 실시간 멀티클라이언트 — 배포 총 55.66 MB · 145파일 (V4.2.0 55.52 MB · 141파일 + src 신규 4파일, 초기 번들 증가 거의 없음))

**V4.2.1 (2026-12-31)** — 독립 검증된 `world30_staging/`(53/53) · `server/`(125/125)를 본체 `src/`에 연동(껍데기 없음 — 모든 좌표·네트워크 상태·오프라인 폴백이 실제 동작):
- **30 km 월드** `src/world30_layout.js` 편입: 75청크 × 400 m = 30,000 m 폐루프(seed 30075) · 5권역(알파인 6.8 km / 휴게소 4.4 / 터널·고속도로 4.8 / 해안선 7.6 / 네온 도심 6.4) · civic 17 · 주거 76(터널 0) · 주유소 5 · 랜드마크 12 · 톨 2 · 카메라 10 · overlapAudit 겹침 0.
- **Floating Origin** `src/floating_origin.js` 편입: `worldRoot.position = −원점`, 차·카메라가 1,500 m 넘게 벗어나면 400 m 격자에 재중심 → 렌더 좌표 항상 ≤ 1,500 m(30 km 1랩 200 km/h 자기검증: 재중심 19회 · 왕복/연속 오차 < 1e-9 m · FP32 ULP ≥ 2× 개선). 인제 서킷 진입 중 원점 (0,0) 고정 · 퇴장 시 s/origin/청크/미니맵 정확 복원.
- **청크 스트리밍** `World30Streamer` + `ChunkLodPool`(런타임 ±2 = 5슬롯, 클래스는 ±5 = 11슬롯 검증): 풀 슬롯 재사용 · build/dispose 동수 · 메모리 평탄. 권역별 랜드마크(구조기지·전망대·휴게소·캠핑장·터널 대피소×3·포털×2·선착장·등대·야시장) · 독립 주유소 5(주유원 NPC) · 직업 건물 17종 실좌표 생성.
- **멀티플레이** `src/mp_client.js`(=`server/client_protocol.js`) + `src/mp_ui.js`: `≡ → 멀티플레이` 패널 — 방 만들기/참가/빠른 입장/서버 주소 설정/연결 해제, 로스터, LEAD/CHASE 텐덤(대기·READY·틱 점수·결과), 20 Hz 상태·100 ms 보간, 원격 클론(공유 GLB 분리만, dispose 금지), 재연결 백오프, **주소가 없으면 "오프라인 — 서버 미배포" 정직 표시, AI 라이벌 없음**, 전 DOM `createElement`/`textContent`(innerHTML 0).
- **공개 서버 배포(사용자 PC 1회)**: `cd server && wrangler login && wrangler deploy` → 출력된 `wss://<name>.workers.dev/ws`를 패널 "서버 주소"에 입력·저장. 로컬 테스트: `deno run --allow-net --allow-read server/tests/local_ws_server.mjs 8787` → `ws://127.0.0.1:8787/ws`.
- **검증**: `tools/functest.py` **302 체크**(신규 11) → **301/302 통과 · errors 0** (실패 1건 헤드리스 SwiftShader `CONTEXT_LOST_WEBGL` 콘솔 경고). 스크린샷 `shots/v421_world30_overview.png` · `v421_world30_zoning.png` · `v421_landmarks.png` · `v421_floating_origin.png` · `v421_multiplayer_ui.png` · `v421_multiplayer_online.png` · `v421_inje_return.png` (`tools/capture_v421.py`). `main` 브랜치 무변경, `snow-drift-3d` 브랜치에만 커밋.
- **한계**: 런타임 청크 창 ±2(±800 m — 먼 지평선 팝인 있음), 공개 Cloudflare 서버 미배포(로컬 릴레이·커스텀 주소만 실제 온라인), 원격 클론은 트래픽 GLB 4종 클론(911 GLB 아님), 커스텀 캐릭터는 패널 요약만, LOD는 단계 기록만(메시 동일), SwiftShader 경고 227건(오류 0).

---

# snow-drift-3d V4.2.0 배포 안내 (옥탄가·타이어 물리 · 리버리 에디터 · 셀프 세차·다이노 · Poly Haven CC0 프롭 16종 · 인제 감성 산악 서킷 — 배포 총 55.5 MB, 초기 첫 화면 +0 MB(비차량 GLB는 전부 지연 로딩))

**V4.2.0 (2026-12-31)** — 독립 검증된 스테이징 모듈 3종을 본체에 합체(모든 기능 실제 물리·상태·코인·localStorage·3D 반영):
- **연료·타이어** `src/fuel_tires.js` 편입: 옥탄가 RON 91 / 98 / RACE 102 + EV(`ev_kwh`), 차종별 필요 옥탄가·노킹(출력 −20 %)·출력 배수(RACE 102 ×1.066)가 `step()`의 엔진 가속력에 반영, 연소 모델 연료 소모가 HUD·주유소·NPC·가스 건물과 동기화(기본 911·RON 98 61코인 / 세단 67코인 / NPC 80코인). 타이어 4종×노면 4종 그립이 `latMax`·조향에 반영(스노우×눈 = V4.1.6 1.00 기준 재정규화), 마모·수막현상·펑크·교체(1,680/2,080/3,560/2,560코인). `save.fuelType`·`save.tireSets`.
- **리버리** `src/livery_editor.js` 편입: 512² 캔버스 4분면(스트라이프 4종·번호 00~99·브랜드 6종·색 12·마감 3·프리셋 8) → 도장 메시에 **박스 투영 UV 생성**(차체 GLB에 UV가 없어 map만으로는 texel(0,0)만 샘플되던 문제 해결) → `CanvasTexture`가 실제 3D 차체에 입혀짐, `save.livery[차종]` 저장·새로고침 복원·제거 시 원복.
- **세차·다이노** `src/carwash_dyno.js` 편입: 오염 누적 → 프리워시→폼→브러시→헹굼→건조 5단계(110코인·물 240 L·폼 18 L·보충 42코인·등급 S/A/B/C), 다이노는 현재 차종+튜닝+옥탄가로 48차종 엔진 DB 측정(휠마력/토크/0-100/1/4마일/최고속·스톡 점선 비교 곡선) `save.wash`·`save.dynoBest`.
- **비차량 CC0 16종** `assets/noncar/` 14.34 MB(Poly Haven CC0 1.0 · gltfpack+meshopt): 휴게소 데크 5(450 m 접근 시 지연 로딩)·전시장/카페 실내 7 인스턴스(템플릿 박스 대체)·인제 서킷 24(타이어 스택·묘목·바위·암면·절벽). `src/assets.js` `NONCAR_GLB`+`loadNoncarGltf`+`cloneNoncar`(1회 로드 공유 지오메트리 클론). 크레딧 64행(31 CC BY 4.0 + 33 CC0 1.0), `ASSETS_LICENSE.md` §23, `src/credits_view.js` `NONCAR_CREDITS`.
- **인제 서킷** `src/inje_circuit.js` + `src/inje_adapter.js` 편입: 3,901.71 m·고저차 90.42 m·코너 18·드리프트 존 6(`inje_dz_1`~`6`)·195 drawables/265k tris. `≡ → 인제 서킷 입장`으로 씬 전환(메인 월드 37개 오브젝트 숨김·카메라/차체 피치·뱅크·스키드 높이가 고저차 추종), 스타트 갠트리 3-2-1 그린 카운트다운·랩 타이머·베스트 랩·존 점수/콤보/베스트·HUD, 퇴장 시 `dispose()` 누수 0 · 메인 월드 위치/차량/연료/타이어/세차/리버리 복원. `save.injeBest`.
- **UI·저장**: `≡` 메뉴 4버튼(`연료 · 타이어`·`리버리`·`세차 · 다이노`·`인제 서킷`+현재값), 패널 3종·인제 HUD(`index.html` `#fuelPanel/#liveryPanel/#bayPanel/#injeHud/#injeCount`), `src/billing.js` `defaultSave`/`migrateSave` 확장(fuelType·tireSets·wash·washTank·livery·dynoBest·injeBest), `<title>` → `SNOW DRIFT 3D — V4.2.0`. innerHTML 추가 없음(`createElement`/`textContent`).
- **검증**: `tools/functest.py` **291 체크**(신규 8) → **290/291 통과 · errors 0** (실패 1건은 SwiftShader `CONTEXT_LOST_WEBGL` 콘솔 경고 체크 — 이번 실행에서 v35 손실 후 v412 `INVALID_OPERATION: delete` 경고 226건 동반; V3.2 KeyD 는 1회 불안정 후 재실행 통과). 스크린샷 `shots/v420_fuel_tire_ui` · `v420_livery_applied` · `v420_livery_editor` · `v420_carwash_dyno`(+carwash·dyno) · `v420_noncar_street_interior`(+street·interior) · `v420_inje_overview` · `v420_inje_start` · `v420_inje_drift_zone`. `tools/capture_v420.py`.
- **배포 용량**: 55.5 MB(141파일) = V4.1.6 40.9 MB + `assets/noncar/` 14.36 MB(17파일) + `src` 신규 6파일. 초기 로딩 증가 없음(비차량 GLB는 데크 450 m 접근·실내 입장·서킷 입장 시에만 로드).
- **한계(솔직)**: 세차 때(오염)는 3D 차체 텍스처가 아닌 2D 세차 캔버스·수치 의미론. 리버리 UV는 법선 기반 박스 투영(패널 경계 이음새 가능, 911 실측만 확인). 인제 서킷은 씬 전환형(서킷에서 교통·경찰·건물 상호작용 꺼짐). 비차량 프롭 16종 중 `cliff`·`rock_face` 등 서킷 대형 프롭은 스크린샷 눈 검수는 항공 뷰 수준.

---

# snow-drift-3d V4.1.6 배포 안내 (클린 CC BY 4.0 8종 본체 교체 · 자체 실내 4 + 공용 1p 리그 4 · 룸미러·계기판 1p 전용 · 장축 추격 카메라 · 크레딧 31/17 — 총 40.9 MB, 초기 번들 + 지연 로딩 차종 구조 동일)

**V4.1.6 (2026-12-31)** — V4.1.4에서 권리 경고로 제외했던 8슬롯(BlackSnow02 6 + desirefx 2)을 클린 Sketchfab CC BY 4.0 8종으로 전면 교체:
- **모델**: `rgs_limousine`(Rolls-Royce Ghost) · `rgs_hatchback`(Honda Civic Type-R) · `k_sedan_sports`(BMW M3 Sedan · FULL 실내) · `k_suv_luxury`(Range Rover Sport 2018) · `k_sedan`(BMW 525i) · `rgs_sports`(Mazda RX-7 FD) · `rgs_muscle`(Mustang Shelby GT500 · FULL 실내) · `rgs_firetruck`(에어리얼 래더 소방차 11.00 m). 합계 5.65 MB · meshopt+WebP. Ghost 텍스처 67장 1024²→512²(VRAM 281→70 MB). 로스터 48종 유지(tevy 17 · Sketchfab 18 · mint 0).
- **치수·표기**: `src/config.js` 8종 len/width 실측 갱신(5.55·4.56·4.67·4.88·4.72·4.30·4.82·11.00), 이름 '플래그십 세단'·'에어리얼 소방차', `sub` `SKETCHFAB · <원제목> (CC BY 4.0)`. 가상 브랜드·`c.id` 불변.
- **메타**: `tools/gen_car_meta.py` clean 매니페스트 병합 → `src/car_meta.js`(재질 역할·interior/eye/pitch/steerNode/liftMats/cockpitHide*/preciseBBox/darkMats/noVirtualMirror). 크레딧은 기존 영문 포맷 → 크레딧 모달 **48행 = CC BY 4.0 31 · CC0 17**.
- **1인칭**: 자체 실내 4종(M3·GT500·525i·Ghost — Ghost는 우측 운전) + 공용 리그 4종(Civic·RR Sport·RX-7 우측 운전·에어리얼 소방차; 소방차는 닫힌 캡 셸을 1p에서만 숨김). 리그는 cockpit에서만 표시.
- **바퀴**: 토큰 기반 휠 매처(`FL Wheel_24`·`DEF-Wheel.Ft.L_01`·`front left wheel`·`GT500WheelFtL`) — 4종 각 4륜 연결, 정밀 bbox 반지름(GT500 0.35 m 통일).
- **카메라**: `preciseBBox`(소방차 2.37×2.82×11.00 m) · 6 m 초과 차량 추격 카메라 자동 후퇴(소방차 9.78 m · 911 6.73 m 불변).
- **시각 버그 수정**: 가상 룸미러·빨간 3D 계기판을 cockpit에서만 표시(chase·hood·cinematic·스튜디오 숨김 — 3 빌더 공통).
- **기타**: `k_sedan_sports` 배기음 `ev_whine`→`turbo_i4`(turbo_i4 14 · ev_whine 2), `<title>`·크레딧 버전 V4.1.6, `ASSETS_LICENSE.md` §22, functest 실행 인자 `--disable-dev-shm-usage`.
- **검증**: `tools/functest.py` **283 체크** → **282/283 통과 · errors 0** (실패 1건은 SwiftShader `CONTEXT_LOST_WEBGL` 경고 — V4.1.3~4.1.5와 동일, 경고 1건). 스크린샷 `shots/v416_swapped_8_gallery.png` · `v416_cockpit_m3.png` · `v416_cockpit_gt500.png` · `v416_cockpit_8_sheet.png` · `v416_chase_8_sheet.png`.
- **한계**: 리그 4종 계기판은 리그 HUD 클러스터(모델 계기 아님) · 525i/Ghost 핸들 정지(스티어링 노드 없음) · 외관 전용 3종은 자체 실내 없음 · M3·RX-7 램프 역할 없음(원본 재질) · 소방차 후면 사다리 장치가 추격 화면 하단 차지 · 실청취 QA 미실시.

# snow-drift-3d V4.1.5 배포 안내 (배기음 6프로파일 · 차급별 맞춤 튜닝 59파츠 · 가상 브랜드 8종·SVG 엠블럼 · 인앱 라이선스·크레딧 — 총 39 MB, 초기 번들 + 지연 로딩 차종 구조 동일)

**V4.1.5 (2026-12-31)** — 4개 스테이징 모듈(`src/audio_profiles.js` · `tuning_profiles.js` · `brand_map.js` · `credits_view.js`)을 본체에 통합:
- **배기음**: 48차종 → 6 프로파일(flat6 3 · v10_v12 6 · v8_muscle 12 · turbo_i4 13 · ev_whine 3 · diesel_heavy 11). `selectCar`·첫 제스처에서 `createEngineVoice(ctx, audio.master, carId)` 재생성, 프레임 루프 `voice.update(...)`, `audio.engineVoiceAttached`로 기존 2오실 엔진음 게인 0(이중 재생 차단). 시프트/팝/다운시프트는 보이스로 라우팅(EV 무변속 · 터보 blowoff · 디젤 airBrake).
- **맞춤 튜닝**: 5그룹 59파츠(supercar 12 · muscle 11 · luxury_sedan 12 · suv_offroad 11 · commercial_special 13), `save.tuningOwned` / `save.carTuning` 스키마(구세이브 자동 마이그레이션), `carPhysics()` = `applyTuningToPhysics(base, computeTuningStats(...))` + 제동 배수 3곳 반영. 차고 맨 아래 `#garageTuning` 섹션(기존 14 `.g-sec` 보존) + 상점 튜닝 탭 `#shopTuning`(5그룹 칩). 테스트 모드 ON 시 59파츠 해금·OFF 복원.
- **가상 브랜드**: 8개 독자 브랜드 + SVG 엠블럼(DOMParser, innerHTML 0) — 차고 차종 칩 48 · 상점 카드 48 · carNote · 시승 HUD · 직업 카드 표시명 교체. `c.id` 키·`CAR_META.credit` 원문 불변.
- **크레딧**: `≡` 메뉴 `라이선스 · 크레딧`(`#creditsBtn`) → `createCreditsModal({carMeta: CAR_META, cars: CARS})` — 48행(CC BY 4.0 23 · CC0 1.0 25), 탭 필터·행 펼침·ESC·포커스 트랩.
- **검증**: `tools/functest.py` 277 체크(V4.1.5 +16) → **276/277 통과 · errors 0** (실패 1건은 SwiftShader CONTEXT_LOST 경고 — V4.1.4와 동일). 스크린샷 `shots/v415_{shop_brands,tuning_supercar,tuning_suv_or_truck,credits_modal}.png` (`tools/capture_v415.py all`).
- **한계**: 실청취 QA 미실시 · 튜닝 파츠 3D 메쉬 없음 · 엠블럼 UI 전용(차체 텍스처 미교체).

**V4.1.3 (2026-12-30)** — 저폴리 33종 → 실사형 GLB 33종 전면 교체:
- `assets/cars/*.glb` 33개 교체(tevy.dev 23 · mint.gg 9 · Khronos Car Concept 1, 15.1 MB · meshopt+WebP). `src/car_meta.js` 신규(재질 역할·interior/atlas·실측 치수), `src/car.js` `makeRealisticPlayerCar` 신규(클리어코트 도장·반사 유리·메탈릭 휠·고무 타이어·발광 램프, 소문자 휠/핸들 매칭, 1인칭 실내 마감).
- `src/config.js` 33종 실측 len/width·제공처 sub. `PAINTS`에 `factory`(공장 기본색) 추가 → `FREE_DEFAULT.paint='factory'`. 1인칭: 풀 실내 17 · 공용 매트 차콜 리그 13 · 보닛뷰 3.
- `ASSETS_LICENSE.md` §20(CC BY 4.0 Khronos Car Concept 표기 포함) · functest 253 체크(V4.1.3 8개) · `tools/capture_gallery_v413.py` 46종 갤러리 4시트 · `tools/capture_v413.py` 1p 컷 7 + 직업 2.



**V4.1.2 (2026-12-30)** — 직업 25종 공통 체크포인트 루프 제거 → 25종 전부 개별 고유 메카닉:
- `src/job_mechanics.js`(신규): 25종 고유 `type` 상태머신 + 3D 프롭(박스카·승객·눈더미·불길 콘·글로우·부표·뷰파인더 피사체 등) + 파티클 + `heavyPhysics`(화물·덤프·견인) + `disposeObj` 정리.
- `src/job_ui.js`(신규): `#jobMech` 패널(제목/태그/큰 수치/밴드 게이지/미니게임 바늘·그린존/재료 칩/홀드·프레스 버튼) + `#jmViewfinder` 뷰파인더(황금비율·레티클·프레이밍 스코어) — 이모지 0.
- `src/main.js`: `startJob`/`stepJob`/`completeJob`/`clearJob` 연결, `bonus/penalty` 정산(`reward = max(1, base + bonus − penalty)`), `Q` 홀드, `state.jobSiren`, 미션 비콘 근접 시 페이드, 720 px 캔버스 스냅샷.
- `src/shopdata.js`: 구급대원 2구간(인수→응급실 인계, 120 s), 레이서 50 s. `index.html`: `<title>` V4.1.2 + 패널 CSS/DOM.
- 검증: `tools/functest.py` 245 체크(기존 215 + V4.1.2 30) · 스크린샷 11장 `shots/v412_*.png`(`tools/capture_v412.py all`). 도심 보행 기본 좌표를 보도 중앙(lat 10.2)으로 이동.

이 폴더는 `games/snow-drift-3d/`의 배포용 정적 파일만 추린 **V4.1** 빌드입니다 (index.html, src/, vendor/, assets/, README.md, ASSETS_LICENSE.md, .nojekyll). `hyewon8029-eng/pilates-studio-crm` 레포 `snow-drift-3d` 브랜치 루트 아래 `games/snow-drift-3d/` 경로로 올라갑니다. `main` 브랜치는 건드리지 않습니다.

V4.1.1 변경 요약 (눈 검수 시각 결함 3곳 + 해안 야자수 + 캐릭터 교체·커스터마이징 · 이모지 0):
- **알파인 제설 기지**: 주황 박스 트럭 → 부팅 로드 Cesium 트럭 GLB(`traffic_truck.glb`) + 제설 블레이드(2단 날·커팅 엣지·암·마커 폴) + 앰버 경광등 + 염화칼슘 호퍼. 지형 위 3동(제설 기지·해안 순찰대·서킷 피트)에 **석재 옹벽 테라스 + 눈 덮인 선반(문 앞 갭) + 계단 + 난간벽 + 설벽** → 플린스가 공중 블록처럼 뜨던 문제 해결.
- **자동차 전시장 3D 실내**: 박스 실루엣 차 2대 → **실제 GLB 2대**(플레이어 911 `player_car.glb` + `traffic/car_sport.glb`)를 LED 링 원형 마블 턴테이블 위에 전시, 다크 슬레이트 셸 + 마블 피처 월 + LED 슬롯·트랙 레일·백라이트 월 패널. 퇴장 시 차량 분리 + 자체 지오메트리 dispose.
- **전시장 야간 외관**: 간판 백라이트 프레임(글자 뒤) + 상·하 LED 바 + 간판 월워셔, 2층 리본 커튼월 + 13 mullion, 측면 루버 핀, 모서리 엣지 LED·파라펫 LED, 측면 엔드 월워시.
- **해안 순찰대 야자수 겹침 제거**(`buildPalms` 작업 건물 정면 회피, `world.palmAudit` 감사). **좌상단 HUD 다크 스크림**(`#hudTlScrim`) + 텍스트 섀도 + 지갑 다크 글라스 카드.
- **캐릭터 교체 + 커스터마이징**: `anime-gamer-girl` 삭제 → Quaternius Casual_Male/Casual_Female(CC0 1.0, Idle/Walk/Run 3클립으로 트리밍 745 KB·753 KB). `≡ → 캐릭터` 탭에서 성별(남/여)·피부 6단계·헤어 4스타일·헤어 6색·상의 6색·하의 4색, 실시간 미리보기(정차 시 자동 하차·회전), `localStorage snowdrift3d.character.v1` 저장·복원.
- **검증**: `python3 tools/functest.py` **215/215 통과 · errors 0 · warnings 0**. 스크린샷 `shots/v411_*.png` 8장(`tools/capture_v411.py all`, 모바일은 별도 브라우저 프로세스로 단일 컨텍스트 재촬영).

- **V4.1.2 (같은 배포에 포함)**: 캐릭터를 현실 성인 비율로 교체 — 남 `salaryman-commuter`(수트, 1.84 m, 31본, 347 KB) / 여 `riverside-jogger`(조거, 1.91 m, 22본, 432 KB), Morpheo/Quaternius CC0, Idle/Walk/Run 내장, 정점 색 재맵(피부 6·헤어 6색·상의 6·하의 4) + 발 접지(bbox min.y→0), 헤어 스타일은 모델당 1종. 해안 순찰대 테라스 1.1 m·계단 지면 접지·검은 가드레일/측벽 제거, 테라스 하단 −2.5 m 매설 + 경사 스커트(설/암석). 테스트 215/215.
V4.1 변경 요약 (V4.0 미니멀 다크 럭셔리 톤 유지 · 이모지 0):
- **테슬라 FSD 스타일 AUTO** (`src/fsd.js`): 차 앞 52 m 아이스블루 경로 리본(32분할 3D 스트립, 추월 시 옆 차선 예측 궤적) · 1px 와이어프레임 인식 박스 22개 + 앞차 바닥 링(트래픽/경찰/보행자/신호등/카메라 색 구분) · 상단 `FSD | 상태 | 앞차 18.4 m` 배지(주행/감속 중/추월 중/신호 대기) · 우상단 `FSD VIEW` 미니멀 벡터 뷰(560×636 캔버스: 흰 차선·회색 차량·청록 경로·보행자 점·신호 링) · 빨간불 정지선 자동 정지 → 녹색 자동 출발.
- **살아있는 PDK 가감속**: 198 km/h 고정 크루즈 폐기. `SPORT`는 곡률(kNorm)–스피드 카메라–앞차–신호를 보는 속도 플래너로 직선 풀가속(~240 km/h) ↔ 브레이크(다운시프트 레브매칭·팝콘) ↔ 카메라 제한속도 파형(실측 72→166→72 km/h, 12초), `NORMAL`은 바이옴 제한속도(도심 60/해안 80/알파인·터널 70/휴게소 50) + 커브·앞차·신호 감속 + 스로틀 브리딩.
- **멀티룸 집 + 상호작용 6종** (`src/properties.js`): studio는 V4.0 스위트 유지, 나머지 6템플릿은 현관→거실→주방·다이닝→분리 침실→욕실→테라스 5룸 구조(가벽 3면·문틀 통과·가구·벽 blocker 14). 상호작용 6종: 침대 수면(+6 h·수리/연료 100·수배 해제·저장) / 소파 앉기·TV 3채널 / 커피머신(에스프레소 효과음 +30 코인, 45초 쿨다운) / 샤워(물소리·김 파티클·체력+10·수배 쿨다운) / 조명 스위치(전체 ON/무드등/OFF) / 커튼·테라스(3D 메시 슬라이드). V4.0 스샷 지적 2건(펜던트 지지선 연속 연결, TV 옆 화분 정리) 수정.
- **직업 12 → 25종** (`src/shopdata.js`): 운전·물류 10 / 공공·긴급 7 / 라이프·특수 8 + 직업 패널 카테고리 필터 칩(전체/운전·물류/공공·긴급/라이프·특수), 25종 전수 미션 루프 통과.
- **직업 건물 7 → 17동 + 전 건물 3D 실내** (`src/world.js`, `src/building_interiors.js`): 도심 신규 7동(물류 허브·공항 셔틀 터미널·VIP 라운지·렌터카 센터·포토 스튜디오·클럽·DJ 라운지·부동산 사무소) + 알파인 제설 기지 + 해안 순찰대·서킷 피트. 비도시 건물은 지형 패드+깊은 기초, 밤 파사드 업라이트·소프트 워시(구형 오브 스프라이트 제거)·캐노피 LED 보강. 17동 전부 주차→하차→`ENTER · 건물명`→공유 템플릿 6종(쇼룸/개러지/카페·클럽/오피스/공공/허브) 3D 실내(44~83 메시) → 리셉션 데스크 `E` 업무 수락 → 퇴장 시 씬 제거+dispose. 리셉션 NPC는 CC0 리깅 캐릭터 사본(지연 로드).
- **3인칭 리깅 캐릭터** (`src/character.js`, `assets/character/character.glb`): CC0 anime-gamer-girl 1.62 m·18.9k tris·512px 텍스처(1.44 MB). Idle(`idle-a`)·Walk(`walk`)·Run(`jog`) AnimationMixer 크로스페이드, 하차 시 기본 3인칭 추적 카메라(벽/건물/프롭 자동 당김), `C`로 1인칭↔3인칭, 실내도 3인칭/자동 당김, 탑승 시 숨김. 기본 시작 시간대 = 밝은 낮(`day`), 노을/밤/자동은 `N` 토글·바이옴 유지.
- **검증(V4.1 시점)**: `python3 tools/functest.py` **209/209 통과**(V4.1.1에서 215/215로 확장) · 스크린샷 `shots/v41_*.png` 18장(`tools/capture_v41.py`).
- **알려진 한계**: 직업 건물 실내는 단순 지오메트리 템플릿, 해안/알파인 건물의 깊은 기초 노출, FSD 리본이 추격 시점에서 차체에 일부 가림, 캐릭터 512px 텍스처·meshopt 미적용, SwiftShader에서 간헐 context lost 가능.

## 배포 상태
- `hyewon8029-eng/pilates-studio-crm` `snow-drift-3d` 브랜치 루트 `games/snow-drift-3d/`에 V4.1.1 정적 빌드를 푸시하면 GitHub Pages(Source `snow-drift-3d` / `/(root)`)가 자동 재빌드됩니다.
  - URL: https://hyewon8029-eng.github.io/pilates-studio-crm/games/snow-drift-3d/
- 진행 저장: `localStorage` `snowdrift3d.save.v1`(재화·보유·스탬프·직업·부동산), `snowdrift3d.garage`(장착 파츠).
- 로컬 검증: `cd games/snow-drift-3d && python3 tools/functest.py` (215 체크), 스크린샷 `python3 tools/capture_v411.py all`.
