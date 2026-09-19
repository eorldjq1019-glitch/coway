---
intent: "Q7b — Q2b 실주행이 추가로 잡은 서버 결함 2건 정정(DEFECTS #9 #10). 제품 등록 시 가격표를 비우면 priceTable: undefined 로 Firestore 쓰기 500, 메시지 작업 not-found 가 500 으로 노출"
risk: medium
owns_source: 'ls server/db/catalog.ts server/routers/products.ts server/db/partnerMessaging.ts'
owns:
  - server/db/catalog.ts
  - server/routers/products.ts
  - server/products.upsert.test.ts
  - server/db/partnerMessaging.ts
  - server/partnerMessaging.test.ts
  - _prod_batches/ADMIN_FULL_QA_20260918/DEFECTS_FOUND.md
  - _prod_batches/REPORT_Q7b.md
verify: npm run harness && node scripts/check-artifacts.mjs Q7b
attempt: 1
prior_failure:
  - agy 는 verify 를 끝까지 돌린 적이 없다. 하네스를 실제로 실행하고 원문을 REPORT 에
open:
  - none
---

# Q7b: 결함 #9 #10 정정

**먼저 읽어라**: `DEFECTS_FOUND.md` #9 #10, `server/routers/products.ts:87-112`, `server/db/catalog.ts` `upsertProductCatalogItem`, `server/db/partnerMessaging.ts:180-190`, `scripts/check-firestore-undefined.mjs`(이 게이트가 왜 #9 를 못 잡았는지 REPORT 에 한 줄).

## 절대 규칙
- 포그라운드만. 하네스는 마지막 1회. 200줄 이하, `!` 금지, 새 의존성 금지. 프로덕션 쓰기 0.
- 끝에 `git add <owns> && git commit -m "Q7b: 제품 가격표 undefined 500·메시지 작업 not-found 500 정정"`.

## 1. #9 `products.upsert` — `priceTable: undefined`
- 원인 지점을 특정: `server/routers/products.ts:87-112` 에서 `...baseProduct` 스프레드에 `priceTable` 이 undefined 로 포함되어 `upsertProductCatalogItem` 문서에 들어가거나, catalog.ts 안에서 `priceTable` 을 그대로 쓴다. **문서에 쓰는 객체에서 undefined 값을 전부 제거**(`priceTable ?? null` + 다른 선택 필드도 같은 방식, 또는 저장 직전 `Object.fromEntries(Object.entries(x).filter(([,v]) => v !== undefined))`).
- `server/products.upsert.test.ts`(신규): mock db 로 priceTable 없이 upsert → `set` 에 undefined 값 0개 + 성공. priceTable 있을 때 그대로 저장 1건.

## 2. #10 `updateMessageJob` not-found → 500
- `server/db/partnerMessaging.ts:184`: `throw new Error("메시지 작업을 찾을 수 없습니다.")` → `throw new TRPCError({ code: "NOT_FOUND", message: "메시지 작업을 찾을 수 없습니다." })`(같은 파일의 다른 TRPCError 사용 예를 따른다). 
- `server/partnerMessaging.test.ts`(있으면 추가): 없는 jobId → `code: "NOT_FOUND"` 1건.

## 3. DEFECTS_FOUND.md #9 #10 을 "정정 완료(Q7b <커밋>)" 로. REPORT_Q7b.md: diff 요약·테스트 출력·하네스 36/36 원문·check-firestore-undefined 게이트 공백 한 줄.
