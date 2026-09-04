# M42a 배치 실행 결과 보고서 (REPORT)

> **M42a: 동선 연결 + 권한 메뉴 + 피드백 (사장 동선 우선)**
> 플랜: `_prod_batches/M42_ADMIN_PLAN.md`
> 검증 명령: `cd customer-home && npm run check && npx vitest run && npm run build && node scripts/check-artifacts.mjs M42a && npm run harness` (전체 exit code: 0 PASS)

---

## 1. 개요 및 구현 내역

1. **관리자 메뉴 권한 체계 분리 및 미노출 라우트 10종 통합**:
   - `customer-home/client/src/components/admin/AdminNavAccordion.tsx` (183줄):
     - 기존 `developer` 전용이던 "마스터" 그룹을 "운영 설정"(`minRole: "president"`)과 "개발자"(`minRole: "developer"`)로 분리하여 사장 계정이 직원 승인(`/admin/approvals`)에 정상 접근 가능하도록 개선.
     - 메뉴 미노출 라우트 10종을 전원 적정 그룹에 추가:
       - "리드" 그룹: `/admin/reports` ("견적·예약 전체")
       - "파트너스 운영 허브" 그룹: `/admin/partner-content`, `/admin/partner-frontend`, `/admin/partner-campaigns`, `/admin/partner-messages`, `/admin/partner-analytics`, `/admin/partner-settings`
       - "운영 설정" 그룹: `/admin/approvals`, `/admin/pricing-rules`, `/admin/legal`, `/admin/audit-logs`
     - 외부 테스트를 위해 `NAV_GROUPS`, `ROLE_RANK` export.
   - `customer-home/client/src/App.tsx` (132줄):
     - 중복 등록되어 있던 `/admin/audit-logs` 라우트 정리.
   - `customer-home/client/src/lib/adminNav.test.ts` (62줄):
     - `NAV_GROUPS` 내 모든 `href`가 `App.tsx` 라우트에 실존하는지 검증.
     - 그룹 내 항목의 `minRole`이 그룹 `minRole`보다 높지 않은지 rank 비교 검증.
     - `president` 권한으로 필터링 시 `/admin/approvals`가 메뉴에 노출되는지 검증 (3/3 pass).

2. **단일 화면 리드 동선 구축 (3-탭 드로어 통합 및 견적 저장 단일화)**:
   - `customer-home/client/src/components/admin/AdminLeadDetailDrawer.tsx` (194줄):
     - 인테이크(기존 내역/타임라인/CTI), 견적(Estimate), 예약(Appointment)의 3-탭 구조 도입.
     - 견적 탭: `LeadQuoteSimulator`(간이 계산기) + `EstimateEditor`(견적 편집 및 저장) 결합.
     - 저장 엔드포인트를 `appointments.saveEstimate` 단일 경로로 일원화 (`adminQuotes.save`는 UI 호출 제거).
     - 예약 탭: `AppointmentCalendar`를 `consultationId` 단일 건 필터 모드로 임베딩하고 캘린더 링크 발급 제공.
   - `customer-home/client/src/pages/AdminInbox.tsx` (140줄):
     - 리드 테이블 행 클릭 시 `AdminLeadDetailDrawer`가 열리도록 연동 (인박스에서 즉시 3-탭 업무 수행 가능).
   - `customer-home/server/routers/adminQuotes.ts` (88줄):
     - 라우터에 `// M42a: UI 미사용, 다음 배치에서 제거 검토` 주석 명시.
   - `customer-home/client/src/components/admin/AdminLeadDetailDrawer.tabs.test.tsx` (130줄):
     - 인테이크, 견적, 예약 3개 탭 렌더링 및 `EstimateEditor`에서 `appointments.saveEstimate` 호출 검증 (2/2 pass).

3. **공용 피드백 헬퍼 및 Sonner 토스트 전환 (alert 완전 퇴출)**:
   - `customer-home/client/src/lib/adminMutationFeedback.ts` (59줄):
     - `withFeedback(utils, { success, invalidate, errorPrefix })` 공용 헬퍼 작성.
     - `toast.success`, `toast.error` 자동 발행 및 전달된 tRPC 쿼리 키 전수 자동 무효화(`invalidateQueries`).
   - `customer-home/client/src/lib/adminMutationFeedback.test.ts` (73줄):
     - `onSuccess` 호출 시 토스트 및 쿼리 무효화, `onError` 폴백 에러 메시지 처리 단위 테스트 (4/4 pass).
   - 뮤테이션 피드백 부여 및 `alert()` 제거 적용:
     - `AppointmentCalendar.tsx` (126줄): `issueCalendarToken`에 `withFeedback` 적용, 실패를 삼키던 `catch {}` 제거.
     - `EstimateEditor.tsx` (159줄): `saveEstimate`에 `withFeedback` 적용.
     - `ConsultResultForm.tsx` (140줄): `addActivityMut`에 `withFeedback` 적용.
     - `CallbackScheduler.tsx` (156줄): `scheduleMut`에 `withFeedback` 적용, `alert()` 제거.
     - `BulkActionBar.tsx` (132줄): `bulkUpdateMut`에 `withFeedback` 적용, `alert()` 제거.
     - `AdminReferralSettlementCard.tsx` (137줄): `exportCsv`에 `withFeedback` 적용, `alert()` 제거.
     - `SystemConfigForm.tsx` (143줄): `handleSave`에 `withFeedback` 적용.
     - `AdminPricingRules.tsx` (164줄): 3종 뮤테이션(`saveMutation`, `createCodeMutation`, `deleteCodeMutation`)에 `withFeedback` 적용.
     - `AdminLegalDocs.tsx` (190줄): 남아있던 3건의 `alert()`를 `toast.success`/`toast.error`로 교체.

4. **로딩·에러·빈 상태 표준화 (`ExperienceState` 전면 적용)**:
   - `AdminInbox.tsx`: 로딩 및 빈 상태에 `ExperienceState` 적용.
   - `AdminKanbanCRM.tsx` (192줄): 첫 로드 무표시 해소, 로딩/에러/빈 상태에 `ExperienceState` 적용.
   - `AdminReports.tsx` (177줄): 견적/예약 리포트 로딩/에러/빈 상태에 `ExperienceState` 적용.
   - `AppointmentCalendar.tsx`: 예약 데이터 로딩/빈 상태에 "이 달 예약이 없습니다" `ExperienceState` 명시.

---

## 2. 200줄 단일 책임 원칙 준수 현황

| 파일 경로 | 라인 수 | 200줄 준수 여부 |
|---|---|---|
| `customer-home/client/src/App.tsx` | 132 | PASS |
| `customer-home/client/src/components/admin/AdminNavAccordion.tsx` | 183 | PASS |
| `customer-home/client/src/lib/adminNav.test.ts` | 62 | PASS |
| `customer-home/client/src/lib/adminMutationFeedback.ts` | 59 | PASS |
| `customer-home/client/src/lib/adminMutationFeedback.test.ts` | 73 | PASS |
| `customer-home/server/routers/adminQuotes.ts` | 88 | PASS |
| `customer-home/client/src/components/admin/LeadQuoteSimulator.tsx` | 163 | PASS |
| `customer-home/client/src/components/admin/EstimateEditor.tsx` | 159 | PASS |
| `customer-home/client/src/components/admin/AppointmentCalendar.tsx` | 126 | PASS |
| `customer-home/client/src/components/admin/ConsultResultForm.tsx` | 140 | PASS |
| `customer-home/client/src/components/admin/CallbackScheduler.tsx` | 156 | PASS |
| `customer-home/client/src/components/admin/BulkActionBar.tsx` | 132 | PASS |
| `customer-home/client/src/components/admin/AdminReferralSettlementCard.tsx` | 137 | PASS |
| `customer-home/client/src/components/admin/SystemConfigForm.tsx` | 143 | PASS |
| `customer-home/client/src/pages/AdminPricingRules.tsx` | 164 | PASS |
| `customer-home/client/src/pages/AdminLegalDocs.tsx` | 190 | PASS |
| `customer-home/client/src/components/admin/AdminLeadDetailDrawer.tsx` | 194 | PASS |
| `customer-home/client/src/pages/AdminInbox.tsx` | 140 | PASS |
| `customer-home/client/src/components/admin/AdminKanbanCRM.tsx` | 192 | PASS |
| `customer-home/client/src/pages/AdminReports.tsx` | 177 | PASS |
| `customer-home/client/src/components/admin/AdminLeadDetailDrawer.tabs.test.tsx` | 130 | PASS |

---

## 3. 검증 파이프라인 실행 결과

### ① TypeScript 엄격 컴파일 검사 (`npm run check`)
```
> rental-home-experience@1.0.0 check
> tsc --noEmit
Exit Code: 0 (PASS)
```

### ② Vitest 단위 및 통합 테스트 (`npx vitest run`)
```
 Test Files  124 passed (124)
      Tests  494 passed (494)
   Duration  13.48s
Exit Code: 0 (PASS)
```

### ③ 프로덕션 서버 번들 및 번들링 빌드 (`npm run build`)
```
✓ 3862 modules transformed.
dist/server/index.js 478.7kb
✅ [build-i18n-shells] 8개 언어 정적 셸 생성 완료
Exit Code: 0 (PASS)
```

### ④ 아티팩트 및 래칫 검사 (`check-artifacts.mjs M42a`)
```
✅ [check-artifacts] Batch M42a: PASS (files, grep, wired, absent, maxLines, minCount verified)
Exit Code: 0 (PASS)
```

### ⑤ 종합 엔지니어링 하네스 20개 게이트 (`npm run harness`)
```
============================================================
🛡️  [COWAY PLATFORM] 검증 하네스 (Verification Harness)
============================================================
📌 1계층: 정적 무결성 & 타입 & 테스트 가드 (12개 게이트 전건 통과)
📌 2계층: 비즈니스 산식 & 보안 가드 (5개 게이트 전건 통과)
📌 3계층: 실무 라이프사이클 E2E 시뮬레이터 (3개 게이트 전건 통과)
------------------------------------------------------------
📊  검증 결과: 총 20개 게이트 중 20개 통과 / 0개 실패 (소요 시간: 50.80초)
------------------------------------------------------------
🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
Exit Code: 0 (PASS)
```
