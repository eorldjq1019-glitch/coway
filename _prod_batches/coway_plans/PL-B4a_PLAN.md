---
intent: PL-B4a — 가격 반영 경로의 낙관적 잠금 우회(마스터 플랜 v2 B4a). 일괄 CSV·되돌리기·예약 반영·공식가 반영 4경로가 priceTable 만 쓰고 product.version 을 올리지 않아, 열어 둔 관리자 제품 편집 폼(products.upsert expectedVersion)이 방금 반영된 가격을 칸 단위로 조용히 덮는다. 예약 반영은 배치 청크가 없어 제품 250개를 넘으면 전부 실패하고, 삭제된 제품의 예약이 남으면 반영이 영구 실패할 수 있다.
risk: high
owns:
  - customer-home/server/db/pricingBulk.ts
  - customer-home/server/routers/pricingRollback.ts
  - customer-home/server/db/pricingSchedule.ts
  - customer-home/server/officialPrice/applyOfficial.ts
  - customer-home/server/db/pricingVersionBump.test.ts
  - customer-home/server/db/pricingBulk.test.ts
  - customer-home/server/pricingBulk.test.ts
  - customer-home/server/pricingRollback.test.ts
  - customer-home/server/pricingSchedule.product.test.ts
  - customer-home/server/officialPrice/applyOfficial.integration.test.ts
  - _prod_batches/REPORT_PL-B4a.md
owns_source: 클로드 확인(10-23 서브에이전트 조사 파일:줄) — 낙관적 잠금 catalog.ts:49-69(tx 안 curVer = product.version ?? 0, expectedVersion 불일치 → CONFLICT_VERSION_MISMATCH :62, nextVer :63, set merge :69), 폼 useProductSave.ts:58,64. 4경로 쓰기: 일괄 db/pricingBulk.ts:174(이력)·:184(products set merge), 되돌리기 routers/pricingRollback.ts:53(이력)·:55(update), 예약 db/pricingSchedule.ts:111-119(collectionGroup 경로 batch.update :114 + delete :115, 단일 commit :119, 청크 없음)·:121-139(폴백 개별 update :133), 공식가 officialPrice/applyOfficial.ts:37-150(제품별 tx, tx.update :134·:138). **priceTable.version(quoteOutdated.ts:30-36 가 읽음)과 product.version 은 별개 — priceTable.version 은 건드리지 마라.** saveProductPriceHistory 시그니처는 B4b 와 공유 — 바꾸지 마라. tx-ledger 는 `.runTransaction` 리터럴만 탐지(tx-ledger-check.mjs:47-69) → 새 runTransaction 을 만들지 않으므로 원장 변경 없음. 시험 목(db/pricingBulk.test.ts:7-30, pricingRollback.test.ts:36-47)은 `../_core/firestore.js` 만 가짜로 바꾸므로 FieldValue(firebase-admin/firestore)는 실제 sentinel — 목 저장소가 increment 를 해석하도록 보강 필요 → owns. pricingSchedule.product.test.ts:190-195 는 batch.update 인자 정확 일치 단언 → 갱신. 줄 수 pricingBulk.ts 199·applyOfficial.ts 193 → 늘리지 말 것(헬퍼 금지, 페이로드에 필드 추가만). routers/pricingRules.ts·pricingRulesRead.ts 는 PL-W1C 소유 — 건드리지 않는다. 레인에서 `grep -rln "importPriceTablesCsv\|restoreProductPrice\|applyScheduledPricing\|applyOfficial" customer-home/server` 로 재확인.
verify_note: HARNESS_SKIP_FACTS=1 은 레인 실주행 결과 의존 게이트 6개만 건너뛰는 확립된 레인 모드(묶음 배포 때 클로드가 실주행 후 전체 하네스로 확인). 나머지 게이트 전부 exit 0. applyOfficial.integration.test.ts 는 에뮬레이터 필요 — 레인에서 `npm run lane:ds` 류로 못 돌리면 REPORT 에 미실행 사유를 쓰고 같은 단언을 단위 시험(pricingVersionBump.test.ts)으로도 둔다.
verify: cd customer-home && npx tsc --noEmit -p . && HARNESS_SKIP_FACTS=1 npm run harness && node A:/안티그래비티/_tools/ops/max-lines.mjs 200 server/db/pricingBulk.ts server/routers/pricingRollback.ts server/db/pricingSchedule.ts server/officialPrice/applyOfficial.ts
attempt: 1
open:
  - none
---

# PL-B4a — 가격 반영 경로 버전 증가

## 공통 규칙
1. 재해석 금지. 새 `runTransaction` 금지(원장 변경 회피), saveProductPriceHistory 시그니처 변경 금지, priceTable.version 변경 금지, routers/pricingRules.ts·pricingRulesRead.ts 수정 금지. 미커밋 변경 원복 금지, push 금지, 금고 접근 금지, BOM 금지, 포그라운드만.
2. **실패하는 시험 먼저**(FAIL 출력을 REPORT 에).
3. 200줄 이하 — FieldValue 는 `firebase-admin/firestore` 에서 import(`../_core/firestore.js` 는 FieldValue 를 내보내지 않는다 — firestore.ts:95-99). pricingSchedule.ts:1·applyOfficial.ts:2 는 기존 import 줄에 추가(줄 수 불변), pricingBulk.ts·pricingRollback.ts 는 import 1줄 추가 허용(pricingBulk 200줄). 그 밖에는 기존 페이로드 객체에 필드만 넣는다. 새 `catch {}` 금지(silentCatchGuard.test.ts).
4. 커밋은 항목 1~3 각각 독립(`fix(coway): PL-B4a-<번호> …`), 마지막 REPORT(verify 출력 원문 끝 30줄·FAIL→PASS·항목별 판정).

## 결정
- **5개 쓰기 지점** 모두 제품 문서 쓰기 페이로드에 **`version: FieldValue.increment(1)`**: 일괄 pricingBulk.ts:184, 되돌리기 pricingRollback.ts:55, 예약 collectionGroup 경로 pricingSchedule.ts:114, **예약 폴백 경로 pricingSchedule.ts:133**, 공식가 applyOfficial.ts:134·:138. (읽기 추가 없음, 열어 둔 폼은 tx 에서 증가된 version 을 읽어 409.) increment 는 정수 칸에 정수로 저장되고 칸이 없으면 1 — catalog.ts:61 비교가 정상 동작.
- 일괄 CSV 는 이미 제품 단위로 묶어 제품당 한 번 set 한다(pricingBulk.ts:154-162) — 그 구조 유지, 제품당 increment 1회.
- dryRun·stale·이미 적용(already)·미도래 예약은 increment 0회(쓰기 자체가 없음).
- 예약 반영(collectionGroup 경로) 청크: **배치 쓰기 수 ≤ 450**(반영 1건 = update 1 + pending delete 1 = 2쓰기, 삭제된 제품의 예약 = pending delete 1쓰기)으로 나눠 commit.
- **삭제된 제품**: `prodDoc.exists` 확인을 saveProductPriceHistory 호출 **전**에 한다. 없으면 이력 0회·pending delete 1회·`captureServerError` 1회, 나머지는 반영.
- **청크 부분 실패**: commit 된 반영이 1건 이상이면 finally 에서 `invalidateCatalogCache`·`checkOutdatedLeads` 실행(각 실패는 captureServerError), `appliedTables` 는 commit 성공분만 센다. 오류는 그대로 다시 던진다(cron 쪽 삼킴 수정은 B4b).
- priceTable.version 은 기존 계산(saveProductPriceHistory 반환값 / targetTable.version+1)을 **그대로** 쓴다 — product.version 과 별개 카운터.
- 이력·감사가 제품 쓰기보다 먼저 저장되는 순서(고아 이력 가능)는 삭제 제품 경우를 빼고 **이번에 바꾸지 않는다** — REPORT 에 경로별 현재 순서와 부분 실패 결과 표만(B4b 에서 원자화).

## 할 일과 시험 (실패하는 시험 먼저 — 새 `server/db/pricingVersionBump.test.ts` + 기존 시험 목 보강)
- 목 규칙: 목 저장소는 값이 `x.isEqual?.(FieldValue.increment(1))` 이면 숫자 +1 을 적용한다(sentinel 객체를 그대로 저장하면 비교가 늘 달라 수정 전에도 409 가 나므로 시험이 무의미해진다). `firestore.batch()` 는 호출마다 쓰기 카운터를 가진 **새 객체**를 반환.
1. **버전 증가**(5지점): 경로 실행 전 version=3 → 실행 후 저장 version===4(숫자) / 같은 시나리오에서 expectedVersion=3 upsert → CONFLICT, expectedVersion=4 upsert → 성공(정상 대조군) — 일괄·되돌리기·예약(collectionGroup)·예약(폴백)·공식가 각각 / version 칸 없는 옛 문서 → 반영 후 1, expectedVersion 0 upsert → CONFLICT / priceTable.version 은 기존 계산값과 같은 숫자이고 product.version 과 독립 / dryRun·stale·already·미도래 → increment 0회.
2. **일괄 중복 행**: 같은 제품 3행 CSV → 제품 쓰기 1회·increment 1회.
3. **예약 청크·삭제 제품·부분 실패**: due 예약 226개(쓰기 452) → commit 2회 이상·각 배치 쓰기 ≤450·전부 반영 / 1건의 제품 문서 없음 → 그 예약만 삭제·이력 0회·나머지 반영 / 두 번째 청크 commit throw → 첫 청크 반영분만 appliedTables, invalidateCatalogCache·checkOutdatedLeads 각 1회 호출, 오류 다시 던짐 / 기존 `pricingSchedule.product.test.ts:190-195` 정확 일치 단언에 version 필드 반영.

## 절대 하지 마라 / 해도 되는 것
- 하지 마라: 위 금지 목록, 새 파일 헬퍼(줄 수 맞추려 단언 지우기 포함 — 시험의 기존 expect 삭제 금지), admin-qa 수정, push.
- 해도 된다: 시험 목에 FieldValue.increment 추가, 기존 정확 일치 단언에 version 필드 추가, 새 시험 파일.
