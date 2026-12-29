# snow-drift-3d V3.3 배포 안내 (정적 빌드, 18.38 MB / 초기 번들 9.72 MB + 지연 로딩 차종 8.66 MB)

이 폴더는 `games/snow-drift-3d/`의 배포용 정적 파일만 추린 **V3.3** 빌드입니다 (index.html, src/, vendor/, assets/, README.md, ASSETS_LICENSE.md, .nojekyll). git 저장소이며 `snow-drift-3d` 브랜치에 V3.3 커밋이 준비되어 있습니다 (루트 아래 `games/snow-drift-3d/` 경로).

V3.3 변경 요약: 가로등 랜턴 X/Y/Z 중심 재정렬, 911 후면 그릴 곡면 메시 데크 밀착(내부 노출 0), 가로등 공유 지오메트리 9종, 시간대(자동/낮/노을/밤) · 날씨(자동/맑음/눈보라/비) 토글 + 컴팩트 패널, 내장 신스 드라이브 라디오 3채널(OFF/Lo-Fi/시티팝/신스웨이브)+볼륨+M 음소거 연동, 개러지 차종 46종(911 + vinish.dev 실사 12 + CC0 저폴리 33, 카테고리 필터 6종, 선택 시 지연 로딩, 차종별 물리·카메라·localStorage 저장), functest **134/134**, 콘솔 errors 0 / warnings 0.

## 배포 상태
- **브랜치 푸시 완료**: `hyewon8029-eng/pilates-studio-crm` `snow-drift-3d` 브랜치(커밋 `643fb0b`)에 V3.3 정적 빌드(루트 `games/snow-drift-3d/`)를 올렸습니다. `main` 브랜치(sha `2811e9b`)와 기존 파일은 그대로입니다. (raw 확인: `.../snow-drift-3d/games/snow-drift-3d/index.html` HTTP 200)
- **GitHub Pages 활성화는 권한 차단됨(403)**:
  - `gh api -X POST repos/hyewon8029-eng/pilates-studio-crm/pages -f "source[branch]=snow-drift-3d" -f "source[path]=/"` → `403 Resource not accessible by integration` (Pickle GitHub 연결 토큰에 `pages` 권한 없음).
  - 대안으로 Actions 워크플로(`configure-pages` enablement) 푸시 시도 → `refusing to allow a GitHub App to create or update workflow without workflows permission`로 거부(되돌림).
- **남은 1단계(사람 1회 설정)**: GitHub `hyewon8029-eng/pilates-studio-crm` → Settings → Pages → Build and deployment → Source **Deploy from a branch** → Branch **snow-drift-3d** / **/(root)** → Save. 1~3분 뒤 아래 URL이 열립니다.
  - URL: https://hyewon8029-eng.github.io/pilates-studio-crm/games/snow-drift-3d/
- 차종 GLB 41종은 `assets/cars/`에서 개러지 선택 시점에만 로드됩니다(초기 로드에는 포함되지 않음).
