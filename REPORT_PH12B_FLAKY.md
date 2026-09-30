# REPORT — PH12b Flaky Test Timeout Stabilization

## 1. 개요
- 작업 목적: 고부하 병렬 환경에서 타임아웃 임계치에 걸쳐 간헐적으로 실패하던 테스트 4개 파일의 제한 시간 명시 및 안정화.
- 대상 파일 (단언 및 mock 변경 0건, 타임아웃 인자만 외과적 추가):
  1. `customer-home/server/auditCoverage.test.ts` (it 1번 30s)
  2. `customer-home/server/intake.hqTransfer.test.ts` (it (g)번 30s)
  3. `customer-home/client/src/components/admin/MfaRecoveryPanel.test.tsx` (beforeAll 60s)
  4. `customer-home/client/src/components/admin/ClientErrorsPanel.test.tsx` (waitFor 2곳 5s, it 2곳 15s)

---

## 2. Git Diff Stat

```
 .../client/src/components/admin/ClientErrorsPanel.test.tsx        | 8 ++++----
 .../client/src/components/admin/MfaRecoveryPanel.test.tsx         | 2 +-
 customer-home/server/auditCoverage.test.ts                        | 2 +-
 customer-home/server/intake.hqTransfer.test.ts                    | 2 +-
 4 files changed, 7 insertions(+), 7 deletions(-)
```

### Git Diff 세부

```diff
diff --git a/customer-home/client/src/components/admin/ClientErrorsPanel.test.tsx b/customer-home/client/src/components/admin/ClientErrorsPanel.test.tsx
index fccf295..9830967 100644
--- a/customer-home/client/src/components/admin/ClientErrorsPanel.test.tsx
+++ b/customer-home/client/src/components/admin/ClientErrorsPanel.test.tsx
@@ -85,7 +85,7 @@ describe("ClientErrorsPanel Component", () => {
 
     await waitFor(() => {
       expect(screen.getByText("42")).toBeDefined();
-    });
+    }, { timeout: 5000 });
 
     expect(screen.getByText("Unhandled promise rejection in checkout")).toBeDefined();
     expect(screen.getByText("35")).toBeDefined();
@@ -97,7 +97,7 @@ describe("ClientErrorsPanel Component", () => {
     // 알림 이력 표 렌더링 검증
     expect(screen.getByText("clientErrors.alertHistoryTitle")).toBeDefined();
     expect(screen.getByText("scale.errors_warn")).toBeDefined();
-  });
+  }, 15_000);
 
   it("handles 403 access denied gracefully", async () => {
     vi.stubGlobal(
@@ -112,6 +112,6 @@ describe("ClientErrorsPanel Component", () => {
 
     await waitFor(() => {
       expect(screen.getByText("clientErrors.accessDenied")).toBeDefined();
-    });
-  });
+    }, { timeout: 5000 });
+  }, 15_000);
 });
diff --git a/customer-home/client/src/components/admin/MfaRecoveryPanel.test.tsx b/customer-home/client/src/components/admin/MfaRecoveryPanel.test.tsx
index d2e4669..b11af5a 100644
--- a/customer-home/client/src/components/admin/MfaRecoveryPanel.test.tsx
+++ b/customer-home/client/src/components/admin/MfaRecoveryPanel.test.tsx
@@ -47,7 +47,7 @@ beforeAll(async () => {
   cleanup = rtl.cleanup;
   const mod = await import("./MfaRecoveryPanel");
   MfaRecoveryPanel = mod.MfaRecoveryPanel;
-});
+}, 60_000);
 
 afterEach(() => {
   cleanup?.();
diff --git a/customer-home/server/auditCoverage.test.ts b/customer-home/server/auditCoverage.test.ts
index 1ac676e..fe4ad2b 100644
--- a/customer-home/server/auditCoverage.test.ts
+++ b/customer-home/server/auditCoverage.test.ts
@@ -113,7 +113,7 @@ describe("M34d: Audit Log Coverage & MFA Enforcement", () => {
 
     // 최소 5개 감사로그 호출 검증
     expect(mockAuditLogs.length).toBeGreaterThanOrEqual(5);
-  });
+  }, 30_000);
 
   it("2. Verifies all router files with mutations either implement createAuditLog or are on the customer action whitelist", () => {
     const files = fs.readdirSync(routersDir).filter((f) => f.endsWith(".ts"));
diff --git a/customer-home/server/intake.hqTransfer.test.ts b/customer-home/server/intake.hqTransfer.test.ts
index 91b54c1..868721e 100644
--- a/customer-home/server/intake.hqTransfer.test.ts
+++ b/customer-home/server/intake.hqTransfer.test.ts
@@ -184,5 +184,5 @@ describe("HOTFIX13-D: Sensitive Envelope Lifecycle, Retention & Skip Tests", ()
     expect(mockStore["sensitiveEnvelopes"]["cons-20"].expiresAt).toBeUndefined();
     expect(mockStore["sensitiveEnvelopes"]["cons-61"]).toBeUndefined();
     expect(mockStore["sensitiveEnvelopes"]["cons-unsub"]).toBeUndefined();
-  });
+  }, 30_000);
 });
```

---

## 3. Verify 명령 3회 연속 실행 결과 (원문)

명령어:
`npx vitest run server/auditCoverage.test.ts server/intake.hqTransfer.test.ts client/src/components/admin/MfaRecoveryPanel.test.tsx client/src/components/admin/ClientErrorsPanel.test.tsx`

### 1회차 실행 (Exit Code 0)
```
 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

stderr | server/intake.hqTransfer.test.ts
[rateLimit] Redis 미설정: 인메모리 레이트리밋을 사용합니다.

stderr | server/auditCoverage.test.ts > M34d: Audit Log Coverage & MFA Enforcement > 1. Verifies 5 key mutation procedures behaviorally invoke createAuditLog spy when executed
[rateLimit] Redis 미설정: 인메모리 레이트리밋을 사용합니다.

stderr | server/auditCoverage.test.ts > M34d: Audit Log Coverage & MFA Enforcement > 3. Verifies MFA_ENFORCE cannot be set to 'false' in production mode
[ENV WARN] Optional environment variables missing:
- R2_ACCOUNT_ID is not configured (R2 storage optional).
- R2_ACCESS_KEY_ID is not configured (R2 storage optional).
- R2_SECRET_ACCESS_KEY is not configured (R2 storage optional).
- R2_PUBLIC_URL is not configured (R2 storage optional).
- OAUTH_SERVER_URL is not configured (legacy OAuth optional).

 ✓ server/auditCoverage.test.ts (3 tests) 7076ms
   ✓ M34d: Audit Log Coverage & MFA Enforcement > 1. Verifies 5 key mutation procedures behaviorally invoke createAuditLog spy when executed 7021ms
 ✓ client/src/components/admin/MfaRecoveryPanel.test.tsx (6 tests) 2006ms
stderr | server/intake.hqTransfer.test.ts > HOTFIX13-D: Sensitive Envelope Lifecycle, Retention & Skip Tests > (f) getSensitiveRetentionDays 실패 시 파기 건너뜀 (null 반환 -> 배치 skip + 미파기)
[ServerError] Error: Config read error
    at getDoc (C:\Users\cs376\안티그래비티\코웨이\customer-home\server\intake.hqTransfer.test.ts:4:71)
    at Object.<anonymous> (C:\Users\cs376\안티그래비티\코웨이\customer-home\server\intake.hqTransfer.test.ts:17:58)
    at Object.mockCall (file:///C:/Users/cs376/%EC%95%88%ED%8B%B0%EA%B7%B8%EB%9E%98%EB%B9%84%ED%8B%B0/%EC%BD%94%EC%9B%A8%EC%9D%B4/customer-home/node_modules/@vitest/spy/dist/index.js:61:17)
    at Object.spy (file:///C:/Users/cs376/%EC%95%88%ED%8B%B0%EA%B7%B8%EB%9E%98%EB%B9%84%ED%8B%B0/%EC%BD%94%EC%9B%A8%EC%9D%B4/customer-home/node_modules/tinyspy/dist/index.js:45:80)
    at getSensitiveRetentionDays (C:\Users\cs376\안티그래비티\코웨이\customer-home\server\db\sensitiveEnvelopes.ts:59:79)
    at Module.purgeTransferredEnvelopes (C:\Users\cs376\안티그래비티\코웨이\customer-home\server\db\sensitiveEnvelopes.ts:69:54)
    at C:\Users\cs376\안티그래비티\코웨이\customer-home\server\intake.hqTransfer.test.ts:151:26
    at file:///C:/Users/cs376/%EC%95%88%ED%8B%B0%EA%B7%B8%EB%9E%98%EB%B9%84%ED%8B%B0/%EC%BD%94%EC%9B%A8%EC%9D%B4/customer-home/node_modules/@vitest/runner/dist/index.js:146:14
    at file:///C:/Users/cs376/%EC%95%88%ED%8B%B0%EA%B7%B8%EB%9E%98%EB%B9%84%ED%8B%B0/%EC%BD%94%EC%9B%A8%EC%9D%B4/customer-home/node_modules/@vitest/runner/dist/index.js:533:11
    at runWithTimeout (file:///C:/Users/cs376/%EC%95%88%ED%8B%B0%EA%B7%B8%EB%9E%98%EB%B9%84%ED%8B%B0/%EC%BD%94%EC%9B%A8%EC%9D%B4/customer-home/node_modules/@vitest/runner/dist/index.js:39:7) { stage: 'sensitiveEnvelopes.getSensitiveRetentionDays' }
[sensitiveEnvelopes] Failed to retrieve sensitive retention days, skipping purge

 ✓ client/src/components/admin/ClientErrorsPanel.test.tsx (2 tests) 455ms
   ✓ ClientErrorsPanel Component > renders loading and then populates client errors statistics and reset info 378ms
 ✓ server/intake.hqTransfer.test.ts (7 tests) 1483ms
   ✓ HOTFIX13-D: Sensitive Envelope Lifecycle, Retention & Skip Tests > (g) 접수 완료 20일 된 봉투는 nightly 전체 체인(cronRoutes) 후 잔존, 접수 완료 61일은 파기, 미접수 31일은 파기 1425ms

 Test Files  4 passed (4)
      Tests  18 passed (18)
   Start at  11:54:34
   Duration  11.24s (transform 3.88s, setup 462ms, collect 15.85s, tests 11.02s, environment 6.86s, prepare 1.79s)
```

### 2회차 실행 (Exit Code 0)
```
 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

stderr | server/intake.hqTransfer.test.ts
[rateLimit] Redis 미설정: 인메모리 레이트리밋을 사용합니다.

stderr | server/auditCoverage.test.ts > M34d: Audit Log Coverage & MFA Enforcement > 1. Verifies 5 key mutation procedures behaviorally invoke createAuditLog spy when executed
[rateLimit] Redis 미설정: 인메모리 레이트리밋을 사용합니다.

stderr | server/auditCoverage.test.ts > M34d: Audit Log Coverage & MFA Enforcement > 3. Verifies MFA_ENFORCE cannot be set to 'false' in production mode
[ENV WARN] Optional environment variables missing:
- R2_ACCOUNT_ID is not configured (R2 storage optional).
- R2_ACCESS_KEY_ID is not configured (R2 storage optional).
- R2_SECRET_ACCESS_KEY is not configured (R2 storage optional).
- R2_PUBLIC_URL is not configured (R2 storage optional).
- OAUTH_SERVER_URL is not configured (legacy OAuth optional).

 ✓ server/auditCoverage.test.ts (3 tests) 2353ms
   ✓ M34d: Audit Log Coverage & MFA Enforcement > 1. Verifies 5 key mutation procedures behaviorally invoke createAuditLog spy when executed 2324ms
 ✓ client/src/components/admin/MfaRecoveryPanel.test.tsx (6 tests) 896ms
 ✓ client/src/components/admin/ClientErrorsPanel.test.tsx (2 tests) 310ms
stderr | server/intake.hqTransfer.test.ts > HOTFIX13-D: Sensitive Envelope Lifecycle, Retention & Skip Tests > (f) getSensitiveRetentionDays 실패 시 파기 건너뜀 (null 반환 -> 배치 skip + 미파기)
[ServerError] Error: Config read error
    at getDoc (C:\Users\cs376\안티그래비티\코웨이\customer-home\server\intake.hqTransfer.test.ts:4:71)
    at Object.<anonymous> (C:\Users\cs376\안티그래비티\코웨이\customer-home\server\intake.hqTransfer.test.ts:17:58)
    at Object.mockCall (file:///C:/Users/cs376/%EC%95%88%ED%8B%B0%EA%B7%B8%EB%9E%98%EB%B9%84%ED%8B%B0/%EC%BD%94%EC%9B%A8%EC%9D%B4/customer-home/node_modules/@vitest/spy/dist/index.js:61:17)
    at Object.spy (file:///C:/Users/cs376/%EC%95%88%ED%8B%B0%EA%B7%B8%EB%9E%98%EB%B9%84%ED%8B%B0/%EC%BD%94%EC%9B%A8%EC%9D%B4/customer-home/node_modules/tinyspy/dist/index.js:45:80)
    at getSensitiveRetentionDays (C:\Users\cs376\안티그래비티\코웨이\customer-home\server\db\sensitiveEnvelopes.ts:59:79)
    at Module.purgeTransferredEnvelopes (C:\Users\cs376\안티그래비티\코웨이\customer-home\server\db\sensitiveEnvelopes.ts:69:54)
    at C:\Users\cs376\안티그래비티\코웨이\customer-home\server\intake.hqTransfer.test.ts:151:26
    at file:///C:/Users/cs376/%EC%95%88%ED%8B%B0%EA%B7%B8%EB%9E%98%EB%B9%84%ED%8B%B0/%EC%BD%94%EC%9B%A8%EC%9D%B4/customer-home/node_modules/@vitest/runner/dist/index.js:146:14
    at file:///C:/Users/cs376/%EC%95%88%ED%8B%B0%EA%B7%B8%EB%9E%98%EB%B9%84%ED%8B%B0/%EC%BD%94%EC%9B%A8%EC%9D%B4/customer-home/node_modules/@vitest/runner/dist/index.js:533:11
    at runWithTimeout (file:///C:/Users/cs376/%EC%95%88%ED%8B%B0%EA%B7%B8%EB%9E%98%EB%B9%84%ED%8B%B0/%EC%BD%94%EC%9B%A8%EC%9D%B4/customer-home/node_modules/@vitest/runner/dist/index.js:39:7) { stage: 'sensitiveEnvelopes.getSensitiveRetentionDays' }
[sensitiveEnvelopes] Failed to retrieve sensitive retention days, skipping purge

 ✓ server/intake.hqTransfer.test.ts (7 tests) 995ms
   ✓ HOTFIX13-D: Sensitive Envelope Lifecycle, Retention & Skip Tests > (g) 접수 완료 20일 된 봉투는 nightly 전체 체인(cronRoutes) 후 잔존, 접수 완료 61일은 파기, 미접수 31일은 파기 935ms

 Test Files  4 passed (4)
      Tests  18 passed (18)
   Start at  11:55:16
   Duration  4.50s (transform 1.25s, setup 63ms, collect 5.52s, tests 4.55s, environment 2.06s, prepare 977ms)
```

### 3회차 실행 (Exit Code 0)
```
 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

stderr | server/intake.hqTransfer.test.ts
[rateLimit] Redis 미설정: 인메모리 레이트리밋을 사용합니다.

stderr | server/auditCoverage.test.ts > M34d: Audit Log Coverage & MFA Enforcement > 1. Verifies 5 key mutation procedures behaviorally invoke createAuditLog spy when executed
[rateLimit] Redis 미설정: 인메모리 레이트리밋을 사용합니다.

stderr | server/auditCoverage.test.ts > M34d: Audit Log Coverage & MFA Enforcement > 3. Verifies MFA_ENFORCE cannot be set to 'false' in production mode
[ENV WARN] Optional environment variables missing:
- R2_ACCOUNT_ID is not configured (R2 storage optional).
- R2_ACCESS_KEY_ID is not configured (R2 storage optional).
- R2_SECRET_ACCESS_KEY is not configured (R2 storage optional).
- R2_PUBLIC_URL is not configured (R2 storage optional).
- OAUTH_SERVER_URL is not configured (legacy OAuth optional).

 ✓ server/auditCoverage.test.ts (3 tests) 1780ms
   ✓ M34d: Audit Log Coverage & MFA Enforcement > 1. Verifies 5 key mutation procedures behaviorally invoke createAuditLog spy when executed 1762ms
 ✓ client/src/components/admin/MfaRecoveryPanel.test.tsx (6 tests) 674ms
 ✓ client/src/components/admin/ClientErrorsPanel.test.tsx (2 tests) 219ms
stderr | server/intake.hqTransfer.test.ts > HOTFIX13-D: Sensitive Envelope Lifecycle, Retention & Skip Tests > (f) getSensitiveRetentionDays 실패 시 파기 건너뜀 (null 반환 -> 배치 skip + 미파기)
[ServerError] Error: Config read error
    at getDoc (C:\Users\cs376\안티그래비티\코웨이\customer-home\server\intake.hqTransfer.test.ts:4:71)
    at Object.<anonymous> (C:\Users\cs376\안티그래비티\코웨이\customer-home\server\intake.hqTransfer.test.ts:17:58)
    at Object.mockCall (file:///C:/Users/cs376/%EC%95%88%ED%8B%B0%EA%B7%B8%EB%9E%98%EB%B9%84%ED%8B%B0/%EC%BD%94%EC%9B%A8%EC%9D%B4/customer-home/node_modules/@vitest/spy/dist/index.js:61:17)
    at Object.spy (file:///C:/Users/cs376/%EC%95%88%ED%8B%B0%EA%B7%B8%EB%9E%98%EB%B9%84%ED%8B%B0/%EC%BD%94%EC%9B%A8%EC%9D%B4/customer-home/node_modules/tinyspy/dist/index.js:45:80)
    at getSensitiveRetentionDays (C:\Users\cs376\안티그래비티\코웨이\customer-home\server\db\sensitiveEnvelopes.ts:59:79)
    at Module.purgeTransferredEnvelopes (C:\Users\cs376\안티그래비티\코웨이\customer-home\server\db\sensitiveEnvelopes.ts:69:54)
    at C:\Users\cs376\안티그래비티\코웨이\customer-home\server\intake.hqTransfer.test.ts:151:26
    at file:///C:/Users/cs376/%EC%95%88%ED%8B%B0%EA%B7%B8%EB%9E%98%EB%B9%84%ED%8B%B0/%EC%BD%94%EC%9B%A8%EC%9D%B4/customer-home/node_modules/@vitest/runner/dist/index.js:146:14
    at file:///C:/Users/cs376/%EC%95%88%ED%8B%B0%EA%B7%B8%EB%9E%98%EB%B9%84%ED%8B%B0/%EC%BD%94%EC%9B%A8%EC%9D%B4/customer-home/node_modules/@vitest/runner/dist/index.js:533:11
    at runWithTimeout (file:///C:/Users/cs376/%EC%95%88%ED%8B%B0%EA%B7%B8%EB%9E%98%EB%B9%84%ED%8B%B0/%EC%BD%94%EC%9B%A8%EC%9D%B4/customer-home/node_modules/@vitest/runner/dist/index.js:39:7) { stage: 'sensitiveEnvelopes.getSensitiveRetentionDays' }
[sensitiveEnvelopes] Failed to retrieve sensitive retention days, skipping purge

 ✓ server/intake.hqTransfer.test.ts (7 tests) 939ms
   ✓ HOTFIX13-D: Sensitive Envelope Lifecycle, Retention & Skip Tests > (g) 접수 완료 20일 된 봉투는 nightly 전체 체인(cronRoutes) 후 잔존, 접수 완료 61일은 파기, 미접수 31일은 파기 896ms

 Test Files  4 passed (4)
      Tests  18 passed (18)
   Start at  11:55:28
   Duration  3.77s (transform 994ms, setup 60ms, collect 4.20s, tests 3.61s, environment 1.53s, prepare 1.03s)
```
