---
intent: PL-UI1B — PL-UI1(관리자 장팀장렌탈 토큰·Liquid Glass 셸) 후속 묶음. 클로드 하네스에서 3개 게이트 실패 + 남은 노출 1건: ① check-fonts — 계약이 font-family 를 세컨드잡 이름 "Pretendard Variable" 로 잘못 적었다(관리자 앱 @font-face 이름은 'Pretendard', client/src/index.css:9-11) ② check-admin-contrast 신규 위반 15건 — 토큰을 바꿔 배경이 바뀌자 화면 CSS 에 박힌 하드코딩 글자색이 새 배경에서 4.5 미만 ③ AdminShell.topbar.test.ts 가 상단 바 배경 불투명(rgba 금지)을 단언 — 사장님 10-31 결정(애플식 글라스)으로 상단 바는 반투명 글라스가 되었다 ④ 고객 사이트 client/public/llms.txt 1·13행 "코웨이 공식대리점"(PL-CS1B 금지어 게이트가 잡음, owns 밖이라 그 계약이 안 고침).
bundle: UI1 이 남긴 게이트 실패 3건과 CS1B 가 남긴 한 파일 2줄을 한 계약에 묶었다(같은 배포 묶음, 다른 계약 없음).
risk: medium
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
  - customer-home/client/src/pages/AdminShell.topbar.test.ts
  - customer-home/client/src/pages/ui1.glassTheme.test.ts
  - customer-home/client/public/llms.txt
  - _prod_batches/REPORT_PL-UI1B.md
owns_source: 클로드 확인 — 레인 ui1b1031 의 관리자 하네스 출력. check-fonts "선언되지 않은 font-family 검출 Pretendard Variable". check-admin-contrast "총 위반 19건(신규 15건)" 중 보인 10건 — AdminDeveloperConsole.css .card-status-badge.locked 다크 #dc2626 on #161a2b 3.57, AdminOperationsMonitor.css .admin-tag-usage-list em 다크 #f2f3f7 on #b2baff 1.67, AdminPartnerCampaigns.css .campaign-list button 라이트 #1493c5 on #f0fbff 3.32, AdminPartnerStyles.css .experience-state p #777777 on #faf8f5 4.22, AdminProductCatalog.css .product-ai-bg-toggle 다크 #7b6557 3.16·3.49, AdminReferralPerformance.css .performance-metric-card small #64818c 4.15·.referral-state.off #5b6b60 on #e3e6e2 4.49·.performance-usage-item strong #178ebf 3.54 (전체 목록은 노드로 scripts/check-admin-contrast.mjs 실행 출력). AdminShell.topbar.test.ts:5-16 상단 바 배경에 rgba 금지 단언. llms.txt:1 제목·:13 개요 문장. 위 owns 의 CSS 목록은 PL-UI1 원래 owns 그대로(화면 CSS 전부).
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-UI1B — 관리자 개편 후속(글꼴 이름·대비 15건·상단 바 시험·llms.txt)

이 레인에서 실행. owns 밖 수정 금지(.tsx·.ts 로직 금지 — CSS·위 시험 2개·llms.txt 만), push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. **npm run harness·전체 npm test 를 돌리지 마라, 백그라운드 실행 금지** — 아래 단독 명령만 포그라운드로. 전체 verify 는 클로드가 돌린다. 커밋 `fix(coway): PL-UI1B 관리자 개편 후속(글꼴 이름·대비·상단 바 글라스 시험·llms.txt)` + REPORT.

## 할 일
1. 글꼴: owns CSS 에서 `"Pretendard Variable"` 을 `'Pretendard'` 로(관리자 앱 @font-face 이름). 확인 `node scripts/check-fonts.mjs`(없으면 git ls-files 로 check-fonts 스크립트 찾기) exit 0.
2. 대비: `node scripts/check-admin-contrast.mjs` 로 신규 위반 전체 목록을 본다. 각 규칙의 하드코딩 글자색을 토큰으로 바꿔 4.5 이상으로 — 보조 글자 `var(--admin-text-muted)`, 강조 글자 `var(--admin-accent-text)`, 위험 글자 `var(--admin-danger-text)`, 칠한 배경 위 글자 `var(--admin-on-accent)`, 연한 바탕(#e3e6e2·#f0fbff 류)도 `var(--admin-bg)`·`var(--admin-info-soft)` 등 토큰으로. 베이스라인 파일 수정 금지(기준 완화 금지). 같은 명령 재실행해 신규 0.
3. 상단 바 시험: AdminShell.topbar.test.ts 의 "rgba 금지" 단언을 **"상단 바 배경 알파 0.86 이상 + backdrop-filter 있음"** 단언으로 바꾼다(사장님 결정 — 글라스, 가독성 기준은 알파로 유지). 라이트·다크 둘 다. 단언 개수 줄이지 마라.
4. llms.txt: 1행 `# 장팀장렌탈 온라인 쇼룸 & AI 에이전트 접수 규격`, 13행 `장팀장렌탈의 코웨이 렌탈 제품(…` 로(나머지 그대로). 확인 `node scripts/check-store-forbidden-words.mjs` exit 0.
5. 단독 vitest 포그라운드: `npx vitest run client/src/pages/AdminShell.topbar.test.ts client/src/pages/ui1.glassTheme.test.ts client/src/pages/adminTokens.test.ts --testTimeout=20000` 통과 → owns 파일만 경로 지정 add → 커밋(빠뜨리지 마라) → REPORT(1·2·4 의 명령 출력 원문, 바꾼 규칙 목록).

## 하지 마라 / 해도 된다
- 하지 마라: TSX·로직 수정, 대비·글꼴 베이스라인/게이트 완화, 목록·버튼 숨기는 CSS, 카드·표 글라스, 하네스 실행.
- 해도 된다: owns CSS 색을 토큰으로, 글꼴 이름 교체, 시험 단언을 알파 기준으로 교체, llms.txt 2줄.
