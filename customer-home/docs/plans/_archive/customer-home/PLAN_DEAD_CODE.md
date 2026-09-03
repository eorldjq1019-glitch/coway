# server/db 죽은 코드 정리

## 배경
아래 함수들이 `server/db/*.ts`에 정의돼 있지만 `server/`, `client/` 어디에서도
호출되지 않는 것으로 확인됐다(`grep -rn "함수명" server client`로 각각 재확인
할 것 — 혹시 같은 db 폴더 내 다른 파일에서 내부적으로 재사용되고 있을 수도
있으니, **삭제 전 반드시 재검색해서 정말 아무 데서도 안 쓰이는지 직접
재확인**할 것. 하나라도 실제로 쓰이고 있으면 그건 삭제하지 말고 목록에서 빼고
넘어갈 것):

- `createOperatorNotification`, `markOperatorNotificationRead` (operator 알림)
- `getAutomationSchedule`, `queueLeadAutomations` (customer-home 쪽 automation —
  partners-recruiting에 동명 함수가 따로 있는데 그건 실제 쓰이고 있으니
  건드리지 말 것, customer-home 쪽만 확인)
- `listMessageTemplates`, `renderMessageTemplate` (메시지 템플릿 렌더링)
- `partnerGetSetting`, `partnerUpsertSetting`
- `toggleOnboardingTask` (customer-home 쪽 — partners-recruiting 것과 별개)

**주의**: `PLAN_MOBILE_BUGS.md`가 동시에 진행 중이지만 그건 클라이언트
CSS/컴포넌트만 건드리므로 이 작업(`server/db/*.ts`)과 파일이 겹치지 않는다.

## 작업
1. 위 목록 각 함수에 대해 `grep -rn "함수명" server client`로 재확인.
2. 정말 미사용으로 확인된 함수만 정의부 삭제. 해당 함수가 사용하던, 그리고
   다른 어디서도 안 쓰이는 헬퍼 타입/상수가 있다면 같이 정리(단, 확신 없으면
   타입은 남겨둬도 됨 — 과도한 연쇄 삭제로 인한 실수 방지).
3. `server/db.ts` 배럴 파일이 `export *`로 전체 재export하는 구조라 개별
   export 목록을 따로 안 건드려도 되지만, 혹시 `server/routers.ts`나
   `server/routers/*.ts`의 import 목록에 이 함수들이 (안 쓰이는데) 나열돼
   있다면 그것도 같이 제거할 것.

## 검증
- `npx tsc --noEmit`, `npx vitest run`, `npm run build` 통과 — 삭제 후 빌드가
  깨지면 그 함수는 사실 쓰이고 있었다는 뜻이니 삭제를 되돌릴 것.
- Git 상태 확인 후 커밋(푸시는 하지 말 것)
