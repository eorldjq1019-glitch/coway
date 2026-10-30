---
intent: PL-UI1 — 사장님 10-31 "관리자 디자인도 새로 뽑은 디자인 md 로 전면 개편, 애플 방식 글라스 재질(금고에 있음), UX·UI 잘 신경 써라, 장팀장렌탈 고객 문의 누락 절대 없어야". 관리자(customer-home /ops-f4zbc3ay) 전 화면의 모습을 랜딩 v2 원본 디자인 명세(_prod_batches/landing_v2/DESIGN_ORIGINAL.md) 토큰 + Apple Liquid Glass(떠 있는 층에만)로 개편한다. **CSS 전용** — 데이터·로직·TSX 변경 없음.
risk: high
owns:
  - customer-home/client/src/pages/adminTokens.css
  - customer-home/client/src/pages/adminGlass.css
  - customer-home/client/src/pages/AdminShell.css
  - customer-home/client/src/pages/adminDarkControls.css
  - customer-home/client/src/pages/AdminButtons.css
  - customer-home/client/src/pages/AdminPartnerStyles.css
  - customer-home/client/src/pages/adminFixes.css
  - customer-home/client/src/pages/AdminAuth.css
  - customer-home/client/src/pages/AdminBranchManager.css
  - customer-home/client/src/pages/AdminCustomers.css
  - customer-home/client/src/pages/AdminDashboard.css
  - customer-home/client/src/pages/AdminDeveloperConsole.css
  - customer-home/client/src/pages/AdminGrowthStudio.css
  - customer-home/client/src/pages/AdminMarketingConsents.css
  - customer-home/client/src/pages/AdminOperationsMonitor.css
  - customer-home/client/src/pages/AdminPartnerCampaigns.css
  - customer-home/client/src/pages/AdminPartnerContent.css
  - customer-home/client/src/pages/AdminPartnerFrontend.css
  - customer-home/client/src/pages/AdminPartnerLeads.css
  - customer-home/client/src/pages/AdminProductCatalog.css
  - customer-home/client/src/pages/AdminReferralPerformance.css
  - customer-home/client/src/pages/AdminUserApproval.css
  - customer-home/client/src/pages/adminMobileTable.css
  - customer-home/client/src/components/admin/AdminNavAccordion.css
  - customer-home/client/src/components/admin/AdminAgentRadarBoard.css
  - customer-home/client/src/components/admin/AdminBranchSelector.css
  - customer-home/client/src/components/admin/AdminCardDiscountEditor.css
  - customer-home/client/src/components/admin/AdminCommissionTableCard.css
  - customer-home/client/src/components/admin/AdminDashboardLiveFeed.css
  - customer-home/client/src/components/admin/AdminHandoverNotes.css
  - customer-home/client/src/components/admin/AdminLeadDetailDrawer.css
  - customer-home/client/src/components/admin/AdminLeadTimeline.css
  - customer-home/client/src/components/admin/AdminLoadingScreen.css
  - customer-home/client/src/components/admin/AdminManualLeadModal.css
  - customer-home/client/src/components/admin/AdminPartnerCodeIssuer.css
  - customer-home/client/src/components/admin/AdminPartnerPicker.css
  - customer-home/client/src/components/admin/AdminProductCardGrid.css
  - customer-home/client/src/components/admin/AdminYearMonthArchiveBar.css
  - customer-home/client/src/components/admin/studio/AdminImageStudioModal.css
  - customer-home/client/src/components/admin/partner-leads/PartnerLeadDetail.css
  - customer-home/client/src/pages/adminTokens.test.ts
  - customer-home/client/src/pages/ui1.glassTheme.test.ts
  - _prod_batches/REPORT_PL-UI1.md
owns_source: 클로드 확인(서브 조사 10-31 + ls client/src/pages/*.css client/src/components/admin/*.css client/src/components/admin/*/*.css, 데모 콜센터 제외 — 실제로 있는 파일만 바꾸고 없는 파일은 REPORT 에 적고 넘어가라). 토큰: adminTokens.css:3-23 :root 라이트(accent #111 등), AdminShell.css:43-85 .admin-shell.admin-shell-dark 다크, :2-41 shadcn 변수 연결, :92-99 사이드바 #111 하드코딩. 관리자 화면 대부분이 var(--admin-*) 를 쓴다(admin-card-border 369·text-muted 368·text-main 338·card 185·accent-text 91·accent 81회) → 토큰 값 교체가 전 화면에 퍼진다. 하드코딩 색 상위: AdminShell.css 65·adminDarkControls.css 46·AdminProductCatalog.css 41·AdminPartnerStyles.css 35·AdminUserApproval.css 33·AdminProductCardGrid.css 27·AdminManualLeadModal.css 25·AdminNavAccordion.css 24·AdminPartnerCampaigns.css 20·AdminDashboard.css 19. 대화상자 adminDarkControls.css:11-17·57-63 불투명 고정 + :23-24 backdrop-filter:none !important. 대비 게이트 scripts/admin-qa/contrast-audit.browser.js: 부모로 올라가며 backgroundColor 알파 합성, **backdrop-filter·background-image 는 무시** → 글라스 층 밑색 알파 0.85 이상 + body 단색 배경 필수. CSS 원문 시험: adminTokens.test.ts(EXPECTED_TOKENS 이름이 :root 에 문자열로, 셸 CSS 의 .admin-shell.admin-shell-dark … --admin-bg: 형태), adminTokenAliases.test.ts, gate1.darkForbidden.test.tsx(AdminAuth.css 의 .admin-auth-page.admin-shell·display: grid), lib/colorLiteralGuard.test.ts, cssClassGuard.test.ts, minFontGuard.test.ts(11px 미만 금지), PartnerPipelineTabs.style.test.tsx:44-47(.partner-pipeline-tab {·.partner-pipeline-tab.is-active 문자열). 참고 구현(읽기만): A:/안티그래비티/코빌원/MY-DB/src/app/globals.css:275-300 .liquid-glass(blur·inset 하이라이트·::before 1.4px 그라데이션 테두리 mask-composite exclude).
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 3
prior_failure:
  - 2차는 adminDarkControls.css 하나만 고친 뒤 하네스·시험을 백그라운드로 띄우고 "백그라운드 작업 2개 대기"로 멈췄다 — 하네스는 아예 돌리지 마라(클로드가 돌린다)
  - 1차는 순서 계획만 출력하고 파일을 하나도 바꾸지 않은 채 종료했다(조용한 무작업 종료). 계획 출력 뒤 바로 1번(시험 작성)부터 실제 파일 편집을 시작하라
open:
  - none
---

## 3차 — 범위 축소·하네스 금지 (먼저 읽어라)
**이번 차수 범위는 토큰·글라스·셸 7개 파일뿐**: adminTokens.css, adminGlass.css(새), AdminShell.css, adminDarkControls.css, AdminButtons.css, AdminPartnerStyles.css, AdminNavAccordion.css + 시험 adminTokens.test.ts·ui1.glassTheme.test.ts. 나머지 화면 CSS 의 하드코딩 색 교체는 하지 마라(다음 차수). **npm run harness·전체 npm test 를 돌리지 마라** — 단독으로 `npx vitest run client/src/pages/ui1.glassTheme.test.ts client/src/pages/adminTokens.test.ts client/src/pages/adminTokenAliases.test.ts client/src/lib/colorLiteralGuard.test.ts client/src/lib/cssClassGuard.test.ts client/src/lib/minFontGuard.test.ts --testTimeout=20000` 만 **포그라운드로** 돌려 통과시키고(경로가 다르면 git ls-files 로 찾아라), owns 파일만 경로 지정 add → 커밋 → REPORT. 전체 verify 는 클로드가 돌린다. 새 레인(main 기준)이라 2차 변경은 없다 — 처음부터.

# PL-UI1 — 관리자 전면 개편(랜딩 v2 토큰 + Apple Liquid Glass, CSS 전용)

이 레인에서 실행. owns 밖 수정 금지(**.tsx·.ts 로직 파일 수정 금지 — CSS 와 위 시험 2개만**), push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. **모든 명령은 포그라운드로 끝날 때까지 기다려라.** 커밋 `feat(coway): PL-UI1 관리자 전면 개편(장팀장렌탈 토큰·Liquid Glass 셸)` + REPORT.

## 🔴 문의 누락 0 (최우선)
지원자 목록·상담 관리의 데이터·조회·필터·페이지네이션 코드(.ts/.tsx)는 한 줄도 바꾸지 않는다. CSS 로 목록 행·더보기 버튼·필터 칩을 **숨기거나(display:none·visibility·height 0·overflow hidden 으로 잘림) 겹치게 하는 규칙 금지**. `.partner-pipeline-tab {`·`.partner-pipeline-tab.is-active` 규칙 문자열 유지.

## 토큰 (확정 — DESIGN_ORIGINAL.md 값)
라이트(adminTokens.css `:root`, 이름은 그대로 두고 값만):
- bg `#F7F8FB` · card `#FFFFFF` · card-border `#E9EAEF`
- accent `#4154FF` · accent-glow `rgba(65,84,255,.14)` · accent-text `#2432AD` · on-accent `#FFFFFF`
- text-main `#1B1C1F` · text-muted `#6E6F73` · sidebar-text-muted `rgba(255,255,255,.72)`
- danger `#E5000F`·text `#B8000C`·soft `#FEF5F5`·border `#FFD3D6` / warning 그대로 / success `#008161`·text `#006B50`·soft `#E8F5F1`·border `#BFE3D8` / info-soft-base `#F5F6FF`·info-border-base `#DFE2FF`
- radius-sm `6px`·radius `12px`·radius-lg `16px`·pill `9999px` / 글자 크기 스케일 그대로(11px 미만 금지)
- 그림자 새 토큰 `--admin-shadow-1: 0 0 8px rgb(0 0 0 / .08)`, `--admin-shadow-2: 0 4px 24px rgb(27 28 31 / .08)`, 이징 `--admin-ease: cubic-bezier(.33,1,.68,1)`
다크(AdminShell.css `.admin-shell.admin-shell-dark`, 형태 유지):
- bg `#0D0F1A` · card `#161A2B` · card-border `rgba(255,255,255,.10)`
- accent `#8C98FF` · accent-text `#B2BAFF` · on-accent `#0D0F1A`
- text-main `#F2F3F7` · text-muted `#B6B7BB`
- danger `#FF6B73`·text `#FF9AA0` / success `#3FC6A0`·text `#7FE0C4` / warning 그대로
글꼴: 관리자 전체 `font-family: "Pretendard Variable", Pretendard, -apple-system, system-ui, sans-serif`(자체 호스팅 글꼴 — 외부 CDN 금지).

## Liquid Glass (떠 있는 층에만 — 새 adminGlass.css, adminTokens.css 에서 @import)
- 대상 **딱 4곳**: 사이드바(`.admin-shell-sidebar`), 상단 바(`.admin-shell-topbar`, sticky), 대화상자·시트(`.admin-dialog` 및 shadcn dialog/sheet 콘텐츠), 화면 하단 고정 바. **카드·표·입력칸·목록 행에는 쓰지 마라**(읽는 면은 불투명 카드 — 금고 AI티 점검표 8번 교훈, 관리자는 내부용이라 예외지만 남용 금지).
- 재질: 밑색 알파 **0.86 이상**(대비 게이트가 블러를 못 본다) — 라이트 `rgba(255,255,255,.86)`, 다크 `rgba(22,26,43,.86)`, 사이드바는 둘 다 짙은 남색 `rgba(13,15,26,.92)` + 흰 글자. `backdrop-filter: blur(20px) saturate(180%)`(+ `-webkit-` 접두), 1px 안쪽 하이라이트 `box-shadow: inset 0 1px 0 rgba(255,255,255,.55)`(다크 .12) + `--admin-shadow-2`, 가장자리 반사광 ::before(코빌원 MY-DB globals.css:275-300 의 그라데이션 테두리 mask 방식, 1px, 알파 .5→0→.25). `@supports not (backdrop-filter: blur(1px))` 이면 불투명 밑색(card)으로. `prefers-reduced-transparency: reduce` 이면 불투명.
- body·셸 바탕은 **단색 backgroundColor**(`var(--admin-bg)`)를 반드시 지정(대비 측정 기준). 원하면 그 위에 아주 옅은 radial 장식(background-image)만.
- adminDarkControls.css 의 대화상자 `backdrop-filter:none !important` 는 글라스 규칙으로 교체하되, 알파·대비 규칙을 지켜라.

## 화면 전반 (UX·UI)
- 하드코딩 색(#hex·rgb)을 owns CSS 에서 토큰으로 바꾼다(특히 위 상위 10개 파일). 대비가 애매한 조합(파란 칠 위 글자)은 반드시 `var(--admin-on-accent)`.
- 버튼: 주 버튼 accent 채움 + on-accent 글자, 보조 버튼 흰 바탕 + `inset 0 0 0 1px var(--admin-card-border)`, 눌림 `#2432AD`, 포커스 링 `0 0 0 3px var(--admin-accent-glow)`, 높이 최소 40px(모바일 44px).
- 카드 반경 `var(--admin-radius-lg)`, 그림자 `--admin-shadow-1`. 표 머리 행 `var(--admin-bg)`, 행 hover `#F5F6FF`(다크 `rgba(140,152,255,.08)`).
- 선택 칩·탭 활성: accent 채움 + on-accent 글자(대비 4.5 이상).
- 375px: 사이드바는 글라스 오버레이 시트, 상단 바 높이 56px, 가로 넘침 없음.

## 할 일
1. 시험 먼저 — 새 `ui1.glassTheme.test.ts`(CSS 원문 검사): ① adminTokens.css `:root` 에 `--admin-accent: #4154FF` 와 위 확정 값들 ② adminGlass.css 에 `backdrop-filter`·`saturate(` 와 `@supports not` 폴백, 글라스 밑색 알파가 모두 0.86 이상(정규식으로 rgba 알파 추출) ③ adminGlass.css 가 `.admin-shell-sidebar`·`.admin-shell-topbar`·`.admin-dialog` 를 다루고, 카드·표 선택자(`.partner-section`·`table`·`.metric-card`)에는 backdrop-filter 가 없다 ④ AdminPartnerLeads.css 에 `display: none` 이 새로 생기지 않았다(원본 대비 개수 비교) ⑤ `.partner-pipeline-tab {` 존재. adminTokens.test.ts 는 값 기대만 새 값으로 교체(단언 삭제 금지). 실패 확인.
2. 토큰 → adminGlass.css → 셸·대화상자·버튼·공통 클래스 → 상위 하드코딩 파일 순으로.
3. verify 포그라운드 끝까지 exit 0(colorLiteralGuard·cssClassGuard·minFontGuard·darkForbidden 포함) → owns 파일만 경로 지정 add → 커밋(빠뜨리지 마라). REPORT 에 파일별 바꾼 줄 수, 남은 하드코딩 색 개수(전·후), verify 끝 30줄. 화면 대비·잘림 실측은 클로드가 QA 레인으로 한다(너는 하지 않아도 된다).

## 하지 마라 / 해도 된다
- 하지 마라: .ts/.tsx 수정, 클래스명 변경, 목록·버튼 숨기는 CSS, 외부 글꼴·CDN, 카드·표·입력칸 글라스, 대비 게이트·시험 기준 완화, 데모 콜센터 CSS.
- 해도 된다: owns CSS 값·규칙 교체, 새 adminGlass.css, 토큰 추가, 시험 2개.
