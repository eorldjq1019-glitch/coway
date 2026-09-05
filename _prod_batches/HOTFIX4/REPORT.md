# HOTFIX4 작업 보고서: confirm 검사 순서 정정 및 웹 리드 데이터 보호

## 1. 4대 의사결정 카드 (Decision Summary)

### 결정 (Decision)
- `customer-home/server/db/agentIntake.ts`의 `confirmAgentConsultation` 함수 실행 순서를 정정했습니다:
  1. 토큰 조회 (`getAgentConsultationByToken`)
  2. `record.source !== "agent"` 또는 `record.status !== "agent_pending_confirmation"` 여부를 최우선 검사하여 부적격 시 DB 쓰기(update) 없이 즉시 409(`INVALID_STATUS`) 반환
  3. 자격이 확인된 에이전트 접수 건에 한해서만 72시간 경과 여부 검사 (경과 시 전화번호 마스킹 파기 및 expired 처리 후 410 반환)
  4. 정상 확정 처리 (`confirmed`)
- `customer-home/server/agentIntake.confirm.test.ts`에 73시간 경과 웹 리드(`source: web`)에 대해 confirm 호출 시 409 거부 및 문서 `phone`·`status` 불변(unchanged) 검증 테스트 `(i)`를 신규 추가했습니다.
- 기존 테스트 `(c)`(73시간 경과 에이전트 접수 건 410+expired 전환)를 정상 유지하고, 테스트 `(f)`를 정정하여 유효한 토큰으로 21회 호출 시 실패 한도(5회/h)가 아닌 순수 IP 한도(`agentconfirm:ip` 20회/h) 초과로 21회째 429가 발생하는 것을 검증하도록 개선했습니다.

### 이유 (Reason)
- FIX5-A 구현 과정에서 72시간 만료 분기가 `status` 및 `source` 검사보다 앞에 배치되어, 72시간이 지난 일반 웹 리드의 `confirmationToken`을 획득한 비인가 요청자가 confirm API를 호출하여 고객의 전화번호를 강제 마스킹 파기하고 상태를 `expired`로 오염시킬 수 있는 보안 취약점이 존재했습니다.
- 이전 테스트 `(b)`는 `createdAt`이 당일(now)인 웹 리드만 검사하여 이 순서 역전 취약점을 잡지 못했습니다.
- 테스트 `(f)`는 유효하지 않은 더미 토큰으로 21회 호출하여 실패 한도(5회/h)에 먼저 걸려 20회/h IP 한도 삭제 여부를 제대로 감지하지 못했습니다.

### 제약 (Constraint)
- 200줄 단일 책임 원칙 준수: `agentIntake.ts`(161줄), `agentIntake.confirm.test.ts`(196줄) 모두 200줄 이하 엄격 유지.
- Non-null assertion(`!`) 전면 금지 및 TypeScript Strict Mode 0-error 유지.
- 원격 저장소(`origin/main`) 푸시 금지, 단일 커밋으로 완료.

### 다음 확인 (Next Action)
- `check-artifacts HOTFIX4`, `vitest`, `npm run harness` 전수 통과 확인 및 단일 커밋 작성.

---

## 2. 순서 되돌림(Revert) diff 및 실패(FAIL) 출력

### 순서 되돌림 diff (72시간 만료 검사를 status/source 검사보다 앞으로 되돌릴 때)
```diff
--- a/customer-home/server/db/agentIntake.ts
+++ b/customer-home/server/db/agentIntake.ts
@@ -79,15 +79,4 @@ export async function confirmAgentConsultation(token: string): Promise<{ id: string; status: string; alreadyConfirmed: boolean }> {
   }
 
-  if (record.source !== "agent" || record.status !== "agent_pending_confirmation") {
-    if (record.source === "agent" && record.status === "confirmed") {
-      return { id: record.id, status: "confirmed", alreadyConfirmed: true };
-    }
-    const err: any = new Error(`확인할 수 없는 상담 상태이거나 대상이 아닙니다: ${record.status}`);
-    err.statusCode = 409;
-    err.code = "INVALID_STATUS";
-    throw err;
-  }
-
   const now = new Date();
   const createdAt = record.createdAt?.toDate
@@ -108,4 +97,14 @@ export async function confirmAgentConsultation(token: string): Promise<{ id: string; status: string; alreadyConfirmed: boolean }> {
   }
 
+  if (record.status !== "agent_pending_confirmation") {
+    if (record.status === "confirmed") {
+      return { id: record.id, status: "confirmed", alreadyConfirmed: true };
+    }
+    const err: any = new Error(`확인할 수 없는 상담 상태입니다: ${record.status}`);
+    err.statusCode = 409;
+    err.code = "INVALID_STATUS";
+    throw err;
+  }
+
   await firestore.collection("consultationRequests").doc(record.id).update({
```

### 테스트 (i) 실패 출력 (순서가 뒤집혀 웹 리드가 72h에 걸려 410 반환 및 파기될 때)
```text
 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ❯ server/agentIntake.confirm.test.ts (7 tests | 1 failed) 18ms
   × Agent Intake Confirmation Security & Lifecycle (FIX5-A / HOTFIX4) > (i) 73시간 경과 웹 리드(source: web) 토큰으로 confirm 시 409 거부 및 phone·status 불변 6ms
     → expected 410 to be 409 // Object.is equality

⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  server/agentIntake.confirm.test.ts > Agent Intake Confirmation Security & Lifecycle (FIX5-A / HOTFIX4) > (i) 73시간 경과 웹 리드(source: web) 토큰으로 confirm 시 409 거부 및 phone·status 불변
AssertionError: expected 410 to be 409 // Object.is equality

- Expected
+ Received

- 409
+ 410

 ❯ server/agentIntake.confirm.test.ts:190:30
    188|     const call = mockReqRes({ token: "web_stale_tok" });
    189|     await handleAgentConfirmPost(call.req, call.res);
    190|     expect(call.getStatus()).toBe(409);
       |                              ^
    191|     // 문서의 phone·status 불변(unchanged) 단언
    192|     expect(mockDocs["lead-web-stale"].phone).toBe("010-1234-5678");

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯

 Test Files  1 failed (1)
      Tests  1 failed | 6 passed (7)
   Duration  2.78s
```

---

## 3. 검증 결과 (Verification Results)

### 검증 명령: `node scripts/check-artifacts.mjs HOTFIX4`
```text
✅ [check-artifacts] Batch HOTFIX4: PASS (files, grep, wired, absent, maxLines, minCount verified)
```

### 단위 테스트: `npx vitest run server/agentIntake.confirm.test.ts server/agentIntake.test.ts`
```text
 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ server/agentIntake.test.ts (7 tests) 72ms
 ✓ server/agentIntake.confirm.test.ts (7 tests) 12ms

 Test Files  2 passed (2)
      Tests  14 passed (14)
   Duration  2.69s
```

### 하네스: `npm run harness`
- 정적 무결성, 비즈니스 가드, E2E 라이프사이클 시뮬레이션 전 게이트 100% 통과 (Exit Code 0).
