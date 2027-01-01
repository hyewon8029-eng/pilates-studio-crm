# SNOW DRIFT 3D — 에셋 출처·라이선스 (V2)

V2에서 추가된 모든 외부 에셋은 **상업 이용·수정·재배포가 허용되는 라이선스(CC0 / CC BY 4.0 / MIT / Apache-2.0)**만 사용했습니다.
비상업(NC)·라이선스 불명 모델은 사용하지 않았습니다. 모든 파일은 `assets/`에 **로컬 저장**되며 런타임에 외부 네트워크를 쓰지 않습니다.

---

## V4.8 (2027-01-01) — 신규 외부 에셋 0 (전부 절차 지오메트리 · 코드 생성)

V4.8에서 새로 추가된 3D 오브젝트는 **외부 파일을 하나도 내려받지 않았습니다**(`assets/` 변경 0 B · 새 GLB/텍스처 0). 모두 `src/main.js` V4.8 블록에서 Three.js 기본 지오메트리(Box/Cylinder/Sphere/Circle/Cone)와 `CanvasTexture`(런타임 캔버스 드로잉)로 생성합니다.

| 대상 | 구성 | 출처/라이선스 |
|---|---|---|
| 해안 선착장 (s 19,000) | 아치 포스트 2 · 빔 · `선셋 마리나 · SUNSET MARINA` 캔버스 발광 간판 · 볼라드 10 · 가로등 12 · 매표 키오스크 + LED · 급유 독 · 전역 모래/바다 텍스처와 기존 해안 지형 위에 배치 | 자체 제작(코드 절차 지오메트리 + `CanvasTexture`) — 외부 에셋 없음 |
| 62 ft 요트 `SUNSET 62` | 선체/뱃머리/바닥 · 스트라이프 · 티크 데크 · 살롱 + 유리 밴드 · 플라이브리지/하드탑/레이더 아치+돔/마스트 라이트 · 크롬 레일 16+14 · 수영 플랫폼 · 후면 네임 플레이트(캔버스) · 항법등(적/녹)·현창 8 · 웨이크 플레인 · 68 메시 | 자체 제작(절차 지오메트리) — 외부 에셋 없음 |
| 도심 헬리패드 (24 m) | 콘크리트 에이프런 · 아스팔트 원형 패드 · `H` + `AEROX X1 · HELIPAD` 캔버스 데칼 · 주변등 12 · 풍향계 · 운항 키오스크+창+간판 · 충돌체 1 | 자체 제작(절차 지오메트리) — 외부 에셋 없음 |
| 헬리콥터 `AEROX X1` | 동체/벨리/캐노피 · 엔진 카울+배기 2 · 테일붐+핀+스태빌라이저 · 4블레이드 메인로터+블러 디스크 · 테일로터 · 스키드 2+스트럿 4 · 비콘/랜딩/포지션 라이트 · 29 메시 | 자체 제작(절차 지오메트리) — 외부 에셋 없음 |
| 한정판 슈퍼카 3종 | **신규 차체 GLB 없음** — 기존 보유 라이선스 차체 GLB(이미 `ASSETS_LICENSE.md`에 기록된 `supercar` · `lamborghini_centenario` · `ferrari_288_gto`)를 그대로 쓰고, 한정 도장/림/캘리퍼 색 + `v48SerialBadge` 평면(512×128 캔버스 텍스처: `LIMITED EDITION · 1 OF 100` · 모델명 · `#001/100`)만 런타임 생성 | 차체 = 기존 라이선스 그대로 · 도장/배지 = 자체 제작 |
| 상업 빌딩 4곳 | 기존 `world30` 상업 건물 생성기(외관 절차 지오메트리 + CC0 도심 텍스처) + 신규 실내 템플릿 `mart`(편의점: 곤돌라 3열 · 상품 108 · 음료 냉장고 · 계산대 · 천장 바) | 자체 제작(절차 지오메트리) — 외부 에셋 없음 |

> 신규 텍스처는 전부 `document.createElement('canvas')` + 2D 드로잉(`CanvasTexture`)이며 폰트는 시스템 산세리프(브라우저 기본)만 사용합니다. 외부 폰트/이미지/모델 다운로드 0건.

---

## 0. 플레이어 3인칭 캐릭터 (도보 · 실내 · 직업 건물 리셉션 NPC) — V4.5.1 `assets/character/cc/*` (CC0-1.0)

**V4.5.1(2026-12-31)에서 `kblood/CharacterCreator` 출력물(CC0-1.0)로 전면 교체했습니다.** 아래 표의 모든 파일은 CC0-1.0(표기 의무 없음)이며, 생성기 저장소의 **GPL-3.0-or-later 코드는 한 줄도 사용·복사하지 않았습니다**(출력 GLB/JSON 데이터만 사용).

| 항목 | 내용 |
|---|---|
| 원본/생성기 | **kblood/CharacterCreator** — https://github.com/kblood/CharacterCreator (기본 브랜치 `master`, 2026-12-14 마지막 푸시). MakeHuman 시스템 에셋(CC0) + 자체 저작 데이터로 CharacterCreator 파이프라인이 생성한 `output/` GLB·JSON 출력물 |
| 라이선스 | **CC0 1.0 Universal** — 생성 저장소 `LICENSE-NOTES.md`: 파이프라인이 생성한 body/hair/garment GLB·애니메이션·JSON 카탈로그는 전부 CC0-1.0(모든 소스가 CC0 또는 자체 authored data). `asset_licenses.json` 37개 항목 전수 `CC0` · `hair.json` 8종 전부 CC0 · `clothing.json` 14종 license 값(CC0 / CC0 source + project-original extension / project-original) 모두 CC0-1.0로 선언. **GLB·JSON JSON 청크 전수 검사에서 GPL/SPDX/GNU/CC-BY/Copyright/MIT 토큰 0건** |
| 코드 미사용 | 생성기 저장소의 코드(`blender/`, `web/`, `tools/` 등, GPL-3.0-or-later)는 **다운로드·복사 0줄**. 스테이징 검증 하네스(`tmp/cc_avatar_staging/preview/preview.js`)는 데이터 규약만 보고 새로 쓴 검증용이라 게임에 넣지 않았음. 게임 런타임 로더 `src/character.js` 는 Three.js r170 `GLTFLoader`(게임 vendored) 로 출력물을 그대로 읽는 자체 구현 |
| 파일 (`assets/character/cc/`, 총 6.35 MB = 최적화본 A안) | `base_body_anim.glb` 3,171,020 B (원본 8.21 MB를 11모프·텍스처 축소·`_CCZONE` 내장으로 최적화) · `hair_short02.glb` 386,204 · `hair_short04.glb` 447,500 · `hair_long01.glb` 490,612 · `hair_ponytail01.glb` 650,776 · `clothing_tshirt.glb` 135,076 · `clothing_hoodie.glb` 224,804 · `clothing_jeans.glb` 184,376 · `clothing_shoes.glb` 410,592 · `clothing_briefs.glb` 85,392 · `clothing_panties.glb` 73,448 · `clothing_bra.glb` 88,636 · `hair.json` 2,008 · `clothing.json` 14,076 · `base_body.joints.json` 45,258 (모프별 본 머리 오프셋 사이드카, 최적화하지 않음) |
| 구성 | 남녀 공용 **1개** 스킨드 베이스(성별은 모프 스위치) · **53본**(`Root→pelvis…`) · **12클립**(`idle` 8 s · `walk` 1.0 s +1.30 m/s · `run` 0.717 s +2.91 m/s · `jump` 2.083 s 원샷 · `fall` · `land` 1.067 s 원샷 · `walk_back` · `strafe_left` · `strafe_right` · `idle_look` · `idle_breathe` · `idle_fidget`) · 모프 11개(체형 5 + `blink_left/right` 2 + `look_*` 4) · `KHR_mesh_quantization` · 메시 6(base 26,756 tris + Eyebrows/Eyelashes/Eyes×3/Teeth/Tongue) + 헤어·의류 파츠 11종(각자 같은 53본 스켈레톤 사본 → 게임에서 바디 스켈레톤에 리바인드) |
| 성별 모프(정확한 값) | 남 `gender_male = 1` · 여 `gender_female = 1, breast_cup_max = 0.35, breast_firm_max = 0.45, corr_breast_cup_max__breast_firm_max = 0.1575`(CharacterCreator 기본 슬라이더 성인 여성 게이트) |
| 수정(런타임, `src/character.js`) | ① 로드 직후 모든 `morphTargetInfluences` 0 초기화 후 성별 가중치 적용 ② `base_body.joints.json` 본 오프셋을 휴식 자세에서 적용(성별 전환 시 휴식 스냅샷에서 재계산 — `neck_01` 남 +0.0689 m / 여 −0.0677 m) ③ 재질 틴트: `material.userData.tint = {gain, default}` → `color = sRGB(swatch) × gain` (Skin 1.6129 · Hair 2.0 · Eyebrow 1.8182 · Eyelash 1.8182 · Iris 2.2222 · Cloth 2.0) ④ 의류 보조색 `ccMask` 셰이더(흰 R 마스크 × secondary, `tint.lining` 뒷면) ⑤ `_CCZONE` 마스크로 옷 아래 피부 트라이앵글 제거 + 상위 레이어 가림(tshirt/hoodie·briefs 등) ⑥ 실제 스킨드 정점 최저 Y로 지면 접지(`root.position.y = −restMinY = +0.002145 m`, 키 남 1.6765 m / 여 1.6710 m) ⑦ 눈 깜빡임(`blink_left/right` 2~6 s 랜덤 · 120~180 ms) ⑧ 클립 natural 속도에 맞춘 도보 1.9 m/s·달리기 4.3 m/s 및 `timeScale` 보정 |
| 사용처 | 도보 3인칭 플레이어(성별·피부 6 · 헤어 4종[남 short02/short04 · 여 long01/ponytail01] · 헤어색 6 · 상의색 6 · 하의색 4 · 상의 2종[티셔츠/후디], `localStorage snowdrift3d.character.v1`), 직업 건물 리셉션 NPC(고정 외형, 첫 진입 시 지연 로드) |
| 한계(솔직) | ① 헤어 4종만 내려받음(bob02·braid01·bob01·afro01 미포함 — 필요 시 같은 방식으로 추가) ② 코트/스커트 XPBD cloth·가슴 지글(`dyn_breast_*`)·헤어 물리 없음(정적 스킨 메시) ③ 표정·한국어 립싱크 없음 ④ 최적화본은 모프 11개만 유지(원본 92개 → 체형/얼굴 슬라이더 UI를 넓히려면 `output/` 원본본 또는 `KEEP_MORPHS` 재생성) ⑤ 기존 0.4 MB 캐릭터 대비 첫 로드가 4.37 MB(기본 남성 세트)로 무거움 |

> 이전 V4.1.2~V4.5의 `assets/character/character_m.glb` · `character_f.glb`(Quaternius salaryman-commuter / riverside-jogger, Morpheo CC0 1.0)는 **V4.5.1부터 미사용**입니다(파일은 기록용으로 남아 있음). 원 라이선스: CC0 1.0 Universal (Quaternius, https://quaternius.com).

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

---

# V3.3 추가 에셋 — 개러지 차종 46종 (전부 상업용 무료: CC BY 4.0 / CC0)

> **V4.1.3 교체 완료(2026-12-30)**: 아래 §15~§17의 저폴리 33종(Kenney 18 · rgsdev 13 · OGA 2)은 **더 이상 배포 GLB에 포함되지 않습니다** — 실사형 33종(§20)으로 전면 교체되었고, 이 절들은 교체 전 이력 보존용 기록입니다. 현재 `assets/cars/`의 33종은 전부 §20 참조.

V3.3에서 개러지 `차종 선택`에 46종(911 GTS 1 + vinish.dev 실사 12 + CC0 저폴리 33)을 넣었습니다. **모든 차종은 서로 다른 GLB 차체**이며 색만 바꾼 중복은 없습니다(같은 차체의 변형인 rgsdev `Muscle 2`·`Roadster`와 Quaternius Cars Pack은 본문에 넣지 않았습니다). 41개 신규 GLB는 모두 `gltfpack 1.3 -cc -km -kn`(meshopt, MIT © Arseny Kapoulkine)으로 압축해 `assets/cars/`에 두었고, 첫 화면에서는 로드하지 않고 **개러지에서 선택할 때만 지연 로드**합니다(합계 8.66 MB, 초기 번들 무증가).

## 14. vinish.dev Realistic Cars — 신규 8종 (CC BY 4.0, 실사·풀 인테리어)
출처: https://vinish.dev/free-3d-models/realistic-cars — 원작자 **vinish.dev**, 라이선스 **CC BY 4.0**, 각 GLB `asset.copyright`에 `"<제목>" by vinish.dev (https://vinish.dev/free-3d-models/), CC BY 4.0` 내장. 개별 GLB: `https://models.vinish.dev/realistic-cars/<slug>.glb`. 인게임 수정: −Z 전면 정렬·실차 길이 정규화·`Paint_*` 클리어코트 PBR 재도색·유리 틴팅·캘리퍼/휠 적용·번호판/라디오/클러스터/전·후면등 절차 추가·gltfpack `-si 0.85 -se 0.01` 감면.
| 파일 (`assets/cars/`) | 원본 제목 (slug) | 압축 후 | 압축 후 tris | 원본 tris |
|---|---|---|---|---|
| `luxury_limousine.glb` | Luxury Limousine (`luxury-limousine`) | 1,040 KB | 101,420 | 151,956 |
| `boxy_off_roader.glb` | Boxy Off-Roader (`boxy-off-roader`) | 1,149 KB | 115,509 | 176,380 |
| `rear_engine_sports_coupe.glb` | Rear-Engine Sports Coupe (`rear-engine-sports-coupe`) | 963 KB | 93,126 | 130,463 |
| `grand_tourer.glb` | Grand Tourer (`grand-tourer`) | 1,008 KB | 92,191 | 130,382 |
| `muscle_coupe.glb` | Muscle Coupe (`muscle-coupe`) | 987 KB | 102,423 | 140,620 |
| `retro_city_car.glb` | Retro City Car (`retro-city-car`) | 855 KB | 74,607 | 115,393 |
| `electric_fastback.glb` | Electric Fastback (`electric-fastback`) | 956 KB | 84,625 | 129,600 |
| `mid_engine_supercar.glb` | Mid-Engine Supercar (`mid-engine-supercar`) | 992 KB | 92,146 | 129,311 |
(나머지 4종 Executive Sedan / Sport Sedan / Luxury SUV / Hot Hatchback은 2절 V3.1 표와 `assets/traffic/car_*.glb` 그대로이며 플레이어 차종으로도 재사용합니다 — 추가 용량 0.)

## 15. Kenney Car Kit 3.1 — 18종 (CC0 1.0)
- 원작자 **Kenney (kenney.nl)** — https://kenney.nl/assets/car-kit · 라이선스 **CC0 1.0** (크레딧 불요, 원문 "Credit Kenney.nl or www.kenney.nl, this is not mandatory"). 입수: OpenGameArt 미러 https://opengameart.org/content/car-kit → `kenney_car-kit_3.1.zip`(`Models/GLB format/*.glb` + `Textures/colormap.png`). 원본 라이선스 `License.txt` 동봉 확인.
- 수정: 외장 `Textures/colormap.png`를 gltfpack이 GLB에 내장·meshopt 압축, 플레이어 리그(바퀴 4개 steer/spin 피벗 분리·번호판·클러스터·라디오·전·후면등·블링커)·실차 길이 정규화·아틀라스 틴트 도색.
| 파일 (`assets/cars/`) | 차종 | 압축 후 | tris |
|---|---|---|---|
| `k_ambulance.glb` | 구급차 밴 (ambulance) | 32 KB | 1,750 |
| `k_delivery.glb` | 배달 밴 (delivery) | 28 KB | 1,454 |
| `k_delivery_flat.glb` | 플랫 배달 밴 (delivery-flat) | 28 KB | 1,542 |
| `k_firetruck.glb` | 소방차 (firetruck) | 31 KB | 1,717 |
| `k_garbage_truck.glb` | 청소 트럭 (garbage-truck) | 35 KB | 2,036 |
| `k_hatchback_sports.glb` | 스포츠 해치백 (hatchback-sports) | 26 KB | 1,278 |
| `k_police.glb` | 폴리스 크루저 (police) | 28 KB | 1,471 |
| `k_race.glb` | 클래식 레이스카 (race) | 25 KB | 1,156 |
| `k_race_future.glb` | 퓨처 레이스카 (race-future) | 26 KB | 1,260 |
| `k_sedan.glb` | 시티 세단 (sedan) | 25 KB | 1,228 |
| `k_sedan_sports.glb` | 스포츠 세단 GT (sedan-sports) | 27 KB | 1,284 |
| `k_suv.glb` | 오프로드 SUV (suv) | 29 KB | 1,626 |
| `k_suv_luxury.glb` | 시티 럭셔리 SUV (suv-luxury) | 26 KB | 1,278 |
| `k_taxi.glb` | 노란 택시 (taxi) | 26 KB | 1,264 |
| `k_tractor.glb` | 트랙터 (tractor) | 31 KB | 1,860 |
| `k_truck.glb` | 카고 트럭 (truck) | 26 KB | 1,274 |
| `k_truck_flat.glb` | 플랫베드 트럭 (truck-flat) | 28 KB | 1,465 |
| `k_van.glb` | 시티 밴 (van) | 26 KB | 1,274 |
(Go-kart 5종·tractor-police·부품/디브리 GLB는 선택 목록에서 제외)

## 16. rgsdev Free Low Poly Vehicles Pack — 13종 (CC0 1.0)
- 원작자 **Raphael Gonçalves (Rgsdev)** — https://opengameart.org/content/free-low-poly-vehicles-pack · 라이선스 **CC0 1.0** (동봉 `License.txt`: "This asset is under CC0 License. Public domain and free to use on any project, even commercial."). 원본은 `.fbx`.
- 수정: **FBX → GLB 변환**(three.js r170 `FBXLoader`+`GLTFExporter`, MIT, `tools/prep_v33_cars.py` 참조) 후 `gltfpack -cc -km -kn -si 0.9` meshopt 압축. 원본 FBX의 중복 바디 프리미티브는 동일 재질·동일 위치라 시각 영향 없음. 플레이어 리그·바퀴 4개(노드명 `…_wheel_front_left` 등) 피벗·실차 길이 정규화·`body *` 재질을 클리어코트 도색으로 교체.
| 파일 (`assets/cars/`) | 차종 | 압축 후 | tris |
|---|---|---|---|
| `rgs_ambulance.glb` | 구급차 (레트로) (Ambulance) | 21 KB | 1,464 |
| `rgs_bus.glb` | 시티 버스 (Bus) | 22 KB | 1,577 |
| `rgs_firetruck.glb` | 소방 밴 (Firetruck) | 42 KB | 3,266 |
| `rgs_hatchback.glb` | 컴팩트 해치백 (Hatchback) | 19 KB | 1,310 |
| `rgs_limousine.glb` | 스트레치 리무진 (Limousine) | 21 KB | 1,544 |
| `rgs_monster_truck.glb` | 몬스터 트럭 (Monster Truck) | 44 KB | 3,458 |
| `rgs_muscle.glb` | 머슬 쿠페 (Muscle) | 24 KB | 1,647 |
| `rgs_pickup.glb` | 픽업트럭 (Pickup) | 22 KB | 1,563 |
| `rgs_sedan.glb` | 클래식 세단 (Sedan) | 20 KB | 1,389 |
| `rgs_sports.glb` | 스포츠 쿠페 90 (Sports) | 18 KB | 1,034 |
| `rgs_suv.glb` | 패밀리 SUV (SUV) | 23 KB | 1,652 |
| `rgs_truck.glb` | 대형 카고 트럭 (Truck) | 20 KB | 1,409 |
| `rgs_van.glb` | 카고 밴 (Van) | 19 KB | 1,292 |
(같은 차체 변형인 `Muscle 2`·`Roadster`, 경찰 도색 4종, `Truck with trailer` 제외)

## 17. OpenGameArt 개별 CC0 모델 — 2종
| 파일 (`assets/cars/`) | 원본 제목 / 작가 | 출처 | 라이선스 | 압축 후 | tris | 수정 |
|---|---|---|---|---|---|---|
| `redcar.glb` | **3D Car Model for Unity & Unreal Engine** — mabaci | https://opengameart.org/content/3d-car-model-for-unity-unreal-engine-ready-for-car-controller-%F0%9F%9A%97 (`redcar.zip`) | **CC0 1.0** | 63 KB | 3,289 | gltfpack meshopt, 바퀴 4개(FrontLeftTire 등) 피벗 분리, 플레이어 리그·번호판·클러스터 추가 |
| `lyricsz_jeep.glb` | **3D Car** — Lyricsz | https://opengameart.org/content/3d-car-0 (`car_2.zip`) | **CC0 1.0** ("not mandatory https://lyricsz-assets.itch.io/") | 40 KB | 8,011 | gltfpack meshopt, 플레이어 리그·번호판·클러스터 추가(단일 메시 — 바퀴 회전 없음) |

## 18. V3.3 도구·스크립트
- `tools/prep_v33_cars.py` — V3.3 차종 다운로드 URL·FBX→GLB 변환·gltfpack 압축 절차 기록(재현용)
- `tools/capture_v33.py` — V3.3 검수 스크린샷 6장
- `tools/functest.py` — V3.3 체크 19개 추가(총 134)
- `gltfpack 1.3`(meshoptimizer, MIT) · 변환용 three.js r170 `FBXLoader`/`GLTFExporter`/`fflate`(MIT) — 런타임 번들에 포함되지 않는 빌드 도구

## 19. V4.0 Poly Haven CC0 PBR 텍스처 — 14장 (`assets/tex/`, 544 KB)
출처: **Poly Haven** (https://polyhaven.com) — 사이트 전체 **CC0 1.0 Public Domain** (상업 이용·수정·재배포 무제한, 출처 표기 의무 없음; 여기 기록은 재현·추적용). 1k JPG를 직접 내려받아(`https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/{name}/{name}_{kind}_1k.jpg`) `tools/prep_v40_assets.py`로 512px 리사이즈·JPEG 품질 82로 재인코딩. 원본 파일은 저장소에 포함하지 않음(`.tmp/dl/` 임시, 배포 제외).

| 파일 (`assets/tex/`) | Poly Haven 에셋 | 맵 | 용도 |
|---|---|---|---|
| `asphalt_rough.jpg` | **Asphalt 04** (`asphalt_04`) | Roughness | 도심/해안 도로 `roadAsphaltMat.roughnessMap` (웅덩이 반사 제어) |
| `asphalt_ao.jpg` | **Asphalt 04** (`asphalt_04`) | AO | 도로 `aoMap` (접지부 음영) |
| `wood_floor_diff.jpg` / `wood_floor_nor_gl.jpg` / `wood_floor_rough.jpg` | **Herringbone Parquet** (`herringbone_parquet`) | Albedo / Normal(GL) / Roughness | 실내 플로어(허링본) PBR |
| `marble_diff.jpg` / `marble_nor_gl.jpg` / `marble_rough.jpg` | **Marble 01** (`marble_01`) | Albedo / Normal(GL) / Roughness | 침대 헤드보드 feature wall·주방 카운터/백스플래시·나이트스탠드 상판 |
| `plaster_diff.jpg` / `plaster_nor_gl.jpg` / `plaster_rough.jpg` | **Plastered Wall** (`plastered_wall`) | Albedo / Normal(GL) / Roughness | 실내 벽면(플라스터) PBR |
| `cedar_diff.jpg` / `cedar_nor_gl.jpg` / `cedar_rough.jpg` | **Wood Planks** (`wood_planks`) | Albedo / Normal(GL) / Roughness | 실내 시더 주방·문·미디어 콘솔 상판 |

- 기존 V3.2 `asphalt_diff.jpg` / `asphalt_nor_gl.jpg`, `tunnel_concrete_*`, `shelter_wood_*`, `coast_rock_*`(7장)와 같은 Poly Haven CC0 출처(§3·§8·§11의 Poly Haven 항목과 동일 정책)이며, V4.0은 위 14장을 추가한 것.
- **V4.0 신규 절차형(코드 생성) 텍스처** — 외부 에셋 아님, 라이선스 제약 없음: 1024px 유리 커튼월 파사드 4종(albedo+emissive), 1024×320 상점 스트립 4종, 640×160·160×512 모던 간판 12종, 256px 다크 슬레이트 보도 블록, 맨홀/배수구/그레이트 캔버스, 딥 네이비 도심 하늘(별·지평선 글로우), 1024×512 실내 파노라마 뷰 4종(알파인/해안/숲/도심), TV 화면.
- 도구: `tools/prep_v40_assets.py` (다운로드 URL·리사이즈 기록), `tools/capture_v40.py` (V4.0 검수 스크린샷 20장).


## 20. V4.1.3 실사형 33종 전면 교체 — tevy.dev 23 · mint.gg 9 · Khronos Car Concept 1 (`assets/cars/`, 15.1 MB)

V4.1.3은 저폴리 33종(§15 Kenney 18 · §16 rgsdev 13 · §17 OGA 2)을 아래 실사형 GLB 33종으로 전면 교체했습니다. 전 파일 **glTF 2.0 + meshopt(EXT_meshopt_compression, `gltfpack` 1.3, MIT) + KHR_mesh_quantization + WebP 내장 텍스처**, 정면 +Z · 위 +Y · 바닥 y=0 · 단위 m. 원본·변환·검증 기록은 `assets/cars_realistic_staging/staging_manifest.json`과 `STAGING_REPORT.md`, 재현 도구는 `assets/cars_realistic_staging/_tooling/`에 있습니다.

### 20-1. 라이선스 요약

| 제공처 | 수 | 라이선스 | 표기 의무 | 표기문 |
|---|---:|---|---|---|
| **tevy.dev** (https://tevy.dev) | 23 | **CC0 1.0 Universal** (원본 GLB `asset.copyright = "CC0 1.0, https://tevy.dev"`) | 없음(권장 표기) | `"<원제목>" by tevy.dev (https://tevy.dev/models/<slug>), CC0 1.0` |
| **mint.gg** (https://mint.gg) | 9 | **CC0 1.0 Universal** (사이트 전체 "All are CC0", GLB 내부 라이선스 필드 없음 → 출처 URL 기록) | 없음(권장 표기) | `"<원제목>" by Mint (https://mint.gg/free-3d-models/<slug>), CC0 1.0` |
| **Khronos glTF-Sample-Assets — Car Concept** (`k_race_future`) | 1 | **CC BY 4.0** — © 2024 Darmstadt Graphics Group GmbH, model & textures by Eric Chadwick (원작 "Free Concept Car 004 (CC0)" by Unity Fan). Khronos/3D Commerce 로고는 라이선스 제외 → 로고 텍스처 전부 제거 | **필수** | `"Car Concept" © 2024 Darmstadt Graphics Group GmbH — model & textures by Eric Chadwick, CC BY 4.0 (Khronos glTF-Sample-Assets); 로고 제거·노드명 변경·meshopt/WebP 압축(수정됨)` |

- 비상업(NC)·변경금지(ND)·ShareAlike(SA)·출처 불명/추출본: **0건**. 33종 전부 상업 배포 가능 라이선스.
- **CC BY 4.0 필수 표기(게임 내 `k_race_future` / 「퓨처 레이스카」)**: `"Car Concept" © 2024 Darmstadt Graphics Group GmbH — model & textures by Eric Chadwick, CC BY 4.0 (Khronos glTF-Sample-Assets); 로고 제거·노드명 변경·meshopt/WebP 압축(수정됨)` — 원본 `KhronosGroup/glTF-Sample-Assets/Models/CarConcept` (https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept). 라이선스 원문 https://creativecommons.org/licenses/by/4.0/.
- 각 엔트리의 `license_url`·`page_url`·`download_url`·`original_sha256`·`credit_line`은 `staging_manifest.json`에 기록.

### 20-2. 교체 33종 목록

| 파일 (`assets/cars/`) | 게임 이름 | 원제목 | 작성자 | 출처 페이지 | 라이선스 | 원본 SHA256 | 크기 | tris |
|---|---|---|---|---|---|---|---|---:|---:|
| `k_ambulance.glb` | 구급차 밴 | Ambulance | tevy.dev | https://tevy.dev/models/ambulance | CC0 1.0 Universal | 5d4ad6f2300a… | 494 KB | 29976.0 |
| `k_delivery.glb` | 배달 밴 | High-Roof Delivery Van | tevy.dev | https://tevy.dev/models/delivery-van | CC0 1.0 Universal | 1d76ab54664f… | 240 KB | 28059.0 |
| `k_firetruck.glb` | 소방차 | Fire Engine | tevy.dev | https://tevy.dev/models/fire-engine | CC0 1.0 Universal | 66c0785638ed… | 709 KB | 48539.0 |
| `k_garbage_truck.glb` | 청소 트럭 | Garbage Truck | tevy.dev | https://tevy.dev/models/garbage-truck | CC0 1.0 Universal | 18a17910c7f4… | 533 KB | 32441.0 |
| `k_hatchback_sports.glb` | 스포츠 해치백 | Rally Car | tevy.dev | https://tevy.dev/models/rally-car | CC0 1.0 Universal | 1497cd91a3d7… | 404 KB | 44853.0 |
| `k_sedan_sports.glb` | 스포츠 세단 GT | Electric Grand Tourer | tevy.dev | https://tevy.dev/models/electric-gt | CC0 1.0 Universal | 2e436afb1791… | 660 KB | 71413.0 |
| `k_sedan.glb` | 시티 세단 | Family Sedan | tevy.dev | https://tevy.dev/models/family-sedan | CC0 1.0 Universal | 0f5f333d67d7… | 648 KB | 81176.0 |
| `k_suv_luxury.glb` | 시티 럭셔리 SUV | Mid-Size SUV | tevy.dev | https://tevy.dev/models/suv | CC0 1.0 Universal | f18997c19ba8… | 281 KB | 34498.0 |
| `k_suv.glb` | 오프로드 SUV | Military Utility Vehicle | tevy.dev | https://tevy.dev/models/military-utility-vehicle | CC0 1.0 Universal | 309cefda2f13… | 568 KB | 32463.0 |
| `k_tractor.glb` | 트랙터 | Farm Tractor | tevy.dev | https://tevy.dev/models/farm-tractor | CC0 1.0 Universal | 6ed4708c1dc5… | 392 KB | 30956.0 |
| `k_van.glb` | 시티 밴 | Kei Van | tevy.dev | https://tevy.dev/models/kei-van | CC0 1.0 Universal | 543d6fbabe25… | 243 KB | 25353.0 |
| `k_taxi.glb` | 노란 택시 | Yellow Taxi Cab | tevy.dev | https://tevy.dev/models/yellow-taxi | CC0 1.0 Universal | 6d114a2a0ea3… | 260 KB | 31001.0 |
| `k_police.glb` | 폴리스 크루저 | Police Patrol Car | tevy.dev | https://tevy.dev/models/police-car | CC0 1.0 Universal | 4d238793deac… | 383 KB | 41581.0 |
| `rgs_bus.glb` | 시티 버스 | Low-Floor City Bus | tevy.dev | https://tevy.dev/models/city-bus | CC0 1.0 Universal | 179db489f1b3… | 255 KB | 31344.0 |
| `redcar.glb` | 레드 컴팩트 | Five-Door Hatchback | tevy.dev | https://tevy.dev/models/hatchback | CC0 1.0 Universal | cda4c23764d2… | 280 KB | 34664.0 |
| `rgs_muscle.glb` | 머슬 쿠페 | Muscle Car | tevy.dev | https://tevy.dev/models/muscle-car | CC0 1.0 Universal | ecf099c15c25… | 350 KB | 40005.0 |
| `rgs_pickup.glb` | 픽업트럭 | Crew-Cab Pickup | tevy.dev | https://tevy.dev/models/pickup-truck | CC0 1.0 Universal | aad5d59ed3c8… | 291 KB | 33320.0 |
| `rgs_sedan.glb` | 클래식 세단 | City Taxi | tevy.dev | https://tevy.dev/models/city-taxi | CC0 1.0 Universal | 26f1e267a4e6… | 267 KB | 29822.0 |
| `rgs_sports.glb` | 스포츠 쿠페 90 | Classic 1970s Coupe | tevy.dev | https://tevy.dev/models/classic-coupe | CC0 1.0 Universal | 4d9a56a83a27… | 346 KB | 40564.0 |
| `rgs_truck.glb` | 대형 카고 트럭 | Semi Truck and Trailer | tevy.dev | https://tevy.dev/models/semi-truck | CC0 1.0 Universal | d3802b970402… | 580 KB | 39906.0 |
| `rgs_van.glb` | 카고 밴 | Cyber Cargo Van | tevy.dev | https://tevy.dev/models/cargo-hauler-van | CC0 1.0 Universal | 56de9040178e… | 451 KB | 24558.0 |
| `lyricsz_jeep.glb` | 블루 지프 4x4 | Off-Road 4x4 | tevy.dev | https://tevy.dev/models/offroad-4x4 | CC0 1.0 Universal | 5792e0de5f06… | 564 KB | 32650.0 |
| `rgs_suv.glb` | 패밀리 SUV | Family Minivan | tevy.dev | https://tevy.dev/models/family-minivan | CC0 1.0 Universal | 8d53e73feee0… | 764 KB | 94731.0 |
| `k_delivery_flat.glb` | 플랫 배달 밴 | Compact Pickup Truck | Mint (mint.gg) free library — Mint original | https://mint.gg/free-3d-models/compact-pickup-truck | CC0 1.0 Universal | 3ee430109dae… | 424 KB | 19786.0 |
| `k_truck.glb` | 카고 트럭 | White Box Truck | Mint (mint.gg) free library — Mint original | https://mint.gg/free-3d-models/white-box-truck | CC0 1.0 Universal | 3470e2137bf9… | 404 KB | 19880.0 |
| `k_truck_flat.glb` | 플랫베드 트럭 | Flatbed Truck | Mint (mint.gg) free library — Mint original | https://mint.gg/free-3d-models/flatbed-truck | CC0 1.0 Universal | 12e6ff74dd9c… | 471 KB | 19000.0 |
| `rgs_ambulance.glb` | 구급차 (레트로) | Vintage Ambulance | Mint (mint.gg) free library — Mint original | https://mint.gg/free-3d-models/vintage-ambulance | CC0 1.0 Universal | 1ad54381d874… | 470 KB | 19538.0 |
| `rgs_firetruck.glb` | 소방 밴 | Heavy Rescue Fire Truck | Mint (mint.gg) free library — Mint original | https://mint.gg/free-3d-models/heavy-rescue-fire-truck | CC0 1.0 Universal | f6607e228f8e… | 470 KB | 19290.0 |
| `rgs_limousine.glb` | 스트레치 리무진 | Black Stretch Limousine | Mint (mint.gg) free library — Mint original | https://mint.gg/free-3d-models/black-stretch-limousine | CC0 1.0 Universal | 311e82ed386f… | 430 KB | 19684.0 |
| `rgs_monster_truck.glb` | 몬스터 트럭 | Blue Monster Truck | Mint (mint.gg) free library — Mint original | https://mint.gg/free-3d-models/blue-monster-truck | CC0 1.0 Universal | 8f77b70f2b47… | 546 KB | 19446.0 |
| `rgs_hatchback.glb` | 컴팩트 해치백 | 1990s Compact Hatchback | Mint (mint.gg) free library — Mint original | https://mint.gg/free-3d-models/1990s-compact-hatchback | CC0 1.0 Universal | 8b51aa67ae73… | 404 KB | 19734.0 |
| `k_race.glb` | 클래식 레이스카 | Vintage Grand Prix Race Car | Mint (mint.gg) free library — Mint original | https://mint.gg/free-3d-models/vintage-grand-prix-race-car | CC0 1.0 Universal | 06dfc38ab244… | 474 KB | 19712.0 |
| `k_race_future.glb` | 퓨처 레이스카 | Car Concept | Eric Chadwick / Darmstadt Graphics Group GmbH (© 2024); 원본 모델 "Free Concept Car 004 (CC0)" by Unity Fan | https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept | CC BY 4.0 | c272098089d7… | 1399 KB | 117580.0 |

### 20-3. 파생(수정) 내역 — 정직 표기

1. **`rgs_sedan` (tevy City Taxi → 클래식 세단)** — 원본의 지붕 택시등(`roof_sign`) 노드·재질 제거. CC0 합법 파생. 실내·4륜 노드 유지.
2. **`lyricsz_jeep` (tevy Off-Road 4x4 → 블루 지프 4x4)** — `body_color` 아틀라스에서 탄/올리브 계열 픽셀만 로열 블루(hue 0.605)로 HSV 선택 변환(크롬·유리·타이어·라이트 보존). CC0 합법 파생.
3. **`k_race_future` (Khronos Car Concept, CC BY 4.0)** — Khronos 로고 텍스처(라이선스판 baseColor + Mirror·Brake·Rim·Hardware 등 emissiveTexture 6개 재질) 제거, 라이선스판을 무지 플레이트(#d1d6de)로 대체, `KHR_materials_variants`(3종 도색 변형) 제거 후 기본 Carmine 유지, 노드명 `WheelFrontL/RearL/RearR→Wheel_FL/FR/RL/RR` · `InteriorSteeringCylinder→Steering_Wheel`. 표기 의무 이행(위 20-1).
4. **공통(33종)** — `gltfpack 1.3`(MIT): `-cc -km -kn -tw -tq 8 -ts 0.5 -tl 1024 -si … -se …` meshopt + KHR_mesh_quantization + WebP 재인코딩·면 감소. tevy 원본 KTX2(Basis) 텍스처는 1024 px 이하 RGBA로 디코드해 WebP로 재내장(KTX2 로더 불필요). mint 원본은 2048→1024 px, 실차 길이로 노드 scale/translation 정규화. `k_truck`(White Box Truck)은 180° 회전 보정.
5. **V4.1.3 런타임 재질·실내 가공(`src/car.js` `makeRealisticPlayerCar`)** — 원본 파일은 손대지 않고 게임 런타임에서 재질을 덮어쓰니다: 클리어코트 도장(clearcoat 1.0/0.04, roughness 0.22, metalness 0.55, env 1.25), 반사 유리(#070b10, opacity 0.34, metalness 0.55, roughness 0.05, depthWrite false), 메탈릭 휠(0.92/0.24/env 1.4), 고무 타이어(roughness 0.85, ×0.72), 발광 램프(head 2.4 #fff0d0 · tail 2.2 #ff1408 · amber 0.9 #ff8a1a), mint 9종 단일 아틀라스는 `MeshPhysicalMaterial` clearcoat 1.0/0.05. 실내 재질은 매트 알칸타라·가죽 톤으로 마감, 실내 메쉬가 없는 13종은 코드 제작 공용 1인칭 대시보드 리그, 3종은 보닛뷰(§README V4.1.3 5항).

### 20-4. V4.1.3 도구·스크립트

- `tools/gen_car_meta.py` — `staging_manifest.json` → `src/car_meta.js` (재질 역할·interior/atlas·실측 치수)
- `tools/capture_gallery_v413.py` + `tools/gallery_studio.html` — 46종 스튜디오 갤러리 렌더·컨택트 시트 4장
- `tools/capture_v413.py` — 1인칭 컷 7장 · 직업 현장 컷 2장
- `assets/cars_realistic_staging/_tooling/{build_all,unktx_run,render_previews,gen_manifest,gen_report}.py` — 원본 다운로드·변환·검증(재현용)

## 21. V4.1.4 Sketchfab CC BY 4.0 클린 모델 10종 편입 (`assets/cars/`, 8 슬롯 교체 + 여분 2종 → 48종)

V4.1.4는 V4.1.3에서 미뤄 둔 **Sketchfab 무료 CC BY 4.0 차량 10종**을 편입했습니다. 전 파일 **glTF 2.0 + meshopt(EXT_meshopt_compression, `gltfpack` 1.3, MIT) + KHR_mesh_quantization + WebP 내장 텍스처**, 정면 +Z · 위 +Y · 바닥 y=0 · 단위 m로 정규화(다운로드·변환·검증 기록: `assets/cars_sketchfab_staging/sketchfab_manifest.json` · `SKETCHFAB_REPORT.md` · `_verify/`). 원본 파일은 손대지 않고 게임 런타임(`src/car.js` `makeRealisticPlayerCar`)에서 재질·실내를 다듬습니다.

### 21-1. 라이선스 요약

| 라이선스 | 수 | 표기 의무 | 프로비넌스 경고 |
|---|---:|---|---|
| **CC BY 4.0** (http://creativecommons.org/licenses/by/4.0/) | 10 | **필수** — 작성자·원제목·출처 URL·라이선스·변경 사실 | 없음(클린 검증 통과 10종만 편입) |
| 제외 (편입 안 함) | 8 | — | `provenance_warning` — BlackSnow02 6종 · desirefx 2종 (아래 21-4) |

- 비상업(NC)·변경금지(ND)·ShareAlike(SA)·출처 불명: **0건**.
- CC BY 4.0 의무 표기문은 게임 내 `src/car_meta.js` 각 엔트리의 `credit` 필드에 그대로 들어 있으며, 형식은 `"<원제목> by <작성자> (@핸들) — <Sketchfab 페이지 URL> — CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/) — modified: normalized (+Z front, y=0, m), simplified & compressed with gltfpack (meshopt+WebP)"` 입니다.

### 21-2. 편입 10종 목록 (전부 CC BY 4.0)

| 게임 슬롯 (`assets/cars/`) | 게임 이름 | 원제목 | 작성자 | 출처 페이지 | 원본 SHA256(변환 후) | 크기 | tris | 원본 대비 |
|---|---|---|---|---|---|---:|---:|---|
| `rgs_monster_truck.glb` (교체) | 몬스터 트럭 빅풋 | [Monster Truck Game] Bootleg Bigfoot | Jorma Rysky (@Rysky) | https://sketchfab.com/3d-models/monster-truck-game-bootleg-bigfoot-33098ac994d7437f83c235033b849bc6 | 7df5d0f74550… | 1,092 KB | 9,915(리그 계측) | 21,733 tris → 감면 |
| `k_race.glb` (교체) | 클래식 F1 레이스카 | McLaren MP4/5 \|\| Formula 1 | dark_igorek (@dark_igorek) | https://sketchfab.com/3d-models/mclaren-mp45-formula-1-3059d4532ecd48ca8da41e1cac971f22 | 82b69a8c1fc0… | 1,388 KB | 44,929 | 실내 FULL · 스티어링 휠 노드 |
| `k_truck.glb` (교체) | 카고 박스 트럭 | International DuraStar Box Truck 2axle | Nieve5677 (@niev) | https://sketchfab.com/3d-models/international-durastar-box-truck-2axle-07ee7083d8a44c27a8af7cf23fe0666f | 6c3fe8ec5caa… | 379 KB | 54,259 | 실내 없음 → 공용 1p 리그 |
| `k_truck_flat.glb` (교체) | 빈티지 플랫베드 | 1938 Vairogs V8 flatbed truck (Ford based) | Libau Media (@robinmikart) | https://sketchfab.com/3d-models/1938-vairogs-v8-flatbed-truck-ford-based-1986239266ee44c788fd6effe4055704 | acd83a985eea… | 1,514 KB | 30,619 | 실내 FULL |
| `k_delivery_flat.glb` (교체) | 픽업 (포드 레인저) | Ford Ranger Next-Gen 2023 Sport | Asadawut.Kaewma (@Asadawut.Kaewma) | https://sketchfab.com/3d-models/ford-ranger-next-gen-2023-sport-e93ac097ee9a46a4a9decca9aceed03c | dadcb9382ce0… | 308 KB | 37,441 | 실내 없음 → 공용 1p 리그 |
| `rgs_ambulance.glb` (교체) | 구급차 (GAZelle) | 2024 Gazel NEXT Ambulance | Res1n (@Res1n) | https://sketchfab.com/3d-models/2024-gazel-next-ambulance-dc57ce22945a4a3992a9483dbd19824b | 36773ecdc777… | 751 KB | 104,654 | 실내 없음 → 공용 1p 리그 |
| `k_police.glb` (교체) | 경찰 머스탱 | 2016 \| Ford Mustang Police Barricade | kevin (ケビン) (@sohyalebret) | https://sketchfab.com/3d-models/2016-ford-mustang-police-barricade-d54ad13ac57d41c28479db79009ae71e | d8ad449a1d11… | 533 KB | 53,844 | 실내 없음 → 공용 1p 리그 · 원본 앞뒤 반전(런타임 180° 보정) |
| `k_race_future.glb` (교체) | 하이퍼카 (세나) | 18' McLaren Senna Crxw Widebody Kit (Animated) | crxw.cgi (@crxwdesign) | https://sketchfab.com/3d-models/18-mclaren-senna-crxw-widebody-kit-animated-5d1f14a4b68b47c8aa65b7a8f1bb4c5a | 0f1cbc9ff90b… | 1,120 KB | 67,653 | 실내 FULL · 원본 앞뒤 반전(런타임 180° 보정) |
| `ferrari_288_gto.glb` (여분) | 페라리 288 GTO | Ferrari 288 GTO | Randomness (@throwbackthursdaymodels) | https://sketchfab.com/3d-models/ferrari-288-gto-e83da098149746b5a3ba6f1661645b09 | b2835dabf2ff… | 567 KB | 43,849 | 실내 FULL |
| `lamborghini_centenario.glb` (여분) | 람보르기니 센테나리오 | Lamborghini Centenario LP-770 Interior SDC | SDC PERFORMANCE™️ (@Lambo_SC04) | https://sketchfab.com/3d-models/lamborghini-centenario-lp-770-interior-sdc-d679af35b5694301a185c7454a700c73 | a980a22240af… | 1,196 KB | 64,274 | 실내 FULL · 스티어링 노드 |

- 합계 10종 **8,847 KB (8.64 MB)**, 48종 로스터(911 + vinish 12 + tevy 22 + mint 3 + Sketchfab 10).
- V4.1.3에서 편입한 8개 슬롯의 구 모델(tevy/mint/Khronos)은 git 이력에 보존됩니다(§20 · V4.1.3 README 참고).

### 21-3. 파생(수정) 내역 — 정직 표기 (CC BY 4.0 "변경 사실" 고지)

1. **공통(10종)** — `gltfpack 1.3`(MIT): meshopt + KHR_mesh_quantization + WebP 재인코딩, 면 감면(`simplify_ratio`), 실차 치수로 정규화(정면 +Z · 바닥 y=0 · 단위 m). 일부 모델의 애니메이션 트랙(서스펜션·도어)과 불필요한 노드는 제거(원제목에 (Animated)/Interior가 있는 2종 포함).
2. **런타임 방향 보정** — `k_race_future`(세나)와 `k_police`(머스탱)는 원본 GLB가 **뒤를 앞으로** 저작되어, 게임에서 `meta.flip: true`(180° 반전)로 정면을 진행 방향으로 맞춥니다(파일 자체는 다른 모델과 동일하게 +Z 정면 정규화 그대로). `k_police`는 제목이 `2016 | …`로 시작해 파이프 문자가 포함됨.
3. **런타임 재질 가공 (`src/car.js` `makeRealisticPlayerCar`)** — 원본 파일은 손대지 않고 게임에서 재질을 덮어씁니다: 부위별 paint(클리어코트)·glass·rim·tire·head 역할만 매니페스트 기준으로 안전 지정(애매한 램프는 원본 유지 — 예: `k_police` 램프·`k_truck` redglass·`k_race_future` 휠), `k_truck_flat` 핸들(`white`·`bakelite`)은 다크 톤(#29201c), `k_race_future` 실내 서브트리(interior/seat)는 매트 다크(`cabinMatte`).
4. **VRAM·전송 최적화** — V4.1.3과 동일한 lazy 로딩(LRU 8) + 전용 압축(gltfpack meshopt+WebP).

### 21-4. 이번 편입에서 **제외**한 8종 (권리 리스크 — 상업 배포 안전 우선)

`sketchfab_manifest.json`에 `provenance_warning`이 찍힌 아래 8종은 **편입하지 않았습니다**(V4.1.3의 구 모델·메타 그대로 유지, 스테이징 폴더에만 보관). 사용자 별도 승인 전까지 손대지 않습니다.

- **BlackSnow02 6종** — `rgs_limousine`(Rolls-Royce Ghost) · `rgs_hatchback` · `k_sedan_sports` · `k_suv_luxury` · `k_sedan` · `rgs_sports`
- **desirefx.me 2종** — `rgs_muscle` · `rgs_firetruck`
- **스테이징 파일만 보관(미편입)**: `extra_porsche_911_930_lexyc.glb` · `extra_porsche_911_930_lionsharp.glb` (Porsche 911 930 2종 — 여분 로스터에는 페라리·센타나리오 2종을 택함)

### 21-5. V4.1.4 도구·스크립트

- `tools/gen_car_meta.py` — realistic/sketchfab 매니페스트 병합 → `src/car_meta.js` (eye·pitch·flip·darkMats·cabinMatte·noVirtualMirror 오버라이드 포함)
- `tools/capture_gallery_v414.py` + `tools/gallery_studio.html` — 교체 8종·여분 2종 스튜디오 렌더 + `shots/car_gallery_v414/` 시트 3장
- `tools/capture_v414.py` — 테스트 모드·시승 합성 컷 1장 + 1인칭 운전석 컷 4장
- `assets/cars_sketchfab_staging/` — 원본 다운로드·변환·검증 매니페스트(`sketchfab_manifest.json`)·리포트·검증 시트(`_verify/`) (배포 번들에는 미포함)

## 22. V4.1.6  클린 CC BY 4.0 8종 전면 교체 (`assets/cars/`, 8 슬롯 → 48종 유지)

V4.1.4에서 프로비넌스 경고로 **제외**했던 8개 슬롯(BlackSnow02 6종 + desirefx 2종)을, 스테이징 `assets/cars_clean_replace_staging/`에 별도로 모아 둔 **클린 CC BY 4.0 Sketchfab 모델 8종**으로 전면 교체했습니다(§21-4의 제외 8종은 계속 미편입). 전 파일 **glTF 2.0 + meshopt(EXT_meshopt_compression, gltfpack 1.3) + KHR_mesh_quantization(+WebP 내장 5종)**, 정면 +Z · 위 +Y · 바닥 y=0 · 단위 m 정규화(다운로드·변환·검증 기록: `assets/cars_clean_replace_staging/clean_replace_manifest.json` · `CLEAN_REPLACE_REPORT.md` · `preview_clean_8.jpg` — 출처·댓글·노드 스캔 0건 클린). 원본 파일은 손대지 않고 게임 런타임(`src/car.js` `makeRealisticPlayerCar`)에서 재질·실내를 다듬습니다.

### 22-1. 라이선스 요약

| 라이선스 | 수 | 표기 의무 | 소스 |
|---|---:|---|---|
| **CC BY 4.0** (https://creativecommons.org/licenses/by/4.0/) | 8 (교체분) | **필수** — 원제목·작성자·핸들·출처 URL·라이선스·변경 사실 | Sketchfab 공개 CC BY 4.0 8종 (원본 — 다운로드 시 라이선스 표기 확인) |
| 제외 유지 (편입 안 함) | 8 | — | BlackSnow02 6종 · desirefx 2종 (계속 미편입 · 스테이징에만 보관) |

- 비상업(NC)·변경금지(ND)·ShareAlike(SA)·출처 불명: **0건**.
- 크레딧 원문은 `src/car_meta.js` 각 엔트리의 `credit` 필드 — 형식은 §21-1과 동일하게 `"<원제목> by <작성자> (@핸들) — <Sketchfab 페이지 URL> — CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/) — modified: normalized (+Z front, y=0, m), simplified & compressed with gltfpack (meshopt+WebP)"`. 인앱 `라이선스 · 크레딧` 모달(`credits_view.js`)이 이 필드를 그대로 읽어 **48행 = CC BY 4.0 31 · CC0 1.0 17**(V4.1.5: 23 · 25)로 자동 표시합니다.

### 22-2. 교체 8종 목록 (전부 CC BY 4.0)

| 게임 슬롯 (`assets/cars/`) | 게임 이름 | 원제목 | 작성자 | 출처 페이지 | SHA256 | 크기 | tris | 실내 → 1p 방식 |
|---|---|---|---|---|---|---|---:|---:|---|
| `rgs_limousine.glb` (교체) | 플래그십 세단 (구 스트레치 리무진) | Rolls Royce Ghost | kurojishi (@kurojishi) | https://sketchfab.com/3d-models/rolls-royce-ghost-1f614e803fc24946b83bdc2dd9926d62 | `0f65b3e0a760…` | 1018.3 KB | 59,836 | partial → FULL 아님(부분) → 자체 실내 1p, 우측 운전(RHD) |
| `rgs_hatchback.glb` (교체) | 컴팩트 해치백 | Honda Civic Type-R | shindedhirendra780 (@shindedhirendra780) | https://sketchfab.com/3d-models/honda-civic-type-r-770a5c9b025449f59769d8cd27d915bb | `51e4abba032c…` | 242.7 KB | 49,928 | none → 실내 없음 → 공용 1p 리그 |
| `k_sedan_sports.glb` (교체) | 스포츠 세단 GT | BMW M3 Sedan topaz blue car | stefrolland (@stefrolland) | https://sketchfab.com/3d-models/bmw-m3-sedan-topaz-blue-car-981462d1149b48628fc3d8d993a3f959 | `1da4b740f383…` | 860.5 KB | 99,630 | full → 실내 FULL → 자체 실내 1p (BMW 핸들 노드 Object_95) |
| `k_suv_luxury.glb` (교체) | 시티 럭셔리 SUV | Range Rover Sport 2018 | diw3d (@diwdiw) | https://sketchfab.com/3d-models/range-rover-sport-2018-d1fe581b3baf4af89275e9aa9a1392e2 | `43807b8b35a4…` | 1306.8 KB | 64,970 | none → 실내 없음 → 공용 1p 리그 |
| `k_sedan.glb` (교체) | 시티 세단 | BMW 525i | Xico CGI (@XicoCGI) | https://sketchfab.com/3d-models/bmw-525i-0f017b95016c40b9838d2e6924252137 | `bf0094dbf795…` | 689.8 KB | 90,419 | partial → 부분 실내 → 자체 실내 1p (interior 톤 다운) |
| `rgs_sports.glb` (교체) | 스포츠 쿠페 90 | Mazda RX-7 | wallon (@realwallon) | https://sketchfab.com/3d-models/mazda-rx-7-45cb02e634ed477a9a04bb19813443f2 | `7223aee3235e…` | 831.3 KB | 60,525 | none → 실내 없음 → 공용 1p 리그 (JDM 우측 운전) |
| `rgs_muscle.glb` (교체) | 머슬 쿠페 | Ford Mustang Shelby GT500 | Jiaxing (@saitoyang) | https://sketchfab.com/3d-models/ford-mustang-shelby-gt500-0eaa7a16796540f29461ddae05ecdeb3 | `8c7992ee30f9…` | 579.2 KB | 75,791 | full → 실내 FULL → 자체 실내 1p (GT500Steer) |
| `rgs_firetruck.glb` (교체) | 에어리얼 소방차 (구 소방 밴) | FireEngine Сourse work for XYZ | Bestolkovaya (@Bestolkovaya) | https://sketchfab.com/3d-models/fireengine-ourse-work-for-xyz-6f397b3329944446a283a532beade71d | `86a3c6d5acfb…` | 567.8 KB | 52,905 | none → 실내 없음 → 공용 1p 리그 |

- 합계 8종 **5785.8 KB (5.65 MB)**, 48종 로스터(911 + vinish 12 + tevy 17 + Sketchfab 18 · mint.gg 0). 교체 전 8슬롯의 구 모델(tevy 5 · mint 3)은 git 이력에 보존됩니다(§20 · V4.1.3 README 참고).
- `rgs_firetruck`은 에어리얼 래더 소방차(11.00 m)로, 구 '소방 밴'(7.50 m)의 슬롯을 그대로 씁니다(치수·물리·서브 문구 갱신).

### 22-3. 파생(수정) 내역 — 정직 표기 (CC BY 4.0 "변경 사실" 고지)

1. **공통(8종)** — `gltfpack 1.3`(MIT): meshopt + KHR_mesh_quantization + WebP 재인코딩, 면 감면(`simplify_ratio` 0.048~0.383), 실차 치수로 정규화(정면 +Z · 바닥 y=0 · 단위 m, XZ 중심 0). 원본 텍스처·재질은 유지하되 필요 없는 애니메이션/노드 정리. **`rgs_limousine`(Ghost)은 텍스처 67장이 1024²(원본 2048/4096²)라 VRAM 281 MB(밀림 포함 ~375 MB)로 스마트폰에 과해, 512² 로 다시 인코딩(−ts 0.25 −tl 512) → VRAM 70 MB · 파일 1,043→708 KB**(형상·치수 동일, 텍스처 해상도만 절반).
2. **런타임 재질 가공 (`src/car.js` `makeRealisticPlayerCar`)** — 부위별 paint·glass·rim·tire·head·tail·amber·caliper 역할만 매니페스트 기준으로 지정(애매한 공용 재질은 승격하지 않음 — 예: RX-7 `wheel`, 525i 로고 `logo`, M3 `chrome_ok`은 림 겸 크롬 트림으로 rim 지정, 소방차 `Silver` 미승격).
3. **런타임 실내·카메라 보정** — `k_sedan_sports`(BMW M3) · `rgs_muscle`(GT500) · `k_sedan`(BMW 525i) · `rgs_limousine`(Ghost)는 모델 자체 실내를 1p로 사용(`meta.eye`·`meta.cockpitPitch`, Ghost는 우측 운전 +0.40, 525i는 `darkMats ["interior"]`로 크림 톤 다운, GT500은 작가가 순흑으로 남긴 leather/seat/roll을 다크 차콜(0.022/0.024/0.028)로 lift, 4종 모두 자체 룸미러 → 가상 룸미러 숨김). `rgs_hatchback` · `k_suv_luxury` · `rgs_sports` · `rgs_firetruck`은 공용 1p 리그(소방차는 닫힌 흰 캡 셸 `polySurface261` 계열 메시를 1p에서만 숨김, RX-7은 자체 정지 핸들 토러스 `Pure_Black`을 1p에서만 숨김).
4. **바퀴 피벗** — 4종(k_suv_luxury `FL Wheel_24`…, k_sedan `DEF-Wheel.Ft.L_01`…, rgs_sports `front left wheel`…, rgs_muscle `GT500WheelFtL`…)은 실제 휠 그룹 4개를 회전 피벗에 연결, 나머지 OBJ 병합 4종은 기존과 동일하게 폴백 피벗. GT500은 휠 bbox를 정밀(precise) 박스로 계측해 4륜 반지름 0.348~0.354 m로 통일.
5. **`rgs_firetruck` / `rgs_muscle` 정밀 bbox** — 소방차는 회전 서브노드 때문에 빠른 AABB가 6.35×4.1×11.47 m로 부풀어 `meta.preciseBBox`로 정밀 박스(2.37×2.82×11.00 m)를 사용.

### 22-4. V4.1.6 도구·스크립트

- `tools/gen_car_meta.py` — clean 매니페스트까지 병합(`CLEAN_SLOTS` 재질 역할 · `CLEAN_OVERRIDE` interior/eye/pitch/steerNode/liftMats/cockpitHide*/preciseBBox/darkMats/noVirtualMirror) → `src/car_meta.js`
- `tools/capture_gallery_v416.py` + `tools/gallery_studio.html` — 교체 8종 스튜디오 갤러리 `shots/v416_swapped_8_gallery.png`
- `tools/capture_v416.py` — 1인칭 컷 `shots/v416_cockpit_m3.png` · `shots/v416_cockpit_gt500.png` 등
- `assets/cars_clean_replace_staging/` — 원본 다운로드·변환·검증 매니페스트(`clean_replace_manifest.json`)·리포트(`CLEAN_REPLACE_REPORT.md`) (배포 번들에는 미포함)

---

## 23. V4.2.0 Poly Haven CC0 1.0 비차량 프롭 16종 (`assets/noncar/`, 14.34 MB)

V4.2.0 본체 통합: 거리(5) · 실내(6) · 서킷/자연(4) · 직업(1). 전부 **Poly Haven** 공개 API에서 받은 **CC0 1.0 (Public Domain)** 모델(출처 표기 의무 없음 — 권장으로 아래 기록 유지). gltfpack 1.3 `-cc -km -kn -tw -tq 8 -ts 1 -tl 1024`로 압축(KHR_mesh_quantization + EXT_meshopt_compression + EXT_texture_webp), 피벗은 바닥면 중앙(xz 중심 · y=0)으로 정규화. 인앱 크레딧 모달(`≡ → 라이선스 · 크레딧`)에 16행이 `noncar_<slot>` 키로 추가되어 **전체 64행 = 31 CC BY 4.0 + 33 CC0 1.0**.

| # | 슬롯 | 파일 | 설명 | 분류 | 원 에셋 (Poly Haven) | 작가 | 라이선스 | 규격 (m) | tris | KB | SHA256 (앞 16) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `street_lamp` | `street_lamp.glb` | 가로등 (대형 3.87m) | street | [street_lamp_01](https://polyhaven.com/a/street_lamp_01) | Josh Dean | CC0 1.0 | 0.70×3.87×0.39 | 24485 | 562 | `ef7a98d8a409e687…` |
| 2 | `fire_hydrant` | `fire_hydrant.glb` | 소화전 2종 세트 (0.8m) | street | [fire_hydrant](https://polyhaven.com/a/fire_hydrant) | Gonçalo Felício | CC0 1.0 | 0.88×0.80×0.32 | 38828 | 1111 | `55d97425a6a1dfce…` |
| 3 | `trash_can` | `trash_can.glb` | 쓰레기통 2종 세트 (0.91m) | street | [metal_trash_can](https://polyhaven.com/a/metal_trash_can) | GurJas Studios | CC0 1.0 | 1.85×0.91×0.56 | 11857 | 1346 | `841fe90d04643124…` |
| 4 | `park_bench` | `park_bench.glb` | 공원 벤치 | street | [painted_wooden_bench](https://polyhaven.com/a/painted_wooden_bench) | Kirill Sannikov | CC0 1.0 | 1.17×0.89×0.50 | 630 | 573 | `9bcad0aa33ce86f8…` |
| 5 | `planter_box` | `planter_box.glb` | 가로 화분 (1.25m) | street | [planter_box_02](https://polyhaven.com/a/planter_box_02) | James Ray Cock | CC0 1.0 | 1.25×0.45×0.47 | 9302 | 682 | `552866d3a04673b4…` |
| 6 | `sofa` | `sofa.glb` | 소파 (1.8m) | interior | [sofa_02](https://polyhaven.com/a/sofa_02) | Kirill Sannikov | CC0 1.0 | 1.81×0.71×0.82 | 2728 | 310 | `1b2d32bfaf05c8a4…` |
| 7 | `lounge_chair` | `lounge_chair.glb` | 라운지 체어 | interior | [mid_century_lounge_chair](https://polyhaven.com/a/mid_century_lounge_chair) | Kuutti Siitonen | CC0 1.0 | 1.01×1.17×1.19 | 6148 | 570 | `25d23ce4f3eed815…` |
| 8 | `coffee_table` | `coffee_table.glb` | 커피 테이블 (원형 1.3m) | interior | [coffee_table_round_01](https://polyhaven.com/a/coffee_table_round_01) | Ulan Cabanilla | CC0 1.0 | 1.30×0.49×1.30 | 4044 | 355 | `c06b592afe2f55bb…` |
| 9 | `pendant_lamp` | `pendant_lamp.glb` | 펜던트 조명 | interior | [modern_ceiling_lamp_01](https://polyhaven.com/a/modern_ceiling_lamp_01) | James Ray Cock | CC0 1.0 | 0.43×0.95×0.43 | 5602 | 255 | `4008f355889973b6…` |
| 10 | `industrial_pendant` | `industrial_pendant.glb` | 인더스트리얼 펜던트 | interior | [hanging_industrial_lamp](https://polyhaven.com/a/hanging_industrial_lamp) | Kuutti Siitonen | CC0 1.0 | 0.55×1.35×0.55 | 8576 | 910 | `5ff43a2424bb2fea…` |
| 11 | `potted_plant_large` | `potted_plant_large.glb` | 대형 화분 (1.35m) | interior | [potted_plant_01](https://polyhaven.com/a/potted_plant_01) | Rico Cilliers | CC0 1.0 | 0.59×1.34×0.63 | 70488 | 1406 | `a52cef23840f22a9…` |
| 12 | `fir_sapling` | `fir_sapling.glb` | 전나무 묘목 3본 (1.3m) | nature | [fir_sapling](https://polyhaven.com/a/fir_sapling) | Rob Tuytel, Rico Cilliers | CC0 1.0 | 2.74×1.30×0.83 | 152391 | 3235 | `a29acb26ce9b20f0…` |
| 13 | `boulder` | `boulder.glb` | 바위 클러스터 (1.8m) | nature | [boulder_01](https://polyhaven.com/a/boulder_01) | Rico Cilliers | CC0 1.0 | 1.27×1.00×1.83 | 23142 | 964 | `c62a36da3a45303a…` |
| 14 | `rock_face` | `rock_face.glb` | 절벽/바위면 (5m) | nature | [rock_face_01](https://polyhaven.com/a/rock_face_01) | Dario Barresi | CC0 1.0 | 4.95×3.56×3.83 | 16138 | 856 | `394f24b6488da5b8…` |
| 15 | `cliff` | `cliff.glb` | 절벽 (8.3m) | nature | [namaqualand_cliff_01](https://polyhaven.com/a/namaqualand_cliff_01) | Jenelle van Heerden, Rico Cilliers | CC0 1.0 | 8.28×4.96×4.39 | 23591 | 865 | `b22eee7d3616c867…` |
| 16 | `tyre_stack` | `tyre_stack.glb` | 타이어 스택 (4단 0.6m) | job | [old_tyre](https://polyhaven.com/a/old_tyre) | MP | CC0 1.0 | 0.84×0.61×0.86 | 11520 | 685 | `4537435969c0e44a…` |

**합계** — 16종 · 14.34 MB · tris 원본 963,304 → 최종 409,470.

**게임 내 배치 (V4.2.0)** — ① 숲속 휴게소 데크(`world.parkS0+131~141`, y=0.13): `park_bench` · `trash_can` · `planter_box` · `street_lamp` · `fire_hydrant` — 차량이 데크 반경 450 m에 들어올 때 지연 로딩. ② 전시장(`showroom`)·카페(`cafe`) 실내: `sofa` · `coffee_table` · `lounge_chair` · `potted_plant_large`×2 · `pendant_lamp` · `industrial_pendant` — 템플릿 박스(sofa/sofaBack/table/tableLeg, booth/boothBack/boothTrim)를 숨기고 대체. ③ 인제 서킷: `tyre_stack`×8 · `fir_sapling`×6 · `boulder`×4 · `rock_face`×2 · `cliff`×4 (서킷 전용 그룹, `dispose` 보호).

**정규화·도구 원본** — `assets/noncar_staging/`에 매니페스트·미리보기·`INTEGRATION.md`·`_tooling/`을 참고용으로 보존. `assets/noncar_staging` → `assets/noncar` 복사 · 원본 유지.

---

## 24. V4.6 디테일·라이프·수익화 — 신규 외부 에셋 0 (절차 생성 + 기존 CC0 재사용)

**V4.6(2026-12-31)은 새로운 외부 다운로드·에셋 편입이 없습니다.** 새로 보이는 것은 전부 코드로 만든 절차 지오메트리/텍스처와 기존 CC0 에셋 재사용입니다.

| 항목 | 출처 / 라이선스 | 비고 |
|---|---|---|
| 3D 셀프 세차장 베이 (패드·배수 그레이팅·강철 아치·캐노피·노즐·거품/물 탱크·키오스크·완드·간판) | **자체 절차 생성** (`main.js` `v46BuildBay`, Box/Cylinder/Torus + `v44MakeSignTexture` 캔버스 간판) | 외부 모델 없음 · 이모지 0 · 라이선스 제약 없음 |
| 3D 안전삼각대 | **자체 절차 생성** (`main.js` `v46BuildTriangle`, Box 6개 + 받침) | — |
| 헤어 살롱 실내 (스타일링 스테이션 3 · 거울 3 · 링라이트 3 · 시술 의자 3 · 샴푸 베이스 2 · 진열장 · 데스크 · 펜던트 3 · 360° 포디엄) | **자체 절차 생성** (`building_interiors.js` salon 템플릿) | 기존 `v44` Poly Haven CC0 실내 가구 시스템(`assets/noncar/`)은 기존 건물과 동일하게 재사용 |
| 스트리트 캐주얼 숍 · 명품 부티크 실내 (행잉 레일·의류·진열 테이블·신발장·마네킹·피팅룸 커튼/전신거울/벤치·샹들리에) | **자체 절차 생성** (`building_interiors.js` shop/boutique 템플릿) | — |
| 염색 12종 컬러·헤어 하이라이트 `_CCEDGE` 정점 스트림 | **자체 절차 생성** (`character.js` `ensureHairEdge` — 기존 CC0 헤어 GLB 지오메트리에서 계산) | 새 헤어 메쉬 없음 — 기존 CC0 `assets/character/cc/hair_*.glb` 4종 그대로 사용 |
| 의류 24종 패턴 프리셋 9종 (solid·stripes·pinstripe·racing·checker·carbon·camo·gradient·goldtrim) | **자체 절차 생성** 128×128 CanvasTexture (`character.js` `patternTextureFor`) | 의류 메쉬는 기존 CC0 `assets/character/cc/clothing_*.glb` 4종(tshirt/hoodie/jeans/shoes) 그대로 — 새 의류 메쉬·시계 없음 |
| 실시간 날씨 데이터 | **Open-Meteo** (https://open-meteo.com, 무료·무키 공개 API — 비상업/상업 이용 허용 조건: 출처 표기 + 비상업 10,000콜/일·상업 플랜 별도) | 게임 내 호출 1회/10분(서울 좌표 37.5665, 126.9780) · 데이터는 `localStorage` 캐시 · 배포/상용화 시 Open-Meteo 약관(출처 표기 `Weather data by Open-Meteo.com`)을 UI에 추가 표기 권장 |
| 실시간 시각 계산 | **자체 구현** (`src/v46_life.js` `kstParts` · `solarElevationDeg`) | 외부 라이브러리 없음 |

**정직 표기** — ① V4.6은 라이선스 의무가 새로 생기는 에셋이 없습니다(CC0 재사용 + 절차 생성). ② Open-Meteo 무료 API는 개인·소규모 사용 범위의 공개 엔드포인트이며, 상업 배포 시에는 해당 약관(출처 표기 및 상업 플랜)을 확인해 UI에 `Weather data by Open-Meteo.com` 문구를 노출하는 것을 권장합니다. ③ V4.5.1의 CharacterCreator CC0 목록(Section 0)과 기존 CC0/CC BY 목록은 변경 없이 유지됩니다.

---

## 25. V4.7 경매·이벤트·소셜 — 신규 외부 에셋 0 (절차 생성 + 기존 CC0 재사용)

**V4.7(2026-12-31)은 새로운 외부 다운로드·에셋 편입이 없습니다.** 새로 보이는 것은 전부 코드로 만든 절차 지오메트리/캔버스 텍스처와 기존 에셋 재사용입니다.

| 항목 | 출처 / 라이선스 | 비고 |
|---|---|---|
| 희귀 번호판 텍스처 4종(`0001`·`7777` gold · `1004`·`0404` pearl) + 커스텀 문구 스타일 + `R` 배지 | **자체 절차 생성** (`src/textures.js` `drawPlate(canvas, text, style)` — Canvas2D 512×116) | 차량 3D `plateMesh`의 기존 `plateCanvas`/`PlateGeometry`(0.492×0.122 m) 재사용 · 외부 이미지 0 |
| 3D 보물상자 크레이트(본체·뚜껑·황금 밴드 2·발광 코어) · 비콘 기둥 · 스팟 링 · 포인트 라이트 | **자체 절차 생성** (`src/main.js` `v47BuildEventGroup`, Box/Cylinder/Ring/Sphere + `PointLight`) | 외부 모델 없음 · 이모지 0 |
| 히든 스페셜 랩 차량 | **기존 CC0/CC BY 트래픽 차량 리그 클론** (`createTraffic('sport', 0)` — 기존 `assets/cars/` 트래픽 GLB의 재질 복제 후 시안 랩 색·emissive 적용) | 새 차량 GLB 없음 · 원본 라이선스는 해당 차량의 기존 표기(Section 0~23) 그대로 · 트래픽 풀 원본 재질 불변 |
| 야간 번개 모임 스팟(네온 아치 2포스트+상단 네온 · 콘 4 · 시안 포인트 라이트) | **자체 절차 생성** (`v47BuildEventGroup` night_meet — Cylinder/Box/Cone + `MeshBasicMaterial`) | — |
| 파티 3D 키트(천장 네온 바 3 · 글로우 볼 · 바닥 링 · 포인트 라이트) | **자체 절차 생성** (`v47BuildPartyKit` — Box/Sphere/Ring + `MeshStandardMaterial` emissive + `PointLight`) | 기존 5룸 멀티룸 집 실내(절차 생성)에 추가 · 외부 에셋 0 |
| 파티 조명 무드 3종·파티 BGM 4종·TV 채널 3종 | **자체 구현** (`src/home_party.js` · 기존 `setRadio` 라디오 채널 lofi/citypop/synthwave 재사용 · 기존 실내 TV 머티리얼) | 오디오도 기존 Web Audio 신스 라디오 그대로 — 새 외부 음원 없음 |
| 욕설·금칙어 필터 목록 | **자체 내장 소규모 목록** (`src/plate_auction.js` `PROFANITY`) | 외부 사전 없음 · 우회 표기(숫자·기호) 일부 정규화만 처리(한계) |
| 번호판 경매·홈 파티 서버 프로토콜 | **자체 구현** (`server/src/protocol.js` · `room_core.js` · `client_protocol.js`) | 외부 패키지 0 (Deno 표준 라이브러리만) |

**정직 표기** — ① V4.7은 라이선스 의무가 새로 생기는 에셋이 없습니다(CC0 재사용 + 절차 생성 + 기존 차량 리그 재질 클론). ② 온라인 경매·홈 파티(`plate_*` · `party_*`)는 V4.2 Cloudflare Workers/Durable Objects 실서버가 배포돼야 실동작하며, 현재 라이브는 오프라인 `로컬 경매` / `로컬 홈 파티`가 기본입니다(가짜 유저·가짜 입찰자 없음). ③ V4.5.1 CharacterCreator CC0 목록(Section 0)과 기존 CC0/CC BY 목록은 변경 없이 유지됩니다.


---

## 26. V4.9 오너십·랜드마크 과시 — 신규 외부 에셋 0 (절차 생성 + 캔버스 텍스처)

**V4.9(2027-01-01)는 새로운 외부 다운로드·에셋 편입이 없습니다.** 프라이빗 아일랜드·별장·프랜차이즈 건물·전광판·브랜드 로고·요트 곡면 선체까지 전부 코드로 만든 절차 지오메트리/Canvas2D 텍스처입니다.

| 항목 | 출처 / 라이선스 | 비고 |
|---|---|---|
| 프라이빗 아일랜드 `AURORA CAY` (모래사장·잔디 고원·바위 기단 · 야자수 12 · 2층 별장 · 인피니티 풀 · 실내 가구 · 선착장 · H 헬리패드 · 파티 라이트) | **자체 절차 생성** (`src/main.js` `v49BuildIsland` — Box/Cylinder/Sphere/Cone/Plane + CanvasTexture 모래·잔디 노이즈, 야자 잎 텍스처, H 패드 마킹, 선착장 간판) | 395메시 · 신규 GLB 0 |
| 튜닝샵 프랜차이즈 3지점 (도심·해안·인제 패독) | **자체 절차 생성** (`v49BuildFranchise` — Box/Cylinder + 셔터 도어·간판·파일론 CanvasTexture) | 18메시 × 3 |
| 도심 LED 전광판 3곳 (타워 월·스카이 게이트·시티 파일론) | **자체 절차 생성** (`v49BuildBillboard` — Box/Cylinder/Plane + 실시간 LED CanvasTexture 992×512 · 1280×368 · 672×368) | 13/11/6메시 |
| 커스텀 브랜드 로고 `brandLogoTex` (차량 데칼 512×256 · 지점 간판 1024×256 · 파일론 256×256 · 엠블럼 6종 · 색상 8종) | **자체 Canvas2D 생성** (`v49DrawBrandDecal` · `v49DrawBranchSign` · `v49DrawBranchPylon` · `v49DrawEmblem`) | 플레이어 입력 이름은 욕설 필터 + 문자 화이트리스트 후 캔버스 `fillText`로만 렌더 |
| 요트 곡면 선체 · 밴드 리본 · 수영 플랫폼(플랭크) · 유리·크롬 소재 | **자체 절차 생성** (`v48YachtHullProfile` · `v48BuildHullGeometry` · `v48DeckRibbon` · `v48HullBandGeometry` — BufferGeometry 26 스테이션) | V4.9 폴리시 · V4.8 요트의 박스 선체 대체 |
| 브랜드 이름 욕설 필터 · 광고 문구 정제 | **자체 내장 소규모 목록** (`src/ownership_v49.js` `PROFANITY_KO/EN` · 정규화) | 외부 사전 없음 · 우회 표기 일부만 처리(한계) |
| 프랜차이즈 매출·전광판 임대·섬 가치 계산 | **자체 구현** (`src/ownership_v49.js` 순수 로직 · `src/luxury_assets.js` `assetsBreakdown` 확장) | 외부 패키지 0 |

**정직 표기** — ① V4.9는 라이선스 의무가 새로 생기는 에셋이 없습니다(절차 생성 + 기존 CC0/CC BY 에셋 재사용, 기존 요트·헬기·차량 GLB 변경 없음). ② 브랜드 이름·광고 문구는 플레이어가 입력한 텍스트를 캔버스에 그대로 그리므로 부적절한 문구의 최종 책임은 입력자에게 있으나, 욕설 필터·문자 제한(2~14자, 화이트리스트)·마크업 제거·길이 상한(이름 16 · 차/시리얼 30 · 크루 12 · 문구 40자)으로 완화했습니다. ③ 절차 지오메트리는 외부 3D 에셋 라이브러리를 쓰지 않으므로 별도 출처 표기가 필요 없습니다.

---

## 27. V4.10 언더그라운드·암시장 — 신규 외부 에셋 0 (절차 생성 + 캔버스 텍스처, 기존 CC0 캐릭터 재사용)

**V4.10(2027-01-01)은 새로운 외부 다운로드·에셋 편입이 없습니다.** 암시장 부두·아지트·폐공장·압류소·금고 은행·잠입 챔버·금괴/케이스·레이저·뱅크 볼트 도어까지 전부 코드로 만든 절차 지오메트리/Canvas2D 텍스처입니다. 금고 잠입의 침입자 캐릭터만 **V4.5.1의 기존 CC0 실사 캐릭터**(kblood/CharacterCreator CC0-1.0 출력물 MakeHuman 기반 · `assets/character/cc/`)를 그대로 재사용합니다(새 파일 0 · 기존 라이선스 표기 §5 그대로 유효).

| 항목 | 출처 / 라이선스 | 비고 |
|---|---|---|
| 비밀 부두 암시장(목조 데크 11판자·파일 14·난간 포스트 21·난간·등 8 · 컨테이너 4동 · 키오스크·캐노피 · 진열대 4·발광 아이템 4 · 크레이트·볼라드 · 네온 간판 CanvasTexture) | **자체 절차 생성** (`src/main.js` `v410BuildMarket` — Box/Cylinder/Sphere/Torus + `v410NeonTex`) | 177메시 · 신규 GLB 0 |
| 해커·브로커 아지트 · 심야 폐공장 · 경찰 압류 보관소(탐조등 피벗·콘)·차고 | **자체 절차 생성** (`v410BuildHideout`·`v410BuildFactory`·`v410BuildImpound`) | — |
| 지하 금고 은행 + 잠입 챔버(브러시드 스틸·콘크리트·천공 천장·볼트 얼굴 텍스처 4종 · 리브·덕트·케이블·다운라이트·회전 비컨 · 방출기 하우징 10쌍 · 레이저 코어/Additive 글로우 셸 · 뱅크 볼트 도어(디스크·볼트 10·휠·LED·힌지) · 금괴 팔레트 3·보안 케이스 2) | **자체 절차 생성 + Canvas2D 텍스처** (`v410ChamberTex('steel'·'floor'·'ceiling'·'vaultface')` · `v410BuildChamber`) | 120+ 메시 · 신규 GLB 0 · 이미지 파일 0 |
| 금고 잠입 침입자 캐릭터 | **기존 V4.5.1 CC0** — kblood/CharacterCreator CC0-1.0 출력 .glb (MakeHuman 시스템 에셋 기반) · `src/character.js` `loadPlayerCharacter()` 재사용 | 신규 파일 0 · 게임 내 플레이어 캐릭터와 동일 모델(13 스킨드 메시 · 53 본) · 숙임 포즈는 본 FK(런타임) |
| 정보상 AI 라이벌 차량 | **기존 트래픽 차량 풀 재사용** (`createTraffic`) | 신규 모델 0 |
| 히든 아이템/Stage 3/밀수/금고/현상금 수치·정산 로직 | **자체 구현** (`src/underground_v410.js` 순수 로직 · `src/luxury_assets.js` `assetsBreakdown` 확장) | 외부 패키지 0 |

**정직 표기** — ① V4.10은 라이선스 의무가 새로 생기는 에셋이 없습니다(절차 생성 + 기존 CC0 재사용, 신규 GLB·이미지·사운드 파일 0). ② 안전 픽션 원칙: 실제 범죄 수법·무기·유혈·마약·성적 요소 묘사는 없고, 모든 요소는 가상 게임 세계(코인·가상 번호판·가상 경찰 시스템) 안의 오락 장치입니다. IARC/Play 스토어 등급 신고는 출시 전 별도로 필요합니다. ③ 정보상·현상금은 오프라인 로컬 AI 라이벌만 상대하며 다른 실제 플레이어나 가짜 온라인 표시를 쓰지 않습니다.

---

## 28. V4.11 서울 야간 빗길 — Poly Haven **CC0 1.0** PBR 텍스처 3세트 + HDRI 1종 (`assets/gfx_v411/`, 3.0 MB)

**V4.11(2027-01-01)은 Poly Haven CC0 1.0 에셋만 새로 편입했습니다.** CC0 1.0은 상업·수정·재배포 무제한이며 표기 의무가 없습니다(아래는 출처 기록용). 원본 출처 `https://polyhaven.com/a/<asset_id>`, 스테이징 원본·해시·라이선스 목록: `tmp/gfx_overhaul_staging/licenses.json` (배포 번들 제외).

| 항목 | 파일 (`assets/gfx_v411/`) | 출처 / 라이선스 | 용도 |
|---|---|---|---|
| 아스팔트 `asphalt_02` (1K, diff·nor_gl·arm WebP) | `asphalt_02_diff.webp` · `asphalt_02_nor_gl.webp` · `asphalt_02_arm.webp` (1.30 MB) | Poly Haven **CC0 1.0** (asset `asphalt_02`) | 도로 노면 PBR 3맵(ARM = R AO · G Roughness · B Metal, 텍스처 1장 3역할) · 젖은 밤 반사 셰이더 입력 |
| 콘크리트 `concrete_layers_02` (512, diff·nor_gl·arm) | `concrete_layers_02_*.webp` | Poly Haven **CC0 1.0** (asset `concrete_layers_02`) | 터널 벽면·기단·난간 콘크리트(모바일 VRAM 예산상 512 downsample) |
| 콘크리트 월 `concrete_wall_007` (512, diff·nor_gl·arm) | `concrete_wall_007_*.webp` | Poly Haven **CC0 1.0** (asset `concrete_wall_007`) | 고가도로 방음벽 콘크리트 패널 |
| 야경 HDRI `shanghai_bund` (1K equirect .hdr) | `shanghai_bund_1k.hdr` (1.60 MB) | Poly Haven **CC0 1.0** (asset `shanghai_bund`, Greg Zaal) | 서울 야간 프리셋 **환경맵 전용**(`envMaps.seoul`) — 차체·젖은 노면의 야간 네온 반사. 하늘돔에는 미사용(하부 광장 마스킹 회피) |

- 코드 생성물(신규 이미지 파일 아님): 노선 실루엣/위치 점 SVG · `서울 순환도로` 루트 맵 DOM · 가로등 글로우/반사 스트릭/광풀 캔버스 텍스처 · 한국어 도로 안내 표지판 CanvasTexture · 암행순찰차 LED·글로우 — 전부 자체 절차 생성.
- 차량 모델: 신규 GLB 0 — 기존 트래픽 세단 GLB(V4.3/v4.10.1, 기존 라이선스 표기 유효) 재사용.
- **정직 표기** — ① 1K 원본 콘크리트 2세트는 `tmp/gfx_overhaul_staging/tex/1k/` 에 보존되어 있으나 번들에는 512 px만 포함(용량·VRAM). ② HDRI 하늘돔 교체는 하지 않음(환경맵 전용). ③ 라우트 이름·코스는 실제 지형이 아닌 가상 30 km 루프입니다.

---

## 29. V4.12 실사 식생·암석 1K PBR·노을 HDRI — Poly Haven **CC0 1.0** 8세트 + 가공 알파카드 (`assets/gfx_v412/` 6.3 MB · `assets/veg/` 0.6 MB)

**V4.12(2027-01-01)은 Poly Haven CC0 1.0 에셋만 새로 편입했습니다.** CC0 1.0은 상업·수정·재배포 무제한이며 표기 의무가 없습니다(아래는 출처 기록용). 원본 파일·해시·출처 URL은 `tmp/gfx_overhaul_staging/licenses.json` 에 보존.

| 항목 | 파일 | 출처 / 라이선스 | 용도 |
|---|---|---|---|
| 암벽 `rock_face_03` (1K diff·nor_gl·arm WebP) | `assets/gfx_v412/rock_face_03_*.webp` | Poly Haven **CC0 1.0** (asset `rock_face_03`) | 해안 절벽 근접 암벽 · 알파인 건물 기단 스커트 |
| 해안 바위 `seaside_rock` (1K) | `assets/gfx_v412/seaside_rock_*.webp` | Poly Haven **CC0 1.0** | 해안 방파제 숄더·조수선 바위(인스턴스) |
| 거친 바위벽 `rock_wall_02` (1K) | `assets/gfx_v412/rock_wall_02_*.webp` | Poly Haven **CC0 1.0** | 알파인 노출암 아웃크롭(인스턴스) |
| 이끼 암석 지형 `aerial_rocks_02` (1K) | `assets/gfx_v412/aerial_rocks_02_*.webp` | Poly Haven **CC0 1.0** | 해안 절벽 상부 원경 언덕 |
| 건조 아스팔트 `asphalt_04` (1K) | `assets/gfx_v412/asphalt_04_*.webp` | Poly Haven **CC0 1.0** | 휴게소 주차장·건조 노면 |
| 콘크리트 `concrete_layers_02` (1K) | `assets/gfx_v412/concrete_layers_02_*.webp` | Poly Haven **CC0 1.0** | 터널 벽·교각·난간(V4.11 512 → 1K 업그레이드) |
| 콘크리트 패널 `concrete_wall_007` (1K) | `assets/gfx_v412/concrete_wall_007_*.webp` | Poly Haven **CC0 1.0** | 방음벽·콘크리트 기단(V4.11 512 → 1K 업그레이드) |
| 노을 HDRI `the_sky_is_on_fire` (1K equirect .hdr) | `assets/gfx_v412/the_sky_is_on_fire_1k.hdr` (1.49 MB) | Poly Haven **CC0 1.0** (asset `the_sky_is_on_fire`, Greg Zaal) | 해안 노을·일몰 프리셋 **하늘돔 + 환경맵**(`envMaps.golden`, 하부 지면 마스킹) |
| 전나무 가지 카드 (768/512 RGBA WebP) | `assets/fir_sprig_a|b[_snow].webp` | Poly Haven **CC0 1.0** `fir_tree_01` 아틀라스 가공 (`tools/prep_veg_v412.py`) | 알파인·휴게소 전나무(2K 아틀라스 크롭) |
| 소나무 가지 카드 (512 RGBA WebP) | `assets/veg/pine_sprig_a|b[_snow].webp` | Poly Haven **CC0 1.0** `pine_tree_01` 아틀라스 가공 | 알파인·휴게소 혼합 소나무 숲 |
| 자카란다 잎 카드 (512 RGBA WebP) | `assets/veg/jacaranda_a|b|c.webp` | Poly Haven **CC0 1.0** `jacaranda_tree` 아틀라스 가공 | 도심 가로수 깃꼴 잎 카드 수관 |
| 수피 `pine_tree_01_bark` | `assets/tree_bark.jpg` (512) | Poly Haven **CC0 1.0** `pine_tree_01` 수피 가공 | 가로수·전나무 줄기 |

- 코드 생성물(신규 외부 에셋 아님): 야자 잎(핀네이트 512×1024 Canvas2D)·야자 줄기(잎자국 링 256×512 Canvas2D)·12×8 커튼월 파사드 4종(1024 Canvas2D) · 빗줄기 LineSegments 셰이더 · 곡선 프론드 리본·수관 카드 지오메트리.
- 차량·캐릭터 모델: 신규 GLB 0 — 기존 에셋 라이선스 표기 유효.
- **정직 표기** — ① `assets/gfx_v411/` 의 512 px 콘크리트 2세트는 V4.12부터 `assets/gfx_v412/` 1K 세트로 대체되어 제거됨(`asphalt_02` 1K·`shanghai_bund` HDRI는 계속 사용). ② 스테이징의 2K 식생 아틀라스(`pine_tree_01_twig_*_2k`, `fir_tree_01_twig_*_2k`)는 1K 레이아웃을 업스케일한 것임을 실측 확인(동일 아일랜드 좌표) → 카드는 1K/2K 원본에서 직접 크롭. ③ `jacaranda_tree`·`island_tree_02`·`tree_small_02` 는 아틀라스 텍스처만 사용(원본 GLB 모델은 모바일용 아님).

---

## 30. V4.13.1 도심 드로우콜 다이어트 — **신규 외부 에셋 0** (런타임 자체 배치·절차 아틀라스)

**V4.13.1(2027-01-01)은 새로 편입한 외부 에셋이 없습니다.** 이번 버전의 모든 변경은 이미 라이선스가 기록된 기존 에셋(§1~§29)을 그대로 쓰면서 그리기 호출만 줄이는 엔진 최적화입니다.

- **런타임 절차 생성(외부 이미지 파일 아님)**: 2048×1024 네온 간판 아틀라스(기존 `makeNeonTexture` 12장을 실행 중 캔버스로 합성) · 흰색 도로 마킹 통합 InstancedMesh · 신호등 램프 InstancedMesh(instanceColor) · civic `featureCounts`·`signY` 메타.
- **기존 정적 지오메트리 재사용 배치**: 도심 타워/간판 뒷판/맨홀/배수구/커브/신호등/가로등 랜턴을 재질별 1메시로 병합(`batchStaticGroup`), 911 glTF 바디·엔진 커버·그릴 배플을 재질별 1메시로 병합 — 원본 에셋·저작권·출처 표기는 §1~§29 그대로 유효(§10 911 CC BY 4.0, §12 트래픽 GLB, §14 Poly Haven 랜턴 등).
- **거리 컬링**: 지하 시설(`v410*`)·카밋·LED 전광판(`v49Bb*`) 그룹 `world.farCull`(시설 400 m·카밋/전광판 900 m) · 상주 역할 NPC 70 m · 부동산 프롭 청크 ±1.
- **이월(미통합)**: `ambientCG` CC0 1.0(`Asphalt025C`, `Facade009/011/021A~025C`, `Leather026/034C`, `Fabric004`) 2K/4K WebP와 `muted.io` "Free Sample Pack: Performance Cars"(CC0, 68샘플 96 kHz/24-bit WAV)는 V4.13 1차 후보로 조사만 했고 이번 빌드에는 넣지 않았습니다(사용자 2027-01-01 14:19 범위 조정 — 다음 서울 1km 실사 3D GLB 쇼케이스에서 도입 시 본 문서 §31에 출처·해시를 기록합니다). 두 출처 모두 CC0 1.0(표기 의무 없음 · ambientCG `docs.ambientcg.com/license`, muted.io 샘플 팩 페이지 표기)임을 조사 시점에 확인했습니다.



---

## 31. V4.14 서울 빗길 1km 히어로 3D 에셋 (`assets/hero_seoul/`, GLB 40종 · 13.84 MB · 240,183 tri)

**사용 원칙**: Sketchfab 모델은 **CC BY 4.0 실사용분만** 표기하고 `Generated with AI` 표기가 있던 `a4ab70d7`(Modern Blue Glass Skyscraper) 및 AI 텍스처·실존 로고(`Standard Chartered` 등)가 있던 `2f603ad8`(Asian Shop Pack)은 **완전 제외**. 만든이 표기가 수작업인 모델과 Poly Haven CC0 만 사용. 모든 GLB는 `tools/build_hero_seoul_pack.py` 로 **텍스처 WebP 재인코딩(≤1024/512) · 버텍스 클러스터 감면 · 지면/불필요 노드 제거 · 미터 정규화** 후 반입(원본 형상·UV·노멀 유지, `manifest.json` 에 파일별 tris·bytes·원본 기록).

### 31-A. Sketchfab — CC BY 4.0 (http://creativecommons.org/licenses/by/4.0/) — 16종
| 모델 | 작성자 | 원본 | 반입 파일 |
|---|---|---|---|
| Game-Ready Modern residential building | Amirchyk (@amirchyk) | sketchfab.com/3d-models/...-0e1e6c6b1f1d4c5f9922aba7548d9e58 | `modern_residential.glb` (보도·가구 노드 제거, 35.4k→21k tri) |
| Asian Shop 1 / 2 / 4 | @abhayexe | sketchfab.com/3d-models/asian-shop-1-0e5f7674… · asian-shop-2-395300bd… · asian-shop-4-faf3e64f… | `asian_shop_1.glb` · `asian_shop_2.glb` · `asian_shop_4.glb` |
| Asian Shop #6 / #11 | @carlcapu9 | sketchfab.com/3d-models/asian-shop-6-c33a259c… · asian-shop-11-59ab89e8… | `asian_shop_6.glb` · `asian_shop_11.glb` |
| Korean-Shop (FREE) | dmitryFAB (@DomitorifaB) | sketchfab.com/3d-models/korean-shop-free-4f4e6f79… | `korean_shop.glb` |
| Samhui Restaurant | Gwangju Arts & Culture Humanities Story Platform (@gwangju_inmunstory) | sketchfab.com/3d-models/samhui-restaurant-d15ee05e… | `samhui_restaurant.glb` (19.4k→12k tri) |
| Random Street | 3DLeon (@ShadowRepulser) | sketchfab.com/3d-models/random-street-8c449fba… | `random_street.glb` |
| SKYSCRAPER | Mitya Petrov (@mitya-petrov) | sketchfab.com/3d-models/skyscraper-659d9c8c… | `skyscraper.glb` (33.5k→18k tri · X/Z ×2.35 광폭 보정 · 차가운 커튼월 톤) |
| Subway Entrance [Street Assets Vol. 01] | Alt (@whisper.alt) | sketchfab.com/3d-models/subway-entrance-street-assets-vol-01-35c02eee… | `subway_entrance.glb` (Ground 노드 제거) |
| Korean No Parking Sign (한국 주차금지 표지판) | @jjj0605 | sketchfab.com/3d-models/korean-no-parking-sign-d04fccf3… | `no_parking_sign.glb` (5.8k→2.2k tri) |
| South Korean Road Signs (39 road signs and more) | Yanis (@notbadworks) | sketchfab.com/3d-models/south-korean-road-signs-39-road-signs-and-more-915e0a6b… | `road_sign_speed60.glb` · `road_sign_cross.glb` · `road_sign_stop.glb` · `road_sign_yield.glb` (4종 추출·2.6k tri 감면) |
| Fire Hose Cabinet | @RED2000 | sketchfab.com/3d-models/fire-hose-cabinet-befe1881… | `fire_hose_cabinet.glb` (2.6k tri 감면) |
| Tunnel SOS Signal Light | Nguyen Kha (@taplinhvip111) | sketchfab.com/3d-models/tunnel-sos-signal-light-c2ae552d… | `tunnel_sos.glb` (118k→22.5k tri) |

### 31-B. Poly Haven — CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/) — 21종
| 모델 (asset) | 작성자 | 반입 파일 |
|---|---|---|
| street_lamp_01 / street_lamp_02 | Josh Dean | `street_lamp_01.glb` (3.2k) · `street_lamp_02.glb` (2.2k) |
| exterior_aircon_unit | Monsta3D | `exterior_aircon.glb` (2.6k) |
| utility_box_02 / utility_box_01 | James Ray Cock | `utility_box_02.glb` (3k) · `utility_box_01.glb` (2.2k) |
| concrete_road_barrier / _02 | Amal Kumar | `road_barrier.glb` · `road_barrier_02.glb` |
| water_manhole_cover | Raunox | `manhole_cover.glb` (1.6k) |
| security_camera_01 | Alexander Otterbeck, Yann Kervran | `security_camera_01.glb` (2.6k) |
| metal_trash_can | GurJas Studios | `metal_trash_can.glb` (2.6k) |
| korean_public_payphone_01 | UM JOORIN | `payphone.glb` (48k→8k tri) |
| old_tyre | MP | `old_tyre.glb` (1.6k) |
| trashbag | Benny Weimer | `trashbag.glb` (2k) |
| plastic_crate_02 | Fabi_G | `plastic_crate.glb` (1.6k) |
| WetFloorSign_01 | Fran Calvente | `wet_floor_sign.glb` |
| covered_car | MP | `covered_car.glb` (3.2k) |
| outdoor_table_chair_set_01 | James Ray Cock | `outdoor_table_set.glb` (4.5k) |
| security_light | Maximilian Schuster | `security_light.glb` (2k) |
| power_box_01 | Rico Cilliers, Yann Kervran | `power_box_01.glb` (2.2k) |
| modular_airduct_circular_01 | Riley Queen | `airduct_duct.glb` (triple 512 tri) · `airduct_fan.glb` (1.5k) |
| modular_electric_cables | Kuutti Siitonen | `electric_cables.glb` (2 bridge pieces, 1.6k) |

### 31-C. 한글 네온 간판 아틀라스 (런타임 텍스처 아님 · 사전 굽기)
- `assets/hero_seoul/tex/sign_atlas_h.webp` (2048×2048, 4×8 셀 512×256, 29문구) · `sign_atlas_v.webp` (1024×1024, 4셀 256×1024) — `tools/make_hero_sign_atlas.py` 로 생성. **가상 상호/지명만** 사용(실존 상표·로고 없음).
- 글꼴: `Noto Sans CJK KR` (SIL Open Font License 1.1 — 시스템 글꼴을 간판 텍스트 래스터화에만 사용, 폰트 파일은 배포물에 포함하지 않음).

### 31-D. 제외 목록 (정직 표기)
- `a4ab70d7` Modern Blue Glass Skyscraper — Sketchfab `Generated with AI` 표기 → **미사용·미포함**.
- `2f603ad8` Asian Shop Pack — AI 표기 텍스처·실존 로고(Standard Chartered 등) 포함 → **미사용·미포함**.
- `2056ff9f`·`ebd6d175` — 품질/중복 사유로 미반입.
- `52e0cf82`(Office Building Environment)·`0e1e6c6b` 원본 외 추가 키트(`modular_urban_apartments_facade` 등)는 이번 버전 미사용(차기 후보).
- 런타임 절차 생성물(외부 라이선스 없음): 빗방울 리플 링 텍스처·스프레이 퍼프 텍스처·접촉 그림자 AO 데칼·터널 LED·제트팬 가드링·피난구유도등 패널('비상구 ▶' Canvas2D)·히어로 하늘 셰이더·나트륨 가로등 지오메트리.
- 벤더: `vendor/postprocessing/*`·`vendor/shaders/*` 는 three.js r170 examples (MIT License, three.js authors) 원본 그대로.

## 32. V4.15 신규 CC BY 4.0 실내 차량 4종 (`assets/cars/`, 13.9 MB · 4 GLB)

Sketchfab 공개 모델(CC Attribution) — 출처·저작자·라이선스 표기. **모든 원본은 가상 브랜드 문양으로 데브랜드(개작) 후 재배포**한다(CC BY 4.0 개작 허용, 변경 사실 명시).

| carId (가상명) | 원본 제목 | 저작자 | 출처 | 라이선스 | 변경 |
|---|---|---|---|---|---|
| `db11_gt` (VALKEN DB-V12 GT) | 2017 Aston Martin DB11 [5.2L Twin-Turbo V12] | Hari Prasath R (@Haris3D) | https://sketchfab.com/3d-models/2017-aston-martin-db11-52l-twin-turbo-v12-936854ba7dde46f09a47d355d433808c | CC BY 4.0 (http://creativecommons.org/licenses/by/4.0/) | 실브랜드 배지·레터링·계기/스크린·타이어 문양→VALKEN 재도색, 정적 메시 재질별 병합, gltfpack(meshopt+WebP, float positions) |
| `sturm_m8` (STURM S8 Coupé) | BMW M8 F92 Coupé Competition | kevin (ケビン) (@sohyalebret) | https://sketchfab.com/3d-models/bmw-m8-f92-coupe-competition-25d5b4f6d13e4217afa09bbf89f8d993 | CC BY 4.0 | M 엠블럼·스트라이프·화면/계기/캘리퍼/{id}→STURM 재도색, 휠 4륜 그룹화, 정적 메시 병합, gltfpack |
| `sturm_m5` (STURM S5 Sedan) | 2018 Bmw M5 F90 | Res1n (@Res1n) | https://sketchfab.com/3d-models/2018-bmw-m5-f90-5478e978bd634337adc8e3dc413fbfa3 | CC BY 4.0 | 8.98 m 스테일 `gauge_emissive_001` 제거, 붙어 있던 4륜 분리, BMW 로고·배지·클러스터/화면·타이어 문양→STURM, Carpaint 텍스처 제거(딥블루 factor), gltfpack(1×1 텍스처 16×16 업스케일) |
| `kaze_miata` (KAZE MX-90 Roadster) | 1990 Mazda Miata NA | Ricy (@ngon_3d) | https://sketchfab.com/3d-models/1990-mazda-miata-na-7acee5044310499f85df631b203227b5 | CC BY 4.0 | EU 번호판은 인게임 번호판 뒤로 숨김, 4륜 그룹화, 정적 메시 병합, gltfpack |

- **숨은 기존 차량 2대 해금**(`k_police` Ford Mustang Police Barricade by kevin(ケビン) · `rgs_sports` Mazda RX-7 by wallon) 은 기존 §26~§27 Credit 그대로, 이번에 1인칭 실제 3D 실내로 개방만 했다(모델 파일 무변경).
- `k_suv_luxury`(Range Rover Sport 2018 by diw3d) 는 실내 형상이 없어(운전석 영역 버텍스 0) V4.15 콕핏 유지.
- 배기음: muted.io "Free Sample Pack: Performance Cars" CC0 프리뷰 실녹음 가공 루프(`assets/audio/exhaust/*.ogg`, §V4.15 기존 그대로) 를 신규 4종 엔진 계열(V12·v8_sc·i4_na)에 매핑.
- 도구: `tools/capture_v415.py` (V4.15 인게임 캡처/눈높이 프로브), 빌드 스크립트는 작업 저장소 `tmp/v415_build/`.

## §33 · V4.16 — 실사 3D 실내 차량 7종 교체 반입 (Sketchfab CC BY 4.0) + DB11/M8 화면 텍스처 방향 수정

| 게임 ID | 원제목 | 저작자 | 출처 (Sketchfab) | 라이선스 | 변경 내역 |
|---|---|---|---|---|---|
| `rgs_sedan` | Volkswagen Passat B5 | romanian_guy_0069 | https://sketchfab.com/3d-models/volkswagen-passat-b5-4c3c05da2a3e46539cf324e756cc5e32 | CC BY 4.0 | 정규화(front −Z·지면 y=0·m), 정적 메시 재질 병합, 바퀴 4륜/스티어링 그룹 분리, 스티어링 허브 VW 엠블럼 메시 제거, gltfpack(meshopt+WebP) · 1.71MB · 155k tris |
| `rgs_suv` | 2022 Toyota Sienna XLE AWD | FUNNY797 | https://sketchfab.com/3d-models/2022-toyota-sienna-xle-awd-02203105b05c49ab8fbcd4f1740c288b | CC BY 4.0 | 정규화·병합·바퀴 그룹 분리, 번호판('San Andreas') → V-X5 Familie 재도색, CarPlay 앱 아이콘 'TOYOTA' → VALKEN, gltfpack · 3.45MB |
| `k_taxi` | Ford Crown Victoria New York Taxi Yellow Cab | niev | https://sketchfab.com/3d-models/ford-crown-victoria-new-york-taxi-yellow-cab-46fe8a3fd613484f8fee73a18840dcf6 | CC BY 4.0 | 정규화·병합·바퀴 그룹 분리(6 prim×4), Ford 오벌 → IRONCREST 엠블럼, 'NYC TAXI'/요금 스티커/메달리온 행 → IC-4 Citycab, gltfpack -si 0.5 · 3.17MB · 610k tris |
| `lyricsz_jeep` | Land Rover Defender 110 | meeww | https://sketchfab.com/3d-models/land-rover-defender-110-5773ec04488b46148816b5f7a9f3f44f | CC BY 4.0 | 정규화·병합·바퀴 그룹 분리, 루프 짐 타프 `Object_669` 제거, gltfpack · 4.60MB · 651k tris |
| `rgs_van` | 2005 Mercedes-Benz Sprinter | Res1n | https://sketchfab.com/3d-models/2005-mercedes-benz-sprinter-573b461cf5cf43daaf33928a6c1b370d | CC BY 4.0 | 정규화·병합·바퀴 그룹 분리(무텍스처 소재), gltfpack -si 0.45 · 2.61MB · 517k tris |
| `rgs_bus` | A long City Bus (FULL INTERIOR) | mixmamo.studio | https://sketchfab.com/3d-models/a-long-city-bus-full-interior-43d21ebcf51f45da9da0ccb0e6aad19a | CC BY 4.0 | 정규화·병합, gltfpack -si 0.5 · 4.28MB · 437k tris (바퀴 그룹 미분리 — 한계 참고) |
| `redcar` | 2023 Toyota GR Corolla | srineshchethiya | https://sketchfab.com/3d-models/2023-toyota-gr-corolla-204283fa663d4ccea7f3bdfd1ba6680e | CC BY 4.0 | 정규화·병합·바퀴 그룹 분리, gltfpack -si 0.7 · 2.22MB · 337k tris |

- V4.15 반입 `db11_gt` · `sturm_m8` 의 화면/계기/실내 텍스처는 원본 아틀라스가 수직 반전(v=0 아래) 저장이라 1p 디스플레이가 상하 반전되던 것을 V4.16에서 바로잡음(디스플레이 좌표에서 정방향으로 다시 그려 저장). DB11 내비 'VALKEN / DB-V12 GT', M8 iDrive 'STURM / S8 COUPÉ', M8 계기 'S8 / STURM AWD', 뱃지/라이트/실내 아틀라스 모두 정방향 확인.
- 보류/제외(권리·모델 사유): `k_hatchback_sports`(Puma Rally1 — 작가 댓글 EA WRC 2023), `k_race`(Audi F1 FOM 표기), `k_suv`(Kozak-2 — 핸들·계기 없음), `rgs_hatchback`(Civic — 껍데기), `k_delivery_flat`(Silverado — vk.com 파생 출처), `k_orban` 없음. `base_911_player_car`(Porsche 911 GT3 RS)는 검증 통과·스테이징(`tmp/v416_fleet/models/2023_porsche_911_gt3_rs`)만 하고 이번 빌드에 넣지 않음: 스타터 911은 `makePlayerCar` 전용 리그(절차적 GT3 윙·엔진커버·리어그릴·엠블럼)라 교체 시 별도 이전 작업이 필요하고, 포르쉐 크레스트/레터링/리버리 데칼(i0·i20·i22·i25) 전면 데브랜드가 남아 있음.

## §34 · V4.17 — 전 권역 실사 월드 GLB 18종 + 실내 가구 (Sketchfab CC BY 4.0)

| 게임 자산 (`assets/v417/*.glb`) | 원제목 | 저작자 | 출처 (Sketchfab) | 라이선스 | 변경 내역 |
|---|---|---|---|---|---|
| `chalet_a` | Alpine Chalet house | Gerhald (@Gerhald) | https://sketchfab.com/3d-models/alpine-chalet-house-2ac40506a2d74e60be6e9df6657a6367 | CC BY 4.0 | 정규화(바닥 y=0·중심·m), 재질별 병합, 텍스처 WebP, gltfpack(meshopt) |
| `chalet_b` | Snowy Wooden Hut | gecko0307 (@gecko0307) | https://sketchfab.com/3d-models/snowy-wooden-hut-857c02ab61834df8a8d125ccce6fec2a | CC BY 4.0 | 정규화, 병합, WebP, gltfpack |
| `lighthouse_a` | Lighthouse | KarlDufresne (@KarlDufresne) | https://sketchfab.com/3d-models/lighthouse-464af883421f4ac68ede2605f4f1407b | CC BY 4.0 | 18 m 정규화, WebP, gltfpack |
| `lighthouse_b` (예비) | LightHouse | Shivansh Singh (@ShivanshSingh) | https://sketchfab.com/3d-models/lighthouse-0c58bdf80b5b4f1cb858dd12fad416c3 | CC BY 4.0 | 정규화, WebP, gltfpack |
| `pine` | Pine tree | Andriy Shekh (@Andriy Shekh) | https://sketchfab.com/3d-models/pine-tree-e52769d653cd4e52a4acff3041961e65 | CC BY 4.0 | 9.5 m 정규화, 알파 MASK 0.35, WebP, gltfpack |
| `spruce` | Spruce Trees | INT (@INT) | https://sketchfab.com/3d-models/spruce-trees-43b4157fe30245a88e07141ad39bec27 | CC BY 4.0 | 8 m 정규화, 알파 MASK, WebP, gltfpack |
| `palm_a` | Coconut Palm | evolveduk (@evolveduk) | https://sketchfab.com/3d-models/coconut-palm-26e787f2ff2e4c0fb004c3b0210805a3 | CC BY 4.0 | 8.5 m 정규화, 알파 MASK, WebP, gltfpack |
| `palm_b` | Realistic Palm Tree 4 Free | Next Spring (@Next Spring) | https://sketchfab.com/3d-models/realistic-palm-tree-4-free-917c18d6b2d04d33950dea6e20bc074f | CC BY 4.0 | 12 m 정규화, 알파 MASK, WebP, gltfpack |
| `bed_a` | Old Double Bed | lord_hypersonic (@lord_hypersonic) | https://sketchfab.com/3d-models/old-double-bed-4a9aa945299a45af93bae3b1c1ca886c | CC BY 4.0 | 2.0 m 정규화, WebP, gltfpack |
| `bed_b` (예비) | Bed 06 | Doaa Sheha (@DoaaSheha) | https://sketchfab.com/3d-models/bed-06-30a491ca2dab4b61adc04bd51d3f45c1 | CC BY 4.0 | 2.4 m 정규화, WebP, gltfpack |
| `kitchen_a` (예비) | Kitchen Counter | FordVFX (@FordVFX) | https://sketchfab.com/3d-models/kitchen-counter-e46deaab889548948a31e4264de61e5a | CC BY 4.0 | 2.5 m 정규화, WebP, gltfpack |
| `kitchen_b` | Kitchen | AEN (@aenikl) | https://sketchfab.com/3d-models/kitchen-83492c3bf9b5496aa16306098b188a41 | CC BY 4.0 | 3.3 m 정규화, 병합, WebP, gltfpack |
| `kitchen_c` | Sink in the kitchen island | giahanphan (@giahanphan) | https://sketchfab.com/3d-models/sink-in-the-kitchen-island-4919e5cad4814cd58693a597e35ca3fb | CC BY 4.0 | 1.8 m 정규화, WebP, gltfpack |
| `bath_toilet` | Toilet (game ready) | Sean Thomas (@foon.) | https://sketchfab.com/3d-models/toilet-game-ready-d314d5882be14bc5b5a3914feff9382c | CC BY 4.0 | 0.82 m 정규화, WebP, gltfpack |
| `bath_vanity` | Sink and vanity | Timothy Ahene (@timothyahene) | https://sketchfab.com/3d-models/sink-and-vanity-6e20541ed8f543b28d2e71aef79b7b5e | CC BY 4.0 | 정규화, 병합, WebP, gltfpack |
| `bath_tub` (예비) | Simple Bathtub | neverfollow81 (@neverfollow81) | https://sketchfab.com/3d-models/simple-bathtub-4f0df513307e4d8b958345570f6cf5b0 | CC BY 4.0 | 1.7 m 정규화, WebP, gltfpack |
| `bath_tub2` (예비) | Bathtub | 3ddominator (@roughdominator) | https://sketchfab.com/3d-models/bathtub-3350f81025974c53808a2efd2b31d4fd | CC BY 4.0 | 1.7 m 정규화, WebP, gltfpack |
| `bath_set` (예비) | Bathroom Furniture Set - Game Ready | Melon Polygons (@Melonpolygons) | https://sketchfab.com/3d-models/bathroom-furniture-set-game-ready-0aabe78df5be407ea48e7ed70afd16a0 | CC BY 4.0 | 2.0 m 정규화, WebP, gltfpack |

- AI 생성 표기 0 · 게임 추출 0 · 실존 로고 없음(검증 통과 18/18). 바위 3종(`rock_boulder`·`rock_face`·`rock_cliff`)은 기존 CC0 non-car 자산 `boulder.glb`를 `gltfpack -si`로 감면해 JS에서 `normMax`로 정규화한 것(§ 기존 noncar 크레딧 유지).
- 도심·고속 재사용 GLB는 `assets/hero_seoul/*` 기존 크레딧(§ V4.14) 그대로이며 이번에 신규 취득한 에셋은 위 18종뿐.
- 빌드 스크립트: `tmp/v417_build/bake_v417.py` · 검증/캡처: `tools/capture_v417.py`.

## §35 · V4.18 — 신규 외부 에셋 0건 · 실녹음 배기음 적용 범위 확대
- V4.18은 새 외부 에셋을 반입하지 않았습니다(기존 `assets/hero_seoul` GLB 재사용, `skyscraper.glb`는 비히어로 키트에서만 미사용).
- `muted.io "Free Sample Pack: Performance Cars"`(CC0 1.0) 공개 프리뷰 실녹음 파생 루프 `assets/audio/exhaust/*.ogg` 12종(V4.15 §32 기존 파일, 해시·가공 그대로)을 V4.18부터 **전 52종 중 50종**에 매핑(12 엔진 계열). EV 2종(`ev`, `rgs_van`)은 실녹음 파일 없이 합성 인버터 톤(ev_whine)만 사용합니다.

## §36 · V4.19 — 신규 외부 에셋 0건 (절차 생성 전용)
- V4.19는 새 GLB·텍스처·오디오를 반입하지 않았습니다. 노면 물리(`src/surface_physics.js`)와 도로 AI(`src/road_ai.js`)는 순수 코드입니다.
- 시각 요소는 전부 절차 생성: `v419SurfaceDecals`·`v419SurfaceDecalsSnow`(THREE.CircleGeometry InstancedMesh ×2, 단색 반투명 타원), `v419TrafficLamps`(PlaneGeometry 0.62×0.62 InstancedMesh ×72, `src/textures.js`의 기존 `makeGlowTexture` 재사용), HUD `ABS` 램프·`SURF` 행(HTML/CSS).
- `rgs_bus` 1인칭 숨김은 기존 GLB 내부 메시(재질 `material_90`·`material_91`·`5i58rw_8`)의 cockpit 전용 `visible` 토글일 뿐 에셋 자체는 변경하지 않았습니다(`src/car_meta.js` `COCKPIT_FIX.rgs_bus.cockpitHideMats`).
- 검증/캡처 도구: `tools/capture_v419.py`.

## §37 · V4.20 — 신규 외부 에셋 0건 (절차 텍스처 · 게임 엠블럼 재사용)
- V4.20은 새 GLB·텍스처·오디오를 반입하지 않았습니다. 물웅덩이·슬러시·블랙아이스 데칼은 `src/surface_physics.js` `PATCH_DECAL_STYLES` 수치로 `CanvasTexture`를 런타임에 그립니다(외부 이미지 0).
- Android 런처 아이콘·적응형 아이콘·스플래시(`mobile/android/app/src/main/res/`)는 이 게임의 기존 엠블럼 `emblems/emblem_1_gold_alpine.png`(V4.1.5 자체 제작)를 `mobile/tools/make_icons.py`로 리사이즈·합성한 파생물입니다.
- 에셋 분할 매니페스트 `assets/asset_packs.json`은 선언 파일(HD 팩 페이로드는 M1~M3에서 별도 취득·기록 예정). `mobile/`의 Capacitor 8·AndroidX 라이브러리는 MIT/Apache-2.0.
- 검증/캡처 도구: `tools/capture_v420.py` · 빌드: `mobile/tools/sync_www.py` · `build_asset_packs.py`.

## §38 · V4.21 — 서울 잠실 1:1 실제 지도 데이터 (OpenStreetMap ODbL 1.0 · AWS Terrain Tiles DEM)
- **도로·건물·수계·포인트 (`assets/geo_kr/jamsil/{roads,buildings,water,points}.json`)**: OpenStreetMap — Overpass API 조회 2027-01-02 04:57 KST 스냅샷(3×3 km 박스 S 37.507° W 127.072° N 37.534° E 127.106°). **© OpenStreetMap contributors, ODbL 1.0** (https://www.openstreetmap.org/copyright). 게임 내 표기: 하단 상시 표기(`#geoAttrib`) · 크레딧 모달 «지도 데이터 · DEM» 카드 · `meta.json.attribution`. 타일 데이터베이스(파생 DB)를 배포하지 않는 Produced Work 형태로 게임에 포함하며, 파생 DB 배포 시 ODbL 동일 라이선스 제공 의무가 생길 수 있음(법률 자문 아님 — 출시 전 최종 확인 필요).
- **고도 DEM (`assets/geo_kr/jamsil/dem.bin`)**: AWS Open Data Terrain Tiles — Mapzen/Tilezen Terrarium z15 16타일(27950–27953 × 12693–12696)에서 스티치·이상치 206px 클리닝 후 EPSG:5179 정렬 256×256 int16(cm)으로 리샘플. 출처 표기: AWS Open Data Terrain Tiles / Mapzen·Tilezen (https://registry.opendata.aws/terrain-tiles/). 원천은 ~30 m SRTM 보간본.
- **좌표 파라미터**: EPSG:5179 (KGD2002 / Unified CS) — epsg.io/5179.json. 검증 기준 pyproj 3.8.0(MIT) `geo_coords_test_vectors.json` 15점(서울 0.01 mm · 전국 최악 4.0 mm)을 `src/geo_coords.js` `geoCoordSelfTest()`로 재현(실측 정변환 최악 1.01 mm · 역변환 3.62 mm).
- **런타임 생성물(외부 파일 0)**: 창문 외벽 아틀라스 · 지붕 · 도로 차선(4종) · 타워 유리 텍스처는 모두 `src/geo_kr_world.js` `CanvasTexture` 절차 생성.
- 검증/캡처: `tools/capture_v421_geo.py` · 팩 빌드: `tools/build_geo_kr_pack.py` (둘 다 게임 런타임 비포함 도구).

## §39 · V4.22 — 잠실 비주얼 리마스터 (신규 외부 에셋 0 · 전부 런타임 CanvasTexture 절차 생성)
- **신규 외부 파일 없음.** V4.22 의 모든 질감은 `src/geo_kr_world.js` 에서 코드로 생성: 지형 1024² 타일러블 디테일 노이즈(`makeTerrainDetailTexture` · value noise 4옥타브) · 도로 아스팔트 256×512 4종(`makeRoadTexture` — 골재/마모/균열/도색 모두 절차) · 타워 커튼월 512²(`makeTowerTextures` — 유리·흰 멀리언·발광 창문) · 가로등 빛 웅덩이 128² 방사형(`makeLightPoolTexture`).
- **지오메트리 절차 생성**: 가로등(기둥·암·헤드 병합) · 가로수(5각 줄기 + 20면 수관) · 신호등(기둥·암·하우징 + 3등 원판) · 롯데월드타워(슈퍼타원 단면 24분할 몸체·랜턴 크라운·스카이브리지·칼라·핀). 외부 모델·텍스처 0.
- **데이터 팩 변경 (`assets/geo_kr/jamsil/`)**: `tools/build_geo_kr_pack.py` 재실행으로 `dem.bin`(하상 −6.0 m/−2.5 m · 램프 완경사 평활) · `meta.json`(version 4.22.0) 만 갱신. 도로·건물·수계·포인트·경로 데이터의 출처·라이선스는 §38 과 동일 (© OpenStreetMap contributors, ODbL 1.0 · AWS Open Data Terrain Tiles / Mapzen·Tilezen).
- **트래픽**: V4.22 의 잠실 AI 트래픽 12대는 새 에셋이 아니라 기존 `trafficPool` GLB 메쉬를 재사용(재부모화)한다.
- 검증/캡처: `tools/capture_v4_22_geo.py` (게임 런타임 비포함 도구).
