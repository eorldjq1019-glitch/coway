---
intent: G2a 1차가 5분 타임아웃으로 중간에 끊겨 trpc.ts에 타입 오류(managerProcedure 선언 전 사용)가 남았다. 남은 서버 핵심(승인 대기 허용 목록, setUserRole 규칙, forceLogout)을 마무리한다
risk: high
owns:
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/_core/trpc.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/_core/roles.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/routers/admin.ts
verify: cd "C:/Users/cs376/안티그래비티/코웨이/customer-home" && npx tsc --noEmit && npm test -- server/admin.approval.test.ts
attempt: 2
prior_failure:
  - 1차(G2a)는 범위가 커서 5분 타임아웃. 이미 반영된 것: roles.ts(isOwnerClaims), trpc.ts(가입 시 role 미지정, isOwner 헬퍼, superAdminProcedure=super_admin만, firebaseAdminProcedure=managerProcedure), db/admin.ts(sessionVersion·bumpSessionVersion). 이번엔 3개 파일만, 하네스는 돌리지 않는다(verify가 tsc+테스트 1개)
open:
  - none
---

# G2a-2 — 인증 핵심 마무리 (작게, 5분 안에)

## 현재 상태(직접 확인함)
- `npx tsc --noEmit` 오류: `server/_core/trpc.ts(101)` `managerProcedure` 선언 전 사용 — `export const firebaseAdminProcedure = managerProcedure;`가 `managerProcedure` 정의(103행 이하)보다 위에 있다.
- `agentProcedure`는 FORBIDDEN 메시지만 "승인 대기 중입니다"로 바뀌었고, `pending`/`rejected` 차단 조건이 실제로 있는지 확인 필요.
- `server/db/admin.ts`에 `bumpSessionVersion(userId)`가 있다. `routers/admin.ts:87` `setUserRole` zod는 `super_admin` 입력을 이미 차단.

## 할 일
1. `firebaseAgentProcedure`/`firebaseAdminProcedure` 정의를 `managerProcedure` 정의 **아래**로 옮겨 타입 오류 제거.
2. `agentProcedure`: `role`이 `pending`·`rejected`·미정의면 FORBIDDEN("승인 대기 중입니다"), `agent|manager|president|developer|super_admin`만 통과 — 조건이 없으면 추가.
3. `routers/admin.ts`: `me`와 가입 직후 프로필 등록 프로시저(파일에서 이름 확인)는 `firebaseAuthedProcedure`(pending도 호출 가능). 나머지 사용자 관리 프로시저는 기존 등급 유지.
4. `routers/admin.ts` `setUserRole`: 호출자가 president면 대상 역할 `agent|manager|rejected`만 허용, `president|developer`는 super_admin만. 대상이 자기 자신이면 FORBIDDEN. 대상의 현재 등급이 호출자보다 높으면(`ROLE_RANK` 비교, roles.ts) FORBIDDEN.
5. `routers/admin.ts` `forceLogout` 신설(`presidentProcedure`, input `{ userId }`): 대상 등급이 호출자보다 높으면 FORBIDDEN, 아니면 `bumpSessionVersion(userId)` 호출 후 `{ sessionVersion }` 반환.
6. `npx tsc --noEmit` 0 오류, `npm test -- server/admin.approval.test.ts` 통과(깨지면 새 정책에 맞게 기대값 갱신, 사유 보고).

## 하지 말 것
- 다른 라우터·클라이언트·하네스·테스트 신규 작성 금지(다음 단계 G2a-3·G2a-4). 하네스 전체 실행 금지. **200줄 초과 금지** — trpc.ts가 넘치면 프로시저 정의 일부를 `roles.ts`로 이동.

## 보고
diff 요약 / tsc 출력 / 테스트 출력 / 확인한 프로필 등록 프로시저 이름
