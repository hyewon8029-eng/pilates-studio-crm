# snow-drift-3d V4.0 배포 안내 (정적 빌드 18.87 MB / 초기 번들 10.21 MB + 지연 로딩 차종 8.66 MB)

이 폴더는 `games/snow-drift-3d/`의 배포용 정적 파일만 추린 **V4.0** 빌드입니다 (index.html, src/, vendor/, assets/, README.md, ASSETS_LICENSE.md, .nojekyll). git 저장소이며 `snow-drift-3d` 브랜치에 V4.0 커밋이 올라가 있습니다 (루트 아래 `games/snow-drift-3d/` 경로).

V4.0 변경 요약: **기능은 V3.6과 100 % 동일(테스트 197/197 무회귀), 아트 디렉션 전면 리마스터** — ① 미니멀 다크 럭셔리 UI(이모지 0, `≡` 드라이브 허브 트레이, 박스 없는 속도계, 카본/알루미늄 SVG 레이싱 휠, 브러시드 페달, 다크 글래스 레이더, 오브시디언+샴페인 골드 패널, 모바일 겹침 해소) ② ACES 필름 톤 + HDR 하이라이트 블룸 + 분리톤/비네트/그레인, 딥 네이비 도심 하늘·앰버 노을 해안·로즈골드 알파인 팔레트, 가로등 라이트 풀·헤드라이트 지면 풀·컨택트 섀도 ③ PBR 도로(asphalt roughness/AO) ④ 1024px 유리 커튼월 도심 빌딩 + 옥상 설비(쿨링타워/팬/벤트/LED 크라운/파라펫) + 모던 간판(ATELIER·ROASTERY·GALLERY·BISTRO·LOUNGE·CONCIERGE…) + 커브/맨홀/배수구/가로수 그레이트 + 직업 건물 7동 통유리 쇼룸·알루미늄 캐노피·LED 소핏·루버 + 해안 콘크리트 난간 + 캡슐 인체 NPC ⑤ 부동산 76채 외관 현대 팔레트 + 호텔 스위트급 3D 실내(허링본 우드 PBR·대리석 포인트 월·플라스터 벽·시더 주방·모듈 소파·유리+브라스 테이블·소파 맞은편 벽걸이 TV·코브 LED·파노라마 창 뷰) ⑥ Poly Haven CC0 텍스처 14장(544 KB) 추가.

## 배포 상태
- **브랜치 푸시**: `hyewon8029-eng/pilates-studio-crm` `snow-drift-3d` 브랜치에 V4.0 정적 빌드(루트 `games/snow-drift-3d/`)를 올립니다. `main` 브랜치와 기존 파일은 그대로입니다.
- **GitHub Pages**: 레포 Pages가 `snow-drift-3d` / `/(root)`로 활성화되어 있어, `snow-drift-3d` 브랜치에 푸시하면 자동으로 다시 빌드됩니다.
  - URL: https://hyewon8029-eng.github.io/pilates-studio-crm/games/snow-drift-3d/
- 차종 GLB 41종은 `assets/cars/`에서 개러지/상점/직업 선택 시점에만 로드되며, **LRU 8대**만 메모리에 유지됩니다(현재 탑승 차종은 축출하지 않음).
- 진행 저장은 브라우저 `localStorage`의 `snowdrift3d.save.v1`(재화·보유·스탬프·직업·부동산)과 `snowdrift3d.garage`(장착 파츠)에 분리 저장됩니다.
- 검증: `python3 tools/functest.py` **197/197 통과** (V4.0에서는 셀렉터·문구 변경분만 정합: `#menuBtn` 트레이 열기, 뮤트 `dataset.muted`+ON/OFF, 수배 별 SVG lit 개수).
