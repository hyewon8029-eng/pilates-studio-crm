# SNOW DRIFT 3D — Android 빌드 · Play 스토어 등록 체크리스트 (V4.20.0)

> 이 문서 하나만 따라 하면 **$25 Play 개발자 등록 → 서명 키 → AAB 업로드 → 12명 × 14일 비공개 테스트 → 공개 출시**까지 갈 수 있다.
> 설계 근거: [`../tmp/v413_native_plan/ARCHITECTURE.md`](../tmp/v413_native_plan/ARCHITECTURE.md) · 네이티브 셸: [`../mobile/`](../mobile/README.md)

---

## 0. 지금 어디까지 되어 있나 (2027-01-02 V4.20.0 실측)

| 항목 | 상태 |
|---|---|
| Capacitor 8.7.2 Android 프로젝트 | ✅ `mobile/android/` 생성 (`npx cap add android`, minSdk 24 · compile/target **36** · AGP 8.13.0 · Gradle 8.14.3) |
| 앱 ID / 이름 / 버전 | `com.snowdrift3d.app` · `SNOW DRIFT 3D` · `versionName 4.20.0` · `versionCode 42000` |
| 권한 | ✅ `INTERNET` 1개 (+ AndroidX 자동 서명 권한 `…DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`) |
| 화면 | ✅ 세로 고정 · 몰입 전체화면(상태바·내비바·컷아웃 숨김) · 화면 꺼짐 방지 · WebView 텍스트 확대 100% 고정 |
| 아이콘·스플래시 | ✅ 골드 알파인 엠블럼으로 전 해상도 교체 (`mobile/tools/make_icons.py`) |
| 에셋 분할 스트리밍 | ✅ `assets/asset_packs.json`(10팩) + `src/asset_loader.js` (웹 = 무변경 · 네이티브 = PAD/CDN 베이스 전환). **HD 페이로드 자체는 M1~M3** |
| GitHub Actions 워크플로 | ✅ 원본 `mobile/ci/github-workflows-android-build.yml` (YAML 검증 완료) — `workflow_dispatch` + `snow-drift-3d` 경로 필터 push · 디버그 APK 상시 · 서명 AAB/APK는 Secrets 있을 때 · **⚠ 저장소 루트 `.github/workflows/android-build.yml` 등록은 1회 수동(§3-0)** |
| **로컬 실측 빌드** | ✅ **디버그 APK 121,675,954 B (116.0 MB)** · `aapt2`: targetSdk 36 · `apksigner`: v2 서명 검증 · `zipalign`: OK · 내부 `assets/public/*` md5 = 소스와 일치 |
| **로컬 실측 릴리스** | ✅ 서명 키 없이 `bundleRelease` 성공 — **미서명 AAB 118,390,012 B (112.9 MB)** (`BundleConfig.pb` · `base/manifest/...` · `base/assets/public/index.html` 포함). 서명만 키스토어를 넣으면 된다 |
| Play Console 등록 | ⬜ **수남님 몫** ($25 가입 → 앱 등록 → IARC → 데이터 보안 → AAB 업로드 → 비공개 테스트 12명×14일) |
| 서명 업로드 키 | ⬜ 수남님이 한 번 생성 → GitHub Secrets 4개 (+ Play Console 업로드 키 등록) |

로컬 빌드에 쓴 도구(이 서버에 없어서 작업 중 설치): Node **24.24.0** · Temurin JDK **21.0.13.1** · Android cmdline-tools **12.0** + `platforms;android-36` + `build-tools;36.0.0` + `platform-tools` 37.0.3 · Gradle 8.14.3(래퍼).

---

## 1. 지금 바로 폰에서 해 보기 (Play 등록 전 · 5분)

1. **APK 받기** — 빌드된 디버그 APK: `/workspace/downloads/snowdrift3d-v4.20.0-debug.apk` (121.2 MB).
   또는 GitHub ▸ Actions ▸ 최신 실행 ▸ Artifacts ▸ `snowdrift3d-debug-apk`.
2. 폰에서 **설정 ▸ 보안 ▸ 알 수 없는 앱 설치 허용**(파일 관리자/크롬)을 켜고 APK를 연다.
3. 설치 후 실행 → 스플래시(골드 엠블럼) → 타이틀 → **탭하여 출발**.
   - 세로 고정·전체화면, 상태바 없음. 화면을 꺼도 게임은 안 꺼진다(`FLAG_KEEP_SCREEN_ON`).
   - 첫 터치에서 WebAudio가 열려 배기음이 난다(`setMediaPlaybackRequiresUserGesture(false)`).
   - 세이브는 `localStorage`(`snowdrift3d.save.v1`) — 앱을 지우면 함께 지워진다.
4. 디버그 APK는 Gradle의 임시 debug 키로 서명된다 → **Play 업로드 불가, 사이드로드 테스트 전용**.
   실기기에서 WebView GPU/발열/60fps를 확인한 뒤 §4로 넘어간다.

> 디버그 APK가 100 MB를 넘는 이유: V4.20 코어 웹 빌드 전체(137 MB, 압축 후 121 MB)를
> `android/app/src/main/assets/public/`에 **오프라인으로 전부** 넣기 때문이다(ARCHITECTURE §4 `core` 팩).
> Play 정식 배포는 AAB(112.9 MB) → Play가 기기별로 필요한 부분만 내려준다.

---

## 2. 로컬에서 직접 빌드하기 (선택 · 서버/PC 공통)

준비물: **Node 24**, **JDK 21**, **Android SDK**(`platforms;android-36`, `build-tools;36.0.0`, `platform-tools`).

```bash
cd games/snow-drift-3d/mobile
npm ci                                   # Capacitor 8.7.2 고정 설치 (package-lock.json)
python3 tools/build_asset_packs.py --check   # 매니페스트가 최신인지 확인 (stale면 exit 1)
python3 tools/sync_www.py                # 웹 빌드 → mobile/www (317 files · 137.1 MB)
npx cap sync android                     # www → android/app/src/main/assets/public + 플러그인 설정
cd android
export JAVA_HOME=/path/to/jdk-21 ANDROID_HOME=/path/to/android-sdk
./gradlew assembleDebug                  # → app/build/outputs/apk/debug/app-debug.apk
./gradlew bundleRelease assembleRelease  # → app/build/outputs/.../release/app-release.aab (키 없으면 unsigned)
```

검증(워크플로가 그대로 하는 것):

```bash
BT=$ANDROID_HOME/build-tools/36.0.0
$BT/aapt2 dump badging app/build/outputs/apk/debug/app-debug.apk | grep -E "^(package|targetSdkVersion|uses-permission)"
#   package: name='com.snowdrift3d.app' versionCode='42000' versionName='4.20.0' ...
#   targetSdkVersion:'36'
#   uses-permission: name='android.permission.INTERNET'
$BT/apksigner verify --verbose --print-certs app/build/outputs/apk/debug/app-debug.apk
$BT/zipalign -c -v 4 app/build/outputs/apk/debug/app-debug.apk | tail -1
```

---

## 3. GitHub Actions 로 APK/AAB 만들기

### 3-0. 워크플로 활성화 (처음 한 번 · 1분)

워크플로 원본은 저장소 안 `games/snow-drift-3d/mobile/ci/github-workflows-android-build.yml` 에 커밋되어 있다.
그런데 GitHub Actions는 **저장소 루트의 `.github/workflows/*.yml`** 만 읽고, Pickle의 GitHub 연결에는 `workflows` 권한이 없어
그 경로를 만드는 푸시는 GitHub가 거부한다(`refusing to allow a GitHub App to create or update workflow … without workflows permission`).
→ 둘 중 하나를 한 번만 하면 된다.

- **방법 A (웹에서 붙여넣기, 권장)**: GitHub ▸ `hyewon8029-eng/pilates-studio-crm` ▸ 브랜치 `snow-drift-3d` ▸ **Add file ▸ Create new file** ▸ 파일 이름
  `.github/workflows/android-build.yml` ▸ [이 파일](../mobile/ci/github-workflows-android-build.yml) 내용 전체를 붙여넣고 Commit.
  (기본 브랜치 `main`에는 만들지 않는다 — `main` 무변경 원칙.)
- **방법 B**: GitHub 설정 ▸ Applications ▸ Pickle 앱 권한에 **Workflows: Read and write**를 추가한 뒤, 이 파일을 루트로 복사해 커밋.

활성화되면 아래가 동작한다.

- 파일: `.github/workflows/android-build.yml` (원본: `games/snow-drift-3d/mobile/ci/github-workflows-android-build.yml`).
- **자동 트리거**: `snow-drift-3d` 브랜치에 아래 경로 중 하나가 push 되면 실행.
  `games/snow-drift-3d/mobile/**` · `src/asset_loader.js` · `src/config.js` · `assets/asset_packs.json` · `index.html` · 워크플로 파일.
  → 웹 전용 push(`src/main.js` 등)에는 **반응하지 않으니** GitHub Pages 배포에 영향 없다.
- **수동 트리거**: Actions ▸ *Android Build (SNOW DRIFT 3D)* ▸ Run workflow ▸ branch `snow-drift-3d` ▸ `build_type` = `both`/`debug`/`release`.
  (기본 브랜치 `main`에는 이 워크플로 파일이 없어 버튼이 안 보일 수 있다 — 그때는 `mobile/**` 경로에 아무 파일이나 push 하면 자동 실행되고, 실행이 한 번 있으면 Actions 목록에 워크플로가 보인다. `main`은 건드리지 않는다.)
- 산출물(Artifacts, 30일 보관): `snowdrift3d-debug-apk` · (키 있을 때) `snowdrift3d-release-aab-apk`.
- 워크플로가 스스로 하는 검증: 매니페스트 `--check` → `npm ci` → `sync_www` → `cap sync` → `assembleDebug` →
  `aapt2`(패키지명·targetSdk 36·권한 INTERNET 하나) → `apksigner verify` → APK 안 `assets/public/index.html`·`asset_packs.json` 확인 →
  (릴리스) AAB 안 `BundleConfig.pb`·`base/manifest`·`base/assets/public/*` 확인 + `apksigner`/`aapt2`.

### 3-1. 업로드 키스토어 만들기 (한 번만)

```bash
keytool -genkeypair -v -keystore upload-keystore.jks -alias snowdrift -keyalg RSA -keysize 2048 -validity 10000
#   비밀번호 2개(스토어 / 키)를 정한다 — 분실하면 Play 앱 업데이트에 다시 업로드 키를 요청해야 하니 안전한 곳에 백업.
base64 -w0 upload-keystore.jks > keystore.b64        # macOS: base64 -i upload-keystore.jks -o keystore.b64
```

GitHub ▸ 저장소 ▸ Settings ▸ Secrets and variables ▸ Actions ▸ New repository secret — **4개**:

| Secret 이름 | 값 |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | `keystore.b64` 파일 내용 전체 |
| `KEYSTORE_PASSWORD` | 스토어 비밀번호 |
| `KEY_ALIAS` | `snowdrift` |
| `KEY_PASSWORD` | 키 비밀번호 |

- `*.jks`·`*.keystore`·`keystore.properties`는 `mobile/.gitignore`에 이미 막혀 있다. **키 파일을 커밋하지 않는다.**
- Play Console ▸ 앱 무결성 ▸ **Play 앱 서명**을 켜고, 위 업로드 키를 등록한다(Google이 배포용 서명 키를 따로 관리).
- 키가 없으면 워크플로의 릴리스 단계는 경고만 띄우고 건너뛴다(디버그 APK는 그대로 나온다).

---

## 4. Play Console 체크리스트 ($25 · 수남님 수동 단계)

### 4-1. 계정 · 앱 만들기
- [ ] [play.google.com/console](https://play.google.com/console) → 개발자 계정 가입 **$25 (1회)** · 신원 확인(신분증 사진) · 연락처 이메일.
- [ ] *앱 만들기*: 앱 이름 `SNOW DRIFT 3D` · 기본 언어 **한국어** · 앱/게임 **게임** · 무료.
- [ ] 패키지 이름은 **`com.snowdrift3d.app`** (AAB에서 자동 인식 — 등록 후 변경 불가). 바꾸려면 지금: `mobile/capacitor.config.json`의 `appId` + `mobile/android/app/build.gradle`의 `namespace`/`applicationId` (2군데) + 폴더 `java/com/snowdrift3d/app/`.

### 4-2. 스토어 등록정보
- [ ] 앱 아이콘 **512×512** (앱 안 아이콘과 같은 골드 엠블럼으로 뽑는다).
- [ ] 대표 그래픽 **1024×500**, 휴대전화 스크린샷 **최소 2장**(세로, `shots/v420_*.png`·`v419_*.png` 화면을 그대로 쓰면 된다).
- [ ] 짧은 설명(80자) · 전체 설명: "30km 가상 순환로를 달리는 오프라인 3D 드라이브 게임. 48종 차종·사계절 노면 물리·사계절·튜닝·직업." 가상 브랜드·가상 지명 명시.
- [ ] 카테고리: **레이싱** · 태그: 자동차, 드라이빙, 오프라인.

### 4-3. 정책 설문 (전부 "없음"으로 답한다)
- [ ] **콘텐츠 등급(IARC)**: 폭력·성·도박·약물 없음, 광고 없음, 인앱 구매 없음 → 등급 설문 완료 후 등급 받기.
- [ ] **데이터 보안**: "앱이 데이터를 수집하거나 공유하지 않음" · 세이브는 기기 `localStorage`만 · `INTERNET` 권한은 (나중에) 고화질 팩 다운로드용.
- [ ] **광고**: 광고 포함 안 함 (SDK 없음).
- [ ] **개인정보처리방침 URL** — 게임 안 문구와 같은 문서(`docs/PRIVACY_POLICY.md`)를 배포 주소로:
      `https://hyewon8029-eng.github.io/pilates-studio-crm/games/snow-drift-3d/docs/PRIVACY_POLICY.md`
      *(등록 전 이 문서의 "대표 연락처"를 실제 문의 이메일로 채운다.)*
- [ ] **가상 재화 고지**: 게임 내 원화 표시는 실제 화폐가 아니며 Play 인앱 결제는 사용하지 않는다(현재 `billing.js`는 모의 어댑터).

### 4-4. 출시 전 테스트
- [ ] **내부 테스트**(최대 100명, 빠름)로 먼저 AAB 업로드 → 링크 설치 → 실기기 확인.
- [ ] **비공개 테스트**: 개인 개발자 계정의 새 앱은 **테스터 12명 이상이 14일 연속 테스트**해야 프로덕션 출시 신청 가능.
      테스터 이메일 12개를 *테스트 대상자* 목록에 넣고 **참여 링크**를 보내 전원이 수락·설치하게 한다(출시 후에는 테스터 해제 가능).
      - 테스터 모집 아이디어: 지인·가족 + 커뮤니티(디시/클리앙/레딧 X 게시)·차 동호회. 설치만 해 두면 요건 충족(플레이 시간 요구는 없음).
- [ ] **프로덕션 출시 신청** → 검토(보통 수 시간~3일) → 공개.

### 4-5. 업데이트 때마다
- [ ] `src/config.js` `GAME_VERSION` 올리기 → `python3 mobile/tools/build_asset_packs.py` → `mobile/android/app/build.gradle` `versionName`/`versionCode` 올리기(4.21.0 → `42100`) → `functest` 타이틀 문자열 갱신 → 커밋·push → Actions `release` → AAB 다운로드 → Play Console 업로드.

---

## 5. 다음 단계 — HD 팩 실제 채우기 (M1~M3, 코드 아닌 에셋 작업)

지금 `assets/asset_packs.json`은 **계약**이고, HD 페이로드는 아직 없다(`state: "planned"`). 게임은 팩이 없어도 100% 돌아간다(코어 1K).

| 단계 | 할 일 | 완료 기준 |
|---|---|---|
| M1 | Play Asset Delivery 에셋 팩 모듈 `assetpacks/<pack>/` + `AssetPackPlugin`(Kotlin: `getPackStates/fetch/getPackPath`) + WebViewAssetLoader `/packs/` 핸들러 + `city_seoul_hd` 파일럿(HDRI 2K 3종·2K PBR 8세트·4K 아스팔트) | `window.SnowDriftNative` 존재 → `assetUrl()` 자동 전환, 팩 설치/삭제 시 2K↔1K 폴백 |
| M1' | 또는 Cloudflare R2: `manifest.native.cdnBaseUrl` 채우고 `wrangler r2 object put packs/<pack>@1/...` + `localStorage["sd3d.pack.<pack>@1"]="1"` 다운로더 | 같은 `assetUrl()` 그대로, 심사 없이 즉시 반영 |
| M2 | PAD 통합 + Play Console 내부 테스트 트랙 업로드 | 내부 테스트 링크에서 on-demand 다운로드 동작 |
| M3 | 4개 팩 콘텐츠 제작(서울/해안알파인/차종 6팩/무손실 배기음) → 전체 설치 ≈1.1 GB | 스토어 스크린샷·실기기 60fps |

팩 파일 규칙: **코어와 같은 상대경로**(예: `gfx_v411/asphalt_02_diff.webp` 의 4K 버전을 `city_seoul_hd` 팩에 같은 이름으로) — `asset_loader.js`가 `<packBase>/<코어 상대경로>`로 바꿔 준다.
`cars_hd_*` 5팩은 지금 매니페스트에 **실제 GLB 파일 목록(`items`)이 car 분류별로 들어가 있다**(sport 15 · sedan 9 · suv 8 · classic 6 · special 14).

---

## 6. 자주 겪는 문제

| 증상 | 해결 |
|---|---|
| Actions에서 `Target SDK 36` 관련 실패 | 워크플로의 `sdkmanager --install "platforms;android-36" "build-tools;36.0.0"` 단계가 실행됐는지 확인 (setup-android 다음). |
| `bundleRelease`에서 `No space left on device` / bundletool IOException | 임시 폴더 디스크가 작다. 로컬이면 `-Dorg.gradle.jvmargs=-Xmx1536m -Djava.io.tmpdir=<큰 디스크>/tmp` (이 서버 `/tmp`가 128 MB tmpfs라 이 옵션으로 해결). |
| 릴리스 단계가 "skipped — Secrets not configured" | §3-1의 시크릿 4개 이름을 정확히 다시 확인 (`ANDROID_KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD`). |
| Play 업로드: "업로드 키가 등록되지 않음" | Play Console ▸ 앱 무결성 ▸ Play 앱 서명 ▸ 업로드 키 인증서 내려받기/등록. |
| `aapt2` 패키지명이 다름 | `capacitor.config.json` `appId`와 `app/build.gradle`의 `namespace`/`applicationId`를 **모두** `com.snowdrift3d.app` 으로. |
| 폰에서 검은 화면 | WebGL2 미지원 기기(안드로이드 7.0 미만·초저가 GPU). Chrome 원격 디버깅(`chrome://inspect`)으로 콘솔 확인. Capacitor 로그는 `adb logcat | grep Capacitor`. |
| `npx cap`가 `uv_os_get_passwd` 로 죽음 (이 서버 같은 `/etc/passwd` 없는 컨테이너) | 로컬 생성 전용 임시 패치(커밋 금지): `mobile/node_modules/@ionic/utils-terminal/dist/info.js`의 `os.userInfo()`를 try/catch로 감쌈. CI·일반 PC에는 해당 없음. |
| `npm` 캐시가 커짐 | `mobile/node_modules`·`~/.gradle`는 gitignore. 필요 없으면 삭제해도 다음 `npm ci`·Gradle이 복구한다. |

---

## 7. 관련 파일 색인

- `mobile/package.json` · `capacitor.config.json` · `mobile/.gitignore`
- `mobile/tools/sync_www.py` · `build_asset_packs.py` · `make_icons.py`
- `mobile/android/` (Capacitor 8 + 커스터마이즈)
- `src/asset_loader.js` · `assets/asset_packs.json`
- `mobile/ci/github-workflows-android-build.yml` (워크플로 원본 — §3-0 방법 A로 저장소 루트 `.github/workflows/android-build.yml` 에 한 번 등록)
- `tools/capture_v420.py` (검증·스크린샷) · `shots/v420_puddle_soft_fix.png` · `shots/v420_alpine_ice_slush_fix.png` · `shots/v420_mobile_portrait.png`
- `tmp/v413_native_plan/ARCHITECTURE.md` (원 설계)
