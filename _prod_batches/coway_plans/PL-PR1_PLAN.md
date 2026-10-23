---
intent: PL-PR1 — 사장님 10-23 승인("ㅇㅇ") 불필요 기능 정리 A·D·E. A 제품 편집에서 고객 사이트가 더 이상 쓰지 않는 칸 숨김(AI 공간 합성 버튼·추천 주거 형태 체크박스·대표 배지·제품 크기 mm·9년 약정). D 약정 기간 불일치 — 가격표는 36/60/72/84개월(3·5·6·7년), 손님 견적은 rentalTerm.ts RENTAL_TERMS 36/60/72(3·5·6년)를 `rentalPlans["N년"]` 로 조회(cartQuote.ts:70)하는데 제품 편집 간단 요금 칸은 3·5·7·9년이라 **가격표 없는 제품은 손님 견적에 6년 요금이 비어 대표 월액으로 대체된다** → 간단 요금 칸을 3·5·6·7년으로. E 본사 대사 '확정'(partnerSettlement.confirmHq)이 서버엔 있는데 화면 버튼 0건 → 대사 화면에 버튼. 코드 삭제(옛 부품)는 이번 범위 밖.
risk: medium
owns:
  - customer-home/client/src/components/admin/AdminProductFormBasic.tsx
  - customer-home/client/src/components/admin/AdminProductFormPricingAndSpecs.tsx
  - customer-home/client/src/components/admin/AdminProductForm.tsx
  - customer-home/client/src/components/admin/AdminProductFormTypes.ts
  - customer-home/client/src/components/admin/useProductSave.ts
  - customer-home/client/src/lib/productFormPayload.test.ts
  - customer-home/client/src/components/admin/AdminProductForm.pr1.test.tsx
  - customer-home/client/src/components/admin/HqSettlementUpload.tsx
  - customer-home/client/src/components/admin/HqSettlementUpload.pr1.test.tsx
  - customer-home/client/src/lib/adminHelp/screens/showroom.ts
  - _prod_batches/REPORT_PL-PR1.md
owns_source: 클로드 확인(main 00bb32e, 서브 감사) — 제품 편집 AdminProductFormBasic.tsx: 대표 배지 :100-108, 주거 형태 :34-42(기본 태그 ["원룸","투룸","다가구"] :39)·:78-98, 제품 크기 :114-140, 'AI 공간 합성 스튜디오 열기' :145-157·모달 :171 / 간단 요금 AdminProductFormPricingAndSpecs.tsx 3년 :78·5년 :91·7년 :103·9년 :110-118 / 상태 AdminProductForm.tsx:68-71(plan3·5·7·9 ← rentalPlans["3년"…"9년"]), AdminProductFormTypes.ts:52-55·:95-98, 저장 useProductSave.ts:60-63(값 있는 칸만 rentalPlans 에), 가격표가 있으면 deriveRentalPlans(client/src/lib/productFormFee.ts:19-, 36→3년·60→5년·72→6년·84→7년)가 우선 / 손님 견적 client/src/lib/cartQuote.ts:70 `p.rentalPlans?.[\`${termToYears(term)}년\`] ?? p.monthlyFee`, client/src/lib/rentalTerm.ts:1 RENTAL_TERMS [36,60,72] / 가격 권한: 기존 제품 rentalPlans 변경은 대표만(server/db/productPriceGuard.ts priceFieldsChanged, PL-B4c), 서버 catalog.ts:98-103 은 rentalPlans 에 없는 약정 문서를 지운다 / 대사 화면 HqSettlementUpload.tsx(185줄) :22 matchHq mutation, :37 실행, :95 버튼 / 확정 API server/routers/partnerSettlementRouter.ts:136 confirmHq(presidentProcedure, 입력 hqReconcile.ts:56-59 `{ yearMonth: YYYY-MM, idempotencyKey }`, 대사 문서 없으면 PRECONDITION_FAILED).
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-PR1 — 안 쓰는 칸 숨김 + 약정 3·5·6·7년 + 대사 확정 버튼

## 공통 규칙
owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. 한글은 파일 편집 도구로, 커밋 전 diff 에 `??` 없는지 확인. 200줄 규칙. **실패하는 시험 먼저**. 하네스 포그라운드. 커밋 항목별 `feat(coway): PL-PR1-<번호> …` + REPORT(verify 원문 끝 40줄). **숨김은 화면에서만 — 코드·서버·데이터 삭제 금지.**

## 할 일
1. **숨김(A)**: AdminProductFormBasic.tsx 에서 대표 배지·추천 주거 형태·제품 크기(mm)·'AI 공간 합성 스튜디오 열기' 버튼과 모달을 렌더하지 않는다(상수 `SHOW_LEGACY_PRODUCT_FIELDS = false` 하나로 감싸 되살리기 쉽게). **값 보존**: 기존 제품의 badge·tags·dimensions·image 는 지금처럼 폼 상태에 실어 저장 때 그대로 보낸다(숨겼다고 지우거나 바꾸지 마라). 새 제품의 tags 기본값 ["원룸","투룸","다가구"] 자동 부여는 하지 않는다(빈 배열). 사진 '파일 업로드'·'이미지 라이브러리' 는 그대로.
2. **약정(D)**: 간단 요금 칸을 3년·5년·**6년**·7년으로(plan6 추가 ← rentalPlans["6년"], 저장 시 "6년"). 9년 칸은 숨기되 **기존 제품에 rentalPlans["9년"] 값이 있으면 폼 상태에 그대로 두고 저장 때 그대로 보낸다**(안 보내면 서버 catalog.ts:98 이 그 약정 문서를 지우고 팀장 저장은 가격 변경으로 거부된다). 가격표가 있는 제품은 지금처럼 deriveRentalPlans 결과 우선(변경 없음). 시험(productFormPayload.test.ts·AdminProductForm.pr1.test.tsx): 6년 입력 → payload rentalPlans["6년"] / 기존 9년 값이 있는 제품을 이름만 바꿔 저장 → rentalPlans 가 원본과 같음(9년 포함) / 팀장(canEditPrice false)이 기존 제품 저장 → 원본 rentalPlans 그대로(B4c 보존 동작 유지) / 숨긴 칸 4종이 렌더되지 않음 / 기존 badge·tags·dimensions 가 payload 에 원본 그대로.
3. **대사 확정(E)**: HqSettlementUpload.tsx 에서 대사(matchHq) 성공 결과가 화면에 있을 때 '이 달 정산 확정' 버튼(대표·개발자만 — 화면이 이미 쓰는 역할 판정 재사용, 없으면 admin.me role). 누르면 확인창("확정하면 이 달 지급 대상이 고정됩니다") → `partnerSettlement.confirmHq({ yearMonth, idempotencyKey })`(idempotencyKey 는 버튼을 처음 누를 때 한 번 만들어 재시도에도 같은 값 — crypto.randomUUID), 진행 중 비활성, 성공 시 "확정했습니다" 안내·결과 갱신, PRECONDITION_FAILED 는 서버 문구 그대로 표시. 200줄을 넘으면 버튼을 `HqConfirmButton.tsx` 새 파일로(owns 추가 허용, REPORT 에 적기). 시험: 대사 전엔 버튼 없음 / 팀장 화면엔 버튼 없음 / 확인 취소 → 호출 0 / 두 번 눌러도 같은 idempotencyKey / 진행 중 비활성.
4. 도움말 showroom.ts '/products' 문구에 숨긴 칸 언급이 있으면 지금 화면에 맞게 고치고, 대사 확정 안내가 필요한 도움말 화면이 owns 밖이면 REPORT 에 적고 넘어간다.

## 하지 마라 / 해도 된다
- 하지 마라: rentalTerm.ts·cartQuote.ts·서버 가격 로직 변경(손님에게 7년 노출은 사장님 결정 사항), 숨긴 필드의 값 삭제, 옛 부품 코드 삭제, confirmHq 서버 변경.
- 해도 된다: 새 시험 파일, HqConfirmButton.tsx 새 파일.
