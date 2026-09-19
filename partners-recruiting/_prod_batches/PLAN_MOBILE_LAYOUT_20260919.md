---
intent: "파트너스(세컨드잡) 사이트 모바일 레이아웃 결함 3건 정정 — 사장님 카카오톡 인앱 브라우저 스크린샷(2026-09-19 12:33) + 클로드 360px 실측. ① 헤더 내비 묶음이 360px 에서 452px 까지 넘쳐 레이아웃 뷰포트가 453px 로 확장 → 페이지 전체가 축소·우측 공백·헤더 잘림(모든 '밀림'의 원인) ② 지갑 카드 이미지(absolute z-30)가 '평균 580,200원' 헤드라인 위를 덮음 ③ 하단 고정 상담바(ConsultBar z-40)와 섹션 칩('안심 활동 기준')이 겹침 + 마지막 콘텐츠가 바에 가려짐. 재발 방지로 모바일 레이아웃 실측 스크립트를 넣는다"
risk: medium
owns_source: 'ls client/src/components/SiteHeader.tsx client/src/components/WalletArt.tsx client/src/components/ConsultBar.tsx client/src/components/AssuranceBadges.tsx client/src/index.css'
owns:
  - client/src/components/SiteHeader.tsx
  - client/src/components/SiteHeader.test.tsx
  - client/src/components/WalletArt.tsx
  - client/src/components/WalletArt.test.tsx
  - client/src/components/IncomeSimulator.tsx
  - client/src/components/ConsultBar.tsx
  - client/src/components/AssuranceBadges.tsx
  - client/src/components/HeroCollage.tsx
  - client/src/components/HeroScrollSequence.tsx
  - client/src/index.css
  - scripts/check-mobile-layout.mjs
  - _prod_batches/REPORT_MOBILE_LAYOUT.md
verify: node --check scripts/check-mobile-layout.mjs && node scripts/check-mobile-layout.mjs --base http://localhost:3011 && npm run harness
attempt: 2
prior_failure:
  - 1차(9.8분): F1·F2·F3 코드 정정 + 스크립트 작성 완료, verify 미실행·미커밋. 클로드 실측(워크트리 서버 3011): **360/375/390 에서 `innerWidth === 뷰포트`, scrollW 일치, 헤더 한 줄 수납, 지갑 헤드라인 겹침 0, 1280 정상** — 레이아웃 판정은 전부 PASS. 그러나 스크립트가 exit 1: 콘솔 오류 3건이 전부 `500 /manus-storage/coway-merit-income_db7096b6.jpg`(로컬 레인은 R2 자격증명이 비어 스토리지 프록시가 500 — 환경 문제, 프로덕션은 R2 설정됨). attempt 2 의 할 일(이것만): `scripts/check-mobile-layout.mjs` 의 콘솔 오류 판정을 **`pageerror` 와 `/api/` 4xx·5xx 는 FAIL, 정적 자산(`/manus-storage/`·이미지·폰트) 의 "Failed to load resource" 는 `warnings` 로 분리해 출력만** 하도록. 다른 판정 변경 금지. 그 뒤 하네스 실행 — 이 워크트리는 partners 만 정션돼 `../customer-home/server/_core/firestore.ts` 타입 해석이 안 돼 typecheck 가 환경적으로 FAIL 한다(클로드가 main 통합 후 재확인) — REPORT 에 그 사실을 적고 나머지 게이트 원문을 붙인 뒤 **커밋**.
  - agy 는 verify 를 안 돌린다(이번 주 20회). 클로드가 돌린다 — 코드만 정확히, 커밋은 반드시. dev 서버(3011)는 클로드가 띄워 둔다(에뮬레이터 시드 레인). 서버를 직접 띄우지 마라.
open:
  - none
---

# MOBILE_LAYOUT_20260919 — 세컨드잡 사이트 모바일 밀림·겹침 정정

## 사실 (클로드 실측, 360×780 Android UA / 375 iPhone, Playwright + 내장 브라우저)
| # | 증상 | 실측 근거 | 원인 위치 |
|---|---|---|---|
| F1 | `innerWidth` 가 **451~453** (기기 360/375) → 레이아웃 뷰포트 확장 → 페이지 축소, 우측 공백, 헤더 우측 잘림 | JS: `htmlW 360, vw 453`; 우측 넘침 요소: `SiteHeader.tsx:113` `div.flex.items-center.gap-2.sm:gap-3.flex-shrink-0` right=452(테마 버튼 + `rainbow-outline` 신청하기), 히어로 카드 `aspect-[3/4]` right=444(HeroCollage/HeroScrollSequence) | 헤더 우측 묶음이 `flex-shrink-0` + 내비 필 그룹과 합쳐 360 을 넘김; `html/body overflow-x: visible`; 히어로 카드가 컨테이너 밖으로 나가는데 조상에 `overflow-x: hidden/clip` 없음 |
| F2 | 지갑 헤드라인 "평균 580,200원"(30px) 위에 카드 이미지가 겹침 | 헤드라인 rect 와 교차: `WalletArt.tsx:36` IMG(absolute inset-0, z 1), `:47` IMG(absolute inset-0, **z 30**), dy −144, h 276 | 텍스트가 z-30 이미지 아래에 깔림(모바일에서 이미지 비율이 커지며 텍스트 영역 침범) |
| F3 | 하단 고정 상담바("궁금한 점이 있으신가요? 부담 없이 상담 신청해 보세요")와 '안심 활동 기준' 칩이 겹침, 마지막 콘텐츠가 바에 가림 | `ConsultBar.tsx:34` `fixed bottom-4 left-4 right-4 z-40`; `AssuranceBadges.tsx:65-68` 섹션 칩(static) — 사장님 스크린샷에서 칩이 바 위로 그려짐 | 바 아래 여백(padding-bottom) 없음 + 칩/섹션 stacking context 가 바보다 위 |

## 절대 규칙
- 포그라운드만. 하네스 마지막 1회. `client/**` 외 소스 수정 금지. 200줄 이하, `!` 금지, 새 의존성 금지(playwright 는 루트 node_modules 에 있음 — `createRequire` 로 루트 package.json 기준 해석, `customer-home/scripts/admin-qa/drive.mjs:10-24` 폴백 방식 참고).
- 디자인 톤(흑백 2모드)·기존 컴포넌트 구조 유지. 데스크톱(1280) 레이아웃이 바뀌면 안 된다(스크립트가 1280 도 검사).
- 끝에 `git add <owns> && git commit -m "MOBILE_LAYOUT: 헤더 넘침으로 인한 뷰포트 확장·지갑 카드 텍스트 겹침·상담바 겹침 정정 + 모바일 레이아웃 실측 스크립트"`.

## 1. F1 — 뷰포트 확장 차단 (근본 원인)
- `SiteHeader.tsx`: 360px 에서 로고+내비 필 그룹+우측 묶음이 한 줄에 다 들어가도록 — 내비 필 그룹을 `overflow-x-auto no-scrollbar`(가로 스크롤 가능한 칩 행) 로 하고 우측 묶음의 `flex-shrink-0` 은 유지하되 로고 텍스트("코웨이 더좋은 공식대리점")는 `sm` 미만에서 축약(`hidden sm:inline`) 또는 `truncate max-w-[…]`. 헤더 루트에 `overflow-x-clip`(Tailwind `overflow-x-clip`) 추가.
- `index.css`: `html, body { overflow-x: clip; }`(`hidden` 은 sticky 를 깨므로 **clip**). 히어로 섹션 루트(HeroCollage/HeroScrollSequence 의 최상위 section)에 `overflow-x-clip`.
- 판정: 360·375 에서 `innerWidth === 뷰포트 폭`, `document.documentElement.scrollWidth <= 뷰포트 폭`, 우측(right > vw+2) 넘침 요소 0건(조상에 overflow clip/hidden 이 있는 요소는 제외).

## 2. F2 — 지갑 헤드라인
- `WalletArt.tsx` / `IncomeSimulator.tsx`(헤드라인이 있는 쪽): 모바일(`< sm`)에서 헤드라인 블록을 카드 이미지 **아래**(정상 흐름) 또는 **위 z**(`relative z-40`) 로 두되 이미지가 텍스트 영역을 침범하지 않게 이미지 컨테이너 높이를 텍스트와 분리(예: 카드 이미지 영역 `aspect` 고정 + 텍스트는 그 아래). 사장님 의도는 "지갑 안에 카드가 꽂힌 그림 + 금액" 이므로 데스크톱 구성은 유지하고 모바일에서만 배치 변경.
- 판정: 헤드라인 rect 와 교차하는 `img/svg`(absolute, z ≥ 텍스트 z) 0건, 헤드라인이 잘리지 않음(`scrollWidth <= clientWidth`).

## 3. F3 — 상담바
- `ConsultBar.tsx`: `z-50` 로 올리고, 바가 보일 때 `document.body` 에 하단 여백(`pb-[calc(바높이+24px)]`)을 주거나 페이지 마지막 섹션에 `pb-28` — 마지막 콘텐츠(푸터 링크)가 바에 가려지지 않게. `AssuranceBadges.tsx` 칩은 z 지정 제거(static).
- 판정: 바 rect 와 교차하는 요소 중 z-index ≥ 바 z 인 것 0건(바 자신 제외), 페이지 끝까지 스크롤 시 마지막 인터랙티브 요소(footer 의 마지막 링크/버튼)가 바 위로 노출(교차 0).

## 4. `scripts/check-mobile-layout.mjs` (재발 방지, 하네스 편입은 다음 배치)
- `--base <url>` 필수. Playwright chromium: 뷰포트 3종 `[360×780 Android UA(KAKAOTALK 포함), 375×812 iPhone, 1280×900]`. 각 뷰포트에서 `/` 로드 → 끝까지 스크롤(lazy) → 위 §1·§2·§3 판정을 JSON 으로 출력하고 하나라도 위반이면 exit 1. 스크린샷 3장 `_prod_batches/mobile-layout/<w>.png`. 콘솔 오류도 수집(`pageerror`·console error → 0건 아니면 exit 1; 단 `/api/trpc/…` 4xx 는 목록에만).
- 클로드의 실측 스크립트(`C:/tmp/admin-qa/mobile-audit.mjs`)를 읽어 판정 로직을 가져와도 된다(그대로 복사 금지 — §1~§3 판정으로 재구성).

## 5. 테스트
- `SiteHeader.test.tsx`(있으면 추가): 360px 폭 모킹은 jsdom 이라 어려우니 **클래스 존재** 단언(`overflow-x-clip`, 필 그룹 `overflow-x-auto`).
- `WalletArt.test.tsx`: 모바일 배치 분기 렌더 스냅샷 1건.

## 6. REPORT_MOBILE_LAYOUT.md
- 실측 JSON 3뷰포트 원문(before 는 이 계약 §사실, after 는 스크립트 출력), 스크린샷 경로, diff 요약, 하네스 원문(파트너스 10게이트).
