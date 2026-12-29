# snow-drift-3d V3.3 배포 안내 (정적 빌드, 18.38 MB / 초기 번들 9.72 MB + 지연 로딩 차종 8.66 MB)

이 폴더는 `games/snow-drift-3d/`의 배포용 정적 파일만 추린 **V3.3** 빌드입니다 (index.html, src/, vendor/, assets/, README.md, ASSETS_LICENSE.md, .nojekyll). git 저장소이며 `snow-drift-3d` 브랜치에 V3.3 커밋이 준비되어 있습니다 (루트 아래 `games/snow-drift-3d/` 경로).

V3.3 변경 요약: 가로등 랜턴 X/Y/Z 중심 재정렬, 911 후면 그릴 곡면 메시 데크 밀착(내부 노출 0), 가로등 공유 지오메트리 9종, 시간대(자동/낮/노을/밤) · 날씨(자동/맑음/눈보라/비) 토글 + 컴팩트 패널, 내장 신스 드라이브 라디오 3채널(OFF/Lo-Fi/시티팝/신스웨이브)+볼륨+M 음소거 연동, 개러지 차종 46종(911 + vinish.dev 실사 12 + CC0 저폴리 33, 카테고리 필터 6종, 선택 시 지연 로딩, 차종별 물리·카메라·localStorage 저장), functest **134/134**, 콘솔 errors 0 / warnings 0.

## 배포 (완료 — `hyewon8029-eng/pilates-studio-crm`의 `snow-drift-3d` 브랜치)
```bash
cd games/snow-drift-3d-dist
git push https://github.com/hyewon8029-eng/pilates-studio-crm.git HEAD:refs/heads/snow-drift-3d
gh api -X POST repos/hyewon8029-eng/pilates-studio-crm/pages \
  -f "source[branch]=snow-drift-3d" -f "source[path]=/"
# URL: https://hyewon8029-eng.github.io/pilates-studio-crm/games/snow-drift-3d/
```
- `pilates-studio-crm`의 `main` 브랜치·기존 파일은 건드리지 않았고, Pages도 이전에 꺼져 있던 상태(404)라 새로 `snow-drift-3d` 브랜치 루트로 활성화했습니다.
- 차종 GLB 41종은 `assets/cars/`에서 개러지 선택 시점에만 로드됩니다(초기 로드에는 포함되지 않음).
