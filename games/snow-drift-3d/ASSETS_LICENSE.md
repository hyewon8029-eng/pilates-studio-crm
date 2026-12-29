# SNOW DRIFT 3D — 에셋 출처·라이선스 (V2)

V2에서 추가된 모든 외부 에셋은 **상업 이용·수정·재배포가 허용되는 라이선스(CC0 / CC BY 4.0 / MIT / Apache-2.0)**만 사용했습니다.
비상업(NC)·라이선스 불명 모델은 사용하지 않았습니다. 모든 파일은 `assets/`에 **로컬 저장**되며 런타임에 외부 네트워크를 쓰지 않습니다.

---

## 1. 플레이어 차량 — `assets/player_car.glb`

| 항목 | 내용 |
|---|---|
| 원본 제목 | **2018 Porsche 911 Carrera GTS** |
| 작가 | **Ddiaz Design** (https://sketchfab.com/ddiaz-design) |
| 원본 URL | https://sketchfab.com/3d-models/2018-porsche-911-carrera-gts-5c5f8627e7d443fbbf2288429d5afad6 |
| 라이선스 | **CC BY 4.0** (https://creativecommons.org/licenses/by/4.0/) — GLB 내장 메타데이터(`asset.extras.license = "CC-BY-4.0"`, `author = Ddiaz Design`, `source`)로 확인 |
| 다운로드 경로 | FLAT·SIX 앱 배포 사본 `https://porschefanatics.com/flat-six/models/carrera-gts-991-2.glb` (해당 사이트 `NOTICE.md`에 동일 제목·작가·CC BY 4.0 명시) |
| 원본 크기 / 구성 | 1.06 MB, 71,149 트라이앵글, 50 메시, WebP 텍스처 13장, `EXT_meshopt_compression` 지오메트리 |

### 수정 내역 (브랜드 제거 = de-branded)
1. **로고 제거(텍스처)** — 베이크 디테일 텍스처(`car_porsche_carrera_911Default1` baseColor·metallicRoughness)에 그려져 있던 **포르쉐 크레스트 엠블럼 3곳**(차체 후면 실드, 골드 패널 위 엠블럼, 스티어링 휠 허브 엠블럼)을 주변 색으로 덮어 지웠습니다. (`tools/prep_player_car.py`)
1-1. **로고 제거(지오메트리)** — 리어 범퍼 디테일 메시에 3D 문자로 모델링돼 있던 **"PORSCHE" 레터링과 "911 Carrera GTS" 배지**(연결 요소 단위)를 런타임 로드 시 메시 인덱스에서 잘라냈고(`src/car.js` `stripRearBadges`, 65,417→ 차량 트라이앵글 일부 제거), 트렁크/윙의 엠블럼 메시 3개(`Untitled_017`, `_149`, `_132`)는 숨김 처리했습니다.
2. **무브랜드 처리** — 인게임에서 차체 재질을 자체 **붉은 메탈릭 클리어코트**(텍스처 없음)로 교체했고, 크레스트가 있던 디테일 텍스처는 위와 같이 수정 후 사용했습니다. 차체에 브랜드 로고·텍스트·배지가 렌더링되지 않습니다. *(참고: GLB 내부 노드/메시 이름 문자열에 원본 모델 제목이 남아 있으나 화면에는 표시되지 않습니다.)*
3. **차량 재질 교체(런타임)** — carpaint → 붉은 클리어코트 PBR, carbon → 탄소섬유 PBR, glass → 다크 글래스, calipers → 레드 캘리퍼, phong8 → 건메탈 휠, tyre → 타이어 맵 유지, under/phong6 → 다크 트림, `car_porsche_carrera_911Default1` → 디테일 텍스처(로고 제거본).
4. **추가 파츠(런타임 절차 생성)** — GT3 스타일 **카본 리어 윙**(2 스트럿 + 윙 플레인 + 거니 플랩 + 엔드플레이트), **LED 테일램프 3분할 바**(브레이크 시 발광 강화 + 적색 포인트라이트), 전조등 글로우 스프라이트·스포트라이트·볼류메트릭 빔.
5. **정규화** — 길이 4.42 m로 스케일, 바퀴 접지(y=0), 전방 −Z 정렬, 바퀴 4개를 `steerPivot→spinPivot` 피벗으로 분리(앞바퀴 조향·전륜/후륜 회전, 캘리퍼는 비회전).

> 이 모델은 실차 911(991)을 팬이 제작한 리플리카입니다. CC BY 4.0에 따라 원 저작자(Ddiaz Design)와 라이선스를 위와 같이 표기합니다.

---

## 2. 트래픽 차량

### `assets/traffic_truck.glb`
| 항목 | 내용 |
|---|---|
| 원본 | **GroundVehicle** (Cesium "Cougar" 6×6 트럭) — `asset.copyright = "Copyright 2018 Analytical Graphics, Inc."` |
| 출처 | CesiumGS/cesium 저장소 `Apps/SampleData/models/GroundVehicle/GroundVehicle.glb` — https://github.com/CesiumGS/cesium |
| 라이선스 | **Apache License 2.0** (Cesium 저장소) — © 2018 Analytical Graphics, Inc. |
| 수정 | 10장 텍스처 512px JPEG 재압축(6.1 MB → 1.36 MB), 애니메이션·불필요 노드 제거(`tools/optimize_assets.py`), 인게임에서 3가지 색조(내추럴/스틸블루/웜앰버) 틴트로 다양화, 길이 7.65 m 정규화 |

### V3.1 — `assets/traffic/car_{sedan,sport,suv,hatch}.glb` (vinish.dev, CC BY 4.0)
| 파일 | 원본 제목 | 삼각형 | 크기 | 출처 GLB |
|---|---|---|---|---|
| `assets/traffic/car_sedan.glb` | **Executive Sedan** | 107,398 | 3.64 MB | https://models.vinish.dev/realistic-cars/executive-sedan.glb |
| `assets/traffic/car_sport.glb` | **Sport Sedan** | 110,369 | 3.98 MB | https://models.vinish.dev/realistic-cars/sport-sedan.glb |
| `assets/traffic/car_suv.glb` | **Luxury SUV** | 129,238 | 4.46 MB | https://models.vinish.dev/realistic-cars/luxury-suv.glb |
| `assets/traffic/car_hatch.glb` | **Hot Hatchback** | 112,208 | 4.00 MB | https://models.vinish.dev/realistic-cars/hot-hatchback.glb |

- 작가·출처: **vinish.dev — "Free Realistic Car 3D Models"** (https://vinish.dev/free-3d-models/realistic-cars), 원작자 **vinish.dev**
- 라이선스: **Creative Commons Attribution 4.0 (CC BY 4.0)** — https://creativecommons.org/licenses/by/4.0/ . 각 GLB의 `asset.copyright` 필드에 원문이 내장되어 있음: `"Executive Sedan" by vinish.dev (https://vinish.dev/free-3d-models/), CC BY 4.0` (모델별 제목만 다름). 원본은 코드로 생성된 오리지널 디자인(실제 제조사·모델명·로고 없음)임.
- 표기(attribution): **"Executive Sedan", "Sport Sedan", "Luxury SUV", "Hot Hatchback" by vinish.dev (https://vinish.dev/free-3d-models/), CC BY 4.0 — 도색 재적용·유리 틴팅·휠 톤 변경·스케일 정규화·스티어링 휠 숨김(수정됨)**.
- 인게임 수정 내역(V3.1 `src/car.js dressReal`): 앞방향 −Z로 회전·실차 길이(5.01/4.81/4.96/4.22 m) 정규화, `Paint_*` 재질을 저채도 도색 8색(펄 화이트·실버·그래파이트·다크 네이비·버건디·차콜·샌드·스틸 블루)으로 교체 + 클리어코트 1.0·금속도 0.62·거칠기 0.28, `Glass`를 어두운 프라이버시 틴팅(opacity 0.72·금속 0.55·거칠기 0.05), `Alloy` 다크 그레이, 타이어 색 0.55배, `Steering_Wheel` 노드 숨김. 트래픽 8대 활성(풀 10종: sedan/suv/hatch/sport/truck) + 휴게소 정적 주차 3대.
- V3의 `assets/traffic/kenney_*.glb`(Kenney Car Kit 3.1, CC0) 6개와 `assets/traffic_van.glb`(Cesium Milk Truck)는 V3.1에서 **사용 중단·삭제**했습니다(위 실사형 모델로 교체). Cesium 트럭(`assets/traffic_truck.glb`, Apache-2.0)은 유지.

---

## 3. 침엽수(전나무) 브런치 텍스처 — Poly Haven **Fir Tree 01** (CC0)

| 파일 | 원본 | 라이선스 |
|---|---|---|
| `assets/fir_sprig_a.png`, `fir_sprig_b.png` | Poly Haven **Fir Tree 01** `fir_tree_01_twig_diff_1k.jpg` + `fir_tree_01_twig_alpha_1k.jpg`의 가지 부분 크롭 | **CC0 1.0** |
| `assets/fir_sprig_a_snow.png`, `fir_sprig_b_snow.png` | 위 그린 가지에 적설 마스크(노이즈·알파 번짐)를 합성한 설적 가지 | CC0 1.0 (파생) |
| `assets/tree_bark.jpg` | `fir_tree_01_bark_diff_1k.jpg`를 512px로 축소 | CC0 1.0 |

- 출처: https://polyhaven.com/a/fir_tree_01 (Poly Haven, **CC0** — 상업 이용·수정·재배포 무제한, 출처 표기 불요)
- 원본 모델 `.bin`은 478 MB(수백만 트라이앵글의 지오메트리 노드 잎)여서 그대로 실을 수 없어, **솔잎 텍스처(실사 스캔)만 크롭·가공해 다층 알파 브런치 카드**로 구성했습니다(`tools/prep_tree_textures.py`).
- 인게임: 416그루 × 8단 가지 + 2단 꼭대기, InstancedMesh 5개(그린 A/B, 설적 A/B, 줄기)로 총 22,880 그린 카드 + 22,880 설적 카드. FX `texture`를 끄면 동일 실루엣의 평면 Lambert 카드로 전환.

---

## 4. 코드·벤더 라이브러리

| 파일 | 출처 | 라이선스 |
|---|---|---|
| `vendor/three.module.js` | three.js r170 | MIT © 2010-2024 three.js authors |
| `vendor/GLTFLoader.js`, `vendor/BufferGeometryUtils.js` | three.js r170 `examples/jsm/` (import 경로만 상대 경로로 수정) | MIT |
| `vendor/meshopt_decoder.module.js` | three.js r170 `examples/jsm/libs/` (meshoptimizer) | MIT © 2016-2022 Arseny Kapoulkine |
| `src/*.js`, `index.html` | 자체 작성 | — |

## 5. 재현용 가공 스크립트

- `tools/prep_player_car.py` — 911 GTS GLB 로고 제거(크레스트 페인팅 아웃) 및 재패킹
- `tools/optimize_assets.py` — 트래픽 GLB 텍스처 축소·노드 정리·재패킹
- `tools/prep_tree_textures.py` — Poly Haven 전나무 아틀라스 → 그린/설적 가지 PNG 및 수피 추출


---

# V3 추가 에셋 (전부 상업 이용 가능 — CC0 / CC BY 4.0 / Apache-2.0 / MIT)

V3에서 새로 번들한 모든 외부 에셋은 **CC0(퍼블릭 도메인)** 또는 기존과 동일한 라이선스이며, 비상업(NC)·라이선스 불명 에셋은 사용하지 않았습니다. `tools/prep_v3_assets.py`로 `.tmp/dl`에서 `assets/`로 스테이징·축소했습니다.

V3.1 추가: **vinish.dev Realistic Cars 4종 (CC BY 4.0)** — 위 2절 V3.1 표 참조. 새로 추가된 그 외 외부 에셋은 없습니다(파사드·상가·간판·비상구 표지·미러 그라데이션 텍스처는 모두 `src/textures.js`에서 런타임 절차 생성, 가로등 기둥은 `src/world.js` 자체 지오메트리).

## 6. 오리지널 엠블럼 (자체 제작 에셋)
| 파일 | 내용 |
|---|---|
| `emblems/emblem_1_gold_alpine.png` | 수남님이 선택한 오리지널 "골드 알파인 방패" 시안 원본(1024×1024, 자체 생성) |
| `assets/emblem_gold_alpine.png` | 위 원본에서 어두운 스튜디오 배경을 테두리 플러드필로 알파 마스킹·크롭한 RGBA 512 텍스처 (`tools/prep_emblem.py`) |
| `assets/emblem_gold_alpine_m.png` | 같은 마스크에서 골드=금속·블랙 에나멜=유전체로 뽑은 metalness 맵 512 |

사용 위치: 전면 보닛 노즈, 후면 테일게이트 중앙, 1인칭 3D 스티어링 휠 허브.

## 7. 트래픽 차량 — vinish.dev Realistic Cars (**CC BY 4.0**, V3.1에서 Kenney CC0 대체)
- V3에서 쓰던 **Kenney Car Kit 3.1 (CC0)** 6종은 V3.1에서 전량 제거하고 vinish.dev 실사형 모델 4종으로 교체했습니다(상세 표·수정 내역은 위 2절 V3.1 항목). Kenney 라이선스(CC0)는 제거된 파일에만 해당하며 현재 번들에 포함되지 않습니다.

## 8. Poly Haven CC0 — 소품 모델 (gltf 1k → 텍스처 512px 축소)
| 폴더 | 원본 | 라이선스 | 수정 |
|---|---|---|---|
| `assets/ph/street_lamp/` | **Street Lamp 02** (`street_lamp_02`) — https://polyhaven.com/a/street_lamp_02 | CC0 1.0 | 텍스처 512px JPEG 재압축. V3.1: 이 모델은 벽걸이 브래킷 랜턴(기둥 없음)이라 **랜턴 헤드 삼각형만 추출·정점 압축**(`src/assets.js buildLanternFromPH`, 높이 1.05 m)해 자체 제작 캐스트 아이언 기둥(`src/world.js makeStreetLamp`, 총고 6.41 m) 위에 장착합니다. |
| `assets/ph/picnic_table/` | **Wooden Picnic Table** (`wooden_picnic_table`) — https://polyhaven.com/a/wooden_picnic_table | CC0 1.0 | 텍스처 512px 재압축, 지면 기준 정규화 |
| `assets/ph/bench/` | **Painted Wooden Bench** (`painted_wooden_bench`) — https://polyhaven.com/a/painted_wooden_bench | CC0 1.0 | 텍스처 512px 재압축 |
| `assets/ph/road_barrier/` | **Concrete Road Barrier 02** (`concrete_road_barrier_02`) — https://polyhaven.com/a/concrete_road_barrier_02 | CC0 1.0 | 텍스처 512px 재압축 (휴게소/해안 비상 방벽용) |

## 9. Poly Haven CC0 — PBR 표면 텍스처 (512px, diffuse + normal)
| 파일 | 원본 | 라이선스 | 수정 |
|---|---|---|---|
| `assets/tex/tunnel_concrete_diff.jpg`, `_nor_gl.jpg` | **Concrete Wall 004** (`concrete_wall_004`) — https://polyhaven.com/a/concrete_wall_004 | CC0 1.0 | 512px 축소 (터널 셸·보도) |
| `assets/tex/shelter_wood_diff.jpg`, `_nor_gl.jpg` | **Weathered Planks** (`weathered_planks`) — https://polyhaven.com/a/weathered_planks | CC0 1.0 | 512px 축소 (목조 쉼터·전망대 데크) |
| `assets/tex/coast_rock_diff.jpg`, `_nor_gl.jpg` | **Rock Face** (`rock_face`) — https://polyhaven.com/a/rock_face | CC0 1.0 | 512px 축소 + 붉은 사막 암석 → 회색 해안 절벽 톤으로 채도 보정 |
| `assets/tex/asphalt_diff.jpg`, `_nor_gl.jpg` | **Asphalt 04** (`asphalt_04`) — https://polyhaven.com/a/asphalt_04 | CC0 1.0 | 512px 축소 (해안·도심·터널 노면, 휴게소 주차장) |

## 10. Poly Haven CC0 — HDRI (1k equirect `.hdr`, 원본 그대로)
| 파일 | 원본 | 라이선스 | 사용처 |
|---|---|---|---|
| `assets/hdri/alpine_sunset.hdr` | **Kloppenheim 06 (Pure Sky)** (`kloppenheim_06_puresky`) — https://polyhaven.com/a/kloppenheim_06_puresky | CC0 1.0 | 알파인·휴게소 하늘 돔 + PMREM 환경맵 |
| `assets/hdri/coast_sunset.hdr` | **Belfast Sunset (Pure Sky)** (`belfast_sunset_puresky`) — https://polyhaven.com/a/belfast_sunset_puresky | CC0 1.0 | 해안 노을 하늘 + 환경맵 |
| `assets/hdri/city_night.hdr` | **Rooftop Night** (`rooftop_night`) — https://polyhaven.com/a/rooftop_night | CC0 1.0 | 네온 도심 밤하늘 + 환경맵 |

## 11. 코드·벤더 추가
| 파일 | 출처 | 라이선스 |
|---|---|---|
| `vendor/RGBELoader.js` | three.js r170 `examples/jsm/loaders/RGBELoader.js` (수정 없음) | MIT © 2010-2024 three.js authors |

## 12. V3 재현 스크립트
- `tools/prep_emblem.py` — 엠블럼 배경 알파 컷아웃 + metalness 맵 생성
- `tools/prep_v3_assets.py` — Kenney GLB·Poly Haven gltf/텍스처(512px)·HDRI·RGBELoader 스테이징
- `tools/functest.py` — V3 기능 79개 자동 검증 (콘솔 에러·경고 0)
- `tools/capture.py` — V3 검수 스크린샷 캡처

## 13. V3.2 압축·경량화 수정 내역 (원작자·라이선스 변경 없음)
`tools/optimize_assets_v32.py` (gltfpack 1.3 — meshoptimizer, MIT © Arseny Kapoulkine)로 모든 외부 에셋을 재가공만 했으며 원 라이선스(CC BY 4.0 / CC0 1.0 / Apache-2.0 / MIT)와 출처 표기는 그대로 유지합니다.
| 대상 | 수정 | 전 → 후 |
|---|---|---|
| `assets/traffic/car_{sedan,sport,suv,hatch}.glb` (vinish.dev, CC BY 4.0) | gltfpack `-cc -km -kn -si 0.85 -se 0.01`: EXT_meshopt_compression + KHR_mesh_quantization, 재질·노드 이름 보존, 107k/110k/129k/112k → 91k/94k/110k/95k tris | 16.25 → 4.03 MB |
| `assets/traffic_truck.glb` (Cesium Cougar, Apache-2.0) | gltfpack `-cc -km -kn` meshopt 압축 | 1.33 → 0.67 MB |
| `assets/ph/*/*.glb` (Poly Haven, CC0) | `.gltf+.bin+텍스처` → 텍스처 내장 meshopt `.glb` 1개로 통합 | 1.86 → 0.86 MB |
| `assets/hdri/*.hdr` (Poly Haven, CC0) | 1024×512 → 512×256 (RGBE 2× 박스 필터 + RLE 재인코딩) | 3.89 → 1.27 MB |
| `assets/fir_sprig_*.webp` · `emblem_gold_alpine.webp` (Poly Haven CC0 / 오리지널) | PNG RGBA → WebP q88(알파 유지) | 1.13 → 0.42 MB |
| `vendor/three.module.js` (three.js r170, MIT) | 공식 배포 `build/three.module.min.js`(r170)로 교체 | 1.28 → 0.68 MB |
- `assets/player_car.glb`는 원본부터 이미 meshopt+WebP 압축이라 재가공하지 않았습니다(노드 이름 의존 코드 보호).
- 결과: 배포 정적 빌드 **26.70 MB → 9.63 MB (−63.9 %)**.
