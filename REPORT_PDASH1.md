# PDASH1 작업 보고서 (attempt 2)

## 1. 보정 내역 (B1~B6)
- **B1**: `AdminPartnerDashboard.tsx` import 경로 수정 (`./AdminShell`, `@/components/ExperienceState`, `@/lib/adminStateText`).
- **B2**: `AdminPartnerDashboard.test.tsx` mock 경로 수정 (`./AdminShell`, `@/lib/adminStateText`, `@/components/ExperienceState`, `@vitest-environment jsdom`, `cleanup()`).
- **B3**: `Array.from()` 변환 (`server/db/partnerDashboard.ts:77`, `server/db/partnerDashboardCalc.ts:166`).
- **B4**: 한글 리터럴 분리 — `client/src/components/admin/partner-dashboard/partnerDashboardTexts.ts` 신설, `AdminPartnerDashboard.tsx` 및 `DashboardSections.tsx` 한글 리터럴 0건 (`관리자 TSX 리터럴: 2071건 / 기준: 2073건` PASS).
- **B5**: `scripts/check-admin-help.mjs`·`scripts/check-admin-help.test.mjs` 메뉴 수 25 → 26, `scripts/check-rbac-parity.mjs` 에 `/admin/partner-dashboard` 및 `partnerAdmin.dashboardSummary`("agent") 추가.
- **B6**: `admin-help-hash` 갱신
  - `/partner-dashboard`: `9d57e4cabf3a` (`reviewedAt: "2026-11-22"`)
  - `/partner-leads`: `77f3cba9b32d` (`reviewedAt: "2026-11-22"`)

## 2. verify 실행 결과 (exit 0)
- `npx tsc --noEmit`: PASS (exit 0)
- `shared/roleMenuPerms.test.ts` + `server/db/roleMenuPerms.test.ts`: 26 passed
- `server/db/partnerDashboardCalc.test.ts` + `server/db/partnerDashboard.test.ts`: 12 passed
- `server/_core/menuProcedureMap.test.ts` + `server/_core/partnerFlagGate.test.ts`: 15 passed
- `server/_core/menuGate.test.ts` + `server/rp4.menuExpand.test.ts`: 19 passed
- `client/src/lib/adminNavGroups.test.ts` + `client/src/lib/adminNav.test.ts`: 18 passed
- `client/src/lib/adminHelp/screensContent.test.ts` + `client/src/pages/AdminRoleMenuPerms.test.tsx`: 12 passed
- `client/src/pages/AdminPartnerDashboard.test.tsx` + `client/src/pages/AdminPartnerLeads.test.tsx`: 14 passed
- `shared/adminNavFlags.test.ts` + `client/src/pages/jt2.adminBrandName.test.ts`: 10 passed
- `scripts/admin-qa/live-routes.navSync.test.mjs` + `client/src/lib/adminAppRoutes.test.ts`: 7 passed
- `scripts/check-admin-help.test.mjs` + `scripts/check-rbac-parity.test.mjs`: 12 passed
- `node scripts/check-i18n.mjs`: PASS (고객 303/455, 관리자 2071/2073)
- `node scripts/check-admin-help.mjs`: PASS
- `node scripts/check-rbac-parity.mjs`: PASS
- `node scripts/harness/check-unbounded-queries.mjs`: PASS
- `node scripts/harness/line-limit.mjs`: PASS

## 3. 남은 막음
없음
