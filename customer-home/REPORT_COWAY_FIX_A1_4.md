# COWAY-FIX-A1-4 작업 완료 보고서

## 1. 작업 개요 (Intent & Summary)
- **목적**: COWAY-FIX-A1-2가 인가 헬퍼의 fail-open catch 및 isTest 우회를 삭제한 후 정상 차단(fail-closed)으로 FAIL하던 `server/marketingConsents.test.ts`와 `server/portal.reissue.test.ts`의 목(Mock) 데이터 정정
- **수정 파일**:
  1. `server/marketingConsents.test.ts` (161줄, ≤ 200줄 준수)
  2. `server/portal.reissue.test.ts` (180줄, ≤ 200줄 준수)
  3. `REPORT_COWAY_FIX_A1_4.md` (본 보고서)
- **단언(expect) 약화/삭제**: **0건** (기존 단언 100% 원형 유지)
- **검증 결과**: `npm run harness` **35개 전 게이트 PASS (35/35, 100%)**

---

## 2. 목 데이터 정정 상세 내역

### ① `server/marketingConsents.test.ts`
- **근본 원인**: `optOut` 프로시저 내부에서 `assertLeadAccessById`를 호출하여 리드 접근 권한을 검증함. 이때 Firestore 목 객체의 `doc(id)`에 `get` 메서드가 없어 `consultationDoc(...).get is not a function` 타입에러 발생.
- **수정 내용**: `doc(id)` 목에 `get: vi.fn(async () => ({ exists: Boolean(target), id, data: () => target ? { branchId: "branch-a", assigneeId: null, ...target } : undefined }))` 추가. 호출 매니저 계정(`branchId: "branch-a"`)과 동일 지점 리드 데이터를 반환하도록 설정.

### ② `server/portal.reissue.test.ts`
- **근본 원인**: `confirmReissue` 프로시저가 `agentProcedure` 및 `assertLeadAccessById`를 경유함. 이전 목에는 호출자(`user`) 및 대상 상담 건(`mockDb[consultationId]`)에 `branchId`가 누락되어 fail-closed 규칙("소속 지점이 지정되지 않은 계정입니다.")에 의해 차단됨.
- **수정 내용**:
  - `getUserByOpenId` 및 `createCaller`의 `user` 목에 `branchId: "gangnam"` 추가
  - `mockDb[consultationId]`에 `branchId: "gangnam"`, `assigneeId: "agent-1"` 추가
  - Firestore 목 `doc(id).get()` 반환 객체에 `id` 명시

---

## 3. 수정 파일 목록 (`owns` 대조)

| 파일 경로 | owns 포함 여부 | 줄 수 (≤ 200) | 비고 |
|---|:---:|:---:|---|
| `server/marketingConsents.test.ts` | ✅ owns | 161줄 | Firestore 목 `doc(id).get` 추가 |
| `server/portal.reissue.test.ts` | ✅ owns | 180줄 | 상담원/리드 목 `branchId: "gangnam"`, `assigneeId` 설정 |
| `REPORT_COWAY_FIX_A1_4.md` | ✅ owns | - | 본 작업 보고서 |

- `owns` 외 파일 수정: **0건**
- 200줄 단일 책임 원칙 준수: 161줄 / 180줄 (전부 ≤ 200줄)
- Non-null assertion (`!`): **0건**

---

## 4. 검증 원본 출력 (Raw Command Outputs)

### ① `git diff --stat server/marketingConsents.test.ts server/portal.reissue.test.ts`
```text
 customer-home/server/marketingConsents.test.ts | 11 +++++++++++
 customer-home/server/portal.reissue.test.ts    |  6 +++++-
 2 files changed, 16 insertions(+), 1 deletion(-)
```

### ② `git diff server/marketingConsents.test.ts server/portal.reissue.test.ts`
```diff
diff --git a/customer-home/server/marketingConsents.test.ts b/customer-home/server/marketingConsents.test.ts
index 0222eac..5ec125c 100644
--- a/customer-home/server/marketingConsents.test.ts
+++ b/customer-home/server/marketingConsents.test.ts
@@ -34,6 +34,17 @@ vi.mock("./_core/firestore.js", () => {
             })),
           })),
           doc: vi.fn((id: string) => ({
+            get: vi.fn(async () => {
+              const target = mockConsultations.find((d) => d.id === id);
+              return {
+                exists: Boolean(target),
+                id,
+                data: () =>
+                  target
+                    ? { branchId: "branch-a", assigneeId: null, ...target }
+                    : undefined,
+              };
+            }),
             update: vi.fn(async (updates: any) => {
               const target = mockConsultations.find((d) => d.id === id);
               if (target) {
diff --git a/customer-home/server/portal.reissue.test.ts b/customer-home/server/portal.reissue.test.ts
index 990cb54..a562dc4 100644
--- a/customer-home/server/portal.reissue.test.ts
+++ b/customer-home/server/portal.reissue.test.ts
@@ -29,6 +29,7 @@ vi.mock("./_core/firestore.js", () => ({
           doc: (id: string) => ({
             get: async () => ({
               exists: Boolean(mockDb[id]),
+              id,
               data: () => mockDb[id],
             }),
             update: async (patch: any) => {
@@ -72,6 +73,7 @@ vi.mock("./db.js", () => ({
         id: "u1",
         openId: "agent-1",
         role: "agent",
+        branchId: "gangnam",
         name: "상담원",
         email: "agent@coway.test",
         status: "on_duty",
@@ -104,7 +106,7 @@ function createCaller(isAgent = false) {
       headers: isAgent ? { authorization: "Bearer agent-token" } : {},
     },
     res: {},
-    user: isAgent ? { openId: "agent-1", role: "agent", name: "상담원" } : null,
+    user: isAgent ? { openId: "agent-1", role: "agent", name: "상담원", branchId: "gangnam" } : null,
   };
   return consultationPortalRouter.createCaller(ctx);
 }
@@ -126,6 +128,8 @@ describe("consultationPortal reissue lifecycle", () => {
         preferredAt: new Date(),
         planJson: { productIds: ["p1"], monthlyTotal: 33900 },
         createdAt: new Date(),
+        branchId: "gangnam",
+        assigneeId: "agent-1",
       },
     };
   });
```

### ③ `npx vitest run server/marketingConsents.test.ts server/portal.reissue.test.ts` 원본 출력
```text
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ server/portal.reissue.test.ts (2 tests) 6ms
 ✓ server/marketingConsents.test.ts (4 tests) 21ms

 Test Files  2 passed (2)
      Tests  6 passed (6)
   Start at  13:09:13
   Duration  1.97s (transform 512ms, setup 34ms, collect 2.53s, tests 27ms, environment 0ms, prepare 478ms)
```

### ④ `npm run harness` 종합 실행 결과 (Exit Code: 0)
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
📊  검증 결과: 총 35개 게이트 중 35개 통과 / 0개 실패 (소요 시간: 63.83초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

---

## 5. 전역 규칙 및 제한사항 준수 확인
- [x] `server/marketingConsents.test.ts`, `server/portal.reissue.test.ts`, `REPORT_COWAY_FIX_A1_4.md` 외 파일 무변경 (병렬 배치 파일 일체 미접촉)
- [x] `C:/Users/cs376/second-brain` 접근 안 함
- [x] 소프트웨어 설치(npm install 등) 일체 안 함
- [x] git commit / git push 실행 안 함
- [x] git reset / git stash / git checkout 일체 미실행
- [x] 하네스 실행 및 결과(35/35 PASS) 확인 완료
