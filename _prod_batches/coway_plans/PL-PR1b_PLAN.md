---
intent: PL-PR1b — PL-PR1(plpr1 246fc43) 클로드 검수에서 owns 밖 시험 3건 실패. client/src/components/admin/AdminProductFormBasic.test.tsx 가 숨긴 'AI 공간 합성 스튜디오' 버튼·모달을 전제로 한다(2. 버튼 존재, 3·4. 모달 productImage 원본 보존/갱신). 숨김은 사장님 승인 사항이라 시험을 새 사실에 맞춘다. **plpr1 레인 위에서 이어서.**
risk: low
owns:
  - customer-home/client/src/components/admin/AdminProductFormBasic.test.tsx
  - _prod_batches/REPORT_PL-PR1b.md
owns_source: 클로드 확인(plpr1 246fc43, 전체 vitest) — AdminProductFormBasic.test.tsx "2. 'AI 공간 합성 스튜디오 열기' 버튼이 존재한다", "3. 원본 보존 — 같은 formData.id로 이미지만 변경 시 모달의 productImage 원본이 유지된다", "4. 원본 갱신 — formData.id 변경 시 모달의 productImage가 새 제품의 이미지로 갱신된다" 실패 / 숨김 스위치 client/src/components/admin/AdminProductFormBasic.tsx:9 `export const SHOW_LEGACY_PRODUCT_FIELDS = false`.
verify: cd customer-home && npx vitest run client/src/components/admin --testTimeout=30000 && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-PR1b — 제품 편집 시험을 숨김 사실에 맞춤

owns 밖 수정 금지(AdminProductFormBasic.tsx 등 코드 수정 금지), push 금지, 금고 접근 금지, BOM 금지. 커밋 1개 `fix(coway): PL-PR1b 제품 편집 시험 공간 합성 숨김 반영` + REPORT(verify 원문 끝 30줄). 하네스 포그라운드.

## 할 일
1. 시험 2 를 "SHOW_LEGACY_PRODUCT_FIELDS 가 false 면 'AI 공간 합성 스튜디오 열기' 버튼이 없다"로(queryByText → null). 같은 파일에 "대표 배지·추천 주거 형태·제품 크기(mm) 칸이 없다" 단언 1개 추가.
2. 시험 3·4 는 본문을 그대로 두고 `it.skipIf(!SHOW_LEGACY_PRODUCT_FIELDS)(…)` 로 바꾼다(스위치를 켜면 다시 돈다 — SHOW_LEGACY_PRODUCT_FIELDS 를 import). 본문 단언을 지우거나 바꾸지 마라.
