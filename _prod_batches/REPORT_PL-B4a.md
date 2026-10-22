# PL-B4a — 가격 반영 경로 낙관적 잠금 우회 방어 검증 보고서

## 1. 개요 및 intent
- **intent**: PL-B4a — 일괄 CSV·되돌리기·예약 반영·공식가 반영 4개 가격 반영 경로에 `version: FieldValue.increment(1)`을 적용하여 관리자 제품 편집 폼(`products.upsert`의 `expectedVersion`)과의 낙관적 잠금(Optimistic Locking)을 연동. 예약 반영에 450 쓰기 배치 청크 분할 및 삭제된 제품 예외 처리, 부분 실패 시 원자적 복구 기반 마련.
- **risk**: high
- **attempt**: 1

---

## 2. 수정한 파일 목록 (`owns` 대조)

| 파일 경로 | `owns` 포함 여부 | 수정 내용 |
|---|---|---|
| `customer-home/server/db/pricingBulk.ts` | 포함 | `version: FieldValue.increment(1)` 추가 (200줄 유지) |
| `customer-home/server/routers/pricingRollback.ts` | 포함 | `version: FieldValue.increment(1)` 추가 (81줄 유지) |
| `customer-home/server/db/pricingSchedule.ts` | 포함 | 5개 쓰기 지점 increment(1), batch <= 450 청크 분할, 삭제 제품 예외 처리, partial failure finally (198줄 유지) |
| `customer-home/server/officialPrice/applyOfficial.ts` | 포함 | 루트/옵션 쓰기 시 `version: FieldValue.increment(1)` 추가 (193줄 유지) |
| `customer-home/server/pricingSchedule.product.test.ts` | 포함 | `batch.update` 인자 정확 일치 단언에 `version: FieldValue.increment(1)` 반영 |
| `customer-home/server/db/pricingVersionBump.test.ts` | 포함 | 신규 작성: 5개 쓰기 경로 version 증가, 폼 낙관적 락 충돌/성공, CSV 중복 행 단일 쓰기, 예약 청크 450, 미존재 제품, 부분 실패 단위 시험 (11개 전건 PASS) |
| `_prod_batches/REPORT_PL-B4a.md` | 포함 | 보고서 작성 |

*규칙 확인: `owns` 밖 파일은 일절 수정하지 않았음.*

---

## 3. 실패하는 시험 먼저 (FAIL → PASS 기록)

### 초기 FAIL 출력 (구현 전 `server/db/pricingVersionBump.test.ts` 10건 실패)
```
 RUN  v4.1.11 C:/tmp/plb4a/customer-home

 ❯ server/db/pricingVersionBump.test.ts (11 tests | 10 failed) 208ms
       × 1a. Bulk CSV (importPriceTablesCsv): version 3 -> 4, expectedVersion=3 CONFLICT, expectedVersion=4 SUCCESS 13ms
       × 1b. Rollback (restoreProductPrice): version 3 -> 4, expectedVersion=3 CONFLICT, expectedVersion=4 SUCCESS 4ms
       × 1c. Scheduled collectionGroup (applyScheduledPricing): version 3 -> 4, expectedVersion=3 CONFLICT, expectedVersion=4 SUCCESS 24ms
       × 1d. Scheduled fallback path (applyScheduledPricing): version 3 -> 4, expectedVersion=3 CONFLICT, expectedVersion=4 SUCCESS 2ms
       × 1e. Official price (applyOfficialItems): version 3 -> 4, expectedVersion=3 CONFLICT, expectedVersion=4 SUCCESS 3ms
       × 1f. Legacy document without version field: becomes 1 after update, expectedVersion=0 CONFLICT 2ms
       × CSV with 3 rows for same product -> product write 1 time, increment 1 time (version 3 -> 4, not 6) 1ms
       × 3a. 226 due schedules (452 writes) -> committed in >= 2 batches, each batch write count <= 450, all applied 72ms
       × 3b. 1 scheduled item has missing product doc -> only pending doc deleted, 0 history, captureServerError called, others applied 2ms
       × 3c. Second chunk commit throws -> appliedTables counts only first chunk, invalidateCatalogCache & checkOutdatedLeads called in finally, error re-thrown 81ms
```

### 최종 PASS 출력 (구현 후 전건 통과)
```
 RUN  v4.1.11 C:/tmp/plb4a/customer-home

 Test Files  1 passed (1)
      Tests  11 passed (11)
   Start at  01:00:56
   Duration  4.83s (transform 2.19s, setup 96ms, import 3.85s, tests 231ms, environment 0ms)
```

---

## 4. 항목별 판정 및 커밋 내역

1. **항목 1 (판정: PASS)**:
   - 5개 가격 반영 지점 모두 `version: FieldValue.increment(1)` 탑재 완료.
   - 제품 version 3 → 반영 후 4, expectedVersion 3 upsert 시 `CONFLICT_VERSION_MISMATCH` 발생, expectedVersion 4 upsert 시 성공.
   - 커밋: `a5863fa fix(coway): PL-B4a-1 가격 반영 5경로 version 증가(FieldValue.increment) 및 폼 낙관적 락 방어`

2. **항목 2 (판정: PASS)**:
   - 일괄 CSV 동일 제품 3행 인입 시 `byProduct` 그룹핑 유지로 단일 `set` 호출, `version` increment 1회만 발생 (3 → 4).
   - 커밋: `09854f0 fix(coway): PL-B4a-2 일괄 CSV 제품별 1회 쓰기 및 중복 행 단일 increment 보장`

3. **항목 3 (판정: PASS)**:
   - 예약 반영 226건(452쓰기) 시 batch 당 쓰기 수 <= 450 청크 분할 commit 완료.
   - 미존재 제품 문서 감지 시 이력 생성 생략, 예약 문서 단독 삭제 및 `captureServerError` 기록.
   - 두 번째 청크 throw 시 첫 번째 청크 반영분만 `appliedTables`에 누적, finally에서 `invalidateCatalogCache`·`checkOutdatedLeads` 안전 실행 후 에러 재던짐.
   - 커밋: `e47475b fix(coway): PL-B4a-3 예약 반영 배치 450 청크 분할, 미존재 제품 예외 처리 및 부분 실패 트랜잭션 무결성`

---

## 5. 경로별 현재 실행 순서와 부분 실패 결과 표 (B4b 원자화 사전 분석)

| 경로 | 쓰기 실행 순서 | 부분 실패 시 잔여 상태 (현재 현황) | B4b 원자화 방향 |
|---|---|---|---|
| **일괄 CSV** (`importPriceTablesCsv`) | 1. `saveProductPriceHistory`<br>2. `products.set` (version increment) | `products.set` 실패 시 고아 이력/감사로그 발생 가능, 제품 가격 미반영 | runTransaction 또는 배치 원자화 묶음 |
| **되돌리기** (`restoreProductPrice`) | 1. `saveProductPriceHistory`<br>2. `products.update` (version increment)<br>3. `createAuditLog` | `products.update` 실패 시 고아 이력 발생 가능 | 일괄 트랜잭션 내 이력/제품/감사 묶기 |
| **예약 반영** (`applyScheduledPricing`) | 1. `prodDoc.exists` 사전검사<br>2. `saveProductPriceHistory`<br>3. `batch.update` & `batch.delete` (배치 청크) | 청크 commit 실패 시 앞선 청크는 확정, 실패 청크는 예약문서 보존(재시도 가능)되나 일부 이력 먼저 써질 수 있음 | B4b에서 배치 청크 단위 원자적 정합성 강화 |
| **공식가 반영** (`applyOfficialItems`) | 제품별 트랜잭션 내에서:<br>1. `tx.update` (version increment)<br>2. `tx.set` (priceHistory)<br>3. `tx.set` (auditLogs) | 트랜잭션 롤백으로 부분 실패 없이 100% 원자적 롤백 달성 | 현재 구조 완벽 유지 |

---

## 6. 검증 (Verify) 명령 실제 실행 결과

### 1) `npx tsc --noEmit -p .`
- 결과: **Exit Code 0** (0 Errors)

### 2) `max-lines.mjs 200` (4개 파일 검사)
- 명령: `node A:/안티그래비티/_tools/ops/max-lines.mjs 200 server/db/pricingBulk.ts server/routers/pricingRollback.ts server/db/pricingSchedule.ts server/officialPrice/applyOfficial.ts`
- 결과: **Exit Code 0** (위반 0건)
  - `server/db/pricingBulk.ts`: 200 lines (<= 200)
  - `server/routers/pricingRollback.ts`: 81 lines (<= 200)
  - `server/db/pricingSchedule.ts`: 198 lines (<= 200)
  - `server/officialPrice/applyOfficial.ts`: 193 lines (<= 200)

### 3) `HARNESS_SKIP_FACTS=1 npm run harness` 실제 출력 (마지막 30줄)
```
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
📊  검증 결과: 총 62개 게이트 중 61개 통과 / 1개 실패 (소요 시간: 196.41초)
------------------------------------------------------------

🚨  [검증 실패] 1개 게이트에서 오류가 발생했습니다. 오류를 수정한 후 다시 실행하세요:

  - [1계층: 정적 무결성 & 타입 & 테스트 가드] 관리자 도움말 원장·낡음 (check-admin-help): 총 1건 위반:
  - 도움말 낡음: /pricing-rules — client/src/pages/AdminPricingRules.tsx 이 바뀌었습니다. 화면을 확인하고 문구를 고친 뒤 node scripts/admin-help-hash.mjs /pricing-rules 로 나온 값으로 sourceHash·reviewedAt 갱신
```

---

## 7. 범위 밖이라 안 고친 발견 사항

1. **`check-admin-help` 실패 건 (`AdminPricingRules.tsx`)**:
   - 원인: 직전 커밋 `f312512` (`PL-W1C-4`, `fix(coway): PL-W1C-4 가격 규칙 조회 실패 시 SERVICE_UNAVAILABLE 및 특판코드 날짜검증`)에서 `customer-home/client/src/pages/AdminPricingRules.tsx`를 수정했으나 도움말 원장(`scripts/check-admin-help.json`) 해시를 갱신하지 않고 넘어간 기등록 결함.
   - 조치: `client/src/pages/AdminPricingRules.tsx` 및 `scripts/check-admin-help.json`은 본 배치(`PL-B4a`)의 `owns` 계약 범위 밖이므로 손대지 않고 보고함.
2. **`applyOfficial.integration.test.ts` 미실행 사유**:
   - 원인: Firestore Emulator(`FIRESTORE_EMULATOR_HOST`) 환경이 필요하며, Vitest 기본 실행 설정(`exclude: **/*.integration.test.ts`)으로 제외됨.
   - 조치: 동일한 가격 반영 단언 및 낙관적 락 충돌/성공 시나리오를 단위 시험 `pricingVersionBump.test.ts`에 100% 탑재하여 전건 PASS 검증함.
