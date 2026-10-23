---
intent: PL-B4d — 사장님 10-23 결정 "팀장도 열어줘": **새 제품 등록**은 팀장(manager·branch_manager)도 가격(월 요금·가격표·약정별 요금·프로모션)을 넣어 만들 수 있게 한다. **이미 있는 제품의 가격 변경은 지금처럼 대표만**(PL-B4c 유지). 제품 삭제는 이미 대표 전용이라(products.ts:101 presidentProcedure) 삭제 후 재등록으로 가격을 바꾸는 우회는 없다.
risk: medium
owns:
  - customer-home/server/db/catalog.ts
  - customer-home/server/products.priceRole.test.ts
  - customer-home/client/src/components/admin/AdminProductForm.tsx
  - customer-home/client/src/components/admin/AdminProductForm.priceRole.test.tsx
  - customer-home/client/src/lib/adminHelp/screens/showroom.ts
  - _prod_batches/REPORT_PL-B4d.md
owns_source: 클로드 확인(main c4be531) — customer-home/server/db/catalog.ts:72 `const currentDoc = snap.exists ? … : null`, :80 `const isPrivileged = actorRole === "president" || actorRole === "super_admin" || actorRole === "system"`, :87-89 `if (priceFieldsChanged(currentDoc, currentPlans, nextPricing) && !isPrivileged) { throw new TRPCError({ code: "FORBIDDEN", message: "가격(…) 변경은 대표만 할 수 있습니다." }) }` (트랜잭션 안) / products.ts:58 upsert 는 firebaseAdminProcedure(= managerProcedure, trpc.ts:131) / client/src/components/admin/AdminProductForm.tsx:39 `const isEditing = Boolean(initialProduct)`, :40 `const canEditPrice = Boolean(canR2)` → :160·:166·:167 가격 입력 disabled / useProductSave.ts:51 `if (!canEditPrice && initialProduct)` 일 때만 원본 가격 보존(새 제품은 폼 값 사용 — 이 파일은 바꾸지 않는다) / 시험 server/products.priceRole.test.ts:162-165 "팀장이 새 제품 monthlyFee 31900 → FORBIDDEN"(이 계약으로 기대가 뒤집힌다), AdminProductForm.priceRole.test.tsx:44 "팀장(canR2=false) → 가격 입력 disabled" / 도움말 showroom.ts:16 "…대표만 바꿀 수 있습니다. 팀장은 가격 외 정보만 수정합니다." (sourceFiles 에 AdminProductForm 없음 — 해시 갱신 불필요).
verify: cd customer-home && npx tsc --noEmit -p . && npx vitest run server/products.priceRole.test.ts server/catalog.concurrency.test.ts server/prd1.test.ts server/db/pricingVersionBump.test.ts client/src/components/admin client/src/lib/productFormPayload.test.ts client/src/lib/adminHelp --testTimeout=20000 && node scripts/check-admin-help.mjs
attempt: 1
open:
  - none
---

# PL-B4d — 새 제품 등록 가격 입력을 팀장에게 연다

owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지, 하네스 금지(같은 PC 에서 관리자 QA 레인이 돈다 — verify 명령만, 전체 하네스는 클로드가 돌린다). 한글은 파일 편집 도구로(셸 금지), 커밋 전 diff 에 `??` 없는지 확인. 커밋 항목별 `fix(coway): PL-B4d-<번호> …` + REPORT(verify 출력 원문 끝 30줄).

## 할 일
1. **실패하는 시험 먼저** (products.priceRole.test.ts): :162-165 를 "팀장이 새 제품(p-new) monthlyFee 31900·priceTable·promotions 로 등록 → 성공, docStore 에 products/p-new 가 생기고 monthlyFee 31900" 으로 바꾸고, 아래 변형을 **새 it 로** 추가한다(기존 it 의 expect 를 지우지 마라):
   - 팀장이 **기존 제품**(products/p1) monthlyFee 변경 → 여전히 FORBIDDEN, p1 문서 그대로(쓰기 0).
   - 팀장이 기존 제품 priceTable 만 변경 → FORBIDDEN·쓰기 0. promotions 만 변경 → FORBIDDEN·쓰기 0(기존 :158 유지 확인).
   - 지점장(branch_manager)이 새 제품 가격 넣어 등록 → 성공.
   - 상담원(agent)은 upsert 자체가 거부(managerProcedure) — 기존 시험에 없으면 추가.
   - 팀장이 새 제품 등록 직후 같은 id 로 가격만 바꿔 다시 저장 → FORBIDDEN(이제 기존 제품이다).
2. **서버** catalog.ts:87 조건을 `snap.exists && priceFieldsChanged(...) && !isPrivileged` 로(새 문서는 가격 검사 면제). 메시지·트랜잭션 구조·isPrivileged 정의는 그대로. 트랜잭션 밖 분기·`typeof` 대체 경로를 넣지 마라.
3. **화면** AdminProductForm.tsx:40 을 `const canEditPrice = Boolean(canR2) || !isEditing;` 로. AdminProductForm.priceRole.test.tsx 에 "팀장(canR2=false)·새 제품(initialProduct 없음) → 가격 입력 활성화" it 추가(기존 :44 it 는 기존 제품 편집 기준으로 그대로 통과해야 한다 — 그 시험이 initialProduct 를 넘기지 않아 깨지면 initialProduct 를 넘기도록 고치되 단언은 유지).
4. **도움말** showroom.ts:16 문구를 "이미 등록된 제품의 가격(월 요금·가격표·약정별 요금·프로모션)은 대표만 바꿀 수 있습니다. 새 제품은 팀장도 가격을 넣어 등록할 수 있습니다." 로.

## 하지 마라 / 해도 된다
- 하지 마라: useProductSave.ts·productPriceGuard.ts·products.ts 변경, 삭제 권한 변경, 전역 가격 규칙·CSV 일괄·되돌리기 권한 변경.
- 해도 된다: 새 it 추가, 시험 목 데이터에 새 제품 id 추가.
