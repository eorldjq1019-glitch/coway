# REPORT_FLAGBULK1

## 1. 수정·추가 파일 (owns 범위 내)
- `customer-home/server/routers/featureFlagsRouter.ts`
- `customer-home/server/featureFlags.setMany.test.ts` (신규)
- `customer-home/client/src/lib/featureFlagGroups.ts`
- `customer-home/client/src/lib/featureFlagGroups.test.ts`
- `customer-home/client/src/lib/devFlagViewPrefs.ts` (신규)
- `customer-home/client/src/lib/devFlagViewPrefs.test.ts` (신규)
- `customer-home/client/src/components/admin/DevFlagGroupSection.tsx` (신규)
- `customer-home/client/src/components/admin/DevFlagGroupSection.test.tsx` (신규)
- `customer-home/client/src/components/admin/DevFeatureCard.tsx`
- `customer-home/client/src/pages/AdminDeveloperConsole.tsx`
- `customer-home/client/src/pages/AdminDeveloperConsole.css`
- `customer-home/_prod_batches/ADMIN_FULL_QA_20260918/expected.json`
- `customer-home/scripts/admin-qa/scenarios/destructive-adminApi.mjs`
- `REPORT_FLAGBULK1.md` (신규)

## 2. 파일 줄 수
- `AdminDeveloperConsole.tsx`: 199줄 (200줄 이하)
- `destructive-adminApi.mjs`: 198줄 (200줄 이하)

## 3. 할 일 1 처음 실패 줄
- `TRPCError: No procedure found on path "setMany"` (5 failed | 3 passed)

## 4. 새 시험 이름 전부
- `server/featureFlags.setMany.test.ts`:
  1. `setMany 는 상태가 다른 키만 바꾸고 키마다 감사 로그를 남긴다`
  2. `setMany 끄기는 feature_flag.disable 로 기록한다`
  3. `없는 키가 하나라도 있으면 아무것도 쓰지 않고 거부한다`
  4. `비상 스위치는 묶음 변경에서 거부한다`
  5. `중복 키는 한 번만 바꾼다`
  6. `중간에 저장이 실패하면 바뀐 키와 실패 키를 알려 준다`
  7. `super_admin 이 아니면 거부한다`
  8. `빈 배열은 입력 검증에서 거부한다`
- `client/src/lib/featureFlagGroups.test.ts` (`FLAGBULK1 groupToggleConfirm`):
  1. `lists only flags that will change`
  2. `off wording`
  3. `returns null when nothing changes`
- `client/src/lib/devFlagViewPrefs.test.ts`:
  1. `collapsed groups round-trip`
  2. `garbage collapsed value falls back to empty`
  3. `compact round-trip and default false`
  4. `storage errors never throw`
- `client/src/components/admin/DevFlagGroupSection.test.tsx`:
  1. `shows count and on-count in the title`
  2. `group switch asks to turn all on when not all on`
  3. `group switch asks to turn all off when all on`
  4. `collapsed hides cards and header reports aria-expanded false`
  5. `compact hides descriptions until 설명 보기`
  6. `emergency disables group switch`

## 5. 시험 7 실제 오류 코드
- `FORBIDDEN` (`developerProcedure`에서 `role !== "super_admin"` 거부)

## 6. verify 실행 결과
- `npx tsc --noEmit`: exit 0
- `server/featureFlags.setMany.test.ts` + `server/featureFlags.test.ts`: 14 passed
- `server/featureFlags.emergencyExempt.test.ts` + `server/featureFlags.failclosed.test.ts`: 6 passed
- `server/featureFlags.hidden.test.ts` + `server/capacity/savingMode.test.ts`: 9 passed
- `client/src/lib/featureFlagGroups.test.ts` + `client/src/lib/devFlagViewPrefs.test.ts`: 12 passed
- `client/src/components/admin/DevFlagGroupSection.test.tsx` + `client/src/components/admin/mob3.layout.test.tsx`: 9 passed
- `scripts/check-admin-qa.test.mjs`: 17 passed
- `npm run build` + `node scripts/check-css-classes.mjs` + `node scripts/harness/line-limit.mjs`:
  - `✅ [check-css-classes] PASS (위반 8건 기준선 일치)` (exit 0)
