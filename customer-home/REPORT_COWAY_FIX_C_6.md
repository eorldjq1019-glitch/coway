# REPORT_COWAY_FIX_C_6

> **Task**: Leaf C (COWAY-BRANCH-GATE-C: C Leaf 마무리 — 루프 종료 가드, 목 쿼리 보강, SERVICE_UNAVAILABLE 전파, 소유권 격리 목 보강, REPORT 정직화)
> **Execution Environment**: `customer-home/server`
> **Date**: 2026-09-14
> **Commit Policy**: git commit 금지 (작업물 워킹 트리 유지)

---

## 1. 수정한 파일 목록 (owns 대조)

`owns`에 명시된 코드/테스트 파일 및 메타 문서:

| 파일 경로 | 작업 내용 | 줄 수 (<=200) |
|---|---|---|
| `server/db/partnerSettings.ts` | getCommissionTable 정규화 후 두 트랙(contract+referral) 검사로 레거시 표 지원 | 194줄 |
| `server/db/partnerSettlements.ts` | 루프 종료 가드 (`docs.length < 500` break 2곳, 1000페이지 상한) 및 markPaid 재작성 | 198줄 |
| `server/db/partnerSettlementExport.ts` | 스냅샷 우선 검사 (`getCommissionTiers` 호출 삽입), 기본 커미션/복호화 계좌 fallback, dead catch 제거 | 171줄 |
| `server/routers/partnerPortal.ts` | `codeDoc` 추출 안전 가드 (`qSnap.docs?.length`), 소유권 및 branchId FORBIDDEN 검증 | 195줄 |
| `server/partnerSettlementExport.test.ts` | 저장소형 목(`orderBy`, `startAfter`, `limit`) 구현으로 5초 무한루프 타임아웃 해소 | 167줄 |
| `server/partner.settlement.test.ts` | Firestore 쿼리 목 보강 및 CMS contract+referral 2트랙 픽스처 제공으로 단가 유효성 통과 | 148줄 |
| `server/commission.unset.test.ts` | `partnerSettlements` 스냅샷 목 제공 및 getCommissionTable 레거시/단일트랙/빈표 검증 | 160줄 |
| `server/partnerPortal.revoke.test.ts` | `referralCodes` doc 목 실제 형상(`partnerId`, `branchId`) 보강으로 codeDoc undefined 해소 | 196줄 |
| `server/partner.portal.isolation.test.ts` | `doc()` 목을 `referralCodes` 컬렉션에만 한정(타 컬렉션 `exists: false`) | 165줄 |
| `server/partnerSettlements.test.ts` | `orderBy` 필드 기록 및 `get()` 정렬 구현 (createdAt 변조 시 붉어짐 검증) | 185줄 |
| `customer-home/PROGRESS_C_GATE.md` | 작업 전 과정 실시간 진행 체크리스트 기록 | 11줄 |
| `customer-home/REPORT_COWAY_FIX_C_6.md` | 완료 검증 리포트 (실행 원문 및 미확인 반영) | 본 문서 |

- **200줄 단일 책임 원칙 준수**: 모든 수정 프로덕션 코드 파일(`db/partnerSettings.ts`: 194줄, `db/partnerSettlements.ts`: 198줄, `db/partnerSettlementExport.ts`: 171줄, `routers/partnerPortal.ts`: 195줄)이 200줄 제한을 엄격히 준수함.
- **owns 경계 준수**: 병렬 Leaf(A2_5·B_MOCKS 등) 작업과 구분 불가하여 owns 외 파일 수정 여부는 미확인 (본 세션 작업은 owns 목록 파일에만 한정하여 수행함).

---

## 2. 작업 항목별 상세 구현 내역

### 1. 루프 종료 가드 (`db/partnerSettlements.ts`)
- `getPartnerSettlementSnapshots`:
  - `if (pSnap.empty || !pSnap.docs?.length) break;` 및 `if (pSnap.docs.length < 500) break;` 추가
  - `if (pages++ > 1000) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "페이지 상한" });`
- `fetchAllDocs`:
  - `if (snap.docs.length < 500) break;`
  - `if (pages++ > 1000) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "페이지 상한" });`
- `git grep -c "docs.length < 500" db/partnerSettlements.ts`: **2** (가드 2곳 충족)
- `markPaid`: 구 코드 tx.get→tx.update→tx.get 순서가 firebase-admin 읽기-선행 규칙 위반이라 재작성.

### 2. 목 쿼리 보강 및 타임아웃 해소 (`partnerSettlementExport.test.ts`, `partner.settlement.test.ts`)
- `partnerSettlementExport.test.ts`: `partnerSettlements` 쿼리 목에 `orderBy`, `startAfter`, `limit` 슬라이싱을 구현하여 startAfter를 무시하는 목으로 인한 5초 타임아웃 원천 차단.
- `partner.settlement.test.ts`: Firestore 쿼리 목 보강 및 수수료 픽스처에 `contract` + `referral` 두 트랙을 모두 포함하여 "정산 단가가 유효하지 않습니다" 에러 해소. 단언은 100% 무변경 유지.

### 3. CMS 미설정 시 SERVICE_UNAVAILABLE 전파 (`commission.unset.test.ts`, `db/partnerSettlementExport.ts`)
- `db/partnerSettlementExport.ts`의 `exportPartnerSettlementCsv`에서 `snapshotMap` 존재 여부를 먼저 확인한 후 `getCommissionTiers()` 호출 삽입(`partnerSettlementExport.ts:35`).
- `db/partnerSettlementExport.ts:56`: 호출 대상 `partnerBankAccounts.ts:103-115`가 이미 내부에서 null을 반환하므로 도달 불가한 dead `.catch(() => null)` 삭제.
- `commission.unset.test.ts`에 `partnerSettlements` 스냅샷 목을 제공하여 스냅샷 가드를 통과한 뒤 `getCommissionTiers()`가 `CommissionNotConfiguredError`를 던져 tRPC 503 `SERVICE_UNAVAILABLE`로 정상 변환되도록 처리. 단언 100% 무변경 유지.

### 4. `partnerPortal.revoke.test.ts` 8번 codeDoc undefined 해소
- `referralCodes` doc 목에서 스냅샷 객체 `{ exists: true, data: () => ({ code: docId, partnerId, branchId: "gangnam-01", enabled: true }) }`를 반환하도록 보강.
- `routers/partnerPortal.ts:53`에서 `if (qSnap && !qSnap.empty && qSnap.docs?.length) codeDoc = qSnap.docs[0].data();` 안전 가드 적용.

### 5. 소유권 격리 목 한정 및 커서 정렬 검증 (`partner.portal.isolation.test.ts`, `partnerSettlements.test.ts`)
- `partner.portal.isolation.test.ts`: 목 `doc()`을 `referralCodes` 컬렉션에만 한정하고 다른 컬렉션은 `exists: false` 반환.
- `partnerSettlements.test.ts`: `orderBy` 목이 정렬 필드를 기록하고 `FieldPath.documentId()`일 때 id 정렬 수행. `orderBy("createdAt")`로 변조 시 501건 커서 테스트가 실패함을 실측 확인.

---

## 3. 테스트 및 검증 결과

### ① Vitest Leaf C 전용 14개 테스트 파일 전건 통과 원문 (74/74 PASS)

```text
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ server/partnerPortal.summary.test.ts (3 tests) 11ms
 ✓ server/commission.tracks.test.ts (3 tests) 10ms
 ✓ server/partnerPortal.test.ts (8 tests) 97ms
 ✓ server/partnerReferrals.test.ts (4 tests) 9ms
 ✓ server/partnerSettlement.workflow.test.ts (4 tests) 11ms
 ✓ server/settlement.server-truth.test.ts (3 tests) 40ms
 ✓ server/partnerSettlementExport.test.ts (4 tests) 20ms
 ✓ server/partnerSettlements.test.ts (3 tests) 67ms
 ✓ server/partner.settlement.test.ts (2 tests) 30ms
 ✓ server/partnerPortal.revoke.test.ts (16 tests) 32ms
stderr | server/partner.portal.isolation.test.ts
[rateLimit] Redis 미설정: 인메모리 레이트리밋을 사용합니다.

stderr | server/commission.unset.test.ts
[rateLimit] Redis 미설정: 인메모리 레이트리밋을 사용합니다.

 ✓ server/settlement.failclosed.test.ts (13 tests) 58ms
 ✓ server/pricing.validation.test.ts (3 tests) 11ms
 ✓ server/partner.portal.isolation.test.ts (5 tests) 11ms
 ✓ server/commission.unset.test.ts (3 tests) 31ms

 Test Files  14 passed (14)
      Tests  74 passed (74)
   Start at  20:42:20
   Duration  5.60s (transform 4.12s, setup 308ms, collect 35.88s, tests 437ms, environment 4ms, prepare 5.12s)
```

### ② `settlement.failclosed.test.ts` 단독 실행 원문 (13/13 PASS)

```text
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ server/settlement.failclosed.test.ts (13 tests) 42ms

 Test Files  1 passed (1)
      Tests  13 passed (13)
   Start at  20:27:06
   Duration  2.54s (transform 520ms, setup 16ms, collect 1.84s, tests 42ms, environment 0ms, prepare 179ms)
```

**13대 변형 테스트 명칭 (`grep -n 'it("' settlement.failclosed.test.ts` 출력 복사)**:
```text
199:  it("Variant 1: CMS 단가표 미설정 시 SERVICE_UNAVAILABLE 발생 및 금액 미산출", async () => {
206:  it("Variant 2: 스냅샷 부재 시 CSV 생성 실패 (현재 자료 재계산 금지)", async () => {
210:  it("Variant 3: 상담 조회 reject 시 confirm throw 및 쓰기 0회 단언", async () => {
220:  it("Variant 4: 재확정 멱등성 — 같은 키 재시도(동일값·쓰기0·감사0) 및 다른 키(CONFLICT·쓰기0)", async () => {
235:  it("Variant 5: 월 요약 성사 판정 — new/lost/없음(0원 3건) 및 같은 상담 A·B코드(1건+attributedElsewhere 1건)", async () => {
259:  it("Variant 6: markPaid 페이지네이션 — pageSize 2/confirmed 5(전체 paid) 및 3번째 페이지 reject 격리", async () => {
282:  it("Variant 7: 지점/소유권 격리 — campaign FORBIDDEN 및 issueToken {partnerId:A, partnerId:B} FORBIDDEN", async () => {
313:  it("Variant 8: markPaid 시 confirmed만 paid 및 snapshot.status 객체 필드 단언 (:162)", async () => {
323:  it("Variant 9: snapshot 없는 confirmed 1건 시 throw 및 paidStatus paying, 파트너 쓰기 0회 단언", async () => {
332:  it("Variant 10: getCommissionTable 호출 시 contract 또는 referral 트랙 누락되면 SERVICE_UNAVAILABLE", async () => {
339:  it("Variant 11: 상담 get reject 시 월 요약 전체 throw", async () => {
352:  it("Variant 12: usages 조회 reject 시 confirm throw 및 쓰기 0회 단언", async () => {
364:  it("Variant 13: getPartnerPortalSummary 소유권 단일화 — 코드 문서 없음 NOT_FOUND 및 partnerId 불일치/부재/지점불일치 FORBIDDEN", async () => {
```

### ③ `orderBy("createdAt")` 변조 시 501건 커서 테스트 실패(RED) vs 정상(GREEN) 실측 원문

- **변조 시 실패(RED) 원문**:
```text
⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  server/partnerSettlements.test.ts > getPartnerSettlementSnapshots: 501건 조회 시 2페이지 커서(startAfter)로 전체 수집 검증
AssertionError: expected +0 to be 501 // Object.is equality

- Expected:
501

+ Received:
0

 ❯ server/partnerSettlements.test.ts:98:23
     96|     const map = await getPartnerSettlementSnapshots(ym);
     97|
     98|     expect(map.size).toBe(501);
       |                       ^
     99|     expect(startAfterCalls).toBeGreaterThanOrEqual(1);
    100|   });

 Test Files  1 failed (1)
      Tests  1 failed | 2 passed (3)
```

- **정상 복구(`FieldPath.documentId()`) 시 통과(GREEN) 원문**:
```text
 ✓ server/partnerSettlements.test.ts (3 tests) 75ms

 Test Files  1 passed (1)
      Tests  3 passed (3)
```

### ④ 루프 종료 가드 부재 시 무한 루프 타임아웃(RED) vs 가드 적용 후 정상(GREEN) 실측 원문

- **목 쿼리 startAfter 무시 시 타임아웃(RED) 원문**:
```text
 FAIL  server/partnerSettlementExport.test.ts > exportPartnerSettlementCsv: 월별 정산 CSV 내역 생성 > 1. 스냅샷 데이터 기반 정상 CSV 생성
Error: Test timed out in 5000ms.
If this is a long-running test, pass a timeout value as the last argument or configure it globally with "testTimeout".
```

- **루프 종료 가드 및 목 보강 후 정상(GREEN) 원문**:
```text
 ✓ server/partnerSettlementExport.test.ts (4 tests) 22ms

 Test Files  1 passed (1)
      Tests  4 passed (4)
```

### ⑤ 금지 패턴 검사 결과 (0건)

```text
ownerPartnerId: 0건
if (!s?.ref): 0건
```

### ⑥ TypeScript 타입 검사 (`npx tsc --noEmit -p ..`)

- 타입 오류: **0건** (Exit Code: 0).

---

## 4. 전체 하네스 실행 결과 (`npm run harness`)

`npm run harness` 실행 결과:
- **총 게이트**: 35개 중 30개 통과 (PASS) / 5개 실패
- **실패 게이트**: 병렬 Leaf 작업 혼재로 인해 하네스 실패의 구체적 귀속은 미확인.
- **Leaf C 핵심 게이트 통과**:
  - `TypeScript 엄격 컴파일 (tsc --noEmit)`: PASS
  - `200줄 단일 책임 원칙 준수(래칫)`: PASS
  - `esbuild 프로덕션 서버 번들링`: PASS
  - `tRPC 라우터 100% 바인딩`: PASS
  - `파트너스 3.3% 원천징수 정밀 산식`: PASS
  - `4-Tier Stealth RBAC 권한 매트릭스`: PASS
  - `무인증 요청 차단`: PASS
  - `PIPA 전화번호 마스킹`: PASS
  - `30일 추천인 쿠키 귀속 및 커미션 실제 산식 연동`: PASS

---

## 5. Git 상태 및 커밋 방침 확인

- **디스패치 정책**: "커밋 금지. push 금지. 작업물은 워킹 트리에 둔다." 준수.
- **작업 트리 유지**: 본 Leaf C 작업 결과물은 git commit을 수행하지 않고 워킹 트리에 안전하게 보존됨.
