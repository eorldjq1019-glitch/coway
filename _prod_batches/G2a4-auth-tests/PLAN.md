---
intent: 새 권한 정책(가입=pending, admin 프로시저=manager, super_admin 분리, setUserRole 규칙)을 테스트와 하네스 게이트에 고정한다
risk: medium
owns:
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/admin.approval.test.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/rbac.tier.test.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/scripts/harness/02-business-guard.mjs
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/scripts/harness/03-e2e-simulator.mjs
verify: cd "C:/Users/cs376/안티그래비티/코웨이/customer-home" && npm test -- server/admin.approval.test.ts server/rbac.tier.test.ts && npm run harness
attempt: 1
prior_failure:
  - none
open:
  - none
---

# G2a-4 — 권한 정책 테스트·게이트 고정

> 실행 순서: G2a-3 완료 후. 하네스는 **마지막에 한 번만**.

## 할 일
1. `server/admin.approval.test.ts` 확장(기존 `vi.mock` 스타일 유지): pending 사용자가 `agentProcedure` 호출 → FORBIDDEN; 승인(agent) 후 통과; pending의 `admin.me` 허용.
2. 신규 `server/rbac.tier.test.ts`: agent가 `firebaseAdminProcedure` 호출 → FORBIDDEN, manager 통과; president가 `setUserRole(target,"president")` → FORBIDDEN, super_admin 통과; 자기 자신 변경 FORBIDDEN; `isOwnerClaims`(roles.ts): 이메일 일치 + `email_verified:false` → false, `true` → true; `forceLogout`이 자기보다 높은 등급 대상이면 FORBIDDEN.
3. 하네스 2계층 "4-Tier Stealth RBAC 권한 매트릭스"(`02-business-guard.mjs`)와 3계층 E2E(`03-e2e-simulator.mjs`)가 새 정책과 어긋나면 **기대값을 새 정책으로 갱신**(검사를 약화·삭제하는 방향 금지). 어떤 줄을 왜 바꿨는지 보고.
4. `npm run harness` 전부 PASS.

## 하지 말 것
- 서버·클라이언트 코드 수정 금지(테스트·게이트만). 테스트를 통과시키려고 정책을 되돌리지 않는다 — 정책 문제면 보고하고 멈춘다. **200줄 초과 금지**.

## 보고
테스트 출력 / 게이트 변경 diff와 사유 / 하네스 마지막 6줄
