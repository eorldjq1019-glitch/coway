# PL-B4d 작업 완료 보고서 (REPORT)

## 1. 항목별 구현 및 판정

### ① 실패하는 시험 먼저 (products.priceRole.test.ts) — PASS
- `customer-home/server/products.priceRole.test.ts` (195줄, <=200줄 준수):
  - 기존 :162-165를 "팀장이 새 제품(p-new) monthlyFee 31900·priceTable·promotions 로 등록 → 성공, docStore 에 products/p-new 가 생기고 monthlyFee 31900" 검증으로 전환.
  - 신규 `it` 케이스 추가:
    - 팀장이 기존 제품 monthlyFee 변경 → FORBIDDEN·쓰기 0 (기존 expect 유지 및 강화)
    - 팀장이 기존 제품 priceTable만 변경 → FORBIDDEN·쓰기 0
    - 팀장이 기존 제품 promotions만 변경 → FORBIDDEN·쓰기 0
    - 지점장(branch_manager)이 새 제품 가격 넣어 등록 → 성공
    - 상담원(agent)은 upsert 자체가 거부(managerProcedure)
    - 팀장이 새 제품 등록 직후 같은 id로 가격 변경 시도 → FORBIDDEN (기존 제품 전환 검증)
  - 초기 TDD 실행 시 실패(3 failed) 확인 후 서버 구현을 통해 전건 PASS (22 passed).

### ② 서버 트랜잭션 내 새 제품 가격 검사 면제 (catalog.ts) — PASS
- `customer-home/server/db/catalog.ts` (172줄, <=200줄 준수):
  - line 87 조건을 `if (snap.exists && priceFieldsChanged(currentDoc, currentPlans, nextPricing) && !isPrivileged)`로 외과적 수정.
  - 새 문서(`!snap.exists`) 등록 시 팀장/지점장도 가격(월 요금·가격표·약정별 요금·프로모션)을 포함하여 등록 가능.
  - 기존 문서(`snap.exists`) 수정 시에는 대표/시스템 외 역할의 가격 필드 변경 차단 및 트랜잭션 쓰기 0회 원자적 유지.

### ③ 화면 새 제품 등록 시 가격 입력 활성화 (AdminProductForm.tsx) — PASS
- `customer-home/client/src/components/admin/AdminProductForm.tsx` (179줄, <=200줄 준수):
  - line 40: `const canEditPrice = Boolean(canR2) || !isEditing;` 적용.
  - 새 제품 등록(`!isEditing`)일 때는 비대표(`canR2=false`)라도 가격 입력 필드 및 가격표/프로모션 탭 활성화.
  - 기존 제품 수정(`isEditing`)일 때는 기존처럼 대표 전용 잠금 유지.
- `customer-home/client/src/components/admin/AdminProductForm.priceRole.test.tsx` (117줄, <=200줄 준수):
  - 기존 제품 편집 시 비대표 잠금 유지 검증 (`dummyExistingProduct` 주입).
  - "팀장(canR2=false)·새 제품(initialProduct 없음) → 가격 입력 활성화" it 추가 및 통과 (3 passed).

### ④ 도움말 주의사항 문구 갱신 (showroom.ts) — PASS
- `customer-home/client/src/lib/adminHelp/screens/showroom.ts` (52줄, <=200줄 준수):
  - line 16 문구 갱신: `"이미 등록된 제품의 가격(월 요금·가격표·약정별 요금·프로모션)은 대표만 바꿀 수 있습니다. 새 제품은 팀장도 가격을 넣어 등록할 수 있습니다."`
  - `node customer-home/scripts/check-admin-help.mjs` 검증 통과.

---

## 2. 수정한 파일 목록 (owns 대조 100% 일치)

| 파일 경로 | owns 여부 | 줄 수 (<=200) | 변경 내용 요약 |
|---|---|---|---|
| `customer-home/server/db/catalog.ts` | ✅ owns 포함 | 172줄 | `snap.exists` 조건 추가로 신규 등록 시 가격 권한 검사 면제 |
| `customer-home/server/products.priceRole.test.ts` | ✅ owns 포함 | 195줄 | 팀장/지점장 신규 등록 허용 및 기존 제품 재수정 FORBIDDEN 등 테스트 6종 확장 |
| `customer-home/client/src/components/admin/AdminProductForm.tsx` | ✅ owns 포함 | 179줄 | `canEditPrice = Boolean(canR2) \|\| !isEditing` 신규 등록 시 입력 허용 |
| `customer-home/client/src/components/admin/AdminProductForm.priceRole.test.tsx` | ✅ owns 포함 | 117줄 | 신규 등록 시 가격 활성화 및 기존 제품 수정 시 잠금 UI 테스트 |
| `customer-home/client/src/lib/adminHelp/screens/showroom.ts` | ✅ owns 포함 | 52줄 | 쇼룸 관리자 도움말 신규 등록 허용 안내 문구 반영 |
| `_prod_batches/REPORT_PL-B4d.md` | ✅ owns 포함 | 본 문서 | 작업 완료 보고서 |

---

## 3. verify 실행 결과 (Exit Code: 0)

실행 명령:
```bash
cd customer-home && npx tsc --noEmit -p . && npx vitest run server/products.priceRole.test.ts server/catalog.concurrency.test.ts server/prd1.test.ts server/db/pricingVersionBump.test.ts client/src/components/admin client/src/lib/productFormPayload.test.ts client/src/lib/adminHelp --testTimeout=20000 && node scripts/check-admin-help.mjs
```

실행 출력 (원문):
```
 RUN  v4.1.11 C:/tmp/plb4d/customer-home

Not implemented: navigation to another Document
Not implemented: navigation to another Document

 Test Files  83 passed (83)
      Tests  413 passed (413)
   Start at  13:59:26
   Duration  22.13s (transform 36.76s, setup 3.08s, import 98.88s, tests 36.45s, environment 101.41s)

✅ [check-admin-help] PASS: 관리자 도움말 원장·낡음 (check-admin-help)
```

Exit code: 0

---

## 4. 처리하지 못한 항목 / 범위 밖 발견 사항
- 처리하지 못한 항목: 없음 (전체 항목 100% 완료)
- 범위 밖이라 안 고친 발견 사항: 없음
