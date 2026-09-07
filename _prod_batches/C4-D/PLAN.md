---
intent: 시드 apply 후 프로덕션 확인 — Firestore 문서에는 `monthlyFee: null`·`variants` 391개(색상별)가 들어갔는데 `products.published` 응답은 `monthlyFee: 0`·`variants: []`로 나온다(서버 정규화가 null→0, variants 누락). 그래서 고객 화면이 "월 0원"·색상 칩 없음으로 보인다. 또 카테고리 라벨이 기존 기본 제품은 "의류관리기", 매니페스트는 "의류청정기"로 갈려 가전바·필터에서 따로 잡힌다
risk: medium
owns:
  - customer-home/server/routers/products.ts
  - customer-home/server/db/catalog.ts
  - customer-home/server/db/catalogSeedFromManifest.ts
  - customer-home/server/**/*.test.ts
  - customer-home/shared/categoryLabels.ts
  - customer-home/shared/categoryLabels.test.ts
  - customer-home/client/src/components/home/1an/{ShowroomRealsceneView,MobileProductModelSheet,MobileProductModelSheetDetail,ShowroomBottomApplianceBar}.tsx
  - customer-home/client/src/hooks/useApplianceModels.ts
  - customer-home/client/src/lib/applianceCategoryMap.ts
  - customer-home/client/src/**/*.test.ts*
  - customer-home/client/src/locales/*.json
  - _prod_batches/C4-D/**
verify: cd customer-home && node scripts/check-artifacts.mjs C4-D && npx vitest run && npm run check && npm run build && npm run harness
attempt: 1
prior_failure:
  - C4-B가 published 응답의 실제 페이로드를 확인하지 않고 "경량화"만 적었다. 이번엔 테스트가 published 응답 JSON에서 `monthlyFee: null`·`variants[0].colorName`을 단언한다
open:
  - none
---
# C4-D — published 페이로드 정합(가격 null·variants) + 카테고리 라벨 통일 (2026-09-08)

## 사실(클로드 확인, 프로덕션 coway-2026)
- Firestore `products/mf-p-cff6d970`: `monthlyFee: null`, `variants: [{id:"CHP-5700R-c-11e4ce", modelCode, colorName:"화이트", imageUrl…}]`, `source:"manifest"`, 총 136문서(manifest 127).
- `products.published` 응답 같은 문서: `monthlyFee: 0`, `variants: []`. → `server/db/catalog.ts`(또는 products 라우터)의 zod 스키마 `monthlyFee` default 0 / `variants` 미포함 정규화가 원인으로 보임(agy가 파일:행 특정).
- 카테고리 집계: "의류청정기" 2 + "의류관리기" 1(기본 제품). 가전바 `style` 슬러그는 "의류청정"으로 표기.

## 할 일
1. published 스키마: `monthlyFee: number | null`(null 유지), `variants`는 `{id, modelCode, colorName, thumbUrl}` 배열로 포함(풀 URL은 `variantDetail`). 가격 null이면 클라이언트 담기 카드·시트·요약 카드가 "가격 문의"(기존 문구 재사용)를 표시하고 월 합계에서는 제외 + "가격 미정 N종 제외" 각주.
2. 색상 칩: 실사 뷰 `VariantColorChips`가 published variants로 동작하고, 색상 선택 시 누끼가 해당 variant `thumbUrl`로 바뀜(bbox 균일 크기(C4-C)와 호환 — imageKey는 R2 경로).
3. 라벨 통일: `shared/categoryLabels.ts`의 `style` → **"의류청정기"** 하나로, 기존 기본 제품 문서의 "의류관리기"는 서버 조회 시 별칭 매핑(`CATEGORY_ALIASES`)으로 흡수(문서 수정 없음). 가전바·useApplianceModels·필터가 별칭을 인식. 테스트: 별칭 매핑 표 전수, published 집계에서 "의류관리기" 0.
4. 기본 하드코딩 9개(`DEFAULT_EXISTING_PRODUCTS`)와 매니페스트 문서가 **같은 모델**이면 중복 노출 금지 — published에서 `model`/`manufacturerModelNumber` 일치 시 매니페스트 문서를 우선하고 기본 문서는 숨김(가격은 기본 문서 값을 매니페스트 문서에 복사해 표시). 테스트: 중복 모델 0.
5. 테스트: published 라우터를 mock Firestore로 호출해 `monthlyFee === null`, `variants.length === 1`, `variants[0].colorName === "화이트"` 단언.
규칙: 재해석 금지. push 금지. 세컨드브레인 접근 금지. Firestore 쓰기 금지. 검증 포그라운드. 커밋 1개 `C4-D: published 가격 null·variants 포함, 카테고리 별칭 통일, 기본 제품 중복 숨김`. REPORT 원문(published 응답 샘플 JSON 포함).
