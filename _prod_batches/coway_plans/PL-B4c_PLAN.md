---
intent: PL-B4c — 제품 가격은 대표만. 지금 팀장(manager·branch_manager)이 제품 저장(products.upsert)으로 가격표·월 렌탈료·약정별 요금·프로모션을 모두 바꿀 수 있고(전역 가격 규칙·CSV 일괄·되돌리기·공식가는 이미 대표 전용인데 이 경로만 열려 있음), 예약 가격(미래 시행일)은 권한·버전 검사 전에 먼저 써져 저장이 거부돼도 예약이 남는다.
risk: high
owns:
  - customer-home/server/routers/products.ts
  - customer-home/server/db/catalog.ts
  - customer-home/server/db/productPriceGuard.ts
  - customer-home/server/products.priceRole.test.ts
  - customer-home/server/catalog.concurrency.test.ts
  - customer-home/server/products.upsert.test.ts
  - customer-home/server/products.detailFields.test.ts
  - customer-home/server/prd1.test.ts
  - customer-home/server/db/pricingVersionBump.test.ts
  - customer-home/server/moduleSurface.test.ts
  - customer-home/server/referralTracking.test.ts
  - customer-home/client/src/components/admin/useProductSave.ts
  - customer-home/client/src/components/admin/AdminProductForm.tsx
  - customer-home/client/src/components/admin/AdminProductFormPricingAndSpecs.tsx
  - customer-home/client/src/components/admin/AdminProductPriceTableTab.tsx
  - customer-home/client/src/components/admin/AdminProductPromotionsTab.tsx
  - customer-home/client/src/lib/productFormPayload.test.ts
  - customer-home/client/src/components/admin/AdminProductForm.priceRole.test.tsx
  - customer-home/server/repo/tx-ledger.json
  - customer-home/docs/design/dual-store/public-writes.json
  - customer-home/server/seedProducts.ts
  - customer-home/server/db/pricingScheduleSplit.ts
  - customer-home/server/pricingSchedule.product.test.ts
  - customer-home/client/src/lib/adminHelp/screens/showroom.ts
  - _prod_batches/REPORT_PL-B4c.md
owns_source: 클로드 확인(서브 조사 + 원문, main 0d9b8d0) — server/routers/products.ts(166줄):58 upsert = firebaseAdminProcedure(=manager 이상), :60 구조분해, :61 maybeSchedulePriceTable(server/db/pricingScheduleSplit.ts:4-16 → pricingSchedule.ts:32-58 scheduleProductPricing 이 products/{id}/pendingPricing/latest set + auditLogs add — **upsert 트랜잭션·버전 검사보다 먼저**), :63-74 upsertProductCatalogItem(server/db/catalog.ts(120줄):49 runTransaction, :62 expectedVersion 불일치 CONFLICT_VERSION_MISMATCH, :69 products/{id} set merge, :71-80 productRentalPlans/{productId}__{N년} 교체), :77 createAuditLog, :79 saveProductPriceHistory / 가격 필드(server/productUpsertSchema.ts): monthlyFee(:23 필수 int), rentalPlans(:24, 별도 컬렉션 productRentalPlans), priceTable·promotions(:67 merge, server/db/productPricingSchema.ts:60-66) — 견적은 shared/rentalQuote.ts:56 이 priceTable.cells.monthlyFee·promotions 를 읽고 monthlyFee·rentalPlans 는 폴백(client/src/lib/cartQuote.ts:68-70)·목록 표시 / 다른 가격 쓰기 경로는 모두 presidentProcedure(pricingRollback.ts:12, pricingRules.ts importPriceTables 등, officialPriceAdmin.ts:10) / 화면 client/src/components/admin/AdminProductForm.tsx(176줄) 탭 basic·variants·detail·priceTable(AdminProductPriceTableTab.tsx)·promotions(AdminProductPromotionsTab.tsx), basic 의 AdminProductFormPricingAndSpecs.tsx:65 monthlyFee·:75-104 3·5·7·9년, 저장 client/src/components/admin/useProductSave.ts buildProductUpsertPayload(:51 calcFee, :52-57 derivedPlans — 가격표가 있으면 매번 다시 계산, :94-95 priceTable·promotions) → products.upsert(:125) — 역할별 가격 입력 잠금 없음 / 시험 열거 `grep -rlE "products\.upsert|upsertProductCatalogItem|useProductSave|buildProductUpsertPayload" server client/src --include=*.test.*` — server/catalog.concurrency.test.ts:64-80 이 manager 의 monthlyFee 31900 upsert 성공을 단언 / tx-ledger 사이트 server/db/catalog.ts#upsertProductCatalogItem#1.
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-B4c — 제품 가격은 대표만

## 공통 규칙
1. 재해석 금지. owns 밖 수정 금지. 미커밋 변경 원복 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. 화면 디자인 변경 금지(입력 잠금·안내 한 줄 외).
2. **명령 실행**: 시작 전 기준선 하네스를 돌리지 마라. 모든 명령은 동기로 끝까지 기다린다. "기다리는 중"으로 끝내기 금지.
3. **실패하는 시험 먼저**(새 시험은 새 파일). 200줄 규칙(catalog.ts 120줄·products.ts 166줄 — 판정 로직은 새 파일 server/db/productPriceGuard.ts).
4. 커밋은 항목별(`fix(coway): PL-B4c-<번호> …`), 마지막 REPORT(verify 출력 원문 끝 30줄·항목별 판정).
5. 시험을 속이지 마라: 기존 expect 삭제 금지. catalog.concurrency.test.ts:64-80 의 "manager monthlyFee 31900 upsert 성공" 은 **의도(버전 일치 시 저장 성공)를 유지**해 — 그 시험의 기존 제품 monthlyFee 를 31900 으로 시드해 '값 변경 없음' 으로 만들거나 호출자를 president 로 바꾸고, 어느 쪽인지 REPORT 에 적어라. SDK 메서드 존재 분기 금지.
6. 한글은 파일 편집 도구로 쓰고 셸로 쓰지 마라. 커밋 전 diff 에 `??` 깨짐이 없는지 확인.

## 할 일
1. **가격 변경 판정(순수)** `server/db/productPriceGuard.ts`: `export function priceFieldsChanged(current: { monthlyFee?, priceTable?, promotions? } | null, currentPlans: Record<string, number>, next: { monthlyFee?, priceTable?, promotions?, rentalPlans? }): boolean` — 먼저 **빈 값 정규화**: monthlyFee 는 `undefined`·`null`·`0` 을 모두 0 으로, priceTable·promotions 는 `undefined`·`null` 을 '없음' 으로(promotions 의 빈 배열 `[]` 도 '없음'), rentalPlans 는 `undefined`·`null`·`{}` 를 '없음' 으로 — 레거시 문서에 monthlyFee 가 없어 화면이 0 을 보내도 '변경 없음' 이 되게. 그다음 키 순서와 무관한 정규화 비교(객체 키 정렬 JSON)로 ① monthlyFee ② priceTable(effectiveFrom 포함 전체) ③ promotions ④ rentalPlans(입력에 있을 때만 — 기존 productRentalPlans 를 `{ "N년": fee }` 로 모은 것과 비교) 중 하나라도 다르면 true. next 에 키가 없으면(undefined) 그 항목은 '변경 없음'. current 가 null(새 제품)이면 monthlyFee > 0 이거나 priceTable·promotions·rentalPlans 중 비어 있지 않은 것이 있으면 true.
   - 시험 `server/products.priceRole.test.ts` 안 순수 함수 묶음: 키 순서만 다른 priceTable → false / 셀 하나 monthlyFee 1원 다름 → true / promotions 추가 → true / rentalPlans {"3년":1} vs 기존 {"3년":2} → true / next 에 rentalPlans 없음 → 그 항목 false / 새 제품 monthlyFee 0·가격 필드 없음 → false / 새 제품 monthlyFee 31900 → true / 기존 monthlyFee undefined·null + 입력 0 → false / 기존 promotions undefined + 입력 [] → false / 기존 rentalPlans 없음 + 입력 {} → false.
2. **트랜잭션 안 권한 검사**: upsertProductCatalogItem 에 인자 `actorRole: string` 추가(호출부 grep 으로 전부 — 기본값은 두지 말고 호출부를 고쳐라. server/seedProducts.ts:12 시드 호출은 `actorRole: "system"` 을 넘기고, 판정은 president·super_admin·**"system"** 을 허용한다 — "system" 은 서버 내부 호출만 넘길 수 있다, 라우터는 반드시 ctx.user.role 을 넘긴다). 트랜잭션 안에서 products/{id} tx.get 뒤 + rentalPlans 가 입력에 있으면 기존 productRentalPlans(productId==id) 를 tx.get(query) 로 읽고 → `priceFieldsChanged` true 이고 actorRole 이 president·super_admin·"system" **어느 것도 아니면** `TRPCError({ code: "FORBIDDEN", message: "가격(월 요금·가격표·약정별 요금·프로모션) 변경은 대표만 할 수 있습니다." })`, 쓰기 0. 버전 검사(:62)는 지금처럼 그 앞. tx-ledger 의 catalog.ts 항목 줄 번호가 바뀌면 tx-ledger-check 가 요구하는 대로 갱신(추가·삭제 금지).
3. **예약 가격은 저장 성공 뒤에**: products.ts upsert 에서 maybeSchedulePriceTable 를 둘로 — ⓐ 쓰기 없는 판정(`effectiveFrom` 이 오늘 KST 이후인지 — pricingScheduleSplit.ts 의 판정 그대로)으로 scheduled 여부만 먼저 정하고 baseProduct 에서 priceTable 을 뺄지 결정, 단 **권한 판정용으로는 입력 priceTable 을 그대로 넘긴다**(예약 가격도 가격 변경), ⓑ 예약이면 upsertProductCatalogItem 에 `schedule: { priceTable, actor }` 를 넘겨 **같은 트랜잭션 안에서** `tx.set(products/{id}/pendingPricing/latest, …)`(scheduleProductPricing 이 쓰는 문서·필드 원문 그대로) + 예약 감사(`txAuditLog`, action "product.schedule_price", 미리 받은 auditLogs.doc().id)를 쓴다 — 권한·버전 거부 시 예약도 0, 예약 쓰기 실패 시 제품도 미변경. 라우터에서는 더 이상 scheduleProductPricing 을 부르지 않는다(함수 자체는 다른 호출부가 있으면 남긴다 — grep 으로 확인해 REPORT 에).
   - 시험: 팀장이 이름만 변경(가격 동일) → 성공 / 팀장이 monthlyFee 변경 → FORBIDDEN·products·productRentalPlans·priceHistory·pendingPricing·감사 쓰기 0 / 팀장이 미래 시행 priceTable → FORBIDDEN·pendingPricing 0 / 대표 미래 시행 priceTable → 성공·pendingPricing 1·제품 priceTable 미변경 / 팀장이 promotions 변경 → FORBIDDEN / 팀장이 새 제품 monthlyFee 31900 → FORBIDDEN / 버전 불일치 → CONFLICT(FORBIDDEN 아님, 쓰기 0) / 대표 즉시 가격 변경 → 성공·priceHistory 1 / 대표 예약 저장 중 pendingPricing 쓰기 실패(목) → 제품 미변경·감사 0 / 레거시 제품(monthlyFee 없음)을 팀장이 이름만 변경(화면 payload monthlyFee 0) → 성공 / seedProducts 경로(actorRole "system") 가격 포함 → 성공.
4. **화면 잠금(팀장)**: AdminProductCatalog.tsx:111-116 이 AdminProductForm 에 이미 넘기는 `canR2`(= :26 canDelete, president·super_admin 여부)를 **가격 수정 권한으로 재사용**한다 — 새 prop 을 만들지 말고 AdminProductForm 안에서 `canR2` 가 false 면, president·super_admin 이 아니면 monthlyFee·3/5/7/9년 입력과 가격표 탭·프로모션 탭 입력을 `disabled` 로 하고 각 영역 위에 안내 한 줄 "가격은 대표만 바꿀 수 있습니다." 를 보인다. useProductSave 의 buildProductUpsertPayload 는 팀장일 때 **불러온 제품의 monthlyFee·rentalPlans·priceTable·promotions 원본을 그대로** 보낸다(derivedPlans 재계산 금지 — 재계산 결과가 저장값과 달라 이름만 바꿔도 FORBIDDEN 이 나는 것을 막는다). 대표는 지금과 같다.
   - 시험 `client/src/components/admin/AdminProductForm.priceRole.test.tsx`: 팀장 → 가격 입력 disabled·안내 문구 보임 / 대표 → 활성 / productFormPayload.test.ts 에 팀장 payload 가 원본 가격 필드 그대로(derived 아님)인 단언 추가(기존 단언 유지).
5. 도움말: showroom.ts '/products' 계열 항목에 caution 한 줄 "제품의 가격(월 요금·가격표·약정별 요금·프로모션)은 대표만 바꿀 수 있습니다. 팀장은 가격 외 정보만 수정합니다." — 해당 항목 원문 경로 확인, check-admin-help 가 낡음을 보고하면 `MSYS_NO_PATHCONV=1 node scripts/admin-help-hash.mjs <경로>` 출력값으로 갱신(owns 에 showroom.ts 추가로 본다). 마지막에 `node scripts/ds/scan-public-writes.mjs --write`·`node scripts/db/tx-ledger-check.mjs`.

## 하지 마라 / 해도 된다
- 하지 마라: 다른 가격 경로(pricingRules·pricingBulk·pricingRollback·officialPrice) 수정, 역할 정의 변경, 가격 외 필드 권한 변경, 견적 계산 변경.
- 해도 된다: 시험 목에 productRentalPlans 조회·actorRole 추가, AdminProductForm 하위 컴포넌트에 `disabled` prop 추가.
