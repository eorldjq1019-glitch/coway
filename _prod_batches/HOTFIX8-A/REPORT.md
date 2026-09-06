# HOTFIX8-A REPORT: 상품 이미지 500 정정 (서버 정규화 + 프록시 404 + img 폴백)

## 1. 개요 및 근본 원인 (Problem & Rationale)
- **문제점**: 프로덕션 Firestore `products.published` 9종 상품의 `image` 필드가 실존하지 않는 `/manus-storage/product-<id>-real.png`를 가리키고 있었으며, `server/_core/storageProxy.ts`가 forge 미설정 시 HTTP 500을 반환하여 상품 이미지 요청이 전부 500 크래시를 유발함.
- **해결 방안**:
  1. `shared/productImageFallback.ts`를 신설하여 상품 이미지가 `/manus-storage/`로 시작하고 로컬 실파일이 없으면 R2 매니페스트(`shared/productImageManifest.json`)에서 카테고리/ID 슬러그에 해당하는 첫 번째 non-`_bg` `thumb` webp URL(`https://...r2.dev/products/<slug>/...thumb.webp`)로 정규화 대체.
  2. `server/db/catalog.ts`의 `fetchCatalogProducts` 반환 직전에 `normalizeProductImage`를 적용하여 DB 쓰기 없이 조회 시점에 클린한 URL을 전달.
  3. `server/_core/storageProxy.ts`에서 forge 미설정 시 기존 HTTP 500에서 HTTP 404 및 `Cache-Control: no-store` 반환으로 전환.
  4. 클라이언트 전용 훅 `useProductImageFallback`을 신설하고 `<img src={product.image}>`를 직접 사용하는 홈/쇼룸/비교/어드민 컴포넌트(`CartProductList`, `RoomSheet`, `ProductCompareSheet`, `BudgetSlider`, `AdminSceneEditor`, `CustomerPortal`)에 `onError` 폴백 배선 완료.

## 2. owns 소유권 대조 및 수정 파일 목록
- `customer-home/server/db/catalog.ts` (정규화 적용)
- `customer-home/server/_core/storageProxy.ts` (404 no-store)
- `customer-home/shared/productImageFallback.ts` (신규 유틸)
- `customer-home/shared/productImageFallback.test.ts` (신규 단위 테스트)
- `customer-home/server/storageProxy.test.ts` (신규 프록시 404 테스트)
- `customer-home/server/products.published.fallback.test.ts` (신규 통합 테스트)
- `customer-home/client/src/hooks/useProductImageFallback.ts` (신규 훅)
- `customer-home/client/src/components/home/1an/CartProductList.tsx` (onError 배선)
- `customer-home/client/src/components/home/RoomSheet.tsx` (onError 배선)
- `customer-home/client/src/components/home/ProductCompareSheet.tsx` (onError 배선)
- `customer-home/client/src/components/home/1an/BudgetSlider.tsx` (onError 배선)
- `customer-home/client/src/pages/AdminSceneEditor.tsx` (onError 배선)
- `customer-home/client/src/pages/CustomerPortal.tsx` (onError 배선)
- `_prod_batches/HOTFIX8-A/REPORT.md`

## 3. Vitest 테스트 전후 수
- **이전 (Baseline)**: Test Files 177 passed | 3 skipped (180), Tests 715 passed | 3 skipped (718)
- **이후 (HOTFIX8-A)**: Test Files 180 passed | 3 skipped (183), Tests 722 passed | 3 skipped (725)
- **순증**: +3 Test Files, +7 Passed Tests (100% Pass)

## 4. `products.published` 엔드포인트 응답 원문 (curl / fetch)
- **HTTP Status**: 200 OK
- **응답 9개 상품 image JSON**:
```json
[
  {
    "id": "air-purifier",
    "image": "https://pub-fa95750d40da48a88dbc112bd28afeed.r2.dev/products/air/p-d2da38b9/AP-1522C_c-f0960a.thumb.webp"
  },
  {
    "id": "massage-chair",
    "image": "https://pub-fa95750d40da48a88dbc112bd28afeed.r2.dev/products/massage/p-a4ebf1f6/MC-B03_br.thumb.webp"
  },
  {
    "id": "water-purifier",
    "image": "https://pub-fa95750d40da48a88dbc112bd28afeed.r2.dev/products/purifier/p-cff6d970/CHP-5700R_c-11e4ce.thumb.webp"
  },
  {
    "id": "induction",
    "image": "https://pub-fa95750d40da48a88dbc112bd28afeed.r2.dev/products/induction/p-6af21452/CUP-30KS_c-6f4029.thumb.webp"
  },
  {
    "id": "bidet",
    "image": "https://pub-fa95750d40da48a88dbc112bd28afeed.r2.dev/products/bidet/p-325e1e48/BAS51-A_ssl.thumb.webp"
  },
  {
    "id": "water-softener",
    "image": "https://pub-fa95750d40da48a88dbc112bd28afeed.r2.dev/products/softener/p-d1693ca2/BB17-A_gr.thumb.webp"
  },
  {
    "id": "mattress",
    "image": "https://pub-fa95750d40da48a88dbc112bd28afeed.r2.dev/products/mattress/p-e82d78c0/CMK-SE01_c-7f1d8c.thumb.webp"
  },
  {
    "id": "style-care",
    "image": "https://pub-fa95750d40da48a88dbc112bd28afeed.r2.dev/products/style/p-e2f10fa3/FAD-01S_c-e7b28b.thumb.webp"
  },
  {
    "id": "dehumidifier",
    "image": "https://pub-fa95750d40da48a88dbc112bd28afeed.r2.dev/products/dehumidifier/p-57110594/APD-1025E_gr.thumb.webp"
  }
]
```

## 5. storageProxy 404 및 보안 테스트 원문
```
 ✓ server/storageProxy.test.ts (2 tests) 27ms
   - forge 미설정 시 GET /manus-storage/* 요청에 대해 404 Not found 및 Cache-Control: no-store 반환
   - 상위 경로 순회(..) 공격 차단 (400 Bad Request)
```

## 6. 되돌리면 실패하는 Revert Diff
```diff
--- a/customer-home/server/_core/storageProxy.ts
+++ b/customer-home/server/_core/storageProxy.ts
@@ -31,8 +31,8 @@
     }
 
     if (!ENV.forgeApiUrl || !ENV.forgeApiKey) {
-      res.set("Cache-Control", "no-store");
-      res.status(404).send("Not found");
+      res.status(500).send("Storage proxy not configured");
       return;
     }
```
위 diff 적용 시 `storageProxy.test.ts`에서 404가 아닌 500이 반환되어 테스트 실패.
또한 `customer-home/server/db/catalog.ts`에서 `result.map(normalizeProductImage)`를 제거하면 `products.published.fallback.test.ts`에서 `/manus-storage/` 문자열이 그대로 남아 정규화 테스트 실패.
