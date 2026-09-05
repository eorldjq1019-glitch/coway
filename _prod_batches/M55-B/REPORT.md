# M55-B 배치 스케줄 정합 보고서

## 1. 개요
- **목적**: 72시간 고객 미확인 대리접수 자동 파기(`expire-agent-pending`) 및 일별 지표 집계(`aggregate-daily`)를 nightly 크론에 정식 등록하여 자동화 누락을 원천 차단하고, 매일 가짜 성공(return 0)을 기록하던 `filter-delivery` 스텁 및 미사용 디스패처 코드를 완전 삭제.
- **수행 내역**:
  1. **nightly 크론 파이프라인 정합 (`server/_core/cronRoutes.ts`)**:
     - nightly 단계 순서 정합:
       1) `retention-purge`
       2) `purge-envelopes`
       3) `expire-agent-pending` (72h 미확인 에이전트 접수 건 만료 및 PII 마스킹)
       4) `aggregate-daily` (지점별 일일 통계 지표 산출)
       5) `run-publications`
       6) `retry-sync`
     - 단계별 메트릭 `{step, ok, count, ms}` 반환 보장 (`expiredCount` 연동).
  2. **가짜 스텁 및 미사용 코드 삭제**:
     - `cronRoutes.ts` 내 `filter delivery check` 주석 및 `/api/cron/filter-delivery` 엔드포인트 삭제.
     - import 0건의 불필요한 스텁 `customer-home/server/services/filterAutoDeliveryDispatcher.ts` 완전 삭제 (`git rm`).
  3. **테스트 보강 (`server/cronRoutes.test.ts`)**:
     - nightly 6단계 순서 검증 및 `expireUnconfirmedAgentIntakes`, `runDailyAggregation` 호출 스파이 검증.
     - 한 단계 실패 시에도 후속 단계 계속 실행(Resilience) 보장 검증.

---

## 2. 신규 테스트 되돌림 실패 검증 (Actual Reverted Diff Hunk & Failing Output)

### `server/cronRoutes.test.ts` (nightly 내 `expire-agent-pending` 단계 검증)
#### Reverted Diff Hunk (`cronRoutes.ts`에서 expire-agent-pending 단계 주석 처리 시):
```diff
diff --git a/customer-home/server/_core/cronRoutes.ts b/customer-home/server/_core/cronRoutes.ts
--- a/customer-home/server/_core/cronRoutes.ts
+++ b/customer-home/server/_core/cronRoutes.ts
@@ -98,4 +98,4 @@
     await runStep("purge-envelopes", () => cleanupStaleSensitiveEnvelopes());
-    await runStep("expire-agent-pending", async () => {
-      const { expireUnconfirmedAgentIntakes } = await import("../db/agentIntake.js");
-      return await expireUnconfirmedAgentIntakes();
-    });
+    /* await runStep("expire-agent-pending", async () => {
+      const { expireUnconfirmedAgentIntakes } = await import("../db/agentIntake.js");
+      return await expireUnconfirmedAgentIntakes();
+    }); */
     await runStep("aggregate-daily", () => runDailyAggregation());
```

#### Failing Output:
```text
 FAIL  server/cronRoutes.test.ts > cronRoutes and vercelConfig tests > 3. nightly 6단계 순서 및 결과 배열 정상 반환 (expire-agent-pending 포함)
AssertionError: expected [ …(5) ] to have a length of 6 but got 5

- Expected
+ Received

- 6
+ 5

 ❯ server/cronRoutes.test.ts:110:24
    108|     expect(body.ok).toBe(true);
    109|     expect(Array.isArray(body.steps)).toBe(true);
    110|     expect(body.steps).toHaveLength(6);
       |                        ^
    111| 
    112|     const stepNames = body.steps.map((s: any) => s.step);
```

---

## 3. 검증 결과
- `node scripts/check-artifacts.mjs M55-B`: PASS
- `npm run check` (`tsc --noEmit`): PASS (0 Errors)
- `npm test`: PASS (173 passed | 688 tests passed)
- `npm run harness`: PASS (22개 게이트 전건 통과 / 0개 실패)
