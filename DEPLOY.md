# snow-drift-3d V3.4 배포 안내 (정적 빌드, 18.38 MB / 초기 번들 9.72 MB + 지연 로딩 차종 8.66 MB)

이 폴더는 `games/snow-drift-3d/`의 배포용 정적 파일만 추린 **V3.4** 빌드입니다 (index.html, src/, vendor/, assets/, README.md, ASSETS_LICENSE.md, .nojekyll). git 저장소이며 `snow-drift-3d` 브랜치에 V3.4 커밋이 올라가 있습니다 (루트 아래 `games/snow-drift-3d/` 경로).

V3.4 변경 요약: `selectCar()` 비동기 레이스 가드(`carReqId` 요청 토큰), `disposeCarRig()` 자체 Geometry/Material/Texture 전량 dispose + 공유 자산 보호, `loadedGlb` LRU 캐시 상한 8대(장착 중 차종 보호·축출 시 GPU 해제), 라디오 첫 탭 `init()` + `visibilitychange` 백그라운드 타이머 정지/복귀, GT3 윙 엔드플레이트 슬림(30 mm 박스 → 14 mm 베벨 스위프드 플레이트), 터치 핸들 1:1 각도(135° 풀락)·중앙 atan2 가드·속도 비례 셀프 센터링 스프링, 원터치 하차 EXIT(D 정차 → 자동 P + 하차, 주행 중 토스트), functest **148/148**, 콘솔 errors 0 / warnings 0.

## 배포 상태
- **브랜치 푸시**: `hyewon8029-eng/pilates-studio-crm` `snow-drift-3d` 브랜치에 V3.4 정적 빌드(루트 `games/snow-drift-3d/`)를 올립니다. `main` 브랜치(sha `2811e9b`)와 기존 파일은 그대로입니다.
- **GitHub Pages**: 레포 Pages가 `snow-drift-3d` / `/(root)`(build_type legacy, 상태 built)로 이미 활성화되어 있어, `snow-drift-3d` 브랜치에 푸시하면 자동으로 다시 빌드됩니다.
  - URL: https://hyewon8029-eng.github.io/pilates-studio-crm/games/snow-drift-3d/
- 차종 GLB 41종은 `assets/cars/`에서 개러지 선택 시점에만 로드되며, **LRU 8대**만 메모리에 유지됩니다(현재 탑승 차종은 축출하지 않음).
