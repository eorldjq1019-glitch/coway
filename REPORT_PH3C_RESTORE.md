# PH3c Restore Completion Report

## 1. 개요 및 목적
- **목적**: PH3 에서 `rateLimit.ts` 의 환경 안전장치(`getProcessEnv`, `isTest`)가 걷어내지고 `process.env` 직접 참조 및 `VITEST` 판별로 우회되었던 것을 원복하고, 원래 실패 원인이었던 `analytics.test.ts` 의 `env.js` mock 에 누락되었던 `getProcessEnv`, `isTest` 를 테스트 측에서 보정함.
- **프로덕션 코드 원칙**: 프로덕션 코드에 `process.env` 직접 참조, `VITEST`, `isTestEnv`, `ENV?.` 없음 (0건 검증 완료).

---

## 2. 수정한 파일 목록 (`owns` 대조)
- `customer-home/server/rateLimit.ts` (`owns` 포함)
- `customer-home/server/analytics.test.ts` (`owns` 포함)
- `_prod_batches/PH3c-restore/PROGRESS.md` (`owns` 포함)
- `REPORT_PH3C_RESTORE.md` (`owns` 포함)

---

## 3. `rateLimit.ts` 정적 검증
### (1) 금지 패턴 검사 (`process.env`, `VITEST`, `isTestEnv`, `ENV?.`)
```bash
git grep -E "process\.env|VITEST|isTestEnv|ENV\?\." customer-home/server/rateLimit.ts
# Exit Code: 1 (0 matches found)
```
- 매칭 결과: **0건**

### (2) 파일 줄 수
- 총 줄 수: **167줄** (200줄 이하 원칙 준수)

---

## 4. `verify` 명령 실행 결과
```bash
cd customer-home && npx vitest run server/envGuard.test.ts server/analytics.test.ts server/track.test.ts server/track.ratelimit.test.ts server/rateLimit.test.ts server/rateLimit.trpc.test.ts server/failloud.test.ts
```
**Exit Code**: `0`

**출력 원문**:
```text
 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ server/envGuard.test.ts (1 test) 102ms
stderr | server/failloud.test.ts
[rateLimit] Redis 미설정: 인메모리 레이트리밋을 사용합니다.

stderr | server/failloud.test.ts > fail-loud configuration tests > development mode > allows storagePut fallback when R2 credentials are missing
[storage] R2 미설정: 실제 업로드 안 됨

 ✓ server/failloud.test.ts (4 tests) 10ms
stderr | server/rateLimit.trpc.test.ts
[rateLimit] Redis 미설정: 인메모리 레이트리밋을 사용합니다.

stderr | server/rateLimit.test.ts
[rateLimit] Redis 미설정: 인메모리 레이트리밋을 사용합니다.

 ✓ server/rateLimit.test.ts (3 tests) 6ms
 ✓ server/rateLimit.trpc.test.ts (3 tests) 5ms
stderr | server/analytics.test.ts
[rateLimit] Redis 미설정: 인메모리 레이트리밋을 사용합니다.

stderr | server/track.ratelimit.test.ts
[rateLimit] Redis 미설정: 인메모리 레이트리밋을 사용합니다.

 ✓ server/analytics.test.ts (5 tests) 31ms
stderr | server/track.test.ts
[rateLimit] Redis 미설정: 인메모리 레이트리밋을 사용합니다.

 ✓ server/track.ratelimit.test.ts (3 tests) 37ms
 ✓ server/track.test.ts (4 tests) 33ms

 Test Files  7 passed (7)
      Tests  23 passed (23)
   Start at  15:15:11
   Duration  2.80s (transform 640ms, setup 158ms, collect 8.21s, tests 225ms, environment 2ms, prepare 3.32s)
```

---

## 5. `npx vitest run` 전체 1회 실행 결과
```bash
cd customer-home && npx vitest run
```
**Exit Code**: `0`

**요약**:
- **Test Files**: 327 passed | 1 skipped (328)
- **Tests**: 1687 passed | 1 skipped (1688)
- **실패**: 0건 (0 failed)

---

## 6. Git Diff
```diff
diff --git a/customer-home/server/analytics.test.ts b/customer-home/server/analytics.test.ts
index 290178b..36dda6f 100644
--- a/customer-home/server/analytics.test.ts
+++ b/customer-home/server/analytics.test.ts
@@ -23,6 +23,8 @@ vi.mock("./_core/env.js", () => ({
     SUPABASE_URL: "",
     SUPABASE_SERVICE_ROLE_KEY: "",
   },
+  getProcessEnv: () => ({ NODE_ENV: "test" } as NodeJS.ProcessEnv),
+  isTest: () => true,
 }));
 
 import { saveAnalyticsBatch } from "./db/analyticsEvents.js";
diff --git a/customer-home/server/rateLimit.ts b/customer-home/server/rateLimit.ts
index a87db2a..bcef168 100644
--- a/customer-home/server/rateLimit.ts
+++ b/customer-home/server/rateLimit.ts
@@ -1,3 +1,4 @@
+import { TRPCError } from "@trpc/server";
 import { Redis } from "@upstash/redis";
 import { Ratelimit } from "@upstash/ratelimit";
 import { captureServerError } from "./_core/monitoring.js";
@@ -138,7 +139,7 @@ export async function assertRateLimit(
     const limiter = getRedisLimiter(redis, maxRequests, windowMs);
     const { success } = await limiter.limit(key);
     if (!success) {
-      throw new Error("요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.");
+      throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요." });
     }
     return;
   }
@@ -151,7 +152,7 @@ export async function assertRateLimit(
     return;
   }
   if (current.count >= maxRequests) {
-    throw new Error("요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.");
+    throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요." });
   }
   current.count += 1;
 }
```

---

## 7. 결론
모든 항목이 정상 완료되었으며, 커밋·push 및 세컨드브레인 작성을 수행하지 않은 상태로 대기합니다.
