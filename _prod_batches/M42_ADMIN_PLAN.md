# M42 — 관리자 페이지 동선·피드백·정리 (customer-home, 2026-09-04 정적 검수 기준)

> 실행 순서: **M41 → M42a → M42b**(같은 저장소). 이 파일 경로만 agy에게 전달. 재해석 금지, 배치별 독립 커밋, push 금지, ARTIFACTS.json 수정 금지, 미커밋 변경 원복 금지.
> 관리자 화면은 데스크톱 우선이되 **사장이 폰으로 여는 3화면(인박스·고객·예약)은 375px에서 깨지지 않아야** 한다. 관리자 색·폰트 토큰화(대규모)는 이 배치 범위 밖(M43 후보).

## 검수 사실 (2026-09-04, 클로드가 코드로 재확인)
1. `client/src/components/admin/AdminNavAccordion.tsx:64-73` "마스터" 그룹 `minRole:"developer"` 안에 `/admin/approvals`(president 전용)가 있어 **사장(president)은 직원 권한 승인 메뉴를 볼 수 없다**.
2. 메뉴에 없는 라우트 10개(URL로만 도달): `/admin/reports`(견적·예약), `/admin/pricing-rules`, `/admin/legal`, `/admin/partner-content`, `/admin/partner-frontend`, `/admin/partner-campaigns`, `/admin/partner-messages`, `/admin/partner-analytics`, `/admin/partner-settings`, `/admin/audit-logs`(중복 등록 `App.tsx:67,89`).
3. 리드 동선 단절: `AdminInbox.tsx`는 `AdminLeadDetailDrawer`를 쓰지 않는다(0건). 드로어는 `/admin/customers`(KanbanCRM)에서만 열린다. 견적 편집기(`EstimateEditor`, `appointments.saveEstimate`)와 예약 캘린더(`AppointmentCalendar`)는 메뉴에 없는 `/admin/reports`에만 있고, 드로어 안 견적은 별도 `LeadQuoteSimulator`(`adminQuotes.save`) → 견적 저장 경로 2개.
4. `AdminPartnerHub.tsx:5-10`이 탭으로 6개 페이지를 임포트하는데 각 페이지가 자기 `AdminShell`을 렌더 → 사이드바 이중 렌더.
5. 피드백 없는 `useMutation()` 26곳. 사장 동선: `AppointmentCalendar.tsx:21,33`(실패를 `catch {}`로 삼킴), `EstimateEditor.tsx:26`, `LeadQuoteSimulator.tsx:19`, `ConsultResultForm.tsx:22`, `CallbackScheduler.tsx:23`, `BulkActionBar.tsx:23`, `AdminReferralSettlementCard.tsx:16`, `SystemConfigForm.tsx:10`, `AdminPricingRules.tsx:20-23`. `alert()` 잔존 6곳(`AdminLegalDocs.tsx:23,26,39`, `AdminReferralSettlementCard.tsx:33`, `BulkActionBar.tsx:29`, `CallbackScheduler.tsx:37`).
6. 로딩 무표시: `AdminInbox.tsx`, `AppointmentCalendar.tsx:20`(`data || []` → 빈 달력이 "예약 없음"처럼 보임), `AdminKanbanCRM`(15초 폴링, 첫 로드 무표시). `ExperienceState`는 파트너 계열 9개 파일만 사용.
7. 죽은 코드: `pages/AdminCatalog.tsx`, `components/admin/AgentGoalTracker.tsx`, 고아 CSS 6개(`AdminAuditLog.css`, `AdminBulkEditPanel.css`, `AdminEnterpriseCenter.css`, `AdminImageEditor.css`, `AdminProductList.css`, `AdminReferralSettlementCard.css`). 삭제 전 참조 grep 0건 확인.
8. 모바일: `AdminShell.css:11` 사이드바 고정 248px, 브레이크포인트 900px 하나. `AdminPartnerLeads.css:109` `min-width:700px` 표. `/admin/reports`는 slate 유틸리티 고정 그리드.
9. 클라이언트 tRPC 호출 173종 전부 서버에 실존(404 없음). 죽은 버튼(`onClick={() => {}}`·`href="#"`·TODO) 0건.

---

## M42a — 동선 연결 + 권한 메뉴 + 피드백 (사장 동선 우선)
1. **메뉴**: 마스터 그룹을 둘로 나눈다 — "운영 설정"(minRole president: 직원 권한 승인, 가격 규칙, 약관, 파트너 사이트 설정, 감사 로그) / "개발자"(minRole developer: 개발자 콘솔). 메뉴 미노출 라우트 10개를 알맞은 그룹에 추가(파트너 6종은 "파트너스 운영 허브" 하위 항목으로, `/admin/reports`는 "리드" 그룹에 "견적·예약"으로). `App.tsx:89` 중복 라우트 삭제. 테스트 `client/src/lib/adminNav.test.ts`: NAV_GROUPS의 모든 href가 App.tsx 라우트에 존재, 각 항목 minRole ≤ 그룹 minRole(rank 비교), president로 필터했을 때 `/admin/approvals` 포함.
2. **리드 동선 한 화면**: `AdminInbox`의 리드 행 클릭 → `AdminLeadDetailDrawer` 열기(KanbanCRM과 동일 컴포넌트, 동일 props). 드로어에 탭 3개 추가: 인테이크(기존) / 견적(`EstimateEditor`를 드로어 안으로, `LeadQuoteSimulator`는 견적 탭 상단의 "간이 계산"으로 흡수해 **저장은 `appointments.saveEstimate` 한 경로**로 통일 — `adminQuotes.save`는 남기되 UI에서 호출 제거, 라우터 주석에 "M42a: UI 미사용, 다음 배치에서 제거 검토") / 예약(`AppointmentCalendar`를 상담 1건 필터로 임베드 + "캘린더 링크 발급" 버튼). `/admin/reports`는 그대로 두되 메뉴 라벨 "견적·예약 전체".
3. **피드백**: 사실 5의 9곳 뮤테이션에 `onSuccess`(토스트 + 관련 쿼리 invalidate)·`onError`(토스트, 메시지) 부여. `AppointmentCalendar.tsx:33`의 `catch {}` 제거. `alert()` 6곳 → `toast`. 공용 헬퍼 `client/src/lib/adminMutationFeedback.ts` `withFeedback(utils, { success, invalidate })` 하나로 통일(200줄 이하).
4. **로딩·빈 상태**: `AdminInbox`, `AdminKanbanCRM`, `AppointmentCalendar`, `AdminReports`에 `ExperienceState`(loading/empty/error) 적용. 빈 달력은 "이 달 예약이 없습니다"로 빈 상태 명시.
5. 테스트: `client/src/components/admin/AdminLeadDetailDrawer.tabs.test.tsx`(탭 3개 렌더, 견적 저장이 `appointments.saveEstimate` 호출), `client/src/lib/adminMutationFeedback.test.ts`.
**owns**: `customer-home/client/src/App.tsx`, `customer-home/client/src/components/admin/{AdminNavAccordion,AdminLeadDetailDrawer,AdminLeadCtiSection,EstimateEditor,LeadQuoteSimulator,AppointmentCalendar,ConsultResultForm,CallbackScheduler,BulkActionBar,AdminReferralSettlementCard,SystemConfigForm}.tsx`, `customer-home/client/src/components/admin/AdminLeadDetailDrawer.tabs.test.tsx`, `customer-home/client/src/pages/{AdminInbox,AdminKanbanCRM,AdminReports,AdminPricingRules,AdminLegalDocs}.tsx`, `customer-home/client/src/lib/{adminNav.test,adminMutationFeedback,adminMutationFeedback.test}.ts`, `customer-home/server/routers/adminQuotes.ts`(주석만), `customer-home/client/src/locales/*.json`, `_prod_batches/M42a/**`
**verify**: `cd customer-home && npm run check && npx vitest run && npm run build && node scripts/check-artifacts.mjs M42a && npm run harness`

## M42b — 셸 이중 렌더 제거 + 죽은 코드 삭제 + 폰 3화면
1. 파트너 페이지 6개(`AdminPartnerContent/Frontend/Campaigns/Messages/Analytics/SiteSettings`)를 `<XxxContent />`(셸 없음)와 `<XxxPage />`(셸 포함)로 분리 export. `AdminPartnerHub`는 Content만 임포트. 테스트: 허브 렌더 시 `AdminShell` 1회만 마운트(`AdminPartnerHub.test.tsx`).
2. 삭제: `pages/AdminCatalog.tsx`, `components/admin/AgentGoalTracker.tsx`, 고아 CSS 6개 — 삭제 전 `grep -rn "<파일 stem>" client/src` 0건을 REPORT에. `line-limit-baseline.json`에 항목이 있으면 제거.
3. 폰 3화면: `AdminShell.css`에 768px 브레이크포인트(사이드바 → 상단 햄버거 드로어, 콘텐츠 패딩 12px). `AdminPartnerLeads.css:109`·인박스 표는 768px 미만에서 카드형 리스트(핵심 4열: 이름·전화(마스킹)·단계·담당). `/admin/reports` 그리드 `grid-cols-1` 폴백. 검수는 클로드가 375px 스크린샷(로그인은 사장님 계정으로 프로덕션에서).
4. `AdminProtected`가 403일 때 빈 화면 대신 "권한이 없습니다 · 필요한 권한: {role}" 안내 + 홈 링크.
**owns**: `customer-home/client/src/pages/AdminPartner*.tsx`, `customer-home/client/src/pages/AdminPartnerHub.test.tsx`, `customer-home/client/src/pages/{AdminCatalog,AdminInbox,AdminPartnerLeads,AdminReports}.tsx`, `customer-home/client/src/pages/*.css`, `customer-home/client/src/components/admin/AgentGoalTracker.tsx`, `customer-home/client/src/components/admin/*.css`, `customer-home/client/src/components/admin/AdminProtected.tsx`(경로 확인 후), `customer-home/scripts/harness/line-limit-baseline.json`(항목 제거만), `_prod_batches/M42b/**`
**verify**: `cd customer-home && npm run check && npx vitest run && npm run build && node scripts/check-artifacts.mjs M42b && npm run harness`

## 완료 후
`PROGRESS_ADMIN_2.md` 2줄, REPORT 2개, push 금지. 클로드 검수: 프로덕션 push 후 사장님 계정으로 로그인해 인박스 → 드로어 → 견적 → 예약 → 캘린더 링크 발급까지 실제 클릭, 폰 3화면 375px 스크린샷.
