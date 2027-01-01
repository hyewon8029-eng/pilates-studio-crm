# SNOW DRIFT 3D — V4.22.0 (2027-01-02)

**V4.22 — 서울 잠실 1:1 비주얼 리마스터: 한강 Z-Fighting 제거 · 롯데월드타워 555 m 비율·이중 컷아웃 크라운 · 가로등 454·가로수 1,315·실측 신호등 9·AI 트래픽 12대 · 램프 최대 경사 9.74% · 지형/도로 텍스처 (기준 `9dabb71` → `snow-drift-3d` 브랜치만 푸시, `main`·`jb-weather` 무변경)**

- **① 한강·석촌호수 수면 Z-Fighting 완전 제거 (`tools/build_geo_kr_pack.py` · `src/geo_kr_world.js`)**:
  - 하상 DEM 을 수면보다 깊게 파냈다 — 한강·석촌호수 등 큰 수면 ≥50,000 m² = **수면 −6.0 m**, 연못 = −2.5 m (`bed` 평탄 유지, 1칸 둔치 링만 −0.45 m 로 완만). V4.21은 −0.45 m 여서 4 km 항공 뷰에서 깊이 정밀도(≈3 m)에 밀려 줄무늬 Z-Fighting.
  - 수면 메시는 OSM 수면 고도 + **`GEO_WATER_LIFT = 0.25 m`** 로 띄우고 물 재질에 `polygonOffset`(−4/−4) 적용.
  - 지형 257×257 정점 중 수계 폴리곤 내부 정점은 `min(h, 수면 − 2.0 m)` 로 클램프 — 검증 실측 수면 내 지형 정점 **22,349개 · 최소 깊이 2.00 m · 평균 5.92 m · 2 m 미만 0개**(16개는 정확히 2.00 m 클램프), 수면 리프트 0.25 m · `polygonOffset true (−4)`.
- **② 롯데월드타워(555 m) 비율·실루엣 재제작 (`src/geo_kr_world.js`)**:
  - 단면: 정사각을 둥글린 슈퍼타원(n=5) — **기저 70 m × 70 m**(V4.21 54 m 원뿔) → 440 m 에서 W≈21.5 m, 498 m 기준 40 m 급(검증 bbox 70.0 × 70.0 m · 몸체 메시 높이 440 m).
  - 테이퍼: 30 %(149 m)까지 거의 수직 → 이후 `W1 + (W0−W1)(1−u)^1.28` 볼록 곡선(실제 KPF 'taut convex mass').
  - 외피: **512² 커튼월**(실버블루 유리 + 흰 락커 세로 멀리언 핀 8px/베이 + 층간 스팬드럴 + 발광 창문 17 %) + 4 모서리 **흰 수직 핀 지오메트리**.
  - 랜턴/크라운: **440 → 555 m(107F 랜턴 115 m)** — NW–SE 두 모서리 seam(남산 방향)의 `|sin|^1.15` 로브로 갈라지는 **이중 컷아웃(두 갈래 첨탑)** · 꼭대기 555 m · 계곡 508 m · **541 m 스카이브리지** 박스 · 497.6 m 관측 데크 발광 칼라.
  - 타워 메시 5그룹(몸체·크라운·첨탑/브리지·칼라·핀). 시간대별 발광(낮 0.28×0.62 → 밤 1.7×0.62) 및 첨탑/칼라 색온도 연동.
- **③ 가로 소품 — 전부 `InstancedMesh` (`src/geo_kr_world.js` §5)**: 가로등 **454개**(주행 루프 28 m 간격 양측, 병합 기둥+암+헤드 1콜 · 발광 렌즈 1콜 · 차도 전폭 빛 웅덩이 227개 1콜 — 밤 `lampK=1.0` 에서 노면이 따뜻하게 lit, 교량 난간 emissive 0.055 로 은은한 spill) · 가로수 **1,315그루**(줄기·수관 2콜: 도로변 17 m 행 + 한강변 공원/석촌호수 링(수면 26–140 m, 저밀도) + 녹지 포켓, mulberry32 결정론) · **실측 신호등 9개**(`points.json` kind 0 좌표, 가장 가까운 도로 중심선으로 암 방향 산출, 하우징 1콜 + 적/황/녹 3등 1콜) — 소품 합계 **9 드로우콜**.
- **④ AI 트래픽 12대 — 기존 `trafficPool` 메쉬 재사용 (`src/main.js` `geoTraffic{Init,Stop,Step}`)**: 입장 시 `trafficPool` 앞 12대를 `geoKr.world.group` 으로 재부모화(새 메쉬·새 GLB 0) → 6,355 m 루프 위 좌/우 차선(도로 반폭−1.35, 최대 ±3.4 m)을 곡률 감응 속도(trunk 23.5 · primary 19 · link 13.5 m/s, 트럭 ≤16.5, `sqrt(2.3/|k|)` 코너 감속)로 주행, 교량 데크 고도·구배 피치 적용, 퇴장 시 `worldContent` 로 반납 후 loop30 트래픽 재생성. 미니맵의 기존 트래픽 점 표시도 그대로 동작.
- **⑤ 잠실 램프 급경사 평활화 — 루트 전체 최대 경사 9.74 % (`tools/build_geo_kr_pack.py`)**: V4.21 22.5 %(s≈3,680)를 포함해 10 % 초과 구간 8곳(928·1881·2370·3256·3581·3669·5095·6061 m)을 **루트 프로파일 인식 DEM 국소 가우시안 평활**(반경 40→120 m, 1패스 6회 이터레이션, 패스마다 최대 경사점을 다시 찾아 수렴)로 해결 — 지형·도로 리본·RouteTrack 이 같은 DEM 을 쓰므로 차체 부양/침하 불일치 없음. 수계 셀은 매 패스 후 깊은 하상으로 재고정. **9패스 수렴 · 최종 최대 9.74 %(s=3,682) · 10 % 초과 샘플 0개 · 15 % 초과 0개**(V4.21 22.53 % · 10 % 초과 108 m). 고도 14.39–29.60 m.
- **⑥ 지형·도로 질감 (`src/geo_kr_world.js`)**:
  - 지형: 수면 거리장(128² ≈ 23.4 m)으로 **한강변 콘크리트 둔치(수변 ≤30 m) → 녹지 공원(24–140 m, 저밀도) → 도심 포장(밀도 기반 회색)** 구분 + 완공원/고지 녹회색 + **1024² 타일러블 디테일 노이즈**(0.80–1.18 배율, 64 m 반복) `map`. 스폰 지형 색이 V4.21 연회색 단조 → 녹지·둔치·도심이 구분된다.
  - 도로: 아스팔트 **256×512**(2배 해상) — 타일러블 패치 노이즈 + 픽셀 골재 그레인(1px 블러) + 차선별 타이어 마모 트랙 + 균열/패치 + 마모된 도색(흰 실선·점선, 황 중앙선), anisotropy 8.
  - 물: 색 0x0f3d55 · roughness 0.06 · metalness 0.52 · envMapIntensity 1.35.
- **⑦ 야간 연출 (`src/main.js` updateBiome · geo update)**: geo 야간에 hemi ≥0.80 · sun ≥0.95 (달빛·도시 반사광 최소치) → V4.21 캄캄한 밤 대비 건물·한강 실루엣이 읽히고, 가로등 빛 웅덩이(밤 opacity 0.26)·발광 렌즈·창문 점등·난간 spill 이 함께 켜진다. 일몰은 웅덩이 0.32·해 진 후 발광만 완만히. `setTimeMood` 가 `targetLamp` 까지 lerp.
- **⑧ 드로우콜**: geo 월드 메시 전체를 **레이어 2** 로 옮겨(메인 카메라 `layers.enable(2)`, 평면 반사 `reflectCam` 은 layer 0 + far 320 m → 제외; `mirrorCam.layers.enable(2)` 로 실내 미러에는 표시) 반사 패스에서 geo 22콜 제거. 검증 실측 **chase 프레임 247콜**(예산 250 이하 유지 · 전체 예산 600 대비 여유) · 항공 299콜 · chase 삼각형 1,717,178(트래픽 12대 포함). geo 자체 drawGroups 는 **21 그룹**(지형 1·물 1·도로 4·난간 1·건물 2·타워 5·가로등 3·가로수 2·신호등 2).
- **⑨ 검증 (`tools/capture_v4_22_geo.py` — smoke·hero·night·aerial·olympic·mobile·tower·signals·verify)**:
  - 경로 OSM 중심선 이탈 최대 **0.07 m**(평균 0.021 m) 유지 · 정지→3초 **90.6 km/h** · lat 한계 ±6.55 m.
  - loop30 퇴장 회귀: L 30,000 · s 24,210 · biome city · 청크 10 · **callsAfter 399** · NaN 0 · `trafficBack` worldContent 자식 182 (트래픽 12대 반납 확인) · 재진입 캐시 ms · 전 캡처 **errors 0 · warnings 0 · NaN 0 · 코인 0**.
  - 모바일 390×844: **overlaps [] · clipped [] · overflowX false**.
  - `mobile/tools/build_asset_packs.py --check` OK (core 137.5 MB · geo_kr/jamsil/* 포함 · md5 `774803d4d6959303d73127800b4dcb3f`).
  - 검증 산출물: `tmp/v422/verify.json` · `tmp/v422/metrics.json`.
- **⑩ 스크린샷 (`shots/`)**: `v422_jamsil_bridge_hero.png`(잠실대교 낮 히어로 — 비율 보정 타워·가로등 열·전방 트래픽·격자 하늘) · `v422_jamsil_bridge_night.png`(잠실대교 야간 — 가로등 빛 웅덩이·창문 발광·전방 차량) · `v422_jamsil_aerial_clean.png`(3×3 km 항공 — 한강 Z-Fighting 0·녹지/둔치 밴드·가로수) · `v422_olympic_highway_rich.png`(올림픽대로 — 둔치 녹지·가로수·가로등·트래픽 2대) · `v422_mobile_jamsil.png`(390×844) · 보조: `v422_tower_closeup.png`·`v422_tower_crown.png`(타워·크라운 근접) · `v422_signals_closeup.png`(실측 신호등).
- **한계(정직)**: ① 주행은 6,355 m 루프 RouteTrack 위 — 나머지 drivable 도로는 렌더 전용 ② 지형은 256²(≈11.7 m) 격자 + 30 m SRTM 이라 도로 밖 미세 지형은 부드럽다 ③ 타워 크라운은 실물 '2개로 갈라진 첨탑 + 541 m 스카이브리지'를 형상으로 요약(정밀 CAD 아님), 일몰 프리셋에서 유리 반사와 발광이 섞여 핑크빛으로 보임 ④ 신호등 9개는 정지 형상(점멸/차량 정지 로직 없음) — 실주행 신호는 loop30 전용 ⑤ AI 트래픽 12대는 같은 방향 2차선 주행(충돌·추월·차선변경 없음, 곡률 감응 속도만) ⑥ 가로등은 실제 PointLight 없이 발광 헤드 + 가산 빛 웅덩이 ⑦ 가로수는 저폴리 20면 수관 ⑧ 10 % 경사는 DEM 평활로 맞춘 것이라 램프 옆 지형도 함께 완만해짐 ⑨ ODbL Produced Work 표기는 게임 내 처리(출시 전 법률 확인 필요) ⑩ R2 타일 스트리밍·서울 전역은 다음 단계.

# SNOW DRIFT 3D — V4.21.0 (2027-01-02)

**V4.21 — 「대한민국 1:1 실제 재현」 첫 주행 프로토타입: 서울 잠실 3×3 km 실제 OSM·DEM 1:1 주행 월드 (`worldMode 'geo_kr'`, 기준 `1c8e0a9` → `snow-drift-3d` 브랜치만 푸시, `main`·`jb-weather` 무변경)**

- **① 실제 데이터 런타임 팩 (`assets/geo_kr/jamsil/`, 356.5 KB · `tools/build_geo_kr_pack.py`)**: `tmp/v421_seoul_1to1/` 실측(OSM Overpass 2027-01-02 04:57 KST · AWS Terrain Tiles z15)을 EPSG:5179 경량 런타임 팩으로 패킹 — `meta.json` 4.7K · `roads.json` 74.0K(drivable OSM **906 feature · 136.4 km** · 교량 40 · 터널 25 + 경로 갭 보강 합성 연결 way 2 = **908선 렌더**) · `buildings.json` 141.2K(**1,668동**) · `water.json` 9.6K(한강 2 + 석촌호수(구멍 2) + 연못·성내천 = 12폴리곤 + 하천 5선) · `points.json` 3.2K(신호 9·횡단 194) · `dem.bin` 131.1K(5179 정렬 256×256 int16 cm · 수면 평탄화 · 3×3 이항 평활 ×2) · `route.json` 5.9K. 모든 로드는 `asset_loader.assetUrl()` 경유(웹 로드 합계 **0.36 MB** ≤ 0.6 MB).
- **② 좌표계 (`src/geo_coords.js`)**: EPSG:5179(KGD2002 / Unified CS · GRS80 · lat0 38°·lon0 127.5°·k0 0.9996·FE 1,000,000·FN 2,000,000) WGS84⇄5179 — pyproj 3.8 기준 15점 자체검증 **정변환 최악 1.01 mm · 역변환 최악 3.62 mm**(서울 박스 0.01/0.02 mm), 자오선 수렴 γ(서울 −0.25°)·`tileIndex`·`float32Ulp` 포함. GPU 정점은 로컬 m(원점 = 박스 중심, |v| ≤ 1,510 m → float32 ULP **0.12 mm**; 5179 절대좌표 ULP 6.3 cm 의 1/500).
- **③ 1:1 월드 빌더 (`src/geo_kr_world.js`)**:
  - **지형** 256×256 메시(66,049 정점) + 도로 주변 8→30 m 완경사 그레이딩(노이즈 DEM 2–3 m 융기가 도로를 덮지 않게)
  - **도로** drivable 908선(OSM 906 + 합성 연결 2) → 리본 병합 4버킷(간선 고속 trunk · 간선 일방 · 간선 양방 · 이면도로, 캔버스 차선 텍스처) + 교량 난간 1버킷 = **5 드로우콜**; `br=1` 교량은 앵커(수면 +5.5 m 또는 DEM) 사이 선형 데크, 램프·링크 폭 최소 6.5 m·주행 way 7.0 m 보정(OSM lanes 부재)
  - **건물** 1,668동 압출 → 외벽 1 + 지붕 1 = **2 드로우콜**(창문 타일 텍스처 + emissiveMap → 시간대별 창문 점등) + **롯데월드타워(OSM h=555 m) 전용 유리 타워**(몸체·발광 크라운·첨탑 = 3 드로우콜)
  - **수계** 12폴리곤(구멍 포함) 삼각화 1 드로우콜 (물결 노멀 셰이더 · 폴리곤별 수면 고도 — 한강 8.89 · 석촌호수 13.09 m)
  - 합계 **정점 138,323 · 삼각형 180,008 · 빌드 124–187 ms(1회) · 데이터 로드 ~0.6 s(356 KB)**
- **④ 주행 (`buildGeoRouteTrack` — 기존 `track` 계약 그대로)**: 잠실대교 남단 → 송파대로 고가 램프 → 인터체인지 램프 → 올림픽대로 동행 → 동측 회차 → 올림픽대로 서행 → 잠실대교 진입 램프 → 잠실대교 북상 → 북단 회차로 → 잠실대교 남하 **6,355.2 m 폐루프(34 way · 구간 도로명 송파대로/올림픽대로/자양로)** — 경로 147 정점의 실제 OSM 중심선 최대 이탈 **0.07 m**(평균 0.021 m). OSM 분절 갭 2곳(25.0 m · 13.7 m)은 합성 연결 way 로 보강. 고도 14.39–30.81 m · 잠실대교 데크 14.39 m(한강 수면 8.89 → 여유 **5.5 m**) · 최대 경사 22.5 %(s 3,680 — 램프 접속부 25 m DEM 단차, 한계로 명시).
- **⑤ 모드 전환·HUD**: `≡` → **서울 잠실 1:1 실제 지도** 원클릭 입장/퇴장(`__game.geo.{enter,exit,state,aerial,latLimits}`), 진입 시 loop30 월드 은닉 · `track` 교체 · floating origin 정지(로컬 절대좌표) · 도심 바이옴 · 낮(맑음) 기본(시간대를 바꾸면 창문 발광·물 반사 연동). 미니맵 = **실제 잠실 윤곽**(한강 · 석촌호수 · 도로망 · 주행 루프 · 지명 5개), HUD AREA = 현재 도로명(`자양로 · 교량`), 하단 상시 출처 표기(© OpenStreetMap contributors ODbL 1.0 · AWS Terrain Tiles · 2027-01-02 스냅샷), 크레딧 모달에 지도·DEM 카드 추가.
- **⑥ 검증 (`tools/capture_v421_geo.py` — smoke·hero·drive·aerial·night·mobile·verify)**: chase 프레임 **99 드로우콜**(예산 600 여유 83 %) · 항공 프레임 90 · 정지→3초 **90.6 km/h** 실제 주행 · lat 한계 ±6.55 m(현재 도로 폭) · 퇴장 후 loop30 복귀(L 30,000 · biome city · 청크 10개 빌드 · 489콜 · NaN 0 · 코인 0) · 재진입 1–5 ms(캐시) · 전 캡처 **errors 0 · warnings 0 · NaN 0 · 코인 0**, 모바일 390×844 **overlaps 0 · clipped 0** · `mobile/tools/build_asset_packs.py --check` 통과(core 137.5 MB · geo_kr/jamsil 반영).
- **⑦ 스크린샷**: `shots/v421_jamsil_bridge_hero.png`(잠실대교 남하 — 한강·롯데월드타워 555 m·스카이라인) · `shots/v421_olympic_highway_drive.png`(올림픽대로 4차로 주행 — 잠실 아파트 스카이라인·미니맵·HUD) · `shots/v421_jamsil_aerial_overview.png`(3×3 km 항공 뷰 — 한강·잠실대교·석촌호수·타워·올림픽공원) · `shots/v421_mobile_jamsil.png`(390×844) · 추가 `shots/v421_jamsil_night_windows_extra.png`(야간 창문 발광).
- **한계(정직)**: ① 주행은 6,355 m 루프 위 RouteTrack(중심선 + 도로 반폭 corridor) — 나머지 drivable 도로는 렌더만 되고 자유 주행 불가 ② 트래픽·NPC·미션·정비 시설은 loop30 전용(지오 모드에서 숨김) ③ 터널(tn 25선)은 지형 절개·포털 없이 지표면 도로로 표시 ④ 건물 71 %의 높이는 OSM 기본값 ⑤ DEM은 ~30 m SRTM 보간본(램프 접속부 최대 22.5 % 경사) ⑥ ODbL·DEM 출처는 게임 내 표기, Play 출시 전 법률 확인 필요 ⑦ R2 타일 스트리밍·서울 전역 타일은 다음 단계.

# SNOW DRIFT 3D — V4.20.0 (2027-01-02)

**V4.20 — V4.19 눈 검수 물웅덩이·슬러시·블랙아이스 데칼 폴리시 + Capacitor 8 네이티브 Android 프로젝트(실측 APK 빌드) + 에셋 분할 스트리밍 어댑터 (기준 커밋 `f246bcf` → `snow-drift-3d` 브랜치만)**

- **① 노면 해저드 데칼 전면 교체 (`src/surface_physics.js` · `src/main.js`)**: V4.19의 단색 반투명 타원(`#05121e` 0.9 = 가장자리까지 꽉 찬 검은 타원)을 **256² `CanvasTexture` + 방사형 알파 프로파일**로 교체. `SF.PATCH_DECAL_STYLES` · `SF.decalAlphaAt(id, r)` 순수 함수(중심 0.58 → r 0.88에서 0.07 → r 1에서 정확히 0, 단조 감소)로 3종을 따로 그린다.
  - **물웅덩이 `v419SurfaceDecals`**: 짙은 회청색 `rgb(20,34,50)` 물막 + 위쪽 하늘 반사 셰인(`rgb(170,204,234)` α 0.15) + 글린트 2개. 실측 텍스처 알파 = 중심 148/255(0.58) · 중간 125 · r0.88 18 · 테두리 1 · 모서리 0 (V4.19는 테두리까지 0.9). 풀브레이크 장면에서 ABS 램프 amber `opacity 0.95` 점멸·SURF `수막` 유지.
  - **슬러시 `v419SurfaceDecalsSlush`**: 탁한 회백색 `rgb(168,178,188)` α 중심 0.66 + 결정론적 시드 입자 1,700개(밝은 압설·어두운 진창) + 주행 방향 끌림 자국 30개.
  - **블랙아이스 `v419SurfaceDecalsIce`**: 투명한 청빛 `rgb(118,186,250)` α 중심 0.46 + 서로 다른 위치의 대각 사선 광택 5줄(간격 0.17S) + 기포 글린트 90개 — 실측 중심 `rgb(150,203,251)` α 117 · 바깥 몸통 `rgb(117,186,250)` α 111 — 슬러시(불투명 회백색)와 한 화면에서 구분된다(알파인 s 1,132: 슬러시 1,143·빙판 1,157 동시 표시).
- **② Capacitor 8.7.2 Android 프로젝트 (`mobile/`)**: `npx cap add android`로 실제 생성 → `com.snowdrift3d.app` · `SNOW DRIFT 3D` · `versionName 4.20.0`/`versionCode 42000` · minSdk 24 · compile/targetSdk **36** · AGP 8.13.0/Gradle 8.14.3 · 세로 고정 · 몰입 전체화면(상태바·내비바·컷아웃 숨김) · `FLAG_KEEP_SCREEN_ON` · 권한 `INTERNET` 하나 · WebView `setMediaPlaybackRequiresUserGesture(false)`·텍스트 확대 100% · 골드 엠블럼 런처/적응형 아이콘·스플래시(`mobile/tools/make_icons.py`). 웹 배포 폴더·`index.html` 로딩 경로는 그대로.
- **③ 에셋 분할 스트리밍 어댑터 (`assets/asset_packs.json` + `src/asset_loader.js`)**: `core`(설치 시 · 137.0 MB · ready) + HD 팩 9개(`city_seoul_hd` ≈260MB · `coast_alpine_hd` ≈210MB · `cars_hd_sport` 15종 ≈117MB · `sedan` 9종 · `suv` 8종 · `classic` 6종 · `special` 14종 · `cars_hd_common` · `exhaust_lossless` ≈150MB, `state:"planned"`). 매니페스트는 `mobile/tools/build_asset_packs.py`가 `src/config.js` CARS·`src/assets.js` GLB 표·실제 파일 크기에서 생성(`--check` CI 가드).
  - `assetUrl(p)` 한 겹이 `assets.js`(loadAssets·loadCarGltf·loadNoncarGltf) · `world_kit.js` · `hero_seoul.js` · `character.js` · `exhaust_samples_v415.js`의 모든 로더 경로를 해석 — **웹에서는 입력 문자열 그대로**(부팅 중 147회 해석 전부 무변경) → `errors 0`, **네이티브**에서는 설치된 팩만 `<baseUrl>/<코어 상대경로>`로 치환(PAD on-demand base 또는 CDN `…/packs/<pack>@1/…`), 미설치·부분 다운로드면 코어 1K 경로 폴백.
  - QA 훅 `__game.v4200.assetLoader.{state,url,pick,simulate,clear}` 실측: `gfx_v411/*`·`hdri/*`·`hero_seoul/*`→`city_seoul_hd`, `gfx_v412/*`·`v417/*`→`coast_alpine_hd`, `cars/k_taxi.glb`→`cars_hd_sedan`, `player_car.glb`→`cars_hd_sport`, `audio/exhaust/*`→`exhaust_lossless`; `cars_hd_sedan` 설치 시뮬레이션 → `/packs/cars_hd_sedan/cars/k_taxi.glb`, 미설치 `rgs_bus`는 원래 경로 유지; CDN 베이스 시뮬레이션 → `https://cdn.example.com/packs/cars_hd_sport@1/player_car.glb`.
- **④ GitHub Actions 워크플로(원본 `mobile/ci/github-workflows-android-build.yml`) + `docs/ANDROID_BUILD_GUIDE.md`(=$25 등록·키스토어·IARC·데이터 보안·12명×14일 체크리스트) + `mobile/README.md`**. `workflow_dispatch`(`build_type` both/debug/release) + `snow-drift-3d` 경로 필터 push, 디버그 APK 상시 · 서명 AAB/APK는 Secrets(`ANDROID_KEYSTORE_BASE64`·`KEYSTORE_PASSWORD`·`KEY_ALIAS`·`KEY_PASSWORD`) 있을 때만 · `aapt2`/`apksigner`/AAB 검증 내장. **⚠ 활성화 1단계 수동**: 이 GitHub 연결(Pickle)에 `workflows` 권한이 없어 루트 `.github/workflows/android-build.yml` 을 만드는 푸시는 GitHub가 거부한다(`refusing to allow a GitHub App to create or update workflow … without workflows permission`) → GitHub 웹 ▸ Add file ▸ Create new file ▸ 이름 `.github/workflows/android-build.yml` ▸ `mobile/ci/github-workflows-android-build.yml` 내용 붙여넣고 커밋(1분) 또는 연결에 Workflows 권한 추가. 그때까지 Actions는 돌지 않는다.
- **⑤ 실측 빌드 (이 서버에 Node·JDK·Android SDK가 없어 임시 설치 후 실제 컴파일)**: 디버그 **APK 121,676,218 B (116.0 MB)** — `aapt2`: `com.snowdrift3d.app`·`versionCode 42000`·`versionName 4.20.0`·`targetSdkVersion 36`·권한 INTERNET+AndroidX 자동 서명 권한뿐 · `apksigner`: v2 서명 검증 OK · `zipalign`: OK · APK 안 `assets/public/index.html`·`config.js`·`asset_loader.js`·`asset_packs.json` md5 = 소스 일치. **미서명 릴리스 AAB 118,390,012 B (112.9 MB)** — `bundleRelease` 성공(`BundleConfig.pb`·`base/manifest/AndroidManifest.xml`·`base/assets/public/*` 포함), 키스토어만 넣으면 서명된다. 빌드된 APK: `/workspace/downloads/snowdrift3d-v4.20.0-debug.apk`.
- **⑥ 검증**: `tools/capture_v420.py` (puddle · snow · mobile · verify) + `tools/check_v420.py` **30/30** — 전 캡처 **errors 0 · warnings 0 · NaN 0 · 코인 0**, 타이틀 `SNOW DRIFT 3D — V4.20.0`, 1280×800 `clipped 0 · overlaps []`(점유율 10.09% / 픽셀 12.42%·12.07%), 모바일 390×844 **clipped 0 · overlaps []**(점유율 17.13% / 픽셀 15.03%). `functest.py`는 제목 문자열만 V4.20.0 일괄 갱신.
- **스크린샷**: `shots/v420_puddle_soft_fix.png`(부드러워진 물웅덩이 + ABS 92 km/h 점등) · `shots/v420_alpine_ice_slush_fix.png`(슬러시 = 회백색 입자 · 블랙아이스 = 청빛 유리 광택) · `shots/v420_mobile_portrait.png`.
- **미완/한계**: ① HD 팩 페이로드는 매니페스트 선언만(`state:"planned"`) — PAD 에셋 팩 모듈·`AssetPackPlugin`·R2 다운로더는 M1~M3 ② GitHub Actions는 이 환경에서 트리거·실행 로그 확인 불가(저장소 Actions API 403) — 워크플로 단계는 로컬 실측 빌드로 동일 재현 ③ 서명 키스토어 미설정 → 릴리스 AAB는 미서명 ④ 실기기·에뮬레이터 부팅은 미확인(이 서버에 KVM·기기 없음) ⑤ `.github/workflows/android-build.yml`은 연결 권한(`workflows`) 부족으로 저장소 루트에 푸시하지 못해 `mobile/ci/`에 원본만 커밋됨(위 ④의 1분 수동 활성화 필요).

# SNOW DRIFT 3D — V4.19.0 (2027-01-02)

**V4.19 — 사계절 전 날씨 4바퀴 노면·제동 물리(ABS) + 0원 오프라인 한국 도로 주행 AI + V4.18 눈 검수 잔여 2건 (기준 커밋 `fff744f` → `snow-drift-3d` 브랜치만)**

- **사계절 노면 물리 (`src/surface_physics.js` 신규 순수 모듈)**: 노면 7종 μ — 마른 1.00 · 터널 1.00 · 젖음 0.72 · 물웅덩이/수막 0.45 · 슬러시 0.30 · 눈길 0.38 · 블랙아이스 0.22 (+스노우체인 배수 dry 0.96 / wet 1.02 / slush 1.35 / snow 1.55 / ice 1.78). 바퀴별 FL/FR/RL/RR μ를 **연속 보간**(하강 τ 0.16 s · 회복 τ 0.30 s, 터널 진출입 블렌드) — 물웅덩이 진입 시 최대 프레임 변화 **0.0158**(점프 없음). 결정론적 해저드 패치(해시 sin): 젖음 도심 s 24,648·25,052·25,927(수막 lat ±1.9, 반길이 11.5–19.1 m), 눈길 s 1,143/1,157/1,426/1,450/1,839/2,102/3,135/3,846/4,056(슬러시·빙판). 도로 위 패치는 `v419SurfaceDecals`(물웅덩이, 어두운 타원 10) · `v419SurfaceDecalsSnow`(슬러시·빙판, 청회색 셰인 10) InstancedMesh 2개로 시각화.
- **편하중 쏠림**: 한쪽 바퀴만 수막/슬러시에 들어가면 좌우 μ 차이로 당김·요 토크 — 실측 좌측 수막 0.42 vs 우측 젖음 0.72에서 풀브레이크 시 **pullLat 1.42–1.47 m/s² · yawTorque 0.26–0.27**, latVel −0.01 → +0.18 m/s(0.4 s). 가속 중에도 같은 항(0.35 계수).
- **ABS·제동 거리·AWD 분리**: 풀브레이크 시 마찰 한계를 넘는 페달 요구가 들어오면 ABS 개입(9.5 Hz 펄스 0.94–1.0, 10 km/h 이상) → HUD 기어행 황색 `ABS` 램프 점멸(실측 opacity 0.92–0.95). 제동 거리(100→0 km/h, 모듈 `simulateBraking`): **마른 11.94 m(0.88 s, ABS 0) · 젖음 17.08(1.25, ABS 1.12 s) · 수막 27.34(2.00, 1.80) · 눈길 32.38(2.37, 2.13) · 블랙아이스 55.95 m(4.09, 3.68)**, 평균 감속 31.6 / 22.22 / 13.89 / 11.72 / 6.79 m/s². 게임 내 실주행(100→0, 911, 테스트 훅 키 이벤트) **11.60 / 16.28 / 31.07 / 53.85 m**, ABS 프레임 0 / 66 / 124 / 214. 출발 트랙션 상한(μ·15 g, AWD ×1.32): 0→50 km/h **AWD vs RWD** — dry 1.16 vs 1.16 s · wet 1.16 vs 1.29 · hydro 1.56 vs 2.06 · snow 1.85 vs 2.44 · ice 3.19 vs 4.21 s(상한 19.8/15, 14.26/10.8, 8.91/6.75, 7.52/5.70, 4.36/3.30 m/s²). **제동 법칙은 구동방식과 무관**(AWD도 2WD와 동일하게 제동·횡그립 미끄러짐). 마른 노면(μ 1.0)에서는 요구=한계라 ABS 미개입·V4.18 감각 유지. V4.5/V4.2.2 기존 그립 시험값은 레거시 그대로 두고 횡방향만 `gripLatMul`로 상대 보정.
- **HUD**: 기어행 `ABS` 램프, 하단행 `SURF`(마름/젖음/수막/슬러시/눈길/빙판, warn·hydro 색), 좌상단 스크림을 소프트 그라디언트로 바꾸고 라벨을 밝게 + 다크 드롭섀도를 보강(밝은 설경·모바일 대비 개선). 점유율(같은 프레임 HUD on/off 픽셀 diff): ABS 빗길 **10.09 %/12.41 %**, 알파인 **10.09/11.62**, 도심 AI **10.98/9.51**, 암행 **11.46/12.92**, 모바일 390×844 **17.13/15.04**(V4.18 15.04 유지, 모바일은 큰 스크림 없이 텍스트 대비로 해결).
- **0원 오프라인 도로 AI (`src/road_ai.js` 신규)**: IDM 추종 + 깜빡이 점등 후 간격 확인 차선 변경(1.15 s 점등 → 변경, 0.85 s 양보) · 끼어들기(cut-in) · 플레이어 고속 접근/경적(`KeyI`) 시 우측 양보 · 급감속(>4 m/s²) 시 비상등 2.6 s · 앞차 브레이크등 감지 시 연쇄 제동(26 m 이내). 차량등은 `v419TrafficLamps` InstancedMesh 1개(차량 18×4등=72 인스턴스, `makeGlowTexture` 발광 + 가산 혼합) → **드로우콜 +1**.
  - 실측 로그: **끼어들기** signal(L) → 1.15 s 후 change(lat 3.6→0.43…) → laneDone, cuts 1 · **고속 접근 양보** signal(R, gapBehind 23 m, closing 9.98) → laneChange 3.6 · **경적 양보** signal(R, horn true) → laneChange · **저속 연쇄 급정거**(43 km/h, 정지 장애물 9 m 앞 선두차): 선두 hardBrake 10.5 m/s²(위험등) → 후속 차 **chainBrake 8.42 m/s²**(gap 13.41 m, 위험등) → 둘 다 정지 후 정체 차선에서 앞지르기 깜빡이.
- **스마트 암행순찰차 (`src/v411_seoul.js`)**: 과속 감지 시 경광등·사이렌과 함께 **warn → overtake(옆 차선 가속해 앞지르기) → block(앞에서 10–14 m 차간 유지·속도 맞춤) ↔ pincer(플레이어가 옆 차선으로 빠지면 나란히 붙어 가장자리 압박)** 상태기계. 실측 phaseLog — warn(t 23.45, ds −26) → overtake(t 24.35, ds −30, v 33.2) → block(t 28.80, ds +11, v 45.5); 플레이어가 옆 차선으로 나서면 t 44.73 **pincer**(ds +14, v 38.1). 수배 0·탈출 시 cruise 복귀·쿨다운·벌금/단속 로직은 기존 그대로. 상단 배너는 5 s 후 컴팩트(`차단 기동 · 수배 1성 · 벌금 30만 원`)로 전환.
- **도심 보행자 안전 (`src/npc.js`)**: 횡단보도마다 별도 `crossers` 24명(도심 청크 59–74) — 차로가 비면 1.1 s 후 횡단, 차가 접근(플레이어·트래픽 모두, 속도 비례 1.25 s 예측)하면 0.22 s 정지 → 가장 가까운 연석으로 3.3 m/s 후퇴. 실측: lat −2.46 cross → freeze(dodges 1) → retreat → lat −9.9 wait, stats crossed 1/dodges 2. 인도 NPC도 속도 비례 선행 회피(기존 15 m → 최대 15+(v−4)·1.45 m, 30 m 밖 25 m/s 접근에도 lat −10.6→−12.28 후퇴).
- **V4.18 잔여 2건**: ① `rgs_bus` 1p — 운전자 모델(피부 `material_90`·머리 `material_91`·셔츠 `5i58rw_8`)을 cockpit 전용 숨김 + eye z −5.26→−5.34(8 cm)로 남은 깃 조각까지 화면 밖 → 머리·팔·손 없는 깔끔한 운전석(상단 프레임은 V4.18과 동일). ② 밝은 설경·모바일 좌상단 라벨 가독성 — 스크림 소프트 그라디언트 + 라벨 밝기·드롭섀도 보강.
- **검증**: `tools/capture_v419.py` (abs_wet · ice_alpine · traffic_ai · undercover · bus · mobile · verify · puddle · chainlow) — 전 캡처 콘솔 **errors 0 · NaN 0 · 코인 0**, 1280×800 overlaps [], 모바일 390×844 clipped 0·overlaps []. 드로우콜(HIGH, renderFrame 누적): ABS 빗길 **670**, 서울 야간 트래픽 0 **688**, AI 13대 **913** (차량등 +1). `verify.json`·`puddle.json`·`chainlow.json`·`metrics.json`을 `tmp/v419/`에 저장.
- **스크린샷**: `shots/v419_abs_wet_braking.png` · `v419_ice_alpine_spin.png` · `v419_smart_traffic_ai.png` · `v419_smart_undercover_chase.png` · `v419_bus_int_clean.png` + 보너스 `v419_mobile_hud_portrait.png`.
- **미완/한계**: ① 알파인 눈길 드리프트에서 타이어 자국은 발광 30회 확인했지만 흰눈 대비가 약해 스크린샷에서 잘 안 보임(스킬·스모크 위주). ② `functest.py` 전수는 이번에도 미실행(제목 문자열만 V4.19.0으로 일괄 갱신). ③ SwiftShader 장시간 세션에서 간헐 페이지 크래시가 있어 전체 verify는 재시도로 통과했고, 물웅덩이·연쇄제동은 별도 단축 태스크(`puddle`·`chainlow`)로 분리. ④ 슬러시/빙판 도로 패치는 각각 같은 청회색 셰인 하나로 표현(구분 색 없음). ⑤ AI 차량끼리 물리 충돌은 없음(감속만, 차선 변경은 안전 간격 확인 후 실행/취소). ⑥ 모바일 390×844 점유율 15.04 %로 V4.18과 동일(스크림 추가 시 20 %로 늘어 제외).


**V4.18 — UI/HUD/페달/상점 전면 미니멀 리디자인 + 시네마틱 라이팅·대기감 + `muted.io` 실녹음 배기음 전 52종 통합**

- **미니멀 다크 글라스 HUD (`index.html` V4.18 블록, GT/CarX/Forza 방향)**: 좌상단 큰 스크림(368×258 → 252×136)·플랫 숫자 클러스터(속도 76→58px, 얇은 rpm/연료/체력 2px 바, 슬림 지갑 23px), 우상단 원형 레이더 176→118px 반투명, 코스 배너(`#v411Route`)는 출발 3초만 `intro`로 확장 후 자동으로 슬림 배지(240×38)로 축소(`v411_seoul.js` 3초 타이머), 페달은 반투명 알루미늄/카본 윤곽(데스크톱 58×92·가스 116, 모바일 42×60·78), 핸들 176→138px, 1인칭(`body.cam-cockpit`)은 스크림만 진하게 하고 클러스터 0.9·레이더 92px/0.66·핸들 0.42·페달 0.5로 낮춰 3D 실내를 앞세움. 모바일 390×844 전용 규격 재배치. 타이틀·상점·모달은 통일 타이포·금색 포인트·정돈된 간격(`word-break: keep-all` 유지, 기존 ID·테스트 훅 전부 보존).
- **화면 점유율 실측 (같은 프레임 HUD on/off 픽셀 diff + 요소 박스 합집합)**: 서울 빗길 3인칭 1280×800 **18.34% → 8.40% (박스 합집합 22.34% → 10.87%)**, DB11 1인칭 5.58%, 알파인 낮 9.82%, 모바일 390×844 **26.21% → 15.04% (합집합 22.63% → 17.13%)**, 전부 `clipped 0 · overlaps []`.
- **시네마틱 라이팅·색보정 (`src/post.js`, `config.js`, `hero_seoul_post.js`)**: ACESFilmic 입력 노출 1.14→1.02, 하이라이트 블룸 문턱 1.05→1.24(낮 전용)·강도 0.30→0.20, S커브 콘트라스트 0.20→0.34, 섀도 쿨/하이라이트 웜 분리·비네트 강화. 낮 프리셋(알파인) 태양 4.8→3.45·헤미 0.34→0.28·env 0.50→0.46·안개 0.00042→0.00026로 과노출 완화(장면 중앙 평균 휘도 0.808→0.734, 대비 std 0.198→0.220), 해안/노을 태양 4.0→4.35·안개 짙게·env 조정, 도심 야간은 어둡지 않게 유지하며 대비 강화(히어로 서울 포스트 S커브 0.20→0.27).
- **도심 다양화 + 드로우콜 절감 (`src/world_kit.js`)**: 비히어로 도심 상가 패턴에서 `korean_shop`(담미안경) 25%→10%(1/10)로 줄이고 `samhui_restaurant`·`random_street` 실체적 건물 비중 확대 + `asian_shop_2/6/11` 추가로 6종 점포·±1.7° 회전 지터, 중층 뒤편 2→3동·원경 블록 2동(회전·스케일 1.75~2.6)으로 다양화. 뾰족한 옛 `skyscraper` GLB는 비히어로 도심 키트에서 **퇴출**(히어로 1 km는 원래 별도 시스템·무변경). 활성 ±2청크 창 전체를 템플릿·재질당 **InstancedMesh 1개**로 병합(청크별 5중 버킷 → 창 단위 1버킷) — 도심 키트 버킷 **125 → 29**.
  - 드로우콜 실측(HIGH·맑음·낮·911 추격·트래픽 0): s 25,200 **808 → 562**, 26,400 **777 → 732**, 27,500 **957 → 698**, 29,500 **891 → 648**.
- **`rgs_bus` 1인칭 상단 가림 완화 (`src/car_meta.js`)**: eye `[−0.45, 1.50, −5.26]` → `[−0.45, 1.44, −5.26]`, pitch −0.21 → −0.29 — 상단 VIETATO 보드·회색 박스가 화면 상단을 덜 덮고 도로·대시·핸들이 시야에 남음(`shots/v418_bus_int_fix.png`).
- **`muted.io` CC0 실녹음 배기음 전 52종 연결 (`src/exhaust_samples_v415.js`)**: V4.15 게이트 5종만 적용되던 실녹음 레이어를 전 차종으로 개방(게이트는 외관 피니시 전용으로 유지) + 미등록 차종 추론 폴백. 감사 결과 **52/52 매핑 · 50/52 실녹음(12계열: flat6 2 · i6 4 · v6 6 · i4_turbo 4 · i4_na 3 · i3_turbo 2 · v8_muscle 5 · v8_sc 7 · v10 2 · v12 3 · f1_v10 1 · diesel 11) · EV 2종(`ev`, `rgs_van`)은 녹음 없음 → 합성 인버터 톤(ev_whine) 유지**. 합성 베이스는 기존대로 5종 게이트 차량=V4.15 계열 합성, 나머지 47종=기존 6프로파일 합성 위에 실녹음 레이어를 얹는 구조(정직 기록).
- **검증**: `tools/capture_v418.py` (seoul · cockpit · alpine · mobile · title_shop · citystats · audio · bus) — 각 캡처 콘솔 errors 0 · `NaN` 0 · `코인` 0, 모바일 390×844 `clipped 0 · overlaps []`. 신규 의존성·외부 에셋 0. `tools/functest.py`는 타이틀 문자열만 4.18.0으로 갱신(전수 실행은 미실행 — SwiftShader 장시간 세션 제약).
- **스크린샷**: `shots/v418_hud_chase_seoul.png` · `v418_hud_cockpit_db11.png` · `v418_alpine_day_contrast.png` · `v418_mobile_hud_portrait.png` · `v418_title_and_shop.png` + 보너스 `v418_bus_int_fix.png`.
- **미완/한계**: 일반 도심 드로우콜은 648~732로 여전히 ≤600 예산 초과(기존 절차 도심·civic·부대시설 몫) · 도심 점포 `asian_shop_*` 일부는 깊이 1.5m 내외의 파사드 패널이라 정면 외 측면 시야에서 얇게 보임 · `skyscraper`는 히어로 1 km에만 남음 · 모바일 점유율 17.13%는 데스크톱(10.87%)보다 높음(터치 조작부 크기 유지 때문) · 실기기 GPU FPS 미측정(SwiftShader) · `muted.io` 68샘플 원본 WAV 팩(로그인 필요)은 여전히 미사용, 공개 프리뷰 실녹음 파생 루프 12종 그대로.

# SNOW DRIFT 3D — V4.17.0 (2027-01-02)

**V4.17 — 나머지 29 km 전 권역 실사 GLB 교체 + V4.16 잔여 폴리시**

- **알파인 / 휴게소 권역**: 저폴리 절차 나무(`firs`)·바위(`alpineRocks`)·검은 상자 집(프로퍼티 외벽 `alpine`/`rest`)을 스킵하고 **실사 GLB**로 교체 — 스위스풍 샬레(`chalet_a`)·눈 덮인 통나무 산장(`chalet_b`)을 프로퍼티 풋프린트·pad·yaw 그대로 배치(콜라이더·실내 무변경), 실사 소나무(`pine`)·전나무(`spruce`) 2종 InstancedMesh(약 11 m 간격·유지율 0.62), `rock_face`/`rock_boulder` 암석 노출. 스키장·랜드마크·civic·휴게소 건물은 기존 PBR 유지.
- **해안 / 선셋 마리나 권역**: 절차 야자 카드(`coastPalms`)·해안 바위(`coastBoulders`)·절차 등대 타워(`lighthouse`) 스킵 → 실사 야자 2종(`palm_a`·`palm_b`, 34 m 간격·유지율 0.56, 좌우 교차) + 실사 등대(`lighthouse_a`, `lm-lighthouse-11` 앵커 s 20,920, 18 m) + 좌측 절벽 `rock_cliff`/`rock_face`·우측 숄더 `rock_boulder`. 해안 빌라 외벽(V4.0 PBR)은 유지.
- **고속도로 접근 / 터널 / 도심 외곽**: 터널 접근부(청크 30–35 보어 제외)에 소나무·실사 가로등(`street_lamp_01`)·제한속도 표지(`road_sign_speed60`), 도심 비(非)히어로 구간(청크 59 일부 [23,600–23,800], 62–74)에 기존 `hero_seoul` 실사 GLB 재사용 — 상점 4종(`korean_shop`·`asian_shop_1`·`asian_shop_4`·`samhui_restaurant`) + `random_street` 중층 뒤편 + `skyscraper` 원경 스카이라인 + 가로등·유틸박스·쓰레기통·주차금지 표지. 절차 도심 타워·평면 네온·상자 가로등(`cityTowers`/`cityNeon`/`cityLamps`)은 해당 구간에서 스킵. 히어로 1 km(23,800–24,800)와 그 인접 청크 60·61은 무변경.
- **주택 5룸 실내 실사 가구**: `properties.js` 멀티룸(타운하우스·단독주택·샬레·빌라·아파트·펜트하우스)의 상자 침대·주방 카운터·욕실 세면대/거울 → GLB `bed_a`(더블 침대)·`kitchen_b`(키친 풀세트)·`bath_vanity`(세면대+거울)·`bath_toilet`(변기, 충돌 blocker 추가). 원룸 스튜디오(`studio`)는 `bed_a`·`kitchen_c`(싱크 아일랜드). GLB 미로드 시 기존 절차 상자 폴백(`v417FurnReady()`), 에스프레소 머신 상호작용 좌표를 GLB 카운터 위로 보정.
- **경량화 & 스트리밍**: 신규 `assets/v417/` **21 GLB 16 MB**(Sketchfab CC BY 4.0 18종 + 여유 `lighthouse_b`·`rock` 3종), 전부 `gltfpack -cc -kn -km -ke -tw -tl 1024 -vpf`(1×1 텍스처 16×16 업스케일, 정점 알파 MASK 0.35) + 재질별 병합. `src/world_kit.js` 신규 — 권역별 **LRU 2존** 템플릿 로딩/해제(전환 시 이전 권역 GPU 자원 dispose), 활성 청크 ±2(5청크) InstancedMesh 버킷, 권역별 지연 로드(부팅 시 현재 권역만). 키트 인스턴스는 layer 2(평면 반사 패스 제외)·`castShadow=false`로 추가 드로우콜 최소화.
- **V4.16 잔여 폴리시**: ① `rgs_bus`(VANGUARD VG-B12 Cityline) 1p eye `[−0.45, 2.25, −4.40]`가 앞유리 위 지붕에 있어 흰 지붕만 보이던 문제 → 실측 `[−0.45, 1.50, −5.26]`, `cockpitPitch −0.21`(핸들·계기판·앞유리 도로 시야 확보). ② `rgs_suv`(Sienna XLE → VALKEN V-X5 Familie) 스티어링 허브의 잔존 Toyota 엠블럼 위에 **VALKEN 금색 V 원형 3D 엠블럼 커버**(`CircleGeometry` + `makeWheelEmblemTexture`, 차체 로컬 실측 좌표)로 데브랜드. ③ `tmp/v416_fleet/models/2023_porsche_911_gt3_rs`는 V4.16 기록대로 별도 ID 검토만(스타터 911 리그 보호 — 이번에도 미반입).
- **부수 수정**: `v49Island`(395 메시 프라이빗 아일랜드)가 먼 해안 지점에서도 카메라 프러스텀에 들어와 매 프레임 그려지던 누수 → `world.farCull`(s 22,400, 반경 1,300 m) 등록(해안 s 20,825 드로우콜 826 → 431).
- **검증**(1280×800 HIGH · 트래픽 0 · `tools/capture_v417.py`, SwiftShader): 알파인 s 2,150 **468 calls** · 해안 s 20,825 **431** · 고속 접근 s 14,846 **502** · 도심 히어로 s 24,200 **592** · 도심 경계 s 23,700 **524** · 휴게소 s 7,600 **610** · 일반 도심 s 25,200/26,400/27,500/29,500 **808/777/957/891**(키트 100–125 포함, 나머지는 기존 절차 도심·civic·부대시설 — 600 예산 초과 지점은 한계 참조). 콘솔 errors 0 · body NaN 0 · 코인 0 · 모바일 390×844 HUD `clipped 0 · overlaps []`. 신규 33 템플릿(키트 23 + 재사용 10) 로드 실패 0, 실내 가구 9종 로드 OK.
- **스크린샷**: `shots/v417_alpine_chalet_forest.png` · `v417_coastal_lighthouse_palms.png` · `v417_highway_suburb_props.png` · `v417_home_real_furniture.png`(3분할) · `v417_bus_int_fixed.png` + 보너스 `v417_city_glb_shops.png` · `v417_suv_hub_debrand.png` · `v417_mobile_city.png`.
- **미완/한계**: 일반 도심(비히어로)은 절차 청크·civic·부대시설(세차장 등)만으로 이미 650+ calls라 키트(+100~125)를 더하면 780–960 calls로 ≤600 예산 초과(히어로 도심·알파인·해안·고속 접근은 달성) · Poly Haven 미사용 CC0 패키지 변환은 미착수(재사용은 기존 `hero_seoul` GLB로 대체) · 해안 빌라 외벽·도심 가로수(자카란다 카드)·터널 보어 셸은 절차 유지 · 야자/바위 밀도는 트라이 예산 위해 원본 배치보다 성김 · 바위 GLB는 `-si` 감면본 · `lighthouse_b`·`bath_tub*`·`bath_set`·`bed_b`은 뱅크 예비(미배치) · `tools/functest.py` 전수 미실행(타이틀 문자열만 V4.17.0 갱신).

# SNOW DRIFT 3D — V4.16.0 (2027-01-01)

**V4.16 — V4.15 눈 검수 결함 3건 수정 + 실사 3D 실내 GLB 7종 교체 반입**
- 결함① 카메라 부착 1p 와이퍼가 3인칭/외관/드론/근접 오버라이드 컷에서 공중에 뜨던 문제: `updateCamera()`가 실제로 콕핏 눈높이에 카메라를 놓은 프레임에만 참이 되는 `cockpitCamActive`를 도입해 와이퍼·V4.4 실내 LED 리그를 그 값에만 묶음. 추격·보닛·시네마·조수석·드론·`?cam=closeup`·쇼룸·포토에서 `visible=false` 실측.
- 결함② DB11·M8 내비가 반전/역상으로 보이던 문제: 두 모델의 Sketchfab 아틀라스는 세로 반전(v=0 아래) 저장이라 V4.15의 수평 미러 보정이 잘못된 가정이었음. 디스플레이 좌표에서 정방향으로 다시 그려 `db11_gt.glb`·`sturm_m8.glb` 텍스처(내비·계기·뱃지·라이트·실내 아틀라스)를 재작성 → 인게임 1280×800 확대 크롭에서 'VALKEN / DB-V12 GT', 'STURM / S8 COUPÉ' 정독 확인.
- 결함③ 지갑 HUD `1,800만 133원`: `formatKRW(n, {trimWon:true})`/`formatWalletKRW` 추가 — 10만 원 이상 잔액은 만원 미만 잔돈을 떼고(`1,800만 원`), 10만 원 미만은 정확 표기 유지. 지갑/상점/폰/연료·세차 패널에 적용, 정확 `formatKRW`는 기록·순위표용 원형 유지.
- 반입 7종(CC BY 4.0, Sketchfab, 가상 브랜드 데브랜드): `rgs_sedan`(VW Passat B5 → APEXON A-70 Klasik) · `rgs_suv`(Toyota Sienna XLE → VALKEN V-X5 Familie) · `k_taxi`(Ford Crown Victoria NY Taxi → IRONCREST IC-4 Citycab) · `lyricsz_jeep`(Land Rover Defender 110 → IRONCREST IC-4 Trailhand) · `rgs_van`(Mercedes Sprinter → APEXON AE-V Cargo) · `rgs_bus`(City Bus FULL INTERIOR → VANGUARD VG-B12 Cityline) · `redcar`(Toyota GR Corolla → APEXON A-1 Compact). 전부 `interior:true` + 실측 `seatEye`/`cockpitPitch`, 바퀴 4륜 그룹(패사트·시에나·택시·디펜더·스프린터·GR 코롤라), `gltfpack`(meshopt+WebP) 경량화(합계 약 22MB/7대), `CAR_META` 크레딧·`ASSETS_LICENSE §33`.
- 미완/한계: `base_911_player_car`(Porsche 911 GT3 RS) 스테이징만(스타터 911 전용 리그 + 포르쉐 데칼 전면 재작성 필요) · `rgs_bus` 바퀴 그룹 미분리 · 시에나 스티어링 허브 엠블럼/패사트 프론트 VW 뱃지 등 일부 실차 상표 잔존 · `rgs_bus` 1p 눈높이는 천장/대시가 크게 보이는 한계 · 대용량 3종은 gltfpack `-si` 감면(택시 50%·밴 45%·버스 50%·GR코롤라 70%) · `tools/functest.py` 전수는 미실행(타이틀 문자열만 V4.16.0 갱신, 지갑 HUD 변경에 맞춰 V3.5 earning 체크 1건 수정).
- 스크린샷: `shots/v416_ext_no_wipers.png` · `v416_db11_m8_screens_fixed.png` · `v416_top3_real_int.png` · `v416_taxi_van_bus_int.png` · `v416_mobile_shop.png` · `tools/capture_v416_fleet.py` 추가.

# SNOW DRIFT 3D — V4.15.0 (진짜 3D 실내 3대 해금 + 신규 CC BY 4.0 고퀄 3D 실내 차량 4종 반입 — VALKEN DB-V12 GT · STURM S8 Coupé · STURM S5 Sedan · KAZE MX-90 Roadster)

> **V4.15.0 (2027-01-01)** — V4.14.0(`ce3e1ce`) 직후: 사용자 확정대로 **숨은 풀 3D 실내 3대 해금 + 신규 4종 즉시 반입(로고 데브랜드 포함)**. `snow-drift-3d` 브랜치 전용, `main`·`jb-weather` 무변경.
> - **숨은 실내 해금**: `k_police`(IRONCREST IC-8 Warden) · `rgs_sports`(KORSEN K-7 Alpsee) = `interior:true` + 실측 `eye`/`cockpitPitch` (공용 리그·가짜 콕핏 제거, 원본 GLB 실내 그대로; rgs_sports 의 구 `cockpitHideMats Pure_Black` 제거). `k_suv_luxury`(VALKEN V-X5 Dom)는 GLB 실측 결과 **운전석 영역 버텍스 0개(외관용 빈 껍데기 실내)** 라 실내 해금이 성립하지 않아 V4.14 승인 `luxury_suv` 콕핏을 유지(정직 기록).
> - **신규 4종(52종 체제)**: `db11_gt` VALKEN DB-V12 GT(아스톤 마틴 DB11, V12) · `sturm_m8` STURM S8 Coupé(BMW M8 F92 Comp., V8) · `sturm_m5` STURM S5 Sedan(BMW M5 F90, V8) · `kaze_miata` KAZE MX-90 Roadster(1990 마쓰다 미아타 NA 오픈톱, I4). 전부 **실제 GLB 안의 입체 3D 실내**(`interior:true`, 실측 eye, 스티어링 피벗/휠 피벗) + `CC BY 4.0` 출처 크레딧(CAR_META → 크레딧 모달 자동 등록).
> - **경량화**: gltfpack 1.3 (`-cc -kn -km -ke -tw -tl 2048 -tl normal 512 -tq 80 -vpf`) → 신규 4종 합 13.9 MB (원본 61 MB → −77%). 정적 메시 재질별 병합(드로우콜: db11 79 · m8 87 · m5 156 · miata 93 prims). **gltfpack 1.3 두 버그 우회**: ① 1×1 텍스처가 78B 초록 WebP 로 치환 → 16×16 업스케일(M5 차내 초록 발광 원인), ② 노드 회전이 있는 스티어링 휠 메시의 int16 위치 양자화 깨짐(DB11·M8) → `-vpf`(float positions).
> - **데브랜드**: Aston Martin/DB11·BMW/M8/M5/M·Mazda/BBS/Bowers&Wilkins/M 스트라이프/번호판 → 가상 브랜드 **VALKEN · STURM · KAZE**(독자 SVG 엠블럼·시트 재도색, `brand_map.js` 10종 브랜드/52종 매핑). 화면·계기판·캘리퍼·타이어·휠캡 텍스처까지 치환, DB11 본넷 레터링 메시는 `hideMats`.
> - **사운드**: 신규 4종을 `V415_APPLIED_IDS` 에 등록 → muted.io CC0 실녹음 배기음 계열(V12·v8_sc·v8_sc·i4_na)+12 계열 합성 베이스+차종 튜닝(`CAR_ENGINE_V415`/`CAR_ENGINE_TWEAK_V415`).
> - **1인칭 폴리시**: 실제 3D 실내 차량의 1p 전용 **중성 돔/대시 보조광**(`cabinDome`/`cabinDash`, 시간대 k 비례, 과노출 방지·차종별 `cabinDomeI/cabinDashI`) + **V4.4 보라 LED/우퍼 링 리그(v44Cabin)를 3D 실내·V4.15 콕핏 차량에서 완전히 숨김** + 계기판·스크린 텍스트 방향 실측 보정.
> - **경제**: `COIN_PRICES` 원화 스케일 — KAZE MX-90 2,600만 원 · STURM S5 1억 3,500만 원 · STURM S8 1억 9,000만 원 · VALKEN DB-V12 4억 5,000만 원. 상점 카드 52장.
> - **검증**: 인게임 7종 1p 콘솔 errors 0 · NaN 0 · 코인 0 · 모바일 390×844 상점 clipped 0/new4 4장 노출(원화 가격) · 5장 스크린샷 `shots/v415_db11_int_ingame · v415_m8_m5_miata_int · v415_hidden3_unlocked_int · v415_new4_ext_seoul · v415_mobile_shop_new4`.

# SNOW DRIFT 3D — V4.14.0 (서울 빗길 1km 영화급 3D 쇼케이스 — 실사 GLB 점포 거리·한글 네온·나트륨 2200K·물보라·UnrealBloom/ACES 포스트 + 터널 입구 3D 키트)

> **V4.14.0 (2027-01-01)** — V4.13.1(`3ce7a2f`) 직후 `"진짜 최선을 다해 또 내가 수정해달라고 하지 않게"`: 서울 야간 빗길 **s 23,800~24,800 1km 구간을 실제 3D GLB 한국 점포 거리로 완전 리메이크**하고, **터널 입구(s 12,000)에 제트팬·비상구·소화전·SOS·LED 3D 키트**를 넣은 V4.14 히어로 쇼케이스. `snow-drift-3d` 브랜치 전용, `main`·`jb-weather` 무변경.
> 신규/수정: **신규** `src/hero_seoul.js`(히어로 1km 월드: GLB 템플릿 40종 로더·재질 정규화·머티리얼별 병합·전역 InstancedMesh·근접 컬링) · `src/hero_seoul_post.js`(EffectComposer: RenderPass HDR HalfFloat → GradePass ACES Filmic·틸 그림자/앰버 하이라이트·S커브·비네트·그레인 → UnrealBloomPass) · `tools/build_hero_seoul_pack.py`(GLB 경량 반입: WebP 재인코딩·버텍스 클러스터 감면·노드/재질 필터) · `tools/make_hero_sign_atlas.py`(2048×2048 가로 29종 + 1024×1024 세로 4종 한글 네온 아틀라스) · `tools/capture_v414.py` · `tools/probe_v414_drawcalls.py` · `assets/hero_seoul/`(GLB 40 + `tex/sign_atlas_h|v.webp` + `manifest.json`, 13.84 MB / 240,183 tri) · `vendor/postprocessing/`(EffectComposer·RenderPass·ShaderPass·MaskPass·Pass·UnrealBloomPass·OutputPass) · `vendor/shaders/`(CopyShader·LuminosityHighPassShader·OutputShader) — **수정** `src/main.js`(히어로 모듈 배선·heroStep·heroPost 렌더 분기·리사이즈·`window.__hero` 레이어 API·크레딧) · `src/world.js`(`world.heroRange` 로 히어로 구간의 상자 타워·평면 네온·상자 가로등 생성 스킵) · `src/v411_seoul.js`(기존 리본 방음벽·상자 가로등·타원 빛 풀을 히어로 구간 [23,800~24,800] 과 터널 입구 [11,830~12,420]에서 제외) · `src/credits_view.js`(`HERO_SEOUL_CREDITS` 37종) · `src/config.js`(`GAME_VERSION '4.14.0'`) · `index.html`(title·legal-foot V4.14.0) · `tools/functest.py`(타이틀 문자열 V4.14.0 갱신).
>
> ① **서울 빗길 1km 3D 거리 (s 23,800~24,800)** — 실제 Sketchfab CC BY 4.0 / Poly Haven CC0 GLB 40종을 WebP+감면으로 13.84MB 에 반입(테마: `korean_shop`·`asian_shop_1/2/4/6/11`·`samhui_restaurant` 한국 점포 7종 237동, `random_street` 4·`modern_residential` 7동 뒤편 중층, `skyscraper` 12동 원경 스카이라인, `subway_entrance`·`payphone`·`no_parking_sign`·`road_sign_*` 4종·`road_barrier(_02)`·`manhole_cover`·`security_camera_01`·`metal_trash_can`·`exterior_aircon`·`utility_box_01/02`·`old_tyre`·`trashbag`·`plastic_crate`·`wet_floor_sign`·`covered_car`·`outdoor_table_set`·`street_lamp_01/02`·`security_light`·`power_box_01`·`airduct_duct/fan`·`electric_cables`·`tunnel_sos`·`fire_hose_cabinet`). 3D 나트륨 컷오프 가로등 22기(44 m 간격·교차)는 절차 병합 지오메트리 + HDR 발광 렌즈 + 글로우 스프라이트 3콜. **한글 네온 간판** 365개(가로 512×256 셀 29문구: 꼼장어·박옥집밥·문두이국수·담미안경·삼호식당·서울포차·24시 편의점·치킨·호프·노래방·당구장·고기집·PC방·미용실·부동산·세탁·커피·약국·주차금지·내부순환로·강남대로·서울역·올림픽대로·홍대·명동·을지로·신촌·종로·용산·서울 지하차도 / 세로 256×1024 4문구: 노래방·서울포차·PC방·당구장)는 아틀라스 2장으로 5콜에 전부 렌더(돌출 세로 간판은 양면 발광면을 프레임 앞뒤 ±3.2 cm 로 띄워 어느 각도에서도 네온이 살아 있음) + 어두운 후면 프레임 병합 1콜.
> ② **터널 입구 3D 키트 (s 12,000~)** — 보어 안쪽(s≥12,006)에만 **LED 바 96개 + HDR 글로우 + 터널 PointLight 2기 추적**, **제트팬 8대**(`airduct_duct`+`airduct_fan` GLB + 노란 가드링·임펠러), **초록 피난구유도등 '비상구 ▶' 9개**(발광 패널 + 그린 글로우), **빨간 소화전 함 5개**, **SOS 전화함 3개 + 블루 글로우**, **케이블 트레이 28개**, 포털 상단 한글 간판 '서울 지하차도'. 터널 부근(±250 m)은 기존 v411 오버레이(나트륨 풀·가로등)를 제외하고 기존 월드의 가산 노면 풀·글로우·환경광·노출/블룸을 자동 완화해 하이라이트 백화를 방지.
> ③ **포스트프로세싱 · 조명 · 대기** — `EffectComposer` 렌더 패스: RenderPass(HDR HalfFloat) → **GradePass**(ACES Filmic 노출 1.06 · 시네마틱 틸 섀도/앰버 하이라이트 · S커브 · 색수차 · 비네트 · 미세 그레인) → **UnrealBloomPass**(threshold 0.88 · strength 0.34 · radius 0.50, 선형 컬러를 최종 화면 패스에서 sRGB 인코딩) · `FogExp2`(도심 0x070C16·0.00094 / 터널 보어 0x00050C·0.0005) · **절차 하늘 셰이더**(짙은 남색 그라디언트 + 느린 구름 2층 + 달·별·도시 수평선 나트륨 헤이즈, 구름 이동은 절차 셰이더 내부로 한정) · **실제 PointLight 리그 8기 고정**(나트륨 2200K 34 cd ×4 · 네온 8 cd ×2 · 터널 LED 12 cd ×2 — 매 프레임 최근접 대상 추적, 생성/삭제 없이 강도만 갱신) · **접촉 그림자(AO 데칼)** Instanced 1콜 · **PBR 보존**(GLB 원본 노멀·러프니스 맵 유지 + 젖은 광택 보정, 감면 모델 40/40 로드).
> ④ **L5 물보라 & 리플** — 타이어 뒤 물안개 빌보드 200풀(속도 8 m/s 이상 방출, 카메라 빌보드·중력·페이드) + 노면 빗방울 리플 링 48풀(Instanced `instanceColor` 페이드) 각 1콜.
> ⑤ **레이어 토글 API** — `window.__hero.setLayer('L1_models'|'L2_pbr'|'L3_sky'|'L4_warm'|'L5_splash'|'L6_post', on)`·`stats()`·`layers()` 로 before/after 증빙 캡처 지원 · 서울 야간 빗길(`seoul_rain`) 프리셋일 때만 표시하고 그 외/저사양(LOW)에서는 기존 연출·`post.js` 1패스로 폴백.
>
> **검증** — `tools/probe_v414_drawcalls.py`(1280×800 HIGH · seoul_rain · night · 911 · 트래픽 0): **도심 s 24,200 = 587 calls** (≤600 목표 달성 · V4.13.1 동일조건 492 대비 +95 = 히어로 1km·포스트 3패스 포함) · 2.73M tris · geo 467 · tex 296 / **터널 s 12,060 = 402 calls** · 0.71M tris · geo 372 · tex 320 — 콘솔 **errors 0 · warnings 0**, body NaN 0 · 코인 0, 모바일 390×844 `routeOverlaps [] · clipped 0`. 자산 40/40 로드 · 인스턴스 389 · 머티리얼 102(노멀맵 있는 원본 59 · 없는 원본 43 — 정직 표기, 러프니스맵 54/48). **스크린샷**: `shots/v414_seoul_1km_hero.png`(1280×800) · `v414_seoul_shops_closeup.png` · `v414_tunnel_entrance_3d.png` · `v414_mobile_portrait.png`(390×844) · `v414_before_after_layers.png`(2560×800 2분할) · `v414_hero_L1/L2/L3/L5_off.png` 레이어 증빙.

> **V4.13.1 (2027-01-01)** — V4.12(`e60b631`) 직후 `"용량 상관없이 진짜 게임처럼 우리 만들어보자"` 1단계: **다음 서울 1km 실사 3D GLB 쇼케이스가 올라갈 엔진 체력(도심 드로우콜 80% 삭감)** 확보. `snow-drift-3d` 브랜치 전용, `main`·`jb-weather` 무변경.
> 신규/수정: `src/world.js`(정적 배치 `batchStaticGroup`·네온 아틀라스 2048×1024·신호등 램프 InstancedMesh·civic 건물 배치·흰색 도로 마킹 단일 InstancedMesh·공유 지오메트리·farCull) · `src/car.js`(911 정적 바디 배치) · `src/main.js`(v410 시설·카밋·전광판 `world.farCull` 등록) · `src/npc.js`(상주 역할 NPC 70 m 컬링) · `src/properties.js`(인접 청크만 표시) · `src/config.js`(`GAME_VERSION '4.13.1'`) · `index.html`(title·legal-foot V4.13.1) · `tools/probe_v413_drawcalls.py`(신규) · `tools/capture_v4131.py`(신규) · `tools/functest.py`(V4.13.1 블록 7체크 + 이름 기반 검사 → 카운터 기반 갱신).
>
> ① **도심 드로우콜 2,684 → 492 (−81.7%)** — 1280×720 HIGH · s 24,200 · 맑음·낮·추격·911·트래픽 0 기준(`tools/probe_v413_drawcalls.py`, V4.12 기준선 재측정 2,684).
>   - **R1 정적 배치**: 도심 청크의 상자·리본·간판·맨홀·배수구·신호등 폴·가로등 랜턴을 (재질 × layers × castShadow × receiveShadow × renderOrder) 버킷별 1메시로 병합 — 청크 빌드 6회 누적 3,201메시 → 142배치(3,184메시 병합), 지오메트리 886 → 385·텍스처 177 → 161.
>   - **R1-c 네온 아틀라스**: 세로 7(160×512)+가로 5(640×160) 간판 12종을 2048×1024 아틀라스 1장으로 굽고 정점 UV를 셀 좌표(flipY 보정·half-texel inset)로 변환 → 간판 최대 12콜 → **청크당 1콜**(forceSinglePass).
>   - **R3 신호등**: 헤드 4개×램프 3개(12콜·임시 재질 12개) → 청크당 `InstancedMesh` 1개(instanceColor) · `updateTrafficLights/forceSignal`이 인스턴스 색을 갱신하고 `tl.red/yellow/green.color` hex 를 유지.
>   - **R4 civic 직업건물**: 도심 civic 4종 426부품 → 79재질 배치(덮개·문·유리·루버·LED·발수광 등) · `civic_<id>` 그룹과 `userData.featureCounts`·`userData.signY`·`userData.dealerGeom` 감사 메타 유지.
>   - **R2/R7 공유·통합**: 타워 안테나 마스트(단위 원통 재사용)·간판 뒷판(공유 box)·마스트/팬/벤트 지오메트리 공유 · 흰색 도로 페인트(점선·가장자리·횡단보도·정지선) 단일 InstancedMesh · 가로등/가로수 인스턴스 유지.
>   - **R5 원거리 컬링**: v410 지하 시설 5곳·절단점 3곳(반경 400 m), 카밋 2곳·전광판 3곳(900 m)을 `world.farCull`로 숨김 — s 24,200에서 v410Factory·chop_a 등 5개 이상 컬링(명시적 숨김 상태 보존) · 상주 역할 NPC 165 → 70 m · 부동산 프롭 청크 ±1만 표시.
>   - **911 정적 배치**: glTF 바디 32메시+엔진커버 14+그릴 배플 6 → 재질별 1메시(휠·스티어링·클러스터·미러·윙·방향지시등·테일바·엠블럼·번호판은 개별 유지, PBR↔toy 소재 스왑·`matKey`·레이캐스트 의미 보존).
> ② **V4.12 눈 검수 폴리시** — 알파인 소나무(`pine_tree_01`) 하단·중간 5단에 카드 3장씩 추가(비대칭 배치)+수관 반경 확대 → 층간 수평 틈 실루엣 개선.
> ③ **1단계 범위 조정(사용자 14:19 결정)** — `ambientCG` 박스용 텍스처 덧칠·`muted.io` 배기음 샘플 테스트는 다음 서울 1km 실사 3D GLB 쇼케이스로 이월(이번 버전은 신규 외부 에셋 0).
>
> **검증** — **V4.13.1 신규 슬라이스 7/7** · V4.12 7/7 · V4.11 9/9 · V4.10.2 3/3 · V4.10.1 10/10 · V4.10 11/11 · V4.6 18/18 · V4.4 27/27 · V4.3 17/17 · V4.1 17/17 · V3.6 28/28 · V3.5 21/21 · V3.1 22/22 · V4.9 10/10 · V4.7 12/12 · V4.1.5 14/14 · errors 0 · warnings 0 (섹션 슬라이스 단독 실행; V3.3 17/18·V4.8 9/10·V3.2 5/7은 이전 버전부터의 단독 실행 아티팩트/구 기대값).
> **프로브 수치표** (`tools/probe_v413_drawcalls.py`, 트래픽 0, 1280×720 HIGH):

| 지점 | V4.12 기준선 | V4.13.1 | 감소 |
|---|---:|---:|---:|
| 도심 s 24,200 (기본 검증) | 2,684 calls · 1.41M tris · geo 886 | **492 calls** · 0.87M tris · geo 385 | **−81.7%** |
| 고속도로 s 15,000 | 598 calls | 317 calls | −47.0% |
| 해안 s 18,880 | 1,173 calls | 1,062 calls | −9.5% |

> **검수 스크린샷 (`shots/`, `tools/capture_v4131.py`)**
> | 파일 | 내용 |
> |---|---|
> | `v4131_seoul_drawcall_after.png` | 1280×800 서울 야간 빗길(s 24,200 · 86 km/h, 트래픽 11대 포함 652콜) — 아틀라스 간판·커튼월·젖은 노면·911 배치 후 외관 |
> | `v4131_alpine_pine_fuller.png` | 1280×800 알파인 설산(낮, s 1,210) — 풍성해진 소나무 수관 |
> | `v4131_coastal_sunset.png` | 1280×800 해안 노을(s 18,860) — 회귀 없음 |
> | `v4131_mobile_portrait.png` | 390×844 모바일 세로 서울 빗길 — routeOverlaps []·clipped 0·NaN/코인 0 |
>
> **한계(솔직)** — ① 파사드·상점 strip 4+4 재질은 UV 타일링 아틀라스 seam 문제로 개별 유지(청크당 +6콜 수준). ② 911 배치로 `body` 자식 메시 수가 줄어 이름 기반 검사 4건을 카운터(`userData.batched`) 기반으로 갱신. ③ V4.13.1 슬라이스는 헤드리스 SwiftShader에서 간헐 크래시가 있어 재시도로 통과(코드 예외 0). ④ ambientCG/muted.io 통합·네이티브 Capacitor·237컷 전수 촬영은 V4.13.2 이월.

---

# SNOW DRIFT 3D — V4.12 (실사 식생·암석 1K PBR·HDRI 스카이 대수술 + V4.11 빗줄기/물광 폴리시)

> **V4.12 (2027-01-01)** — V4.11(`ce733f5`) 위 `"전부 다 퀄리티를 최상으로 올려봐"` 지시의 아트 대수술. `snow-drift-3d` 브랜치 전용, `main`·`jb-weather` 무변경.
> 신규/수정: `src/world.js`(야자·소나무/전나무·자카란다 가로수·암석 PBR·노면 셰이더) · `src/textures.js`(핀네이트 야자잎·야자 줄기·12×8 커튼월 파사드) · `src/assets.js`(1K PBR 7세트·`the_sky_is_on_fire` HDRI·veg 카드) · `src/main.js`(가는 사선 빗줄기 LineSegments·HDRI 하늘돔 하부 마스킹·golden 환경맵) · `src/config.js`(`GAME_VERSION '4.12.0'`, coastal/sunset → `golden`) · `index.html`(`<title> SNOW DRIFT 3D — V4.12.0`) · `tools/prep_veg_v412.py`(신규) · `tools/capture_v412.py`(신규) · `tools/functest.py`(V4.12 블록 7체크 + 기존 기대값 갱신).
>
> ① **실사 식생 전면 교체** — ㉠ 해안 야자: 뭉개진 페인트풍 카드 → **곡선 프론드 리본 지오메트리**(51정점 16분할 V-폴드, 끝으로 갈수록 -0.48 처짐) + **핀네이트 야자잎 텍스처**(512×1024, 중앙 잎축 + 136쌍의 가는 소엽·잎맥) 16장(3단 아치 티어) + 잎자국 링 야자 줄기 텍스처. ㉡ 알파인: Poly Haven CC0 `fir_tree_01` 2K 아틀라스 크롭 **768 px 전나무 카드**(눈 카드 512) + `pine_tree_01` **소나무 카드**(512)를 62:38로 섞은 혼합 침엽수림(소나무 9단 티어×6장+수관 리더, 4개 InstancedMesh). ㉢ 도심 가로수: 회전체 블롭 → `jacaranda_tree` 깃꼴 잎 카드 11장/그루(2종 변형 InstancedMesh, 잎 20+장). ㉣ 수피 `pine_tree_01_bark` 512.
> ② **지형·해안·산악·도로 1K PBR** — `assets/gfx_v412/` 6.3 MB(Poly Haven CC0 1K diff·nor_gl·arm 7세트 + HDRI): 해안 절벽 근접 `rock_face_03` · 상부 언덕 `aerial_rocks_02` · 방파제 숄더 `seaside_rock` + 조수선 **바위 인스턴스** · 알파인 노출암 `rock_wall_02` 인스턴스 · 휴게소 `asphalt_04` · 터널/방음벽 `concrete_layers_02`·`concrete_wall_007` **512→1K**. ARM 팩은 `channel=0`·선형(NoColorSpace), 알베도 sRGB.
> ③ **HDRI 스카이 & 색보정** — Poly Haven CC0 1K **`the_sky_is_on_fire`** 추가: 해안 노을·일몰 프리셋의 **하늘돔 + PMREM 환경맵**(`envMaps.golden`, `assets.hdri` 5키·`envMaps` 6키). 사진 HDRI 하부(지면·산책로)는 `skyMat` 에서 `smoothstep(0.468,0.522,uv.y)` 로 지평선 아래를 딥 톤으로 마스킹. 해안/일몰 팔레트(`BIOME_VIS[3]`, `TIME_VIS.sunset`) 재조정(skyInt 0.86·tint [1.02,0.83,0.78]).
> ④ **도심 빌딩 커튼월 개선** — `makeFacadeTexture` 전면 재작성: 8×6 → **12×8 bay/floor**(2.67 m 모듈) + 서브 판넬 멀리언·트랜섬, 점등률 21.9~29.2 % 유지하면서 내부를 **천장 코브 라이트·부분 블라인드·가구/재실자 실루엣·파티션·어두운 사무실**로 디테일화(기존 큰 노란 네모 제거). 빗길 반사도 매끈.
> ⑤ **V4.11 폴리시 2건** — ㉠ 빗방울: 둥근 점 스프라이트 → **2400개 가는 사선 빗줄기 LineSegments**(속도 벡터 정렬, 머리 alpha 1→꼬리 0, 근/원거리 페이드, 서울 프리셋 0.74 opacity·0.78 m 스트릭, 터널에서 숨김). ㉡ 젖은 노면 스페큘러 노이즈: 노면 주입 셰이더에 `nFlat` **젖음 법선 플래튼**·**러프니스 하한**(서울 0.20 / 비 0.26)·반사 리플 완화 + `roadAsphaltMat.normalScale` 1.0→0.55 → 터널·서울 스샷의 자글자글한 반짝임 제거, 매끈한 유리 같은 물광.
>
> **검증** — **V4.12 신규 슬라이스 7/7 · V4.11 9/9 · errors 0 · warnings 0** (`tools/functest.py`, 1280×720 HIGH · 양자 0):
> ① title `SNOW DRIFT 3D — V4.12.0` · sunset envKey `golden` · NaN/코인 0 ② assets.hdri 5키(golden 1024×512) · envMaps 6키 · 하늘돔 tA=golden·uMaskA/B 1 · skyInt 0.86 · env=golden · 해안 auto 도 golden ③ 1K PBR 7세트 1024px · ARM channel 0·선형 · 알베도 sRGB ④ 야자 프론드 51정점 곡선(y<-0.35, z≥0.99)·16장/그루·줄기 count×16=프론드·해안 바위 ≥3 ⑤ 전나무 768/pine 512/jacaranda 512 · 도심 jacaranda 메시 ≥2·카드 ≥20·블롭 0 · 알파인 소나무 메시 ≥4·카드 ≥40·노출암 ≥3 ⑥ 파사드 4종 litRatio 0.20~0.35·1024px·별도 emissive ⑦ LineSegments 2400세그(4800정점·aAlpha 4800)·꼬리 위-왼쪽 정렬·road normalScale 0.55·`nFlat`·러프니스 하한.
> **검수 스크린샷 (`shots/`, `tools/capture_v412.py`, `snowdrift.local` 프로덕션 등가 호스트)**
> | 파일 | 내용 |
> |---|---|
> | `v412_coastal_sunset_palms.png` | 1280×800 해안 노을(일몰 프리셋, s 18,880 · 58 km/h) — 곡선 야자수·`the_sky_is_on_fire` HDRI 하늘·`rock_face_03` 절벽·선셋 마리나 요트·바다 반사 |
> | `v412_seoul_rain_polished.png` | 1280×800 서울 야간 빗길(s 24,200 · 86 km/h) — 가는 사선 빗줄기·매끈한 젖은 노면·12×8 커튼월 빌딩·자카란다 가로수 |
> | `v412_tunnel_polished.png` | 1280×800 터널(s 13,300 · 90 km/h) — 노이즈 제거된 매끈한 바닥 반사(빗줄기 없음)·1K 콘크리트 벽 |
> | `v412_alpine_forest_pbr.png` | 1280×800 알파인 설산(낮, s 1,210 · 58 km/h) — 소나무+전나무 카드 숲·암석 노출암·스노우 트랙 |
> | `v412_mobile_portrait.png` | 390×844 모바일 세로 서울 빗길 — 루트 맵·HUD 겹침 0·클리핑 0 |
>
> **한계(솔직)** — ① 스테이징 2K 식생 아틀라스는 1K 레이아웃 업스케일임을 실측 → 소나무 카드는 1K 원본 크롭(512 px), 전나무는 2K 크롭 768 px. ② 도심 `s 24,200` 정적 드로우콜은 기존 수준 유지(가로수 2 InstancedMesh/chunk 기준 +1). ③ `shanghai_bund` 야경 HDRI는 V4.11처럼 환경맵 전용(하늘돔은 캔버스 야경). ④ 헤드리스 SwiftShader에서 간헐 렌더러 크래시(재시도 시 성공) — 코드 예외 0, 실기기 확인 권장.
>
> ---

# SNOW DRIFT 3D — V4.11 (서울 야간 빗길 고가도로 — 젖은 노면 반사·암행순찰차·미니멀 루트 맵·영화급 라이팅 + CC0 1K PBR/HDRI)

> **V4.11 (2027-01-01)** — V4.10.2(`43f1d04`) 위 **비 오는 서울 야간 고가도로(내부순환로풍) 프리셋** + 영화급 라이팅 + 암행순찰차 서스펜스. `snow-drift-3d` 브랜치 전용, `main`·`jb-weather` 무변경.
> 신규 소스 1개 `src/v411_seoul.js`(프리셋 오버레이·암행순찰차·칼치기 콤보·루트 맵 DOM) · 수정 `index.html`(루트 맵/발각 배너/콤보 CSS·DOM, `<title> SNOW DRIFT 3D — V4.11.0`) · `src/config.js`(`GAME_VERSION '4.11.0'`, 날씨 모드 `seoul_rain = '서울 야간 빗길'`, `WEATHER_VIS.seoul_rain = { rain 1.28 · wet 1.34 · seoul:true }`) · `src/world.js`(젖은 노면 셰이더 `uSeoul`·`uTime`: 물웅덩이 확장·빗물 리플·수직 스트릭 블러·노면 반사 ×1.72·야간 확산광 감쇠, `world.flags.seoul`) · `src/post.js`(야간 블룸 임계값/게인·와이드 헤일로·노출·쿨/웜 그레이딩·비네트 `uNight`) · `src/main.js`(프리셋 진입/이탈·야간 팔레트·트래픽 16대 밀도·타이어 물보라·`teleportToS`) · `src/car.js`(V4.10.1 버킷 병합의 **quantized KHR_mesh_quantization 버그 수정** — `mergeStaticMeshes` 가 Uint16 정규화 버텍스를 Float32 로 디퀀타이즈 후 월드 행렬 적용: 트래픽 차체가 깨진 삼각형으로 보이던 문제 해결) · `src/assets.js`(CC0 1K 텍스처·HDRI 키 + ARM 팩 규칙 `Arm`·`channel 0`·아스팔트 anisotropy 8) · `tools/functest.py` V4.11 블록 · `tools/capture_v411.py`.
>
> ① **프리셋 `서울 야간 빗길 (내부순환로풍)`** — 메뉴/날씨 칩에서 한 번에 전환(기존 낮·계절·자동 날씨 100% 보존). 진입 시 자동으로 밤 + 서울 고가 구간(s 23,860 도심)으로 이동, 이탈(`auto` 등 다른 날씨) 시 이전 시간대 복원 + 오버레이·유니폼 페이드아웃. 프리셋 구간: 고속도로 진입부 [14,400–16,000] · 터널 [12,000–14,400] · 도심 고가 [23,600–30,000] (30 km 루프).
> ② **한국형 고가도로 디테일** — 200 m 스트림 세그먼트(전방 800 m/후방 400 m): 오른쪽 콘크리트 방음벽(CC0 `concrete_wall_007` + 노멀/ARM) · 왼쪽 콘크리트 기단 + 반투명 아크릴 방음판 + 금속 포스트/레일 · 44 m 간격 나트륨 가로등(차양 암·HDR 발광 헤드·글로우 포인트·노면 광풀 쿼드·엣지 램프) · 400 m 간격 가상 도로 안내 표지판(한국어 캔버스 사인 `서울 순환도로` 방면) · **실제 나트륨 포인트 라이트 2개**가 가장 가까운 등 아래를 따라가 방음벽·젖은 노면·차체를 주황으로 비춤 · 터널 구간은 천장등 글로우(40 m 버킷) + 빗줄기 차단(터널 안에서 비 숨김).
> ③ **젖은 아스팔트 노면 반사** — 도로 재질을 Poly Haven CC0 **`asphalt_02` 1K**(diff/nor/arm: AO·Roughness·Metal 한 장)로 업그레이드, 셰이더에서 프리셋 시 노면 전체를 흠뻑 젖게(기저 wet 0.72 + 웅덩이) + 빗물 리플 + 반사 텍스처 4-tap 수직 스트릭 블러 → 앞차 테일램프·가로등·내 차 브레이크등이 노면에 길게 늘어난 반사 기둥. **반사 스트릭 인스턴스 메시 1개**(최대 84, 1 드로우콜) · **앞차 테일램프 발광 포인트 1개**(Points, 최대 64점) · 타이어 뒤 물보라 파티클.
> ④ **암행순찰차 서스펜스(실제 동작)** — 일반 세단 외관으로 트래픽에 섞여 순항(LED off) → 플레이어가 **120 km/h+ 1초 지속**(전방 110 m/후방 70 m 내) 또는 **근접 칼치기**(플레이어 차량 충돌 반폭 + 0.85 m 이내, 80 km/h+, 상대속도 4 m/s+)하면 **트렁크·그릴 숨김 청·적 LED 점등 + 교대 번쩍임 + 경광등 포인트 라이트 + 사이렌** → `addWanted(1, '암행순찰차 · …')` → V4.4 추격/V4.10.2 원화 벌금(`formatKRW` `벌금 30만 원`/별) 연동. HUD 배너 `암행순찰차 발각! · 사유 · 벌금 30만 원`(5초 후 컴팩트 칩 `추격 중 · 수배 N★ · 벌금 …`), 수배 해제 후 순항 복귀(18초 쿨다운).
> ⑤ **미니멀 상단 루트 맵 & 밀도 높은 트래픽** — 상단 중앙에 30.0 km 순환로 실루엣 SVG + `서울 순환도로` · `30.0 km · 서울 도심 한 바퀴` · 구간명(`도심 고가` / `고속도로 접근` / `터널 구간`) · 주행 km · 실시간 위치 점(4 Hz). 모바일은 지갑 아래 좌측, 배너는 42% 위치로 겹침 0. 트래픽 풀 10→18대(서울 프리셋 목표 16대, 빠른 스폰·속도 분포) + **칼치기 콤보**: 4초 창 안 연속 근접 통과 ×1→×5(5,000·10,000·15,000·20,000·25,000 원, `gainCoins(…, 'bonus')` 지갑 반영) + 콤보 HUD.
> ⑥ **영화급 라이팅** — `ACESFilmicToneMapping` 유지 + 야간 전용 `uNight`: 블룸 임계값 1.05→0.82·게인 0.30→0.52·와이드 헤일로·노출 ×1.06·차가운 밤하늘 vs 따뜻한 주황 가로등 컬러 그레이딩·비네트 강화 · 차가운 밤 안개(FogExp2) · Poly Haven CC0 **`shanghai_bund` 1K HDRI**를 환경맵 전용(`envMaps.seoul`)으로 추가(하늘돔은 기존 캔버스 야경 유지 — HDRI 하부 광장 마스킹 이슈 회피) → 차체·젖은 노면의 야간 네온 반사.
> ⑦ **버전** — `GAME_VERSION '4.11.0'` · `<title> SNOW DRIFT 3D — V4.11.0` · 크레딧/법적 모달 푸터 `SNOW DRIFT 3D · V4.11.0`.
>
> **CC0 에셋 (Poly Haven CC0 1.0, `assets/gfx_v411/`, 3.0 MB)** — `asphalt_02` 1K diff/nor_gl/arm (1.3 MB) · `concrete_layers_02` 512 diff/nor_gl/arm · `concrete_wall_007` 512 diff/nor_gl/arm (터널·방음벽) · `shanghai_bund` 1K HDRI (1.6 MB, 환경맵 전용). 콘크리트는 모바일 VRAM 예산을 지키기 위해 512 px, 아스팔트만 1K — 스테이징 1K 콘크리트는 `tmp/gfx_overhaul_staging/` 에 보존.
>
> **검증** — **V4.11 신규 회귀 슬라이스 9/9 · errors 0 · warnings 0** (`tools/functest.py` V4.11 블록):
> ① 프리셋 전환(날씨 칩 `서울 야간 빗길` · 자동 야간/구간 이동 · envSummary `밤 · 서울 야간 빗길` · seoulK/uSeoul/uNight→1 · wet 1.34 · rain 1.28 · envKey `seoul` · `world.flags.seoul` · body.seoul-mode · 루트 맵 DOM `서울 순환도로`/`30.0 km`/SVG 경로 3,349자·위치 점 · title V4.11.0 · NaN/코인 0 · env maps 5개)
> ② 이탈 복원(auto → day · seoulK/uNight→0 · 오버레이 off) + 기존 야간·비(`rain`+`night`)는 오버레이 미발동(wet 1.0 · rain 1.0 · uSeoul 0)
> ③ 오버레이·CC0 에셋(세그먼트 ≥5 · 램프 ≥2 · 오버레이 메시 ≥30 · 발광 포인트 ≥5 · 스트릭 ≥4 · 테일램프 글로우 점 ≥8 · 트래픽 16대 · 텍스처 1024/512 · ARM 선형 · 알베도 sRGB · 방음벽 `concrete_wall_007`)
> ④ Draw call 델타 — 1280×720 HIGH s 15,000: 프리셋 정적 686 vs 일반 날씨 546 (**+140**), 16 트래픽 1,126 vs 989 (**+137**) — 오버레이 비용 한정(과폭주 없음; 도심 s 24,200 실측은 정적 2,763/트래픽 3,207 vs 대조 2,590/3,019 = +173/+188)
> ⑤ 암행순찰차 과속 발각(순항 LED off → 124 km/h 1초 → alert · 청·적 LED 점등(최대 채널 ≥3) · 점멸 36회 · 배너 `암행순찰차 발각! 과속 123 km/h · 벌금 30만 원` · wanted 1 · fine 300,000 · 사이렌 on · lastCrime `암행순찰차 · 과속 …`)
> ⑥ 암행순찰차 근접 칼치기 발각(2.25 m 옆 통과 108 km/h → `근접 칼치기` · nearMissTriggers 1) → 수배 해제 후 순항 복귀·쿨다운·LED off
> ⑦ 칼치기 콤보 ×2(5,000+10,000=15,000 원 · coins 증가 ≥15,000 · 콤보 HUD `칼치기 ×2` · `원` 표기 · `코인` 0)
> ⑧ 터널(s 13,300): 터널 darkness 0.99 · 천장등 글로우 on · 빗줄기 숨김(rainAmt 1.28인데 rainVisible false) · 방음벽 세그먼트 0 · 구간명 `터널 구간`
> ⑨ 모바일 390×844: 루트 맵 [12,194,181,48] · 전체 HUD와 겹침 0 · 발각 배너 겹침 0 · 클리핑 0.
> **회귀(섹션 슬라이스 단독 실행, 각 errors 0)** — V4.10.2 **3/3** · V4.10.1 **10/10** · V4.10 **11/11** · V4.6 **18/18** · V4.4 **27/27** · V4.3 **17/17** · V4.5 **24/27**(이전 V4.10.2 시절과 동일한 단독 슬라이스 아티팩트 3건: 쇼룸 메시 수 93·와인딩 메시 257·고스트 메시 16 — 코드 회귀 아님, 기존 결과와 수치까지 동일).
> **한계(솔직)** — ① 루트 명칭·코스는 실제 내부순환로 지형이 아닌 **가상 30 km 루프**(`서울 순환도로`)이며 좌표만 기존 월드 도심/고속/터널 구간을 재사용. ② 콘크리트 텍스처는 VRAM 예산 때문에 512 px(스테이징 1K 보존). ③ HDRI 는 환경맵 전용(하늘돔은 기존 야경 캔버스). ④ 헤드리스 SwiftShader 에서 무거운 섹션을 한 브라우저 세션에 연속 실행하면 ~60–90초 부근에서 WebGL 컨텍스트가 손실되는 환경 한계가 있음(각 섹션 단독 실행은 0 errors) — 실기기 확인 권장. ⑤ 번호판/차량 외관은 기존 트래픽 세단 GLB 재사용(전용 암행순찰차 모델 신규 제작 안 함).
>
> **검수 스크린샷 (`shots/`, `tools/capture_v411.py`, `snowdrift.local` 프로덕션 등가 호스트 · 1280×800/390×844)**
> | 파일 | 내용 |
> |---|---|
> | `v411_seoul_rain_night.png` | 1280×800 도심 고가 s 24,200 · 86 km/h — 방음벽(좌 아크릴 패널/우 콘크리트)·나트륨 가로등·젖은 노면에 건물 창·테일램프가 길게 비치는 반사·빗방울·상단 루트 맵 `서울 순환도로 30.0 km · 서울 도심 한 바퀴 · 도심 고가 · 주행 0.0 km` |
> | `v411_undercover_police.png` | 1280×800 도심 고가 s 24,340 · 108 km/h — 암행순찰차 청·적 경광등 점등 · 배너 `암행순찰차 발각! 과속 126 km/h · 벌금 30만 원` · 수배 1★ `벌금 30만 원 · 22s` · 트래픽 사이 근접 구도 |
> | `v411_tunnel_night.png` | 1280×800 터널 s 13,300 · 90 km/h — 천장등 웜 글로우·출구 표지 `비상구 EXIT`·콘크리트 벽면·젖은 바닥 반사(빗줄기 없음) |
> | `v411_mobile_rain_night.png` | 390×844 모바일 세로 — 루트 맵이 지갑 아래 좌측에 겹침 0으로 표시 |
>
> **회귀 방지 수정** — `src/car.js` `mergeStaticMeshes` 의 KHR_mesh_quantization 디퀀타이즈(위 수정)로 V4.10.1 이후 트래픽 차체가 깨진 검은 삼각형으로 렌더되던 잠복 버그를 해결(일반 주행 스크린샷에서 확인) — V4.10.1 draw-call/트래픽 병합 테스트 10/10 유지.

---

# SNOW DRIFT 3D — V4.10.2 (한국 원화(원) 경제 리뉴얼 — 전 게임 가격·보상·지갑 원 표기 · formatKRW · 구 세이브 1회성 ×10,000 마이그레이션)

> **V4.10.2 (2027-01-01)** — V4.10.1(`d0ed1af`) 위의 **경제 표기 전면 원화(원) 개편**. 신규 외부 에셋 0. `snow-drift-3d` 브랜치 전용, `main` 무변경.
>
> ① **원화 포매터 `src/currency.js`** — `formatKRW(n, {short})` / `formatKRWShort(n)` / `formatWon` · `formatWonShort` 별칭. 전체 표기 규칙: 100,000원 미만은 정확한 금액(`3,500원` · `10,000원` · `99,000원`), 100,000원 이상은 `10만 원` · `35만 원` · `125만 원` · `1,500만 원` · `2억 2,000만 원` · `25억 원` · `129억 7,400만 4,331원`. `short` 배지/버튼형: `0` · `35만` · `1,500만` · `2.2억` · `25억`. `NaN` · `Infinity` · `-Infinity` · `'abc'` · `null` · `undefined` 는 모두 `0원`(short `0`)으로 방어 — 화면에 `NaN` 이 나오지 않음. 음수는 `-35만 원`.
> ② **전 게임 가격·보상·수익·벌금·환불을 원화 단위로 재조정** — 지갑 `save.coins` 자체가 원(원) 단위. 시작 자금 1,500만 원 + 스탬프 300만 원 = 새 세이브 HUD **1,800만 원**. 예: 상점 차량 4,800만~4억 5,000만 원대 · 튜닝 파츠 35만~2,000만 원대 · 세차 47,000원 · 급유 60,400원대 · 스노우 타이어 4본 2,080만 원 · 슬릭 3,560만 원 · 부동산 스튜디오 1,450만~1,490만 원(스튜디오 1채 1,000만 원부터 단지별 계단식) · 상업 빌딩 카페 2,400만·마트 3,600만·세차 5,800만·호텔 1억 2,000만 원 · 요트 25억 · 헬기 48억 · 한정판 슈퍼카 6억 5,000만~42억 · 아일랜드 80억 · 프랜차이즈 도심 6,000만/해안 4,200만/인제 8,000만(분당 170만/34만/68만) · 전광판 2,400만(30분)/1억 2,000만(24시간) ·지하 암시장 아이템 3,800만~6,500만 · Stage 3 5,500만~7,500만 · 금고 6,000만(경보 1회당 −800만) · 압류 보증금 1,200만 · 현상금 1,500만~3,000만 원 · 벌금 300만/별. 직업 보너스·거리 수입(1 km당 1만 원)·세차·NPC 보상까지 전 모듈을 같은 원 스케일로 통일(파츠/튜닝 프로파일/광장·전광판·경매·챕샵·밀수·금고·현상금·프랜차이즈·전기차·유가 포함).
> ③ **구 세이브 1회성 ×10,000 마이그레이션** (`billing.js` `migrateLegacyKrw` · `migrateSave`) — `krwMigrated !== true` 인 옛 세이브만 불러올 때 `coins · price · cost · fee · total · spent · earned · paid · reward · fines · unclaimed · amount · startPrice · buyNow · bidStep · topBid · soldPrice · refund · payout · value · best · distCoins · driftCoins · jobCoins · stampCoins · styleCost · dyeCost` 키를 재귀적으로 ×10,000 하고 `krwMigrated: true` 를 기록 — 두 번째 로드부터는 절대 다시 곱하지 않음. 새 세이브는 처음부터 `krwMigrated: true`.
> ④ **가상 재화 고지** — `#legalModal` 이용약관 2항 + 개인정보처리방침 7항 · `docs/PRIVACY_POLICY.md` 에 "게임 내 원화(원) 표시는 실제 화폐가 아닌 가상 재화이며, 현금 환전·출금·환불은 불가능합니다." 명시.
> ⑤ **모바일 390×844 겹침 수정** — 지갑 알약 폭이 원 표기로 길어지며 레이더와 겹치던 문제: 휴대폰 폭(`max-width: 760px`)에서 `#radarWrap { transition: none; }` — 레이더가 즉시 104 px 로 스냅(지갑 y 27~39 · 레이더 y 60~164 로 세로 분리, 클리핑 0).
> ⑥ **버전** — `GAME_VERSION '4.10.2'` · `<title> SNOW DRIFT 3D — V4.10.2` · 크레딧/법적 모달 푸터 상수 연동.
>
> **검증** — **V4.10.2 신규 회귀 슬라이스 3/3 · errors 0 · warnings 0** (`tools/functest.py` V4.10.2 블록: ① formatKRW 단위 테스트 27종 값 + 별칭 + NaN 방어 ② DOM 감사 — body·상점(차량/파츠/팩)·개러지·직업·스탬프·부동산·번호판 경매·V4.8 자산/순위표·V4.9 소유 패널·V4.10 패널·시즌·크레딧·약관/방침 모달 전체에서 `'코인'` **0건**, `'NaN'`/`'Infinity'` **0건**, 약관 2항·방침 7항 가상 재화 문구 확인 ③ 구 세이브(무플래그 · coins 1,800 등) 로드 → ×10,000(18,000,000 · HUD `1,800만 원` · distCoins 120,000 · earned 18,000,000 · guerrilla 10,300,000 · plate spent 24,000,000) → localStorage 에 `krwMigrated:true` 기록 → **두 번째 전체 리로드 후 모든 값 동일(이중 곱셈 없음)**).
> **회귀(섹션 슬라이스, 각 errors 0 · warnings 0)** — V4.10 **11/11** · V4.10.1 **10/10** · V4.9 **10/10** · V4.8 **10/10** · V4.7 **12/12** · V4.6 **18/18** · V4.4 **27/27** · V4.3 **17/17** · V4.2.0 **8/8** · V4.1.5 **17/17** · V4.1.4 **8/8** · V3.6 **28/28** · V3.5 **21/21**. (V4.5 24/27 · V4.5.1 10/11 · V4.1.2 28/29 은 단독 슬라이스의 GLB 로딩 타이밍 메시 수/차량 복귀 아티팩트 3~4건으로, 경제·모바일 항목은 전부 통과. V4.1 단독 슬라이스는 이 환경에서 첫 evaluate 가 타깃 크래시 — 주택 최저가 3,490만·최고가 5,580만 원 ≤ 지급 1억 원으로 별도 프로브 확인.)
> **프로덕션 실측** (`tools/capture_v4102.py`, `snowdrift.local` = 프로덕션 등가 호스트 · 실제 시작 오버레이 클릭): 신규 세이브 HUD `1,800만 원` · 상점 지갑 `1,800만 원 · 젬 1` · 모바일 패널 390×844 전체 폭(좌측 틈 0 · 클리핑 0) · 자산 패널 `총자산 1,800만 원 · SILVER (실버) · 다음 GOLD 까지 5억 8,200만 원` · 마리나 프롬프트 `E 선셋 마리나 · 요트 25억 원` · 상점/자산 패널/본문 `'코인'` 0건 · `'NaN'` 0건 · 콘솔 errors 0 · warnings 0.
>
> **한계(솔직)** — ① 원 표시는 게임 내 가상 재화이며 실제 화폐·환전·출금과 무관(약관·방침·상점 하단 고지에 명시). ② 마이그레이션은 숫자 키 기반 재귀 스케일이라 옛 세이브에 남은 비화폐성 `value`/`best` 성격 필드도 함께 ×10,000 될 수 있음(현재 세이브 스키마에서는 전부 화폐 필드). ③ V4.1 풀스위트 단독 실행은 이 헤드리스 환경에서 크래시(기존 특성) — 전체 `tools/functest.py` 단일 실행 또는 실기기 확인 권장.
>
> **검수 스크린샷 (`shots/`, `tools/capture_v4102.py`)** — 프로덕션 등가 호스트 1280×800 / 390×844
> | 파일 | 내용 |
> |---|---|
> | `v4102_mobile_shop_krw.png` | 모바일 390×844 상점 — 지갑 `1,800만 원 · 젬 1`, 차량 가격 `2억 2,000만 원` · `4,800만 원` · `4,500만 원` · `1억 2,000만 원` · `3억 5,000만 원` · `9,500만 원`, 하단 `원(₩)` 고지, 클리핑 0 |
> | `v4102_desktop_hud_krw.png` | 1280×800 알파인 주행 HUD — 지갑 `1,800만 177원`(주행 수입 177원 반영), `'코인'` 0건 |
> | `v4102_luxury_krw.png` | 1280×800 해안 노을 마리나 — 프롬프트 `E 선셋 마리나 · 요트 25억 원`, HUD `1,800만 원` |

---

# SNOW DRIFT 3D — V4.10.1 (출시 전 TOP 5 수정 패스 — 센테나리오 1인칭 실내 복구 · 실차 상표 제거 · 프롬프트 중복 제거 · 가상 브랜드 UI · 개발자 표면 분리 + 개인정보/약관 · 모바일 UX · Draw Call 경량화)

> **V4.10.1 (2027-01-01)** — V4.10(`795e07d`) 위의 출시 전 품질 패스. 신규 외부 에셋 0. `snow-drift-3d` 브랜치 전용, `main` 무변경.
>
> ① **센테나리오(VALENTE V-10 Fiamma) 1인칭 실내뷰 복구 + 실차 로고 제거** — `src/car_meta.js` `lamborghini_centenario` 를 실제 GLB 기준으로 재실측: 기존 eye `[-0.35, 1.28, -0.38]` 은 대시보드 디스플레이 `mesh_18` 바로 1 cm 뒤라 황소 로고가 화면을 덮고, `cockpitHideNodes: [mesh_62, mesh_65]` 는 루프/차체 셸을 숨겨 하늘이 열렸다 → **eye `[-0.35, 1.47, 0.40]` · pitch `-0.05`** (운전석에서 핸들 뒤), `cockpitHideNodes: [mesh_59]`(불투명 앞유리/루프 판) + `cockpitClearMats: [material_31]`(측면 유리만 cockpit 에서 0.12 투명), 셸 `mesh_62` 유지. **황소 엠블럼 텍스처(`LOGO`) 를 쓰는 `mesh_18`(대시 디스플레이) · `mesh_31` · `mesh_32` · `Steering_Wheel_Logo`(핸들 허브) 메시는 1인칭·외관 모두 `visible=false`, `Material.003` · `Material.010`(휠/트림에 로고 아틀라스 타일)은 `map` 제거 후 다크 메탈로 치환, `material_0`("CENTENARIO" 리어 스크립트 배지) 숨김** — 신규 범용 메타 `hideMats` / `stripMapMats`(car.js 제네릭 빌더) · `ambientDrop` 0.55(카본 루프의 붉은 스폿 완화). 4광선 시야 회귀(fwd/±10° clear · down 0.85 m) + 48종 전수 1인칭 레이캐스트 회귀 V4.3 17/17 통과.
> ② **911 1인칭 하단 순빨강 막대 제거 + 실내 붉은 색번짐 완화** — 범인은 `src/car.js` 911 리그의 **풋웰 발광 박스 2개**(`BoxGeometry(0.42, 0.014, 0.02)` · `MeshBasicMaterial 0xff2438` → HUD 를 꺼도 화면 하단에 순빨강 막대로 남음) → 삭제. 측면 LED 스트립은 ×0.28 로 어둡게(초기값도 `0x4d0b11`), 붉은 캐빈 포인트 라이트는 **1인칭 cockpit 에서만** ×0.26 (`car.cabinAmbDim`, `main.js` ambient 갱신) — 추격/시네마틱의 V3.6 계약(1.1 → 2.6) 불변.
> ③ **`E  E —` 중복 프롬프트 제거** — `src/main.js` `v48PromptLabel`(마리나/헬리패드) · `v49VehiclePromptTick`(아일랜드 상륙/별장) 접두 `'E — '` 삭제 → DOM 이 이미 가진 `<b>E</b>` 와 겹치지 않음. `src/*.js` 동일 패턴 0건(남은 `'E — 열기'` 는 라벨이 `GUERRILLA` 인 V4.7 전용 HUD). 실제 DOM 실측: 마리나 프롬프트 `E` 정확히 1개.
> ④ **실차 상표·모델명 UI 치환** — `src/config.js` 911→`KORSEN K-9 Sturm` · k_delivery_flat→`IRONCREST IC-4 Dustrunner` · k_race_future→`AEROX AX-1 Slipstream` · k_police→`IRONCREST IC-8 Warden` · ferrari_288_gto→`MARVELLA M-8 Lampo` · lamborghini_centenario→`VALENTE V-10 Fiamma` (이미 있던 가상 브랜드 맵과 완전 일치, `911` 리그 `spec.name` · `shopdata.js` 슈퍼카 팩 문구 · `luxury_assets.js` 한정판 `baseCarName` · DYNO 패널 제목(`getBrandInfo(id).fullName`) 까지 전부 같은 이름) · **크레딧 모달(`credits_view.js`)**: 접힌 행 제목은 가상 브랜드명, 작가 줄은 저자만, **원작 제목·`attribution` 전문은 펼침 상세 안에만** 유지(CC BY 4.0 준수) · 하단 버전 `GAME_VERSION_LABEL`(`config.js` 상수 `GAME_VERSION = '4.10.1'`) 연동 → `SNOW DRIFT 3D · V4.10.1`, `<title>SNOW DRIFT 3D — V4.10.1</title>`.
> ⑤ **개발자 테스트 모드 · 치트 API 프로덕션 분리 + 개인정보/약관** — `DEV = localhost/127.0.0.1/::1 || ?dev=1`(`src/main.js`). 프로덕션(GitHub Pages URL, `?dev` 없음): `?autorun` 무시 · 저장된 테스트모드 환경설정 무시+삭제 · **`≡` 메뉴의 `테스트 모드 (개발자용)` 행 DOM 에서 제거**(capture 실측: `testModeBtn` 없음) · `window.__game` 의 `testMode · debugGrantAll · gainCoins · gainDiamonds · resetSave` 가 `undefined`(defineProperty, 덮어쓰기 불가) · `setTestMode` 거부. 개발(로컬)에서는 그대로 동작해 하네스가 그대로 사용. 메뉴 하단 **`개인정보처리방침` · `이용약관`** 모달 추가(`#legalModal`, localStorage 전용 오프라인 안내 · 가상 재화/픽션/라이선스 고지 · `SNOW DRIFT 3D · V4.10.1` 푸터) + **`docs/PRIVACY_POLICY.md`**(방침 · 약관 초안 · **IARC 등급 신고 체크리스트** — 문의처는 배포 전 기재 필요).
> ⑥ **모바일 UX 폴리시** — `html, body { word-break: keep-all }`(상점 카드 `KORSEN K-9 Sturm` · `IRONCREST IC-4 Dustrunner` 등 단어 중간 줄바꿈 제거) · 휴대폰 패널 `width: 100vw`(기존 `min(440px, 94vw)` 가 390 px 화면에서 남기던 **좌측 23 px 틈 제거**, 실측 panelRect `[0,0,390,844]` · clipped 0) · 좌상단 HUD `AREA/ODO` 간격 18→30 px(모바일 18 px) · 라벨 8.5→9.5 px · `text-shadow` 2겹 · 스크림 0.70→0.80 · NITRO 라벨 9 px 보강 · **빈 청록 전광판 → 선착장 간판 그래픽**: `world.js` pier 랜드마크의 단색 `accent` 박스(0x5FD4FF)를 다크 백보드 + `makeCivicSignTexture(['선착장', 'SNOW DRIFT 3D · SUNSET MARINA PIER'])` 캔버스 사인(`pierSign` 플레인 · 도로 쪽 면)으로 교체.
> ⑦ **Draw Call 경량화 (실측 1,349 → 709, −47%)** — `src/car.js` `mergeStaticMeshes`(버킷 분류기 · 인덱스 보존 · 정점 색 베이크): **트래픽 차량**은 원본 vinish GLB 가 부품마다 머티리얼이 달라(58개) 메시가 57~59개씩이었다 → 페인트/유리/텍스처 머티리얼은 머티리얼별 병합, 무텍스처 불투명 부품은 `metal`/`matte` 버킷 + 정점 색, LED 는 `TrafficLED`(unlit 정점 색) → **차량당 14~18메시(세단 14 · SUV 18 · 해치 15 · 스포츠 16 · 트럭 3)**, 삼각형 수 그대로(132,865 ≥ 80k), 실내 텍스처 부품은 정점 색 버킷으로, 그림자 캐스터는 차체·휠·트림만(유리·LED·소품 제외). **집 외관**(`src/properties.js` `mergePropExteriors`) 청크당 29메시 → 7~8메시(`props_ci_1` 호출 56 → 대폭 감소). **그림자 맵은 프레임당 1회**(`renderer.shadowMap.autoUpdate=false` + `renderFrame` 시작 시 `needsUpdate=true` — 반사·미러·메인 패스가 같은 그림자 맵을 3번 그리던 것 제거). **평면 반사 카메라 `far` 520→320 m**(먼 청크를 반사 패스에서 두 번 그리지 않음). 압류장 `v410Impound` 는 그림자 패스 제외. 실측(1280×800 HIGH · 5청크[0,1,2,3,74] · s 420 · 911 · 8 트래픽): **트래픽 0대 445 · 8대 709** (V4.10 감사 1,349). 시각 품질 확인 스크린샷 `v4101_hud_himalaya.png` · `v4101_marina_prompt_billboard.png`.
>
> **검증** — **V4.10.1 신규 하네스 10/10 · errors 0 · warnings 0** (`functest.py` V4.10.1 블록: 센테나리오 eye/4광선/로고 은닉/맵 스트립 · 911 풋웰 박스 0/스트립 감광/ambient 0.286↔1.1 · 마리나 `E` 1개 · 6차종 가상명 + 팩 + DYNO · 크레딧 64행 가상 제목/누출 0/attribution/푸터 · 개인정보·약관 모달 · DEV 표면 · 트래픽 14~18메시 ≥80k tris · CSS keep-all/100vw/gap30 + pierSign · draw 445/709).
> **회귀(섹션 슬라이스 실행, 각 errors 0 · warnings 0)** — V4.10 **11/11** · V4.9 **10/10** · V4.8 **10/10** · V4.4 **27/27**(모바일 390×844 HUD 겹침 0 포함) · V4.3 **17/17**(48종 1인칭 시야 레이캐스트 포함) · V4.1.5 **17/17**(가상 브랜드 48 · 가짜 상표 누출 0 · 크레딧 64행) · V4.2.0 **8/8**(다이노 · 인제 서킷) · V3.6/V4.0 **28/28**(부동산 외관 병합 후 3D 외관·실내·76채) · V3.1 **22/22**(트래픽 병합 후 8대·≥80k tris· 페인트/유리). V4.2.0 첫 실행에서 SwiftShader 일시적 `MeshDepthMaterial VALIDATE_STATUS` 오류 1회 → 재실행 0으로 재현 안 됨(코드 원인 아님 확인).
> **프로덕션 실측** (`tools/capture_v4101.py`, `snowdrift.local` 호스트 = 프로덕션 등가 · 실제 시작 오버레이 클릭): `dev=false` · `testModeBtn` 없음 · `testMode/gainCoins/gainDiamonds/resetSave/debugGrantAll` 모두 `undefined` · 개인정보/약관 버튼 존재 · `<title>SNOW DRIFT 3D — V4.10.1</title>`.
> **한계(솔직)** — 911 실내는 원본 GLB 텍스처에 붉은 가죽이 섞여 있어 cockpit ambient ×0.26 으로 색번짐만 줄였고 완전 중성은 아님 · 센테나리오 1인칭은 루프/대시 내부의 노란 스티치 라인이 원본 GLB 재질대로 남음 · 트래픽 실내 시트 등 텍스처는 정점 색으로 단순화(차량 밖에서 보이는 유리 너머라 영향 미미) · 반사 패스 320 m 컷으로 320 m 밖 물체는 노면 반사에 안 잡힘 · 그림자 맵 1회 갱신으로 트래픽 그림자가 1프레임 늦게 따라옴 · IARC 설문은 스토어 콘솔에서 개발자 계정으로 제출해야 함 · `docs/PRIVACY_POLICY.md` 문의처는 배포 전 기재 필요 · 전체 `functest.py` 단일 실행은 셸 300 s 제한으로 못 돌려 섹션 슬라이스로 검증(이전 핸드오프와 같은 방식).
>
> **검수 스크린샷 (`shots/`, `tools/capture_v4101.py`)** — 프로덕션 등가 호스트에서 캡처
> | 파일 | 내용 |
> |---|---|
> | `v4101_cockpit_centenario.png` | VALENTE V-10 Fiamma 1인칭 — 황소 로고 0 · 전방 도로 시야 확보 · 핸들 허브/대시 디스플레이 깨끗 |
> | `v4101_cockpit_911.png` | 911 1인칭 — 하단 순빨강 막대 없음 · 실내 붉은 색번짐 완화(ambient 0.286) |
> | `v4101_marina_prompt_billboard.png` | 선셋 마리나 — 프롬프트 `E` 1개(`E 선셋 마리나 · 요트 18,000코인`) · 선착장 간판 그래픽(`선착장 · SNOW DRIFT 3D · SUNSET MARINA PIER`) |
> | `v4101_credits_brands.png` | 크레딧 모달 — 행 제목 `VALENTE V-10 Fiamma`(가상명) · 펼침 상세에 원 제목/attribution · 푸터 `SNOW DRIFT 3D · V4.10.1` |
> | `v4101_mobile_shop_menu.png` | 모바일 390×844 상점 — 패널 전체 폭(좌측 틈 0) · `keep-all` 줄바꿈 · 클리핑 0 |
> | `v4101_mobile_menu.png` | 모바일 390×844 메뉴 하단 — 테스트 모드 행 없음 · `라이선스 · 크레딧 / 개인정보처리방침 / 이용약관` |
> | `v4101_hud_himalaya.png` | 1280×800 알파인 설원 — AREA/ODO 간격 30 px · HUD 가독성 · 경량화 후 추격 시점 |

---

# SNOW DRIFT 3D — V4.10 (언더그라운드 · 암시장 — 플레이스토어 안전 픽션: 비밀 부두 암시장 · 극비 화물 운송 · 해커 아지트 · 챕샵/심야 폐공장 Stage 3 · 지하 금고 레이저 잠입 · 압류 보관소 · 로컬 정보상)

> **V4.10 = 언더그라운드 6개 축을 전부 실제 3D · 작동 로직 · 상태 · 코인 결제/보상 · `localStorage` 영속 · V4.8 총자산 합산까지** (껍데기 구현 0 · 이모지 0 · 실제 범죄 수법/유혈 묘사 0 — 가상 게임 안의 안전 픽션 · 가짜 온라인 유저 0 · 오프라인 정직 표기): 신규 `src/underground_v410.js`(순수 로직) + `main.js` V4.10 블록(3D · HUD · 프롬프트 · 패널 · 잠입 런타임) + `billing.js`(`save.v410` 기본값/마이그레이션) + `luxury_assets.js`(총자산 합산) + `world.js`(압류장 평탄 패드).
> ① **비밀 부두 암시장** (노을 해안 s 17,360 · 바다 쪽 lat +19.65 · **목조 부두 데크 11판자·파일 14·난간 포스트 21·등 8** 위 컨테이너 4동·키오스크·네온 간판 `HIDDEN DOCK 암시장 · BLACK MARKET · 히든 아이템 4종`·발광 진열대 4 — 절차 177메시) — 히든 아이템 4종 구매·장착: **부스트 오버드라이브 니트로**(6,500 · 니트로 출력 ×1.45 → 실측 2.0 L 누적 가속 ×1.347 · 지속 시간 연장) · **스텔스 머플러**(4,800 · 경찰 감지 반경 40 → 24 m, −40%) · **임시 위장 플레이트**(3,800 · 수배 등급 1개당 추격 텀 22 → 13.2초, −40%) · **경찰 무전 도청기**(5,200 · 미니맵/레이다 검문소·단속 카메라 실시간 마커 + 좌측 HUD에 남은 거리 km/m). `save.v410.items` 영속.
> ② **극비 화물 운송 3개 노선** — `부두 → 도심`(300초 · 1,800 · 벌금 500) · `도심 → 인제 산악`(360초 · 3,200 · 800) · `부두 → 인제 산악`(600초 · 5,000 · 1,200). 출발지 40 m 이내 정차 후 시작 → 상단 HUD(노선 · 남은 거리 · 제한 시간 · **적재 내구도 바 %** · 위험도/벌금 안내) · **실제 주행 거리·충돌(−14%)·단속 카메라(−25%)·검문소(−14%)·수배 상승(−12%/★)으로 내구도 하락** · 0% 또는 2★ 이상 단속 시 실패(압류 + 벌금) · 도착 시 적재 대비 보상 정산(내구도 비례) · 시간 초과 시 절반 벌금. `save.v410.smuggle`.
> ③ **해커·브로커 아지트** (도심 s 28,140) — ㉠ **수배 기록 삭제**(2,000코인: 수배·벌금·경찰 추격·마지막 범죄 초기화, 히트 감소) ㉡ **단속 카메라 90초 무력화**(2,500코인: 실제 `world.speedCameras` 단속이 90초간 작동 정지 — 과속 통과해도 벌금/수배 0) ㉢ **번호판 스왑 + 3초 긴급 위장 도색**(가짜 번호판 3종 `58가 9056`·`95가 7975`·`42가 6894` × 도장 3종 chalk_grey·miami_blue·night_olive, 쿨다운 3초 · 스왑 시 수배 −1★ · 실제 내 차량 3D 번호판 텍스트 + 도색 교체, V4.6 세차 레이어 위에서도 유지 · `원래 번호판 복원`).
> ④ **챕샵(밀매 차고) 3곳 + 심야 폐공장 Stage 3** — 도로변 방치차 3대(방치 세단 s 24,620 · 폐차 해치백 s 25,800 · 사고 SUV s 26,880 · 460/580/700코인)에 정차 후 `E` **2.4초 견인 회수**(실제 3D 잔해 → 부품 더미로 전환 · 300초 재등장 쿨다운) → 챕샵 `부품 현금화`. **심야 폐공장**(도심 s 24,940 · **밤에만 개방**, 낮에는 `밤에만 열립니다`) — 히든 Stage 3 파츠 4종: **Stage 3 빌렛 엔진**(6,000 · 최고속 +6% · 가속 +6%) · **Stage 3 트윈 터보 키트**(7,500 · 가속 +8% · 최고속 +3%) · **Stage 3 카본 세라믹 브레이크**(5,500 · 제동 +14% · 그립 +2%) · **Stage 3 액티브 에어로**(6,500 · 그립 +8% · 최고속 +3%). **실제 물리 반영** — V4.6 튜닝 유효 배율 위에 곱해지고 **중량 결합 보정**(가속 ÷ w^0.75 · 그립 × max(0.85,w)^0.10 · 제동 ÷ w^0.5) → 4종 장착 911 실측 최고속 ×1.0664 · 가속 ×1.1451 · 그립 ×1.0908 · 제동 ×1.1402 · 차량 물리 캐시 키에 Stage 3 서명 포함.
> ⑤ **지하 금고 3D 레이저 그리드 잠입** (도심 s 28,700 · 6,000코인 − 경보 1회당 800 · 180초 쿨다운) — **캔버스 텍스처 실내**: 브러시드 스틸 벽(패널 심·리벳) · 콘크리트 바닥(안전 가이드 스트립·위험 밴드) · 천공 스틸 천장 · 리브 7 · 덕트/케이블 · 다운라이트 4 · 회전 경고 비컨 · 게이트마다 양쪽 **레이저 방출기 하우징 10쌍 + 렌즈** · **얇은 레이저 5줄**(코어 r 0.02 m 흰-빨강 + Additive 글로우 셸 r 0.085 m, 게이트별 속도·진폭·위상 다른 사인 상하 스윕) · **원형 스틸 뱅크 볼트 도어**(브러시드 얼굴 텍스처 · 금장 링 · 볼트 10 · 잠금 핸들 휠 · 상태 LED 빨강→초록 · 힌지 · 문 열림 시 휠 회전) · **보상 금괴 팔레트 3개(금괴 18) + 보안 케이스 2(시안 LED) + 골드 스포트라이트**. **잠입 캐릭터는 V4.5.1 CC0 실사 플레이어 캐릭터(`src/character.js` · 13 스킨드 메시 · 53 본 · 1.676 m)** 를 그대로 사용 — 전진 시 `run` · 숙이면 `walk` · 후진 `walk_back` · 좌우 `strafe_left/right` · 정지 `idle` 클립, `C` 숙이면 **실제 본 FK 웅크림 포즈**(허벅지 −1.02·종아리 +1.72·발 −0.72·척추 3분절 +0.54·목/머리 들기) + **발바닥 실측 접지**(발목 본 월드 Y 로 매 프레임 보정 · 오차 0 mm) + 블롭 섀도 + 3인칭 오버숄더 카메라(3.25 m 뒤 · 60°). 게이트 5개(3.2/6.2/9.2/12.2/15.2 m)를 빔 높이(서기 1.72 m / 숙임 0.8 m)에 맞춰 통과 → 경보 3회 = 검거(벌금 800 · 수배 +1★ · 히트 +1 · 60초 쿨다운) · 금고 도달 시 문 개방 + **24초 탈출 타이머** → 입구 도달 시 성공 보상. 챔버 조명 10개(다운라이트·비컨·스포트·포인트 4)는 잠입 중에만 켜짐. `save.v410.vault` 영속.
> ⑥ **경찰 압류 보관소** (도심 s 26,980 · 평탄 격납 패드) — 밀수 실패·단속으로 압류되면 내 차가 실제로 보관소 안(`lat −21.65`)에 세워지고 차량 탑승(E) 거부(수배 중 오토바이 사용). ㉠ **보증금 1,200코인 납부** 또는 ㉡ **야드 잠입 30초**: 게이트에서 보행 시작 · **회전 탐조등 2기(콘 감지 0.4 tan · 0.85/1.1 rad/s · 기울기 0.95)** 에 55/s 감지도 상승(빛 밖 30/s 감소) · 100 도달 시 발각(벌금 400 + 5초 쿨다운) · 차에 3.3 m 접근하면 회수 + 자동 탑승. `save.v410.impound`.
> ⑦ **정보상 · 블랙리스트 (로컬 AI 라이벌 전용 · 오프라인 정직)** — 패널에 `로컬 정보상 — 오프라인 (AI 라이벌 타깃 · 다른 플레이어 없음 · 가짜 온라인 유저 없음)` 라벨 고정. 타깃 4명(AI 라이벌, 실제 3D 트래픽 차량으로 스폰 · 링/비콘 표식 · 회피 주행): 바이퍼(세단 · 1,500 · 3★ · 84 km/h · s 5,200) · 녹트(스포츠 · 2,400 · 4★ · 96 km/h · 8,300) · 마코(SUV · 1,800 · 3★ · 88 km/h · 17,500) · 고스트(스포츠 · 3,000 · 5★ · 104 km/h · 26,500). 수락 → 90초 추격(9 m 내 1.2초 유지 = 검거 보상 · 수락/실패 쿨다운 180/30초). `save.v410.bounty`.
> ⑧ **V4.8 총자산 연동** — `assetsBreakdown()`이 `v410.hiddenParts`(Stage 3 지불가 합)를 차량 버킷에 합산(히든 아이템 20,300 + Stage 3 25,500 = 45,800) → 멤버십 카드·티어·리더보드 그대로 반영(V4.8/V4.9 합산식 불변). 메인 메뉴 `UNDERGROUND · 암시장` 버튼(상태 요약: 아이템/Stage 3/수배) + 9섹션 · 카드 23 · 버튼 24 패널.
> ⑨ **눈 검수 수정 4건 (배포 전)** — ㉠ 챕샵 패널 카드 `s NaN`(필드 불일치 → 실제 월드 좌표 `s 24,620 · s 25,800 · s 26,880` + NaN 회귀 체크) ㉡ 암시장을 절벽 위에서 **바다 쪽 목조 부두 데크**로 이전(지형 가림 0 · 도로에서 간판·진열대·컨테이너 전체 시야) ㉢ 금고 잠입 CC0 실사 캐릭터·텍스처 실내·얇은 레이저·뱅크 볼트 도어로 전면 업그레이드 ㉣ 프롬프트 중복 `E — E —` 제거 · 패널 헤더 축약.
>
> **검증** — **V4.10 단독 하네스 11/11 · errors 0 · warnings 0** (`functest.py` V4.10 블록: 부팅·배선·배치 감사(스팟 5+챕샵 3 · roadOk 8/8 · overlaps 0) · 3D 부품 수(암시장 177메시 데크/파일/난간/등 · 잠입 챔버 텍스처 4면·금괴 18·케이스 2·방출기 10·볼트 10·CC0 캐릭터 13 스킨드 메시·조명 8개 잠입 중에만) · 히든 아이템 4종 실효과(니트로 ×1.347 · 감지 24 m · 추격 텀 13.2초 · 스캐너 HUD/레이다 마커) · 밀수(원거리 거부→HUD→내구도 하락 4종→도착 +1,800→실패 압류) · 압류소(탑승 거부·탐조등 회전·잠입 30초·감지 상승 2.8→19.3·발각 −400·근접 회수 자동 탑승·보증금 1,200) · 아지트(수배 삭제 −2,000·카메라 90초 무력화·번호판/도장 스왑 2회 + 수배 −1★·복원) · 챕샵(2.4초 회수 3대·쿨다운·판매 +1,740·패널 좌표 정상 NaN 0) · Stage 3(낮 거부·밤 4종 25,500·실제 물리 배율 1.0664/1.1451/1.0908/0.9996/1.1402·총자산 45,800) · 금고(진입·빔 스윕·경보 피격·정상 통과·숙임 안전/서서 피격·**CC0 캐릭터 run→idle→walk 숙임(crouchAmt>0.9·자세 하강·접지 오차 0·카메라 뒤 −3.25 m)**·24초 탈출·문/휠/LED 전환·성공 +4,400·쿨다운·검거 −800·수배+1·히트+1·포기 15초) · 정보상(정직 라벨·수락·3D 추격 이동·1.2초 검거 +1,500·쿨다운·타임아웃) · 타임아웃·총자산 합산·메뉴 요약 · **전체 리로드 영속**(아이템·Stage 3 배율·손상 챕샵·금고/현상금/밀수/압류/아지트/히트/위장/총자산 복원)). **회귀: V4.9 10/10 · V4.8 10/10 · errors 0 · warnings 0**. **서버 단위 테스트 174/174** (V4.10은 오프라인 전용이라 서버 프로토콜 변경 없음).
> **한계(솔직)** — 전부 절차 지오메트리/캔버스 텍스처(신규 외부 에셋 0 · `ASSETS_LICENSE.md` §27 · 금고 잠입 캐릭터만 기존 V4.5.1 kblood/CharacterCreator CC0 재사용) · 정보상·현상금은 **로컬 AI 라이벌 타깃뿐**(다른 플레이어·가짜 온라인 유저 없음, 라벨 고정) · 멀티 협동 장물·호송 트럭 습격과 위조 신분증·통행증 브로커는 이번 버전 미구현(로드맵 후보 유지) · 금고 잠입 숙임 포즈는 별도 클립 없이 본 FK로 만들었고 보행 중에는 다리 각도가 보행 클립과 섞여 깊이가 달라짐(정지 시 −0.75 m · 보행 중 −0.20 m) · 단속 카메라 무력화는 `world.speedCameras` 단속에만 적용(검문소·추격에는 미적용) · 챕샵 회수 2.4초는 정차 후 `E` 1회로 자동 진행 · Play 스토어 안전 픽션(가상 게임 내 표현 · 실제 범죄 수법·유혈·마약·성적 요소 0)으로 IARC 등급은 출시 전 신고 필요 · 서버 멀티 미배포 상태.

> **V4.10 검수 스크린샷 (`shots/`, `tools/capture_v410.py all` — 스크린샷마다 새 브라우저 프로세스)**
> | 파일 | 내용 |
> |---|---|
> | `v410_black_market.png` | 노을 해안 바다 위 **목조 부두 `HIDDEN DOCK` 암시장** — 컨테이너 4동 스택 · 네온 간판(암시장 · BLACK MARKET · 히든 아이템 4종) · 키오스크 캐노피 · 발광 진열대 4 · 파일 14·난간·등 · 도로 위 차량 — 우측 패널에 히든 아이템 4종 카드(장착 중 · 6,500/4,800/3,800/5,200) |
> | `v410_smuggling_scanner.png` | 알파인 눈길 주행 중 **극비 화물 운송 + 무전 도청기 HUD** — 상단 `SMUGGLING RUN · 도심 → 인제 산악 · 남은 거리 3.7 km · 제한 5:59 · 적재 내구도 100%` · 좌측 `POLICE SCANNER · 검문소 알파인 검문소 앞 2.8 km · 단속 카메라 뒤 81 m (제한 70 km/h) · 검문소 3 · 카메라 1` · 레이다 |
> | `v410_launder_tuning.png` | 합성 2단 — **(A) 해커·브로커 아지트(야간)** 네온 간판 + 패널(`수배 기록 삭제 2,000` · `카메라 90초 무력화 2,500` · `번호판 스왑 & 3초 긴급 위장 도색 — 현재 58가 9056 · chalk_grey` · `원래 번호판 복원`) + 챕샵 카드 좌표 `s 24,620 · s 25,800 · s 26,880`(NaN 0) · **(B) 심야 폐공장 STAGE 3(야간)** 간판 + 패널 Stage 3 파츠 4종 카드(장착 중 · 6,000/7,500/5,500/6,500 · 실효 배율 `최고속 ×1.0664 · 가속 ×1.1451 · 그립 ×1.0908 · 무게 ×0.9996 · 제동 ×1.1402`) |
> | `v410_vault_laser.png` | **지하 금고 3D 레이저 잠입(3인칭)** — CC0 실사 캐릭터(등 뒤에서 `run` 주행 자세 · 블롭 섀도) · 브러시드 스틸 벽·리브·덕트 · 게이트 방출기 하우징/렌즈 · **얇은 빨강-흰 코어 + 글로우 레이저 3줄 가시** · 원형 스틸 뱅크 볼트 도어(금장 링·볼트·휠·LED) · 금괴 팔레트 · 보안 케이스 · 천장 다운라이트 · HUD `CITY VAULT · 지하 금고 · 경보 1/3 · 게이트 3/5 · 위치 11.3 m / 17.2 m · 자세 서기 · 3인칭 잠입` |

---

# SNOW DRIFT 3D — V4.9 (오너십 · 랜드마크 과시 — 프라이빗 아일랜드 별장 · 커스텀 브랜드 창업·튜닝샵 프랜차이즈 · 도심 대형 LED 전광판 임대 + V4.8 눈 검수 수정 2건)

> **V4.9 = 3개 축(섬 · 브랜드 · 전광판)을 전부 실제 3D · 작동 로직 · 상태 · 코인 결제/수익 · `localStorage` 영속 · V4.8 총자산 합산까지** (껍데기 구현 0 · 이모지 0 · 가짜 유저/순위 0 · 오프라인 `로컬 자산`): 신규 `src/ownership_v49.js`(순수 로직) + `main.js` V4.9 블록(3D · HUD · 프롬프트 · 패널) + V4.8 `assetsBreakdown()` 확장.
> ① **프라이빗 아일랜드 별장 `AURORA CAY`** (노을 해안 외해 s 22,400 · lat 104 · **45,000코인**) — 절차 지오메트리 395메시: 모래사장(캔버스 노이즈 텍스처)·잔디 고원·**야자수 12그루**(줄기 6단·잎 8장·코코넛 3) · **2층 화이트 모던 별장**(유리 파사드·몰리언·발코니·LED 소핏·우드 슬랫 9) · **인피니티 풀**(수면·무한대 물끝·수중 라이트·선베드 2·파라솔·스트링 전구 24) · **실내가 꾸며진 2개 층**(거실 소파·TV·벽난로·주방 아일랜드·식탁·펜던트 / 2층 침대·헤드보드·협탁·옷장·샹들리에) · **전용 선착장**(데크·판자·파일 6·볼라드 4·등 4·아치 간판 `AURORA CAY · PRIVATE ISLAND`) · **앞마당 H 헬리패드**(패드·마킹·라이트 10·풍향계). **요트(선착장 접안) 또는 헬기(헬리패드 착륙)로만 입장** — 해안도로 옆(±150 m)에서 차량으로 가면 `프라이빗 아일랜드 — 요트 · 헬기로만 입장 (차량 진입 불가 · E 안내)` 프롬프트만 뜨고 `E`는 `land_blocked`로 거부. 별장 방문 모드 4개 뷰(**1 도착 · 2 거실 · 3 침실 · 4 인피니티 풀**, `V` 순환) · **조명 무드 3종**(낮/노을/파티 — 수영장·실내·스트링·파티 라이트 실제 색·세기 변경, 파티는 펄스) · **`R` 휴식**(차량 정비·연료 100%·수배/벌금 해제·저장·시간 +0.25) · `save.v49.island` 영속(보유·무드·휴식·뷰 방문·체류 시간).
> ② **커스텀 브랜드 창업 — 내 로고 · 튜닝샵 프랜차이즈 3지점** — 이름(2~14자 · 한글/영문/숫자/`. & _ - + !` · **욕설 필터** 내장 목록) + 대표 색상 8종 + **기하학 엠블럼 6종**(오비트·다이아·헥사·볼트·크레스트·에이펙스) → 창업비 2,000코인 → **실제 캔버스 로고**(512×256 차량 도어 데칼, 밝은 비닐 플레이트 + 엠블럼 + 브랜드명) · 1024×256 지점 간판 · 256×256 코너 파일론 · 전광판용 엠블럼을 실시간 CanvasTexture로 생성. **튜닝샵 프랜차이즈 3지점** — `도심 튜닝샵`(6,000 · 52/96/170코인/분 · 업글 4,500/9,000 · s 28,920 도로변) · `해안 튜닝샵`(4,200 · 34/62/110 · 3,200/6,400 · s 19,360 노을 해안, 절벽 테라스 기단 위) · `인제 패독 튜닝샵`(8,000 · 68/122/210 · 6,000/12,000 · **인제 서킷 패독 전용 그룹**, 서킷에 들어갈 때만 표시). 개점/업그레이드 → **60초 주기 매출 적립**(미수령 → `수령` / 자동 적립 ON·OFF / 오프라인 최대 12시간 상한 / 회수율·회수까지 분 표시) · 브랜드를 바꾸면 간판·파일론·데칼·전광판이 **즉시 다시 그려짐** · `save.v49.brand` 영속.
> ③ **도심 대형 LED 전광판 3곳 임대** — `네온 타워 월`(25 m 빌딩 외벽 LED 12.4×6.4 m · s 28,540) · `스카이 게이트`(도로 위 고가 간판 16×4.6 m · 기둥 2 · s 27,300) · `시티 파일론`(18 m 로드사이드 LED 8.4×4.6 m · s 29,100). 유휴 시 `AD SPACE · LED 광고판 임대` + 단가 안내. **단기 30분 2,400코인 / 장기 24시간 12,000코인** 임대 → **내 이름 · 내 차 이름/한정판 시리얼 · 크루 태그 · 한 줄 문구 · 브랜드 로고**를 실시간 캔버스 텍스처로 크게 송출 + **하단 스크롤 티커**(0.12초마다 다시 그려 실제로 흐름, CanvasTexture `version` 증가) · 광고 문구는 패널 입력 즉시 3곳에 반영 · 마크업(`<` `>`)·제어문자 제거 · 만료 시 자동으로 유휴 화면 복귀 · `save.v49.billboard` 영속.
> ④ **V4.8 총자산(억만장자 리더보드) 연동** — `assetsBreakdown()`에 `island`(보유 시 45,000) · `brand`(창업비 2,000 + 프랜차이즈 장부가: 개점가+업그레이드 지불액) · `billboard`(임대 중 슬롯 금액 합)를 실시간 합산 → 멤버십 카드·티어·`asset_report`까지 그대로 반영.
> ⑤ **V4.8 눈 검수 수정 2건** — ㉠ **3D 시리얼 배지 겹침**: `AURORA V12#001/100`처럼 붙던 것을 `· #001/100` 오른쪽 정렬 고정 슬롯 + 이름 자동 폭 맞춤(42 px, 간격 38 px)으로 `AURORA V12 · #001/100` 정리(배지 레이아웃 실측 `v48.limited().badgeLayout`) · ㉡ **요트 선체·수면 반사**: 박스 4개 선체를 **26 스테이션 곡면 선체**(뾰족한 함수미·플레어 현측·상승 용골, DoubleSide, 7점 단면 × 26)로 교체 + 부트 스트라이프·크롬 러버레일·쉬어 밴드 리본 · 현측에 맞춘 현창 8 · **두꺼운 티크 수영 플랫폼(0.26)** + 트랜섬 브래킷·스트럿·스테인리스 사다리 · 함수 레일 16+포스트 18을 실제 쉬어 라인에 배치. 해수면 셰이더는 반사 텍스처 **9탭(5탭 크로스 + 4탭 링) 블러** + 미세 물결 2옥타브 추가·흔들림 축소로 계단 현상 완화(`uReflTexel` 유니폼, 반사 패스에서 해상도 주입).
>
> **검증** — **V4.9 단독 하네스 10/10 · errors 0 · warnings 0** (`functest.py` V4.9 블록: 부팅·배선·정의·배치 감사(2동+전광판 3) · 395메시 실물 3D 부품 수 · 섬 인수/차단/차량 진입 거부/총자산 45,000 · 요트 접안 상륙→4뷰·3무드·휴식→복귀→마리나 귀환 · 헬기 패드 착륙→입장→복귀→차량 소환 · 브랜드 이름 검증 12종·로고 캔버스·데칼 2면·간판 3+파일론 3·리브랜딩 · 프랜차이즈 개점/업글 3단계/5분 850/수령/자동 1,700/24h→12h 상한 122,400/3지점 요율 170·34·68/인제 서킷 표시 · 전광판 유휴→단기 30분→재임대 차단→장기 24h→실시간 티커(프레임·버전 증가)→문구 수정 즉시 반영→마크업 제거→31분 만료→24h 만료 · 총자산 합산·티어 일치·임대 시 장부 이동 · **전체 리로드 영속**(섬 무드·브랜드 간판·데칼·프랜차이즈 레벨·전광판 광고 복원)). **회귀: V4.8 10/10 · V4.7 12/12 · errors 0 · warnings 0**. **서버 단위 테스트 174/174**.
> **한계(솔직)** — 전부 절차 지오메트리/캔버스 텍스처(신규 외부 에셋 0, `ASSETS_LICENSE.md` §26) · 섬은 선착장 접안(요트)·헬기패드 착륙(헬기) 상태에서만 입장 · 브랜드 욕설 필터는 소규모 내장 목록(숫자·기호 우회 일부만 정규화) · 프랜차이즈 매출은 오프라인 12시간 상한 · 전광판 광고 문구는 항목별 상한(이름 16 · 차/시리얼 30 · 크루 12 · 문구 40자)과 마크업 제거 후 표시 · 섬·브랜드·전광판 상태는 내 화면·내 저장 기준(멀티 동기 없음, 총자산만 V4.8 `asset_report`로 전송) · 별장·별관 실내는 방문 카메라 뷰(자유 보행 없음) · 인제 패독 지점은 서킷 진입 시에만 표시.

> **V4.9 검수 스크린샷 (`shots/`, `tools/capture_v49.py`)**
> | 파일 | 내용 |
> |---|---|
> | `v49_private_island.png` | 노을 진 해상 프라이빗 아일랜드 `AURORA CAY` — 곡면 선체 요트가 전용 선착장에 접안 · 헬기가 앞마당 H 패드에 착륙 · 2층 화이트 별장 · 인피니티 풀 · 야자수 12 · 아일랜드 HUD(`도착 · ARRIVAL` · `조명 노을` · 1 도착/2 거실/3 침실/4 인피니티 풀/조명 무드(M)/휴식(R)/나가기(E)) |
> | `v49_brand_franchise.png` | 커스텀 브랜드 `AURORA WORKS`(볼트 · 코발트) — 도심 튜닝샵 간판(`AURORA WORKS · 도심 튜닝샵 · CITY TUNING HOUSE · OPEN · Lv 1 · 52코인/분`) · 차량 도어 브랜드 데칼 · 오너십 패널(로고 프리뷰 캔버스 · 엠블럼 6 · 색상 8 · 이름 입력 · 프랜차이즈 카드 · 전광판 카드) |
> | `v49_billboard_ad.png` | 도심 고가 LED 전광판 `스카이 게이트` 실시간 송출 — `0원으로 버텼다, 이제는 달린다` · `MARVELLA M-12 Freccia #007/100` · `[BKD] · 장수남` · 브랜드 엠블럼+AURORA WORKS · 하단 스크롤 티커 · 한정판 슈퍼카(AURORA #007) 리어 |
> | `v49_v48_polish.png` | V4.8 눈 검수 폴리시 합성 — (A) 곡면 선체·부트 스트라이프·러버레일·티크 수영 플랫폼과 완화된 해수면 반사 (B) `AURORA V12 · #001/100` 배지(간격 38 px, 겹침 0) |

---

# SNOW DRIFT 3D — V4.8 (하이엔드 자산 · 럭셔리 소비 — 상업 빌딩 인수 · 해안 요트 · 헬기 비행 · 한정판 슈퍼카 경매 #001/100 · 억만장자 리더보드 + V4.7 눈 검수 수정 1건)

> **V4.8 = 5개 축을 전부 실제 3D · 작동 로직 · 상태 · 코인 결제/수익 · `localStorage` 영속 · 멀티 프로토콜까지** (껍데기 구현 0 · 이모지 0 · 가짜 유저/순위 0 · 오프라인은 `로컬 자산` / `로컬 기록`으로 정직 표기): 신규 `src/luxury_assets.js`(순수 로직) + `main.js` V4.8 블록(3D·HUD·패널·모드) + 서버 `asset_report` → `asset_board`.
> ① **상업 빌딩·가게 인수 & 패시브 수익** — 도심 상업 건물 4곳을 world30 OBB 감사(roadOk 5/5 · overlaps 0 · minGap 24.8 m)로 배치: `카페 아틀리에`(cafe · 2,400코인 · 36/분) · `나이트 마트 24`(mart 신규 실내 템플릿 · 3,600 · 58/분) · `스파 클린 세차 체인`(garage · 5,800 · 98/분) · `오로라 그랜드 호텔`(public · 12,000 · 215/분). 4곳 모두 **실제 입장 가능한 3D 실내**(카페 에스프레소 바 · 편의점 곤돌라 3열+상품 108+음료 냉장고 · 세차 체인 리프트 · 호텔 카운터)이며 리셉션 상호작용이 인수/경영 패널을 연다. **보유 중에만 60초 주기로 매출 적립**(누적 수익 · 회수율 · 회수까지 남은 분), `[수령]` 수동 수령 / `[자동 적립]` ON 시 1분마다 지갑으로 자동 입금, **오프라인 최대 12시간 상한**(24시간 방치해도 12시간분만), `[매각]`은 70% 환급 + 미수령 매출 일괄 지급. `save.v48.commercial` 영속(부팅 시 폐점 시간 정산).
> ② **해안 선착장 + 62 ft 요트** (절차 지오메트리, 신규 외부 에셋 0) — 노을 해안도로 s 19,000에 3D 선착장(아치 2포스트+빔 · `선셋 마리나` 발광 간판 · 볼라드 10 · 가로등 12 · 매표 키오스크 · 급유 독)과 **SUNSET 62 요트**(68메시: 선체·뱃머리·살롱 유리·플라이브리지·레이더 돔·마스트 등·후면 네임플레이트·항법등·웨이크)가 실제 바다(y −2.5)에 정박한다. s 19,000 근처 정차 → `E` → **요트 인수 18,000코인** → `E` 승선: **데크 투어**(26초 주기 19 m 궤도, 파도 보빙/롤) ↔ **수상 조종**(W/S 스로틀 최대 45 km/h · A/D 조향 · `hdg ±1.35 rad` · 얕은 바다 lat 15.5 / 항로 경계 클램프+감속) · 하선 시 항해 거리·최고 속도·횟수 기록·영속.
> ③ **도심 헬리패드 + AEROX X1 헬리콥터** — 도심 외곽 24 m 헬리패드(`H` 데칼 · 주변등 12 · 풍향계 · 운항 키오스크 · 충돌체) + 헬기 29메시(동체·캐노피·테일붐·4블레이드 메인로터+블러 디스크·테일로터·스키드·비콘). **로터 스풀업 1.6초**(W 홀드) 후에만 이륙 · 상승 6.5 m/s(최대 150 m) · 하강 5.2 m/s · 호버 · A/D 선회 · ↑/↓ 전진/후진(최대 97 km/h) · 착륙(고도 0) 후 `E` 하기 → 차량이 착륙 지점 차로로 소환 · 비행 횟수·최고 고도·최고 속도·착륙 횟수 영속. 온스크린 HUD 버튼으로도 조작.
> ④ **희귀 한정판 슈퍼카 3종 × 시리얼 #001~#100** — `MARVELLA AURORA V12`(supercar · 9,800) · `AEROX ONYX RS`(lamborghini_centenario · 14,800) · `KORSEN PHOENIX GT`(ferrari_288_gto · 19,800). **시리얼별 프리미엄 가격**(#001 = 3.0× · #002~010 = 1.6× · #011~050 = 1.2× · #051~100 = 1.0×), **10분 슬롯 결정적 하우스 경매**(시작가·입찰 단위·즉시구매 1.35× · 입찰 → 180초 타이머 정산 낙찰/실패 · 최고 입찰자 재입찰 차단) + **시리얼 지정 직접 구매**(1~100 입력 · 중복 차단). 낙찰/구매 시 **차고에 실제 편입**(베이스 차량 해금 + 한정 도장 #10304f/#0b0c10/#8e1420 · 골드 림/캘리퍼) → 장착 시 **실제 차체에 `v48SerialBadge` 3D 시리얼 배지**(캔버스 텍스처 `#001/100`)가 붙고 HUD 배지(`#001 / 100 · 톱 3 한정`)가 표시된다. V4.6 세차 오염 레이어 위에도 한정 도장이 유지되고, 차고 도색을 바꿔도 프레임마다 재적용, 해제 시 원복.
> ⑤ **억만장자 리더보드 & SILVER → GOLD → BLACK 멤버십 카드** — 총자산 = 현금 + 보유 차량 + 부동산 + 상업 빌딩 + 한정판 + 요트 + 헬기(실시간 합산·구성 내역 표시) → 60,000코인 GOLD · 200,000코인 BLACK 자동 승급, DOM 멤버십 카드(`#v48Card` 등급 클래스·총자산·카드번호·진행 바·다음 등급) 즉시 갱신. 오프라인은 `로컬 기록 — 오프라인 (다른 플레이어 없음 · 가짜 순위 없음)`으로 나 1명만 표시. 온라인은 서버 `asset_report { total, tier }` → `asset_board` 브로드캐스트(같은 방 실제 플레이어만 · 1초 레이트리밋 · 방 상한 48 · disconnect 시 제거 · welcome에 현재 보드 포함).
> ⑥ **V4.7 눈 검수 수정 1건** — 희귀 번호판 카드 `1004`·`0404`에 `"시작가 NaN코인"`이 보이던 것(`plate_auction.js` 리스트 항목 필드 불일치: `p.startPrice` → `p.basePrice`)을 실제 시작가 `1,200코인` · `900코인`으로 수정하고 V4.7 하네스에 회귀 체크 1줄 추가.
>
> **검증** — **V4.8 단독 하네스 10/10 · errors 0 · warnings 0** (`functest.py` V4.8 블록: 부팅·모듈 배선·배치 감사(4동+헬리패드) · 3D 절차 지오메트리 메시/부품 수 · 상업 인수→5분 적립 180→수령→자동 적립 360→24 h 방치 12 h 상한 25,920→매각 70%+미수령→나머지 3곳 분당 요율 · 4동 실제 3D 실내 입장(카페/편의점 곤돌라 3+상품 108/세차 리프트/호텔 카운터)+리셉션→패널 · 요트 프롬프트→인수→실제 E 승선→데크 투어 19 m 궤도→HUD 버튼 수상 조종→W 가속 28 km/h→W+D 선회→얕은 바다 15.5 클램프→E 하선·기록·영속 · 헬기 프롬프트→인수→E 탑승→W 스풀 1.6 s→상승 17 m→호버→↑·D 전진 63 km/h+선회→공중 하차 거부→S 착륙→E 하기·차량 소환·기록 · 한정판 시리얼 가격표/불량 시리얼/코인 부족/결정적 경매 슬롯/최소가·재입찰 차단/타이머 낙찰/즉시구매/직접 구매/중복 차단 · 경매 낙찰 차량 마운트·즉시구매 도장·직접 구매 장착(3D 배지·HUD `#007 / 100`·골드 림)·도색 변경 내성·해제 원복·재장착 · 총자산 합산 정확·등급 경계(0/1,500/59,999/60,000/199,999/200,000)·GOLD→BLACK 카드 DOM 전환·오프라인 정직 라벨 1행·온라인 시뮬레이션 `asset_report` {total,tier} 전송·실제 플레이어 정렬 3행 · **전체 리로드 영속**(한정 도장·3D 배지·HUD·등급·보드 복원)). **회귀: V4.7 12/12 (11 + NaN 수정 체크) · V4.6 18/18 · errors 0 · warnings 0**. **서버 단위 테스트 174/174** (기존 171 + V4.8 3: `validateAssetReport` 경계 · RoomCore `asset_report`→`asset_board` 정렬·갱신·레이트리밋·불량 거부·퇴장 제거·welcome `assetBoard` · `MultiplayerClient.sendAssetReport`/`onAssetBoard`). 스크린샷 `shots/v48_*.png` 4장(`tools/capture_v48.py all`): `v48_commercial_assets` · `v48_yacht_marina` · `v48_helipad_flight` · `v48_billionaire_card`.
> **한계(솔직)** — 요트·헬기·선착장·헬리패드·한정판 외관은 전부 **절차 지오메트리**(신규 GLB 0, `ASSETS_LICENSE.md` 참고) · 요트는 해안 구역(s 16,080~23,520 · lat 15.5~140) 안에서만 운항(육지 진입 불가 · 다른 선박/충돌 없음) · 헬기는 건물·지형 충돌 판정이 없어 자유 비행(고도 150 m 상한) · 한정판 슈퍼카는 신규 GLB가 아니라 기존 슈퍼카 3종의 베이스 차체 + 한정 도장/림/캘리퍼 + 3D 시리얼 배지 오버레이(그래서 `CARS` 48종·갤러리 수는 불변) · 하우스 경매 입찰자는 나 혼자(오프라인 정직 · 다른 입찰자 없음) · 온라인 자산 보드는 Cloudflare 실서버 미배포로 시뮬레이션 + 서버 단위 테스트로 검증 · 총자산의 차량 가치는 보유 차량 현재가 합계(튜닝·리버리 비용 미반영) · 상업 매출은 접속 중 1분 틱 + 부팅 시 오프라인 정산(12 h 상한) 기준.

> **V4.8 검수 스크린샷 (`shots/`, `tools/capture_v48.py`)**
> | 파일 | 내용 |
> |---|---|
> | `v48_commercial_assets.png` | 하이엔드 자산 패널(`로컬 자산`) — 총자산·구성 · 상업 빌딩 3곳 보유(미수령 144 / 1,218 / 2,058 · 누적 수익 · 회수율 26% · 회수까지 50/63/60분 · `수령`/`매각`) + 호텔 `인수 12,000코인` · 자동 적립 OFF · 도심 도로의 차량 |
> | `v48_yacht_marina.png` | 노을 해안 선착장 — 62 ft 요트 정박 · 데크 투어 궤도 카메라 · 크루즈 HUD(`SUNSET 62 · 요트` · `0.0 km/h` · `정박 중 · 투어 3초 / 26초 주기` · `데크 투어`/`수상 조종`/`하선`) |
> | `v48_helipad_flight.png` | 도심 상공 35.9 m 헬기 호버 비행 — AEROX X1 기체(로터 블러) · 도심 스카이라인 · 비행 HUD(`35.9 m` · `0 km/h` · `로터 100%` · 선회/전진/후진/상승/하강/하기 버튼) |
> | `v48_billionaire_card.png` | 억만장자 리더보드(`로컬 기록`) — `BLACK · 블랙 206,500 코인` 멤버십 카드 · 실시간 총자산 구성(현금 88,940 · 차량 15,000 · 상업 23,800 · 한정판 60,760 · 요트 18,000 · 헬기 32,000) · SILVER/GOLD/BLACK 등급 카드 · 리더보드(오프라인 정직 표기) · 뒤편에 한정판 슈퍼카 후면 3D 시리얼 배지 `AURORA V12 #001/100` |

---

# SNOW DRIFT 3D — V4.7 (경매 · 이벤트 · 소셜 — 희귀 번호판 경매장 · 게릴라 번개 이벤트 · 내 집 멀티 홈 파티 + V4.6 눈 검수 수정 2건)

> **V4.7 = 3개 축(경매 · 이벤트 · 소셜)을 전부 실제 3D · 작동 로직 · 상태 · 코인 결제/보상 · `localStorage` 영속 · 멀티 프로토콜까지** (껍데기 구현 0 · 이모지 0 · 가짜 유저 0 · 오프라인은 `로컬 경매` / `로컬 홈 파티`로 정직 표기):
> ① **희귀 번호판 경매장** (신규 `src/plate_auction.js` + 서버 `plate_*` 프로토콜) — 희귀 번호판 4종: `0001` 국회 제1호(gold · 시작 2,400 / 즉시 4,200 · 입찰 단위 100) · `7777` 럭키 세븐(gold · 1,900 / 3,300) · `1004` 천사(pearl · 1,200 / 2,100 · 단위 50) · `0404` 비밀번호 404(pearl · 900 / 1,600) + **커스텀 문구 번호판 발급(150코인 · 2~8자 한글/영문/숫자/공백 · 욕설(시발·ㅅㅂ·fuck 등)·중복·기본 문구·HTML 문자·길이 차단)**. 입찰(최소가 = 시작가 또는 최고가+단위 · 본인이 최고 입찰자면 재입찰 불가) · 즉시구매 · 3분 타이머 경매(`tick` 1초 정산: 최고가 낙찰 / 입찰 없으면 만료) · 취소(입찰 전만) · 코인 부족 시 실패 처리. **낙찰·장착한 번호판이 실제 내 차량 3D `plateMesh` 캔버스 텍스처에 즉시 반영**(`textures.js drawPlate` gold/pearl/custom 프레임·숫자·`R` 배지 + `car.setPlate(text, style)`) · 장착/해제 · `save.v47.plates` 영속 · 부팅 시 재적용. 오프라인은 `로컬 경매`(경매장 4종 입찰/즉시구매 + 커스텀 발급 + 내 번호판 로컬 경매 등록 — **가짜 입찰자 없음**), 온라인은 서버 `plate_sell` / `plate_list` / `plate_bid` / `plate_buy` / `plate_cancel` → `plate_list`·`plate_bid`·`plate_sold`·`plate_expired` 브로드캐스트(실제 플레이어만 · 방 상한 24 · 중복 문구 차단 · 본인 매물 입찰 차단 · 최고 입찰자 재입찰 차단 · disconnect 후에도 만료까지 유지).
> ② **게릴라 번개 이벤트** (신규 `src/guerrilla_event.js`) — **30분 슬롯(:00 · :30)마다 12분간 1건**, 슬롯 번호 해시로 월드 랜덤 스팟(도로 갓길 s 0~29,999 · lat ±3.4~5.1)에 **실제 3D 오브젝트 스폰**: ㉠ **보물상자**(황금 테두리 크레이트 + 발광 코어 + 높이 34 m 가산 비콘 기둥 + 바닥 스팟 링 + 포인트 라이트 · +320코인 + **실제 튜닝 부품 `sc_splitter`(카본 프론트 스플리터 + 카나드) 해금** + 스탬프) ㉡ **히든 스페셜 랩 차량**(실제 트래픽 sport 차량 리그 클론에 시안 랩 58메시 재질 적용 — 트래픽 풀 불변 · +450코인 + 랩 `guerrilla_aurora` + 스탬프) ㉢ **야간 번개 모임 스팟**(네온 아치 2포스트+상단 네온 · 콘 4 · 시안 포인트 라이트 · +260코인 + 스탬프). HUD(`GUERRILLA · 종류 · 거리 · E — 열기`) · **실제 주행으로 접근(반경 8 m · 14 km/h 이하 정차) 후 `E`** 상호작용 · 코인/부품/랩/스탬프 지급 · 수령 ID 기록으로 중복 수령 차단 · 스탬프 3종 수집 · 수령 로그·영속(`save.v47.guerrilla`) · `≡ → 게릴라 이벤트` 패널(현황 · 3종 카드 · **테스트 트리거 3종 + 전방 130 m 근처 소환 + 취소** · 최근 기록).
> ③ **내 집 멀티 홈 파티** (신규 `src/home_party.js` + 서버 `party_*` 프로토콜) — **내 소유 5룸 멀티룸 집 실내에서만** 파티 열기(미소유/스튜디오/집 밖은 거부, 정직 사유 표시) · 6자리 초대 코드(혼동 문자 O/0/I/1 제외) · 초대 문구 복사 · 강퇴 · 닫기 · 온라인 코드 참가. **상태 동기화**: ㉠ **테라스 야경 조명 무드 3종**(노을 `#ffa25a/#ff5f3a/#ffb070` · 네온 `#8f6bff/#30d8ff/#9a6cff` · 샴페인) → 실제 실내 key/fill/cove 조명 색 + **3D 파티 키트**(천장 네온 바 3 · 글로우 볼(Standard+emissive) · 바닥 링 · 포인트 라이트) 색까지 변경 · ㉡ **TV 3채널 ON/OFF**(드라이브/뉴스/시티 나이트 채널 → 실제 실내 TV `tvOn/tvCh`·`applyTvState`) · ㉢ **파티 BGM 4종**(라운지→lofi · 시티팝→citypop · 신스웨이브→synthwave · OFF → 실제 라디오 `setRadio`) · ㉣ **커피머신 연동**(집 안 커피머신 실제 상호작용 → 파티 커피 +1잔 브로드캐스트). 닫으면 3D 키트 제거 · 조명 색 원복 · 라디오 OFF. 오프라인은 `로컬 홈 파티`(가짜 게스트 없음), 온라인은 `party_open` / `party_join` / `party_leave` / `party_kick` / `party_state` / `party_close` → `party_open`·`party_state`·`party_closed`(방 상한 6 · 손님 8 · 호스트 disconnect 시 자동 닫힘 · guest disconnect 시 제거) · `save.v47.party` 영속.
> ④ **V4.6 눈 검수 수정 2건** — ㉠ **살롱·부티크 포디엄 캐릭터 무릎 클리핑**: 무릎을 가르던 분홍/금 슬라브는 포디엄이 아니라 `interactRing` 메시였음 → 미리보기 중 숨김 + **발바닥을 `character.measure().minY`(스킨 정점 실측)로 `podiumTopY`(살롱 0.14 m)에 정확히 착지**(`footOff` 실측 보정, 살롱 그룹 y 420.142 = 포디엄 상판 + 2 mm) + 미리보기 카메라 눈높이·시선을 낮춰 발끝까지 프레임에 · ㉡ **부티크 좌측 기둥(행잉 의류 레일·마네킹) 가림**: 부티크 포디엄 3개를 좌측 뒤로 옮기고 `previewSpot`을 중앙 앞 통로 (0.6, 1.5)로 이동 → 전신·의상이 중앙에 깔끔히 잡힘(`shots/v47_salon_boutique_fixed.png`).
>
> **검증** — **V4.7 단독 하네스 11/11 · errors 0 · warnings 0** (`functest.py` V4.7 블록: 부팅·모듈 배선·초기 상태 · 경매장 패널/입찰/최소가·자기 입찰 차단/정산 낙찰/즉시반영 3D 텍스처/커스텀 필터·발급 · 즉시구매/장착·해제/로컬 경매 등록·취소·만료/코인 부족 · 온라인 브로드캐스트 시뮬레이션(입찰·밀림·낙찰·판매·만료) · 게릴라 슬롯 결정성/트리거/3D 스폰·HUD/실주행 E 수령/중복 차단/3종 보상·스탬프·영속 · 홈 파티 열기·코드·3D 키트·조명 3종·TV·BGM·커피·강퇴·닫기·온라인 상태 · **전체 리로드 영속**). **회귀: V4.6 18/18 · V4.5 27/27 · V4.5.1 11/11 (합 38) · errors 0 · warnings 0**. **서버 단위 테스트 171/171** (기존 162 + V4.7 9: plate/party 검증기 · RoomCore 경매 정산·만료·상한·파티 열기/참가/상태/강퇴/닫기·상한·disconnect · client wire). 스크린샷 `shots/v47_*.png` (`tools/capture_v47.py all`): `v47_salon_boutique_fixed` · `v47_plate_auction` · `v47_guerrilla_event` · `v47_home_party` (+ `v47_salon_shot` · `v47_boutique_shot` · `v46_hair_salon` · `v46_fashion_boutique` 재촬영).
> **한계(솔직)** — 번호판 경매·홈 파티의 온라인 경로는 실서버(Cloudflare Workers/Durable Objects, V4.2)가 배포돼 있지 않아 오프라인 `로컬 경매` / `로컬 홈 파티`가 기본 동작(온라인은 서버 브로드캐스트 시뮬레이션 + `server/tests/v47_protocol.test.mjs`로 검증) · 게스트가 호스트 집 실내로 물리적으로 들어오지는 않음(상태·코드·강퇴·조명/TV/BGM/커피 동기화만) · 커스텀 문구 욕설 필터는 소규모 내장 목록 기반 · 랩 차량 보상은 랩 해금 기록(전용 외관 도색 프리셋은 V4.8 라이버리 확장 대상) · 게릴라 이벤트 3D 스팟은 도로 갓길 고정 오프셋(랜덤은 s 위치) · 스페셜 랩 차량은 트래픽풀 클론(고유 GLB 아님).

> **V4.7 검수 스크린샷 (`shots/`, `tools/capture_v47.py`)**
> | 파일 | 내용 |
> |---|---|
> | `v47_salon_boutique_fixed.png` | V4.6 수정 확인(살롱 좌 · 부티크 우) — 포디엄 상판에 발끝 착지(무릎 관통 슬라브 0) · 부티크 중앙 통로 전신(좌측 기둥 가림 0) |
> | `v47_plate_auction.png` | 희귀 번호판 경매 패널(`로컬 경매` · 0001 장착 중 · 7777 최고 입찰 2,400 · 남은 03:00) + 차량 후면 3D `plateMesh`에 금장 `0001`(R 배지) 실제 반영 |
> | `v47_guerrilla_event.png` | 야간 월드 3D 보물상자 + 34 m 비콘 기둥 + 스팟 링 + 차량 헤드라이트 + HUD `GUERRILLA 보물상자 5 m · E — 열기` |
> | `v47_home_party.png` | 5룸 샬레 실내 네온 파티 모드(실내 조명·3D 파티 키트 네온) · TV 시티 나이트 채널 · BGM 시티팝 · 커피 1잔 · 초대 코드 패널 + 파티 HUD |

---

# SNOW DRIFT 3D — V4.6 (디테일 · 라이프 · 수익화 — 3D 셀프 세차장 · 고장/견인 콜 · 실시간 한국 시간·날씨 · 헤어 살롱 · 3D 옷가게/명품 부티크)

> **V4.6 = 6개 축을 전부 실제 3D · 작동 로직 · 상태 · 코인 결제 · localStorage 영속 · 멀티 동기화까지** (껍데기 구현 0 · 이모지 0 · 다크 럭셔리):
> ① **3D 셀프 세차장 베이** (신규 `src/v46_life.js` `WASH_BAY` + `main.js` `v46BuildBay`) — 도심 도로변(chunk 74 · s 29710 · side +1 · lat 18.4)에 실제 진입 가능한 3D 베이: 도로와 같은 높이의 콘크리트 패드 · 배수 그레이팅 2열×17슬랫(34) · 강철 갠트리 4포스트 + 원형 아치 2개 + 빔 + 캐노피 + LED 3줄 · 노즐 8개(+팁 8 · 사이드 제트 8) · 거품 탱크(흰 원통) · 물 탱크(청색) · 코인 키오스크 · 완드 암 · 후면 발광 간판(`셀프 세차 베이 / SELF WASH · 24H`) = **90 메시 + PointLight 34** · 충돌체 8(포스트 4 · 간판벽 · 키오스크 · 탱크 2) · 베이 구간만 `world.latLimits/walkLimits`가 열려(23.4 vs 5.85) 차로에서 실제로 진입. **차체 오염이 실제 페인트 `MeshStandardMaterial`에 반영**: 먼지 40+흙탕 55 → `dirtMix 0.63` → 색이 흙빛으로 틴트(colorHex ≠ baseHex) · roughness +0.35 · metalness ×0.65 · envMapIntensity ×0.72, 거품 단계에선 흰 거품막(foamMix), 5단계(프리워시→폼→브러시→헹굼→건조) 완료 시 광택 97%(S/A 등급)·먼지 <5%·foamMix 0으로 복구 · 코인 110 차감 · `save.v46.carwash { washes · spent · bays · last }` 영속 · 물·거품 재충전 42코인(240 L / 18 L). 폼건/고압수/브러시/에어 **실제 파티클**(프리워시 water 200+ · foam 60+ · `emitPS` 스프레이) · 좌상단 `#v46WashHud`(단계·진행률·광택·탱크·코인) · `E`/프롬프트로 진입.
> ② **차량 고장·방전 & 견인 콜** (신규 `src/breakdown.js` 순수 상태머신) — 연료 0%(≤0.5) · HULL 임계(≤5%) · 과열(내구도 <40% + 스로틀 ≥0.55 + 50 km/h↑ → engineTemp 0→100 °C, 18 °C/s·냉각 12 °C/s) 시 **실제 차량 정지**(스로틀 0 · 강제 브레이크 → 0 km/h) + 비상등 ON + **3D 안전삼각대**(주황 반사 테두리 + 흰 내부 + 검정 받침, 차 뒤 3.4 m 배치) + `#v46TowHud`(사유 · 견인 견적 · 모드). **오프라인은 정직하게 `로컬 긴급 출동`**(가짜 유저 없음): 견적(기본 140 + 연료 +50 + 내구도 부족 1.2%/pct + 과열 20+km/h×0.2, 최소 120) 결제 → 체력 100 · 연료 ≥40% · engineTemp 0 · **정비소·튜닝샵 안전 구역(s 24510 · lat −4.6 · P)** 견인 · `save.v46.tow` 영속. **온라인은 실제 플레이어 프로토콜** `tow_call` / `tow_accept`(서버 `room_core.js` — 호출자에게 에코 안 함 · 1인 1대기 · 3초 레이트리밋 · TTL 60 s · 방 상한 12 · own_call/unknown 거부; 수락자 +60코인) · 12 s 무응답 시 로컬 긴급 출동으로 정직 전환 · 다른 플레이어 요청 배너(`#v46TowAsk` 수락/무시). `resetGame`·수리·주유로 자동 해제.
> ③ **실제 한국 시간 · 날씨 실시간 연동 토글** — `≡ → 환경`에 `REAL TIME` 섹션(기본 **OFF** → 기존 시뮬레이션·테스트 100% 보존). ON 시 **Asia/Seoul 태양 고도**(`solarElevationDeg` → elev >8 낮 / ≥−6 노을 / 그 외 밤)로 `state.timeOfDay`를, **Open-Meteo 무료 무키 API**(`https://api.open-meteo.com/v1/forecast?latitude=37.5665&longitude=126.9780&current=temperature_2m,weather_code,is_day,precipitation,wind_speed_10m&timezone=Asia%2FSeoul`, 10분 캐시 · 30분 stale) 응답의 WMO 코드를 게임 날씨·노면으로 매핑(0/1 맑음→clear · 2/3 흐림→clear · 45/48 안개→auto/wet · 51~67 비→rain/wet · 71~77 눈→snowstorm/snow · 80~82 소나기→rain · 95/96/99 뇌우→rain) → V4.5 계절(월→계절)·노면 물리(`save.v45.road` → 마찰 0.58 등)·강설/강우 파티클·`#v46RealtimeHud`(KST 시계+날씨)까지 실제 반영 · 실패 시 **이전 캐시 사용(이전 캐시 라벨)** 또는 **정직한 폴백('실시간 실패 — 네트워크 오류 · 기존 날씨 설정 유지')**.
> ④ **3D 미용실(헤어 살롱)** — 도심 3개 라이프 상권(chunk 70~72, world30 배치 감사 roadOk 3 · overlaps 0 · minGap 43.2 m) 중 하나. 실제 입장 가능한 3D 살롱 실내(12.0×9.6×3.9 m, 100+ 메시): 스타일링 스테이션 3(거울+백라이트 프레임+링라이트+화장대+시술 의자) · 샴푸 베이스 2 · 제품 진열장 4단·보틀 28 · 리셉션 데스크+모니터 · 펜던트 램프 3 · **360° 원형 포디엄+링 LED**. 패널(`#v46SalonPanel`) — **보유 CC0 헤어 4종**(short02·short04·long01·ponytail01 — 실존 메쉬만, 성별별 2종 표시) + **염색 컬러 12종**(시크 블랙·에스프레소·애쉬·허니·플래티넘·와인 버건디·로즈 핑크·코퍼·딥 에메랄드·울트라 바이올렛·코발트·민트 실버 120~240코인). 미리보기는 **실제 3D**: 헤어 머티리얼 틴트(sRGB×2.0) + 새 `_CCEDGE` 정점 스트림(뿌리 0 → 크라운·윗면 1, 스트랜드 밴드)으로 하이라이트 색을 `uHiColor/uHiAmt 0.8` 믹스하는 하이라이트 셰이더 · 헤어 메쉬 스왑(실제 GLB) · **360° 자동 궤도 카메라**(반경 2.05 m, FOV 52). 결제 전엔 `character.v1` 미기록 · 확정 시 견적(스타일 150~220 + 염색 120~240, 보유분 무료) 차감 → `save.v46.salon { styleIdx · dyeId · owned · visits · spent }` + `character.v1 hairStyle` 영속 → **멀티 아바타 스펙 동기화**(wire `dye` 코드 1..12 + `lookTop/lookBottom/lookShoes`).
> ⑤ **3D 옷가게(보세·스트리트) & 명품 부티크** — 두 동(chunk 71 스트리트 캐주얼 · chunk 72 명품 부티크). 실제 3D 실내 — 스트리트 숍(11.6×9×3.7): 행잉 레일 3 · 의류 18+ · 진열 테이블·접힌 옷 · 신발장(박스 20+) · 마네킹 2 · **피팅룸 1**(커튼+전신거울+벤치) · 계산대 / 부티크(12.4×9.8×4.0): 피팅룸 2 · 마네킹 3 · 샹들리에 · 골드 부스. **24개 실제 의류 아이템**(스트리트 12 · 90~250코인 / 부티크 12 · 480~740코인 · 슬롯 top/bottom/shoes · **실존 CC0 메쉬 tshirt/hoodie/jeans/shoes만** · 9 패턴 프리셋 solid/stripes/pinstripe/racing/checker/carbon/camo/gradient/goldtrim · 광택 roughness 0.28~0.95/metalness 0~0.42). 착용 변화는 전부 실제 3D: 의류 머티리얼의 `ccMask` 보조색 + 절차적 128 px 패턴 텍스처(`uPatTex/uPatAmt/uPatScale`) + roughness/metalness/envMapIntensity · 상의는 hoodie↔tshirt 메쉬 스왑(`topStyle`). 패널(`#v46FashionPanel`) — [피팅] 실시간 미리보기(저장 안 됨, 360° 궤도 반경 1.9 m FOV 56, 전체 착장 프레이밍) · [구매] 코인 차감 → `save.v46.wardrobe { owned · equipped{top,bottom,shoes} · spent }` · [착용]/[해제] → `character.v1 topStyle` 영속+아바타 즉시 반영 · 미리보기 닫으면 결제 전 상태로 되돌림 · 매장 전환 칩.
> ⑥ **보너스 미세 개선** — CC0 피부 셰이더에 웜 알베도 밸런스 `vec3(1.035, 1.0, 0.965)` + `envMapIntensity 0.72`(밝은 설원에서 창백해 보이던 피부를 자연스럽게, `mat.color`는 불변 → V4.5.1 틴트 체크 보존). 또한 `stepInterior`의 아바타 배치가 플로팅 오리진을 빼지 않던 버그(먼 곳 실내에서 캐릭터가 실내 밖에 그려짐)를 수정.
>
> **검증** — **V4.6 단독 하네스 18/18 · errors 0 · warnings 0** (`functest.py` V4.6 블록: 상권 배치 감사·베이 구조 90메시/충돌 8 · 오염→페인트 머티리얼→세차 복구 110코인·영속·재충전 42 · 연료/과열/HULL 고장 정지·삼각대·비상등·로컬 190·244코인 견인·온라인 tow_accept 256코인·요청 배너 · Open-Meteo 매핑/시각·노을·밤·토글 ON(눈 폭설·노면 snow·겨울 물리 mu 0.58)·OFF 복귀·캐시 폴백 · 살롱 실내 100+메시·염색 12·헤어 4·미리보기 3D(틴트 #802e3d·하이라이트 #d25267·edgeAttr)·궤도 카메라·결제 380코인·미리보기 되돌림·여성 스타일 2종 · 패션 24종·실내·피팅 360°·구매/착용/해제·미리보기 되돌림 · 멀티 wire dye 6/lookTop 2/lookBottom 17 · **전체 리로드 영속**). **V4.5.1 구간(+V4.6) 29/29 · V4.5 27/27 · V4.4 27/27 · V4.3 17/17 · errors 0 · warnings 0** (각 단독 하네스). **서버 단위 테스트 162/162** (기존 155 + V4.6 7: tow_call/tow_accept 검증기 · character wire dye/look · RoomCore 방송·1인1대기·레이트리밋·own_call·unknown·TTL·방 상한 12·disconnect 정리 · client wire). 통합 `tools/functest.py` 부분 실행 **251체크 OK(FAIL 0)** — V3.2 페달 포인터 캡처·V3.5 비상등·V3.6 연료/체력(0% 연료 → V4.6 고장 정지로 기대값 갱신) 포함. 스크린샷 `shots/v46_*.png` 5장(`tools/capture_v46.py`): `v46_self_carwash_3d` · `v46_breakdown_tow` · `v46_realtime_weather` · `v46_hair_salon` · `v46_fashion_boutique`.
> **한계(솔직)** — 헤어 스타일은 CC0 4종 그대로(신규 헤어 메쉬 없음) · 옷은 CC0 4개 메쉬(tshirt/hoodie/jeans/shoes)에 컬러·패턴·광택 프리셋으로 24종 구성(코트·원피스·액세서리 메쉬 없음) · 피팅룸·살롱 미리보기는 카메라가 매장 벽/부스에 가까우면 일부 가려질 수 있음(궤도 회전으로 피함) · 온라인 견인은 실제 서버(Cloudflare Worker) 배포 환경에서만 실동작(로컬에서는 상태머신·프로토콜·클라이언트 와이어를 테스트로 검증, 오프라인은 로컬 긴급 출동) · 실시간 날씨는 Open-Meteo 가용 시에만 라이브(미연결 시 캐시/폴백 표기) · 바퀴·차체 손상 부품 시각 모델은 없음(체력 수치·연기·limp만).

> **V4.6 검수 스크린샷 (`shots/`, `tools/capture_v46.py`)**
> | 파일 | 내용 |
> |---|---|
> | `v46_self_carwash_3d.png` | 3D 셀프 세차장 베이(아치·노즐·캐노피·간판·거품/물 탱크·키오스크) 안에서 폼건 단계 — 차체 거품막·스프레이 파티클·HUD(단계 26% · 광택 63% · 먼지 45% · 흙탕 62% · 물 216 L) |
> | `v46_breakdown_tow.png` | 연료 소진 고장 정지 — 비상등 ON(HUD 점등)·3D 안전삼각대(주황 반사 테두리)·견인 HUD(로컬 긴급 출동 · 견인 190코인 · [견인 호출]) |
> | `v46_realtime_weather.png` | 실제 한국 시간·날씨 연동 ON — 16:40 KST 노을(2026-12-31) · 눈 -2.8° 폭설 · 노면 폭설 GRIP ×0.58 · 환경 패널(연동 ON) + KST 시계 HUD |
> | `v46_hair_salon.png` | 3D 헤어 살롱 실내 — 포디엄 위 아바타(염색 와인 버건디 + short04) · 시술 의자·베이스·거울 스테이션 · 패널(미리보기·스타일 2종·염색 12종·결제) |
> | `v46_fashion_boutique.png` | 3D 명품 부티크 피팅룸 — 카본 다이아몬드 후디(카본 패턴)·테일러드 울 진(핀스트라이프)·블랙 옥스퍼드 착장 · 부티크 부스 · 패널(보유 3/12 · 장착 3/3) |

---

# SNOW DRIFT 3D — V4.5.1 (CC0 실사 플레이어 캐릭터 전면 교체 + V4.5 눈 검수 폴리시 3건)

> **V4.5.1 = `kblood/CharacterCreator` CC0 실사 캐릭터 + 눈 검수 3건** — ① **플레이어 캐릭터 전면 교체** (`src/character.js` 재작성 · `assets/character/cc/` 6.35 MB, 전부 **CC0-1.0**, GPL 코드 0줄): 남녀 공용 `base_body_anim.glb`(53본 · **12클립** `idle/walk/run/jump/fall/land/walk_back/strafe_left/strafe_right/idle_look/idle_breathe/idle_fidget` · 모프 11개 · `_CCZONE` 내장) + 헤어 4종(`short02`·`short04`·`long01`·`ponytail01`) + 의류 7종(tshirt·hoodie·jeans·shoes·briefs·panties·bra) 온디맨드 로딩. 성별은 모프 스위치(남 `gender_male=1` · 여 `gender_female=1 · breast_cup_max 0.35 · breast_firm_max 0.45 · corr_breast_cup_max__breast_firm_max 0.1575`)이며 `base_body.joints.json` 사이드카로 본 머리를 성별 모프에 맞춰 재배치(성별 전환 시 휴식 스냅샷에서 재계산 — `neck_01` 남 +0.0689 m / 여 −0.0677 m). **재질 틴트**(sRGB 스와치 × gain: Skin 1.6129 · Hair 2.0 · Eyebrow/Eyelash 1.8182 · Iris 2.2222 · Cloth 2.0)로 기존 커스터마이징 UI(피부 6 · 헤어 4[성별별 2] · 헤어색 6 · 상의색 6 · 하의색 4 · **상의 2종[티셔츠/후디]**) 호환, `_CCZONE` 마스크로 옷 아래 피부 트라이앵글 제거(남 hiddenMask 43 → 26,756→17,171 tris · 여 203 → 17,199) + 상위 레이어 가림. **눈 깜빡임**(`blink_left/right` 2~6 s 랜덤 · 120~180 ms). 클립 natural 속도에 맞춰 **도보 1.9 m/s · 달리기 4.3 m/s**, `walk.timeScale = clamp(ms/1.30, 0.85, 1.5)` · `run.timeScale = clamp(ms/2.91, 0.85, 1.5)`(모드 기준 2.4 m/s). **접지**: group.y를 지면에 그대로 두고(0.015 리프트 제거) `root.position.y = −restMinY = +0.002145 m` — 키 남 1.6765 m / 여 1.6710 m, idle/walk/run 발바닥 오차 ±5 mm. ② **V4.5 눈 검수 폴리시 3건**: ⓐ 크루 `[BKD]` 데칼을 현재 차량의 **실제 번호판(`car.plateMesh`) 바로 위 16 mm**에 본문 기준으로 재부착(번호판 겹침 0 — sedan/911/k_suv/rx7 전부 `gapY 0.016` · 차량 교체 시 자동 재부착) ⓑ 실내 **트윈 서브우퍼를 우하단 콘솔/도어 쪽(0.54, −0.47, −0.95 · 0.8×)**으로 내려 핸들 림·계기판·HUD 가림 0(화면 박스 x0 871 > 핸들 x1 851) ⓒ **`CAR CAMP` HUD 카드를 좌상단(24, 248)**으로 옮겨 차체·텐트 시야 확보.
> **검증** — V4.5.1 단독 하네스 **11/11 · errors 0 · warnings 0**(CC0 부팅/남성 기본 · 여성 전환·스켈레톤 오프셋 · 헤어/의상 스왑·틴트 · 패널 28버튼 실제 클릭 · 클립 12종·원샷 복귀 · 자연 눈 깜빡임 · idle/walk/run 접지 ±0.05 m·timeScale · 데칼 4차종 · 우퍼 클리어런스 · CAR CAMP HUD · 리로드 영속). **V4.5 구간 회귀 27/27 · errors 0**. 통합 `tools/functest.py` 는 300초 상한 안에 **V4.2.2 구간 311체크 전부 OK(FAIL 0)** 까지 확인(재컴파일된 V4.1.1 캐릭터 체크 포함). 스크린샷 `shots/v451_*.png` 5장(`tools/capture_v451.py`).
> **한계(솔직)** — 헤어 4종만 확보(bob/braid/afro 미포함) · 코트/스커트 물리·가슴 지글·헤어 물리 없음(정적 스킨) · 표정/립싱크 없음 · 최적화본은 모프 11개(체형 5+눈깜빡임 2+시선 4)만 유지 · 기본 남성 세트 첫 로드 4.37 MB(기존 0.4 MB 대비 무거움) · 1인칭 눈높이 1.57 m로 조정.

---

# SNOW DRIFT 3D — V4.5 (계절·노면 물리 · 개인 차고 쇼룸 · 북악 와인딩 고스트 타임어택 · 크루 · 차박/실내 소품)

> **V4.5 = 실제로 작동하는 5개 축 + 긴급 접지 수정** — ① **계절·노면 진짜 물리 (`src/season_physics.js` 신규)**: 계절 5종(자동/봄/여름/가을/겨울)이 태양·헤미 톤, 안개 색·밀도, 스카이 틴트를 실제로 바꾸고, 노면 5종(자동/건조/빗길/폭설/결빙)이 마찰계수(1.00/0.80/0.58/0.36)·젖음/노면광택 셰이더·강수 파티클·타이어 표면 판정을 바꾼다. **수막현상**: 빗길 85 km/h 초과 시 전륜 그립이 132 km/h에서 −58%까지 급락하고 HUD에 경고(수막현상 + 붉은 테두리). **스노우체인**: 480코인 구매 → 결빙 ×1.78 · 폭설 ×1.55 그립 회복, 건조 아스팔트는 최고속 ×0.96 · 노이즈 ×1.6 페널티. `자동`(기본)은 기존 날씨·지형 물리를 그대로 둔다(기존 동작 100% 보존). ② **개인 차고 쇼룸 (`src/showroom.js` 신규)**: 보유 차량 3~6대를 실제 3D 차량 모델로 다크 룸에 동시 전시 · 스포트 색온도 3종(2800/4300/6200K) · 바닥 3종(옵시디언 타일/브러시드 콘크리트/마블 글로스 — 러프니스·메탈니스·반사 실값) · **유압 리프트 승강**(히어로 차량 + 플랫폼 + 2기둥/암 애니메이션 1.15 m/1.1 s) · 카메라 4종 · 슬롯 배정 · save.v45.showroom 저장. ③ **북악 스카이 와인딩 + 고스트 타임어택 (`src/winding_ghost.js` 신규)**: 인제 서킷과 별도인 2,150 m 폐루프(헤어핀 2곳 R 11.9 m 146° 좌 / R 12.2 m 146° 우 · 가로등 41개 중 실광원 11 · 쉐브론 10 · 나무 150 · 서울 야경 스카이라인 N타워 + 도시 글로우 + 동해 운해 · 330 오브젝트). **실측 고스트**: 스타트라인 통과 시 랩 시작 → 10 Hz로 [t, 누적거리 u, 횡오프셋 lat, kmh] 실녹화 → 완주 시 베스트만 localStorage(`snowdrift3d.ghost.v1`)에 저장 → 다음 랩에서 반투명 고스트 차(opacity 0.34)가 **녹화된 시각 그대로** 같은 위치를 달린다(가짜 AI 고스트 없음 · 느린 랩은 베스트를 덮지 않음). ④ **크루(동호회) (`src/crew_system.js` 신규)**: 크루명·태그 [TAG]·액센트 5색 → 차량 후면 `[TAG] NAME` 데칼 메시 + 해안 아지트(아치·링·간판·조명, 액센트 색) · 실제 주행 거리/드리프트 누적·랭킹 보드 · 오프라인은 정직하게 **'로컬 크루'** + 멤버는 나 1명뿐(가짜 멤버 0) · 온라인은 서버 `crew_*` 프로토콜(crew_state/crew_list)로 실제 룸 플레이어가 멤버. ⑤ **차박 캠핑 + 실내 소품 (`src/camping_interior.js` 신규)**: 숲속 캠핑장(s≈9000)·해안 차박지(s 20050)에서 10 km/h 이하 정차 → **Y / [캠프 전개]** → 지상 텐트 + 루프탑 텐트 + 랜턴 웜 라이트(실 PointLight) + 캠핑 체어 2·테이블 3D 전개(1.2 s) → 휴식 1.0 s → **차량 체력 +45 · 피로 0 · 120 s 버프(피로 증가 ×0.5)**. 실내 소품 3슬롯 8종(방향제 펜던트 3 · 대시보드 피규어 3 · 서브우퍼 2): 룸미러에 매단 방향제는 코너 횡G로 관성 스윙, 대시보드 피규어는 대시 위 실제 3D, 서브우퍼는 V4.4 리듬의 실측 Web Audio 저역 에너지로 콘 펄스. ⑥ **긴급 접지 수정**: `character.js buildAvatar()`가 `KHR_mesh_quantization`(POSITION int16 −1..1) GLB의 `geometry.boundingBox` 때문에 아바타를 **+1.10 m 공중 부양**시키던 버그 → 실제 스킨드 정점 최저 Y(applyBoneTransform, 10,731정점 실측)로 발바닥을 y=0에 정렬. 도보 3인칭 캐릭터가 플로팅 오리진 좌표계에서 카메라와 어긋나던 것도 함께 수정. ⑦ **V4.4 눈 검수 마감 2건**: 보라색 리듬 대시 라인을 계기판 다이얼 좌우로 분할([−0.655,−0.215] + [0.30,0.40], 다이얼 갭 [−0.215,+0.215] 가림 0) · 모바일 390×844 밝은 하늘에서 흰 `KM/H`·`AREA/ODO` 가독성 — **부드러운 text-shadow 3겹만**(박스·스크림 0), V4.5 HUD 세로 배치(겹침 0).
> **검증** — 서버 단위 테스트 `server/tests` **155/155** (기존 144 + V4.5 11: crew_* 4 + ghost_* 2 + validators 4 + client wire 1). `tools/functest.py` **V4.5 27체크**(V4.5 블록 단독 하네스 27/27 · errors 0 · warnings 0 · 32.7 s). V4.4 구간 회귀 27/27 · errors 0. 통합 383체크 전체 실행은 셸 300초 제한에 걸려 V4.2.1 구간(301체크: 299 OK / 2 FAIL)까지 확인 후 잘림 — 실패 2건은 ① V4.1.1 캐릭터 접지 체크가 낡은 bbox 측정식(−1.08)을 쓰던 것 → 실제 스킨드 정점 측정으로 수정 완료, ② V3.2 청크 스트리밍 `dGeo23 −61`(스트리밍 타이밍 플레이크, `unsharedNotDisposed 0 · sharedDisposed 0 · multiDisposed 0 · afterLap1 == afterLap2` 로직 항목은 전부 통과).
> 스크린샷: `shots/v45_season_chain.png`(합성: 폭설+체인 / 결빙 야간+체인 / 빗길 115 km/h 수막현상) · `v45_showroom_lift.png` · `v45_winding_ghost.png` · `v45_crew_panel.png` · `v45_camping_tent.png` · `v45_interior_props.png` · `v45_mobile_portrait.png` · `v45_character_grounded.png`(긴급 접지 수정 눈 검수용 추가) — 전부 `tools/capture_v45.py`로 재현 가능, 직접 눈 검수 후 재수정(쇼룸 카메라 프레임 · 도색 · 스카이라인 높이 2회 · 펜던트/피규어 위치 3회 · 캐릭터 접지).
> **한계(솔직)** — ① 계절 오버레이는 하늘·안개·광원·스카이 틴트·강수·노면광택을 바꾸며 **지형 텍스처(눈밭/풀) 자체는 교체하지 않는다** · ② 쇼룸 전시차는 `createTraffic` 프로토타입 클론(보유 차량 ID 기준) · ③ 와인딩 코스는 고저차 없는 평면(경사·뱅크 없음), 서울 스카이라인·운해는 배경 지오메트리 · ④ 공개 Cloudflare 서버는 미배포 — 크루/고스트 온라인 와이어는 서버 단위 테스트(155/155)와 오프라인 정직 표기로만 검증 · ⑤ 휴식 1초·전개 1.2초 등 캠프 연출은 테스트 가능한 짧은 시간(실사용 쾌감은 추후 조정 여지) · ⑥ 캐릭터 접지 실측: 남 footY −0.012 m / 여 −0.015 m(아이들 애니메이션 자세 기준, 스펙 ≤0.05 m 이내) · root.y = 0.

---

# SNOW DRIFT 3D — V4.4 (멀티 경찰 추격전 · 중고차 경매 거래소 · 드라이브 오디오 리듬 · 새벽 휴게소 포토스탬프)

> **V4.4 = 실제로 돌아가는 4개 축을 붙였다** — ① **멀티 경찰 vs 도주 추격전**: 검문소 3곳(알파인·숲속·해안)을 45 km/h 초과로 돌파하면 수배도가 오르고 라벨 달린 **AI 순찰차**(가짜 플레이어 없음, 솔로에서도 동작)가 사이렌을 켜고 추격, 4초 근접 체포 → 벌금(1★=250코인) · 75 m 이탈 8초 or 터널 → 탈출 +120코인, 경찰 역할로 바꾸면 AI 도주차를 추격·체포(+220코인). ② **중고차 거래소**: 내 차고 차량을 경매/즉시구매로 등록하면 차고에서 잠기고, **튜닝 파츠·리버리·세차 상태·타이어·주행거리가 그대로 승계**된다(입찰·최소가·만료 정산·취소·본인 매물 차단, localStorage). 오프라인은 정직하게 '로컬 매물'이며 테스트 모드의 [테스트 매물 1건 생성] 버튼은 테스트 모드에서만 보이고 저장되지 않는다. ③ **드라이브 오디오 리듬**: 전부 Web Audio로 합성한 3트랙(로파이 나이트 78 · 신스웨이브 112 · 앰비언트 드라이브 92 BPM) → AnalyserNode 40–160 Hz 저역 에너지 → 1인칭 운전석의 얇은 대시/도어 광섬유 라인과 문 쪽 소형 우퍼가 비트에 맞춰 은은하게 펄스, HUD 리듬 바 16밴드. ④ **새벽 휴게소 · 포토스팟**: 휴게소 2곳에서 20 km/h 이하 정차 → 먹거리 4종(실제 코인·체력/연료/수배/그립/앰비언트 버프·쿨다운·만료)과 포토스팟 3곳(실제 WebGL 프레임 + Canvas 2D 합성 1280×800 PNG 스냅샷·골드 프레임·스탬프 씰·첫 스탬프 +200코인·다운로드).
> **모바일 390×844 긴급 수정 포함**: 닫힌 패널의 `visibility:hidden; box-shadow:none; backdrop-filter:none`(열릴 때만 복원)으로 우측 검은 그라디언트/블러 벽 제거, HUD 스크림·속도박스 배경 제거, 텔레메트리 HUD 기본 OFF(≡ → 주행 물리 토글), 세로 HUD 재배치(니트로→지갑 아래 · 평평한 기어바 · EXIT 좌하단 · 휴게소 HUD/프롬프트 분리, 바운딩박스 겹침 0).
> `tools/functest.py` **357 체크 (V4.3까지 330 + V4.4 신규 27)** — V4.4 27/27 통과(단독 실행 검증) · `errors 0`. 서버 단위 테스트 `server/tests` **144/144** (기존 131 + V4.4 13: pursuit/market 프로토콜).
> ⚠ 통합 357체크 전체 실행은 이번 호스트 부하에서 셸 300초 제한에 걸려 V4.3 구간(328체크 전부 OK)까지 확인 후 잘림 — V4.4 구간은 `tools/functest.py`의 같은 V4.4 블록을 그대로 실행하는 단독 하네스로 27/27 전수 통과 확인.

### V4.4 변경 요약
1. **경찰 추격전 (`src/pursuit_system.js` 신규)** — 수배도 5★(KST: 체크포인트 초과 돌파 +1★ 최대 5★ · 바리케이드 암 충돌 +1★·속도 ×0.25 · 스파이크 스트립(>18 km/h) 타이어 파열). 체포 게이지 = 16 m 안에 정지 상태 4초 → 벌금 `min(코인, 250×★)` 차감·수배 해제·`caught+1`. 탈출 = 순찰차와 75 m 이상 or 터널 안 8초 → +120코인. 검문소 3곳 = 알파인 s 3900 · 숲속 s 9500 · 해안 s 17300: 콘·바리케이드 암(회전 피벗)·경광등 폴(적/청 스트로브 PointLight)·스파이크 스트립·간판·투광등 42 메시 그룹. AI 순찰차/도주차는 라벨 스프라이트('AI 순찰차'/'AI 도주차')로 정직하게 표시, 솔로에서도 스폰·추격·체포. 경찰 역할(≡ → 추격전 패널의 역할 칩)이면 AI 도주차(2★)를 체포해 +220코인. 사이렌은 Web Audio(2음 진동) · HUD `#pursuitHud`(역할·별·단계·거리·체포 게이지·탈출 남은 초·벌금) · 메뉴 값 '수배 N성'/'순찰'/'시민'.
2. **중고차 거래소 (`src/used_market.js` 신규)** — 내 차고 차량 선택 → 경매(시작가·입찰 단위·시간)/즉시구매(가격) 등록. 등록 즉시 차고에서 잠금(중복 등록 `not_owned` 거부) · 승계 데이터: 튜닝 파츠 목록 · 리버리(base hex·번호) · 세차(dust/mud/scratch/spots) · 타이어 세트(마모) · 주행거리(km). 입찰: 최소가 = 시작가 또는 최고가+단위, 본인 매물 거부(`own_listing`), 입찰이 있으면 취소 불가(`has_bids`); 경매 만료는 `tick()`이 정산(sold → 구매자 차감·차량 이전, 판매자 입금). 구매 시 미보유 튜닝 파츠는 보유 목록에 추가되고 리버리·세차·주행거리가 그대로 넘어온다. 저장은 `localStorage['snowdrift3d.market.v1']`에 **로컬 활성 매물만**(테스트·온라인 매물 복원 안 함). 오프라인 헤더는 '로컬 매물 · 오프라인 (공개 서버 미배포) · 가짜 유저 없음'. 테스트 모드에서만 [테스트 매물 1건 생성](정직한 '테스트 매물' 배지) → 구매/입찰 흐름 시연. 서버(protocol/room_core): `market_list/create/buy/bid/cancel`, `tick()` 정산·브로드캐스트.
3. **드라이브 오디오 리듬 (`src/audio_rhythm.js` 신규)** — 전부 합성(외부 음원 없음): 로파이 나이트 78 BPM · 신스웨이브 112 BPM · 앰비언트 드라이브 92 BPM(kick/snare/hat/bass/chord/arp 16스텝 패턴, ADSR 엔벨로프). AnalyserNode(fftSize 1024 · 43 Hz/bin) → 40–160 Hz 저역 RMS(bass)·16밴드 스펙트럼·비트 게이트. 1인칭 운전석에서 카메라 자식 리그(대시 좌측 얇은 광섬유 라인 5 mm + 도어 A필러 라인 4 mm + 문 쪽 소형 동심 우퍼 링)가 저역에 맞춰 밝기·스케일 펄스(additive 소프트 글로우, 내비·계기판을 가리지 않는 위치), 무드 3종(violet #a855f7 · ember #ff6b35 · ice #00e5ff). HUD `#rhythmHud`(트랙명·BASS·16바·비트 점) · ≡ → 드라이브 오디오 패널(트랙/무드/볼륨/ON-OFF) · 메뉴 값 'ON · 트랙'. 무음(M) 존중, 정지 시 노드 전수 disconnect(active 0 · leaks 0), 다음 트랙 전환.
4. **새벽 휴게소 · 먹거리 · 포토스팟 (`src/rest_stop.js` 신규)** — 휴게소 2곳(숲속 s 7340 · 해안 전망 s 20050, lat 4.35)에 키오스크·카운터·차양·메뉴판·웜 조명 5개·벤치·포토 아치(각 32 메시). 14 m 존에 20 km/h 이하로 정차하면 휴게소 HUD(4종 버튼·섭취 진행 바·활성 버프 남은 초). 음식: 소떡소떡 120(수배 −1★·차량 체력 +10) · 휴게소 우동 180(체력 +35·연료 +15%) · 얼큰 라면 150(45초 횡그립 ×1.10) · 따뜻한 아메리카노 90(60초 앰비언트 ×1.35·전조등 강제 점등) — 실제 코인 차감·섭취 시간·쿨다운·버프 만료·`save.v44.foodCounts`. 포토스팟 3곳(숲속 NO.1 · 해안 전망 NO.2 · 인제 전망대 NO.3 = 인제 서킷 전용 프레임): P/셔터 → `renderFrame()`으로 실제 WebGL 프레임을 읽어 Canvas 2D로 **1280×800 PNG** 합성(장소명·영문명·NO.·차명·브랜드·날짜·골드 이중 프레임·스탬프 씰 'STAMP n/3'·NEW STAMP +200 COINS) → 자동 다운로드 + `save.v44.stamps`·localStorage 영속 + 패널 마지막 스냅샷 미리보기(이미지 src = data:image/png). PNG는 내장 인코더(CompressionStream deflate + CRC32, RGB8)로 생성 후 브라우저 코덱 폴백.
5. **모바일 390×844 (긴급 지시)** — `index.html`: 닫힌 패널 `visibility:hidden; box-shadow:none; backdrop-filter:none`(+`.open`에서 복원), `#hudTlScrim` 세로 숨김·`.speedbox` 배경 제거, 세로 전용 `@media (max-width:600px) and (orientation:portrait)` 블록(니트로 지갑 아래 · 스티어링 112 px · 평평한 기어바 · EXIT 좌하단 · 휴게소 HUD는 프롬프트 위로 분리 · 추격 HUD 좌상단 · 리듬 HUD 우상단), `state.v422Hud=false` 기본 OFF + ≡ → 주행 물리 패널의 `#physHudBtn` 토글(패널 실시간 수치는 HUD OFF여도 갱신).
6. **서버 프로토콜 (`server/src/protocol.js` · `room_core.js`)** — `pursuit_role/state/checkpoint/bust`(서버 권위: 체크포인트 돌파 heat(>45 km/h만 +1, 최대 5★) · 경찰만 체포, 대상 heat>0·최근 위치 25 m 이내, 보상 220 · rate-limit) · `market_list/create/buy/bid/cancel`(활성 24건 상한, 경매 만료 정산 `tick()`, welcome에 `market` 스냅샷, `src/mp_client.js` = `server/client_protocol.js`). `server/tests/v44_protocol.test.mjs` 13개 추가.
7. **검증** — `server/tests` 144/144 · `tools/functest.py` V4.4 27체크(V4.4 블록 단독 하네스 27/27 · errors 0) · `tools/capture_v44.py` 7장(+합성 스냅샷 PNG) 전부 눈 검수 후 재수정(카본 실내 라인 슬림화 2회 · 휴게소 키오스크를 접근 방향(−Z)으로 이동 · 중앙 가로등 제거 · 시장 차량 목록 스크롤 압축).
8. **한계(솔직)** — ① 공개 Cloudflare 게임 서버는 미배포: 멀티 추격전·거래소의 온라인 와이어는 서버 단위 테스트·클라이언트 인바운드 처리·오프라인 UI까지 검증, 실서버 실시간 플레이는 미검증. ② 추격전 탈출은 75 m 이탈 또는 터널 8초(시야 차단 모델 없음). ③ AI 순찰차는 스크립트 추격(전용 물리 없음). ④ 거래소 거래 내역 히스토리는 세션 메모리(활성 로컬 매물만 저장). ⑤ 사진 합성 PNG는 1280×800 고정. ⑥ 통합 functest 전체 실행은 호스트 부하로 300초 제한에 잘림(위 ⚠ 참고).

---

# SNOW DRIFT 3D — V4.3 (카밋·본넷/트렁크/도어 개폐·조수석 동승 · BOV·안티랙 · 관전 드론 · 시즌 랭킹 TOP 10 · 1인칭 시야 전수 수정 · 랜드마크 접지)

> **V4.3 = 겉모습이 아니라 실제로 움직이는 5개 기능을 붙였다** — ① 카밋 스팟 3곳(도심 광장·해안 주차장·인제 패독)에서 입장하면 주변 차량·스팟 조명·카밋 HUD가 실제로 켜지고, 본넷·트렁크·양쪽 도어가 회전 피벗으로 열린다(모델에 실제 파트 노드가 있는 10종은 그 파트를, 나머지 38종은 열 때만 보이는 키네마틱 오버레이 리드). ② 레브 쇼케이스는 실제 엔진 rpm·스로틀을 흔들어 **터보 BOV 쉬익(Web Audio 필터 노이즈 스위프·차급별 프로파일·전기차 무음) + 안티랙 팝콘 뱅 + 백파이어 화염**을 터뜨린다. ③ **관전 드론 카메라**는 절대 좌표로 비행하며 Floating Origin 재중심에도 좌표가 그대로다. ④ **시즌 랭킹 TOP 10**은 실제 주행 기록만(가짜 유저 없음) 로컬+온라인 프로토콜로 쌓는다. ⑤ 운전 중이던 수남님이 짚은 **"1인칭 앞이 안 보인다"** 를 48종 전 차종 레이캐스트 감사로 확인해 **26/48 차단 → 0/48** 로 고쳤다.
> `tools/functest.py` **330 체크 (V4.2.2 313 + V4.3 신규 17)** — **329/330 통과 · `errors 0`** (실패 1건: 헤드리스 SwiftShader `CONTEXT_LOST_WEBGL` 콘솔 경고 체크 — V4.2.0 이래 동일한 환경 한계, 경고 414건은 전부 그 컨텍스트 손실 연쇄). 서버 단위 테스트 `server/tests` **131/131**(기존 125 + V4.3 6).

### V4.3 변경 요약
1. **1인칭 운전석 시야 전수 수정 (긴급 지시)** — `src/car_meta.js`에 `COCKPIT_FIX`(차종별 eye/pitch + cockpit 전용 hide/clear 재질) · `VINISH_COCKPIT_FIX`(911·트래픽/레거시 12종 pitch/dy)를 추가하고 `src/car.js`가 공용 리그 생성 **전에** eye를 덮어쓰게 했다. 감사 기준: 운전석 eye에서 전방·±10° 레이(0.05~2.5 m)에 **불투명** 메시(transparent & opacity≤0.5, AdditiveBlending 제외) 히트 = 차단, −8° 레이는 0.45 m 미만 히트만 차단. 수정 전 26/48 차단(내비 스크린·핸들 림·격벽 안 eye·준불투명 앞유리 material_7 opacity 0.76·헤드레스트·A필러·카본 셸 앞유리 등) → 수정 후 **0/48**, −8° 최소 히트 0.51 m. 변경 차종 17종 cockpit 캡처 직접 눈 검수(`shots/v43_cockpit_visibility_sheet.png`).
2. **랜드마크 접지 폴리시 (`src/world.js`)** — ① 등대 타워가 기단 위로 1.2 m 떠 있던 것을 타워 하단 1.2 m(기단 상단 2.4 m 안으로 1.2 m 매설)로 내려 붙이고 베이스 칼라·문·창 추가(`towerGap 0`). ② 모든 비터널 랜드마크(9곳)에 3.2 m 넓힌 콘크리트 **기초 옹벽(스커트)** 을 넣어 주변 최저 지반(확장 apron 샘플)보다 **2.2 m 아래까지** 매설 → 경사면에서 기초가 들떠 보이지 않는다. 빌드 시 `landmarkAudit`(baseY·지반 hi/lo·스커트 깊이·등대 gap)를 기록하고 functest가 실측 검증.
3. **카밋(Car Meet) · 개폐 · 동승** — 스팟 3곳: 도심 광장(s 25,520 · lat +4.35) · 해안 주차장(s 19,080 · lat −4.35) · 인제 패독(s 120 · lat −10.4, 인제 서킷 전용). 링·아치·간판·조명(점등 시 PointLight 40~68 + 빔)이 실제 3D로 있고, 입장하면 바이스탠더 차량 3대와 개별 조명이 배치된다. HUD 퀵 버튼(본넷·트렁크·도어L·도어R·레브·안티랙·조수석·나가기) + 스팟 근접 시 "카밋 입장" 프롬프트 + `≡ → 카밋 (Car Meet)` 패널. **개폐**: 모델 노드(`hood/bonnet`, `trunk/boot`, `door_L`, `door_R`)가 있으면 bbox 가장자리에 힌지 피벗을 만들어 그 파트를 회전(10종), 없으면 차체 페인트색 오버레이 리드(38종 · 열 때만 표시) — `car_meta.js`의 `BODY_PARTS_META`에 차종별 실태를 그대로 적었다. **동승**: 솔로에서는 FSD 오토를 켜고 조수석 시점(`cameraMode 'passenger'` · eye x 미러 · 드래그 둘러보기 ±120°/±40°)으로 실제 주행을 체험, 멀티에서는 `passenger` 프로토콜(request/accept/decline/leave)로 다른 유저 차 조수석에 탑승. 동기화 메시지 `car_meet`(spot·open 4비트·rev·antilag)는 0.25 s 스로틀 전송, 서버가 같은 방 다른 플레이어에게 중계.
4. **터보 BOV & 안티랙/팝콘 (`src/bov_system.js` 신규)** — 부스트 압력 모델(터보/디젤은 스풀 래그, flat6·V10/V12·V8은 고회전 인테이크 피시, EV는 완전 무음). 4,200 rpm 이상(디젤은 60% redline) 가속 후 **스로틀 오프 또는 변속** 시 압력 비례 강도로 BOV 발사: 밴드패스 노이즈 스위프 + 플러터 버스트 + (터보/디젤) 사인 휘슬, 6개 클래스 파라미터(`super_crisp·sport_crisp·muscle_deep·turbo·diesel·ev`). 튜닝(배기 sport/track 또는 엔진 stage1/2) 또는 카밋 레브 모드에서는 스로틀 오프 시 1~4연발 팝콘 뱅(기존 `playPopSound` 경로) + `emitFlames` 백파이어 화염. 모든 노드는 `onended`에서 disconnect(활성 0·누수 0 확인), 라우팅은 `audio.master` 경유라 마스터 게인·음소거를 그대로 따른다. 카밋 "안티랙" 버튼은 6연발 즉시 예약.
5. **관전 드론 카메라 (`src/drone.js` 신규)** — `≡ → 관전 드론` 또는 `U` 키(기존 `V`는 기어 D 키라 충돌 피함)·ESC 종료. WASD/방향키 수평 비행, Q/E(또는 HUD ▲▼ 버튼) 고도, 드래그 회전, 모드 순환 FREE → FOLLOW(차 뒤·위 오프셋 유지) → ORBIT(반경 13 m·고도 유지 회전), 대상 전환(멀티 시 다른 유저 차). HUD에 고도(m)·속도(m/s)·대상 거리·모드·대상. 카메라는 **절대 좌표**로 배치되고(월드루트가 −origin), 드론 비행은 `updateCamera` 직전 같은 프레임에 처리해 카메라=드론 위치가 일치한다. 5 km 텔레포트로 원점이 재중심돼도 드론 절대 좌표 이동량 0.000(테스트).
6. **시즌 랭킹 보드 TOP 10 (`src/leaderboard.js` 신규)** — 4개 보드: 인제 서킷 랩타임(낮을수록 상위) · 인제 드리프트 점수 · 30 km 최고속도 · 직업 누적 수익. 실제 런에서만 자동 등록: 인제 랩 크로스(`v420OnLapCross`) · 드리프트 존 종료(`v420InjeZoneClose`) · 주행 중 최고속도(`v43Step`) · 직업 완료(`completeJob` → `save.stats.jobCoins`). 저장은 `localStorage('snowdrift3d.leaderboard.v1')`, 온라인 방에 연결되면 `leaderboard_submit` 전송 + 서버 스냅샷(`welcome.leaderboard`·`leaderboard` 브로드캐스트)을 합산(온라인 행은 출처 배지 `온라인`, 로컬 행은 `로컬`·`내 기록`). **가짜 유저 이름은 넣지 않았고**, 오프라인에서는 헤더·푸터에 `로컬 기록 (온라인 서버 연동 시 실시간 공유)` 를 그대로 표시한다. `≡ → 시즌 랭킹 보드`: 탭 4개, 순위·이름·기록·가상 브랜드·차종·날짜, 기록 초기화(2번 누르기 확인).
7. **서버 프로토콜 (`server/src/protocol.js` · `room_core.js`)** — `validateCarMeetState` / `validatePassenger` / `validateLeaderboardSubmit`(보드 4종 whitelist, 값 유한·양수, carName/brand 문자 whitelist로 마크업 제거), `RoomCore`: `car_meet`는 보낸 이를 뺀 같은 방에 중계 + 플레이어별 최신 상태 보관, `passenger`는 대상에게만 라우팅(자기 자신·없는 대상 거부), `leaderboard_submit`은 보드별 TOP 10 정렬·브로드캐스트, `welcome`에 현재 스냅샷 포함. `src/mp_client.js` = `server/client_protocol.js`에 `sendCarMeet/sendPassenger/sendLeaderboard` + `onCarMeet/onPassenger/onLeaderboard` 콜백 추가.
8. **검증** — `tools/functest.py` 330 체크(313 + V4.3 17) → 329/330 통과 · errors 0 + `server/tests` 131/131. V4.3 신규: 48종 cockpit 레이캐스트(0 차단·−8° ≥0.45 m) · eye/pitch 오버라이드 실측 · 랜드마크 9곳 스커트 ≤ −2.0 m·등대 gap 0 · 카밋 3스팟·프롬프트·입장(차 3대·조명·HUD) · 개폐 4종 60°·오버레이 표시/숨김 · 레브→BOV 발사·팝콘·화염·안티랙 6연발 · BOV 클래스 5종+EV 무음·저rpm 무발사·변속 발사·튜닝 anti-lag·노드 누수 0 · 조수석 솔로(FSD 자동 주행·시야·둘러보기·종료) · 동승 멀티 와이어 흐름 · 드론(절대좌표 카메라=드론·HUD·비행·회전·ORBIT/FOLLOW·대상·종료) · 드론×Floating Origin 시프트 0 · 카밋 패널 · 랭킹 정렬·10건 상한·잘못된 값 거부 · 랭킹 패널·초기화 2클릭 · 온라인 합산/오프라인 복귀 · 실제 주행 최고속·실제 직업 수익 자동 등록 · 새로고침 후 유지.
9. **한계(솔직)** — ① 48종 중 **10종만** 실제 GLB 파트 노드가 있어 진짜 힌지 회전이고, 나머지 38종(911 포함)은 열 때만 나타나는 오버레이 리드다(닫힌 차체는 뚫리지 않지만 열면 안쪽이 비어 보인다). ② 랭킹 온라인 행은 **같은 방 세션 메모리** 기준(RoomDO 영구 저장 아님)이며, 공개 Cloudflare 서버는 여전히 미배포라 실사용 온라인 검증은 로컬 서버 테스트로만 했다. ③ 등대 기초 옹벽은 경사가 급한 해안 절벽 랜드마크(야시장 등)에서 도로 쪽에 노출되는 콘크리트 벽이 높다(들뜸은 없음). ④ 조수석 원격 탑승(다른 유저 차)은 서버·클라이언트 와이어 흐름과 카메라 추종을 테스트로 검증했고, 실제 원격 차량 좌표는 멀티 클라이언트 보간 위치를 쓴다. ⑤ 드론은 보행/실내 모드에서는 진입할 수 없다(운전 중에만).

---

# SNOW DRIFT 3D — V4.2.2 (2D 바이시클 핸들링 물리 리뉴얼 · 리얼 ↔ 아케이드 비교 모드)

> **V4.2.2 = 1D 레일 조향(`steerIn × maxLat`)을 2D 다이내믹 바이시클 모델(Pacejka 간이 타이어 곡선 · 240 Hz 서브스텝)로 교체** — 전륜/후륜 슬립각(αf·αr) → 횡력 → 요 각속도(r) · 차체 횡속도(v) 적분, 하중 이동(FzF/FzR), 속도 감응 조향비, 셀프 얼라이닝 토크, 트레일 브레이크·핸드브레이크 드리프트 + 카운터스티어, `fuel_tires.js` 그립(타이어 4종 × 노면 4종)이 μ·타이어 강성에 실제로 물린다. `≡ → 주행 물리`에서 **리얼(2D 바이시클, 기본) / 아케이드(기존 레일)** 전환(세이브 영속).
> `tools/functest.py` **313 체크 (기존 302 + V4.2.2 11)** — **312/313 통과 · `errors 0`** (실패 1건: 헤드리스 SwiftShader `CONTEXT_LOST_WEBGL` 콘솔 경고 체크 — V4.2.0·V4.2.1과 동일한 환경 한계, 경고 227건).

### V4.2.2 변경 요약
1. **2D 다이내믹 바이시클 모델 (`src/vehicle_dynamics.js` 신규)** — 상태 = 요 각도(θ, 도로 접선 기준) · 요 각속도 r · 차체 횡속도 v · 실조향각 δ · 롤/피치(2차 스프링-댐퍼). 매 프레임 240 Hz 서브스텝으로 ① 슬립각 `αf = δ − atan((v + a·r)/u) + 어시스트`, `αr = −atan((v − b·r)/u)` ② Pacejka 간이 곡선 `Fy = μFz · sin(C·atan(B·α))` (B 14.5 · C 1.45, 마찰 타원으로 종방향 힘과 합산) ③ 요 모멘트 `Iz·ṙ = a·Fyf − b·Fyr` · `v̇ = (Fyf+Fyr)/m − u·r` · `u̇ = axDriver + v·r` ④ θ̇ = r − k·vAlong, ds/dt = vAlong/(1 − k·lat), dlat/dt = vLat. 도로 레일 좌표(`state.s`, `state.lat`)와 절대 좌표는 그대로 — Floating Origin · 30 km 월드 · 인제 고저차/경사(`f.y`)와 호환. 차급 6종(sport/sedan/suv/classic/truck/bus/…: 질량·CG 전후 비·CG 높이·롤/피치 강성·구동/제동 배분)과 튜닝(서스펜션·타이어·브레이크 하중 배수)이 파라미터로 들어간다.
2. **하중 이동(Weight Transfer)** — 가속 `axDriver` → 후륜 하중↑/전륜↓(스쿼트 +0.95° · FzF:FzR 5034:9191 N = 35:65), 제동 → 노즈 다이브 −2.15° · FzF:FzR 11210:3014 N = 79:21(전륜 1.49×). 코너링 좌우 이동 `dFzLat = m·ay·h/T`(25 m/s 풀조향 3,198 N = 0.22 g) → 롤 1.31°와 차체 `rotation.z`(롤)·`rotation.x`(피치)로 3D에 그대로 반영. 타이어 하중 민감도(μ가 하중↑에 따라 소폭 감소) 포함.
3. **속도 감응형 조향비 & 셀프 얼라이닝 토크** — 최대 실조향각 `δmax = steerLock / (1 + (v/5.9)²)`: 40 km/h 7.66° → 140 km/h 0.80° (9.5배 차), 요레이트 35.5 → 9.5 °/s (3.7배), 횡G는 0.70 → 0.62 g로 일정. 핸들을 놓으면 SAT(τ 0.20 → 0.085 s)로 조향각 0 복귀, 140 km/h에서 0.33 s 안에 요레이트 <1 °/s · 슬립 <0.5° 로 직진 복원.
4. **드리프트·카운터스티어** — 핸드브레이크(`K` 키 / 모바일 `DRIFT` 페달)는 후륜 그립을 0.26×로 끊고, 트레일 브레이킹은 제동 하중 이동으로 후륜 한계를 먼저 넘긴다(28 m/s·조향 0.85·제동 0.35 s → αr 7.41° vs αf 3.18°, 드리프트 7.5°). 슬립이 붙으면 **바디 슬립과 같은 방향으로 꺾는 카운터스티어에만** 조향 권한을 `+1.25·|β|`로 열어(일반 코너링은 기본 잠금 유지) 미끄러짐을 잡고 탈출: 핸드브레이크 0.30 s → 요 47.3 °/s · αr 8.56° → 반대 조향 0.45 s → 바디 슬립 −0.11° · 드리프트 7.2° 유지 · 요 −12 °/s → 조향 해제 → 직진. 스핀아웃 완화 어시스트(`SPIN_ASSIST 0.22`) 포함.
5. **타이어 × 노면 연동 (`fuel_tires.js`)** — `v422BuildParams`가 `v420GripNow()`의 그립 배수를 μ(=0.92·grip)로, 타이어 드리프트 계수를 후륜 한계로 받는다. 실측(911 · 25 m/s 풀조향 1.2 s): 건조 아스팔트 슬릭 μ1.52 · 0.753 g · αf 1.59° / 스노우 μ1.26 · 0.726 g · αf 1.84° · 젖은 노면 스노우 μ1.04 · 0.693 g · αf 2.25° / 슬릭 μ0.65 · 0.574 g · αf 3.86° · 눈 스노우 μ0.92 · 0.668 g · αf 2.58° / 슬릭 μ0.23 · 0.213 g · αf 5.96°. (V3.3 차종 차별화·V4.2.0 타이어 체크는 arcade 토글로 기존 그대로 검증, V4.2.2 체크는 실모델에서 다시 검증.)
6. **주행 물리 비교 모드 UI** — `≡ → 주행 물리` 행(현재값 `리얼 2D` / `아케이드`) → `#physPanel`: 두 카드(리얼 (2D 바이시클) · 아케이드 (기존 레일)) + 현재 상태 설명 + 실시간 텔레메트리(αf·αr·r·δ·Fz 비·LAT G·β·μ). 선택은 즉시 `state.drivePhysics` + `save.drivePhysics`(`localStorage`)에 저장 → 새로고침 후에도 유지(리얼 ↔ 아케이드 왕복 검증). 수동 주행(리얼)에서는 화면 왼쪽에 `2D BICYCLE MODEL` 텔레메트리 HUD(αf/αr 슬립각 · r · δ · FzF:FzR · LAT G · β · DRIFT · ROLL · PITCH)를 실시간 표시. 모바일 조작에 `DRIFT`(핸드브레이크) 페달 추가.
7. **호환** — FSD 오토(`autoControl`)는 리얼 모드에서 퓨어 슈트(전방주시점 추종)로 차로 유지·차선 변경·속도 계획, 30 km Floating Origin 재중심·인제 서킷 드리프트 존 점수·직업 25종 메카닉·멀티플레이 `mpLocalState`(`speed` · `latVel` → `driftAngle` 계약, 텐덤 8 m/s·8° 임계) 모두 리얼 모드에서 재검증. 아케이드 모드에서는 V4.2.1과 같은 1D 레일이 그대로 동작.
8. **검증** — `tools/functest.py` **313 체크 = 기존 302 + V4.2.2 11**: 기본값 리얼 · 패널/토글/저장/HUD · 하중 이동 · 속도 감응 조향 · SAT · 트레일 브레이크+카운터 · 핸드브레이크 드리프트+카운터+복귀 · 타이어×노면 6조 µ/횡G/슬립각 · 리얼 모드 FSD/플로팅 오리진/멀티 계약 · 리얼 모드 인제+직업 25 · 새로고침 영속. 스크린샷 `shots/v422_drift_countersteer.png` · `v422_latg_chart.png` · `v422_menu_physics_toggle.png`(+`v422_physics_panel_arcade.png`) · `v422_telemetry_sheet.png`. `tools/capture_v422.py`.
9. **작업 중 잡아 고친 버그** — ① 첫 프레임 `dt = 0` → `sAcc/dt = 0/0` 로 `state.s` 전파 NaN → 가속·소리 불능(`setTargetAtTime` non-finite) → `v422Step` dt 하한 1e-6. ② `updateGearbox` 가 정지/비-D 상태에서 조기 반환할 때 `shiftCut` 이 줄지 않아 시프트 컷 중 정차하면 스로틀이 영영 0 → 조기 반환에서도 shiftCut 감쇠. ③ 카운터스티어 판정을 `steerIn·β` 부호만 보던 것 → 일반 코너링의 기구학 슬립 `(b/L)·δ` 보다 클 때만 권한을 열도록. ④ 서브스텝 `u` 이중 가속(가속·제동·핸드브레이크 감속 2배) 수정.
10. **한계(솔직)** — ① 리얼 모드에서는 핸들을 꺾지 않으면 도로 곡률 따라 차가 차선을 벗어난다(실제 물리 — 아케이드 모드는 기존 레일). ② 기존 302 체크 중 조향·충돌·연료·라디오 등 1D 레일 전제 동작은 `아케이드` 토글로 실행해 회귀 검증하고, 리얼 모드는 V4.2.2 11 체크(FSD·오리진·인제·직업·멀티 포함)로 따로 검증한다. ③ 최대 횡가속이 조향비 보정 때문에 전 노면 ~0.8 g 근처로 맞춰져 스노우 타이어의 건조/젖음/눈 차가 0.73/0.69/0.67 g 로 작다(슬릭·저그립에서 크게 벌어짐). ④ 헤드리스 SwiftShader `CONTEXT_LOST_WEBGL` 1회 → 경고 227건(오류 0). ⑤ 드리프트 중 카운터스티어를 늦게 놓으면(>0.4 s) 스핀까지 갈 수 있다.

---

# SNOW DRIFT 3D — V4.2.1 (30 km Floating-Origin 월드 · 5권역 구역 · Cloudflare 실시간 멀티클라이언트)

> **V4.2.1 = 독립 검증된 `world30_staging/`(30 km · 75청크 × 400 m · Floating Origin, 53/53)과 `server/`(Cloudflare Workers + Durable Objects, 125/125)를 본체에 껍데기 없이 연동** — 전환·좌표·네트워크 상태·에러 처리·오프라인 폴백이 전부 실제로 동작한다. 가짜 "온라인" 표시·AI 라이벌 없음.
> `tools/functest.py` **302 체크 (기존 291 + V4.2.1 11)** — **301/302 통과 · `errors 0`** (실패 1건: 헤드리스 SwiftShader `CONTEXT_LOST_WEBGL` 콘솔 경고 체크 — V4.2.0과 동일한 환경 한계, 경고 227건).

### V4.2.1 변경 요약
1. **30 km 월드 (`src/world30_layout.js` · `src/floating_origin.js` 편입)** — 기존 10.9 km(27청크) 루프 → **30,000 m 폐루프 = 75청크 × 400 m** (seed 30075 · 실주행 폭 150~200 km/h 기준 1랩 9~12분). **5권역 구역**: 알파인 6.8 km(청크 0–16) · 휴게소 4.4(17–27) · 터널·고속도로 4.8(28–39, 터널 본선 30–36) · 해안선 7.6(40–58) · 네온 도심 6.4(59–74). `overlapAudit` 겹침 0 (도로 이탈 0 · 건물 OBB SAT 0 · 주거↔직장 0 · 톨/카메라 충돌 0): **civic 17 · 주거 76 · 주유소 5 · 랜드마크 12 · 톨게이트 2 · 카메라 10**. `generateWorld30Layout()`이 매 실행 결정적으로 같은 배치를 만든다.
2. **Floating Origin (부동 원점 보정)** — `state.s`는 절대/랩 좌표로 두고, 차·카메라·월드 전체가 `worldRoot`(렌더 루트) 아래에서 `worldRoot.position = −원점`으로 렌더된다. 원점은 차가 **1,500 m** 넘게 벗어나면 400 m 격자에 스냅해 재중심(`recenters`) → GPU FP32 좌표는 항상 ≤ 1,500 m (자기검증: 30 km 1랩 200 km/h·60 fps → 재중심 19회 · 최대 렌더 거리 ≤ 1,500 · 왕복 오차 < 1e-9 m · 재중심 전후 카메라-상대 벡터 연속 < 1e-9 m · FP32 ULP ≥ 2× 개선). `camLookAt()`이 lookAt 대상에서 원점을 빼고, `localToWorld()` 결과(렌더 좌표)를 절대 좌표로 되돌리는 곳(콕핏/후드 카메라·배기 화염)을 보정.
3. **청크 스트리밍 (`World30Streamer` + `ChunkLodPool`)** — 런타임 창은 cur ± 2청크 = **풀 슬롯 5개**(±800 m; 스트리머 클래스 자체는 스테이징 기본 ±5 = 11슬롯을 그대로 지원하고 functest가 ±5로 검증 — 3 FULL / 4 MID / 4 LOW). 청크 그룹은 풀 슬롯 페이로드로 재사용되고 `disposeChunk`가 자식 전체 분리·비공유 지오메트리/임시 재질·텍스처 정리 → 75청크 1랩 build/dispose 동수, 메모리 평탄. `properties.js`·`npc.js`의 갱신 창도 스트리머 반경을 따른다.
4. **권역별 새 배치** — 랜드마크 12종(알파인 구조기지·전망대 · 휴게소·캠핑장 · 터널 벽감 대피소×3·포털×2 · 해안 선착장·등대·야시장) · 독립 주유소 5(캐노피·펌프·상점·주유원 NPC) · 직업 건물 17종(기존 7 + 물류허브·공항터미널·VIP라운지·렌터카·사진관·클럽·부동산, 제설기지·해안순찰대·서킷피트) 전부 layout 청크 좌표에 실제 생성(collider + parts) · 주거 76채(알파인 20 · 휴게소 16 · 해안 22 · 도심 18, **터널 0** — 로드맵 규칙) · 톨게이트 2(터널 진입 120🪙 · 해안 진입 150🪙) · 과속 카메라 10(60×2 · 70×3 · 80×2 · 90×3). 직업 25종·메카닉 25종 유지, 휴게소 아스팔트 앞마당은 청크 18(s 7,375–7,565)로 이동.
5. **인제 서킷 왕복** — 진입 시 `inje.saved.origin`에 월드 원점을 저장하고 **회로 안에서는 원점 (0,0)·`worldRoot` 위치 0**으로 고정, 메인 월드(`worldContent` + 월드 전용 평면/파티클)는 숨김. 퇴장 시 `s · ox/oz · recenters · root 위치 · 5청크 · 미니맵(mmBase 재생성)`을 **정확히 복원**(functest `restored` 검증).
6. **Cloudflare 멀티클라이언트 (`src/mp_client.js` = `server/client_protocol.js` 편입 · `src/mp_ui.js` 신규)** — `≡ → 멀티플레이` 패널: 연결 상태(정직), 서버 주소 설정, 방 만들기 / 참가 / 빠른 입장 / 연결 해제, 로스터, 텐덤(LEAD/CHASE) 대기·READY·중도 포기·재대결, 실시간 틱·결과, 네트워크 통계. **서버 주소가 비어 있으면 "오프라인 — 서버 미배포"**로 정직하게 표시(가짜 온라인 없음, AI 라이벌 없음). 주소를 넣으면 실제 프로토콜 v1 핸드셰이크(join → welcome → room → 20 Hz 상태 → peer 브로드캐스트 → leave/reconnect)가 동작하고, 원격 플레이어는 공유 GLB 클론(분리만 하고 `dispose()` 금지 — noncar/`inje.propsGroup`과 섞지 않음) + 이름표 스프라이트로 표시된다. `ws://`/`wss://`만 허용(`http(s)`→`ws(s)` 정규화, `javascript:` 등 거부), 패널 DOM은 전부 `createElement`/`textContent`(innerHTML 0), 서버가 닉네임을 살균.
   - **공개 서버는 아직 배포하지 않았다** — 사용자 PC에서 1회: `cd server && wrangler login && wrangler deploy` → 출력된 `wss://<이름>.workers.dev/ws` 주소를 패널 "서버 주소"에 넣고 [주소 저장] → 방 만들기/참가. 로컬 테스트는 `deno run --allow-net --allow-read server/tests/local_ws_server.mjs 8787` 후 `ws://127.0.0.1:8787/ws`.
7. **UI·문서** — `<title>` → `SNOW DRIFT 3D — V4.2.1`, 크레딧 모달 버전 문자열 V4.2.1, 시작 화면 부제 30 km. `index.html`에 `#mpPanel`(+CSS `.mp-*`) · `≡` 메뉴에 `멀티플레이` 행(`#mpBtn`/`#mpMenuVal`).
8. **검증** — `tools/functest.py` **302 체크 = 기존 291 + V4.2.1 11**: 30 km 레이아웃/5권역/overlapAudit 0 · World30Streamer ±5(11청크·LOD 3/4/4·74→0 랩·풀 재사용) · FloatingOrigin 자기검증(재중심 19회·≤1,500 m·왕복/연속 <1e-9·ULP≥2×) · 권역 순회(5청크·원점 스냅·카메라 ≤1,500 m) · 랜드마크 12/주유 5/건물 17/직업 25/주거 76 실제 생성 · 주행 재중심 연속·카메라 방향 · 미니맵 30 km + 인제 왕복 원점/청크 복원 · 멀티 UI 오프라인 정직 표시/URL 검증 · 로컬 Cloudflare RoomCore 릴레이 실 WebSocket 핸드셰이크·피어 상태·클론 스폰·XSS 방어 · LEAD/CHASE 텐덤 매칭→카운트다운→틱→결과→퇴장·오프라인 복귀 · 프로토콜 재연결(가짜 소켓). 스크린샷 `shots/v421_world30_overview.png`(1400×1500 실데이터 30 km 지도) · `v421_world30_zoning.png`(권역 4컷 2×2) · `v421_landmarks.png`(랜드마크 6컷 2×3) · `v421_floating_origin.png`(재중심 전/후 2컷) · `v421_multiplayer_ui.png`(오프라인 정직) · `v421_multiplayer_online.png`(로컬 릴레이 온라인 + 텐덤 실틱) · `v421_inje_return.png`(인제 → 30 km 복원 2컷). `tools/capture_v421.py`.
9. **한계(솔직)** — ① 런타임 청크 창은 메모리·모바일 부담을 줄이려 ±2(5슬롯, ±800 m)로 두었다 — 먼 지평선 팝인은 스트리머 기본 ±5보다 이르다(LOD 지오메트리는 단계만 기록하고 메시는 동일). ② 공개 Cloudflare 서버는 미배포(사용자 PC `wrangler login && wrangler deploy` 1회 필요) — 지금 "온라인"은 로컬 릴레이·커스텀 배포 주소에서만 실제로 된다. ③ 원격 피어 보간은 100 ms 버퍼·20 Hz 상태 기반, 클론 외형은 트래픽 GLB 4종 클론(플레이어 911 GLB 아님)이고 커스텀 캐릭터는 패널 요약 표시만 한다. ④ 헤드리스 SwiftShader에서 `CONTEXT_LOST_WEBGL` 1회 → 후속 `INVALID_OPERATION: delete` 226건(오류 0, 앱 로직 아님). FSD 벡터 캔버스는 `willReadFrequently`로 CPU 캔버스화해 컨텍스트 리셋 뒤에도 빈 화면이 되지 않게 했다. ⑤ 레거시 검증 다수를 V4.2.1 배치에 맞춰 갱신(청크 번호·바이옴 범위·카메라 10대 제한속도·주거 76 분포·터널 주거 0·인제 숨김 개수·재설계된 30 km 월드 좌표) — 라이브 기능 자체는 그대로다. ⑥ 30 km 지도 그림의 권역 라벨 일부가 루트 선과 살짝 겹친다(가독성 OK 수준).

---

# SNOW DRIFT 3D — V4.2.0 (옥탄가·타이어 물리 · 리버리 에디터 · 셀프 세차·다이노 · Poly Haven CC0 프롭 16종 · 인제 산악 서킷)

> **V4.2.0 = 독립 검증된 스테이징 모듈 3종(features 180/180 · inje 94/94 · noncar 16종 CC0)을 본체(`src/`·`assets/`)에 껍데기 없이 합체** — 모든 버튼·UI가 실제 물리·상태·코인·`localStorage`·3D 장면에 반영된다.
> `tools/functest.py` **291 체크 (기존 283 + V4.2.0 8)** — **289/291 통과 · `errors 0`** (실패 2건: 헤드리스 SwiftShader `CONTEXT_LOST_WEBGL` 콘솔 경고 체크 + 부팅 직후 1회 불안정했던 V3.2 KeyD 스티어 체크 — 아래 한계 참고).

### V4.2.0 변경 요약
1. **옥탄가 연료 + 타이어 (`src/fuel_tires.js` 편입)** — `RON 91 / RON 98 / RACE 102`(L/1,680 · 1,950 · 3,400원) + EV 전력(`ev_kwh`). 차종 압축비·부스트바로 필요 옥탄가를 계산해 노킹(출력 −20 % · 점화 지연 · 노킹음)과 출력 배수(RACE 102 ×1.066 · RON 98 ×1.004 · 911 필요 97.9 RON)를 `step()`의 `eng.accel`에 곱하고, 연료 소모도 실연비(L/s) 모델로 HUD·주유소·NPC·집·가스 건물과 동기화. **타이어 4종(사계절·스노우·슬릭·AT/MT) × 노면 4종(아스팔트·눈·젖은 노면·그래블)** 그립이 실제 `latMax`·조향 응답에 곱해지고(스노우×눈 = V4.1.6 기준 1.00으로 재정규화 — 슬릭×아스팔트 1.65 · 슬릭×눈 0.25), 4륜 마모·수막현상 경고·펑크·교체 구매(사계절 1,680 · 스노우 2,080 · 슬릭 3,560 · AT/MT 2,560코인)가 `save.tireSets`에 저장. `≡ → 연료 · 타이어` 패널.
2. **리버리 에디터 (`src/livery_editor.js` 편입)** — 512×512 캔버스 4분면(보닛·루프·좌·우): 스트라이프 4종+없음 · 등번호 00~99 · 가상 브랜드 6종(KORSEN·MARVELLA·VALENTE·AEROX·IRONCREST·VALKEN) · 바디 색 12 · 마감 3(광택/새틴/무광) · 프리셋 8 · 해시. **차체 GLB의 도장 메시에는 UV가 없어**, 적용 시 도장 메시 정점에 박스 투영 UV를 생성해(위→보닛/루프, 옆→좌/우, 앞뒤→보닛) `CanvasTexture`가 실제 3D 차체에 입혀진다. `save.livery[차종]`에 저장, 새로고침 후 차종을 걸면 자동 재적용, 제거 시 원래 UV·도장 복원.
3. **셀프 세차 5단계 + 다이노 (`src/carwash_dyno.js` 편입)** — 주행 중 먼지·진흙 오염 누적 → 프리워시 → 폼건 → 브러시 → 헹굼 → 에어 건조(110코인 · 물 240 L/폼 18 L 탱크 · 보충 42코인 · 등급 S/A/B/C) → 광택·오염도 복원이 `save.wash[차종]`에 저장. 다이노는 **현재 차종 + 장착 튜닝 + 현재 연료 옥탄가**를 48차종 엔진 DB에 넣어 휠마력/토크/0-100/1/4마일/최고속을 캔버스 곡선(스톡 점선 비교)으로 그리고 최고 기록을 `save.dynoBest[차종]`에 저장. `≡ → 세차 · 다이노`.
4. **Poly Haven CC0 1.0 비차량 프롭 16종 (`assets/noncar/`, 14.34 MB)** — `src/assets.js`에 `NONCAR_GLB` 16키 + `loadNoncarGltf(key)`(GLTFLoader+Meshopt, 1회 로드·공유 지오메트리 클론 캐시)·`cloneNoncar(key)` 추가. 배치: 숲속 휴게소 데크 5종(가로등·소화전·쓰레기통·벤치·화분 — 데크 450 m 접근 시 지연 로딩) · 전시장/카페 실내 7개 인스턴스(템플릿 박스 대체, Box3 `min.y` 접지) · 인제 서킷 24개(타이어 스택·전나무 묘목·바위·암면·절벽). 크레딧 모달에 16행 추가 → 총 **64행(31 CC BY 4.0 + 33 CC0 1.0)**, `ASSETS_LICENSE.md` §23.
5. **인제 감성 산악 서킷 (`src/inje_circuit.js` + `src/inje_adapter.js` 편입)** — 3,901.71 m 폐루프 · 고저차 90.42 m · 최대 경사 11.39 % · 코너 18 · 드리프트 존 6곳(`inje_dz_1`~`6`) · 195 drawables/265k tris. `≡ → 인제 서킷 입장`: 메인 월드 오브젝트를 숨기고 트랙 어댑터로 교체(카메라·차체 피치/뱅크·스키드 높이가 서킷 고저차를 따름), 스타트 갠트리 5등 카운트다운(3-2-1 → 그린), 랩 타이머·베스트 랩·존 점수/콤보/베스트·HUD(랩 · 베스트 · 존 이름 · 진행 바 · 콤보 · 점수)가 실제로 동작하고 `save.injeBest`에 저장. 퇴장 시 `dispose()`로 지오메트리·재질·텍스처 정리(재입장 2회 누수 0), 메인 월드의 위치(s 300)·바이옴·차량·연료·타이어·세차·리버리 상태 그대로 복원.
6. **저장 마이그레이션 (`src/billing.js`)** — `defaultSave()`에 `fuelType` · `tireSets` · `wash` · `washTank` · `livery` · `dynoBest` · `injeBest` 추가, `migrateSave`에서 타입 정제.
7. **UI** — `≡` 메뉴에 `연료 · 타이어` / `리버리` / `세차 · 다이노` / `인제 서킷` 4버튼과 현재값 표시, 패널 3종(모두 `createElement`/`textContent`로만 생성 — `innerHTML` 미사용), 인제 HUD·카운트다운 오버레이. `<title>` → `SNOW DRIFT 3D — V4.2.0`.
8. **검증** — `tools/functest.py` 291 체크(신규 8: 옥탄 물리·코인·저장 / 타이어 그립·마모 / 리버리 3D 적용·저장 / 세차 5단계·코인·탱크 / 다이노 옥탄 반영·기록 / 비차량 CC0 배치·크레딧 64행 / 인제 진입·카운트다운·랩·드리프트·복귀·누수 / 새로고침 복원). 스크린샷 `shots/v420_*.png` 6(+3)장 눈 검수, `tools/capture_v420.py`.
9. **한계(솔직)** — ① 세차 오염도·광택은 2D 세차 캔버스와 상태·수치에 반영되고 3D 차체 페인트에는 때(먼지) 텍스처를 입히지 않았다. ② 리버리 UV는 정점 법선 기반 박스 투영이라 패널 경계에서 이음새가 생길 수 있다(911 실측 확인, 다른 차종은 미검수). ③ 인제 서킷은 메인 월드와 공존하지 않고 씬 전환하는 방식(숨김 37개 오브젝트)이며, 주행 중 자동차·경찰·건물 상호작용은 서킷에서 꺼진다. ④ `CONTEXT_LOST_WEBGL`(v35, SwiftShader) 이후 v412에서 `INVALID_OPERATION: delete` 경고 226건이 따라붙는다(오류 0, 앱 로직 아님). ⑤ V3.2 KeyD 테스트가 한 번 불안정(0.02 < 0.2) — 재실행 시 통과. ⑥ 레거시 검증 4건을 V4.2.0 가격·카운트에 맞게 갱신(주유 견적 61/67·NPC 80코인·크레딧 64행·가속 순서 허용오차·test-mode 저장 비교).

---

# SNOW DRIFT 3D — V4.1.6 (클린 CC BY 4.0 8종 본체 교체 · 자체 실내 4종 + 공용 1p 리그 4종 · 가상 룸미러·계기판 1p 전용 · 장축 추격 카메라 · 크레딧 31/17)

> **V4.1.6 = V4.1.4에서 권리 경고로 제외했던 8슬롯(BlackSnow02 6 · desirefx 2)을 클린 Sketchfab CC BY 4.0 8종으로 전면 교체** — `rgs_limousine`(Rolls-Royce Ghost) · `rgs_hatchback`(Honda Civic Type-R FK8) · `k_sedan_sports`(BMW M3 Sedan · FULL 실내) · `k_suv_luxury`(Range Rover Sport 2018) · `k_sedan`(BMW 525i) · `rgs_sports`(Mazda RX-7 FD) · `rgs_muscle`(Mustang Shelby GT500 · FULL 실내) · `rgs_firetruck`(Seagrave풍 에어리얼 래더 소방차 11.00 m).
> `tools/functest.py` **283 체크 (기존 277 + V4.1.6 6)** — **282/283 통과 · `errors 0`** (실패 1건은 V4.1.3·V4.1.4·V4.1.5와 같은 헤드리스 SwiftShader `CONTEXT_LOST_WEBGL` 경고 체크뿐 — 아래 한계 참고).

### V4.1.6 변경 요약
1. **클린 CC BY 4.0 8종 교체** — `assets/cars_clean_replace_staging/`의 GLB 8종을 `assets/cars/`로 교체(합계 5.65 MB · 242~1,307 KB · 전부 glTF 2.0 + meshopt + KHR_mesh_quantization(+WebP 5종) · 정면 +Z · y=0 · XZ 중심 0 · 실차 치수 m 정규화 · 출처·댓글·노드 스캔 clean 0건). 구 의심 8종(BlackSnow02 6 + desirefx 2)은 계속 미편입. 로스터 48종 유지 · 제공처 구성 **tevy 17 · Sketchfab 18(8+8+2) · mint 0**.
   - `rgs_limousine` Ghost: 텍스처 67장이 1024²(원본 2048/4096²)로 VRAM 281 MB → **512² 재인코딩(−ts 0.25 −tl 512)으로 70 MB · 파일 1,043→708 KB**(형상·치수 동일).
2. **`src/config.js` 치수·표기 갱신** — `rgs_limousine` 7.20→5.55(이름 '스트레치 리무진'→'플래그십 세단') · `rgs_hatchback` 3.90→4.56 · `k_sedan_sports` 4.68→4.67 · `k_suv_luxury` 4.65→4.88 · `k_sedan` 4.91→4.72 · `rgs_sports` 4.65→4.30 · `rgs_muscle` 4.90→4.82 · `rgs_firetruck` 7.50→11.00(이름 '소방 밴'→'에어리얼 소방차'), 폭도 실측값으로. `sub`는 `SKETCHFAB · <원제목> (CC BY 4.0)`. 가상 브랜드 표시명·`c.id` 저장 키 불변(상점·차고 UI 무누출).
3. **`tools/gen_car_meta.py` + `src/car_meta.js`** — clean 매니페스트를 세 번째 입력으로 병합(`CLEAN_SLOTS` 재질 역할 · `CLEAN_OVERRIDE`: interior/eye/pitch/steerNode/liftMats/cockpitHideMats/cockpitHideNodes/preciseBBox/darkMats/noVirtualMirror). 재질 역할은 공용 재질 승격을 피해 안전 지정(paint·glass·rim·tire·head·tail·amber·caliper). 크레딧 원문은 기존 영문 포맷 그대로 → `credits_view.js`(무수정)가 자동으로 **48행 = CC BY 4.0 31 · CC0 1.0 17**(V4.1.5 23·25)로 표시.
4. **1인칭 운전석** — **자체 실내 4종**: `k_sedan_sports`(BMW 핸들 노드 `Object_95` · eye −0.36/1.08/0.06 · pitch −0.06) · `rgs_muscle`(`GT500Steer` · eye −0.37/1.15/0.16 · 작가가 순흑으로 남긴 leather/seat/roll을 다크 차콜 0.022/0.024/0.028로 lift) · `k_sedan`(525i, eye −0.37/1.06/0.16 · 크림 실내 `darkMats ['interior']`) · `rgs_limousine`(Ghost, **우측 운전(RHD)** eye +0.40/1.10/0.10). 4종 모두 자체 룸미러 → 가상 룸미러 숨김(`noVirtualMirror`).
   - **공용 1p 리그 4종**: `rgs_hatchback` · `k_suv_luxury` · `rgs_sports`(**JDM 우측 운전** — 눈금 x +0.285, 자체 정지 핸들 토러스 `Pure_Black` 1p 숨김) · `rgs_firetruck`(닫힌 흰 캡 셸 `polySurface261` 계열 14개 노드 1p 숨김). 리그는 `cockpit` 카메라에서만 표시 → 외관(체이스·후드·시네마틱·스튜디오) 돌출 0.
5. **바퀴 피벗** — `src/car.js` `findWheelNode`를 케이스/구분자 인식 토큰 매처로 교체(`FL Wheel_24` · `DEF-Wheel.Ft.L_01` · `front left wheel` · `GT500WheelFtL` — 기존 substring 규칙의 'fr'↔'front left' 오매칭 수정, 기존 substring 규칙은 k_race용 폴백으로 유지). 4종 각 4륜 실제 그룹 연결(k_suv_luxury · k_sedan · rgs_sports · rgs_muscle), 나머지 OBJ 병합 4종은 폴백 피벗. 휠 반지름은 정밀(precise) bbox로 계측 → GT500 4륜 0.348~0.354 m 통일(빠른 AABB 0.48 오계측 수정).
6. **정밀 bbox · 장축 추격 카메라** — `meta.preciseBBox`(rgs_firetruck · rgs_muscle): 소방차 빠른 AABB 6.35×4.11×11.47 m → 정밀 2.37×2.82×11.00 m. `desiredCamera`가 6 m 초과 차량만 길이에 비례해 카메라를 뒤로/위로(소방차 chase 6.2→9.78 m · camY 3.67 · k_firetruck 9.5 m · rgs_truck 15.3 m, 911은 6.73 m/2.62 그대로).
7. **시각 버그 수정(Steering update)** — 외관 화면에 지붕 위로 떠 보이던 **가상 룸미러(`mirrorPivot`)와 빨간 3D 계기판(`clusterPivot`)** 을 `setCockpitGlass(on)`에서 **`cockpit`일 때만 표시**(chase·hood·cinematic·스튜디오 숨김, 911·vinish·realistic 3빌더 공통, 빌드 직후 초기 숨김).
8. **소소한 정합** — `k_sedan_sports`(BMW M3) 배기음 프로파일 `ev_whine`→`turbo_i4`(twin-turbo I6, 6기통 튜닝) → 오디오 카운트 turbo_i4 14 · ev_whine 2. `index.html` `<title>`·크레딧 모달 버전 문자열 V4.1.6. `tools/functest.py` chromium 실행 인자에 `--disable-dev-shm-usage`(64 MB /dev/shm 렌더러 크래시 방지) · 속도카메라 코인 미세 플레이크 허용 198~202.
9. **문서** — `ASSETS_LICENSE.md` §22 신설(교체 8종 목록·출처·SHA256·크기·tris·파생 내역). `shots/v416_swapped_8_gallery.png`(스튜디오 4×2) · `shots/v416_cockpit_m3.png` · `shots/v416_cockpit_gt500.png` · `shots/v416_cockpit_8_sheet.png` · `shots/v416_chase_8_sheet.png`(`tools/capture_v416.py all`, `tools/capture_gallery_v416.py`).
10. **한계(솔직)** — ① 공용 1p 리그 4종의 계기판은 리그 자체의 3D HUD 클러스터(모델 계기 아님), 자체 실내 4종은 모델 원본 계기를 그대로 보여줌(`k_sedan`·`rgs_limousine`은 스티어링 노드가 없어 핸들이 정지 상태). ② `k_suv_luxury`·`rgs_hatchback`·`rgs_sports`는 작가가 실내를 만들지 않은 외관 전용 모델이라 1p는 공용 리그 시점(모델 창유리는 1p에서 숨김). ③ `k_sedan_sports` 상단의 큰 검은 쐐기는 모델 자체의 루프/선루프 내부(작가 지오메트리). ④ `k_sedan_sports` · `rgs_sports`는 head/tail 재질 역할이 없어(원본 공용 재질) 램프 발광은 원본 재질 그대로. ⑤ `rgs_firetruck`은 11 m 장축 — 추격 카메라를 9.78 m로 물렸지만 후면 사다리 장치가 커 화면 하단을 차지. ⑥ 헤드리스 SwiftShader `CONTEXT_LOST_WEBGL` 경고 체크 1건은 V4.1.3~4.1.5와 동일하게 실패(환경 한계, 코드 오류 0). ⑦ 실청취 QA 미실시(M3 turbo_i4 프로파일 파라미터만 연결).

---


> **V4.1.5 = 48차종 전용 엔진·배기음 6프로파일(실시간 Web Audio 보이스) + 5그룹 맞춤 튜닝 59파츠(물리 배수 · 차고/상점 UI · 세이브) + GTA식 가상 브랜드 8종·SVG 엠블럼(상점·차고·직업 표시명 교체, 세이브 키 `c.id` 불변) + ≡ 메뉴의 인앱 `라이선스 · 크레딧` 모달(CC BY 4.0 23 · CC0 1.0 25 = 48행).**
> `tools/functest.py` **277 체크 (기존 261 + V4.1.5 16)** — **276/277 통과 · `errors 0`** (실패 1건은 V4.1.3·V4.1.4와 같은 헤드리스 SwiftShader `CONTEXT_LOST_WEBGL` 경고 체크뿐 — 아래 한계 참고).

### V4.1.5 변경 요약
1. **배기음 6프로파일** — `src/audio_profiles.js`(스테이징 모듈 그대로 편입): `flat6`(911·coupe·rgs_sports 3) · `v10_v12`(gt·supercar·k_race·k_race_future·ferrari_288_gto·lamborghini_centenario 6) · `v8_muscle`(muscle·rgs_muscle·k_police·k_taxi·offroader·limo 등 12) · `turbo_i4`(sport·sedan·suv·hatch 등 13) · `ev_whine`(ev·k_sedan_sports·rgs_van 3) · `diesel_heavy`(k_truck·rgs_bus·k_firetruck·k_tractor 등 11). 48/48 매핑.
   - `src/main.js`: `attachCarVoice(carId)` — 첫 제스처(`audio.unlock`)·차종 교체(`selectCar`) 시 `createEngineVoice(audio.ctx, audio.master, carId)`로 보이스를 새로 만들고, 프레임 루프에서 `carVoice.update({rpm, throttle, nitro, speedNorm, braking, exhaust})` 갱신. 하차·실내에선 `walking:true`로 페이드아웃.
   - `src/audio.js`: `engineVoiceAttached` 플래그 — 보이스가 붙으면 기존 2오실 엔진 신디의 게인을 0으로 고정해 **이중 엔진음 재생을 차단**(럼블·힙·바람·터널 리버브·라디오·사이렌·발소리는 그대로).
   - 시프트/팝/다운시프트는 새 보이스의 `shift/downshift/pop`으로 라우팅(기존 `audio.log`에도 동일 이벤트 기록). EV는 `shift.enabled=false`로 변속음 0, 터보는 부스트 후 페달 오프 시 `blowoff`, 디젤은 정차 직전 `airBrake` 자동 발생.
   - 차고 `carNote`에 배기음 이름(`getProfileSummary`) 표시. `__game.engineVoice() · engineVoiceFeed() · audioProfile() · synthParams()` 디버그 훅.
2. **차급별 맞춤 튜닝 59파츠** — `src/tuning_profiles.js` 편입: 5그룹 `supercar 12 · muscle 11 · luxury_sedan 12 · suv_offroad 11 · commercial_special 13` = 59파츠(티어 1~3, 슬롯 18종, 가격 코인/젬). 48/48 그룹 매핑(16/3/7/9/13).
   - **세이브 스키마**(`src/billing.js`): `save.tuningOwned { [partId]: true }`(그룹 단위 영구 소유 — 같은 그룹 모든 차에 장착 가능) · `save.carTuning { [carId]: [partId…] }`(차량별 슬롯당 1개). 구세이브는 빈 객체로 자동 마이그레이션(기존 `snowdrift3d.save.v1` 키·차량 `c.id` 그대로).
   - **물리 연결**: `carPhysics()`가 `applyTuningToPhysics(basePhysics, computeTuningStats(carId, fitted))` — `top/accel/grip/steer/roll`에 배수 적용 + 신규 `brake` 배수. 무게 상호작용(`accel/weight^0.75`, `brake/weight^0.5`, `grip*weight^0.10`), 그룹별 성능 곡선 클램프. 제동 3곳(수동 브레이크·AUTO 감속·P 기어)에 `ph.brake` 반영. `validateLoadout`로 그룹 외 파츠·슬롯 중복·중복 ID·미보유 파츠 자동 정리.
   - **차고 UI**: 기존 14개 `.g-sec`(차종 + 13 카테고리)는 그대로 두고(기존 nth-child 테스트 보존), 맨 아래 `#garageTuning` 섹션(별도 클래스 `.g-tune`)에 현재 차량 그룹의 슬롯·파츠 칩(T1~T3, 가격, 장착/해제/구매 후 장착)과 최종 배수 요약(`#tuningSummary`). 잠긴 칩 클릭 = 코인 즉시 구매 후 장착.
   - **상점 UI**: `튜닝` 탭 맨 아래 `#shopTuning` — 5그룹 칩(현재 차 그룹 기본) → 그룹 설명 → 슬롯/파츠 행(코인·젬 구매 버튼, 보유/장착 중 표시, 현재 차 그룹일 때 `장착`). 기존 42개 공통 파츠는 그대로 유지.
   - **테스트 모드**: ON 시 59파츠 전부 해금(메모리 오버레이 — `snowdrift3d.save.v1` 무변경), OFF 시 스냅샷 복원으로 소유·장착·물리 모두 원복. `__game.tuning { profile, stats, statsFor, owned, equipped, equip, buy, buyWithDiamonds, validate, physics, parts, groups }` 훅.
3. **가상 브랜드 8종 + SVG 엠블럼** — `src/brand_map.js` 편입: KORSEN(독일 리어엔진) · MARVELLA/VALENTE(이탈리아 슈퍼카·V12) · AEROX(영국 F1) · IRONCREST(미국 머슬·픽업) · VALKEN(독일/유럽 럭셔리 세단·SUV) · APEXON(일본/아시아 컴팩트·클래식·EV) · VANGUARD(미국 상용·긴급·특수) — 48차종 전부 독자 모델명(예: `911` → `KORSEN K-9 Sturm`, `k_truck` → `VANGUARD VG-C6 Movex`).
   - 차고 차종 칩(48) · 상점 차량 카드(48) · `carNote` · 시승 HUD · 직업 카드 차량명 · 토스트가 모두 `getBrandInfo(carId).fullName` + `createEmblemNode()`(DOMParser 파싱 `<svg>`, innerHTML 미사용) 엠블럼 배지로 표시. 상점 카드 부제는 `BRAND · 세그먼트 · 국가`로 교체(기존 `c.sub`의 실사 제공처·실제 차명 문자열은 화면에서 제거).
   - **`c.id` 키·`CAR_META[c.id].title/credit` 원문은 불변** — 라이선스 원제목/작가는 크레딧 모달에서만 표시.
4. **인앱 라이선스·크레딧 모달** — `src/credits_view.js` 편입: `createCreditsModal({carMeta: CAR_META, cars: CARS})`를 `main.js`에서 1회 생성, `≡` 메뉴 마지막에 **`라이선스 · 크레딧 / Licenses & Credits`** 행(`#creditsBtn`) 추가.
   - 48행(CC BY 4.0 23 + CC0 1.0 25) · 탭 필터(전체 48 / CC BY 4.0 23 / CC0 1.0 25) · 행 펼침(원 제목·작가·출처 링크·라이선스 링크·수정 사항·크레딧 원문 복사) · 고지 카드 3장(CC BY·CC0·가상 브랜드 고지) · ESC/닫기/배경 클릭·포커스 트랩·포커스 복원.
   - **HTML 문자열 주입 0** — 모든 노드를 `createElement`/`textContent`로만 생성(`credits_view.js`에 `innerHTML` 0, 정적 grep 체크). 모달 CSS 자체 주입(`#sd-credits-style`), z-index 80.
   - `CAR_META`에 없던 13차종(911 + vinish.dev 12)은 `SUPPLEMENTAL_CREDITS`(CC BY 4.0)로 보완해 48종 완전 표기.
5. **검증** — `tools/functest.py` **277 체크**: V4.1.5 16개 추가(카탈로그 48/48·59파츠/5그룹·가상 브랜드 무상표·credits_view innerHTML 0 정적 검사 · 차고/상점 브랜드·엠블럼·튜닝 섹션·무누출 · 크레딧 모달 열기/필터 23·25/행 펼침/rel=noopener/ESC · 테스트 모드 59파츠 해금·OFF 복원 · 6파츠 장착·슬롯 교체·물리 일치·무게 수식·해제 토글 · 로드아웃 거부 4사유 · 정상 코인 구매·자동 장착·save.v1 영속·부족/그룹 외 거부 · 보이스 부착·레거시 엔진 게인 0·클래스별 프로파일 교체 · rpm/스로틀 상승·시프트 이벤트 · EV 무변속·터보 블로우오프·디젤 에어브레이크 · 구세이브 마이그레이션(리로드) · 구매 튜닝 리로드 영속). 기존 261 체크 중 속도카메라 1건은 거리 코인 적립이 같은 창에 끼는 실제 시간 의존 플레이크라 허용 범위(`200~202`)로 보정.
   - 실행: `python3 tools/functest.py` → **276/277 통과 · errors 0 · warnings 227**(전부 SwiftShader `CONTEXT_LOST_WEBGL`과 그 뒤 `INVALID_OPERATION: delete` 연쇄 — V4.1.4 run4와 동일한 227건, 코드 오류 0).
   - 스크린샷 `tools/capture_v415.py all`: `shots/v415_shop_brands.png`(상점 가상 브랜드명+SVG 엠블럼) · `shots/v415_tuning_supercar.png`(911 슈퍼카 7슬롯·12파츠, 6개 장착·상한 적용 grip) · `shots/v415_tuning_suv_or_truck.png`(2단 합성: SUV 오프로드 11파츠 + 상점 상용·특수 13파츠) · `shots/v415_credits_modal.png`(크레딧 모달, 첫 CC BY 행 펼침).
6. **한계(솔직)** — ① **실제 귀 청취 QA 미실시**: 6프로파일 보이스는 파라미터·이벤트 로그·게인 0 락으로만 자동 검증했고 사람이 들어 밸런스를 다듬지 않았다(기존 `audio.master` 0.55 공유). ② **튜닝 파츠 3D 메쉬 없음**: 59파츠는 데이터·물리 배수·가격·소유·장착·저장까지 실제 작동하지만 차체에 붙는 지오메트리(`part.visual.kind`)는 미구현(후속). ③ **엠블럼은 UI 전용**: 차체 배지/휠 캡 텍스처 교체는 없음. ④ `src_staging/`과 `src/`에 동일 4모듈이 공존(스테이징 원본 보존용, 배포 번들에는 `src/`만 포함). ⑤ `CAR_META` 크레딧 공백 13종은 `credits_view.js`의 보완 테이블 — `gen_car_meta.py` 단일 소스 통합은 후속. ⑥ muscle 그룹은 3차종(로스터 한계), 핫해치·컴팩트는 5그룹 제약상 `supercar` 그룹에 편입. ⑦ EV는 사운드만 무변속(기존 기어 로직·배지 유지). ⑧ 헤드리스 SwiftShader 콘솔 경고 체크 1건은 V4.1.3·V4.1.4와 동일하게 실패(환경 한계).

---

# SNOW DRIFT 3D — V4.1.4 (개발자 테스트 모드·60초 무료 시승 · 운전석 FOV/아이포인트 · 공용 리그 돌출 박멸 · Sketchfab CC BY 4.0 클린 10종 → 48종)

> **V4.1.4 = 46종 → 48종 로스터(Sketchfab CC BY 4.0 클린 모델 10종 편입: 8 슬롯 교체 + 여분 2종) + `≡` 메뉴의 `테스트 모드 (개발자용)` 토글 + 상점 잠긴 차 카드의 `무료 시승 (60초)` + 1인칭 운전석 FOV(82~88°, 화면비 대응) · 차종별 아이포인트 + V4.1.3에서 차체 밖으로 삐져나오던 공용 1인칭 리그 검은 판 박멸 + 실내 클러스터·룸미러 정리.**
> `tools/functest.py` **261 체크 (기존 253 + V4.1.3 갱신·V4.1.4 8)** — **260/261 통과 · `errors 0` · `warnings 0`(리로드 순간의 SwiftShader CONTEXT_LOST 경고 제외 — V4.1.3과 동일한 환경 한계, §9 참고).**

### V4.1.4 변경 요약
1. **테스트 모드 (개발자용)** — `≡` 설정 트레이의 `테스트 모드 (개발자용) / TEST MODE` 토글(`index.html` `#testModeBtn`, `src/main.js` `setTestMode`).
   - ON: **전 48종 차종 + 전 튜닝 파츠 42종 즉시 해금 + 표시 코인 `999,999` + 다이아 999** (`applyTestOverlay`). ON 동안의 코인 증감·파츠 장착은 **메모리 오버레이에만 반영**되고 `persist()`/`saveGarage()`가 조기 반환되어 **원래 세이브 `snowdrift3d.save.v1`·`snowdrift3d.garage`는 한 바이트도 바뀌지 않는다**(functest가 바이트 동일성 검증).
   - 별도 플래그 `snowdrift3d.testmode.v1` (배포 기본값 OFF = 키 없음). ON 상태로 새로고침해도 유지, OFF 시 진입 전 스냅샷(세이브+개러지)을 **그 자리에서 복원**하고, 장착 중이던 차가 원래 미보유 차면 보유 차로 자동 복귀. 좌상단 `TEST MODE` 배지 표시.
   - `__game.testMode { get, set, toggle, key, snapshot, overlayApplied }` 훅 공개(테스트용).
2. **무료 시승 (60초)** — 상점 `🛒 차량` 탭의 **잠긴 차종 카드마다 `무료 시승 (60초)` 버튼** 추가(보유 차 카드는 `탑승`만). 누르면 60초 카운트다운 HUD(`#trialHud` — 차 이름·남은 초·`시승 종료` 버튼)와 함께 그 차를 몰 수 있고, **타이머 만료·`시승 종료` 시 원래 보유 차로 깔끔히 복귀 + "구매하면 계속 탑승할 수 있어요" 안내 토스트**(소유권·세이브는 그대로).
   - **미션 충돌 방지**: 미션(직업) 중에는 시승 시작 불가(`reason:'job'`), 시승 중 미션을 시작하면 시승 타이머를 즉시 정리하고 미션 차로 전환(만료 타이머가 미션 중에 터지지 않음) → 미션 중단(abort) 시 원래 보유 차로 복귀. 테스트 모드 ON/OFF·`resetSave` 시에도 시승 상태 정리.
3. **공용 1인칭 리그 외관 돌출 박멸 (V4.1.3 버그)** — V4.1.3 `sheet_03_mint_khronos_10.png`에서 `k_truck_flat` · `rgs_ambulance` · `rgs_hatchback` · `rgs_limousine` 차체 밖으로 공용 1인칭 리그(`cockpit_rig`)의 검은 지붕/도어 판이 삐져나와 보였다. `makeRealisticPlayerCar`의 리그 그룹을 저장해 두고 **`setCockpitGlass(on)`에서 `rig.visible = on`을 강제** — `cameraMode === 'cockpit'`일 때만 보이고 chase·hood·cinematic·스튜디오 갤러리·전시장에서는 항상 `false`. functest가 5종 리그 차 × (chase·cinematic·hood·cockpit·chase 복귀)로 검증.
4. **운전석 카메라 확대("실내화면이 왜케 확대되있냐") 수정** — `src/main.js` `updateCamera`: cockpit FOV를 고정 58°(V4.1.3은 fovT를 계산만 하고 카메라에 쓰지 않았음)에서 **화면비 대응 `82° + aspectF×6`(최대 88° — 세로 화면에서 좌우가 잘리지 않게) + 속도 보정**, hood `70° + aspectF×4`. 매 프레임 `camera.fov`에 보간 적용 + `updateProjectionMatrix()`. chase(~58°)는 그대로, cinematic은 `40 + speed/90×5`.
   - **차종별 아이포인트를 뚫린 공간에 맞춤** (`src/car.js`, `tools/gen_car_meta.py`): 일괄 `+0.74~0.84`가 아니라 **핸들 중심 +0.44~0.56 m**(tevy 풀 실내 기본 `0.50 m` + `headrest/headliner` 모델 메쉬 bbox 클램프로 시트·천장 파묻힘 방지), 실내 리그 기본 피치 `-0.10 → -0.06`.
   - Sketchfab 실내 FULL 차종의 `meta.eye`(좌표·피치): `k_race`(F1) `[0, 0.88, 0.02] / -0.05` · `k_race_future`(세나) `[-0.35, 0.92, 0.04] / -0.04` · `k_truck_flat`(바이로그스) `[-0.28, 1.58, -0.12] / -0.10`(운전석을 +0.22 m 올려 앞유리·도로·가드레일이 보이게) · `ferrari_288_gto` `[-0.32, 0.90, 0.25] / -0.06` · `lamborghini_centenario` `[-0.35, 1.42, 0.30] / -0.06` · `rgs_monster_truck`(보닛뷰) `[0, 2.95, -0.10] / -0.12`.
5. **Sketchfab CC BY 4.0 클린 모델 10종 편입 → 48종**
   - **교체 8 슬롯** (`assets/cars/` 동일 파일명): `rgs_monster_truck`(Bootleg Bigfoot, @Rysky) · `k_race`(McLaren MP4/5 F1, @dark_igorek — 실내 FULL·실제 스티어링 휠 노드) · `k_truck`(International DuraStar Box Truck, @niev) · `k_truck_flat`(1938 Vairogs V8 Flatbed, @robinmikart — 실내 FULL) · `k_delivery_flat`(Ford Ranger Next-Gen 2023, @Asadawut.Kaewma) · `rgs_ambulance`(2024 Gazel NEXT Ambulance, @Res1n) · `k_police`(2016 Ford Mustang Police Barricade, @kevin) · `k_race_future`(McLaren Senna Crxw Widebody, @crxwdesign — 실내 FULL).
   - **여분 2종 추가(46 → 48종)**: `ferrari_288_gto`(Ferrari 288 GTO, @throwbackthursdaymodels — 실내 FULL) · `lamborghini_centenario`(Lamborghini Centenario LP-770 Interior SDC, @Lambo_SC04 — 실내 FULL·스티어링 노드). `config.js`·`shopdata.js`(가격 3,600 / 4,400 코인)·`assets.js` CAR_GLB·`car_meta.js` 반영. staging의 나머지 Porsche 911 930 2종은 파일만 보관(미편입).
   - **권리 경고 모델 8종 제외 유지**: `provenance_warning`이 찍힌 BlackSnow02 6종(`rgs_limousine` · `rgs_hatchback` · `k_sedan_sports` · `k_suv_luxury` · `k_sedan` · `rgs_sports`)과 desirefx 2종(`rgs_muscle` · `rgs_firetruck`)은 **상업 배포 안전을 위해 이번에도 미편입**(구 메타 그대로). 별도 승인 전까지 손대지 않는다.
   - **180° 반전 보정** — `k_race_future`(세나)와 `k_police`(머스탱)는 원본 GLB가 **뒤를 앞으로(−Z 정면)** 저작되어 있어 `meta.flip: true`로 `inner.rotation.y = 0`(나머지 모델은 기존 180° 플립). `functest`가 램프(head) 메쉬 bbox의 차량 로컬 z < −0.8(앞쪽)로 방향을 검증하고, 나머지 6종은 후미가 카메라를 향하는 것을 스크린샷으로 확인.
   - `ASSETS_LICENSE.md` **§21 신설** — 10종 전부 CC BY 4.0 의무 표기(작가·원제목·출처 URL·라이선스 URL·변경 사실)를 `car_meta.js` `credit`와 라이선스 문서에 수록.
6. **실내 오버레이 정리 (눈 검수 지적 반영)**
   - **플로팅 3D 클러스터(`clusterPivot`) 숨김** — 실제 계기판·핸들이 모델에 있는 차(실내 FULL 20종: tevy 15 + F1·세나·바이로그스·페라리·센타나리오)에서는 `clusterPivot.visible = false`. 공용 리그(k_truck 등)·보닛뷰 차는 기존처럼 표시.
   - **가상 룸미러** — 트럭 등에서 도로 한가운데 뜨던 가상 룸미러를 **윈드실드 최상단(루프 라인)으로 올리고 0.62배 축소**(`eye+0.36 m` 클램프). 모델 자체 룸미러가 있는 `k_truck_flat` · `k_race` · `k_race_future`는 `noVirtualMirror: true`로 가상 룸미러를 아예 숨김.
   - **바이로그스 트럭** — 뽀얀 분홍빛 핸들 재질 `white`·`bakelite`를 `darkMats`로 다크 톤(#29201c, roughness ≥0.80, env 0.22)으로 억제.
   - **세나** — 실내 서브트리(interior/seat…) 메쉬를 `cabinMatte`로 매트 다크 처리(과도한 크롬 반사 제거), `noVirtualMirror`.
7. **검증 도구** — `tools/capture_gallery_v414.py`(교체 8종 `sheet_swapped_8.png` · 여분 2종 `sheet_extras_2.png` · `sheet_v414_summary.png` · `cars/` 10장 · `gallery_meta.json`), `tools/capture_v414.py`(스샷 5장 — 샷마다 별도 브라우저 프로세스: `v414_testmode_shop.png`(4분할 합성: 상점 무료 시승 버튼 · ≡ 메뉴 OFF · ON · 테스트 모드 상점) · `v414_cockpit_f1.png` · `v414_cockpit_senna.png` · `v414_cockpit_flatbed.png` · `v414_cockpit_sedan_zoom.png`), `tools/gen_car_meta.py`(스케치팹 매니페스트 병합 — eye/pitch/flip/darkMats/cabinMatte/noVirtualMirror 오버라이드 포함), functest V4.1.4 체크 8개(테스트 모드 ON/OFF 복원 · 시승 진입/만료/미션 충돌 · FOV · 리그 가시성 · 클러스터/룸미러/재질 · Sketchfab 10종 메타·방향) + 48종·43 lazy GLB·46 잠금 카드 기대값 갱신.
8. **스크린샷** — `shots/v414_testmode_shop.png` · `shots/v414_cockpit_f1.png` · `shots/v414_cockpit_senna.png` · `shots/v414_cockpit_flatbed.png` · `shots/v414_cockpit_sedan_zoom.png` · `shots/car_gallery_v414/sheet_swapped_8.png` · `shots/car_gallery_v414/sheet_extras_2.png` · `shots/car_gallery_v414/sheet_v414_summary.png` (+`cars/` 10장).
9. **한계(솔직)** — ① 헤드리스 SwiftShader에서 v35 리로드 순간 `CONTEXT_LOST_WEBGL` 경고가 나와 `console clean(zero warnings)` 체크 1건이 계속 실패한다(V4.1.3과 동일 — 코드 오류 0, `errors []`; 실패한 체크는 이 1건뿐). ② Sketchfab OBJ 유래 차종 8종은 바퀴가 단일 메쉬로 합쳐져 있어 **바퀴 회전이 시각적으로 없다**(k_race만 실제 앞바퀴 노드 부착 1개, 나머지는 폴백 피벗). ③ `rgs_monster_truck`은 공식 tris 21,733 → 게임 리그 계측 9,915(meshopt 후 지오메트리 병합으로 일부 메쉬 공유) — 시각 검수는 통과. ④ 바이로그스 트럭 실내는 1938년형의 높은 대시 때문에 운전석 시야가 여전히 좁다(도로는 보이게 보정했지만 대시가 화면 하단 1/3 이상 차지). ⑤ 세나 실내는 모델 자체가 저해상도 셸·휠이라 매트 처리 후에도 핸들 형상이 각져 보인다. ⑥ 실내 클러스터 숨김은 `makeRealisticPlayerCar`(V4.1.3/4 리그)에만 적용 — 911·vinish 12종 리그는 기존 그대로. ⑦ `ferrari_288_gto`·`lamborghini_centenario`는 스티어링 휠 회전 피벗 부착이 각각 0개/1개(센타나리오만 실제 부착).

---

# SNOW DRIFT 3D — V4.1.3 (실사 33종 전면 교체 · 재질 업그레이드 · 1인칭 실내 마감)

> **V4.1.3 = 저폴리 33종(Kenney 18 · rgsdev 13 · OGA 2)을 검증된 실사형 GLB 33종(tevy.dev 23 · mint.gg 9 · Khronos Car Concept 1, CC0 1.0 / CC BY 4.0)으로 전면 교체한 버전.** `tools/functest.py` 253 체크(기존 245 + V4.1.3 8), 기능 체크 전수 통과 · 콘솔 `errors: []`.

### V4.1.3 변경 요약
1. **33종 GLB 교체** — `assets/cars_realistic_staging/*.glb` 33개를 `assets/cars/`로 덮어쓰기 (파일명 동일, 15.1 MB · meshopt + WebP, 평균 469 KB). 구 저폴리 33종은 git 이력에 보존.
2. **`src/config.js` 실측 치수 반영** — `staging_manifest.json`의 실측 bbox로 33종 `len/width` 전수 갱신(예: `rgs_bus` 12.40 m, `k_firetruck` 10.53 m, `rgs_truck` 20.03 m(트랙터+트레일러), `k_truck` 7.00 m, `k_sedan` 4.91 m, `k_taxi` 5.05 m), `sub` 표기를 제공처 기준으로 정리(`TEVY · …` / `MINT · …` / `KHRONOS · CAR CONCEPT (CC BY 4.0)`).
3. **`src/car_meta.js` 신규(자동 생성, `tools/gen_car_meta.py`)** — 33종의 재질 역할(paint/glass/rim/tire/head/tail/amber/caliper) · `interior` · `atlas` · 실측 치수 메타. 매니페스트가 유일한 출처.
4. **`makeRealisticPlayerCar` (`src/car.js`) 신규** — 33종 전용 플레이어 리그:
   - 부위별 재질 업그레이드(매니페스트 `material_upgrade`): 클리어코트 도장 `clearcoat 1.0 / clearcoatRoughness 0.04 · roughness 0.22 · metalness 0.55 · env 1.25` · 반사 유리 `#070b10 op 0.34(1인칭 0.11) / roughness 0.05 / metalness 0.55 / depthWrite false` · 메탈릭 휠 `0.92 / 0.24 / env 1.4` · 고무 타이어 `roughness 0.85 · color×0.72` · 발광 램프(head 2.4 #fff0d0 · tail 2.2 #ff1408(BRAKE 4.6) · amber 0.9 #ff8a1a) · caliper.
   - mint.gg 9종(단일 아틀라스 `Body_All`)은 `MeshPhysicalMaterial`에 clearcoat 1.0 / clearcoatRoughness 0.05 / roughness 0.32 / metalness 0.35 / env 1.25를 덮어쓰고 아틀라스 맵(baseColor·normal·roughness·AO)을 그대로 유지.
   - **소문자 휠·핸들 매칭** — tevy `wheel_FL/FR/RL/RR`, `steering_wheel`(소문자)을 대소문자 무시로 찾아 실제 4륜 피벗(스티어/스핀)과 스티어링 피벗에 부착(24종 × 4륜 = 96개). Khronos `Wheel_FL…`·`Steering_Wheel` 유지, mint 9종은 4폴백 피벗.
   - **도장 시스템에 '공장 기본색(factory)' 추가** — `PAINTS` 첫 칩(`공장 기본색`, 0 코인, 9종 칩)을 `FREE_DEFAULT.paint`로 지정. 33종은 모델 고유 도색(노란 택시 #edaa07 · 경찰 · 소방차 · 버스 등)이 기본으로 보이고, 다른 도색 칩을 고르면 부위별 paint 재질에 덧칠·`factory`로 되돌리면 원색 복원. 단일 아틀라스(mint 9종)는 `factory`=흰색(아틀라스 원색)·기타 도색=아틀라스 색조. 911(공장=카민 레드)·vinish 12종(공장=모델 자체 Paint_* 색)도 `factory` 지원.
   - 1인칭 `hood` 아이포인트를 실측 치수 기반으로 보정(`min(height·0.80, eye+0.20)`), 헤드라이트 스포트·빔·램프 스프라이트는 모델의 실제 램프 메쉬 bbox에서 산출, 번호판은 `/Plate|plate_blank|License/` 메쉬 위치로 이동·원판 숨김, 배기 팁은 `exhaust` 메쉬에서 산출.
5. **1인칭 실내 마감(전 33종, "실내도 너무 조잡하네" 피드백 반영)** —
   - **풀 실내 17종**(tevy 16 + Khronos 1 + `lyricsz_jeep` — 실제 대시·계기판·핸들 모델 내장): 모델의 실제 스티어링 휠 노드로 아이포인트 산출(핸들 중심 +0.27 m 위 · +0.58 m 뒤; jeep +0.21/+0.27). tevy/Khronos 실내 재질(interior/seat/leather/dash_soft/headliner/carpet/fabric/belt/floormat)은 **매트 알칸타라·가죽 톤**(metalness 0, roughness ≥0.80, env 0.25, 밝기 ×0.76), 트림/패널·루버류는 광택 억제(roughness ≥0.58, env 0.30), 스크린은 저휘도 유광.
   - **공용 1인칭 대시보드 리그 13종**(실내 메쉬가 없는 tevy 7 + `k_suv`(steering_wheel·screen 재질만 있고 대시·시트 없음 → 리그 대상) + mint 5): 매트 차콜 알칸타라 대시(roughness 0.95 · metalness 0 · env 0.20) + 스티치·브러시드 알루미늄 트림 + 클러스터 바이저 + 센터 스크린 + A필러 2 + 루프 헤더·헤드라이너 + 도어카드·암레스트 2 + 사이드 글라스 2 + 틸트 윈드실드 + 코드 제작 스티어링 휠(가죽 톤, `steerPivot`으로 실제 회전). 1인칭에서는 모델 자체의 유리판을 숨겨 이중 반사 제거(체이스에선 표시). 앰비언트 스트립은 0.008 m·32% 휘도, 앰비언트 포인트라이트는 `ambientScale 0.20`(main.js `ambientK × ambientScale`).
   - **보닛/오픈 콕핏 뷰 3종**(`k_tractor` · `k_race` · `rgs_monster_truck`): 좁은 캡·오픈휠·캐노피 아래 차는 리그 기둥이 시야를 가려 리그를 넣지 않고 깔끔한 보닛/콕핏 아이포인트 + 클러스터 오버레이로 전환.
   - k_van(일본 kei van·우핸들)은 실제 핸들 노드 x=+0.33 위치를 그대로 사용.
6. **`ASSETS_LICENSE.md`** — §20 신설: 33종 제공처·원제목·작성자·라이선스·원본 SHA256·표기문·파생 내역. **Khronos Car Concept(`k_race_future`) CC BY 4.0 필수 표기** 추가(`"Car Concept" © 2024 Darmstadt Graphics Group GmbH — model & textures by Eric Chadwick, CC BY 4.0 (Khronos glTF-Sample-Assets); 로고 제거·노드명 변경·meshopt/WebP 압축(수정됨)`), tevy.dev 23 · mint.gg 9 CC0 1.0 목록. 구 §15~17(저폴리 33종)은 교체 기록으로 표시.
7. **검증 도구** — `tools/capture_gallery_v413.py` + `tools/gallery_studio.html`(게임과 같은 리그 빌더로 46종 스튜디오 렌더 → `shots/car_gallery_v413/` 컨택트 시트 4장 + 개별 46장 + `gallery_meta.json`), `tools/capture_v413.py`(1인칭 컷 7장 · 직업 현장 컷 2장, 샷마다 별도 브라우저 프로세스), `tools/gen_car_meta.py`, functest V4.1.3 체크 8개(253 체크).
8. **스크린샷** — `shots/car_gallery_v413/sheet_01_realistic_13.png` · `sheet_02_tevy_23.png` · `sheet_03_mint_khronos_10.png` · `sheet_04_summary.png` (+`cars/` 46장) · `shots/v413_1p_cockpit_{sedan,taxi,bus,truck,firetruck,suv,race}.png` · `shots/v413_job_fire_hose.png` · `shots/v413_job_taxi_pickup.png` · `shots/v413_job_taxi_meter.png`.
9. **한계(솔직)** — ① 헤드리스 SwiftShader에서 25개 직업 렌탈 차량을 2.5초에 몰아 교체하는 15-7 구간에서 WebGL 컨텍스트 로스 경고 1회가 간헐 재현된다(기능 체크 252/253 통과·errors 0, 실패 1건은 `console clean: zero warnings` 뿐 — 이전 버전부터 알려진 SwiftShader 한계). ② 보닛뷰 3종은 실내 리그가 없어 대시보드·핸들이 화면에 없다(클러스터 오버레이만). ③ `k_suv` · `k_firetruck` 등 무캐빈 tevy 차량의 1인칭에는 모델 자체의 캐빈 내부 패널(바이저·프레임)이 일부 비친다. ④ mint.gg 9종은 단일 아틀라스라 유리 틴팅·램프 발광·휠 회전이 분리되지 않는다(휠 회전 없음). ⑤ 33종 중 5종은 600 KB 초과(`k_race_future` 1,399 KB · `rgs_suv` 765 KB · `k_firetruck` 709 KB · `k_sedan` 648 KB · `k_sedan_sports` 660 KB). ⑥ 다음 패스에서 Sketchfab HQ 풀 실내 모델로 실내 본격 교체 예정.

---

# SNOW DRIFT 3D — V4.1.2 (직업 25종 실제 고유 행동 · 미니게임 · 3D 연출)

> **V4.1.2 = 직업 25종의 공통 체크포인트 루프를 완전히 걷어내고, 25종 각각에 실제로 작동하는 고유 메카닉(3D 프롭 + 조작/미니게임/물리 반응 + 실시간 HUD 게이지 + 성과 기반 보너스·감점 정산)을 붙인 버전.** `tools/functest.py` **245개 체크**, 콘솔 `errors: [] / warnings: []`.

### V4.1.2 변경 요약
1. **새 모듈 2개** — `src/job_mechanics.js`(25종 메커니즘: `JOB_MECHANICS` 메타 25종 고유 `type` + `createJobMechanics(env)` — 상태머신 `start/update/physics/action/hold/chip/solve/stop`, 3D 프롭 빌더, 파티클, `heavyPhysics` 훅, 전부 `disposeObj`로 정리) · `src/job_ui.js`(좌측 미션 HUD 아래 `#jobMech` 패널: 제목·태그·큰 수치·게이지(밴드 포함)·미니게임 바늘/그린존·재료 칩·홀드/프레스 버튼(포인터 캡처)·`#jmViewfinder` 뷰파인더 오버레이 — 이모지 0 다크 럭셔리).
2. **`src/main.js` 연결** — `startJob`에서 `jobMech.start(def, targets)`, `stepJob`은 `jobMech.update(dt)` + `consumeLeg()`(레거시 자동 도착 제거), `completeJob`은 `result()`의 `bonus/penalty`를 반영해 `reward = max(1, def.reward + bonus - penalty)`·등급·노트를 저장(`jobs.lastResult`), `step()`에 `jobMech.physics(dt)`(화물·덤프·견인 적재 관성), `Q` 키다운/업 → `keyDown/keyUp`, `clearJob` → `jobMech.stop()`(프롭·파티클·타이머·UI 전부 정리) + 사이렌 상태 해제. 직업 목록 카드에 `고유 행동 — {라벨}` 한 줄 추가. 미션 비콘 빔은 목표 반경 9.5 m 안에 들어가면 사라져 메카닉 프롭을 가리지 않는다. 뷰파인더 스냅샷은 720 px 폭 캔버스 PNG(`captureCanvasDataUrl(light)`).
3. **25종 고유 메카닉** (전부 실제 상태 변화·보상 검증):
   - 운전·물류: `taxi` 실시간 미터기(거리+대기 45원/초, 승객 탑승/하차, 급제동 만족도 −6, 팁) · `limo` VIP 승차감 게이지(급가속 −6·급제동 −14·급코너 −최대 18, S/A 등급 팁 220/120) · `courier` 화물 싣기(홀드 0→100%) + 충돌 무결성(−11%/회, 78% → 신속+무결성 보너스) · `truck` 적재 게이지 + 적재 시 가속 저하(heavyPhysics) + 하차 · `bus` 정류장 ±3 m 정차 존(±1.2 m 퍼펙트) + 도어 열기 1.75 s 6명 승차 · `airport` 정시 출발 12 s 카운트다운 + 수하물 적재 + 터미널 8명 하차(정시 +120·수하물 +30·하차 +150; 지연 시 0) · `tow` 고장 차량(비상등·삼각대·마커 링) → 와이어 히치 연결 → 실제로 뒤따라오는 피견인 차(간격 6.2 m) → 정비소 인계(+70) · `camper` 기어 적재 + 40~70 km/h 경관 게이지(100점) + 캠핑지 어닝·캠프파이어 전개(불빛·연기·불티 파티클, 1.2 s 전개 연출) · `rental` 4방향 점검 칩(전면/후면/좌측/우측, Q 순환) + 체력 100% 유지 시 +90(손상 시 수리비 20코인/10% 실시간 차감) · `dump` 자갈 적재 게이지 + 덤프 베드 75° 틸트(0.8 s에 50%) + 자갈 파티클.
   - 공공·긴급: `police` 과속 단속 레이더 스캔(70 m 내 주행 중만 충전) + 정지 신호 3건 → 딱지(+90) · `chase` 실제로 달아나는 도주 차 AI(35 m/s, 거리 연동 러버밴드) → 18 m 내 접근 시 차단 단계 → 측면 차단 게이지 100% 강제 정차 체포(+120) · `paramedic` 바이탈 게이지(거친 주행 −6 −10, 골든타임 120 s) + 사이렌 토글(전방 65 m 트래픽 실제 감속/복귀) + 응급실 인계(+바이탈+골든타임 180) · `fire` 3D 화재(불길 콘 5개·글로우·연기 파티클·잔불) → 물대포 홀드 24 HP/초(4.2 s 진압) → 수증기 + +80 · `cleaner` 쓰레기 더미 9개 → 근처에서 수거 압착 홀드(0.75 s) → 청결도 11%/개 · `snowplow` 도로 위 눈더미 12개(6/구간, 아이스 림+주황 마커 폴) → 블레이드로 밀면 눈가루 파티클과 함께 제거(청결도 8%/개) · `coastguard` 초소 3곳 + 후보 부표 3개 중 수색 레이더 홀드(1.8 s)로 조난 부표 포착 → 접근 포착 3건(+60).
   - 라이프·특수: `mechanic` 렌치 토크 타이밍(바늘 ↔ 그린존, 3히트 성공 수리, 빗나감 카운트, 무빗나감 +60) · `dealer` 시승 어필 3미션(0→100 km/h +20, 3초 부드러운 코너 +15, 정숙 정차 +15, 등급 S +200) · `barista` 에스프레소 추출(압력 5 bar/초, 그린존 7.4~8.6 bar 정지, 퍼펙트 7.8~8.3, 조기 정지 실패·10.5 오버 리셋) + 커피 온도 게이지(0.5%/초, 50% 이상 +70) · `realtor` `properties.js`의 실제 최근접 매물 3곳 투어(입지/채광/가격 토템 3개 체크) + 클로징 커미션 +45 · `photographer` 전망 포인트 3곳 뷰파인더(황금비율 피사체·움직이는 레티클·실시간 프레이밍 스코어) → 셔터 시 실제 캔버스 PNG 스냅샷 → 3장 프레이밍 합계의 20% 보너스 · `foodtruck` 야시장 2곳 주문 큐 3건 × 재료 3단계(오타 시 리셋, 주문당 800원, 6건 +120) · `dj` 라운지 2곳 장비 설치 1.1 s → 120 BPM 8비트 리듬 탭(Perfect +12 / Good +6 / Miss −4, 빔·글로우 펄스) · `racer` 3-2-1 카운트다운(차량 고정) → 1.4 km 타임어택, S1/S2/S3 섹터 스플릿·델타, 평속·최고속도, 등급 S/A/B/C(+200/120/60/0), 개인 최고 기록 `localStorage snowdrift3d.racer.best.v2`.
4. **다듬기** — 도심 3인칭 보행 기본 캡처/테스트 좌표를 보도블록 경계(단차)에서 **평탄한 넓은 보도 중앙(lat 10.2, 7.2~13.2 폭 6 m)** 으로 이동하고 도로 방향으로 걷게 변경(`tools/capture_v412.py walk`, `tools/capture_v411.py` 도 동일 좌표) — `shots/v412_walk_3p_m.png`. `index.html` `<title>` → `SNOW DRIFT 3D — V4.1.2`. `shopdata.js` 구급대원 2구간(긴급 출동 지점 · 환자 인수 → 병원 응급실 인계, 120 s), 레이서 50 s.
5. **검증** — `python3 tools/functest.py` **245 체크** (기존 215 + V4.1.2 신규 30: 등록/25개 고유 타입·패널·수명주기, 25종 메카닉별 상태 변화, HUD 버튼 포인터 홀드·Q 키 경로, dispose 누수 감사, 콘솔 무오류). 신규 스크린샷 11장 `shots/v412_*.png`(`tools/capture_v412.py all`): `fire_hose`(불길·물대포·진압 게이지 85%), `snowplow_piles`(눈더미·청결도 17%·2/12), `tow_hitch`(피견인 차 실제 견인), `taxi_pickup`/`taxi_meter`(승객·미터기 3,920원), `chase_ai`(도주 차 추격·차단 56%), `barista_minigame`(압력 8.1 bar 그린존), `photo_viewfinder`(뷰파인더·프레이밍 81), `racer_splits`(S1 12.75·S2 25.17·랩 0:25.82), `dj_beat`(비트 2/8·퍼펙트 2), `walk_3p_m`(보도 중앙 보행).
6. **한계(솔직)** — ① 메카닉 3D 프롭은 외부 에셋 없이 코드 지오메트리(박스카·스피어 눈더미·콘 불길·글로우)로 만들었다 — PBR 차량·건물과 같은 실사 모델 수준은 아니며, 룩 개선은 V4.2 이후 과제. ② 화재·캠프파이어·DJ 조명은 Three.js `PointLight` 대신 발광/가산 글로우 메시 — 씬 라이트 수를 바꾸면 모든 셰이더가 재컴파일되어 SwiftShader에서 컨텍스트 로스가 반복됐기 때문(에디터 GPU에서는 실제 라이트가 가능). ③ 자동 테스트 드라이버(`autoSolve`)는 뷰파인더 실제 캔버스 캡처를 생략한다(플레이어 조작 시 실제 PNG). ④ 헤드리스 SwiftShader 장시간 실행에서 간헐 `CONTEXT_LOST_WEBGL` 1회가 남아 콘솔-클린 체크가 불안정하다(같은 머신 부하 높을 때 재현; 코드 오류 0, 재실행 시 통과). ⑤ `barista`/`dj`/`photo` 스크린샷은 진입 직후라 장식 프롭 위주(카운터·관중 NPC 등은 미구현).

> **V4.1.1 = V4.1 기능 위에 눈 검수에서 잡힌 시각 결함 마감 + 캐릭터 교체·커스터마이징.** 215개 기능 체크 통과, 콘솔 `errors: [] / warnings: []`.

### V4.1.1 변경 요약
1. **알파인 제설 기지** (`src/world.js`): 단색 주황 박스 트럭 → 부팅 시 이미 로드된 **Cesium 트럭 GLB**(`traffic_truck.glb`, `createTraffic('truck', 0)`) + 강철 제설 블레이드(2단 날·커팅 엣지·암·마커 폴) + 앰버 루프 경광등 + 염화칼슘 호퍼/적재함. 사면 위에서 검은 블록처럼 뜨던 플린스 → **석재(콘크리트 텍스처) 옹벽 테라스 + 건물 외곽 눈 덮인 선반(snow ledge, 문 앞은 갭) + 계단(눈 쌓인 디딤판) + 난간벽(stair cheek) + 뒤쪽 설벽(berm)**. **V4.1.2**: 테라스 하단을 최저 지형 −2.5 m까지 묻고, 테라스 둘레에 지형을 따라 내려가는 **경사 스커트 4면**(제설 기지=적설, 해안·서킷=암석)을 붙여 공중/쐐기 틈 제거. 해안 순찰대: 테라스 여유 폭 1.1 m로 축소 + 계단(디딤 0.30·오름 0.36, 20단)이 도로변 지면까지 정확히 닿도록 높이 자동 계산, façade 앞 **검은 가드레일(lookoutRail·railPost)과 계단 측벽(stairCheek) 제거** → 돌출 빔 없음.
2. **자동차 전시장 3D 실내** (`src/building_interiors.js`, `src/main.js`): 박스 실루엣 전시차 2대 → **실제 GLB 차량** — 히어로 카로 플레이어 911(`player_car.glb` 원본 흰색 PBR 그대로, 50메시) + 트래픽 스포츠 세단(`traffic/car_sport.glb`)을 **LED 링 원형 마블 턴테이블** 위에 전시(둘 다 부팅 시 이미 로드되는 GLB → 추가 다운로드 0). 실내 셸을 **다크 슬레이트 벽·바닥 + 다크 천장 + 마블 피처 월 + 수직 LED 슬롯 + 천장 LED 트랙 레일 + 백라이트 월 패널**로 교체(이모지 0). 퇴장 시 차량 분리 + 턴테이블 등 자체 생성 지오메트리 dispose.
3. **자동차 전시장 야간 외관** (`src/world.js`): 간판 뒤 **백라이트 프레임(halo, 간판 글자 뒤에 위치) + 상·하 LED 바 + 간판 하향 월워셔** → 2층 **메자닌 리본 커튼월**(불규칙 점등 패널 + 13 mullion) + **양쪽 측면 루버 핀** + **모서리 수직 엣지 LED 2개 + 파라펫 LED 라인** + 측면 **엔드 월워시** 풀 → 야간에도 건축 형태가 보이게.
4. **해안 순찰대 야자수 겹침 제거** (`src/world.js` `buildPalms`): 작업 건물(해안 순찰대·서킷 피트 등) 정면 2.6 m 여유 구간에서는 야자수를 배치하지 않음(`world.palmAudit`로 전수 감사).
5. **밝은 하늘 좌상단 HUD 가독성** (`index.html`): `#hudTlScrim` 다크 반투명 방사형 그라데이션 스크림(자동모드 시 확장) + `.speedbox` 다크 그라데이션 보강 + AREA/ODO/HULL/FUEL 라벨·값 텍스트 섀도 + 지갑(`#wallet`) 다크 글라스 카드.
6. **캐릭터 교체(현실 성인 비율) + 성별/커스터마이징** (`src/character.js`, `src/main.js`, `index.html`, `assets/character/character_m.glb|character_f.glb`):
   - `anime-gamer-girl`(V4.1) → Quaternius Casual(치비 비율, 첫 교체안은 지시로 폐기) → **최종: Morpheo/Quaternius 타운스포크 성인 비율 모델** — 남 `salaryman-commuter`(짙은 수트+셔츠+넥타이, 1.84 m, 31본, 347 KB) / 여 `riverside-jogger`(민소매+레깅스, 1.91 m, 22본, 432 KB). 둘 다 CC0 1.0 · Idle/Walk/Run 클립 내장 · `COLOR_0` 정점 색 기반.
   - **발 접지**: 휴식 자세 스킨 메시 bbox `min.y`를 0으로 오프셋 → 신발이 보도블록/바닥에 파묻히지 않음(테스트 `|min.y| ≤ 0.03`).
   - **`≡` 메뉴 → `캐릭터` 탭**: 성별(남/여, 실시간 회전 미리보기) · 피부 톤 6단계 · 헤어 색 6종 · 상의 6종 · 하의 4종(정점 색 재맵: 파츠 메시 주색만 sRGB→linear 변환 후 명도비 유지, 눈·눈썹·셔츠·넥타이 색 보존 → 흰 눈썹 없음) · 헤어 스타일은 모델당 1종('기본', 모듈 헤어 미확보).
   - 스펙 JSON `{ gender, skin, hairStyle, hairColor, topColor, bottomColor }` → **`localStorage snowdrift3d.character.v1`** 자동 저장(새로고침 복원, V4.2 멀티플레이 동기화용).
   - 패널을 열면 정차 시 자동 하차 → 3인칭 카메라 앞에서 캐릭터가 카메라를 향해 천천히 회전. 리셉션 NPC는 고정 외형(여성)으로 지연 로드.
7. **모바일 HUD 재캡처** (`tools/capture_v411.py`): 모바일 컷을 **별도 브라우저 프로세스(단일 WebGL 컨텍스트)**로 촬영 → SwiftShader 2-컨텍스트 context-lost 검은 화면 제거.
8. **검증**: `python3 tools/functest.py` **215/215** (V4.1.1 신규 6체크: 제설 기지 GLB·테라스, 전시장 야간 파사드, 쇼룸 GLB 전시차·dispose, 야자수 0겹침, 캐릭터 커스터마이징 UI·저장, 새로고침 복원). 스크린샷 `shots/v411_*.png` 8장(`tools/capture_v411.py all`).
9. **한계(솔직)**: 캐릭터는 성인 비율(약 7~8등신)의 저폴리 스타일(수트 남성 · 조거 여성)이며 실사 텍스처 인물은 아님 — 초정밀 실사 후보(Quaternius Universal Base Characters 실사 바디)는 옷·애니메이션이 없어 제외. 헤어 스타일은 모델당 1종(헤어 "색" 6종은 지원), 의상은 파츠 색 변경(모델 자체는 수트·조거복). dist 초기 번들 예산 10.5 → 12.0 MB 갱신(V4.1 캐릭터 리그 도입 후 실측 11.8 MB).

### 1) 테슬라 FSD 스타일 AUTO (`src/fsd.js`, `src/main.js` `autoControl` / `updateFsd`)
- **아이스블루 주행 경로 리본**: AUTO 시 차 앞 52 m를 32분할 3D 스트립(지면 위 0.075 m, 폭 0.34→0.16 m 테이퍼, 거리 감쇠)으로 실시간 갱신. `NORMAL`은 현재 차선 유지 곡선, `SPORT` 추월(방향지시등 자동 점멸) 시 옆 차선으로 꺾이는 예측 궤적.
- **주변 인식 박스 · 바닥 링**: 1px 와이어프레임 박스 22개 풀 + 바닥 링 3개 — 트래픽(하늘), 경찰(적/청 교대), 보행자(NPC), 신호등(현재 신호 색), 스피드 카메라(앰버). 가장 가까운 앞차에 두꺼운 박스+링.
- **FSD HUD 배지**: 상단 중앙 `FSD | 상태 | 앞차 18.4 m` — 상태는 `주행 / 감속 중 / 추월 중 / 신호 대기`. 우상단 내비 카드에 `FSD VIEW` 토글.
- **FSD 미니멀 벡터 뷰**: 다크 슬레이트 캔버스(560×636)에 원근 차선(흰 실선/점선)·청록 예측 경로·회색 차량 실루엣·보행자 점·신호 링·카메라 사각형·ego 차량을 매 프레임 2D 벡터로 그림(테슬라 FSD 스타일).
- **신호등 자동 정지/출발**: 빨간불(또는 정지 가능한 황색)이면 정지선 4.5 m 앞에서 `v = √(2a·d)` 프로파일로 부드럽게 정지(`신호 대기`) → 녹색이면 자동 출발.

### 2) 198 km/h 고정 크루즈 폐기 → 살아있는 가감속 · 7단 PDK 리듬
- **`SPORT`**: 곡률(kNorm)–스피드 카메라–앞차–신호를 모두 보는 속도 플래너. 직선 풀가속(최고 ~240 km/h) → 커브 진입 전 브레이크(다운시프트 레브매칭·팝콘) → 카메라 구간은 제한속도까지 감속 → 다시 풀가속. 실측 12초 파형 **72 → 166 → 72 km/h**(카메라 70 km/h 구간 포함), 업시프트 8회·다운시프트 발생.
- **`NORMAL`**: 바이옴 제한속도(도심 60 · 해안 80 · 알파인/터널 70 · 휴게소 50 km/h) + 커브/앞차/신호 감속 + 미세 스로틀 브리딩(고정값 없음).
- 고속 정속 중에도 스로틀 호흡으로 엔진/배기 부하음이 단조롭지 않게 유지.

### 3) 등급별 멀티룸 집 + 실내 상호작용 6종 (`src/properties.js`, `src/main.js`)
- **`studio`**: V4.0 호텔 스위트 원룸 유지(140 메시, 파티션 없음, 상호작용 6종 bed/sofa/tv/coffee/light/curtain).
- **그 외 6종(`townhouse`·`house`·`chalet`·`villa`·`apartment`·`penthouse`)**: 가벽·문틀로 나뉜 **5룸 구조** — 현관(복도) → 거실(모듈 소파·유리+브라스 테이블·벽걸이 대형 TV·파노라마 창) → 주방·다이닝(시더 캐비닛·대리석 카운터·커피머신·식탁) → 분리 침실(문틀 너머, 퀸/킹 베드·협탁 램프·옷장) → 욕실(유리 샤워 부스·레인 샤워·세면대·대리석 벽·거울) → **테라스 데크**(유리 난간·라운지 체어, 창밖 뷰). 벽 3면 + 가구 14개 blocker로 문틀만 통과 가능(테스트: x=0 벽 차단 · 문틀 통과 · 거실→침실 통과 확인).
- **상호작용 6종(근접 시 하단 모던 버튼 + `E`/`J`)**:
  1. **침대** — 수면/휴식: 시간 +6 h · 체력/연료 100 · 수배 해제 · 저장(내 집만)
  2. **소파 & TV** — 소파 앉기(1인칭 좌석 시점, 이동하면 자동 기립) / TV 전원·3채널(드라이브·뉴스·시티나이트) 전환
  3. **커피머신** — 합성 에스프레소 효과음 + `+30 코인`(45초 쿨다운)
  4. **샤워** — 합성 물소리 + 김 파티클 4겹 상승 + 체력 +10 · 수배 쿨다운 진행 +10 s
  5. **조명 스위치** — `전체 ON → 무드등 → OFF` 실시간 프리셋(포인트 라이트 3개 + LED/램프 emissive 비례)
  6. **커튼·테라스** — 커튼 4장이 레일을 따라 실제로 밀려 열림/닫힘
- V4.0 스샷 검수 수정: 펜던트 조명 지지선을 천장 슬래브 → 셰이드까지 연속으로 연결하고, TV 옆 화분을 콘솔 위 스프리에서 벽 모서리 플로어 플랜트로 정리.

### 4) 직업 12종 → 25종 (`src/shopdata.js`, `src/main.js`)
- **운전·물류(10)**: 택시 · VIP 리무진 · 퀵 배달 · 화물 트럭 · 대형 버스 · 공항 셔틀 · 견인차 · 캠핑카 투어 · 렌터카 탁송 · 덤프트럭
- **공공·긴급(7)**: 경찰 순찰 · 고속도로 추격 · 구급대원 · 소방관 · 환경미화 · 알파인 제설차 · 해안 순찰대
- **라이프·특수(8)**: 정비사 · 카 딜러 · 바리스타 · 부동산 중개인(매물 투어) · 사진가(명소 촬영) · 푸드트럭 · DJ·클럽 배송 · 테스트 드라이버(타임어택)
- 직업 패널 상단 카테고리 필터 칩 `전체 25 / 운전·물류 10 / 공공·긴급 7 / 라이프·특수 8`(이모지 0). 25종 전수 미션 루프(무료 차량 대여·스왑·3D 비콘·제한시간·보상·첫 완료 젬·포기/초과 시 원래 차 복귀) 통과.

### 5) 직업 건물 7동 → 17동 + 전 건물 3D 실내 (`src/world.js`, `src/building_interiors.js`, `src/npc.js`)
- 기존 7동(카페·정비소·전시장·경찰서·주유소·병원·소방서, 도심) + 신규 10동: **물류 허브 · 공항 셔틀 터미널 · VIP 라운지 · 렌터카 센터 · 포토 스튜디오 · 클럽·DJ 라운지 · 부동산 사무소**(도심), **알파인 제설 기지**(알파인 청크 2), **해안 순찰대 · 서킷 피트**(해안 청크 17/19). 비도시 건물은 지형 최고 코너에 패드 안착 + 최저 코너 아래 1.4 m까지 기초 연장(설산/절벽 관통 없음), 알파인 전나무는 건물 footprint 회피.
- 17동 각각 전용 간판·전면 유리·알루미늄 캐노피·루버·**건축 업라이트 + 파사드 소프트 워시 플레인 + 캐노피 LED**(V4.0 밤 전시장 어두움 보완) · 전각 포어코트(레드카펫·스태츄언·적재 크레이트·제설날·구명링·타이어 스택 등) · AABB 콜라이더 · 역할 NPC 17명.
- **전 건물 주차→하차→문 앞 `ENTER · 건물명`→3D 실내**: 공유 템플릿 6종(쇼룸·라운지 / 개러지·피트 / 카페·클럽 / 오피스·스튜디오 / 공공·센터 / 물류·허브) × 업종 액센트·간판·소품, 44~83 메시. 진입 시 생성 → 리셉션 데스크 `E` 업무 수락(예: 경찰서 → 순찰 미션 시작 + 크루저 탑승, 부동산 → 매물 패널, 카페 → 직업 게시판) → 퇴장 시 씬에서 제거 + 임시 재질/간판 텍스처/라이트 dispose. 리셉션 NPC는 CC0 리깅 캐릭터 사본(첫 진입 시 지연 로드, Idle 재생).

### 6) 3인칭 리깅 캐릭터 + 시점 (추가 확정 지시)
- **캐릭터**: `assets/character/character.glb` — CC0 `anime-gamer-girl` (1.62 m, 18.9k tris, 17본, 텍스처 512 축소 1.44 MB). **Idle(`idle-a`) · Walk(`walk`) · Run(`jog`)** 3상태 `AnimationMixer` 0.18 s 크로스페이드 — WASD 걷기(4.6 m/s), `Shift` 달리기(7.8 m/s), 정지 시 Idle. 박스/캡슐 캐릭터 폐기.
- **카메라**: 하차(`EXIT`) 시 기본 = 캐릭터 등 뒤 3인칭 추적(3.9 m, 도보 높이 1.95 m, 드래그 회전, 벽/건물/프롭 콜라이더·`walkLimits`에 닿으면 자동으로 당겨짐). `C`(또는 `시점 3인칭` 버튼)로 **1인칭(눈높이 1.65 m) ↔ 3인칭** 토글. 실내에서도 3인칭(벽·가구 blocker로 자동 당김, 최대 3.4 m) / 1인칭 전환, 좁은 방에서는 자동으로 가까워짐. 탑승 시 캐릭터 숨김, 하차 시 운전석 문 옆 지면 스폰.
- **기본 시작 시간대 = 밝은 낮(`day`)**: 화창한 오픈월드 톤으로 시작해 캐릭터·건물이 또렷하게 보임. 노을/밤/자동은 기존 `N` 토글과 바이옴으로 유지.

### 검증 · 스크린샷 · 배포
- **검증**: `python3 tools/functest.py` — V3~V4.0 197개 체크를 V4.1 사양(직업 25·건물 17·3인칭 도보 카메라·NORMAL 가변 속도)에 맞춰 정합하고 **V4.1 신규 12개 체크**(FSD 리본·인식박스·HUD, 벡터 뷰, 신호 정지/출발, SPORT 가감속 파형+카메라 감속, 멀티룸 5룸+문틀 통과, 상호작용 6종, studio 유지, 17동 접지+전 건물 실내/퇴장/dispose, ENTER→실내→데스크 업무, 직업 필터, 3인칭 캐릭터 Idle/Walk/Run+C 토글, 낮 시작) 추가 → **209/209 통과**, 콘솔 `errors: [] / warnings: []`.
- **스크린샷** (`tools/capture_v41.py`, `shots/v41_*.png` 18장): `v41_fsd_ribbon` · `v41_fsd_vector` · `v41_fsd_signal` · `v41_multiroom_living` · `v41_multiroom_bedroom` · `v41_interior_bath` · `v41_interior_kitchen` · `v41_3p_interior` · `v41_3p_walk` · `v41_building_dealer_night` · `v41_building_club_night` · `v41_showroom_3d` · `v41_garage_3d` · `v41_alpine_plow_base` · `v41_coast_guard` · `v41_jobs_panel` · `v41_mobile_hud` · `v41_mobile_auto`.
- **알려진 한계(솔직)**: ① 직업 건물 실내 6템플릿은 벽·카운터·랙·라이트 위주 단순 지오메트리(쇼룸 전시차는 박스 실루엣+휠/라이트)라 매크로 클로즈업 품질은 아님 ② 알파인/해안 건물은 지형이 급해 기초(플린스)가 크게 노출됨(해안 순찰대는 절벽에 박힌 형태) ③ FSD 리본은 차량 바로 뒤 추격 카메라에서 차체에 일부 가려짐(보닛/운전석 시점·벡터 뷰에서 잘 보임), 도심 중앙 차선은 왕복 중앙선과 겹침 ④ 캐릭터 텍스처는 512 px로 축소 ⑤ 새 캐릭터 GLB는 meshopt 미적용(1.44 MB, 3D 애니메이션 데이터 포함) ⑥ SwiftShader 소프트웨어 GL에서 간헐적 context lost가 날 수 있음(하드 실기기에서는 GPU) ⑦ 모바일 캡처에서 2번째 컨텍스트 열 때 context lost 경고 1회.

---

# SNOW DRIFT 3D — V4.0 프리미엄 리마스터 (미니멀 다크 럭셔리 UI · ACES 시네마틱 톤 · PBR 도로/모던 건축 · 호텔 스위트급 3D 실내)

> **V4.0 = V3.6과 기능 100 % 동일(테스트 197/197 무회귀)의 아트 디렉션 전면 리마스터.** 새 기능은 없고, "저가 웹게임/초딩게임" 느낌을 없애기 위해 UI · 조명 · 재질 · 건물/간판 · 실내를 모두 새로 만들었습니다.

### V4.0 요약 (아트 디렉션 · UI · 조명 · PBR · 건축 · 실내)
- **UI 전면 폐기 → 미니멀 다크 럭셔리** (`index.html`, `src/main.js`): 주행 HUD·패널·상점·스마트폰·라디오의 **이모지 0개**(1px 스트로크 SVG 아이콘 + 대문자/한글 타이포). 상단 알약 10개 → 우상단 슬림 `AUTO | 시점 | ≡` 3버튼만, 나머지(내 차고·상점·직업·포토 모드·스마트폰·환경/라디오·비주얼 FX·사운드 ON/OFF)는 `≡` **드라이브 허브 트레이**로 접힘 → 주행 화면 90 % 이상 확보. 좌상단 **박스 없는 속도계**(얇은 산세리프 숫자 + 1px 헤어라인 RPM 바 + P/R/D 기어 + HULL/FUEL 슬림 바 + AREA/ODO), **카본·브러시드 알루미늄 SVG 레이싱 휠**(12시 골드 마크·스포크·허브), **브러시드 메탈 페달 슬롯**, **다크 슬레이트 글래스 원형 레이더**(176px 모노톤 도로 라인·화이트 화살표·골드 내 집 링), 오브시디언 블랙(`#0D0F14` + blur) + 샴페인 골드(`#C8A96A`) 1px 라인 패널/상점/스마트폰. **모바일 상단 AUTO 겹침 버그 완전 해소**(390px 세로 레이아웃 재배치: 자동모드 내비 카드 아래로 지갑·버튼·레이더 분리, 시점 버튼은 아이콘으로).
- **조명·색보정 영화 톤** (`src/post.js`, `src/config.js`, `src/main.js`): HDR 하이라이트 **블룸**(밝은 네온·LED·젖은 노면 스페큘러만 발광) + `uExposure` + **ACES 필름 톤매핑** + 쿨 슬레이트 그림자/웜 하이라이트 분리톤 + 소프트 비네트 + 미세 그레인. 도심 하늘을 보라색 HDRI → **딥 네이비 절차 하늘**(별·앰버/티얼 지평선 글로우)로 교체, 노을 해안은 앰버 톤(짙은 오렌지 하늘·틸 바다), 알파인은 차가운 슬레이트 그림자 + 로즈골드 림라이트. **바이옴 팔레트**(`BIOME_VIS`/`TIME_VIS`)·대기 안개·반사광 색온도 통일. 가로등 아래 **웜 라이트 풀 데칼**, 차량 **헤드라이트 지면 풀**, 차체 하부 **컨택트 섀도 데칼** 추가.
- **PBR 도로**: Poly Haven CC0 아스팔트에 **roughnessMap + aoMap** 추가(웅덩이 반사·입자감), 도심/해안 반사 강도 재조정(reflK 0.80), 스노우 로드 기존 키 보존.
- **모던 건축·간판** (`src/world.js`, `src/textures.js`): 도심 빌딩 **1024px 유리 커튼월**(콘크리트 슬라브 밴드·스팬드럴 유리·알루미늄 멀리언/핀·블라인드·비대칭 점등 27.1 % 고정, 4 변형), 옥상 **파라펫 링·LED 크라운·쿨링타워+팬·벤트 스택**, 1층 상점은 **매트 차콜 + 메탈 캐노피 + 웜 소핏 LED 라인 + 크림/샴페인 와이드 트래킹 간판**(ATELIER · ROASTERY · BISTRO · GALLERY · BOUTIQUE · LOUNGE · STUDIO · SALON · BOOKS · FLORIST · TEA ROOM · PATISSERIE · MOTORS · OPTICS · PHARMACY · CAFE) — 원색 간판(`치킨`·`노래방`·`HOTEL` 형광 핑크/초록/노랑) 폐기. 세로 간판 4종(`HOTEL` · `GALLERY` · `STUDIO` · `MOTORS` · `카페` · `갤러리` · `서재`)은 매트 보드+헤어라인 프레임 타이포. **거리 디테일**: 화강암 커브, 맨홀 커버, 케브 배수구 그레이트, 철제 그레이트 가로수(인스턴스), 수피 트렁크. **직업 건물 7동**(카페·정비소·전시장·경찰서·주유소·병원·소방서)은 스톤 기단·알루미늄 파라펫·전면 통유리 쇼룸(유리+멀리언+웜 내부 패널+카운터)·알루미늄 캐노피+LED 소핏·루버 핀·화이트/샴페인 모던 간판으로 재구성. 해안은 **콘크리트 방파제 난간 + 메탈 캡 레일**과 바다 셰이더 색 보정(틸·앰버 글리터). 야자수·전나무 톤다운, **NPC 박스 → 캡슐 인체**(캡슐 팔다리·둥근 몸통·머리, 모자/챙 규격 유지).
- **부동산 76채 외관 + 호텔 스위트급 3D 실내** (`src/properties.js`): 테마 8종을 스투코/시더/그래파이트/브라스 현대 팔레트로 교체. 외관은 처마 **소핏 LED**·유리 발코니 난간·알루미늄 코핑·프레임 창·큰 창/문/주소판, 타워는 커튼월 파사드+로비 유리+로비 밴드+소핏 LED+크라운 라이트. **실내(메시 128개)**: Poly Haven CC0 PBR **허링본 우드 플로어 · 플라스터 벽 · 대리석 포인트 월** + 시더 주방(대리석 카운터·백스플래시·싱크·수전·상부장 언더 LED·바 스툴 2·스테인리스 냉장고), **베이지/토프 모듈 소파**(롤 쿠션·기울인 백 쿠션·스로우·스캐터 필로우), **유리+브라스 커피 테이블**, **소파 맞은편 벽걸이 대형 TV**(노을 화면 + 바이어스 LED + 월넛 미디어 콘솔 + 사운드바), 퀸/킹 침대(플랫폼·매트리스·이불·스로우·베개 4·업홀스터드 헤드보드·브라스 캡), 나이트스탠드+펜던트 램프, 암체어+플로어램프, 대형 화분, 현관 콘솔, **천장 4면 코브 LED + 선형 슬롯**, **파노라마 통유리 창**(알루미늄 프레임·멀리언·커튼 레일·쉬어 커튼 + 1024×512 노을 뷰: 알파인/해안/숲/도심). 실내 전용 웜 라이트(태양 0.14·헤미 0.36·키/필/코브 포인트, 실내에서 강설·강우 파티클 숨김).
- **에셋**: Poly Haven CC0 1k 텍스처 **14장 544 KB** 추가(`assets/tex/`): `asphalt_rough` · `asphalt_ao` · `wood_floor_{diff,nor_gl,rough}` · `marble_{diff,nor_gl,rough}` · `plaster_{diff,nor_gl,rough}` · `cedar_{diff,nor_gl,rough}`. `tools/prep_v40_assets.py`로 다운로드·리사이즈·JPEG 인코딩. GLB 신규 0.
- **검증**: `python3 tools/functest.py` **197/197 통과 · errors 0 · warnings 0** (V4.0에서 셀렉터·문구 변경분만 정합: 메뉴 트레이 열기 전 `#menuBtn` 클릭, 뮤트 `dataset.muted`+`ON/OFF`, 수배 별 SVG lit 개수).
- **검수 스크린샷**: `tools/capture_v40.py` → `shots/v40_*.png` 20장 (시티 야간 · 해안 노을 · 알파인 주행/톨게이트 · 전시장 · 부동산 외관 · 실내 2컷 · 펜트하우스 실내 · 메뉴 트레이 · 차고/상점 패널 · 와이퍼 1인칭 · 수배 경찰 · 자동 내비 · 스마트폰 · 부동산 패널 · 모바일 HUD/자동/메뉴) + 동일 앵글 V3 비교용 `v36_*.png`.
- **알려진 한계(솔직)**: ① 가구는 외부 GLB 없이 공유 지오메트리 박스/캡슐 조합(둥근 롤·쿠션으로 완화)이라 매크로 클로즈업에서는 여전히 로우폴리 ② 해안 노을은 CC0 파노라마 HDRI를 강하게 틴트해 쓴 결과 "부드러운 피치/앰버" 영역이 남음 ③ 건물 1층 유리 쇼룸 내부는 실제 인테리어가 아닌 발광 패널+실루엣 ④ 모바일에서 시점 전환 버튼은 텍스트 대신 아이콘 ⑤ 도심 상점 간판은 캔버스 2D 텍스트(실제 3D 레터링·간판 조명 그림자 없음).

# SNOW DRIFT 3D — V3.6 GTA 라이트 도시 드라이브 (10.9 km · 5 바이옴 · 부동산 76채 + 3D 실내 · 수배 추격 · 스마트폰 · 레이더)

Three.js r170 기반 **오픈월드 3D 드라이빙 게임**. 10.9 km 순환 루프를 27개 청크(≈403 m)로 스트리밍하며
**설산 알파인 패스 → 숲속 휴게소·전망대 → 장대 산악 터널 → 노을 해안도로 → 네온 도심 외곽** 5개 바이옴을
끊김 없이 달립니다. 오토 드라이브(내비게이션 UI만 표시)와 수동 7단 PDK 주행, P 기어 정차 후 **하차/탑승 도보 모드**,
4종 카메라(1인칭 운전석 포함), **내 차고 튜닝 + 🛒 상점(차종 46 · 튜닝 파츠 · 프리미엄 팩) + 직업 12종 + 포토 모드 + 바이옴 스탬프 + 와이퍼/비상등**을
모두 실제 동작으로 구현했습니다.

### V3.6 요약 (GTA-Lite 핵심 시스템 + 부동산 76채)
- **원형 GPS 레이더**(우상단 176px 캔버스, 탭 → 420 m 확대 + 필터: 전체/매물/내 집/직업/미션) — 바이옴 색 도로 리본, 부동산 76채(내 집 초록 링), 직업 건물 7동, 미션 비컨(화면 밖이면 림에 고정), 경찰(적/청 점멸), 트래픽, 톨게이트, 스피드 카메라, 신호등 상태 점.
- **⭐1~3 수배 + 경찰 추격**: 신호 위반 · 스피드 카메라 과속 · 역주행(R 기어) · 강한 충돌(트래픽 14 m/s↑ / 장애물 impact 9↑) → ⭐ 상승(최대 3). 경찰차 최대 2대가 루프를 따라 추격(사이렌 Web Audio + 적/청 경광등·PointLight·스프라이트), 6.5 m 내로 붙어 정차하면 검거(벌금 = ⭐×300🪙 차감), 22초 도망 시 1⭐씩 하락, 정차 후 `J`/벌금 버튼 또는 경찰 NPC 선택지로 즉시 납부 해제.
- **차량 체력 · 연료**: 주행 시 연료 감소(속도·스로틀·니트로 비례), 0 % → 43 km/h 제한 + `lowFuel`, 체력 50 %↓ 보닛 연기(스프레이 파티클 재사용), 0 % → 36 km/h 림프 + 정비 안내. 🔧 정비소: 수리 1🪙/% (+ 튜닝 상점), ⛽ 주유소: 주유 0.8🪙/L — 정차만 하면 자동 주유. HUD 좌상단에 🔧/⛽ 바.
- **부동산 76채 (5 바이옴 + 터널 벽면)**: 알파인 18 · 휴게소 12 · 터널 6 · 해안 22 · 도심 18. 전부 고유 ID(`prop-001`~`prop-076`)·주소·가격(1,000~6,000🪙대, 최저 1,000🪙 = 시작 1,500🪙으로 바로 구매 가능)·차고 1~4대·외관/실내 테마. 템플릿 7종(원룸/오피스텔 studio · 타운하우스 · 단독주택 house · 산장 샬레 chalet · 해안 빌라 villa · 도심 아파트 apartment · 펜트하우스 penthouse)을 공유 지오메트리/캐시 + 청크 스트리밍(`props_ci_N`, cur-1~cur+3)으로 배치. 운전해 찾아가 **주차 → 하차 → `🏠 집 들어가기` → 3D 실내**(침대·소파·TV·테이블·주방·조명·창밖 뷰, 45메시, room 별 크기)에서 WASD/드래그로 보행 → `🚪 나가기`. 내 집은 레이더 초록 하이라이트 + `🛋 휴식`(차량·연료 100 %, 수배 해제, 세이브, 시간 +0.25).
- **인게임 스마트폰** (`📱` / `Tab`): ① 내 차 소환(견인) ② 부동산 패널 ③ 직업 호출 ④ 지갑·상점 ⑤ 빠른 이동(내 집 + 직업 건물 7동) ⑥ 세이브 백업 — 지갑·차량/파츠·스탬프·부동산·차고 설정을 JSON→Base64 코드로 내보내기/불러오기.
- **신호등 · 톨게이트 · 스피드 카메라**: 도심 주요 교차로 12개소(헤드 24개, 양쪽 kerb) 24초 주기(녹 10 s → 황 2.5 s → 적 11.5 s), 빨간불 정지선 통과 시 `🚦 신호 위반!` + ⭐1. 톨게이트 2곳(산악 터널 120🪙 · 해안도로 150🪙, 하이패스 간판·차단기 리프트·부스) 통과 시 자동 결제(사운드+토스트), 코인 부족 시 무료 통과 안내. 스피드 카메라 7대(알파인 70 · 해안 80 · 도심 60 km/h 표지) 과속 시 화면 플래시 + 렌즈 발광 + 벌금 200🪙 + ⭐1, 미만이면 구간 최고속 기록.
- **기타**: 밤/터널 자동 전조등 + 실내 앰비언트 1.1→2.6, 스키드마크 420-quad 링버퍼(재할당 0) + 타이어 연기, NPC 선택지(부동산 중개인 신규 · 정비사 수리 · 경찰 벌금 · 바리스타 커피 +30🪙/연료+15/체력+10 · 주유원), 시간대 `자동` 420초 순환(낮→노을→밤→새벽, 초반 55 %는 기존 룩 그대로), 차 밖 라디오 로우패스(18 kHz→거리 따라 감쇠) + 발소리/바람 앰비언스.
- **V3.5 시각 결함 5곳 수정**: ① 1인칭 와이퍼를 앞유리 하단 코울 피벗(y 0.155 · z −0.85)에 눕혀(-1.50 rad) 0.30 rad 부채꼴 스윕 ② 무료 스타터를 실사형 vinish `sedan`(executive sedan) + `hatch`(hot hatch)로 교체(k_sedan 900🪙 · rgs_hatchback 1,100🪙 상점 이동, 46대/44잠금 유지), vinish 브레이크 글로우 14→3.6·테일 9.0→4.6 ③ 정비소 옆 타이어 3개 눕힌 접지 스택 + NPC 모자 챙 22 mm·캡 0.11 m ④ 도심 podium/civic 기초 y=−1.0 + plaza 지면 리본 ⑤ 알파인 도로 반사 reflK 0.42 / wetLift 0.10.

- 배포: **https://hyewon8029-eng.github.io/pilates-studio-crm/games/snow-drift-3d/** — `pilates-studio-crm` 레포 `snow-drift-3d` 브랜치에 푸시하면 GitHub Pages(Source `snow-drift-3d` / `/(root)`, 상태 `built`)가 자동 빌드됩니다. `main` 브랜치는 건드리지 않습니다.
- 로컬 실행: `cd games/snow-drift-3d && python3 -m http.server 8080` → `http://127.0.0.1:8080/index.html`
  (ES 모듈 + 로컬 `.glb/.gltf/.hdr/.png` 로딩이라 `file://`는 막힙니다)
- 검증: `python3 tools/functest.py` (**197개 체크**, 콘솔 `errors: [] / warnings: []` — V3 79 + V3.1 22 + V3.2 14 + V3.3 19 + V3.4 14 + V3.5 21 + **V3.6 28**)
- 스크린샷 재캡처: `python3 tools/capture_v36.py` (V3.6, 11장: 와이퍼 1인칭 · 스타터 차 · 도심 레이더/신호등 · 수배 경찰 추격 · 부동산 외관 · **집 3D 실내** · 스마트폰 · 톨게이트 · 스피드카메라 플래시 · 부동산 패널 · 모바일 HUD) / `capture_v35.py` (V3.5, 15장) / `capture_v34.py` · `capture_v33.py` · `capture_v32.py` / `capture_v31.py` (V3.1) / `capture.py` (V3 원본)
- 배포 용량: **18.66 MB** (19.57 MB decimal; V3.6도 새 GLB/텍스처/외부 에셋 0 — 부동산 76채·실내·레이더·스마트폰·톨게이트·신호등·카메라 전부 공유 지오메트리/캔버스). V3.5는 새 GLB/텍스처/외부 에셋 0 — 건물·NPC·차량·비콘 전부 엔진 박스/캔버스 지오메트리, 기존 트래픽 GLB 전시차만 재사용). 초기 번들 9.72 MB + 개러지/직업 선택 시 지연 로딩되는 차종 GLB 41종 8.66 MB. 트래픽 GLB 4종 + 트럭 + Poly Haven 소품 + 차종 41종 모두 `EXT_meshopt_compression`(gltfpack 1.3) 압축, HDRI 512×256, 전나무 카드·엠블럼 WebP, three.module.min.js(vendor).

## V3.6 업데이트 (GTA-Lite 핵심 시스템 13종 + 부동산 76채 + V3.5 시각 결함 5곳)

### 0) V3.5 스크린샷 검수에서 잡은 시각 결함 5곳
1. **1인칭 와이퍼** (`src/main.js` wiper rig): 대시보드·핸들·유리를 세로로 뚫던 검은 막대 2개 → 앞유리 하단 코울(카메라 뷰 y = 0.155 · z = −0.85, 대시보드 상단 바로 위) 피벗에 허브·암(0.22 m)·블레이드(0.34 m)를 눕혀(rest −1.50 rad, |sin| 0.997 = 수평) 두고 0.30 rad 부채꼴로 위로 스윕. 비/눈 + 1인칭에서만 표시, 맑음·다른 카메라에서는 `visible=false`.
2. **무료 스타터 차량** (`src/billing.js`, `src/shopdata.js`): 무료 스타터 `k_sedan`(Kenney 로우폴리) · `rgs_hatchback` → 이미 번들된 실사형 vinish **`sedan`(executive sedan) · `hatch`(hot hatch)** 로 교체. `k_sedan`(900🪙) · `rgs_hatchback`(1,100🪙)은 상점 잠금으로 이동(46대 · 44잠금 구조 유지). vinish 리그 `brakeLightMax = 3.6` (기존 14 → 번호판을 하얗게 덮던 블룸 제거), 테일 emissive 9.0→4.6(off 2.2→1.6), 911은 14 유지.
3. **정비소 옆 타이어 · NPC 모자** (`src/world.js`, `src/npc.js`): 타이어 3개를 눕혀(rotation.x = 90°) 인도(y = 0.15)에 0.302 m 간격으로 차곡 스택(`tyreStack_k`), 모자 챙 35→22 mm(0.34→0.27 m), 캡 높이 0.13→0.11 m 로 머리 구체(반지름 0.155)에 밀착.
4. **도심 상가 1층 아래 하늘 틈** (`src/world.js buildCity`): podium 기초를 y = −1.0까지 내리고(pBot −1.0), 인도 뒤 광장 지면 리본(lat 13→30→74)을 추가. civic plinth도 y −0.35 → −1.0(로컬 −0.85)으로 확장.
5. **설산 도로 반사 과다** (`src/world.js` inject/roadSnowMat): `reflK 0.42`·`wetLift 0.10`으로 반사·웻리프트를 낮추고 `customProgramCacheKey`에 reflK를 포함해 아스팔트(1.0)와 셰이더 프로그램을 분리(노란 중앙선이 살아남).

### 1) 원형 GPS 레이더 (`index.html #radarWrap/#radar` · `main.js drawRadar`)
- 우상단 176px(모바일 108px) 원형 캔버스(360×360), 배경 라디얼 그라데이션·거리 링(1/3·2/3)·바이옴 색 도로 리본(±1.3×range, 10 m 간격).
- 마커: 부동산(호박색 점, 내 집은 초록 점 + 링), 직업 건물 7동(시안), 미션 비컨(노랑, 범위 밖이면 림에 고정), 경찰(적/청 점멸), 트래픽(흰 점), 톨게이트(흰 점), 스피드 카메라(빨강 점), 신호등(현재 상태 색: 녹/황/적). 중앙에 주황 화살표(헤딩 업).
- **탭 → 확대**: 200 m → 420 m, 하단 필터 칩(전체/매물/내 집/직업/미션) 표시. 다시 탭 → 축소.
- `radarState()`: expanded/filter/rangeM/markers(properties·owned·jobs·mission·traffic·police·tolls·cameras·signals)/drawn/canvas/css.

### 2) ⭐1~3 수배 & 경찰 추격 (`main.js addWanted / updateWanted / payFine / arrest`)
- 범죄: 신호 위반(적색 정지선 통과), 스피드 카메라 과속, 역주행(R 기어 −4 m/s 1.2 s↑, 8 s 쿨다운), 강한 충돌(트래픽 14 m/s↑, 장애물 impact 9↑). `addWanted(n)` → 최대 3⭐, 벌금 = ⭐×300🪙, HUD 우상단 레이더 아래 `⭐☆☆ 벌금 N🪙 · Ns` 필.
- 경찰차 최대 2대(`ensurePolice`, `createTraffic('sedan')` + 지붕 라이트바·적/청 스프라이트·PointLight 7): 루프를 따라 목표 속도 `|player|+9 (22~46 m/s)`로 추격, 래터럴은 플레이어 차선으로 수렴(±5.4). **사이렌**은 `audio.setSiren(true)`(sawtooth 820 Hz + triangle LFO ±240 Hz 1.1 Hz, bandpass 900, gain 0.09).
- **검거**: 경찰과 s거리 6.5 m·lat 2.6 m 이내 + 내 속도 < 6 m/s → 보유 코인 한도에서 벌금 차감 + 즉시 수배 해제·경찰 소환 해제(토스트 `🚓 검거!`).
- **해방**: 마지막 범죄 후 경찰이 40 m 밖이면 `wantedEscape += dt`, 22 s 도달 시 1⭐ 하락(0이 되면 `🚓 수배 해제`), 경찰이 160 m 이상 뒤처지면 스폰 해제.
- **벌금 즉시 지불**: 정차 시 근접 프롬프트가 `💸 벌금 N🪙 지불 (J)`로 바뀌고 `J` 또는 경찰 NPC 선택지로 납부(코인 부족 시 거부·유지).

### 3) 차량 체력 · 연료 (`main.js updateVehicle / repairCar / refuelCar`)
- 연료: 주행 중 `dt×(0.05 + 0.09×speedNorm + throttle 0.03 + nitro 0.07)`/s, 정차 시 0.003/s. **0 % → 43 km/h(12 m/s) 제한** + `lowFuel`. `⛽ 주유소`: `ceil((100−fuel)×0.8)`🪙 (최소 20) — 정차 시 자동 주유 + 프롬프트/주유원 NPC.
- 체력: 트래픽 충돌 −16 %, 장애물 `min(30, impact×1.6)` %, 벽 스크레이프 −1.5 %/접촉. **< 50 % 보닛 연기**(`spray` 파티클 재사용, 24 puffs/s), **0 % → 36 km/h(10 m/s) 림프**. `🔧 정비소`: `ceil((100−health)×1.0)`🪙 (최소 20) — 정차 프롬프트/정비사 NPC 선택지, `J` 상호작용 시 자동 수리 후 튜닝 상점.
- HUD: 속도 박스 하단에 🔧 체력 바 · ⛽ 연료 바.

### 4) 부동산 76채 + 실내 진입 (`src/properties.js` 신규 모듈, `main.js buyProperty / enterProperty / exitInterior / restAtHome`)
- **76채**: 알파인 18 · 휴게소 12 · 터널 6(터널 벽면 부착 스튜디오) · 해안 22 · 도심 18. 필드: `id(prop-001~076) · num · biome/biomeName · ci · s · side · latFront · template/templateName · floors · garage(1~4) · w/d/h · theme · name · address · priceBase · price`. 가격 = `round((priceBase×(0.82+0.42×i/n)+garage×240+floors×180)/10)×10`, 바이옴 배수(알파인 1.00 · 휴게소 1.08 · 터널 0.86 · 해안 1.28 · 도심 1.42), 중복 시 +10. **최저 1,000🪙(터널 스튜디오) — 새 세이브 1,500🪙으로 구매 가능**.
- **7 템플릿**: `studio · townhouse · house · chalet · villa · apartment · penthouse` — 외관(기초 −2.5 m, 슬라브, 벽, 악센트 코너 포스트(주택), 문+포치+현관등+창, 템플릿별 지붕/발코니/굴뚝/빌라 윙/아파트 로비밴드/펜트하우스 타워)과 실내(방 크기·가구 배치)를 공유 지오메트리·재질 캐시·`facadeGeo(w,h,variant)`·`viewTexture(kind)` 로 공유. 청크 스트리밍 `props_ci_N` (cur−1~cur+3, 밖은 `scene.remove`).
- **콜라이더**: 터널 벽면 6채 제외 70개 — `ci: -1` 영구 콜라이더(`kind:'property'`).
- **실내**: `buildInterior` — 벽/바닥/천장, 창+바깥 뷰(바이옴별 그라데이션+실루엣)+유리+커튼, 출입문, 러그, 침대(프레임·매트리스·베개·이불), 소파, 커피 테이블, TV+스탠드, 주방 카운터+싱크+냉장고, 식탁+의자 2, 스탠드 램프, 화분, 천장등, key/fill PointLight(들어가기 전 0). 원점 (0, 420, 0), 방 크기 `info.bounds`.
- **흐름**: 운전 → 집 앞 주차 → `E` 하차 → 정문 4.6 m 내 `🏠 <집 이름> 들어가기 · <가격>🪙` 버튼 → 실내(WASD·조이스틱 이동, 드래그 시점, 방 경계 클램프, 화면 일몰 0.5·램프 점등) → `🚪 나가기` → 문 앞 도보 복귀(실내 그룹 dispose). HUD는 `body.interior-mode` 로 숨김, 상단 `🏠 내 집 · 이름 · 실내` 배지, 우하단 `🛋 휴식`(내 집만) · `🚪 나가기`.
- **휴식(내 집)**: 체력·연료 100, 수배 해제, 저장, 시간 +0.25(=6시간 상당). 미소유 집은 휴식 버튼 숨김·거부.
- **구매 패널** (`🏠 부동산` / 스마트폰): 탭 전체·매물·내 집·근처(가까운 순), 카드에 이름/주소/템플릿·층·차고·바이옴·거리, 구매(코인 부족 거부)/보유 시 `내 집 ✓` + `🚀 이동`.

### 5) 인게임 스마트폰 (`📱` 필 / `Tab` · `main.js openPhone / renderPhone / summonCar / fastTravel / exportSaveCode / importSaveCode`)
- 6개 앱: 🚗 내 차 소환(견인: 도보 중이거나 차선 이탈 시 현재 s·차선 0으로 순간 정차) · 🏠 부동산 · 💼 직업 · 🛒 지갑·상점 · 🚀 빠른 이동(내 집 + 직업 건물 7동) · 💾 세이브 백업(지갑·차량/파츠·스탬프·부동산·차고 설정 → JSON → Base64 코드 textarea 내보내기/불러오기, 깨진 코드 거부, `save` 객체 제자리 교체 + 차고 재검증 + UI 전체 갱신).
- `Tab`/Esc로 열고 닫기, 텍스트 입력 중(`isTextEntry`)에는 가로채지 않음.

### 6) 신호등 · 톨게이트 · 스피드 카메라 (`world.js buildCityTrafficLights / buildTollGate / buildSpeedCamera`)
- **신호등**: 도심 각 청크의 1·3번째 횡단보도(청크당 2개소 × 6 = 12개소), 양쪽 kerb 에 폴(5.5 m)+암+헤드(0.44×1.2×0.26)+3색 원형 램프(임시 MeshBasicMaterial, `destroyChunk`에서 dispose). 24 s 주기(녹 10 → 황 2.5 → 적 11.5), 청크별 위상 오프셋. `world.forceSignal(state)`·`updateTrafficLights(time)`.
- **톨게이트 2곳**: 산악 터널 입구(10×chunkLen−14, 120🪙) · 해안도로 입구(14×chunkLen+14, 150🪙). 포스트 2개+빔(6.45 m)+하이패스 간판(양면, `makeCivicSignTexture` 캐시)+부스+차단기 암(적/백 스트라이프, 접근 시 −1.25 rad 상승, `arm.rotation.z`). 앞으로 통과 시 하이패스 자동 결제(코인 차감 + `audio.hiPass()` + 토스트), 코인 부족 시 무료 통과 + `통행료 미납` 안내.
- **스피드 카메라 7대**: 알파인 ci2·ci4(70), 해안 ci15·ci18(80), 도심 ci21·ci23·ci25(60) — 폴+카메라 박스+렌즈+플래시 박스+제한속도 원형 표지(`limit:70/80/60` 캔버스 텍스처). 과속(km/h > limit) 통과 → 화면 화이트 플래시(`#flash` 0.42 s) + 카메라 발광(`flashMat`) + `audio.shutter()` + 벌금 200🪙 + ⭐1, 미만이면 `camBest[s]` 최고속 기록 갱신 + 토스트.

### 7) 야간/터널 오토라이트 · 스키드마크 · NPC 선택지 · 자동 시간 · 차 밖 라디오
- **오토라이트**: `applyCarLighting(k)`에서 `k > 0.5` → `headlightsOn=true`(전조등 스포트·빔·스프라이트 그대로) + `ambientK 1.1→2.6`(실내 앰비언트 PointLight). 터널은 `lightK = max(lightK, tunnel)` 로 항상 밤 처리, 출구에서 자동 복귀.
- **스키드마크**: 420 quad 링버퍼 `BufferGeometry`(위치 420×4×3, RGBA 색 420×4×4, 인덱스 420×6) 1개 메시(공유 지오 재할당 0, `drawRange = count×6`). 급제동(브레이크+8 m/s↑)·슬립(>0.9)·큰 옆속도(4.5 m/s↑)에서 뒷바퀴 자국 quad 기록 + 회색 연기 파티클(반경 0.5 m 이동마다 1 quad).
- **NPC 대화 선택지** (`npcChoiceList`): 부동산 중개인(신규 5명: 전시장 1 + 알파인/휴게소/해안/도심 단지 각 1) → `🏠 인근 매물 보기`(근처 정렬 패널)·`🏘 전체 매물`; 정비사 → `🔧 차량 수리 N🪙`·`🛠 튜닝 상점`; 경찰 → `💸 벌금 N🪙 지불`·`🚓 순찰 미션`; 바리스타 → `☕ 커피`(+30🪙 · 연료 +15 · 체력 +10, 20 s 쿨다운); 주유원 → `⛽ 주유`; 딜러 → 차종 상점. 주 버튼(`#npcAction`) 동작은 유지(중개인만 매물 패널).
- **자동 시간 흐름**: `자동`일 때 `autoTimePhase`(420 s 주기)로 낮(0~0.55, 기존 바이옴 룩 그대로) → 노을(0.55~0.78) → 밤(0.78~0.95) → 새벽(0.95~1.0, 노을로 블렌드) 후 복귀. `TIME_VIS` 프리셋(태양·하늘·안개·환경·라이트·램프)을 `w`로 보간. 수동 `낮/노을/밤` 토글은 종전 그대로(보간 없음).
- **차 밖 라디오**: 라디오 버스 → 컴프레서 → **로우패스 BiquadFilter(18 kHz)** → 마스터. 하차 시 거리(`walk.carDist`)에 따라 `outside = clamp(dist/6, 0, 1)` → 컷오프 `18000·(480/18000)^outside`, 볼륨은 `clamp(1−(dist−2)/48, 0.06, 1)` 배율. 실내에서는 outside 1·볼륨 0.05. 걷는 동안 발소리(`audio.walk.steps`, 0.5 s 간격 노이즈 버스트) + 바람 bed(`walkWind`, 0.030/0.010 gain) 재생, 엔진·노면 루프는 0으로 감쇠.

### 8) V3.6 검증 (`tools/functest.py` 16-1 ~ 16-16, 28개 체크)
- 16-1..3 P0: 와이퍼 레이아웃/스윕/맑음 숨김, 스타터 sedan+hatch(소스 traffic:sedan/hatch, k_sedan은 car:k_sedan), 브레이크 글로우 3.6/911=14, 타이어 눕힘·접지·스택, 모자 챙·캡 치수, 도심 기초 ≤ −0.9, 설산 도로 reflK 0.42·셰이더 캐시키 분리.
- 16-4..5 레이더(원형·확대 420 m·필터·마커) · 신호등(20헤드/24 s/색) · 적색 위반 ⭐1 정확히 1회 · 녹색 통과 무위반 · 톨게이트 2곳 결제/차단기 상승/무료 통과 · 스피드 카메라 7대(제한 70/70/80/80/60/60/60) 과속 플래시·벌금 200·⭐1 / 서행 기록.
- 16-6 수배 1~3⭐ 상한·경찰 2대 추격 이동·벌금 납부 해제·코인 부족 거부·검거(300🪙 차감)·22 s 도망 해제·풀 상한.
- 16-7 연료 소모/0 % 제한/주유 비용/체력·연기·림프/수리 비용/트래픽 충돌 −16 %+⭐1 · NPC 선택지(중개인·정비사·경찰·바리스타·주유원) · 자동 시간 4단계·수동 프리셋 · 터널/야간 오토라이트 · 스키드마크 링버퍼·연기 · 라디오 로우패스·거리 감쇠·발소리/바람.
- 16-8 부동산 76채(고유 ID/주소/가격, 바이옴 분포, 템플릿 7, 차고 1~4, 콜라이더 70) · 구매/저장/중복 거부 · 패널 4탭 · 빠른 이동 · 도보 진입(프롬프트→실내 45메시→이동/클램프/시점→휴식→퇴장 dispose) · 미소유 휴식 거부 · 터널 벽면 매물 · 스마트폰 6앱·소환·이동·백업 내보내기/복원/불량 코드 거부.
- 통과: **CHECKS 197/197**, 콘솔 `errors: [] / warnings: []` (실측 약 114초, SwiftShader).
- 스크린샷: `shots/v36_wiper_cockpit.png` · `v36_starter_road.png` · `v36_city_radar_signals.png` · `v36_wanted_police.png` · `v36_property_exterior.png` · `v36_property_interior.png` · `v36_smartphone.png` · `v36_toll_gate.png` · `v36_speed_camera_flash.png` · `v36_property_panel.png` · `v36_mobile_hud.png`.

### 9) 알려진 한계 (V3.6)
- 경찰 추격 AI는 루프 좌표(s·lat) 기반이라 U턴·교차로 선회 없이 같은 차선으로 따라붙습니다(랩 순환 추격). 2대 이상 동시 추격·헬기·바리케이드 없음.
- 스피드 카메라 벌금은 200🪙 고정(단속 횟수별 누적 아님), 어긋난 속도 기준은 표지에 표시된 제한속도뿐입니다.
- 실내는 템플릿 7종 × 방 크기·바이옴 뷰 조합으로, 가구 배치는 템플릿 단위(채 별 개별 인테리어는 아님). 실내 가구와의 충돌 판정은 방 경계 클램프만(가구 통과 가능).
- 터널 부동산 6채는 터널 벽면에 박힌 파사드(문 앞 lat ±7.6, 도보 한계 ±6.9)로만 접근 가능합니다.
- 자동 시간 흐름은 실제 재생 시간 420 s 주기(초반 0~55 %는 기존 바이옴 룩 유지)이며, 테스트에서는 `__game.setAutoTimePhase(p)`로 즉시 확인합니다.
- 차 밖 라디오 로우패스·볼륨 감쇠는 차량 거리 2~50 m 기준, 실내에서는 완전 먹먹(0.05배)입니다.
- SwiftShader 소프트웨어 렌더링 기준 197 체크 약 114 s이며, 실기기(모바일 GPU) 프레임은 별도 실측하지 않았습니다.

## V3.5 업데이트 (수익화 상점 · 직업 도시 · 플레이 가능 직업 12종 · 포토 모드 · 바이옴 스탬프 · 와이퍼/비상등)
### 1) 재화·저장 `src/billing.js` (localStorage `snowdrift3d.save.v1`)
- 새 세이브: **1,500🪙 · 0💎**, 보유 차량은 무료 스타터 **2대(`k_sedan` 시티 세단 · `rgs_hatchback` 컴팩트 해치백)** 뿐 — **911 Carrera GTS 포함 나머지 44대는 🛒 상점 잠금**. 튜닝 13카테고리도 각 카테고리의 순정/기본 옵션 1개만 무료, 나머지 **72파츠**(컬러·캘리퍼·휠·GT3/덕테일 윙·틴팅·DRL·커스텀 번호판·서스펜션·캠버·배기·엔진맵·타이어·앰비언트)가 유료. `loadSave`/`migrateSave`는 `try/catch` + 필드별 폴백으로 깨진 저장도 안전 복구.
- **적립**: 주행 100 m = 1🪙 · 드리프트 2.2🪙/s · 아슬아슬 회피 +15🪙 · 바이옴 스탬프 첫 방문 +300🪙 +1💎(5곳 = 1,500🪙 +5💎) · 직업 미션 260~520🪙 + 첫 완료 💎1 · 주유/커피 보너스 +20/+30🪙. 적립 즉시 저장 + 상단 좌측 지갑 필(🪙 · 💎 · 📍 0/5) 갱신, 지갑 필 탭 → 바이옴 스탬프 패널.
- **결제 어댑터**: 실결제는 `createBilling().purchase(sku)` 한 갈래로만 통과 — 기본은 **mock Play Billing**("프리미엄 결제 준비 중 (Play Store 출시 시 활성화)" 모달, 청구 0). `billing.attachProvider({ id, purchase(sku) })`로 실제 Google Play Billing 브리지를 꽂으면 상점 UI 수정 없이 교체됩니다.
- **테스트/개발 유틸**: `__game.debugGrantAll()`(전 차량·전 파츠 보유), `__game.resetSave()`(진행 초기화 → 스타터 차량).
### 2) `내 차고` ↔ `🛒 상점` 분리 (`src/main.js`, `src/shopdata.js`, `index.html`)
- **🛒 상점** 패널 탭 3개 — 🚗 차종 46(가격·보유·탑승, 카테고리 필터 유지; 프리미엄 5종은 💎 + 🪙 병기), 🎨 튜닝 파츠(카테고리별 가격·보유·장착), 🎁 프리미엄 팩 3종(광고 제거 · 스타터 팩 · 슈퍼카 팩). 코인 구매는 즉시 해금·장착·탑승, 코인 부족 시 부족액 토스트, 💎 구매는 보유 다이아가 충분하면 실차감·부족하면 mock 결제 모달(청구 0).
- **🔧 내 차고**(기존 패널): 보유 차량이 목록 상단에 먼저 표시되고, 잠긴 차/파츠는 🔒+가격 배지로 표시 — 클릭하면 장착되지 않고 해당 상점 탭이 열립니다. 커스텀 번호판 입력은 상점 해금 전 `disabled`. `resetGarage()`는 911 보유 시 기존 V3.3 기본값 복원, 미보유 시 현재 차 유지 + 전 항목 무료 순정으로 초기화.
- 프리미엄 차: 911(💎80·🪙12,000), 미드엔진 슈퍼카(💎90·🪙15,000), 리어엔진 스포츠 쿠페(💎30·🪙6,000), 그랜드 투어러(💎35·🪙7,000), V8 머슬 쿠페(💎25·🪙5,500).
### 3) 직업 건물 7동 / 6종 + 역할 NPC 23명 (`src/world.js buildCivicForChunk`, `src/npc.js`)
- 도심 21~26청크 인도변(지면 y=0.15)에 카페·편의점 / 정비소·튜닝샵 / 자동차 전시장 / 경찰서 / 주유소 / 병원 / 소방서 — 각 건물은 **간판(캔버스 텍스처)+외관(파사드·창·문)+옥상+화단+건물 AABB 콜라이더**, 전경에 전시차·경찰차·구급밴·소방차·주유 펌프·캐노피·테이블(각자 콜라이더), 도시 랜덤 빌딩 행은 예약 구간을 건너뛰어 겹침 없음. 새 외부 에셋 0(전부 박스/실린더/토러스 + 공유 캔버스 텍스처 7장). 정비소 근처 정차 시 "🔧 정비소 — 튜닝 상점 열기 (J)", 전시장 → 차종 상점, 주유소 → 정차하면 자동 주유 보너스 +20🪙.
- NPC: 건물 앞 역할 8명(정비사·딜러·주유원·바리스타·경찰관·의사·소방관·테스트 드라이버) + 도심 인도 보행 시민 12명 + 휴게소 데크 여행객 3명 = **23명**. 공유 지오메트리(7종)·역할별 Lambert 재질, 165 m 범위에서만 갱신, 차도 진입 0(모든 NPC |lat| ≥ 8.5), 차가 15 m 내 접근하면 보행 정지 + 건물 쪽으로 1.7 m 후퇴 후 복귀. 도보 모드에서 4.2 m 내 접근 시 말풍선+상호작용 버튼(정비사 → 튜닝 상점, 딜러 → 차종 상점, 바리스타 → 커피 +30🪙, 주유원 → 주유 +20🪙, 경찰/의사/소방관/레이서 → 해당 미션 시작).
### 4) 플레이 가능 직업 12종 + 미션 루프 (`src/shopdata.js JOBS`, `src/main.js`)
- 택시 기사 · 배달·화물 기사 · 경찰관 · 구급대원 · 소방관 · 버스 기사 · 정비사 · 카 딜러 · 바리스타 · 농장·트랙터 기사 · 환경미화 · 테스트 드라이버(타임어택). 💼 직업 패널(또는 건물·NPC)에서 시작 → 미보유 전용 차종은 **미션 차량 무료 대여**(교체 장착, 완료/포기/실패 시 원래 차로 자동 복귀) → **3D 비콘 기둥(목적지, 직업별 색)** + 좌측 미션 HUD(직업·목표 단계·남은 거리·제한시간 바·포기 버튼) → 목적지 도달(15 m 이내) 시 다음 단계, 최종 도달 시 코인+첫 완료 💎1 지급, 제한시간 초과 시 실패 처리. 미션 중에는 포토 모드로 전환하지 않음.
### 5) 포토 모드 · 바이옴 스탬프 · 와이퍼 / 비상등
- **포토 모드**(📸 필 / `O`): HUD 숨김, 차 주변 자유 궤도 카메라(드래그 회전 · 휠/슬라이더 3~16 m 줌), 필터 4종(기본·필름·흑백·노을), **💾 PNG 저장**(WebGL 캔버스를 2D 캔버스에 필터 적용해 그려 `data:image/png`로 저장·다운로드). 종료 시 추격 카메라 복귀.
- **바이옴 스탬프**: 5개 바이옴 첫 진입 시 스탬프 적립(+300🪙 +1💎), 지갑 필의 📍 n/5 및 스탬프 패널에 반영, 영구 저장.
- **와이퍼**(카메라 자식 3D 블레이드 2개): 비/눈 날씨 + 1인칭 운전석에서만 보이고 좌우 스윕(0↔1 왕복), 맑음·추격 시야에서는 숨김. **비상등**(`H` 또는 ⚠ 버튼): 좌우 방향지시등 동시 점멸.
### 6) V3.5 검증 (`tools/functest.py` 15-1 ~ 15-13, 21개 체크)
- 새 세이브 기본값 · 잠금 칩 차단 · 코인 구매/잠금 가드/💎 mock 결제 모달 · 파츠 구매·자동 장착·저장 · 스탬프 5종(+1,200🪙 +4💎) · 주행 코인 적립·저장 · 직업 12종 전수(시작·대여·HUD·비콘·타이머·목적지·보상·차량 복귀) · 포기·타임아웃 · 포토 모드(숨김·궤도·줌·필터·PNG) · 와이퍼/비상등 · 건물 7동 접지/간판/콜라이더 · NPC 역할/보행/회피/상호작용 · 건물 프롬프트 · billing attachProvider.
- 통과: **CHECKS 169/169**, 콘솔 `errors: [] / warnings: []` (실측 120초).
### 7) 알려진 한계 (V3.6 이월 범위 포함)
- 직업 건물은 도심 인도변 7동으로 배치 — 휴게소·해안가 지형(경사·해변)에는 이번 단계에서 짓지 않았습니다.
- 미니맵 목적지 마커·수배 별·연료/수리·부동산·스마트폰·신호등·톨게이트·스피드카메라는 V3.6 범위로 남겨 두었습니다.
- 💎 프리미엄 결제는 mock(청구 0)이며, 보유 다이아가 가격 이상이면 실차감 구매가 됩니다. 프리미엄 팩(광고 제거·스타터·슈퍼카)은 실제 결제 브리지 연결 전까지 모달만 표시됩니다.
- 미션 차량은 도보·건물과 무관하게 어디서든 대여 교체됩니다(차고로 돌아가는 절차 없음).
- Kenney 저폴리 차량은 실내가 없어 1인칭 운전석 시야가 대시보드 일부와 겹칠 수 있습니다(기존 V3.3 특성).


## V3.4 업데이트 (코드 결함 3건 + GT3 윙 마감 + 실기기 피드백: 터치 핸들 감성 · 원터치 하차)
### 1) `selectCar()` 비동기 레이스 가드 (`src/main.js`)
- `carReqId++` 요청 토큰을 도입: 모든 `selectCar()` 호출이 이전 대기를 무효화하고, `finish()`와 지연 로딩 `await loadCarGltf()` 반환 직후 `reqId !== carReqId`면 그 응답을 버린다. 늦게 도착한 GLTF는 캐시에 남기지 않고 `dropCarGltf` + `disposeGltf`로 즉시 정리(고아 0).
- `src/assets.js loadCarGltf()`도 키별 in-flight Promise를 공유해 같은 GLB를 중복 fetch하지 않는다.
- 실측: `limo`→`offroader` 연속 호출 시 `[false, true]` · `carId=offroader` · 빌드 1회 · `limo` 방문 0 · 고아 GLB 캐시 0. `coupe`→`911` 즉시 전환 시 `911` 유지·`grand_tourer` 잔존 0. 3연속(`muscle`→`gt`→`ev`) → `ev`만 장착.
### 2) `disposeCarRig()` + `loadedGlb` LRU 캐시 8대 (`src/main.js`, `src/assets.js`)
- `disposeCarRig(rig)`가 차량 리그 자체가 만든 Geometry/Material/Texture(CanvasTexture 포함)를 전부 `.dispose()`. 공유 자산(`userData.shared`: 부팅 GLTF 지오메트리·재질·텍스처, 부팅 텍스처·HDRI, 룸미러 RT)은 절대 건드리지 않는다. `markGltfShared()`가 GLTF 원본의 지오메트리/재질/전 텍스처 슬롯을 공유 표시.
- `loadedGlb`는 **LRU 상한 8대**(`CAR_CACHE_LIMIT=8`, `loadedGlbOrder`). 초과 시 가장 오래 안 쓴 키를 축출하되 **현재 탑승 중인 차종은 절대 축출 제외**, 911/`traffic:*` 원본 공유 자산은 애초에 이 캐시에 들어가지 않는다. 축출 시 `dropCarGltf` + `disposeGltf`로 GPU 자원 해제(재선택 시 재로딩).
- 실측: 911 리그 전환 시 자체 지오 49/49·재질 26/26·캔버스 텍스처 6/6 dispose, 공유 지오 50개·공유 텍스처 5개 dispose 0. 지연 GLB 리그는 자체 지오 10/10·재질 14/14·캔버스 4/4 dispose, 공유 지오 71·공유 재질 64 dispose 0. 41종 지연 차종 순환 시 캐시 크기 최대 8 유지·축출 38회·재사용 시 최근으로 갱신·장착 중 차종 보호·축출 차종 재로딩 정상.
### 3) 라디오 첫 탭 무음 수정 + 백그라운드 타이머 정리 (`src/audio.js`)
- `GameAudio.init()`(기존 `unlock` 본문 승격, `unlock()`은 위임) + `resumeCtx()`(실패 시 조용히 무시). `setRadio(ch)`는 `!this.ready && ch !== 'off'`이면 직접 `init()` 후 `ctx.resume()`을 시도해 **라디오 칩을 처음 누른 순간에도 즉시 소리**가 난다.
- `document.addEventListener('visibilitychange', …)`: 백그라운드(`document.hidden`)에서 `stopRadio()`로 `setInterval` 타이머를 멈추고, 복귀 시 활성 채널이 있으면 `startRadio()` + 즉시 틱.
- 실측: 미해금 `GameAudio`에서 `setRadio('lofi')` 클릭 → `ready=true`, ctx `running`, 버스·타이머 생성, 0.95초 뒤 notes 12·peak 0.1047(클리핑 0). `hidden=true`에서 타이머 해제·notes 12 고정, 복귀 시 타이머 재가동·notes 25까지 증가, OFF 시 타이머 해제.
### 4) GT3 윙 엔드플레이트 마감 (`src/car.js`)
- 30 mm 박스 슬랩(`BoxGeometry(0.03, 0.20, 0.48)`)을 **14 mm(10 mm 압출 + 양면 2 mm 베벨) 탄소 플레이트**로 교체. `ExtrudeGeometry` 프로파일로 앞쪽 상단이 약 4.1°로 내려가는 스위프드 형상(후면 높이 0.102 m vs 전면 0.030 m), 앞·뒤 모서리 베벨, 높이 0.199 m·길이 0.46 m. 좌우 이름 `gt3_endplate_L/R`.
- 실측: 두께 0.014 m(월드 X 0.014 m), 높이 0.199 m, 길이 0.46 m, 스위프 0.072 m, 44 tris/장. `v34_rear_closeup.png` 육안 확인.
### 5) 터치 핸들 감성 개선 — 실기기 피드백 "핸들을 돌려봤는데 부자연스러워" (`src/main.js`, `index.html`)
- **손가락 각도 ↔ 화면 핸들 1:1**: 단일 상수 `MAX_WHEEL_DEG=135` / `MAX_WHEEL_RAD`로 통일. 드래그 누적 라디안을 그대로 `rotate(${deg}deg)`에 적용(V3.3의 ±108.9° vs 140° 1.29배 불일치 제거). 1인칭 3D 핸들도 `-steerVis * MAX_WHEEL_RAD`(135° 풀락)로 같은 비율·방향.
- **중앙 `atan2` 특이점 차단**: 중심 반경 `r < 18px`에서는 `atan2` 누적 대신 수평 이동 `dx` 기반 미세 보정(`±0.12 rad`), 링 재진입 시 각도 점프 없이 재개, 이벤트당 `d = clamp(d, -0.45, 0.45 rad)` 스파이크 가드. 중앙 2° 데드존(`wheelDeadzone`).
- **속도 비례 셀프 센터링 스프링**: 손을 떼면 `wheelAngle`이 스프링-댐퍼(정지 `k=2.4` → 40 m/s `k=38`, 감쇠비 0.85)로 0° 복원. 정지 시 느리게, 고속 시 탄력 있게. `#steerWheel`에 `user-select:none`·`touch-action:none` 확인.
- 실측: 손가락 +90° → 화면 `rotate(90deg)`·`screenDeg 90`(오차 0°), -30° → `rotate(-30deg)`. 3D 운전석 핸들 89.3°(같은 135° 스케일). 중앙 통과(r 1.4~16 px) 최대 스텝 4.77°(스파이크 없음). 손 뗀 뒤 1프레임 89.94°(급단절 없음), 정지 0.25초 후 84.16° vs 40 m/s 47.57° → 고속이 빠르게 복원, 최종 0°.
### 6) 원터치 하차 EXIT — 실기기 피드백 "안내려지던데?" (`src/main.js`, `index.html`)
- **원인**: `elExitBtn.disabled = !canExit()`가 `P` 기어 + 0.25 m/s 미만일 때만 클릭을 허용해, `D` 기어 정차·저속에서 탭 자체가 막혀 아무 반응이 없었다.
- **수정**: 버튼은 **항상 탭 가능**(`disabled` 제거, 주행 중엔 `.dim` 시각 표시만). 정차·저속(`|speed| < 1.2 m/s`)에서 탭하면 **자동으로 `P` 전환(기어바·배지 갱신) 후 즉시 하차**. 주행 중(`>= 1.2 m/s`) 탭 시 `"정차 후 하차할 수 있어요 (브레이크로 멈춘 뒤 눌러 주세요)"` 토스트.
- 실측: `D` 정차 → EXIT 탭 → `appMode=walk`·`gear=P`·기어바 `["P"]`·배지 `P`. `D` 5 m/s 탭 → `drive` 유지·토스트 정확히 일치(disabled false). `D` 0.6 m/s 탭 → 자동 P + 하차.

## V3.3 업데이트 (마감 3건 + 시간대·날씨 + 드라이브 라디오 + 개러지 차종 46종)
### 1) 코드·시각 마감 3건
- **가로등 랜턴 X/Y/Z 중심 재정렬** (`src/assets.js buildLanternFromPH`): 랜턴 메시 변환(toRoot)을 지오메트리에 먼저 베이크한 뒤 그룹 공간 바운딩박스를 `(centerX=0, minY=0, centerZ=0)`으로 이동 → 랜턴 하단이 기둥 시트(y=4.68 m)에 딱 붙고 상단이 기둥 중심축 위에 정렬(functest: X/Z 편차 ≤0.05 m·Y 이격 ≤0.08 m, 5개 램프 전수).
- **911 후면 `rearGrille` 곡면 밀착** (`src/car.js`): 평면 박스 데크(y=0.945) + 높이 0.20 m 수직 립(z=1.95)을, 실제 차체 상단 라인을 레이캐스트로 측정해 만든 **곡면 메시 그릴 데크**(z 1.655→2.012, y 0.999→0.800, 좌우 폭 0.42→0.48 m, 14×9 그리드) + 경사면 가장자리 레일 + 차체 안쪽에 감춘 립 패널·사이드 스커트·하부 배플로 교체. 4개 검수 각도(후면 상단·저각·추적·측면)에서 **내부 파란/은색 부품 노출 0**(303샘플 중 0), 꼬리 실루엣을 넘는 돌출 0(z 최대 2.018 m < 후면 범퍼 2.21 m).
- **가로등 공유 지오메트리** (`src/world.js getLampGeo`): 가로등마다 만들던 `CylinderGeometry` 6종(+폴백 3종)을 모듈 수준 9개 공유 세트로 통합(`SHARED_GEO` 등록 → 청크 디스포즈에도 보존). functest: 램프 5기 45메시가 지오메트리 9개만 공유, 비공유 0.
### 2) 시간대 / 날씨 실시간 토글
- **시간대** `자동 · 낮 · 노을 · 밤` — 스카이돔 텍스처/강도/틴트, 태양 방향·색·강도, 환경맵(alpine/coast/city), 안개 색·밀도, 가로등 글로우, 전조등 빔·스포트·스프라이트·브레이크 글로우(`lightK`)를 함께 전환. `자동`은 기존 바이옴 기본값 그대로(회귀 화면 동일).
- **날씨** `자동 · 맑음 · 눈보라 · 비` — 눈 파티클(속도·바람·굵기)·비 파티클(신규 1300방울 스트리크 시스템)·도로 `uWet` 반사·안개 배율·전조등 ON(비/눈보라) 연동.
- **UI**: 우상단 `🌤 자동 · 자동` 컴팩트 필 → 드롭다운 패널의 시간대/날씨/라디오 칩 + 볼륨 슬라이더. **오토모드에서는 버튼·패널이 자동으로 숨겨짐**(`body.auto-mode`). 단축키 `N` 시간대 · `B` 날씨 · `L` 라디오.
### 3) 드라이브 라디오 (외부 음원 0, Web Audio 내장 신스)
- `OFF · Lo-Fi(BPM 76) · 시티팝(BPM 104) · 신스웨이브(BPM 112)` — 각 채널은 4마디(64스텝) 패턴을 오실레이터/노이즈로 실시간 합성(로파이 전자피아노 코드·붐뱁 킥/스네어·사인 베이스, 시티팝 7th 코드 스탭·펑키 옥타브 베이스·아르페지오 리드, 신스웨이브 16분 펄스 베이스·디튠 패드·업다운 아르프).
- 라디오 전용 버스 게인 → 다이내믹 컴프레서 → 마스터(엔진 사운드와 독립 믹스, `M` 음소거 시 마스터 게인 0으로 함께 음소거). 볼륨 슬라이더(0~100%). functest: 3채널 모두 노트 스케줄, 피크 0.001~1.0(클리핑 0), 볼륨 비례, OFF 시 버스 0·타이머 해제.
### 4) 개러지 차종 선택 — **46종** (중복 차체 0, 전부 상업용 무료 라이선스)
- **실사 고퀄 13종**: 911 Carrera GTS + vinish.dev Realistic Cars 12종(CC BY 4.0 — 스포츠 세단·이그제큐티브 세단·럭셔리 SUV·핫 해치백·럭셔리 리무진·박시 오프로더·리어엔진 스포츠 쿠페·그랜드 투어러·V8 머슬 쿠페·레트로 시티카·일렉트릭 패스트백·미드엔진 슈퍼카, 74k~115k tris, 실내 풀 모델).
- **CC0 저폴리 클린 33종**: Kenney Car Kit 3.1 18종(구급차·배달 밴·소방차·청소 트럭·트랙터·트럭·밴·택시·폴리스·레이스·해치백·SUV 등), rgsdev Free Low Poly Vehicles Pack 13종(FBX→GLB 변환: 버스·리무진·몬스터 트럭·머슬·픽업·스포츠·세단·SUV·밴·트럭·구급·소방·해치백), RedCar 1종, 블루 지프 1종.
- **차종별 물리·카메라**: 가속·최고속·조향 응답·횡그립·롤(기울기) 배율을 차종별로 적용(예: 슈퍼카 0~2초 73 km/h·최고 280 km/h, 911 62/259, SUV 48/233·롤 1.45배, 시티카 44/187, 버스 최고 161 km/h·롤 1.55배). 1인칭 운전석·보닛 시점과 룸미러 앵커는 차체 높이·길이·스티어링 휠 노드에서 자동 산출(실내가 있는 vinish 차량은 실제 스티어링 휠이 함께 회전).
- **개러지 UI**: 패널 최상단 `차종 선택 VEHICLE — 46 CARS` + 카테고리 필터 `전체 / 스포츠·슈퍼 / 세단 / SUV·픽업 / 해치·클래식 / 특수·트럭` + 46개 칩 + 선택 차량 스펙 요약. 선택값은 `localStorage: snowdrift3d.garage.car`로 저장되어 리로드 후에도 유지.
- **지연 로딩**: 911(내장) + 번들에 이미 있던 vinish 4종(트래픽용) 외 **41개 GLB는 `assets/cars/`에서 개러지 선택 시점에만 fetch**(초기 `loadedCars: 0` → 첫 선택 시 로드). `gltfpack -cc -km -kn` meshopt 압축, 41개 합계 8.66 MB.
- **도색·적용**: 신규 4종 포함 모든 vinish 차량에 클리어코트 도색 8색·캘리퍼·휠·틴팅·DRL·번호판·서스펜션·캠버·앰비언트 적용. Kenney(단일 컬러맵 아틀라스) 계열은 도색을 아틀라스 틴트로 적용. 911 복귀 시 엔진 커버·리어 그릴·GT3 윙·엠블럼 3곳·7단 PDK 복원.

## 폴더 구조

```
games/snow-drift-3d/
├─ index.html            HUD · 내비게이션(오토) · 수동 터치 조작(스티어링 휠/페달/P·R·D/EXIT) · 개러지 패널 · 도보 UI
├─ src/
│  ├─ config.js          청크/바이옴 표, 바이옴별 하늘·조명·안개, 개러지 13종 옵션 표, 7단 기어비, 목적지
│  ├─ main.js            게임 루프, 오토 AI(NORMAL ACC / SPORT 추월), 7단 PDK, 4종 카메라, 하차/탑승,
│  │                     바이옴 대기 전환(HDRI·안개·빛 보간), 미니맵, 파티클, 반사 패스, HUD, 입력
│  ├─ world.js           10.9 km 트랙(청크 스트리밍 로딩/언로딩), 5개 바이옴 지형·소품, 터널 아치·터널 포털,
│  │                     해안 바다 셰이더·야자, 도심 빌딩·네온, 휴게소 주차장·목조 쉼터·전망대, PBR 재질·반사 셰이더
│  ├─ car.js             플레이어 911 GTS GLB(로고 제거) · 골드 알파인 엠블럼 3곳 · 곡면 LED 테일램프 · 엔진 커버 슬랫 · 방향지시등 ·
│  │                     3D 스티어링 휠 피벗 · 디지털 클러스터 · 실내 앰비언트 · 번호판 · 윙 3종 · 개러지 반영 ·
│  │                     vinish.dev 실사형 트래픽 GLB · Cesium 트럭 · 룸미러 RT 소재
│  ├─ billing.js         지갑·저장(snowdrift3d.save.v1: 코인·다이아·보유 차량/파츠·스탬프·직업·부동산 ownedProperties/home)·mock Play Billing 어댑터
│  ├─ properties.js      V3.6 부동산 76채 정의(7 템플릿×바이옴/층수/차고/가격)·외관 빌더·청크 스트리밍·콜라이더·3D 실내 빌더
│  ├─ npc.js             역할 NPC 28명(기존 23 + 부동산 중개인 5) — 공유 지오메트리, 말풍선, 선택지
│  ├─ shopdata.js        46 차종·튜닝 파츠·프리미엄 팩·직업 12종·스타터 차량 표
│  ├─ audio.js           Web Audio 합성(엔진·빙판·바람·슬립) + 라디오 로우패스(차 밖 먹먹) + 사이렌 + 하이패스/셔터 + 발소리·바람 + PDK 변속음/다운시프트 레브매칭/팝콘 + 터널 컨볼버·딜레이 리버브
│  ├─ assets.js          로컬 에셋 로더(플레이어 GLB, vinish 실사 차량 4종·Cesium 트럭, Poly Haven gltf 소품·랜턴 헤드·텍스처·HDRI, 엠블럼)
│  ├─ textures.js        절차 캔버스 텍스처(눈/노면/가드레일/표지판/창문/네온/야자/번호판/파우더 아틀라스/하늘)
│  └─ post.js            HDR 씬 타깃 → 모션블러 + ACES + 그레이딩 + 비네트
├─ assets/               로컬 번들 (출처·라이선스는 ASSETS_LICENSE.md)
│  ├─ player_car.glb (CC BY 4.0, de-branded) · traffic_truck.glb (Apache-2.0)
│  ├─ emblem_gold_alpine.png / _m.png  (오리지널 골드 알파인 방패 — 알파 컷아웃 + 메탈 마스크)
│  ├─ traffic/car_{sedan,sport,suv,hatch}.glb (vinish.dev Realistic Cars, CC BY 4.0 — 91~110k tris, V3.2 meshopt 압축 0.97~1.08 MB/대)
│  ├─ ph/street_lamp · picnic_table · bench · road_barrier (.glb — Poly Haven CC0, V3.2 meshopt 단일 GLB)
│  ├─ tex/{tunnel_concrete,shelter_wood,coast_rock,asphalt}_{diff,nor_gl}.jpg (Poly Haven CC0)
│  ├─ hdri/{alpine_sunset,coast_sunset,city_night}.hdr (Poly Haven CC0, V3.2 512×256 RLE)
│  └─ fir_sprig_*.webp · tree_bark.jpg (Poly Haven CC0) · emblem_gold_alpine.webp
├─ vendor/               three.module.js r170(공식 min 빌드), GLTFLoader, BufferGeometryUtils, meshopt_decoder, RGBELoader (전부 MIT)
├─ emblems/              원본 엠블럼 시안 3종(선택: emblem_1_gold_alpine.png)
├─ shots/                검수 스크린샷 (V1/V2 + V3 + V3.1)
└─ tools/                functest.py(197 체크) · capture_v36.py · capture_v35.py · capture_v34.py · capture_v33.py · capture_v32.py · capture_v31.py · capture.py · optimize_assets_v32.py · prep_emblem.py · prep_v3_assets.py · prep_player_car.py · prep_tree_textures.py · optimize_assets.py
```

## V3.2 패치 (코드버그 5 · 육안 티 5 · 용량 압축)

### A. 소스코드 버그 5건
1. **번호판 `<input>` 단축키 가드** — `keydown`/`keyup` 리스너 상단 `isTextEntry(e)` (INPUT/TEXTAREA/contentEditable) 조기 반환. 인풋 포커스 중 `P·R·E·G·C·F·T·Z·X·V·D·1·2·3`를 눌러도 기어·하차·개러지·카메라·FX·방향지시등이 전혀 바뀌지 않고 텍스트만 입력됨(실제 키보드 타이핑 검증).
2. **전나무 밑둥 공중 부양** — `buildFirs()`에 지형 메쉬와 동일한 `gentle`(알파인 0 / 휴게소 1)을 전달하고 `y = terrainHeight(s,d,gentle) − 0.25`로 25 cm 지면 아래에 박음. `world.firAudit` 실측 4,923그루 중 뜬 나무 0그루(최대 diff −0.25 m), 휴게소 주변 187그루 정상.
3. **`KeyD` 충돌·중복 리스너 제거** — `D`는 우회전 전용(기어 변속 없음), 기어는 `P`/`R`/`V`(D) + `1`/`2`/`3` 명시 키. 죽은 주석·1641행 중복 keydown 삭제, `index.html` 힌트 동기화.
4. **청크 `disposeChunk()` GPU 누수 보강** — `SHARED_TEX` Set으로 공유 월드 텍스처 보호, `userData.temp` 재질의 `map·emissiveMap·normalMap·roughnessMap·metalnessMap·aoMap·alphaMap` 등 전 슬롯 안전 dispose. 추가로 청크별로 만들어지던 도형이 전역 `SHARED_GEO`에 남던 누수(도심 가로등·마킹 박스·터널 램프·휴게소 스트라이프·알파인 포스트·야자 줄기)와 Points 지오메트리 누수를 제거하고, 소품·랜턴 자산 지오메트리는 반대로 공유 보호. 3바퀴 스트리밍 검증: 미공유 지오메트리 100 % 1회 dispose, `renderer.info.memory` textures/geometries 증가 0.
5. **모바일 멀티터치 페달** — `bindHold()`에 `setPointerCapture(e.pointerId)` + `pointerup`/`pointercancel`/`lostpointercapture`에서만 해제(`pointerleave` 오해제 제거), `pointerId`별 분리로 핸들+페달 동시 조작에도 가속 유지.

### B. 육안 결함 5건 + 압축
1. **해안·도심 차선/횡단보도/인도** — 해안: 노란 중앙 점선(9 m 간격 3.4 m 대시) + 흰 실선 엣지(±5.75) + 갓길선(±6.78). 도심: 흰 점선 차선(±1.8) + 이중 황색 중앙선 + 실선 엣지/갓길선 + **128 m 간격 제브라 횡단보도**(11바)+정지선. 도심 인도는 절차적 **보도블럭(파버) 텍스처**(256², 4×4 엇갈림 블록+줄눈). 흰 눈 타이어 자국은 설산/휴게소만, 해안/도심은 아주 은은한 어두운 젖은 자국(불투명 ≤0.16), 터널은 끔 — 바이옴 경계에서 기존 자국 자동 초기화.
2. **911 후면 엔진 틈 완전 마감** — 리어 데크 트레이(z 1.51~1.95, y 0.73~0.95) 위에 **수직 블랙 메쉬 그릴 패널 + 경사 메쉬 그릴 데크 + 프레임 레일 + 하부 배플 + 측면/전면 벽** (`car.rearGrille`, 9메시, 헥스 메쉬 텍스처). 4개 카메라 각도 레이캐스트로 내부 파란/은색 섀시 부품 노출 0.
3. **상가 간판 4종·야자 잎 볼륨** — `makeRetailTexture` 변형 2→4종(간판 세트·어닝 색·셔터 확률·점등 비율·간판 높이 차별화, 4종 모두 다른 이미지)으로 `24 MART`·`치킨`·`HOTEL` 기계적 반복 완화. 야자 잎 카드 128×256→**256×512** 로 다시 그려 두 겹(40+46잎/측) 두툼한 테이퍼 잎이 겹쳐 빗살 느낌 제거(불투명 커버리지 0.621), 야자당 잎 9→**12장**(4단 드룹).
4. **트래픽 GLB `meshopt` 압축** — `tools/optimize_assets_v32.py`: gltfpack 1.3 `-cc -km -kn -si 0.85 -se 0.01`로 트래픽 4종(16.25 → 4.03 MB, 91~110k tris 유지, 재질/노드 이름 보존), 트럭(1.33 → 0.67 MB), Poly Haven 소품 4종 `.gltf+.bin+텍스처` → meshopt `.glb`(1.86 → 0.86 MB), HDRI 1024×512 → 512×256(3.89 → 1.27 MB), 전나무 카드·엠블럼 WebP q88(1.13 → 0.42 MB), `three.module.js` → 공식 r170 min 빌드(1.28 → 0.68 MB). **dist 26.70 MB → 9.63 MB (−63.9 %)**.
5. **전조등 빔·후면 레드 글로우 낮/밤 곡선** — 바이옴별 `LIGHT_ENV`(알파인 0.16 · 휴게소 0.20 · 해안 노을 0.48 · 도심 밤 0.92 · 터널 1.0)으로 빔 콘 불투명(0.10+0.90k), 렌즈 스프라이트(0.28+0.57k), 스포트라이트(75·(0.14+0.86k)), 브레이크 포인트라이트 바닥 레드 글로우(14·(0.12+0.88k))를 연속 조절. 밝은 낮 알파인 빔 0.244·스포트 20.8·레드 3.8, 도심 밤 빔 0.928·스포트 69.8·레드 13.2.

## V3.1 패치 (버그·퀄리티 6곳 완전 수정)

1. **휴게소 재설계 + 실제 충돌 + 가로등 기둥 수정**
   - 주차 구역(apron, `parkS0+8…+104`: 수직 주차선 + 정적 주차 차량 3대)과 휴식 구역(`parkS0+108…+171`: 높이 0.13 m 목재 데크 + 목조 쉼터 + 피크닉 테이블 3 + 벤치 3)을 s축으로 분리.
   - 트랙 좌표 AABB 충돌 시스템(`world.colliders` / `world.collide()`, 청크 로드·디스포즈와 함께 등록/해제): 테이블·쉼터·벤치·가로등·전나무·정적 주차 차량 **20개 콜라이더**(휴게소 로드 청크 기준). 차량은 감속·반발(스파크·셰이크·`충돌!` 토스트), 보행자는 통과 불가.
   - 전나무: apron 우측 반경은 `lat ≥ 34 m` 밖으로 밀어냄(실측 최소 35.4 m), `firMinParkDist` 기록.
   - **가로등 기둥 버그 원인**: Poly Haven `Street Lamp 02`는 *벽걸이 브래킷 랜턴*(기둥 없음, z 0~0.81 m 벽 브래킷)인데 V3가 전체를 6.4 m로 확대해 랜턴만 공중에 뜸. → 랜턴 헤드만(삼각형 z>0.30·y>0.15, 정점 압축) 추출해 베이스 기준 재정렬(`assets.lantern`, 높이 1.05 m)하고, 캐스트 아이언 기둥(기단 r 0.44/0.30·h 0.55, 플린스, 칼라 2개, 테이퍼 샤프트 h 3.55, 랜턴 좌석 y 4.64) 위에 장착(`makeStreetLamp`, 총고 6.41 m) + 웜 글로우 스프라이트.
2. **네온 도심 빌딩 외관 재설계**: 커튼월 타일 8bay×6층(32 m×21.6 m) × 4종, **알베도/에미시브 분리 텍스처**(켜진 창만 발광), 점등률 실측 22.9·29.2·31.3·33.3 %, 따뜻한 백열/차가운 형광 혼합·블라인드·가구 실루엣·어두운 층, 층간 콘크리트 슬래브 + 스팬드럴 밴드, 1층 상가 쇼윈도/간판 podium(2종: 카페·24 MART·NOODLE·약국 / BAKERY·치킨·HOTEL·편의점, 셔터 닫힌 점포·점포별 밝기 변화), 고층 계단형 셋백, 옥상 설비실+안테나+**빨간 항공장애등 점멸**(`mats.aviationMat`, sin 3.4 Hz). 세로 네온 간판 1.9×6.4 m + 가로 상가 간판 4.4×1.32 m, 어두운 백킹 박스(0.13 m 뒤)로 읽히는 그래픽.
3. **1인칭 클러스터·룸미러**: 클러스터 512×160을 3행 그리드로 재배치해 **겹침 0**(텍스트 박스 교차 0 검증) — 1행 `MANUAL · 알파인`(중앙 14px), 2행 큰 속도 `58`+`km/h`(40px), 3행 기어 `D4`(우측) + 22분할 RPM 바. 핸들 림·대시 브로우에 가려지던 상·하단을 핸들 개구부 안(캔버스 y 60~142)으로 이동. `하차 EXIT` 대비 강화(흰색 900, 불투명 0.62, 활성 시 주황 테두리). 룸미러: **실제 후방 카메라 렌더타깃 320×96**(HIGH/MED, cockpit 모드, `renderMirror()`, 후방 추격 차량·뒷길 반사) → LOW에서는 어두운 글래스 틴트 그라데이션으로 폴백, 프레임/림/틴트 코트 추가.
4. **트래픽 교체**: Kenney Car Kit 로우폴리 블록 SUV 6종 제거 → **vinish.dev "Free Realistic Car 3D Models" CC BY 4.0** 4종(Executive Sedan 107k / Sport Sedan 110k / Luxury SUV 129k / Hot Hatchback 112k tris)으로 교체(도합 14.6 MB). 저채도 도색 8색(펄 화이트·실버·그래파이트·다크 네이비·버건디·차콜·샌드·스틸 블루), 클리어코트 1.0, 어두운 프라이버시 글래스(opacity 0.72), 다크 알로이, 타이어 톤 다운. 활동 트래픽 8대(풀 10종: sedan/suv/hatch/sport/truck).
5. **반사 밸런스·터널·911 후면**: 젖은 노면 마스크 `smoothstep(0.50,0.86)`(uWet=1, 웅덩이 커버리지 37.3 % — 기존 ~100 %), 반사 계수 `0.13+0.78·fresnel⁴`, 노멀 기반 미세 리플(3탭), 웅덩이 roughness 0.11 / 아스팔트 0.58, envMapIntensity 0.5, 노멀 스케일 1.05. 터널: 점선 차선 2열(9 m 간격 3.1 m 대시), 실선 엣지 4열(±5.5/±6.78), 벽면 앰버 데리네이터 11 m 간격(296개), 진행 방향을 향한 **비상구 EXIT 표지판** 84 m 간격(녹색 발광 텍스처, 20개). 911: 리어 글래스 아래 엔진 베이에 **카본 엔진 커버 + 인테이크 슬랫 9겹**(`engineCover`, 14메시, x ±0.54·y 0.84~1.01·z 0.99~1.50) — 위에서 내려다보는 레이캐스트 최상단이 커버로 닫힘.
6. **방향지시등**: 수동 `Z`(좌)·`X`(우) 토글, 오토 `SPORT` 추월/차선 변경 시 해당 방향 자동 점멸(1.9 s), 9.2 Hz 사인 점멸 — 리어 LED 테일바 바깥쪽 앰버 렌즈 2개(`blinkerMats`/`setBlinkers`). HUD 힌트에 `Z / X 방향지시등` 추가.

## V3 기능 (전부 실제 구현)

### 1) 10.9 km 멀티 바이옴 순환 맵 — 청크 스트리밍
- 순환 루프 **10,887 m**, 27청크(≈403 m) 중 플레이어 주변 `[-1, +3]` 청크만 빌드하고 벗어나면 지오메트리를 즉시 `dispose` (메모리·60fps 유지).
- 바이옴: `0 알파인(청크 0–5)` · `1 휴게소(6–9)` · `2 터널(10–13)` · `3 해안(14–20)` · `4 네온도심(21–26)`. 경계에서 하늘(HDRI)·안개·태양광·환경광·노면 젖음·강설이 부드럽게 보간됩니다.
- **알파인**: 적설 전나무 알파 브런치(청크별 InstancedMesh), 가드레일·포스트, 고속도로 표지판, 원경 산맥, 젖은 얼음 평면 반사.
- **휴게소**: 주차 구역(아스팔트 apron, **차로 진입 가능** — `latLimits` 확장), 목조 쉼터(지붕·기둥·벤치), Poly Haven 피크닉 테이블·벤치 소품, 정적 주차 차량, 전망대 데크·난간, 휴게소 표지판. (V3.1: 주차 A구역 / 목재 데크 휴식 B구역 분리, 전 품목 충돌, 캐스트 아이언 가로등 기둥)
- **터널**: 콘크리트 아치 셸(1.6 km), 천장 조명 2열(22 m 간격 InstancedMesh) + 차량 추종 실내등, 양쪽 터널 포털(아치 구멍 ExtrudeGeometry), 산악 외피. 진입 시 Web Audio 컨볼버+딜레이 리버브 자동 페이드. (V3.1: 차선 점선·엣지 실선·벽면 데리네이터·비상구 표지판)
- **해안**: 바다 셰이더(평면 반사 텍스처 + 스웰 노멀 + 태양 글린트 + 파도 능선), 콘크리트 방파제 + 강철 레일, 야자수(인스턴스 잎 카드), 회색 암벽, 노을 HDRI.
- **도심**: 젖은 아스팔트(평면 반사 + 웅덩이 마스크), 커튼월 빌딩(4종 파사드, 상가 podium, 옥상 설비·항공장애등), 네온 간판(세로 5종·가로 7종), 가로등(인스턴스+글로우 포인트) + 캐스트 아이언 포스트 가로등, 보랏빛 야경.

### 2) 오토모드 / 수동 모드
- **AUTO ON**: 스티어링 휠·페달·기어·니트로·속도 클러스터 등 수동 UI를 모두 숨기고 **내비게이션(미니맵·남은 거리·목적지 칩 5개·`NORMAL`/`SPORT`·현재 구간)** 만 표시.
  - `NORMAL`: 차선 중앙 유지 + 앞차 안전거리(ACC) + 2,500–3,500 rpm 저RPM 부드러운 변속, 크루즈 ≈108 km/h.
  - `SPORT`: ≈194 km/h 크루즈, 앞차/옆차 감지 후 빈 차선으로 **추월·차선 변경** (핸들 연동 회전), 7,000 rpm+ 고RPM 변속·킥다운, 브레이크 시 다운시프트 레브매칭.
  - 목적지 도착 시 토스트 후 다음 바이옴으로 자동 투어, 미니맵에 목적지·교통·플레이어 표시.
- **수동**: 화면 스티어링 휠 드래그 회전 + GAS/BRAKE 페달 + `P/R/D` 기어 + NITRO + `EXIT`, 키보드 `W A S D / 방향키`, `P R D`, `C` 시점, `G` 개러지, `E` 하차/탑승, `T` 오토, `Space` 니트로, `F` FX, `Z`/`X` 좌/우 방향지시등.

### 3) 하차 / 탑승
- `P` 기어 + 정차(|speed|<0.25) 일 때만 `하차 EXIT` 활성화 → 눈높이 **1.65 m** 1인칭 도보(모바일 가상 조이스틱 + 화면 드래그 시점, PC `WASD` + 드래그). 바이옴별 보행 가능 범위·지면 높이(아스팔트·적설 지형·터널·해안·도심 보도) 자동 적용.
- 차량 5 m 이내로 다가가면 `탑승 ENTER` 활성화 → 운전 복귀.

### 4) 4종 카메라 + 1인칭 운전석
- `추격 / 운전석(cockpit) / 보닛 / 시네마틱(궤도)` 순환 (`C` 키·버튼). cockpit/hood는 근평면 0.06 m·유리 투과 조정.
- **운전석**: GLB 실내 대시보드·A필러·룸미러·시계 + **디지털 클러스터**(속도·기어·RPM 바·모드·구간) + 실내 앰비언트 라이트(4색) + **3D 스티어링 휠**(GLB 스티어링 메시를 허브 중심 피벗으로 분리, 조향각 연동 회전·복원 — 오토 추월/차선 변경에서도 회전).

### 5) 7단 PDK 변속 · 다층 사운드
- 기어비 7단(`rpm = speed/top × GAIN[g]`), `NORMAL`(~3,400 rpm)·`SPORT`(7,000 rpm+ / 킥다운)·수동(스로틀 연동) 변속 프로파일.
- 변속 순간 **토크 컷 0.085–0.155 s**(엔진 매핑별) + **카메라 피치 킥** + 퍼포먼스 쉬프트/오버런 팝 사운드, 다운시프트 레브매칭 블립.
- 배기 모드: 순정(조용) / 스포츠(팝콘) / 트랙(고음 + **백파이어 불꽃 파티클** — 변속·스로틀 리프트 시 배기구에서 방출).
- 터널 Web Audio 컨볼버(노이즈 임펄스 1.5 s) + 피드백 딜레이로 실내외 반향 자동 전환.

### 6) 풀 스펙 개러지 튜닝 13종 (`개러지`, 전부 실제 반영 · `localStorage: snowdrift3d.garage`)
| # | 항목 | 옵션 | 실제 반영 |
|---|---|---|---|
| 1 | 차체 도색 8종 | 카민 레드·초크 그레이·마이애미 블루·파이썬 그린·GT 실버·제트 블랙·레이싱 옐로우·다크 포레스트 그린 | 클리어코트 PBR 색 |
| 2 | 브레이크 캘리퍼 4종 | 레드·옐로우·블랙·실버 | 캘리퍼 메시 재질 색 |
| 3 | 휠 컬러 3종 | 실버·사틴 블랙·골드 브론즈 | 림 재질 색·금속도·거칠기 |
| 4 | 리어 윙 3종 | GT3 카본 윙·순정 덕테일·윙리스 | 3D 메시 교체(윙 그룹 ↔ 덕테일 메시) |
| 5 | 유리 틴팅 3단 | 투명·미디엄·다크 | 글래스 투과율(운전석 시야 보정) |
| 6 | 전조등 DRL 2종 | 퓨어 화이트·GT 옐로우 | 램프 emissive·스포트라이트·빔·글로우 색 |
| 7 | 커스텀 번호판 | 직접 입력(최대 12자) | 실시간 캔버스 텍스처 → 후면 번호판 |
| 8 | 차고(서스펜션) 3단 | 순정·로워링(−40 mm)·스노우 리프트(+58 mm) | 차체 높이(바퀴는 접지 유지) |
| 9 | 캠버 2단 | 순정·드리프트 스탠스 | 바퀴 기울기(±8°) |
| 10 | 배기 모드 3단 | 순정·스포츠(팝콘)·트랙(고음+백파이어 불꽃) | 사운드 톤·팝·불꽃 파티클 |
| 11 | 엔진 맵핑 3단 | 순정(72 m/s)·Stage 1(79)·Stage 2(86) | 가속 토크 곡선·최고속·변속 컷(0.085/0.105/0.130 s) |
| 12 | 타이어 2종 | 스노우 그립·드리프트 슬립 | 횡그립·최대 횡속도·드리프트 앵글·슬립 |
| 13 | 실내 앰비언트 4종 | 레드·아이스 블루·골드·화이트 | 실내 포인트라이트·도어/풋웰 스트립·클러스터 액센트 |

### 7) 오리지널 골드 알파인 엠블럼 3곳 + V2 테일램프 버그 수정
- `emblems/emblem_1_gold_alpine.png`의 어두운 배경을 테두리 플러드필로 알파 마스킹(`tools/prep_emblem.py`) → `assets/emblem_gold_alpine.png`(RGBA 512) + 메탈 마스크 `emblem_gold_alpine_m.png`.
- PBR 메탈릭(alphaTest 컷아웃, metalnessMap, roughness 0.28, env 반사): ① 전면 보닛 노즈(레이캐스트로 후드 표면·법선에 밀착) ② 후면 테일게이트 중앙(램프 스트립과 번호판 사이) ③ 1인칭 3D 핸들 허브(스티어링 피벗에 부착 → 핸들과 함께 회전).
- **테일램프 수정**: 직선 박스가 차체 모서리 밖으로 돌출되던 문제를 없애고, 후면 차체 표면을 x 방향으로 레이캐스트해 **차체 곡면을 따라 감싸는 LED 바**(좌/우 + 센터 스트립)로 교체 — 하우징 안쪽에 밀착(검증: 최대 |x| 0.74, 표면 이탈 최대 0.033 m, 모서리 감김 z=1.78).

### 8) 추가 상업용 무료 오픈소스 (전부 CC0 / CC BY 4.0 — `ASSETS_LICENSE.md`에 출처 기록)
- vinish.dev **Realistic Cars (CC BY 4.0)** 4종: Executive Sedan·Sport Sedan·Luxury SUV·Hot Hatchback → 트래픽 8대 + 정적 주차 차량.
- Poly Haven CC0 모델: 가로등(`street_lamp_02` — 랜턴 헤드만 추출해 자체 제작 기둥에 장착), 피크닉 테이블, 벤치, 콘크리트 방벽.
- Poly Haven CC0 PBR 텍스처: 터널 콘크리트(`concrete_wall_004`), 쉼터 목재(`weathered_planks`), 해안 암벽(`rock_face`, 회색 암석으로 색 보정), 아스팔트(`asphalt_04`).
- Poly Haven CC0 HDRI(1k): `kloppenheim_06_puresky`(알파인·휴게소), `belfast_sunset_puresky`(해안), `rooftop_night`(도심) → 하늘 돔 블렌딩 + PMREM 환경맵.

### 9) 비주얼 FX 12종 & 품질 프리셋 (V2 계승)
- `FX 12/12` 토글(noise·normal·texture·pbr·hdri·shadow·reflection·sss·particles·volumetric·motionblur·grade), `HIGH/MED/LOW`(DPR·반사 해상도·그림자 맵·파티클/강설 수).

## 검수 결과 (최종 `tools/functest.py` — V3.4)
- **CHECKS 169/169 통과** (V3 79 + V3.1 22 + V3.2 14 + V3.3 19 + V3.4 14 + V3.5 21), 콘솔 `errors: []`, `warnings: []`.
- V3.5에서 기존 테스트에 가한 호환 수정 3건: ①V3.x 회귀 구간은 스타터 차 부팅과 충돌하지 않도록 `selectCar('911')`로 911을 장착하고 `debugGrantAll()`로 전 파츠를 보유한 뒤 기존 검증을 그대로 수행, ②V3.3 지연 로딩 체크는 부팅 시 스타터 차 1대가 로드되므로 `loadsAfter == 41 + before`로 계산, ③V3.2 메모리 안정성 체크는 도심 직업 건물로 청크 지오메트리가 늘어난 만큼 워밍업 2랩 후 측정.
- V3.4 신규 검증(14): `selectCar` 레이스 가드 2건(2중첩·지연 vs 911·3연속), `disposeCarRig` 2건(911 리그·지연 GLB 리그: 자체 자원 전량 dispose·공유 자산 dispose 0·911 재빌드 유효), LRU 2건(상한 8·축출 38회 / 재사용 갱신·장착 차종 보호·축출 차종 재로딩), GT3 윙 엔드플레이트 두께 14 mm·스위프 0.072 m, 라디오 첫 탭 init 1건 + `visibilitychange` 타이머 정지/복귀 1건, 핸들 1:1·중앙 가드·속도 비례 스프링 3건, EXIT 원터치·주행 중 토스트 2건.
- V3.3 신규 검증(19): 랜턴 X/Z/Y 정렬(전 램프)·가로등 공유 지오메트리 9종, 후면 그릴 곡면 밀착(편차 0·단차 0.015 m·꼬리 돌출 0·4각도 내부 노출 0), 시간대(낮/노을/밤→태양·안개·환경맵·라디오 UI), 날씨(비/눈보라/맑음→파티클·uWet·안개·풍속), env 칩 UI 4+4+4+볼륨·오토모드 숨김, 라디오 3채널 노트 스케줄·피크 클리핑 0·볼륨·M 음소거 연동, 차종 46종 고유성·지연 로딩(초기 0→41)·전 46종 전환 무오류·카테고리 필터·911 복원, 가속/최고속/롤/조향 물리 차이·차종별 카메라 리그, localStorage 리로드 유지.
- V3.2 검증(14): 번호판 인풋 가드, 전나무 지면 밀착, KeyD 우회전 전용·기어키, disposeChunk 텍스처 정리, 스트리밍 메모리 평탄, 페달 pointer 캡처, 해안/도심 차선·횡단보도, 상가 4종·야자, 타이어 자국 분기, 후면 그릴 노출 0, 조명 곡선, 트래픽 GLB meshopt, 초기 번들 ≤10.5 MB(실측 9.72 MB)·dist ≤25 MB(실측 18.38 MB).
- V3.2 신규 검증(14): 번호판 인풋 가드(합성 14키 + 실제 타자) 및 blur 후 단축키 복귀, 전나무 4,923그루 지면 밀착(뜬 나무 0·gentle 일치), KeyD 우회전 전용·기어키 P/R/V/1/2/3·힌트, disposeChunk 임시 텍스처 6/6+공유 보존+재질·지오메트리 dispose, 3바퀴 스트리밍 지오메트리 누수 0·메모리 평탄, 페달 pointerId 캡처(leave 무시·타이핑 중 유지·pointercancel 해제), 해안/도심 차선·횡단보도 2343바·보도블럭, 상가 4종·야자 12잎(커버리지 0.621), 바이옴 타이어 자국 분기, 911 후면 그릴 4각도 노출 0, 낮/노을/밤·터널 조명 곡선, 트래픽 GLB meshopt(4대 4.12 MB·EXT_meshopt_compression), dist ≤10.5 MB(실측 9.63 MB).
- V3.1 검증 기록: **101/101 통과** (V3 79 + V3.1 22), 콘솔 `errors: []`, `warnings: []`.
- V3.1 신규 검증: 휴게소 콜라이더 6종(테이블·쉼터·벤치·가로등·전나무·주차차량), 가로등 기둥 접지·랜턴 상단(y≥4.4 m)·기둥 최고 ≥4.3 m, 전나무 이격 ≥30 m(실측 35.4 m), 차량→테이블 차단·스파크/셰이크, 차량→쉼터 차단, 보행자→테이블 차단, 파사드 점등률 20~35 %·알베도/에미시브 분리·podium==building·roof/aviation/signs, 항공등 점멸 색 변화, 클러스터 텍스트 박스 겹침 0·4행, EXIT 버튼 대비, 룸미러 RT(HIGH)→gradient(LOW), 트래픽 8대·유형·≥80k tris·저채도(≤0.25)·클리어코트·틴팅, 웅덩이 커버리지 37.3 %·아스팔트 roughness 0.58, 터널 점선/실선/데리네이터/비상구(정면 향함·텍스처), 911 엔진 커버 14메시 좌표, 수동 Z 점멸·우측 꺼짐·토글 오프, 오토 SPORT 차선변경 점멸.

## V3 검수 당시 기록 (`tools/functest.py` V3)
- **CHECKS 79/79 통과**, 콘솔 `errors: []`, `warnings: []`.
- 주요 검증: 10,887 m·27청크 스트리밍/디스포즈, 차량 GLB/휠 4개, 엠블럼 3곳 좌표(후드·테일게이트·핸들 피벗), 곡면 테일램프 밀착(최대 |x| 0.74·갭 0.033 m·모서리 감김 z 1.78), 수동 가속·7단 도달·변속 컷 0.085 s·캠 킥·브레이크등, 스티어링 휠 드래그·3D 핸들 회전, AUTO UI 숨김/내비 5칩, NORMAL ACC(차선 중앙·감속), SPORT 추월(차선 변경·핸들 회전·194 km/h·SPORT 프로파일 변속), 다운시프트 레브매칭 로그, 4종 카메라 거리·근평면·유리 투과, 5개 바이옴 판정·터널 반향·터널등, 청크 콘텐츠(전나무 인스턴싱·터널 셸·바다 셰이더·야자·네온·휴게소), 주차장 진입(lat>8), 개러지 13종 반영+localStorage, Stage2 컷 0.13 s·최고 284 km/h·트랙 백파이어 114파티클·드리프트 타이어 횡슬립 증가, P 정차 하차→1.65 m 보행→WASD/드래그→근접 탑승→E 키 토글, FX 12↔0, 품질 3단, 모바일 390px 내비 레이아웃.

## V3.4 검수 스크린샷 (`shots/`, `tools/capture_v34.py`)
| 파일 | 내용 |
|---|---|
| `v34_rear_closeup.png` | 911 후면 클로즈업 — GT3 윙 엔드플레이트 슬림(14 mm)·베벨·스위프드 실루엣 |
| `v34_car_switch_check.png` | `limo`→`offroader`→`supercar` 3중첩 전환 결과 마지막 선택(미드엔진 슈퍼카)만 장착 + 개러지 칩 하이라이트 |

## V3.3 검수 스크린샷 (`shots/`, `tools/capture_v33.py`)
| 파일 | 내용 |
|---|---|
| `v33_walk_traffic.png` | 도보 — 가로등 랜턴이 기둥 위 중심에 정렬, 노란 911 후면 실루엣 매끈 |
| `v33_rear_closeup.png` | 911 후면 클로즈업 — 곡면 메시 그릴이 리어 데크 라인에 밀착(틈·돌출 0) |
| `v33_night_rain.png` | 밤 + 비 도심 — 네온·젖은 노면 반사·빗방울 파티클, HUD `🌧️ 밤 · 비` |
| `v33_radio_ui.png` | 시간대/날씨/라디오 컴팩트 패널(노을·맑음 + 시티팝 70% 볼륨) |
| `v33_car_switch_suv.png` | 럭셔리 SUV 탑승 + 개러지 `SUV·픽업` 필터·차종 선택 UI |
| `v33_garage_car_list.png` | 개러지 차종 목록 46종 + 6개 카테고리 필터 한눈 보기 |

## V3.2 검수 스크린샷 (`shots/`, `tools/capture_v32.py`)
| 파일 | 내용 |
|---|---|
| `v32_rest_collide.png` | 휴게소 충돌 — 전나무 밑둥이 지면에 단단히 박힘(부양 0) |
| `v32_coast_reflection.png` | 해안 노을 — 중앙 점선·갓길 실선, 흰 눈 자국 제거, 볼륨 있는 야자 잎 |
| `v32_city_clean.png` | 도심 — 차선·이중 중앙선·횡단보도·보도블럭, 상가 간판 4종 다양화 |
| `v32_rear_closeup.png` | 911 후면 클로즈업 — 메쉬 그릴 데크로 엔진 틈 완전 마감 |
| `v32_walk_traffic.png` | 도보 — meshopt 압축 후 트래픽 차량 품질 유지·가로등/전나무 정상 |
| `v32_rest_stop.png` · `v32_rest_cine.png` · `v32_city_neon.png` · `v32_cockpit_1p.png` · `v32_tunnel.png` | 동일 앵글 전체 세트(낮 레드 글로우 완화 확인) |

## V3.1 검수 스크린샷 (`shots/`, `tools/capture_v31.py`)
| 파일 | 내용 |
|---|---|
| `v31_rest_stop.png` | 휴게소 진입 동선 — 주차 bay·정적 SUV·전나무 35 m 이격·쉼터·가로등·911 엔진 커버 |
| `v31_rest_cine.png` | V3와 동일 앵글(시네마틱) — 떠 있던 랜턴 자리에 기둥 있는 가로등 |
| `v31_rest_collide.png` | 차량이 데크 위 피크닉 테이블에 막혀 정지(테이블·쉼터·가로등 기둥 배치) |
| `v31_city_neon.png` | 도심(UI) — 커튼월 파사드·상가 podium·세로/가로 네온 간판·젖은 노면 반사 |
| `v31_city_clean.png` | 도심 클린 샷 — 빌딩 외관·점등 비율·노면 |
| `v31_coast_reflection.png` | 해안 노을 — 아스팔트 질감이 살아나는 웅덩이 반사 |
| `v31_cockpit_1p.png` | 1인칭 — 3행 클러스터(겹침 0)·룸미러 후방 카메라 반사·EXIT 가독성 |
| `v31_tunnel.png` | 터널 — 차선 점선/엣지 실선·벽면 데리네이터·비상구 표지판 |
| `v31_walk_traffic.png` | 도보 — 실사형 트래픽 SUV·기둥 있는 가로등·911 후면 엔진 커버 |
| `v31_rear_closeup.png` | 911 후면 클로즈업 — 카본 엔진 커버·인테이크 슬랫 |

## V3 검수 스크린샷 (`shots/`, `tools/capture.py`)
| 파일 | 내용 |
|---|---|
| `v3_garage_custom.png` | 마이애미 블루 + 옐로 캘리퍼 + 골드 브론즈 휠 + GT3 윙 + 커스텀 번호판 `서울 88나 9911` + 테일게이트 엠블럼 클로즈업 |
| `v3_cockpit_1p.png` | 1인칭 운전석 — 3D 핸들 허브 골드 알파인 엠블럼(조향각 회전 중) · 디지털 클러스터 · 골드 앰비언트 · 룸미러 |
| `v3_auto_nav.png` | 오토모드(수동 UI 숨김) + 내비게이션 오버레이(미니맵·남은 거리·목적지 칩·NORMAL/SPORT=SPORT) — 해안 구간 추월 |
| `v3_coast_sunset.png` | 노을 해안도로 — 바다 셰이더 반사·야자·방파제·회색 암벽 |
| `v3_tunnel_neon.png` | 장대 산악 터널 내부 — 아치 콘크리트 셸·천장 조명·젖은 노면 반사 |
| `v3_walk_on_foot.png` | P 기어 하차 후 눈높이 1.65 m 보행 — 휴게소 주차장·목조 쉼터·탑승 ENTER 활성 |
| (보너스) | `v3_garage_panel.png`(개러지 패널), `v3_city_neon.png`·`v3_city_clean.png`(네온 도심), `v3_rest_stop.png`·`v3_rest_cine.png`(휴게소), `v3_mobile_auto.png`(390×844 모바일 오토) |

## 알려진 한계
- 검증 환경은 GPU 없는 SwiftShader 소프트웨어 래스터라이저라 실기기 FPS를 대표하지 않습니다(실기기 GPU에서는 HIGH/MED/LOW 프리셋으로 픽셀·그림자·반사 해상도를 낮춥니다).
- 룸미러는 HIGH/MED + 운전석 모드에서만 후방 카메라 렌더타깃(320×96)을 쓰고, LOW에서는 틴트 그라데이션 폴백입니다. 후방 카메라 렌더는 차체를 숨기고 촬영하므로 리어 윙·차체 후면은 비치지 않습니다.
- 도심 파사드 창문은 절차 텍스처(별도 알베도/에미시브, 점등률 23~33 %)이며 개별 점포·창문은 반복 타일입니다. 해안 바다는 분석적 파동 노멀 + 평면 반사 텍스처 조합입니다.
- 트래픽은 vinish.dev CC BY 4.0 실사형 차량 4종(meshopt 압축 91~110k tris/대, 8대 활성) + Cesium 트럭입니다. 플레이어 차종 46종 중 CC0 저폴리 33종은 실내·바퀴가 단순하며(일부 단일 메시 모델은 바퀴 노드가 없어 바퀴만 굴러가지 않음), 도색은 차종에 따라 클리어코트 또는 아틀라스 틴트로 적용됩니다. 배포 번들은 초기 9.72 MB + 지연 로딩 8.66 MB = 18.38 MB입니다.
- HDRI 환경맵은 V3.2에서 512×256으로 줄여 차체 클리어코트 반사가 약간 부드러워졌습니다(스카이돔은 절차 하늘 텍스처라 영향 없음).
- 방향지시등은 리어 앰버 렌즈만 (전면 렌즈·실내 클러스터 화살표 없음).
