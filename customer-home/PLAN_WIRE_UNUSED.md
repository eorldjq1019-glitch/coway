# 미완성 기능 3개 연결 (죽은 코드 아니었음 — 삭제했다가 되돌림)

## 배경
직전 세션에서 `queueLeadAutomations`, `createOperatorNotification`,
`markOperatorNotificationRead`, `toggleOnboardingTask`를 "미사용 죽은 코드"로
판단해 삭제했으나, 사용자 지적으로 재검토한 결과 **`queueLeadAutomations`와
`createOperatorNotification`/`markOperatorNotificationRead`는 이미 절반쯤 완성된
실제 기능**이었음이 확인됐다(삭제 커밋은 이미 revert 완료, 함수들은 파일에
복원돼 있음). 이번 작업은 삭제가 아니라 **누락된 연결 지점을 채워 완성**하는
것이다. `toggleOnboardingTask`는 이 앱에 대응하는 읽기 화면 자체가 없어서
범위 밖으로 남겨둔다(건드리지 말 것).

## 작업

### 1. `queueLeadAutomations` 연결 — 상담 신청 시 자동 발송 큐잉
`server/routers/consultations.ts`의 `consultations.create` mutation에서, 상담
신청이 성공적으로 생성된 직후(멱등성 조기 반환 경로는 제외 — 이미 존재하는
신청이면 다시 큐잉하지 말 것) `queueLeadAutomations(id)`를 호출할 것.
partners-recruiting의 `public.submitConsultation`이 이미 같은 패턴으로
`queueLeadAutomations`를 호출하고 있으니 그 위치(referral 처리 전후 어디쯤인지)를
참고할 것. 실패해도 상담 신청 자체는 막히면 안 되므로 try/catch로 감싸서
실패 시 조용히 무시(referral 처리 로직과 동일한 방어 패턴).

### 2. `createOperatorNotification` 연결 — 새 상담 신청 시 운영자 알림 생성
같은 `consultations.create` 핸들러에서(멱등 조기 반환 제외), 상담 신청 생성
직후: `listUsers()`로 전체 사용자 목록을 가져와 `role`이 `"agent"`, `"manager"`,
`"super_admin"`인 사용자 전원에게 `createOperatorNotification`을 호출할 것
(각 사용자의 `openId`를 `recipientId`로). 알림 내용은 `type: "new_consultation"`,
`title: "새 상담 신청"`, `message: `${input.name}님이 상담을 신청했습니다.``,
`entityType: "consultation"`, `entityId: id`. 이것도 실패 시 상담 신청 자체를
막지 않도록 try/catch로 감쌀 것. **주의**: 사용자가 많으면 순차 호출이 느릴 수
있으니 `Promise.all`로 병렬 처리할 것.

### 3. `markOperatorNotificationRead` 연결 — 관리자 화면에 읽음 처리 추가
- `server/routers/adminOps.ts`에 신규 mutation 추가:
  `readNotification: firebaseAdminProcedure.input(z.object({ id: z.string().min(1) })).mutation(({ input, ctx }) => markOperatorNotificationRead(input.id, ctx.user?.openId ?? ""))`
  (기존 `notifications` query 프로시저 바로 아래 위치, import 문에
  `markOperatorNotificationRead` 추가할 것).
- `client/src/pages/AdminOperationsMonitor.tsx`의 알림 목록 렌더링 부분
  (`admin-notification-list`, 약 45줄 근처)에서, 각 알림 항목이 `readAt`이 없으면
  클릭 시 `trpc.adminOps.readNotification.useMutation()`을 호출해 읽음 처리하고
  목록을 `invalidate`하도록 만들 것. 기존 다른 mutation들의 `onSuccess: () =>
  utils.adminOps.X.invalidate()` 패턴을 그대로 따를 것.

## 검증
- `npx tsc --noEmit`, `npx vitest run`, `npm run build` 통과
- 상담 신청 흐름(`consultations.idempotency.test.ts` 등 기존 테스트)이 여전히
  통과하는지 확인 — 특히 멱등 조기 반환 경로에서 automations/notification이
  중복 호출되지 않는지 로직으로 확인할 것.
- `toggleOnboardingTask`는 손대지 말 것(이번 범위 아님).
- Git 상태 확인 후 커밋(푸시는 하지 말 것)
