# REPORT_COWAY_LEFTOVER_BC_TESTS

## 1. 수정한 파일 목록 (`owns` 대조)

| 파일 경로 | 수정 내용 | 소유권 (`owns`) | 줄 수 |
|---|---|---|---|
| `server/moduleSurface.test.ts` | `expectedKeys` 알파벳 정렬 위치에 `"isServerSecretKey"` 추가 | 일치 | 147줄 (≤200) |
| `server/pricingBulk.test.ts` | `:145` 구 오류 메시지 정정 및 2-b 요금 검증 변형 `it` 블록 신설 | 일치 | 226줄 |
| `PROGRESS_BC_TESTS.md` | 항목 1~2 체크박스 완료 및 붉음/초록 원문 기록 | 일치 | 10줄 |
| `REPORT_COWAY_LEFTOVER_BC_TESTS.md` | 본 결과 보고서 | 일치 | - |

*`owns` 외 파일 수정: 0건. 프로덕션 코드 수정: 0건.*

---

## 2. 항목 1: `server/moduleSurface.test.ts`

### 검증 명령
```bash
npx vitest run server/moduleSurface.test.ts
```

### 실패 출력 원문 (초기 붉음)
```
 FAIL  server/moduleSurface.test.ts > M32: db.ts 모듈 서피스 무결성 검증 (moduleSurface.test.ts) > 5. admin.ts 런타임 export 키 전수 일치 확인 (M33e 분리 전/후 무결성)
AssertionError: expected [ 'addScheduledPublicationRun', …(30) ] to deeply equal [ 'addScheduledPublicationRun', …(29) ]

- Expected
+ Received

  Array [
    "addScheduledPublicationRun",
    "bumpSessionVersion",
    "countUserActivity",
    "createAuditLog",
    "createOperationNote",
    "createOperatorNotification",
    "createPublicationVersion",
    "createScheduledPublication",
    "getScheduledPublicationByTaskUid",
    "getSystemConfig",
    "getUserByOpenId",
+   "isServerSecretKey",
    "listAllSystemConfigs",
...
```

### 수정 내용
`expectedKeys` 배열의 정렬 위치(`"getUserByOpenId"` 와 `"listAllSystemConfigs"` 사이)에 `"isServerSecretKey"` 를 추가하였습니다.

### 성공 출력 원문 (초록)
```
 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ server/moduleSurface.test.ts (8 tests) 7ms

 Test Files  1 passed (1)
      Tests  8 passed (8)
   Start at  06:58:52
   Duration  2.05s (transform 359ms, setup 16ms, collect 1.23s, tests 7ms, environment 0ms, prepare 181ms)
```

---

## 3. 항목 2: `server/pricingBulk.test.ts`

### 검증 명령
```bash
npx vitest run server/pricingBulk.test.ts
```

### 실패 출력 원문 (초기 붉음)
```
 FAIL  server/pricingBulk.test.ts > M18: 가격 운영 고도화 검증 (pricingBulk.test.ts) > 2. 오류 행 거부: 존재하지 않는 제품, 잘못된 채널, 음수 요금은 거부된다
AssertionError: expected '렌탈료는 0~99,999,999 원화 정수여야 합니다 (지수·소수 …' to contain '렌탈료는 0보다 큰 숫자'

Expected: "렌탈료는 0보다 큰 숫자"
Received: "렌탈료는 0~99,999,999 원화 정수여야 합니다 (지수·소수 불가): -5000"

 ❯ server/pricingBulk.test.ts:145:39
    143|     expect(res.invalidRows[0].reason).toContain("존재하지 않는 제품");
    144|     expect(res.invalidRows[1].reason).toContain("유효하지 않은 채널");
    145|     expect(res.invalidRows[2].reason).toContain("렌탈료는 0보다 큰 숫…
```

### 수정 내용
1. `:145` 단언 `toContain("렌탈료는 0보다 큰 숫자")` → `toContain("렌탈료는 0~99,999,999 원화 정수여야 합니다")` 로 교체 (2번 `it` 의 CSV 및 인덱스/길이 단언 무변경 보존).
2. 2번 `it` 바로 뒤에 새 테스트 **"2-b. 요금 검증 변형: 정수·지수·소수·상한·0원"** 추가:
   - 요금 열이 `abc`, `1e5`, `12.5`, `100000000`, `0` 인 5행 CSV 생성.
   - `invalidRows.length === 4` 단언.
   - `abc`, `1e5`, `12.5` 행의 `reason`에 `"렌탈료는 0~99,999,999 원화 정수여야 합니다"` 포함 검증 (:108 메시지).
   - `100000000` 행의 `reason`에 `"렌탈료는 0~99,999,999 범위 내 정수여야 합니다"` 포함 검증 (:113 메시지).
   - `res.validCount === 1` 검증 및 `0` 행 반영 시 `monthlyFee === 0` 저장 무결성 단언.

### 성공 출력 원문 (초록)
```
 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ server/pricingBulk.test.ts (6 tests) 8ms

 Test Files  1 passed (1)
      Tests  6 passed (6)
   Start at  06:59:27
   Duration  1.43s (transform 100ms, setup 17ms, collect 677ms, tests 8ms, environment 0ms, prepare 178ms)
```

---

## 4. 연관 테스트 일괄 검증

### 검증 명령
```bash
npx vitest run server/moduleSurface.test.ts server/pricingBulk.test.ts server/productPricingSchema.test.ts server/pricing.validation.test.ts server/routers/systemConfig.test.ts server/routers/systemConfigs.test.ts
```

### 출력 원문 (전건 PASS, pricingBulk 6 tests)
```
 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ server/productPricingSchema.test.ts (7 tests) 11ms
 ✓ server/pricingBulk.test.ts (6 tests) 12ms
 ✓ server/moduleSurface.test.ts (8 tests) 9ms
 ✓ server/routers/systemConfigs.test.ts (3 tests) 6ms
 ✓ server/routers/systemConfig.test.ts (7 tests) 14ms
 ✓ server/pricing.validation.test.ts (3 tests) 12ms

 Test Files  6 passed (6)
      Tests  34 passed (34)
   Start at  06:59:45
   Duration  3.13s (transform 1.20s, setup 109ms, collect 8.77s, tests 64ms, environment 2ms, prepare 2.03s)
```

---

## 5. 하네스 및 전체 검증

### 1) TypeScript Strict Check (`npm run check`)
```
> rental-home-experience@1.0.0 check
> tsc --noEmit
(Exit Code 0, 0 Errors)
```

### 2) 검증 하네스 (`verify: npm run harness`)
```
============================================================
🛡️  [COWAY PLATFORM] 검증 하네스 (Verification Harness)
============================================================

  ℹ️  줄었으면 baseline을 수동으로 낮추세요: client/src/components/home/1an/MobileProductModelSheet.tsx (153 -> 147), client/src/components/home/ConsultDialog.tsx (182 -> 165), server/db/catalog.ts (183 -> 181), server/db/catalogTypes.ts (205 -> 148), server/seedProducts.ts (225 -> 32)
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
📊  검증 결과: 총 35개 게이트 중 35개 통과 / 0개 실패 (소요 시간: 105.31초)
------------------------------------------------------------
🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

### 3) 전체 vitest 스캔 중 타임아웃 파일 단건 확인
전체 301개 파일(1531개 테스트) 동시 실행 시 `server/auditCoverage.test.ts:1`가 5000ms 동시성 부하로 일시 타임아웃되었으나, 단독 실행 시 3.03s로 정상 통과 (`3 passed (3)`). 하네스 `runStaticGuard` 내 전체 vitest에서도 100% PASS 확인.

---

## 6. `git diff` 및 상태 확인

### 본 배치 수정 파일 diff (`server/moduleSurface.test.ts`, `server/pricingBulk.test.ts`)
```diff
diff --git a/customer-home/server/moduleSurface.test.ts b/customer-home/server/moduleSurface.test.ts
index c3b1885..ac2ba09 100644
--- a/customer-home/server/moduleSurface.test.ts
+++ b/customer-home/server/moduleSurface.test.ts
@@ -100,7 +100,7 @@ describe("M32: db.ts 모듈 서피스 무결성 검증 (moduleSurface.test.ts)",
     const expectedKeys = [
       "addScheduledPublicationRun", "bumpSessionVersion", "countUserActivity", "createAuditLog", "createOperationNote",
       "createOperatorNotification", "createPublicationVersion", "createScheduledPublication", "getScheduledPublicationByTaskUid",
-      "getSystemConfig", "getUserByOpenId", "listAllSystemConfigs", "listAssignees", "listAuditLogs", "listOperationNotes",
+      "getSystemConfig", "getUserByOpenId", "isServerSecretKey", "listAllSystemConfigs", "listAssignees", "listAuditLogs", "listOperationNotes",
       "listOperatorNotifications", "listPublicSystemConfigs", "listPublicationVersions", "listScheduledPublicationRuns",
       "listScheduledPublications", "listUsers", "markOperatorNotificationRead", "mergeDuplicateUsers", "purgeUser",
       "setSystemConfig", "updatePublicationVersionStatus", "updateScheduledPublicationRun", "updateScheduledPublicationStatus",
diff --git a/customer-home/server/pricingBulk.test.ts b/customer-home/server/pricingBulk.test.ts
index be909b7..41b1a82 100644
--- a/customer-home/server/pricingBulk.test.ts
+++ b/customer-home/server/pricingBulk.test.ts
@@ -142,7 +142,39 @@ describe("M18: 가격 운영 고도화 검증 (pricingBulk.test.ts)", () => {
     expect(res.invalidRows.length).toBe(3);
     expect(res.invalidRows[0].reason).toContain("존재하지 않는 제품");
     expect(res.invalidRows[1].reason).toContain("유효하지 않은 채널");
-    expect(res.invalidRows[2].reason).toContain("렌탈료는 0보다 큰 숫자");
+    expect(res.invalidRows[2].reason).toContain("렌탈료는 0~99,999,999 원화 정수여야 합니다");
+  });
+
+  it("2-b. 요금 검증 변형: 정수·지수·소수·상한·0원", async () => {
+    const variantCsv = [
+      "productId,productName,channel,term,careType,monthlyFee,autoDebitIncluded,version",
+      "p1,아이콘,general,60,visit,abc,true,1",
+      "p1,아이콘,general,60,visit,1e5,true,1",
+      "p1,아이콘,general,60,visit,12.5,true,1",
+      "p1,아이콘,general,60,visit,100000000,true,1",
+      "p1,아이콘,general,60,visit,0,true,1",
+    ].join("\n");
+
+    const res = await importPriceTablesCsv(variantCsv, true, "tester");
+    expect(res.invalidRows.length).toBe(4);
+    expect(res.invalidRows[0].reason).toContain("렌탈료는 0~99,999,999 원화 정수여야 합니다");
+    expect(res.invalidRows[1].reason).toContain("렌탈료는 0~99,999,999 원화 정수여야 합니다");
+    expect(res.invalidRows[2].reason).toContain("렌탈료는 0~99,999,999 원화 정수여야 합니다");
+    expect(res.invalidRows[3].reason).toContain("렌탈료는 0~99,999,999 범위 내 정수여야 합니다");
+    expect(res.validCount).toBe(1);
+
+    const zeroLive = await importPriceTablesCsv(
+      [
+        "productId,productName,channel,term,careType,monthlyFee,autoDebitIncluded,version",
+        "p1,아이콘,general,60,visit,0,true,1",
+      ].join("\n"),
+      false,
+      "tester"
+    );
+    expect(zeroLive.success).toBe(true);
+    expect(zeroLive.validCount).toBe(1);
+    const lastCall = mockDocSet.mock.calls.at(-1)?.[0];
+    expect(lastCall?.priceTable?.cells?.["general:60:visit"]?.monthlyFee === 0).toBe(true);
   });
 
   it("3. dryRun이 true인 경우 DB 쓰기(set)를 전혀 수행하지 않는다", async () => {
```

### Git 상태 규격 준수
- PLAN.md 명세에 따라 신규 커밋을 생성하지 않고(커밋 0, push 금지), 변경 사항을 워킹 트리에 온전히 보존하였습니다.
- `owns` 목록 외 파일 수정 0건, 프로덕션 코드 수정 0건.
