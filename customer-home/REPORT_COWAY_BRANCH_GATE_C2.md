# COWAY-BRANCH-GATE-C2 완료 보고서

## 1. 개요 및 요약
- **작업 목적**: 브랜치 게이트 C 후속(테스트 2건 픽스처 보강) — `rbac.tier.test.ts:207` 및 `idor.test.ts:153`의 `issueToken` 픽스처(referralCodes 코드 문서)에 실제 소유자 필드 `partnerId`, `enabled: true`, `branchId`를 추가하여 소유권 검사(`referralCodeOwner`) 통과 및 네트워크 호출 0화.
- **프로덕션 및 단언 변경**: 0건 (테스트 픽스처만 변경).
- **HEAD 커밋**: `8f35741` (PLAN.md 명세에 따라 커밋 및 푸시 미수행, 워킹 트리 유지).

---

## 2. 수정한 파일 목록 (`owns` 전수 대조)
- `customer-home/server/rbac.tier.test.ts` (픽스처 `partnerId: "p-1", enabled: true` 보강)
- `customer-home/server/idor.test.ts` (`_core/firestore.js` referralCodes `doc().get()` 픽스처 모킹)
- `customer-home/REPORT_COWAY_BRANCH_GATE_C2.md` (완료 보고서 생성)

> `owns` 외 파일 변경 0건.

---

## 3. verify 실행 결과 (원문 및 Exit Code 0)
명령어: `cd customer-home && npx vitest run server/rbac.tier.test.ts server/idor.test.ts`
종료 코드: `0`

```
 ✓ server/idor.test.ts (4 tests) 9ms
 ✓ server/rbac.tier.test.ts (13 tests) 42ms

 Test Files  2 passed (2)
      Tests  17 passed (17)
   Start at  20:33:06
   Duration  4.04s (transform 1.30s, setup 30ms, collect 6.72s, tests 51ms, environment 0ms, prepare 369ms)
```

---

## 4. `git diff` 원문 (`customer-home/server` 픽스처 변경분)

```diff
diff --git a/customer-home/server/idor.test.ts b/customer-home/server/idor.test.ts
index 5b7a949..c3dcd5e 100644
--- a/customer-home/server/idor.test.ts
+++ b/customer-home/server/idor.test.ts
@@ -14,6 +14,19 @@ vi.mock("./firebaseToken.js", async (importOriginal) => {
   return { ...actual, verifyFirebaseIdToken: vi.fn() };
 });
 
+vi.mock("./_core/firestore.js", () => ({
+  firestore: {
+    collection: vi.fn(() => ({
+      doc: vi.fn((code?: string) => ({
+        get: vi.fn(async () => ({
+          exists: true,
+          data: () => ({ code: code ?? "REC123", partnerId: "partner-001", enabled: true, branchId: "branch-01" }),
+        })),
+      })),
+    })),
+  },
+}));
+
 function createPublicContext() {
   return {
     user: null,
diff --git a/customer-home/server/rbac.tier.test.ts b/customer-home/server/rbac.tier.test.ts
index 5d570ad..5f85c58 100644
--- a/customer-home/server/rbac.tier.test.ts
+++ b/customer-home/server/rbac.tier.test.ts
@@ -21,7 +21,7 @@ vi.mock("./_core/firestore.js", () => ({
   firestore: {
     collection: vi.fn(() => ({
       doc: vi.fn(() => ({
-        get: vi.fn(async () => ({ exists: true, data: () => ({ branchId: "main" }) })),
+        get: vi.fn(async () => ({ exists: true, data: () => ({ branchId: "main", partnerId: "p-1", enabled: true }) })),
         set: vi.fn(async () => {}),
       })),
       where: vi.fn().mockReturnThis(),
```

---

## 5. 최종 검증 및 저장소 상태
- `tsc --noEmit`: 0 Errors (Exit Code 0)
- `git -C customer-home log --oneline -1`: `8f35741`
- push/금고 접근: 미수행 (규칙 및 명세 준수)
