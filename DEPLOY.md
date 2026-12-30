# snow-drift-3d V3.5 배포 안내 (정적 빌드, 18.52 MB / 초기 번들 9.72 MB + 지연 로딩 차종 8.66 MB)

이 폴더는 `games/snow-drift-3d/`의 배포용 정적 파일만 추린 **V3.5** 빌드입니다 (index.html, src/, vendor/, assets/, README.md, ASSETS_LICENSE.md, .nojekyll). git 저장소이며 `snow-drift-3d` 브랜치에 V3.5 커밋이 올라가 있습니다 (루트 아래 `games/snow-drift-3d/` 경로).

V3.5 변경 요약: **수익화 상점**(차종 46 · 튜닝 파츠 72 · 프리미엄 팩 3종, `src/billing.js` mock Google Play Billing 단일 어댑터 + `snowdrift3d.save.v1` 세이브: 1,500🪙·0💎·스타터 무료 차 2대만 보유, 나머지 44대 잠금), **내 차고 ↔ 🛒 상점 분리**, **직업 건물 7동(6종)** + **역할 NPC 23명**, **플레이 가능 직업 12종**(대여 차량 · 3D 비콘 · 미션 HUD · 제한시간 · 보상), **포토 모드**(HUD 숨김 · 자유 궤도 카메라 · 필터 4종 · PNG 저장), **바이옴 스탬프 5종**(+300🪙 +1💎), **1인칭 와이퍼 스윕 + 비상등(H)**. 새 외부 에셋 0. functest **169/169** (기존 148 + V3.5 21), 콘솔 errors 0 / warnings 0. 스크린샷 `git show`가 아닌 저장소 밖 `games/snow-drift-3d/shots/v35_*.png` 15장 (배포 폴더에는 포함하지 않음).

## 배포 상태
- **브랜치 푸시**: `hyewon8029-eng/pilates-studio-crm` `snow-drift-3d` 브랜치에 V3.5 정적 빌드(루트 `games/snow-drift-3d/`)를 올립니다. `main` 브랜치(sha `2811e9b`)와 기존 파일은 그대로입니다.
- **GitHub Pages**: 레포 Pages가 `snow-drift-3d` / `/(root)`(build_type legacy, 상태 built)로 활성화되어 있어, `snow-drift-3d` 브랜치에 푸시하면 자동으로 다시 빌드됩니다.
  - URL: https://hyewon8029-eng.github.io/pilates-studio-crm/games/snow-drift-3d/
- 차종 GLB 41종은 `assets/cars/`에서 개러지/상점/직업 선택 시점에만 로드되며, **LRU 8대**만 메모리에 유지됩니다(현재 탑승 차종은 축출하지 않음).
- 진행 저장은 브라우저 `localStorage`의 `snowdrift3d.save.v1`(재화·보유·스탬프·직업)과 `snowdrift3d.garage`(장착 파츠)에 분리 저장됩니다.
