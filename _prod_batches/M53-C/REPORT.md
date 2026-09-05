# M53-C 작업 완료 보고서: 에이전트 친화 정적 셸 (SEO/AI 크롤러)

## 4대 의사결정 카드

### 1. 결정 (Decision)
- `scripts/build-i18n-shells.mjs`를 확장하여 빌드 타임에 각 로케일(8개 언어: ko, en, ja, zh, vi, id, th, ms)별 `#root` 내부에 초기 정적 HTML 블록(사이트 대표 제목 `<h1>`, 핵심 안내 문구 3줄, 대표 제품 카테고리 목록, 16시 당일 접수 익일 배송 안내, 사업자 정보)을 주입하고, 구조화 데이터 스키마(`Organization`, `WebSite`, `FAQPage`, `Product`+`Offer`) JSON-LD를 빌드 시점에 완벽 삽입.
- 관리자 화면(`AdminSystemConfig.tsx`)에 "정적 셸 갱신" 버튼을 신설하고, `scripts/export-static-snapshot.mjs` 및 `systemConfigs.exportStaticSnapshot` tRPC 프로시저를 통해 FAQ 및 렌탈료 범위를 `shared/staticSnapshot.json`으로 안전하게 스냅샷 추출하도록 구현.
- 클라이언트 하이드레이션 시 중복 생성을 막기 위해 `ProductJsonLd.tsx`에 `data-static-products="true"` 사전 감지 방어 가드를 적용.
- 파트너스 리크루팅 사이트(`partners-recruiting/client/index.html`)에도 동일하게 `Organization` 및 `FAQPage` JSON-LD 구조화 데이터와 정적 `#root` 헤더를 탑재.
- 하네스 1계층에 `check-static-shell` 게이트(`scripts/check-static-shell.mjs`)를 등록하여 `<h1>` 정확히 1개, `application/ld+json` 2개 이상, `Organization` 존재, JSON 무결성을 상시 강제.

### 2. 이유 (Reason)
- 기존 CSR(Client-Side Rendering) 방식에서는 크롤러나 AI 에이전트가 JS를 번들 실행하기 전까지 빈 `<div id="root"></div>`만 노출되어 SEO 검색 랭킹 및 LLM 인덱싱(크롤러 접근성)에 치명적이었음.
- 빌드 타임에 언어별 정적 마크업과 스키마(`Organization`, `FAQPage`, `Product`)를 사전에 완전 렌더링함으로써 JS 비활성 크롤러도 사이트 핵심 정보와 렌탈 단가를 100% 즉시 수집 가능하도록 개선.

### 3. 제약 (Constraint)
- 모든 신규/수정 파일은 200줄 엄격 제한을 준수(`build-i18n-shells.mjs`: 156줄, `check-static-shell.mjs`: 101줄, `export-static-snapshot.mjs`: 124줄, `systemConfigs.ts`: 196줄, `AdminSystemConfig.tsx`: 69줄).
- 하드코딩 문구 금지: 8개 언어 사전(`locales/*.json`)의 실번역 키를 100% 참조하여 번역 일관성 유지.
- `npm run harness` 22/22 ALL PASS 및 `check-artifacts.mjs M53-C` 100% PASS 충족.

### 4. 다음 확인 (Next Action)
- M53-D: 정산 보드 실데이터 바인딩(`partnerSettlementRouter.listForMonth`) 및 파트너스/고객 홈 화면의 API 장애 시 공백 방지(우아한 실패 처리 & `ErrorBoundary`) 구현으로 진입.

---

## 신규 테스트 실패 및 복원 증빙 (Test Invalidation & Recovery)

### 1. 테스트 대상 컴포넌트
- `customer-home/client/src/components/ProductJsonLd.test.tsx`
- 테스트 항목: 정적 셸 스크립트(`data-static-products="true"`)가 이미 DOM에 존재할 때 클라이언트 `ProductJsonLd`의 중복 삽입 방어 가드 동작 검증.

### 2. 가드 코드 임시 제거 diff hunk
```diff
--- a/customer-home/client/src/components/home/ProductJsonLd.tsx
+++ b/customer-home/client/src/components/home/ProductJsonLd.tsx
@@ -37,3 +37,3 @@ export function ProductJsonLd({ products }: { products: any[] }) {
-  if (typeof document !== "undefined" && document.querySelector('script[type="application/ld+json"][data-static-products="true"]')) {
-    return null;
-  }
+  // if (typeof document !== "undefined" && document.querySelector('script[type="application/ld+json"][data-static-products="true"]')) {
+  //   return null;
+  // }
```

### 3. 실제 실패 콘솔 출력 (Failing Output)
```text
 FAIL  client/src/components/ProductJsonLd.test.tsx > M53-C & M34e: ProductJsonLd 컴포넌트 렌더링 및 중복 방지 검증 > 2. 중복 방어: 빌드 정적 셸(data-static-products) 존재 시 클라이언트 스크립트 미삽입
AssertionError: expected <script …(2)></script> to be null

- Expected: 
null

+ Received: 
<script
  id="client-product-jsonld"
  type="application/ld+json"
>
  [{"@context":"https://schema.org","@type":"Product","name":"정수기","description":"정수기 코웨이 공식 렌탈","sku":"p1","offers":{"@type":"Offer","price":30000,"priceCurrency":"KRW","availability":"https://schema.org/InStock","priceValidUntil":"2099-12-31","itemCondition":"https://schema.org/NewCondition"}}]
</script>

 ❯ client/src/components/ProductJsonLd.test.tsx:54:69
     52|     const { container } = render(<ProductJsonLd products={products} />);
     53| 
     54|     expect(container.querySelector("script#client-product-jsonld")).toBeNull();
       |                                                                     ^
     55|   });

 Test Files  1 failed (1)
      Tests  1 failed | 2 passed (3)
```

### 4. 복원 후 테스트 결과
- `customer-home/client/src/components/home/ProductJsonLd.tsx` 원상 복구 완료.
- `npx vitest run client/src/components/ProductJsonLd.test.tsx` 실행 결과: **3 passed (100% PASS)**.
