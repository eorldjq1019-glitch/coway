---
intent: PL-UI2 — 사장님 10-31 승인 "관리자 색 정리 2단계". 관리자 CSS 14개 파일에 남은 하드코딩 색 중 adminTokens.css 토큰 값과 정확히 같은 것(73곳)만 토큰 변수로 바꾼다. 다른 색은 이번 범위 밖.
bundle: 관리자 개편(UI1) 후속 정리 1묶음 — 14개 CSS 파일 기계적 치환.
risk: low
owns:
  - customer-home/client/src/components/admin/AdminCardDiscountEditor.css
  - customer-home/client/src/components/admin/AdminDashboardLiveFeed.css
  - customer-home/client/src/components/admin/AdminManualLeadModal.css
  - customer-home/client/src/components/admin/AdminNavAccordion.css
  - customer-home/client/src/components/admin/AdminProductCardGrid.css
  - customer-home/client/src/pages/AdminButtons.css
  - customer-home/client/src/pages/AdminDashboard.css
  - customer-home/client/src/pages/AdminDeveloperConsole.css
  - customer-home/client/src/pages/AdminPartnerCampaigns.css
  - customer-home/client/src/pages/AdminPartnerFrontend.css
  - customer-home/client/src/pages/AdminPartnerStyles.css
  - customer-home/client/src/pages/AdminShell.css
  - customer-home/client/src/pages/AdminUserApproval.css
  - customer-home/client/src/pages/adminGlass.css
  - customer-home/client/src/components/admin/adminNav.test.tsx
  - customer-home/client/src/components/admin/mob3.layout.test.tsx
  - customer-home/client/src/pages/AdminShell.topbar.test.ts
  - customer-home/client/src/pages/ui1.glassTheme.test.ts
  - customer-home/server/d2Static.test.ts
  - customer-home/server/d3Static.test.ts
  - customer-home/server/uxStatic.test.ts
  - customer-home/client/src/pages/ui2.tokenColors.test.ts
  - _prod_batches/REPORT_PL-UI2.md
owns_source: 클로드 확인 — adminTokens.css 토큰 값 --admin-bg F7F8FB, --admin-card FFFFFF, --admin-card-border E9EAEF, --admin-accent 4154FF, --admin-on-accent FFFFFF, --admin-text-main 1B1C1F, --admin-text-muted 6E6F73. 관리자 CSS(adminTokens·adminDarkControls·demo/callcenter 제외) 중 이 값과 같은 hex 가 있는 파일 14개(위 owns 의 css), 73곳. 이 CSS 를 원문으로 읽는 시험 grep 결과 adminNav.test·mob3.layout.test·AdminShell.topbar.test·ui1.glassTheme.test·adminTokenAliases.test·adminTokens.test·d2Static·d3Static·uxStatic 과 scripts/check-admin-contrast.mjs(정적 대비 검사)·그 시험들. adminTokenAliases.test·adminTokens.test·check-admin-contrast 관련 파일과 admin-contrast-baseline.json 은 owns 밖(다른 계약이 기준선을 고친다).
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-UI2 — 관리자 CSS 토큰 값과 같은 hex → 토큰 변수

이 레인에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. **하네스·전체 npm test·QA 레인을 돌리지 마라, 백그라운드 실행 금지.** 새 시험 200줄 이하. 커밋 `style(coway): PL-UI2 관리자 CSS 토큰 값과 같은 색을 토큰 변수로` + REPORT.

## 치환 표(이것만, 대소문자 무시, 3자리 #FFF 포함)
| hex | 속성이 color·fill·stroke·caret-color | 속성이 background·background-color·border 계열·outline·box-shadow |
|---|---|---|
| #4154FF | var(--admin-accent) | var(--admin-accent) |
| #1B1C1F | var(--admin-text-main) | var(--admin-text-main) |
| #6E6F73 | var(--admin-text-muted) | var(--admin-text-muted) |
| #E9EAEF | var(--admin-card-border) | var(--admin-card-border) |
| #F7F8FB | var(--admin-bg) | var(--admin-bg) |
| #FFFFFF 또는 #FFF | var(--admin-on-accent) | var(--admin-card) |
- gradient·rgba()·이미 var(이름, #hex) 폴백 안의 hex 는 그대로 둔다. 표에 없는 색은 건드리지 마라.

## 할 일
1. 새 시험 ui2.tokenColors.test.ts(먼저 실패 확인): 14개 CSS 파일에서 위 6개 hex 가 (폴백·gradient 제외 규칙으로) 0회.
2. 14개 CSS 에 표대로 치환(node 스크립트 가능, 치환 후 git diff 로 확인). REPORT 에 파일별 치환 수와 합계(73 근처 — 폴백 제외로 줄면 이유).
3. owns 의 시험이 옛 hex 원문을 단언해 깨지면 기대값을 새 var() 로만 바꿔라(단언 삭제·완화 금지).
4. `node scripts/check-admin-contrast.mjs` 가 var() 를 못 풀어 실패하면 그 파일의 치환을 되돌리고 REPORT 에 적어라(기준선·검사 스크립트 수정 금지).
5. 포그라운드 `npx vitest run client/src/pages/ui2.tokenColors.test.ts client/src/components/admin/adminNav.test.tsx client/src/components/admin/mob3.layout.test.tsx client/src/pages/AdminShell.topbar.test.ts client/src/pages/ui1.glassTheme.test.ts client/src/pages/adminTokenAliases.test.ts client/src/pages/adminTokens.test.ts server/d2Static.test.ts server/d3Static.test.ts server/uxStatic.test.ts scripts/check-admin-contrast.test.mjs --testTimeout=20000`, `node scripts/check-admin-contrast.mjs`, `node scripts/check-css-classes.mjs` 통과 → owns 파일만 경로 지정 add → 커밋(빠뜨리지 마라) → REPORT.

## 하지 마라 / 해도 된다
- 하지 마라: adminTokens.css·adminDarkControls.css·데모 CSS 수정, 표 밖 색 변경, 기준선·대비 검사 수정, 단언 삭제.
- 해도 된다: 표의 6개 값 치환, 시험 기대값 갱신, 새 정적 시험.
