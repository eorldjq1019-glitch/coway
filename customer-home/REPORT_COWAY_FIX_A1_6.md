# COWAY-FIX-A1-6 Implementation & Verification Report

- **Date**: 2026-09-14
- **Intent**: COWAY-FIX-A1-5에서 프로덕션 코드의 목 형상 분기(`typeof ... === 'function'`)를 제거함에 따라 발생한 테스트 2건(`server/crmDispatcher.test.ts`, `server/leadSearch.test.ts`)의 불완전한 목(mock) 정정. 단언 무변경.
- **Risk**: Low
- **Status**: Completed (npm run harness 35/35 Gates PASS, Vitest 6/6 PASS, 200-Line Rule 100% Compliant)

---

## 1. Modified Files (`owns` 대조)

| File Path | Status | Line Count | Rules Compliance |
|---|---|---|---|
| `server/crmDispatcher.test.ts` | Modified | 98 lines | <= 200 lines, TS Strict, Non-null Assertion 0, 단언 무변경 |
| `server/leadSearch.test.ts` | Modified | 162 lines | <= 200 lines, TS Strict, Non-null Assertion 0, 단언 무변경 |
| `REPORT_COWAY_FIX_A1_6.md` | Created | - | Report File |

### 200줄 제한 검증 결과
```text
server/crmDispatcher.test.ts: 98 lines (<= 200)
server/leadSearch.test.ts: 162 lines (<= 200)
```

---

## 2. Key Implementations

### ① `server/crmDispatcher.test.ts` 목 정정
- `consultationDoc(id)` 모의 객체에 `update: vi.fn(async (data: any) => { ... })` 추가 (`set` 구현 유지).
- `crmDispatcher.ts`의 `dispatchNextAvailableAgent`가 `await (docRef as any).update(patch)` 호출 시 `consultationStore`에 상태가 올바르게 병합 반영되어 후속 단언(`expect(saved.assignedToUserId).toBe("agent-free")`)이 완벽히 통과하도록 보장.
- 기존 단언 삭제/약화 0건.

### ② `server/leadSearch.test.ts` 목 정정
- `firestore` 모의 객체에 `batch: () => ({ set: mockSet, update: vi.fn(), delete: vi.fn(), commit: vi.fn(async () => undefined) })` 추가.
  - `bulkUpdate` 실행 시 `batch.set(docRef, patch, { merge: true })`가 `mockSet`을 호출하여 `expect(mockSet).toHaveBeenCalledTimes(3)` 단언이 완벽히 유지 및 통과.
- Test 1의 모의 리드(`lead-1`, `lead-2`)에 호출자(`agent-1`)와 일치하는 `branchId: "branch-A"` 및 `assigneeId: "agent-1"` 추가하여 `checkLeadAccess(ctx.user, lead)` 지점 격리 가드를 통과하도록 정정.
- 기존 단언 삭제/약화 0건.

---

## 3. Raw Vitest Output (`server/crmDispatcher.test.ts`, `server/leadSearch.test.ts`)

```text
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ server/crmDispatcher.test.ts (3 tests) 5ms
stderr | server/leadSearch.test.ts
[rateLimit] Redis 미설정: 인메모리 레이트리밋을 사용합니다.

 ✓ server/leadSearch.test.ts (3 tests) 9ms

 Test Files  2 passed (2)
      Tests  6 passed (6)
   Start at  13:50:43
   Duration  3.47s (transform 1.12s, setup 30ms, collect 3.48s, tests 14ms, environment 0ms, prepare 473ms)
```

---

## 4. Raw Harness Output (`npm run harness`)

```text
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

> rental-home-experience@1.0.0 harness
> node scripts/harness.mjs


============================================================
🛡️  [COWAY PLATFORM] 검증 하네스 (Verification Harness)
============================================================

  ℹ️  줄었으면 baseline을 수동으로 낮추세요: client/src/components/home/1an/MobileProductModelSheet.tsx (153 -> 147), client/src/components/home/ConsultDialog.tsx (182 -> 165), server/db/catalog.ts (183 -> 181), server/db/catalogTypes.ts (205 -> 148), server/db/partnerAnalytics.ts (194 -> 191), server/seedProducts.ts (225 -> 32)
[check-admin-contrast] 스캔 완료: CSS 40개 파일, TSX 172개 파일
[check-admin-contrast] 총 위반 144건 (신규 0건, 베이스라인 65건, 이관 81건, 건너뜀 916건)
[check-locale-script] 8개 로케일 파일, 총 12224개 키 검사 완료 (위반 0건)
📌 1계층: 정적 무결성 & 타입 & 테스트 가드
  ✅ PASS : TypeScript 엄격 컴파일 (tsc --noEmit)
  ✅ PASS : 단위 및 통합 테스트 전건 통과 (vitest run)
  ✅ PASS : 200줄 단일 책임 원칙 준수(래칫)
  ✅ PASS : esbuild 프로덕션 서버 번들링
  ✅ PASS : tRPC 라우터 100% 바인딩
  ✅ PASS : ESM 상대 경로 import .js 확장자 누락 검사
  ✅ PASS : 다국어 사전 키 누락 래칫 검사 (check-i18n)
  ✅ PASS : 상담 컬렉션 리터럴 금지
  ✅ PASS : 공개 프로시저 허용목록
  ✅ PASS : 시크릿 무결성 및 폴백 방지 검사
  ✅ PASS : 의존성 보안 감사 (npm audit high 0건)
  ✅ PASS : 복합 쿼리 Firestore 인덱스 정의 검사 (firestore.indexes.json)
  ✅ PASS : 비용 가드: 비제한 쿼리 방지 (check-unbounded-queries)
  ✅ PASS : 에이전트 친화 정적 셸 검사 (check-static-shell)
  ✅ PASS : 서버/공유 ESM JSON import 속성 검사 (check-json-imports)
  ✅ PASS : 가짜 데이터 및 하드코딩 기본값 방지 검사 (check-fake-fallback)
  ✅ PASS : 월 렌탈료 null 가드 미흡 toLocaleString 호출 방지 검사 (check-null-money)
  ✅ PASS : 환경변수 문서 정합성 검사 (check-env-doc)
  ✅ PASS : Firestore 쓰기 경로 undefined 방지 검사 (check-firestore-undefined)
  ✅ PASS : 화면-API 등급 정합성 검사 (check-rbac-parity)
  ✅ PASS : 가격 계산 경로 하드코딩 금액 차단 (check-hardcoded-money)
  ✅ PASS : 쿼리-인덱스 정합 게이트 (check-index-parity)
  ✅ PASS : 관리자 색 대비 검사 (check-admin-contrast)
  ✅ PASS : 지점 격리 스코프 검증 (check-branch-scope)
  ✅ PASS : 테스트 Firestore 격리 검증 (check-test-isolation)
  ✅ PASS : 로케일 문자셋 검사 (check-locale-script)
  ✅ PASS : 폰트 자체 호스팅 및 무결성 검사 (check-fonts)

📌 2계층: 비즈니스 산식 & 보안 가드
  ✅ PASS : 파트너스 3.3% 원천징수 정밀 산식 (computeReferralPayout)
  ✅ PASS : 4-Tier Stealth RBAC 권한 매트릭스 (trpc.ts)
  ✅ PASS : 무인증 요청 차단 (런타임 tRPC 호출)
  ✅ PASS : PIPA 전화번호 마스킹 (maskPhoneNumber)
  ✅ PASS : 렌탈 견적 산식 (computeRentalQuote)

📌 3계층: 실무 라이프사이클 E2E 시뮬레이터
  ✅ PASS : 시나리오 1: 상담 락 소유권 및 15분 Stale-Lock 타임아웃 검증
  ✅ PASS : 시나리오 2: 30일 추천인 쿠키 귀속 및 커미션 실제 산식 연동
  ✅ PASS : 시나리오 3: 팀장 강제 잠금 해제 및 WORM 감사로그 검증

------------------------------------------------------------
📊  검증 결과: 총 35개 게이트 중 35개 통과 / 0개 실패 (소요 시간: 62.17초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

---

## 5. `git diff --stat` (2 Files)

```text
 customer-home/server/crmDispatcher.test.ts |  4 ++++
 customer-home/server/leadSearch.test.ts    | 10 ++++++++--
 2 files changed, 12 insertions(+), 2 deletions(-)
```

---

## 6. `git diff` (2 Files)

```diff
diff --git a/customer-home/server/crmDispatcher.test.ts b/customer-home/server/crmDispatcher.test.ts
index ccc8c9b..487aecd 100644
--- a/customer-home/server/crmDispatcher.test.ts
+++ b/customer-home/server/crmDispatcher.test.ts
@@ -15,6 +15,10 @@ vi.mock("./db/collections.js", () => ({
       const prev = consultationStore.get(id) || {};
       consultationStore.set(id, { ...prev, ...data });
     },
+    update: vi.fn(async (data: any) => {
+      const prev = consultationStore.get(id) || {};
+      consultationStore.set(id, { ...prev, ...data });
+    }),
   }),
 }));
 
diff --git a/customer-home/server/leadSearch.test.ts b/customer-home/server/leadSearch.test.ts
index 8d58e98..1778baa 100644
--- a/customer-home/server/leadSearch.test.ts
+++ b/customer-home/server/leadSearch.test.ts
@@ -29,6 +29,12 @@ vi.mock("./firebaseToken", async (importOriginal) => {
 
 vi.mock("./_core/firestore.js", () => ({
   firestore: {
+    batch: () => ({
+      set: mockSet,
+      update: vi.fn(),
+      delete: vi.fn(),
+      commit: vi.fn(async () => undefined),
+    }),
     collection: vi.fn((name: string) => {
       if (name === "consultationRequests") {
         return {
@@ -86,11 +92,11 @@ describe("M6: Lead Search, Branch Scope & Bulk Update Security Tests", () => {
       docs: [
         {
           id: "lead-1",
-          data: () => ({ name: "홍길동", phone: "010-1234-5678", leadStage: "new", createdAt: new Date() }),
+          data: () => ({ name: "홍길동", phone: "010-1234-5678", branchId: "branch-A", assigneeId: "agent-1", leadStage: "new", createdAt: new Date() }),
         },
         {
           id: "lead-2",
-          data: () => ({ name: "김철수", phone: "010-9876-5432", leadStage: "new", createdAt: new Date() }),
+          data: () => ({ name: "김철수", phone: "010-9876-5432", branchId: "branch-A", assigneeId: "agent-1", leadStage: "new", createdAt: new Date() }),
         },
       ],
     });
```
