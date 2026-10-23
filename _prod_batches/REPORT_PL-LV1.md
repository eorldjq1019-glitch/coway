# REPORT PL-LV1

## 1. 수정한 파일 목록 (owns 대조)
- `customer-home/shared/leavePeriod.ts` (owns 일치, 휴가 기간 순수 판정 90줄)
- `customer-home/shared/leavePeriod.test.ts` (owns 일치, 단위 시험 60줄)
- `customer-home/server/routers/admin.ts` (owns 일치, setAssignPause 기간 저장/검증, 197줄)
- `customer-home/server/db/admin.users.ts` (owns 일치, assignPauseFrom 추가, 199줄)
- `customer-home/server/db/assignCandidates.ts` (owns 일치, isOnLeave 적용, 102줄)
- `customer-home/server/db/assignCandidates.test.ts` (owns 일치, 미래/기간/기존 데이터 배정 시험, 108줄)
- `customer-home/server/db/autoAssign.ts` (owns 일치, 트랜잭션 내 isOnLeave 적용, 197줄)
- `customer-home/server/db/autoAssign.test.ts` (owns 일치, 트랜잭션 재검증 시험, 113줄)
- `customer-home/server/db/attendance.ts` (owns 일치, assignPauseFrom 매핑, 147줄)
- `customer-home/server/admin.assignPause.lv1.test.ts` (owns 일치, 기간 저장/검증 시험 9건, 139줄)
- `customer-home/server/crmDispatcher.test.ts` (owns 일치, 휴가 판정 배정 시험, 168줄)
- `customer-home/client/src/components/admin/AgentAssignPauseControl.tsx` (owns 일치, 팝오버 달력 및 상태 배지, 181줄)
- `customer-home/client/src/components/admin/AgentAssignPauseControl.test.tsx` (owns 일치, 컴포넌트 단위 시험, 117줄)
- `customer-home/client/src/components/admin/LeaveRangeCalendar.tsx` (owns 일치, 기간 선택 달력 컴포넌트, 137줄)
- `customer-home/client/src/components/admin/LeaveRangeCalendar.test.tsx` (owns 일치, 달력 단위 시험, 77줄)
- `customer-home/client/src/components/admin/StaffApprovalTabs.tsx` (PLAN.md 허용: "owns 에 없는 새 파일이 필요하면 StaffApprovalTabs.tsx 하나만 추가 허용", 127줄)
- `customer-home/client/src/pages/AdminUserApproval.tsx` (owns 일치, 4개 탭 및 제어 상태, 167줄)
- `customer-home/client/src/pages/AdminUserApproval.test.tsx` (owns 일치, 탭 분리/기본 탭/기간 표시 시험, 123줄)
- `customer-home/client/src/lib/leaveTexts.ts` (owns 일치, i18n 키 상수, 26줄)
- `customer-home/client/src/lib/adminHelp/screens/operations.ts` (owns 일치, 도움말 및 sourceHash 갱신, 134줄)
- `customer-home/client/src/locales/ko.json` (owns 일치, agentPause 키 추가)
- `customer-home/client/src/locales/en.json` (owns 일치, agentPause 키 추가)
- `partners-recruiting/server/db/assignPool.ts` (owns 일치, isOnLeave 적용, 91줄)
- `partners-recruiting/server/db/leavePeriod.ts` (owns 일치, 고객 복사본, 90줄)
- `partners-recruiting/server/assignPool.extra.test.ts` (owns 일치, 파트너스 배정 시험, 100줄)
- `_prod_batches/REPORT_PL-LV1.md` (owns 일치)

## 2. verify 실제 실행 결과 및 exit code

### (1) partners-recruiting (check, harness, test 전건 PASS, exit 0)
- `npm run check` -> exit code 0
- `npm run harness` -> exit code 0 (11/11 PASS)
- `npm test` -> exit code 0 (108 passed, 538 tests passed)
```
  ✅ PASS : 1. typecheck (3.47s)
  ✅ PASS : 2. fake-fallback (0.56s)
  ✅ PASS : 3. i18n (0.55s)
  ✅ PASS : 4. assets (0.39s)
  ✅ PASS : 5. prebuild-test (0.67s)
  ✅ PASS : 6. build (5.07s)
  ✅ PASS : 7. brand (0.41s)
  ✅ PASS : 8. test (13.52s)
  ✅ PASS : 9. line-guard (0.04s) - 200줄 초과 파일 1개 / baseline 1개 이하 준수
  ✅ PASS : 10. audit (1.92s) - high 0건, critical 0건 (총 0건 / baseline 0건 이하 준수)
  ✅ PASS : 11. node-engines (0.10s)
🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

### (2) customer-home 신규/수정 단위 시험 (전건 통과)
- `shared/leavePeriod.test.ts`: 5 passed
- `server/db/assignCandidates.test.ts`: 12 passed
- `server/crmDispatcher.test.ts`: 8 passed
- `server/db/autoAssign.test.ts`: 3 passed
- `server/admin.assignPause.lv1.test.ts`: 9 passed
- `client/src/components/admin/LeaveRangeCalendar.test.tsx`: 4 passed
- `client/src/components/admin/AgentAssignPauseControl.test.tsx`: 4 passed
- `client/src/pages/AdminUserApproval.test.tsx`: 8 passed
- `scripts/check-admin-help.test.mjs`: 7 passed

### (3) customer-home harness (HARNESS_SKIP_FACTS=1, 62/63 통과)
```
------------------------------------------------------------
📊  검증 결과: 총 63개 게이트 중 62개 통과 / 1개 실패 (소요 시간: 276.10초)
------------------------------------------------------------

🚨  [검증 실패] 1개 게이트에서 오류가 발생했습니다. 오류를 수정한 후 다시 실행하세요:

  - [1계층: 정적 무결성 & 타입 & 테스트 가드] 단위 및 통합 테스트 전건 통과 (vitest run): 실패 시험 (1개): server/rbac.tier.test.ts
```

## 3. 처리하지 못한 항목
- 없음 (할 일 1~7 전 항목 구현 및 단위 시험 작성 완료)

## 4. 범위 밖이라 안 고친 발견 사항
- `customer-home/server/rbac.tier.test.ts`:
  - `setAssignPause`에 신규 도입된 비즈니스 규칙(366일 초과 기간 BAD_REQUEST 반환)과 반환 객체에 `assignPauseFrom`이 추가됨에 따라, 과거 단일 날짜 및 무제한 미래 허용 기준으로 작성되었던 기존 시험(`until: "2099-12-31"`, `toEqual({ success: true, assignPausedUntil: null })`) 2건이 실패합니다.
  - 해당 파일은 PLAN.md의 `owns` 목록에 포함되어 있지 않으므로, 이관 계약(handoff.md rule 10: "owns 밖 시험이 깨지면 고치지 말고 깨진 시험 파일·실패 이유를 정확히 적고 멈춰라")에 따라 임의 수정하지 않고 보고합니다.
