---
intent: 고객앱 보완 5건 묶음(모바일 375 우선) — (1) C8 이후 가로로 넓은 제품이 화면을 지나치게 차지한다(인덕션 폭 77.9%), (2) 제휴카드 할인액이 15,000원과 13,000원으로 갈려 **고객에게 서로 다른 최종가**가 보인다, (3) 데이터 일부가 비면 홈·고객 포털·공유 플랜이 백지가 되는 크래시 후보 3곳, (4) 견적 PDF·PNG에 지어낸 조직명이 인쇄되고 공개 도메인이 4개로 흩어져 있다, (5) 모바일에서 제품명·오류 문구가 잘려 읽을 수 없다
risk: high
owns:
  - customer-home/client/src/components/home/1an/roomAnchors.ts
  - customer-home/client/src/components/home/1an/roomAnchors.test.ts
  - customer-home/client/src/lib/pdfEstimateUtils.ts
  - customer-home/client/src/lib/quoteImage.ts
  - customer-home/client/src/lib/cardDiscount.ts
  - customer-home/client/src/lib/cardDiscount.test.ts
  - customer-home/client/src/lib/productPricingWarnings.ts
  - customer-home/client/src/lib/homeQuiz.ts
  - customer-home/client/src/components/home/EstimateReceiptWidget.tsx
  - customer-home/client/src/components/home/1an/BudgetSlider.tsx
  - customer-home/client/src/components/home/1an/MobileProductModelSheet.tsx
  - customer-home/client/src/components/home/1an/MobileProductModelSheetDetail.tsx
  - customer-home/client/src/components/home/1an/SizeCompareOverlay.tsx
  - customer-home/client/src/components/home/1an/HousingSelectionScreen.tsx
  - customer-home/client/src/components/home/CatalogUnavailable.tsx
  - customer-home/client/src/hooks/useHomeProducts.ts
  - customer-home/client/src/pages/CustomerPortal.tsx
  - customer-home/client/src/pages/SharedPlanPage.tsx
  - customer-home/client/src/pages/PartnerPortal.tsx
  - customer-home/client/src/components/portal/PortalQuoteCard.tsx
  - customer-home/client/src/**/*.test.ts*
  - customer-home/server/routers/partnerPortal.ts
  - customer-home/server/db/crmDispatcher.ts
  - customer-home/server/**/*.test.ts
  - customer-home/scripts/check-hardcoded-money.mjs
  - customer-home/scripts/harness.mjs
  - _prod_batches/C9/**
verify: cd customer-home && node scripts/check-artifacts.mjs C9 && npx vitest run && npm run check && npm run build && npm run harness && python ../_prod_batches/C9/check_customer_fixes.py
attempt: 1
prior_failure:
  - C8 게이트는 높이만 봤고 폭이 78%까지 벌어져도 통과했다. 이번 게이트는 폭 상한과 면적 편차를 함께 본다
  - 금액 상수가 파일마다 갈린 것을 하네스가 못 잡았다. 정적 게이트를 추가한다
open:
  - none
---
# C9 — 고객앱 묶음 보완 (모바일 375 우선)

## 공통 규칙
재해석 금지. 미커밋 변경 원복 금지. push 금지. 세컨드브레인 접근 금지. 이미지·배경·앵커 좌표(`bottomY`·`centerX`) 수정 금지. **모바일 375가 주력**이므로 모든 화면 판정은 375 기준을 먼저 만족해야 한다. 8개 로케일 문자열을 새로 만들면 실번역을 채울 것. 검증 포그라운드. 커밋 1개 `C9: 제품 폭 상한·할인액 단일화·크래시 가드·조직명/도메인 정리·모바일 잘림 해소`. REPORT는 명령 출력 원문.

## 사실(클로드 확인, 파일:줄)
- 폭 편차: `_prod_batches/C8/gate_results.json` 46행 실측. 높이 0.333~0.340으로 균일하나 폭 0.136~0.779. 0.55 초과는 induction 0.779, massage 0.644, air 0.581.
- 할인액 불일치: `lib/pdfEstimateUtils.ts:24` `CARD_DISCOUNT = 15000`, `components/home/EstimateReceiptWidget.tsx:22,96` `15000`, `components/home/1an/BudgetSlider.tsx:33` `cardDiscountAmount: 13000`, `lib/productPricingWarnings.ts:76` `minCardDiscount = 13000`, `components/home/1an/MobileProductModelSheetDetail.tsx:59-60` `15000` 폴백. 정본은 `trpc.pricingRules.get`의 `cards[].tiers[].discount`이고 `components/home/DiscountBenefitBanner.tsx:35`가 이미 그것을 쓴다.
- 크래시 후보: `hooks/useHomeProducts.ts:29-32` `product.positions.desktop.left` 가드 없음. `pages/CustomerPortal.tsx:76,101,106` `item.planJson.productIds`·`monthlyTotal.toLocaleString()`·`new Date(item.preferredAt)` 가드 없음. `pages/SharedPlanPage.tsx:70,100` 동일.
- 조직명·도메인: `lib/pdfEstimateUtils.ts:22` `"코웨이 지점 공식 직영점"`, `lib/quoteImage.ts:112-113` `"코웨이 본사 직영 사업단"` 등. `server/routers/partnerPortal.ts:33` `https://coway.live/?rc=`, `server/db/crmDispatcher.ts:21` SMS 본문 `https://coway.shop/?ref=consult` — **두 도메인이 다르다**.
- 모바일 잘림: `1an/MobileProductModelSheet.tsx:115` `truncate w-20`(80px 모델명), `home/CatalogUnavailable.tsx:20` 오류 문구 `truncate`, `1an/SizeCompareOverlay.tsx:76` `max-w-[100px]`, `1an/HousingSelectionScreen.tsx:126` `max-w-[130px]`.
- 근거 없는 순위 문구: `lib/homeQuiz.ts:77` `"코웨이 1위 베스트셀러 …"`.
- `pages/PartnerPortal.tsx:52-103` 로딩 분기 없음 → 접속 순간 0건·0원이 실값처럼 보인다.

## 할 일(순서대로, 각 단계 후 테스트 통과 유지)
### A. 제품 폭 상한
1. `roomAnchors.ts`에 `export const MAX_CONTENT_WIDTH_PCT = 50;` 추가. 눕는 4종(`mattress`·`bed-frame`·`massage-bed`·`onebody`)의 상한은 62%.
2. 규칙: **높이 34%로 맞추되 콘텐츠 폭이 상한을 넘으면 폭 기준으로 다시 맞춘다**(높이는 그만큼 작아진다). 눕는 제품은 폭 58%, 상한 62%.
3. `UNIFORM_HEIGHT_PCT = 34`·`LYING_CATEGORY_WIDTH_PCT = 58`은 값 변경 금지. C7 선래스터·`committedScale` 구조 변경 금지.
4. 테스트 4케이스(세로 긴 bbox·가로 넓은 bbox·눕는 제품·상한 경계), 기대값 숫자 리터럴 고정.

### B. 할인액 단일화
5. `lib/cardDiscount.ts` 신설: `getCardDiscount(pricingRules, opts?) → number`. 우선순위는 (1) `pricingRules.cards[].tiers[].discount` 중 조건에 맞는 값, (2) 값이 없으면 **0** 반환. **하드코딩 기본값 금지**(15000·13000 모두 삭제).
6. 위 5개 소비처를 전부 `getCardDiscount`로 교체. 할인액을 알 수 없으면 금액을 지어내지 말고 "제휴카드 할인은 상담 시 안내"로 표기한다(문구는 8개 로케일 실번역).
7. **게이트** `scripts/check-hardcoded-money.mjs`: `client/src`·`server`(테스트 제외)에서 `13000|15000|180000|100000` 같은 금액 리터럴이 **가격 계산 경로 파일**(위 owns의 lib·components/home·1an)에 있으면 FAIL(허용 목록은 스크립트에 명시). 하네스 1계층에 등록. 깨뜨려 확인(임시로 `const x = 15000;` 넣어 FAIL 출력 후 되돌림, 출력 REPORT에).

### C. 크래시 가드
8. `useHomeProducts.ts:29-32`: `positions`·`desktop`·`mobile`이 없으면 기본값(`left:50, top:50`)으로 대체하고 콘솔 경고 없이 렌더한다. 홈이 절대 죽지 않게.
9. `CustomerPortal.tsx`·`SharedPlanPage.tsx`: `planJson`·`productIds`·`monthlyTotal`·`preferredAt` 전부 옵셔널 처리. 금액은 `formatWon`(이미 있음, `lib/formatMoney.ts`)으로, 날짜는 유효하지 않으면 "-"로.
10. `PortalQuoteCard.tsx:92,101`: `term` 없으면 약정 줄 자체를 숨기고, `afterCard` 없으면 "월 0원~" 대신 "상담 시 안내".
11. `PartnerPortal.tsx`: `isLoading` 분기 추가(스켈레톤 또는 "불러오는 중"). 0건·0원이 로딩 중에 보이지 않게.

### D. 조직명·도메인
12. `pdfEstimateUtils.ts:22`·`quoteImage.ts:112-113`의 조직명 하드코딩을 삭제하고 `systemConfigs.public`의 `business_info.companyName`을 쓴다(이미 `components/SiteFooter.tsx:21`이 사용). 값이 없으면 조직명 줄을 **출력하지 않는다**(지어내지 말 것).
13. `server/routers/partnerPortal.ts:33`과 `server/db/crmDispatcher.ts:21`의 도메인을 `systemConfigs`의 `site_url` 하나로 통일한다. 설정이 없으면 요청의 origin을 쓰고, 그것도 없으면 링크를 **넣지 않는다**.
14. `lib/homeQuiz.ts:77`의 "코웨이 1위 베스트셀러" 문구에서 근거 없는 순위 주장을 제거한다(예: "기본 추천 정수기").

### E. 모바일 잘림(375 우선)
15. `MobileProductModelSheet.tsx:115` 모델명 `truncate w-20` → 두 줄까지 허용(`line-clamp-2 w-full break-keep`). `CatalogUnavailable.tsx:20` 오류 문구 `truncate` 제거하고 줄바꿈 허용. `SizeCompareOverlay.tsx:76`·`HousingSelectionScreen.tsx:126`의 고정 max-width를 늘리거나 두 줄 허용.
16. 375에서 위 4곳의 텍스트가 잘리지 않는 것을 게이트로 확인한다.

## 게이트 `_prod_batches/C9/check_customer_fixes.py`
vite preview + Playwright chrome. **375×812(주력)** 과 1280×800.
- (a) 폭 상한: 하단바 8종 × 3주거형(23조합) 콘텐츠 폭 비율 ≤ 0.52(눕는 제품 0.55~0.62), 면적 최대/최소 ≤ 3배, 높이는 상한 미적용 행만 0.34±0.04. `capped` 표기.
- (b) 할인액: published를 mock해 `pricingRules`가 **없는** 상태로 홈·모델 시트·영수증 위젯을 열어 화면 텍스트에 `15,000`·`13,000`이 0건이고 "상담 시 안내" 문구가 보인다. `pricingRules`가 있는 상태에서는 그 값이 그대로 표시된다.
- (c) 크래시: `positions` 없는 상품, `planJson` 없는 상담, `monthlyTotal` 없는 공유 플랜 3종 mock으로 `/`·`/my-consultation/x`·`/plan/x`를 열어 ErrorBoundary 0건·콘솔 error 0건.
- (d) 조직명: 견적 PDF 생성 경로를 호출해 산출 텍스트에 "직영점"·"사업단" 0건.
- (e) 모بامイル 잘림: 15번 4개 요소의 `scrollWidth ≤ clientWidth + 2`.
- 스크린샷 23 + 8장 이상, 컨택트 시트 `contact_c9.png`.

## 산출물 명세(클로드 확정 — 한 글자도 바꾸지 말 것)
```json
"C9": {
  "files": ["_prod_batches/C9/REPORT.md", "_prod_batches/C9/check_customer_fixes.py", "_prod_batches/C9/contact_c9.png", "_prod_batches/C9/gate_results.json", "customer-home/client/src/lib/cardDiscount.ts", "customer-home/scripts/check-hardcoded-money.mjs"],
  "grep": [["customer-home/client/src/components/home/1an/roomAnchors.ts", "export const MAX_CONTENT_WIDTH_PCT = 50"],
           ["customer-home/client/src/lib/cardDiscount.ts", "export function getCardDiscount"],
           ["customer-home/scripts/harness.mjs", "check-hardcoded-money"],
           ["customer-home/client/src/lib/pdfEstimateUtils.ts", "^(?![^]*15000)[^]*$"],
           ["customer-home/client/src/components/home/1an/BudgetSlider.tsx", "^(?![^]*13000)[^]*$"],
           ["customer-home/client/src/lib/pdfEstimateUtils.ts", "^(?![^]*직영점)[^]*$"],
           ["customer-home/client/src/lib/quoteImage.ts", "^(?![^]*사업단)[^]*$"],
           ["customer-home/server/db/crmDispatcher.ts", "^(?![^]*coway\\.shop)[^]*$"],
           ["customer-home/server/routers/partnerPortal.ts", "^(?![^]*coway\\.live)[^]*$"],
           ["customer-home/client/src/pages/PartnerPortal.tsx", "isLoading"]],
  "wired": [], "absent": ["_prod_batches/C9/patch-artifacts.mjs"], "maxLines": [],
  "minCount": [["_prod_batches/C9/shots", 23]]
}
```

## 금지·허용
- 금액 기본값을 새로 만들지 말 것(0 또는 안내 문구). 단 서버 설정에서 읽은 값은 그대로 쓴다.
- 조직명·도메인을 코드에 새로 적지 말 것. 설정이 없으면 생략한다.
- 앵커 표의 `widthPct`·`bottomY`·`centerX` 수정 금지.
- 게이트가 통과하지 않는다고 판정 기준을 완화하지 말 것. 구현을 고쳐서 통과시켜라.
- 레이아웃 전면 변경 금지. 잘림 해소는 줄바꿈·폭 조정 수준으로.
