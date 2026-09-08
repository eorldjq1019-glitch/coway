---
intent: FIX5-A 검수에서 발견 — confirm의 72h 만료 처리가 status 검사보다 먼저 실행돼, 무인증 요청자가 72h 지난 일반(web) 리드의 토큰으로 phone을 마스킹 파기할 수 있다. push 전 필수
risk: high
owns:
  - customer-home/server/db/agentIntake.ts
  - customer-home/server/agentIntake.confirm.test.ts
  - _prod_batches/HOTFIX4/**
verify: cd customer-home && node scripts/check-artifacts.mjs HOTFIX4 && npx vitest run server/agentIntake.confirm.test.ts server/agentIntake.test.ts && npm run harness
attempt: 1
prior_failure:
  - FIX5-A가 계획 2번의 검사 순서(status 먼저)를 뒤집어 새 취약점을 만들었다. 테스트 (b)는 createdAt=now 웹 리드만 써서 못 잡았다
open:
  - none
---

# HOTFIX4 — confirm 검사 순서 정정 (단일 커밋 `HOTFIX4: agent confirm status 검사 우선 + 웹 리드 보호`)

## 사실
`customer-home/server/db/agentIntake.ts:88-111`: 72h 경과 분기(`:88`, expired 전환 + phone 마스킹 + 410)가 `status === "agent_pending_confirmation"` 검사(`:102`)보다 앞에 있다. `confirmationToken`은 모든 리드에 발급되므로(`consultations.ts:52`), 72h 지난 web 리드 토큰으로 confirm → 전화번호 파기. 배치 만료(`:143`)에는 `source !== "agent"` 가드가 있으나 confirm에는 없다. 테스트 (f)(`confirm.test.ts:158-176`)는 미존재 토큰 21회라 실패 한도(5/h)로 429가 나 20/h 한도 삭제를 못 잡는다.

## 할 일
1. confirm 순서: ① 토큰 조회 → ② `record.source !== "agent"` 또는 `status !== "agent_pending_confirmation"`이면 **어떤 쓰기도 없이 409** → ③ 그 다음에만 72h 검사(expired 전환 + 410) → ④ 확정. 즉 web 리드에는 절대 쓰지 않는다.
2. 테스트 추가(되돌리면 실패): (i) `createdAt = now - 73h`, `source: web`인 리드 토큰으로 confirm → 409, 문서의 `phone`·`status` **불변** 단언 (ii) `source: agent`, 73h → 410 + expired(기존 (c) 유지). (iii) (f) 정정: 유효 토큰(존재하는 agent 리드)으로 21회 호출 → 21회째 429(실패 한도 아닌 `agentconfirm:ip` 20/h가 발동) — 실패 한도 카운터는 mock으로 0 유지.
3. REPORT에 되돌림 diff(순서 되돌리기) + (i) FAIL 출력.
