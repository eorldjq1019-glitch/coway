# REPORT_PH6B_TESTS

## 1. 개요 및 계약 준수
- **작업 목적**: PH6 이후 누락되었던 30초 캐시 TTL/재사용/강제새로고침 테스트 복원 및 `adminOpsMetricsRouter`의 역할별 지점 스코프(`resolveBranchScope`)와 `forceRefresh` 인자 전달 검증 테스트 신규 작성.
- **앱 코드 보호**: 앱 코드(`server/db/metrics.ts`, `server/routers/adminOpsMetrics.ts` 등) 일체 무수정. 테스트 코드만 추가.
- **owns 범위 준수**: `customer-home/server/metrics.test.ts`, `customer-home/server/adminOpsMetrics.scope.test.ts`, `REPORT_PH6B_TESTS.md`, `_prod_batches/PH6b-tests/PROGRESS.md`.
- **금지 사항 준수**: 커밋 금지, push 금지, 세컨드브레인 쓰기 금지, 하네스/전체 vitest 실행 금지 (verify 대상 2개 파일만 실행).

---

## 2. 파일 줄 수 검증 (`wc -l` / 200줄 규칙)
- `customer-home/server/metrics.test.ts`: **155줄** (<= 200줄 PASS, non-null assertion `!` 없음)
- `customer-home/server/adminOpsMetrics.scope.test.ts`: **93줄** (<= 200줄 PASS, non-null assertion `!` 없음)

실행 출력:
```
155 customer-home/server/metrics.test.ts
93 customer-home/server/adminOpsMetrics.scope.test.ts
```

---

## 3. `git diff -- customer-home/server/metrics.test.ts` 원문
(기존 1~8번 테스트의 단언/mock 수정 없이 맨 마지막에 9번 테스트만 추가됨)

```diff
warning: in the working copy of 'customer-home/server/metrics.test.ts', LF will be replaced by CRLF the next time Git touches it
diff --git a/customer-home/server/metrics.test.ts b/customer-home/server/metrics.test.ts
index f066fe2..91e3b96 100644
--- a/customer-home/server/metrics.test.ts
+++ b/customer-home/server/metrics.test.ts
@@ -121,4 +121,34 @@ describe("M6: Live Operations Metrics Aggregation & Cache Tests", () => {
     const res = computeMetricsFromDocs([], attendances, now);
     expect(res.onDutyAgents).toBe(1);
   });
+
+  it("9. 30초 캐시 TTL: 같은 스코프 재호출은 캐시 재사용, 강제 새로고침은 재조회", async () => {
+    const { METRICS_CACHE_TTL_MS } = await import("./db/metrics.js");
+    vi.useFakeTimers();
+    try {
+      clearMetricsCache();
+      const baseTime = new Date("2026-09-30T10:00:00.000Z");
+      vi.setSystemTime(baseTime);
+
+      const calls0 = mockCollection.mock.calls.length;
+      const first = await getOpsLiveMetrics(false, { kind: "all" });
+      expect(mockCollection).toHaveBeenCalledTimes(calls0 + 2);
+
+      // 같은 스코프 재호출: 캐시 재사용 검증 (cachedAt 동일, Firestore 추가 조회 없음)
+      const second = await getOpsLiveMetrics(false, { kind: "all" });
+      expect(second.cachedAt).toBe(first.cachedAt);
+      expect(mockCollection).toHaveBeenCalledTimes(calls0 + 2);
+
+      // 강제 새로고침(forceRefresh: true): Firestore 재조회
+      const refreshed = await getOpsLiveMetrics(true, { kind: "all" });
+      expect(mockCollection).toHaveBeenCalledTimes(calls0 + 4);
+
+      // 30초(METRICS_CACHE_TTL_MS) 경과 후 같은 호출: 캐시 만료로 재조회
+      vi.advanceTimersByTime(METRICS_CACHE_TTL_MS + 1000);
+      const afterTtl = await getOpsLiveMetrics(false, { kind: "all" });
+      expect(mockCollection).toHaveBeenCalledTimes(calls0 + 6);
+    } finally {
+      vi.useRealTimers();
+    }
+  });
 });
```

---

## 4. `verify` 3회 연속 실행 결과 원문 (Exit Code: 0)

### 1회차 실행 (Exit Code 0)
명령: `npx vitest run server/metrics.test.ts server/adminOpsMetrics.scope.test.ts`
```
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ server/metrics.test.ts (9 tests) 39ms
 ✓ server/adminOpsMetrics.scope.test.ts (5 tests) 9ms

 Test Files  2 passed (2)
      Tests  14 passed (14)
   Start at  14:04:30
   Duration  4.13s (transform 703ms, setup 74ms, collect 2.55s, tests 48ms, environment 0ms, prepare 1.01s)
```

### 2회차 실행 (Exit Code 0)
명령: `npx vitest run server/metrics.test.ts server/adminOpsMetrics.scope.test.ts`
```
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ server/metrics.test.ts (9 tests) 23ms
 ✓ server/adminOpsMetrics.scope.test.ts (5 tests) 9ms

 Test Files  2 passed (2)
      Tests  14 passed (14)
   Start at  14:04:42
   Duration  2.80s (transform 558ms, setup 36ms, collect 2.13s, tests 31ms, environment 0ms, prepare 540ms)
```

### 3회차 실행 (Exit Code 0)
명령: `npx vitest run server/metrics.test.ts server/adminOpsMetrics.scope.test.ts`
```
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ server/metrics.test.ts (9 tests) 22ms
 ✓ server/adminOpsMetrics.scope.test.ts (5 tests) 7ms

 Test Files  2 passed (2)
      Tests  14 passed (14)
   Start at  14:04:53
   Duration  2.46s (transform 497ms, setup 47ms, collect 1.82s, tests 29ms, environment 0ms, prepare 560ms)
```

---

## 5. 결론 및 산출물 상태
- **상태**: 5개 항목 모두 완료 (100% PASS, 3회 연속 검증 통과)
- **미완료 항목**: 없음
- **비고**: 커밋 및 push 미수행 (지침 준수)
