# SNOW DRIFT 3D — `mobile/` (Capacitor 8 Android shell, V4.20.0)

웹 빌드(`games/snow-drift-3d/` 바로 위)는 **한 글자도 바꾸지 않고** 그대로 Android WebView에 싣고, 네이티브 껍데기만
여기서 관리한다. 설계 원본: [`../tmp/v413_native_plan/ARCHITECTURE.md`](../tmp/v413_native_plan/ARCHITECTURE.md) ·
따라 하기 체크리스트: [`../docs/ANDROID_BUILD_GUIDE.md`](../docs/ANDROID_BUILD_GUIDE.md).

| 항목 | 값 |
|---|---|
| 프레임워크 | Capacitor **8.7.2** (`@capacitor/core` · `@capacitor/android` · `@capacitor/cli`) |
| 앱 이름 / 패키지 | `SNOW DRIFT 3D` · `com.snowdrift3d.app` (ARCHITECTURE §2.2 정의) |
| 버전 | `versionName 4.20.0` · `versionCode 42000` (= `GAME_VERSION` 4.20.0 → ×10000) |
| SDK | minSdk **24** · compileSdk/targetSdk **36** (Play 2026-08-31 요건) · AGP 8.13.0 · Gradle 8.14.3 · JDK 21 |
| 화면 | 세로 고정(`screenOrientation="portrait"`) · 전체화면 몰입(상태바·내비바·컷아웃 숨김) · `FLAG_KEEP_SCREEN_ON` |
| 권한 | `INTERNET` 하나 (+ AndroidX가 자동으로 넣는 서명 전용 `…DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`) |
| 웹 자산 | `www/` (생성물, gitignore) → `npx cap sync android` → `android/app/src/main/assets/public/` |

## 폴더

```
mobile/
  package.json · package-lock.json      Capacitor 8.7.2 고정 (npm ci)
  capacitor.config.json                 appId com.snowdrift3d.app · webDir www · https://localhost · #0b0f16
  tools/sync_www.py                     웹 빌드 → mobile/www (index.html·src·vendor·emblems·assets) 생성
  tools/build_asset_packs.py            src/config.js·assets.js + 실제 파일 크기 → ../assets/asset_packs.json
  tools/make_icons.py                   골드 알파인 엠블럼 → 런처 아이콘·적응형 아이콘·스플래시
  ci/github-workflows-android-build.yml 워크플로 원본 (GitHub 웹에서 `.github/workflows/android-build.yml` 로 1회 등록해 활성화)
  android/                              `npx cap add android` 생성 + V4.20 커스터마이즈
    app/build.gradle                    versionCode/versionName · 릴리스 서명(env KEYSTORE_PATH …)
    app/src/main/AndroidManifest.xml    INTERNET 하나 · portrait · hardwareAccelerated · glEs 3.0
    app/src/main/java/com/snowdrift3d/app/MainActivity.java   몰입 전체화면 · keep-screen-on · WebView 설정
    app/src/main/res/values/styles.xml  AppTheme.NoActionBar (cutout shortEdges) · 스플래시 테마
    app/src/main/res/values/colors.xml  #0B0F16 · 금색 강조 #C9B27C
  www/ · node_modules/ · android/**/build/   생성물 — gitignore (커밋 금지)
```

## 자주 쓰는 명령 (Node 24 · JDK 21 · Android SDK 36 필요)

```bash
cd games/snow-drift-3d/mobile
npm ci                                  # Capacitor 8.7.2 설치
python3 tools/build_asset_packs.py      # 매니페스트 재생성 (--check 는 CI 가드)
python3 tools/sync_www.py               # 웹 빌드 → www/
npx cap sync android                    # www/ + 플러그인 → android 프로젝트
cd android && ./gradlew assembleDebug   # 디버그 APK
./gradlew bundleRelease assembleRelease # 서명 AAB + APK (KEYSTORE_PATH 등 환경변수 있을 때만 서명)
```

## 에셋 분할 스트리밍 (V4.20 어댑터)

- 매니페스트: `../assets/asset_packs.json` — `core`(설치 시·현재 V4.20 1K 전체) + HD 팩 9개(`city_seoul_hd`,
  `coast_alpine_hd`, `cars_hd_sport|sedan|suv|classic|special|common`, `exhaust_lossless`). `state:"planned"` 는
  ARCHITECTURE §4 의 HD 페이로드가 M1~M3에서 채워진다는 뜻.
- 로더: `../src/asset_loader.js` — `assetUrl(p)` 하나가 모든 로더(`assets.js` · `world_kit.js` · `hero_seoul.js` ·
  `character.js` · `exhaust_samples_v415.js`)의 경로를 해석한다.
  - **웹**: 입력 문자열 그대로 반환 (V4.19와 동일 · `errors 0`).
  - **네이티브**: `window.SnowDriftNative.getPackStates()` 가 `{ installed: true, baseUrl }` 라고 답한 팩은
    `<baseUrl>/<코어 상대경로>` 로 치환, 아니면 원래 코어 경로(1K 폴백).
  - CDN/R2 모드: `manifest.native.cdnBaseUrl` + `localStorage["sd3d.pack.<pack>@<ver>"]="1"` 플래그.
- QA 훅: `__game.v4200.assetLoader.{state,url,pick,simulate,clear}` (`tools/capture_v420.py verify`).
- **아직 없는 것(M1~M2)**: Play Asset Delivery 에셋 팩 모듈(`assetpacks/<pack>/`) · Kotlin `AssetPackPlugin` ·
  `PackPathHandler`(WebViewAssetLoader `/packs/` 경로) · R2 다운로더. 매니페스트·로더·훅은 그 계약 그대로다.
