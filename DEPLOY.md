# snow-drift-3d V3.1 배포 안내 (정적 빌드, 27MB / 64파일)

이 폴더는 `games/snow-drift-3d/`의 배포용 정적 파일만 추린 **V3.1** 빌드입니다 (index.html, src/, vendor/, assets/, README.md, ASSETS_LICENSE.md, .nojekyll). git 저장소이며 `snow-drift-3d` 브랜치에 V3.1 커밋이 준비되어 있습니다 (루트 아래 `games/snow-drift-3d/` 경로). V3.1 변경: 휴게소 충돌·가로등 기둥·도심 파사드·클러스터/룸미러·실사형 트래픽(vinish CC BY 4.0)·터널 마킹·911 엔진 커버·방향지시등.

## 방법 A — 기존 공개 레포 `pilates-studio-crm`에 새 브랜치로 추가 (main 브랜치·기존 파일은 그대로)
```bash
cd games/snow-drift-3d-dist
git push https://github.com/hyewon8029-eng/pilates-studio-crm.git HEAD:refs/heads/snow-drift-3d
gh api -X POST repos/hyewon8029-eng/pilates-studio-crm/pages \
  -f "source[branch]=snow-drift-3d" -f "source[path]=/games/snow-drift-3d"
# URL: https://hyewon8029-eng.github.io/pilates-studio-crm/games/snow-drift-3d/
```
(주의: pilates-studio-crm 레포에 GitHub Pages가 새로 켜집니다. 레포는 이미 공개이며 main 브랜치/파일은 건드리지 않습니다.)

## 방법 B — 새 공개 레포 `snow-drift-drive-3d` (권장, 사용자가 레포를 먼저 만들거나 앱에 생성 권한 필요)
1. github.com/new 에서 이름 `snow-drift-drive-3d`, Public, README/ignore 없이 생성 (또는 GitHub 연결 앱에 저장소 생성 권한 추가)
2. 아래 실행:
```bash
cd games/snow-drift-3d-dist
git remote add origin https://github.com/hyewon8029-eng/snow-drift-drive-3d.git
git push -u origin snow-drift-3d:main
gh api -X POST repos/hyewon8029-eng/snow-drift-drive-3d/pages -f "source[branch]=main" -f "source[path]=/games/snow-drift-3d"
# URL: https://hyewon8029-eng.github.io/snow-drift-drive-3d/games/snow-drift-3d/
```
3. Pages 빌드 완료(1~3분) 후 `curl -sI https://hyewon8029-eng.github.io/.../` 200 확인.
