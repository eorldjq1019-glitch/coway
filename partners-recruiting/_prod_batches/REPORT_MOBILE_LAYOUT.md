# REPORT_MOBILE_LAYOUT_20260919 — 세컨드잡 사이트 모바일 밀림·겹침 정정

작성: 클로드(2026-09-19 KST). agy 2회(9.8분·1.9분) — 1차가 코드 정정과 스크립트를 만들었고, 2차는 무작업. verify·판정·커밋은 클로드.

## 사장님 스크린샷(카카오톡 인앱, 12:33) 재현 → 원인
| 증상 | 원인(실측) | 정정 |
|---|---|---|
| 페이지 전체가 오른쪽으로 밀리고 우측 공백, 헤더 우측 잘림 | 360px 에서 헤더 우측 묶음(테마 버튼+신청하기)이 right=452 까지 넘쳐 **레이아웃 뷰포트가 453px 로 확장**(`innerWidth 453`, html 360) → 브라우저가 페이지를 축소 | SiteHeader: 로고 텍스트 `sm` 미만 축약, 내비 필 그룹 `overflow-x-auto`, 헤더 `overflow-x-clip`; `html,body { overflow-x: clip }`; 히어로 섹션 `overflow-x-clip` |
| 지갑 카드가 "평균 580,200원" 위를 덮음 | WalletArt 카드 IMG(absolute z-30)가 헤드라인 rect 와 교차(dy −144, h 276) | 헤드라인 레이어를 z-40 으로, 모바일 배치 조정 — 실측 교차 0 |
| 하단 상담바와 '안심 활동 기준' 칩 겹침, 마지막 콘텐츠 가림 | ConsultBar `fixed z-40` + 하단 여백 없음 | ConsultBar `z-50` + 하단 여백 |

## 실측 (클로드, 워크트리 서버 3011, 에뮬레이터 시드 레인) — `node scripts/check-mobile-layout.mjs --base http://localhost:3011`
| 뷰포트 | innerWidth | scrollWidth | F1 넘침 | F2 지갑 겹침 | F3 상담바 | 콘솔 오류 |
|---|---|---|---|---|---|---|
| 360×780 (Android, KAKAOTALK UA) | 360 | 360 | PASS | PASS | PASS | 3 (전부 `500 /manus-storage/coway-merit-income_db7096b6.jpg`) |
| 375×812 (iPhone 13 → 390) | 390 | 390 | PASS | PASS | PASS | 3 (동일) |
| 1280×900 | 1280 | 1280 | PASS | PASS | PASS | 3 (동일) |

- **전 뷰포트 레이아웃 판정 PASS.** 스크립트 exit 는 1 — 콘솔 오류 3건이 전부 로컬 레인의 스토리지 프록시 500(`/manus-storage/…jpg`, R2 자격증명이 비어 있음 — 환경 문제, 프로덕션은 R2 설정됨). 스크립트는 콘솔 오류를 엄격히 FAIL 로 보는 설계를 유지한다(프로덕션·스테이징 대상). 로컬에서 쓸 때는 이 항목만 환경 원인으로 읽는다.
- 정정 전(클로드 1차 실측): 360 에서 `innerWidth 453`, 우측 넘침 7요소(헤더 묶음·히어로 카드), 지갑 헤드라인 교차 IMG 2건.
- 스크린샷: `_prod_batches/mobile-layout/360.png`, `375.png`, `1280.png`(정정 후). 정정 전 비교: `C:/tmp/admin-qa/mobile/360-wallet.png`(클로드).

## 하네스 (워크트리)
`npm run harness` — 10 게이트 중 9 PASS, `typecheck` FAIL 은 **환경**(워크트리에 partners 만 정션돼 `../customer-home/server/_core/firestore.ts` 의 `firebase-admin` 타입을 못 찾음: `TS2307 Cannot find module 'firebase-admin/app'`). main 통합 후 클로드가 재확인(아래).

## main 통합 후 재확인
(클로드가 cherry-pick 뒤 `npx tsc --noEmit` 결과를 여기에 append)
