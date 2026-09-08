# 코웨이 제품·가격·쇼룸 이미지 통합 + 고객 경험 — 실행 플랜 M15~M28 (완료) (goal 모드용)

> 순서: M15 → M16 → M17 → M18 → M19 → M20 → M21 → M22 → M23 → M24 → M25 → M26 → M27 → M28. M29 이후는 NIGHT_PLAN_20260904.md. 프로젝트: `C:/Users/cs376/안티그래비티/코웨이/customer-home`. **`ADMIN_EXECUTION_PLAN_2.md` §0 실행 규칙을 그대로 적용한다**(재해석 금지, 순서대로, owns만 커밋, `check-artifacts` 필수, 200줄, 8개 로케일, push·세컨드브레인 금지). 진행 기록은 `_prod_batches/PROGRESS_ADMIN_2.md`에 이어서 적는다.
> 근거: 2026-09-03 코웨이 렌탈 가격 리서치. 제품별 가격 축은 **의무사용기간 × 관리방식(방문/셀프)** 두 개뿐이다. 관리주기(방문 4개월/셀프 6개월)는 관리방식의 파생값이다. 색상·설치유형은 가격 무관. 카드·자동이체·결합·선납·등록비·위약금은 전 제품 공통 전역 규칙.

## 선택 데이터가 없을 때의 동작 (전 배치 공통 — 있을 때만 상정한 구현은 FAIL)
관리자가 아직 안 채웠거나 일부만 채운 상태가 기본이다. 모든 기능은 아래 "없을 때" 열대로 동작해야 하고, 각 배치 테스트에 "없을 때" 케이스를 넣는다.
| 데이터 | 있을 때 | 없을 때 |
|---|---|---|
| 가격표 셀(약정×관리방식) | 그 값으로 계산 | 그 조합은 선택 불가(비활성)로 표시. 가격표 자체가 없으면 기존 `monthlyFee`·`rentalPlans`로 "월 ~원~"만 표시하고 약정 선택 UI 숨김 |
| 특판 셀 | 특판가 | 일반 셀로 대체, 배지 "일반가 적용" |
| 색상 옵션 | 칩 표시 | "기본" 색상 1개로 취급, 칩 UI 숨김 |
| 쇼룸 이미지(색상×주거) | 그 사진 | 기본 색상 같은 주거 → 같은 색상 다가구 → 기존 하드코딩 품목 사진. 화면은 항상 뭔가 보인다 |
| 제품 단독 사진(색상별) | 그 사진 | 제품 `image` |
| 프로모션 | 표시가·총액 반영 | 정상가만 |
| 치수 | 실제 축척 기능 | M22 §3b 표 |
| 카드 할인표 | 카드 비교·"카드 적용 시" 안내 | `DEFAULT_PRICING_RULES` 기본값(리서치 값). 카드 0개로 지우면 카드 UI 숨김 |
| 회사 로고·상담원 명함 | 견적서에 삽입 | 로고 자리 비움(공백 아님, 회사명 텍스트), 명함은 "담당: 미배정" |
| 진단 규칙·설치 규칙(`quizRules`·`installRules`) | 관리자 표 | 코드 기본 표 |
| 방문자 분석 저장소(Supabase) | Supabase | Firestore 폴백 |
| 상담 신청 스냅샷(옛 리드) | 조건·가격 표시 | `productIds`만 있는 옛 문서도 리드 상세가 깨지지 않고 "조건 미기록" 표시 |

## 현재 사실(직접 확인함)
- 제품 문서(`server/db/catalogTypes.ts` `Product`): `image` 1장, `monthlyFee` 1값, `rentalPlans?: Record<string, number>`(약정→월액, 관리방식 구분 없음), `sceneId`는 거실·주방 같은 공간 구분(원룸·투룸·다가구 아님).
- upsert 검증: `server/routers/products.ts:23 productUpsertInput`(zod). 파일 190줄.
- 쇼룸 주거별 배경: `client/src/components/home/1an/realsceneTypes.ts`에 파일 경로 하드코딩(`scene_studio_*`=원룸, `scene_tworoom_*`=투룸, `scene_center_*`=다가구, `apt84` 키). `resolveSceneImage(housing, appliance, modelId)`가 고름.
- 쇼룸 모델 시트: `MobileProductModelSheet.tsx:16 CATEGORY_MODELS` 상수(p1, a1… 가격·사진 하드코딩, 199줄). Firestore 제품은 `useHomeProducts.ts`(`products.published`)로 홈의 다른 목록에만 쓰임.
- 할인 설정: `AdminDiscountSettings.tsx`가 `systemConfigs` 키 `bundle_discount`, `affiliate_card`(카드 1종·on/off)만 편집. 견적 계산: `CartBenefitCalculator.tsx`, `EstimateReceiptWidget.tsx`, `DailyPriceBadge.tsx`가 `monthlyFee` 직접 사용.
- 상담 신청 입력: `consultations.ts:50 planJson.productIds[]`만 저장(선택 조건·가격 스냅샷 없음).
- 이미지 업로드: `AdminProductImageUpload.tsx`(R2 presign, 1장).

---

## M15 — 가격·색상·쇼룸 이미지 데이터 모델 + 견적 계산기 + 이관
**할 일**
1. `shared/pricing.ts`(zod 스키마, 서버·클라 공용):
   - `TermMonths = 36|60|72|84|108`, `CareType = "visit"|"self"`.
   - `Channel = "general"|"special"`(일반/특판). `PriceTable = { terms: TermMonths[], careTypes: { type, cycleMonths, label }[], cells: Record<"<channel>:<term>:<care>", { monthlyFee: number }>, autoDebitIncluded: boolean, version: number, updatedAt, updatedBy }`. 셀은 **정상가**(프로모션 미반영). `special` 셀이 없으면 계산기가 `general` 셀로 자동 대체한다(사장님 결정: 특판 가능하게, 없으면 일반가).
   - `Promotion = { id, label, kind: "halfPriceMonths"|"flatDiscountMonths"|"registrationWaived"|"installWaived", months?, amount?, terms: TermMonths[], channels: Channel[], from, to }`. 기간이 지나면 계산·표시에서 자동 제외(M18).
   - `Variant = { id, colorName, aliases: string[], productImage, status: "active"|"soldout"|"discontinued", isDefault }`. `soldout`은 쇼룸에 "품절" 표시만, `discontinued`는 쇼룸에서 숨기되 관리자 리드 상세에서는 계속 보인다. 제품 자체에도 `status` 같은 3값.
   - `SpecialCode = { code, label, channel: "special", validFrom, validTo, active }`(특판 코드. 고객이 입력하거나 링크 `?sp=<code>`로 들어오면 특판가 노출, 세션에 보관, 상담 신청 스냅샷에 `channel`·`specialCode` 기록).
   - `HousingId = "studio"|"tworoom"|"apt84"`, `SceneImages = Record<variantId, Partial<Record<HousingId, string>>>`.
   - `GlobalPricingRules = { autoDebitDiscount: 1000, registrationFee: 100000, registrationInstallments: 10, bundle: { newRate: 5, rerentRate: 3, simultaneousRate: 10, simultaneousRerentRate: 6, simultaneousWaivesRegistration: true }, prepay: { 12: 6, 24: 8, 36: 10 }, business: { 36: 3, 60: 5, 72: 6, 84: 7 }, penalty: { purifierGroupRate: 10, mattressGroupRate: 20 }, totalTermMap: { 36: 60, 60: 60, 72: 72, 84: 84, 108: 108 }, cards: { issuer, annualFee, tiers: { minSpend, discount }[], appliesMonths?, validUntil? }[] }`. 기본값 상수 `DEFAULT_PRICING_RULES`(리서치 값: 신한 13,000/17,000/30,000 등 9개 카드사, 구간 30/70/150만).
2. `shared/rentalQuote.ts` 순수 함수 `computeRentalQuote({ priceTable, promotions, rules, channel, term, careType, cardIssuer?, cardTier?, bundleCount, simultaneous, prepayMonths, isBusiness, manualDiscount?, signedAt })` → `{ channelUsed, monthlyFee, promoMonthlyFee, cardDiscount, bundleRule: "none"|"bundle"|"simultaneous", bundleDiscount, monthlyAfterCard, registrationFee, totalPayable, ownershipTransferMonth, penaltyAt(monthsUsed), rulesVersion, priceTableVersion }`. 카드·결합 할인은 월액보다 클 수 없다(0원 하한). 셀이 없으면 `null`(선택 불가). `manualDiscount`는 상담원이 통화 후 넣는 타사보상·재렌탈 할인(`{ kind: "tradeIn"|"rerent", monthlyAmount, months, note }`, 고객 화면에서는 입력 불가, M19). `minMonthlyFee(priceTable, channel)`도 export(목록 "월 ~원~"용).
3. `server/db/catalogTypes.ts`·`productUpsertInput`에 `priceTable`, `promotions[]`, `variants[]`, `sceneImages` 추가(전부 optional, 기존 `monthlyFee`·`image`·`rentalPlans`는 유지 — 하위 호환). 검증은 새 파일 `server/db/productPricingSchema.ts`에 두고 `products.ts`에서 import(200줄 보호). `variants`는 `isDefault` 정확히 1개, `aliases` 소문자 정규화.
4. `systemConfigs` 키 `pricing_rules`(`GlobalPricingRules`, `version` 포함) 읽기/쓰기 프로시저 `pricingRules.get`(public, 없으면 `DEFAULT_PRICING_RULES`) / `pricingRules.save`(`presidentProcedure` = 사장·개발자, 저장마다 `version+1` + 감사로그 + `pricing_rules_history/{version}` 문서). 특판 코드 CRUD `pricingRules.specialCodes.*`(president). 새 파일 `server/routers/pricingRules.ts`, `server/db/pricingHistory.ts`, `routers.ts` 등록. 제품 가격표 저장(`products.upsert`)도 `priceTable.version+1` + `products/{id}/priceHistory/{version}` + 감사로그.
5. 이관 `scripts/migrate-product-pricing.mjs`(기본 dry-run, `--apply`): 각 제품에 `variants=[{ id:"default", colorName:"기본", isDefault:true, productImage:image }]`, `priceTable`은 `rentalPlans`가 있으면 약정별 `visit`·`self` 같은 값으로, 없으면 `monthlyFee`를 `60:visit` 한 셀로. `sceneImages.default`는 `realsceneTypes.ts`의 표를 품목(category→appliance 매핑표는 스크립트 안에 명시)으로 대응해 채운다. 결과 `scripts/migrate-product-pricing.report.json`. **이번 계약에서 실행하지 않는다.**
6. 테스트 `shared/rentalQuote.test.ts`: 아이콘 정수기 3 표(3/5/6/7년 × 방문/셀프 8셀) 입력 → 7년 셀프 14,450 + 신한 30만 구간 → 1,450; 150만 구간 → 0(음수 금지); 3년 약정 소유권 이전 60개월; 위약금 정수기군 10%·매트리스군 20% 산식; 셀 없음 → null; 반값 N개월 프로모션 총납부액; 기간 지난 프로모션 무시; 특판 셀 없으면 일반 셀 대체(`channelUsed:"general"`); 결합 2대 5% vs 동시구매 10%+등록비 면제 중 하나만; `manualDiscount` 반영. `server/productPricingSchema.test.ts`: isDefault 2개 거부, 알 수 없는 housing 거부, `discontinued` 기본 색상 거부.
7. 하네스 게이트: `scripts/harness/02-business-guard.ts`에 "렌탈 견적 산식(computeRentalQuote)" 게이트 추가 — 아이콘 정수기 3 표로 7년 셀프+신한 30만 → 1,450, 150만 → 0, 특판 셀 없음 → 일반가 대체를 실제 함수 호출로 검사(esbuild 런타임 게이트, 문자열 검사 금지). 기존 게이트 약화 금지.
8. `server/seedProducts.ts`를 새 스키마(색상 2개·가격표 8셀·쇼룸 이미지)로 갱신해 개발·프리뷰에서 바로 보이게 한다. `quoteSnapshot`에 `validUntil`(프로모션 종료일과 가격표 버전 기준 중 빠른 날, 기본 30일)을 둔다.
**owns**: `customer-home/shared/{pricing,rentalQuote}.ts`, `customer-home/shared/rentalQuote.test.ts`, `customer-home/server/db/{catalogTypes,productPricingSchema,pricingHistory,catalogMutations}.ts`, `customer-home/server/productPricingSchema.test.ts`, `customer-home/server/routers/{products,pricingRules}.ts`, `customer-home/server/routers.ts`, `customer-home/server/seedProducts.ts`, `customer-home/scripts/harness/02-business-guard.ts`, `customer-home/scripts/migrate-product-pricing.mjs`
**verify**: `cd customer-home && npm test -- shared/rentalQuote.test.ts server/productPricingSchema.test.ts && node scripts/check-artifacts.mjs M15 && npm run harness`

---

## M16 — 관리자 제품 폼 개편(색상·쇼룸 이미지 표·가격표·프로모션) + 전역 가격 규칙 화면
**할 일**
1. 제품 폼을 탭으로: 기본정보(기존) / **색상** / **쇼룸 이미지** / **가격표** / **프로모션**. `AdminProductForm.tsx`(151줄)는 탭 전환만 하고 각 탭은 새 파일.
2. `AdminProductVariantsTab.tsx`: 색상 추가·삭제·기본 지정·상태(판매중/품절/단종)·별칭(쉼표 구분)·단독 사진 1장(`AdminProductImageUpload` 재사용). 색상 0개면 저장 시 "기본" 1개 자동 생성. 기본 정보 탭에 제품 상태(판매중/품절/단종)도 추가.
3. `AdminProductSceneImagesTab.tsx`: 세로 색상 × 가로 원룸·투룸·다가구 **표**. 칸 클릭 → 1장 업로드. 표 위 드롭존에 여러 장 → `client/src/lib/sceneImageMatcher.ts`의 `export function matchSceneImageFile(fileName, variants): { variantId, housing } | null`이 파일명에서 **색상 토큰**(색상명·별칭·black/white 등)과 **주거 토큰**(원룸·studio / 투룸·tworoom / 다가구·apt84·84)을 찾아 칸에 배치(순서·구분자 무관, 대소문자 무시). 둘 중 하나라도 못 찾으면 "미배치" 목록에 두고 손으로 칸에 끌어 넣기. 이미 찬 칸은 덮어쓰기 확인. 빈 칸은 "대체 중: <어느 사진>" 표시(대체 순서: 기본 색상 같은 주거 → 같은 색상 다가구 → 하드코딩 품목 기본).
4. `AdminProductPriceTableTab.tsx`: 채널 탭(일반/특판, 특판은 비워 두면 "일반가 적용" 표시) + 약정 옵션 체크(36/60/72/84/108) + 관리방식 행(방문 4개월·셀프 6개월, 라벨·주기 편집) → 조합 그리드 자동 생성, 셀에 정상 월액 입력, 엑셀 붙여넣기(탭 구분) 지원, "다른 제품에서 가격표 복사" 셀렉트. 자동이체 포함 여부 토글. 변경 이력(버전·일시·누가) 접이식 목록. 기존 `AdminProductFormPricingAndSpecs`의 `monthlyFee` 입력은 "표시 최저가(자동)"로 바꾸고 `minMonthlyFee`로 계산해 저장(하위 호환).
5. `AdminProductPromotionsTab.tsx`: 프로모션 목록(유형·개월·금액·적용 약정·채널·기간). 기간 겹침·종료 상태 표시.
6. `AdminPricingRules.tsx`(`/admin/pricing-rules`, `RoleGate minRole="president"`(사장·개발자), 사이드바 "가격 규칙"): 카드 할인표(카드사 행 × 구간 열, 추가·삭제), 자동이체·등록비·결합·선납·사업자·위약금 값 편집, 특판 코드 목록(코드·라벨·기간·활성), 규칙 변경 이력. `AdminDiscountSettings.tsx`의 `affiliate_card`·`bundle_discount`는 이 화면으로 흡수하고 기존 키는 읽기 호환만 유지.
6c. 업로드 자동 최적화: 제품·쇼룸 이미지 업로드 경로(`server/storage.ts` presign 이후 서버 경유 확정 단계 또는 클라이언트 캔버스)에서 긴 변 2000px 이하로 리사이즈하고 WebP 사본을 함께 R2에 올린다(`sharp`는 M10에서 devDependency로 들어오므로 여기서는 dependency로 승격). 원본 보존. 문서에는 `{ src, webp, width, height }`를 저장하고 화면은 `<picture>`로 WebP 우선.
6b. 저장 전 검증 `client/src/lib/productPricingWarnings.ts`(순수 함수): 빈 셀, 카드 최저 구간 할인이 월액 이상인 셀(0원 표시 안내), 기본 색상에 쇼룸 이미지 없음, 프로모션 기간 겹침·종료, 단종 색상이 기본. 경고는 저장을 막지 않고 목록으로 보여 준다(빈 셀은 "선택 불가"가 되는 것뿐이므로).
7. 테스트 `client/src/lib/sceneImageMatcher.test.ts`: `정수기2 블랙 원룸.jpg`→(black, studio), `studio_white.png`→(white, studio), `84평 화이트.jpg`→(white, apt84), 토큰 없음→미배치, 별칭 매칭. `client/src/lib/productPricingWarnings.test.ts`: 위 경고 5종.
8. 로케일 `productForm.variants.*`, `productForm.sceneImages.*`, `productForm.priceTable.*`, `productForm.promotions.*`, `pricingRules.*`, `productStatus.*`.
**owns**: `customer-home/client/src/components/admin/{AdminProductForm,AdminProductFormBasic,AdminProductFormPricingAndSpecs,AdminProductVariantsTab,AdminProductSceneImagesTab,AdminProductPriceTableTab,AdminProductPromotionsTab,AdminDiscountSettings,AdminSidebar}.tsx`, `customer-home/client/src/components/admin/AdminProductFormTypes.ts`, `customer-home/client/src/pages/AdminPricingRules.tsx`, `customer-home/client/src/components/admin/pricing/**`, `customer-home/client/src/lib/{sceneImageMatcher,productPricingWarnings}.ts`, `customer-home/client/src/lib/{sceneImageMatcher,productPricingWarnings}.test.ts`, `customer-home/client/src/App.tsx`, `customer-home/server/storage.ts`, `customer-home/server/_core/storageProxy.ts`, `customer-home/client/src/components/admin/AdminProductImageUpload.tsx`, `customer-home/package.json`, `customer-home/package-lock.json`, `customer-home/client/src/locales/*.json`
**verify**: `cd customer-home && npm test -- client/src/lib/sceneImageMatcher.test.ts client/src/lib/productPricingWarnings.test.ts && node scripts/check-artifacts.mjs M16 && npm run harness`

---

## M17 — 쇼룸·견적·상담 신청 연결 (하드코딩 제거)
**할 일**
1. `useHomeProducts.ts`의 `mapToHomeProduct`에 `variants`, `sceneImages`, `priceTable`, `promotions`, `minMonthlyFee`를 실어 홈 전체가 Firestore 제품을 쓰게 한다.
2. `MobileProductModelSheet.tsx`의 `CATEGORY_MODELS` 상수 삭제 → 카테고리별 Firestore 제품 목록. 색상 칩(`client/src/components/home/1an/VariantColorChips.tsx`), 약정·관리방식 선택(`RentalTermPicker.tsx`; 셀 없는 조합은 비활성), 가격은 `computeRentalQuote` 결과(월액, "카드 적용 시 ~원"은 `pricingRules` 카드 중 최저 구간 기준 안내). 상세는 새 파일로 분리해 199줄 초과 금지.
3. 배경 이미지: `realsceneTypes.ts`에 `resolveProductSceneImage(product, variantId, housing)`(제품 `sceneImages` → 대체 순서 → 기존 하드코딩 표)를 추가하고 `ShowroomRealsceneView`가 이것을 쓴다. 기존 표는 fallback으로만 남긴다.
4. 견적 위젯(`CartBenefitCalculator`, `EstimateReceiptWidget`, `DailyPriceBadge`)이 `monthlyFee` 대신 `computeRentalQuote`를 쓴다. 규칙은 `systemConfigs.getPricingRules`(60초 캐시).
5. 장바구니·상담 신청: `useHomePlan`의 선택 항목을 `{ productId, variantId, term, careType }`로 확장(기존 `productIds[]`는 유지해 하위 호환). 장바구니 2대 이상이면 `computeRentalQuote`의 결합 규칙(2대↑ 5% / 동시구매 10%+등록비 면제, 둘 중 유리한 것 하나)을 자동 적용하고 "적용된 할인: …"을 `CartBenefitCalculator`에 표시. `consultations.ts` 입력 `planJson.items[]` + `quoteSnapshot`(항목별 월액·카드 후·결합 규칙·총납부·소유권 이전·`channel`·`specialCode`·`rulesVersion`·`priceTableVersion`)을 zod로 받아 문서에 저장. 관리자 리드 상세(`AdminLeadDetailDrawer`)에 선택 조건·스냅샷 표시.
5b. 특판 코드 진입: `client/src/lib/specialChannel.ts` — URL `?sp=<code>` 또는 홈 하단 "특판 코드 입력"에서 `pricingRules.validateSpecialCode`(public)로 확인 → sessionStorage 보관 → 전 화면이 `channel:"special"`로 계산, 상단에 "특판가 적용 중: <라벨>" 배지. 무효·만료 코드는 안내 후 일반가.
5c. 공유·견적서: `sharePlan.create/resolve`가 항목의 `variantId·term·careType·channel`까지 실어 나르고, `EstimateReceiptWidget`의 PDF(`pdfEstimateUtils`)가 새 견적 결과(약정·관리방식·카드 후 월액·총납부)를 출력한다.
6. 테스트 `client/src/lib/resolveProductSceneImage.test.ts`(대체 순서 4단계), `server/consultations.quote.test.ts`(스냅샷 저장·items 검증·특판 코드 무효 시 general 강제), `client/src/lib/specialChannel.test.ts`(코드 파싱·만료).
7. 로케일 `showroom.variant.*`, `showroom.term.*`, `quote.*`, `special.*`(고객 화면이므로 8개 로케일 번역).
**owns**: `customer-home/client/src/hooks/{useHomeProducts,useHomePlan}.ts`, `customer-home/client/src/components/home/1an/{MobileProductModelSheet,ShowroomRealsceneView,VariantColorChips,RentalTermPicker,MobileProductModelSheetDetail,CartBenefitCalculator,realsceneTypes}.{ts,tsx}`, `customer-home/client/src/components/home/common/DailyPriceBadge.tsx`, `customer-home/client/src/components/home/{EstimateReceiptWidget,SpecialCodeEntry}.tsx`, `customer-home/client/src/pages/Home.tsx`, `customer-home/client/src/lib/{specialChannel,pdfEstimateUtils}*.ts`, `customer-home/client/src/lib/{resolveProductSceneImage,specialChannel}.test.ts`, `customer-home/server/routers/{consultations,sharePlan,pricingRules}.ts`, `customer-home/server/db/crm.ts`, `customer-home/server/consultations.quote.test.ts`, `customer-home/client/src/components/admin/AdminLeadDetailDrawer.tsx`, `customer-home/client/src/locales/*.json`
**verify**: `cd customer-home && npm test -- client/src/lib/resolveProductSceneImage.test.ts client/src/lib/specialChannel.test.ts server/consultations.quote.test.ts && node scripts/check-artifacts.mjs M17 && npm run harness`

---

## M18 — 가격 운영 고도화 (이력 조회·프로모션 자동 만료·엑셀 일괄·상태 반영)
**할 일**
1. 프로모션 자동 만료: 관리자 진입 시(G9b `useRunDuePublications` 방식) `pricingRules.expirePromotions`(manager)가 종료일 지난 프로모션을 `expired`로 표시하고 감사로그. 종료 7일 전 프로모션은 팀장 알림 문서(M1 `notifications` 재사용, 하루 1회).
2. 엑셀 일괄: `pricingRules.exportPriceTables`(manager) → CSV(UTF-8 BOM, 행 = 제품 × 채널 × 약정 × 관리방식, 열 = 월액·자동이체포함·버전). `pricingRules.importPriceTables`(president) ← 같은 형식 업로드, **dry-run 미리보기**(변경 셀 수·신규 셀·오류 행)를 먼저 보여 주고 확인 후 적용, 제품마다 `version+1` + 이력. 화면 `AdminPriceTableBulk.tsx`를 가격 규칙 페이지 하위 탭에.
3. 이력 조회: `AdminPricingHistory.tsx` — 전역 규칙·제품 가격표 이력을 버전별 diff(바뀐 셀만)로, CSV 내보내기.
4. 상태 반영: 쇼룸에서 `soldout` 색상은 칩에 "품절" 표시·선택 불가, `discontinued` 색상·제품은 숨김. 관리자 리드 상세는 단종 제품도 이름·스냅샷을 그대로 보여 준다(제품 삭제 아님).
5. 가격표 예약 적용: 제품 가격표·전역 규칙 저장 시 `effectiveFrom`(선택)을 두고, 미래 날짜면 `pending` 버전으로 보관. 관리자 진입 시 `pricingRules.applyScheduled`가 도래한 버전을 현재로 승격(감사로그). 고객 화면은 항상 현재 버전만 본다. 가격표 탭에 "예약된 변경: 10-01부터" 배지.
6. 가격 변경 시 미처리 리드 플래그: 가격표·규칙 버전이 올라가면 `status`가 완료·취소가 아닌 리드 중 스냅샷 버전이 옛 것인 건에 `quoteOutdated: true` 표시(관리자 진입 시 계산, 지점 스코프). 리드 카드에 "견적가 변경됨" 배지, 상담원이 시뮬레이터(M19)로 재견적하면 해제.
7. 테스트 `server/pricingBulk.test.ts`: CSV 왕복(export→import 변경 0), 오류 행 거부, dry-run이 쓰지 않음, 만료 판정 경계, 예약 버전 승격 경계(자정), outdated 판정.
**owns**: `customer-home/server/routers/pricingRules.ts`, `customer-home/server/db/{pricingHistory,pricingBulk,pricingSchedule,quoteOutdated,catalogMutations}.ts`, `customer-home/server/pricingBulk.test.ts`, `customer-home/client/src/components/admin/pricing/{AdminPriceTableBulk,AdminPricingHistory}.tsx`, `customer-home/client/src/components/admin/{AdminProductPriceTableTab,AdminKanbanCRM}.tsx`, `customer-home/client/src/pages/AdminPricingRules.tsx`, `customer-home/client/src/hooks/useRunDuePublications.ts`, `customer-home/client/src/components/home/1an/{VariantColorChips,MobileProductModelSheet}.tsx`, `customer-home/client/src/hooks/useHomeProducts.ts`, `customer-home/client/src/locales/*.json`
**verify**: `cd customer-home && npm test -- server/pricingBulk.test.ts && node scripts/check-artifacts.mjs M18 && npm run harness`

---

## M19 — 고객 카드 비교 + 상담원 견적 시뮬레이터(타사보상·재렌탈은 여기서)
**할 일**
1. 고객 `CardCompareWidget.tsx`(모델 시트·장바구니): 카드사·전월 실적 구간 선택 → "실제 월 부담" 표와 연회비 표시, 선택은 장바구니 스냅샷에 `cardIssuer·cardTier`로 들어간다. 카드 신청 유도는 외부 링크 없이 "상담 시 안내" 문구만.
2. 상담원 `LeadQuoteSimulator.tsx`(`AdminLeadDetailDrawer` 탭, agent): 리드의 스냅샷을 불러와 약정·관리방식·카드·결합·선납·사업자 여부·**수동 할인(타사보상·재렌탈, 금액·개월·사유 필수)**을 바꿔 재계산 → `adminQuotes.save`(agent, 새 라우터 `server/routers/adminQuotes.ts`)로 `consultationRequests/{id}/quotes/{n}`에 저장(누가·언제·사유, 감사로그). 최신 견적을 고객 포털에 게시(M8 견적 재생성 경로가 있으면 그것을 호출, 없으면 `estimates` 서브컬렉션에 직접 기록). 수동 할인 상한은 `pricing_rules.manualDiscountMax`(president 편집, 기본 월 15,000원)로 막고 초과 시 팀장 승인 필요 표시.
3. 고객 포털 `PortalPenaltyCalculator.tsx`: 사용 개월 슬라이더 → 약관 산식 위약금(정수기군 10%·매트리스군 20%, 면제 등록비·결합 할인 회수 포함) 안내. "참고용, 실제 금액은 상담 시 확정" 문구.
3b. 견적서 내보내기: 시뮬레이터와 `EstimateReceiptWidget` 모두 **PDF + PNG 이미지** 두 형식으로 내려받기(`client/src/lib/quoteImage.ts`, 캔버스 렌더, 외부 라이브러리 없음). 견적서에 회사 로고(`systemConfigs.contact.logoUrl`)·상담원 명함(이름·연락처·지점, `users` 문서)·견적 유효기간·특판 라벨을 자동 삽입. 문자·카톡 발송은 상담원이 내려받아 직접 보낸다(외부 발송 연동 없음).
3c. 고객 포털: 최신 견적서 보기·내려받기 + "이 견적으로 진행하기" 버튼 → `portalEvents`(M8)에 `quote_accepted` 기록 + 담당 상담원 알림(M1 채널). 견적 유효기간이 지났으면 버튼 대신 "상담원에게 재견적 요청".
4. 테스트 `server/adminQuotes.test.ts`(수동 할인 상한·사유 필수·감사로그·quote_accepted 알림 대상), `client/src/lib/cardCompare.test.ts`(구간 선택·연회비 반영), `client/src/lib/quoteImage.test.ts`(필수 항목 누락 시 거부).
**owns**: `customer-home/client/src/components/home/1an/CardCompareWidget.tsx`, `customer-home/client/src/lib/{cardCompare,quoteImage}.ts`, `customer-home/client/src/lib/{cardCompare,quoteImage}.test.ts`, `customer-home/client/src/lib/pdfEstimateUtils*.ts`, `customer-home/client/src/components/admin/{LeadQuoteSimulator,AdminLeadDetailDrawer}.tsx`, `customer-home/server/routers/{adminQuotes,consultationPortal}.ts`, `customer-home/server/routers.ts`, `customer-home/server/db/{adminQuotes,portalEvents}.ts`, `customer-home/server/adminQuotes.test.ts`, `customer-home/shared/pricing.ts`(manualDiscountMax 필드만), `customer-home/client/src/components/portal/{PortalPenaltyCalculator,PortalQuoteCard}.tsx`, `customer-home/client/src/pages/CustomerPortal.tsx`, `customer-home/client/src/components/home/{EstimateReceiptWidget}.tsx`, `customer-home/client/src/components/home/1an/MobileProductModelSheetDetail.tsx`, `customer-home/client/src/locales/*.json`
**verify**: `cd customer-home && npm test -- server/adminQuotes.test.ts client/src/lib/cardCompare.test.ts client/src/lib/quoteImage.test.ts && node scripts/check-artifacts.mjs M19 && npm run harness`

---

## M20 — 특판 성과·모델 비교·검색 노출
**할 일**
1. 특판 코드별 성과 `AdminSpecialCodeStats.tsx`(가격 규칙 페이지 하위 탭, manager 열람): 코드별 유입(M3 `analytics_events`의 `special_enter` 이벤트 — M17의 `specialChannel.ts`가 코드 확정 시 `track("special_enter", { code })` 호출)·상담 신청(스냅샷 `specialCode`)·계약(리드 상태 `contracted`) 수와 전환율, 기간 필터, CSV. 서버 `server/db/specialCodeStats.ts` + `pricingRules.specialCodeStats`.
2. 모델 비교표 `ProductCompareSheet.tsx`(고객): 같은 카테고리에서 최대 3개 선택 → 사양(`specs`·태그)·색상·약정별 월액(현재 채널·선택 관리방식 기준, `computeRentalQuote`)·카드 후 월액을 나란히. 모델 시트에 "비교에 추가" 버튼, 비교 상태는 `sessionStorage`. 비교표에서 바로 장바구니 담기.
3. 검색 노출: `client/index.html`의 정적 og 태그는 유지하고, 홈에 제품별 `application/ld+json`(`schema.org/Product` + `Offer`: 이름·이미지·최저 월액·통화 KRW·availability(품절/단종 반영))을 `useHomeProducts` 결과로 렌더(`client/src/components/home/ProductJsonLd.tsx`). 특판가는 넣지 않는다(일반 채널만).
4. 테스트 `server/specialCodeStats.test.ts`(코드별 집계·기간 경계), `client/src/lib/productCompare.test.ts`(3개 상한·카테고리 불일치 거부), `client/src/components/home/ProductJsonLd.test.ts`(단종 제품 제외·특판가 미포함).
5. 로케일 `compare.*`(8개 로케일 번역), `specialStats.*`.
**owns**: `customer-home/server/db/specialCodeStats.ts`, `customer-home/server/routers/pricingRules.ts`, `customer-home/server/specialCodeStats.test.ts`, `customer-home/client/src/components/admin/pricing/AdminSpecialCodeStats.tsx`, `customer-home/client/src/pages/AdminPricingRules.tsx`, `customer-home/client/src/lib/{specialChannel,productCompare}.ts`, `customer-home/client/src/lib/productCompare.test.ts`, `customer-home/client/src/components/home/{ProductCompareSheet,ProductJsonLd}.tsx`, `customer-home/client/src/components/home/ProductJsonLd.test.ts`, `customer-home/client/src/components/home/1an/MobileProductModelSheetDetail.tsx`, `customer-home/client/src/pages/Home.tsx`, `customer-home/client/src/locales/*.json`
**verify**: `cd customer-home && npm test -- server/specialCodeStats.test.ts client/src/lib/productCompare.test.ts client/src/components/home/ProductJsonLd.test.ts && node scripts/check-artifacts.mjs M20 && npm run harness`

---

# 고객 경험 고도화 — M21~M24 ("집 안을 둘러보며 고른다"를 깊게)

> 같은 §0 규칙. 순서: M21 → M22 → M23 → M24 (M20 다음). 고객 화면이므로 **모든 문구는 8개 로케일 번역 필수**(ko 복사 금지). 모든 새 기능은 M3 `track()` 이벤트를 남긴다(이벤트 이름은 각 배치에 명시). 외부 서비스·라이브러리 추가 금지(캔버스·CSS·SVG 자체 구현).
> 현재 사실: 쇼룸 `HybridShowroom1An.tsx`(182줄), 주거 선택 `HousingSelectionScreen.tsx`(`HOUSING_OPTIONS`), 씬 `ShowroomRealsceneView.tsx`(198줄), 장바구니 `MobileCartSheet.tsx`·`CartProductList.tsx`, 플랜 저장 `useHomePlan.ts`(localStorage `StoredRentalPlan`), 공유 `server/routers/sharePlan.ts`(`create/resolve`, productIds·term·budget, 만료 7일), 주방 크기 위젯 `KitchenSpaceScaleWidget.tsx`(실측 비교의 씨앗). 큰 파일이 많으므로 새 기능은 전부 새 파일 + 훅으로 붙인다.

## M21 — 첫 진입 경험: 30초 진단 + 투어 모드 + 이어보기
1. **30초 우리 집 진단** `HomeQuiz.tsx` + `client/src/lib/homeQuiz.ts`(순수 함수): 질문 5개(가족 수, 아이 유무, 반려동물, 평형(원룸/투룸/다가구), 고민: 물·공기·수면·주방 중 복수) → `{ housingId, recommendedProductIds[], reasons[] }`. 추천 규칙은 `systemConfigs.quizRules`(manager 편집, 기본값은 코드 상수: 예 반려동물→공기청정기, 아이→정수기·비데, 수면→매트리스) — 규칙 표로, 하드코딩 분기 금지. 결과 화면은 해당 주거 씬에 추천 제품이 배치된 상태로 바로 진입, "직접 고르기"로 건너뛸 수 있다. 홈 첫 진입에 "30초 진단" 카드, 재진입 시 숨김(localStorage). 이벤트 `quiz_start`, `quiz_complete{housing, count}`, `quiz_skip`.
2. **투어 모드** `ShowroomTourMode.tsx`: 재생 버튼 → 현재 주거의 방 순서(거실→주방→욕실→침실, `sceneId` 기준)를 4초 간격으로 자동 전환, 각 방에 배치된 제품과 한 줄 설명(`placementLabel` 재사용) 오버레이, 일시정지·이전·다음, 스와이프로 넘기기, 마지막에 "이 집으로 시작하기". `prefers-reduced-motion`이면 자동 전환 없이 수동. 이벤트 `tour_start`, `tour_room{sceneId}`, `tour_finish`.
3. **이어보기** `ResumeCard.tsx` + `client/src/lib/resumeState.ts`: 마지막 주거·방·장바구니·진단 결과를 localStorage에 저장(개인정보 없음), 재방문 시 홈 상단에 "지난번 보던 다가구 거실 · 정수기 2개" 카드, 누르면 그 상태로 복귀, "새로 시작" 버튼. 30일 지나면 삭제. 이벤트 `resume_shown`, `resume_click`.
4. 테스트 `client/src/lib/homeQuiz.test.ts`(규칙 표 적용·복수 고민 합산·규칙 없을 때 기본), `client/src/lib/resumeState.test.ts`(만료·손상 JSON 무시).
5. 로케일 `quiz.*`, `tour.*`, `resume.*` 8개 번역.
**owns**: `customer-home/client/src/components/home/{HomeQuiz,ResumeCard}.tsx`, `customer-home/client/src/components/home/1an/{ShowroomTourMode,HybridShowroom1An}.tsx`, `customer-home/client/src/lib/{homeQuiz,resumeState}.ts`, `customer-home/client/src/lib/{homeQuiz,resumeState}.test.ts`, `customer-home/client/src/pages/Home.tsx`, `customer-home/client/src/hooks/useHomePlan.ts`, `customer-home/server/routers/systemConfigs.ts`, `customer-home/client/src/components/admin/AdminCustomerSettingsTab.tsx`, `customer-home/client/src/locales/*.json`
**verify**: `cd customer-home && npm test -- client/src/lib/homeQuiz.test.ts client/src/lib/resumeState.test.ts && node scripts/check-artifacts.mjs M21 && npm run harness`

---

## M22 — 우리 집 사진에 놓아보기 + 실제 크기 비교
1. 제품 문서에 `dimensions: { widthMm, heightMm, depthMm }`(선택) 추가 — `productPricingSchema.ts`·기본정보 탭 입력 3칸. 시드에도.
2. **우리 집 사진에 놓아보기** `MyRoomPlacer.tsx` + `client/src/lib/roomPlacer.ts`: 고객이 사진 촬영·선택(`<input type="file" accept="image/*" capture="environment">`) → **브라우저 캔버스에서만** 처리(서버 업로드·저장 금지, 페이지 이탈 시 폐기, 이 사실을 화면에 명시). 색상별 단독 사진(`variant.productImage`)을 드래그·핀치로 크기 조절, 여러 개 배치, 되돌리기. "기준 잡기": 사진 속 문 높이(2,000mm) 또는 A4를 두 점으로 찍으면 제품이 `dimensions`대로 실제 비율로 놓인다. 완성본은 PNG로 저장·공유(이미지만). 진입점은 모델 시트 "우리 집에 놓아보기" 버튼. 이벤트 `placer_open`, `placer_place{productId}`, `placer_export`.
3. **실제 크기 비교** `SizeCompareOverlay.tsx`: 모델 시트에서 토글 → 제품 단독 사진 옆에 생수 2L(높이 310mm)·A4(297mm)·성인 실루엣(1,700mm) 중 하나를 같은 축척으로 겹쳐 표시, 수치(가로×세로×높이 cm) 표기. 기존 `KitchenSpaceScaleWidget`은 이 오버레이를 쓰도록 교체. 이벤트 `size_compare{productId, ref}`.
3b. **치수(`dimensions`)가 있을 때 / 없을 때 — 두 경우 모두 동작해야 한다(치수 없는 제품이 기본 상태다):**
   | 기능 | 치수 있음 | 치수 없음 |
   |---|---|---|
   | 실제 크기 비교 | 기준물과 같은 축척, 수치 표기 | 버튼 자체를 숨긴다(빈 화면·"정보 없음" 금지) |
   | 우리 집 사진에 놓아보기 | "기준 잡기" 단계 제공, 기준을 찍으면 실제 비율로 자동 크기 | "기준 잡기" 단계를 건너뛰고 바로 배치. 제품은 사진 폭의 25%로 시작하고 손으로 크기 조절. 화면에 "실제 크기가 아닌 참고용" 한 줄 표시 |
   | 놓아보기 진입 버튼 | 표시 | 표시(치수와 무관하게 누구나 쓸 수 있어야 한다) |
   | PNG 저장 | 워터마크 "실제 비율" | 워터마크 "참고용(비율 미확인)" |
   | 관리자 제품 폼 | 3칸 입력, 저장 시 양수 검증 | 비워 두면 저장 허용. 폼 상단 안내 "치수를 넣으면 고객이 실제 크기로 볼 수 있습니다" |
   | 관리자 제품 목록 | 치수 배지 | "치수 없음" 배지 + 목록 필터 "치수 없는 제품만" (한 번에 채우기 쉽게) |
   | 엑셀 일괄(M18) | 가로·세로·높이 열 있으면 같이 가져오기 | 열이 없거나 비어 있으면 기존 값 유지(지우지 않음) |
   치수 일부만 있는 경우(예: 높이만)는 "없음"으로 취급한다(세 값 모두 있어야 축척 계산). `roomPlacer.ts`의 상태에 `referenceOnly: boolean`(치수 없음 = true)을 두고 워터마크·안내 문구가 이 값을 따른다.
4. 테스트 `client/src/lib/roomPlacer.test.ts`(기준 2점→축척 계산, **치수 없음 → 기준 단계 생략·25% 기본 크기·참고용 플래그**, 치수 일부만 → 없음 취급, 되돌리기), `client/src/components/home/1an/SizeCompareOverlay.test.tsx`(치수 없으면 렌더 안 함), `server/productPricingSchema.test.ts`에 dimensions 음수 거부·생략 허용 추가.
5. 로케일 `placer.*`, `sizeCompare.*` 8개 번역(개인정보 안내 문구 포함).
**owns**: `customer-home/server/db/{productPricingSchema,catalogTypes,pricingBulk}.ts`, `customer-home/server/productPricingSchema.test.ts`, `customer-home/server/seedProducts.ts`, `customer-home/client/src/components/admin/{AdminProductFormBasic,AdminProductList}.tsx`, `customer-home/client/src/components/home/1an/{MyRoomPlacer,SizeCompareOverlay,KitchenSpaceScaleWidget,MobileProductModelSheetDetail}.tsx`, `customer-home/client/src/components/home/1an/SizeCompareOverlay.test.tsx`, `customer-home/client/src/lib/roomPlacer.ts`, `customer-home/client/src/lib/roomPlacer.test.ts`, `customer-home/client/src/hooks/useHomeProducts.ts`, `customer-home/client/src/locales/*.json`
**verify**: `cd customer-home && npm test -- client/src/lib/roomPlacer.test.ts client/src/components/home/1an/SizeCompareOverlay.test.tsx server/productPricingSchema.test.ts && node scripts/check-artifacts.mjs M22 && npm run harness`

---

## M23 — 월 예산 슬라이더 + 우리 집 저장·가족 투표
1. **예산 슬라이더** `BudgetSlider.tsx` + `client/src/lib/budgetFill.ts`(순수 함수): 월 예산(1만~30만, 5천 단위)과 "카드 할인 적용" 토글 → 현재 주거 씬에 들어갈 제품 조합을 채움. 규칙: 진단 추천 순서(M21) 또는 카테고리 기본 순서로 `computeRentalQuote`(현재 채널·기본 약정 5년·셀프) 월액을 누적해 예산 안에 드는 것까지 배치, 결합 할인(M17)을 반영해 "2대라 5% 절약" 표시. 슬라이더를 움직이면 씬에서 제품이 나타나고 사라진다(CSS 전환). "이 조합 담기" → 장바구니. 이벤트 `budget_move{amount}`, `budget_add_cart{count}`.
2. **우리 집 저장·가족 투표**: `sharePlan.create`를 M17 항목(색상·약정·관리방식·채널)+주거·방 배치까지 싣도록 확장(`snapshot` 필드, 만료 30일), 공유 페이지 `/plan/:token`(`SharedPlanPage.tsx`)이 같은 씬을 읽기 전용으로 보여 주고 제품마다 좋아요/별로 + 한 줄 의견(`sharePlan.vote`, public; 토큰당 기기별 1표는 localStorage 키; 서버는 `sharedPlans/{token}/votes` 최대 50건·의견 120자·전화·이메일 패턴 거부·rateLimit 재사용). 만든 사람 화면에 "가족 의견 3개" 배지와 목록(`FamilyVotes.tsx`, 폴링 30초). 이벤트 `plan_share`, `plan_vote`.
3. 테스트 `client/src/lib/budgetFill.test.ts`(예산 경계·결합 할인 반영·빈 결과), `server/sharePlan.vote.test.ts`(상한·개인정보 패턴 거부·만료 토큰).
4. 로케일 `budget.*`, `share.*`, `vote.*` 8개 번역.
**owns**: `customer-home/client/src/components/home/1an/{BudgetSlider,HybridShowroom1An}.tsx`, `customer-home/client/src/lib/budgetFill.ts`, `customer-home/client/src/lib/budgetFill.test.ts`, `customer-home/client/src/pages/SharedPlanPage.tsx`, `customer-home/client/src/components/home/{PlanSummaryDialog,FamilyVotes}.tsx`, `customer-home/client/src/hooks/useHomePlan.ts`, `customer-home/client/src/App.tsx`, `customer-home/server/routers/sharePlan.ts`, `customer-home/server/db/sharedPlans.ts`, `customer-home/server/sharePlan.vote.test.ts`, `customer-home/client/src/locales/*.json`
**verify**: `cd customer-home && npm test -- client/src/lib/budgetFill.test.ts server/sharePlan.vote.test.ts && node scripts/check-artifacts.mjs M23 && npm run harness`

---

## M24 — 관리 일정 미리보기 + 설치 가능 진단
1. **관리 일정 미리보기** `CareTimeline.tsx` + `client/src/lib/careSchedule.ts`(순수 함수): 선택한 약정·관리방식으로 `{ 설치 예상일(신청일+systemConfigs.installLeadDays, 기본 5일), 첫 방문, 이후 방문/필터 배송(관리주기 cycleMonths), 등록비 분납 종료, 약정 종료, 소유권 이전 }`을 가로 타임라인으로. 모델 시트·장바구니·상담 신청 완료 화면에 표시. 날짜 형식은 로케일별. 이벤트 `care_timeline_view`.
2. **설치 가능 진단** `InstallCheck.tsx` + `client/src/lib/installCheck.ts`: 카테고리별 질문 표(`systemConfigs.installRules`, manager 편집, 기본값 코드 상수): 정수기(싱크대 수도 연결 가능? 콘센트 1m 내? 설치 폭 cm), 비데(욕실 콘센트? 수도 분기?), 공기청정기·매트리스(공간 치수). 결과 `{ status: "ok"|"needs"|"unknown", notes[] }`와 "이런 조건이 필요합니다" 안내. 결과는 상담 신청 `planJson.installCheck`로 함께 전송(zod), 관리자 리드 상세·상담 결과 템플릿(M5)에 표시. 이벤트 `install_check{category,status}`.
3. 테스트 `client/src/lib/careSchedule.test.ts`(주기·월말 경계·3년 약정 60개월 이전), `client/src/lib/installCheck.test.ts`(규칙 표 적용·미응답 unknown), `server/consultations.quote.test.ts`에 installCheck 저장 추가.
4. 로케일 `careTimeline.*`, `installCheck.*` 8개 번역.
**owns**: `customer-home/client/src/components/home/1an/{CareTimeline,InstallCheck,MobileProductModelSheetDetail,CartBenefitCalculator}.tsx`, `customer-home/client/src/components/home/ConsultDialog.tsx`, `customer-home/client/src/lib/{careSchedule,installCheck}.ts`, `customer-home/client/src/lib/{careSchedule,installCheck}.test.ts`, `customer-home/client/src/hooks/useHomeDialogs.ts`, `customer-home/server/routers/{consultations,systemConfigs}.ts`, `customer-home/server/consultations.quote.test.ts`, `customer-home/client/src/components/admin/{AdminLeadDetailDrawer,AdminCustomerSettingsTab}.tsx`, `customer-home/client/src/locales/*.json`
**verify**: `cd customer-home && npm test -- client/src/lib/careSchedule.test.ts client/src/lib/installCheck.test.ts server/consultations.quote.test.ts && node scripts/check-artifacts.mjs M24 && npm run harness`

---

## M25 — 상담이 부담스러운 고객을 위한 경로 (비대면·저부담)
**사실**: 상담 신청 입력(`consultations.ts:36`)에 `preferredChannel: kakao|sms|email|phone`(기본 phone)·`preferredAt`이 이미 있으나 화면에서 강조되지 않고, 전화 외 채널을 골라도 상담원 화면에 구분이 없다. 고객 포털(`CustomerPortal.tsx`, `consultationPortal.ts`)은 조회·일정 변경만 가능하고 질문을 남길 수 없다. 연락처 없이 얻을 수 있는 것이 없다(견적서도 신청 후에만).
**원칙**: 고객이 고르는 것은 "상담 여부"가 아니라 **"어떻게, 언제, 몇 번 연락받을지"**다. 연락 없이도 끝까지 갈 수 있는 길을 하나 이상 둔다. 외부 발송 연동 없음(문자·카톡은 상담원이 직접 보냄).
**할 일**
1. **세 가지 진입 버튼**(상담 신청 모달·장바구니·모델 시트 공통, `ConsultEntryChooser.tsx`): ① "전화 상담 받기"(기존) ② "전화 없이 문자·포털로만"(신청은 하되 `contactPreference.mode="no-call"`) ③ "연락 없이 견적만 받기"(연락처 입력 없음, 아래 3). 버튼 옆에 약속 문구: "원치 않는 전화는 하지 않습니다 · 광고 없음"(연락 횟수 약속은 두지 않는다 — 사장님 결정).
2. **연락 선호** `contactPreference`를 상담 입력에 추가(zod): `{ mode: "call"|"no-call", channels: ("sms"|"kakao"|"email"|"portal")[], window: { days: ("mon"…"sun")[], from: "HH:mm", to: "HH:mm" }, note }`. `no-call`이면 전화번호는 문자 수신용으로만 쓴다고 명시. 기존 `preferredChannel`은 유지(하위 호환, `channels[0]`과 동기화).
3. **연락 없이 견적만 받기** `SelfQuoteSheet.tsx`: 연락처 없이 선택 조건의 견적서(M19 PDF·PNG)를 즉시 내려받고, "나중에 이어보기" 링크(M23 공유 토큰, 30일)를 QR·복사로 제공. 리드는 만들지 않는다. 대신 익명 이벤트 `self_quote{count, monthly}`로 집계. 30일 뒤 링크 만료 안내.
4. **포털 메시지(비동기 문답)** `PortalMessages.tsx` + `server/db/portalMessages.ts` + 라우터 `portalMessages.ts`: 고객이 포털에서 질문을 남기면(`consultationRequests/{id}/messages`, 1,000자·개인정보 패턴 허용(본인 정보이므로)·rateLimit) 담당 상담원에게 M1 알림, 상담원은 리드 상세 "메시지" 탭(`LeadMessagesPanel.tsx`)에서 답장, 고객은 포털에서 읽음. 템플릿 답변 3~5개(`systemConfigs.replyTemplates`, manager 편집). 답장 시 고객에게 알릴 방법이 없으므로 상담원 화면에 "고객에게 '포털에 답변 남겼습니다' 문자 보내기(직접 발송)" 안내 + 복사 버튼. 읽지 않은 답변은 포털 상단 배지.
5. **비대면 설치 요청서** `RemoteInstallRequest.tsx`(포털·상담 신청 완료 화면): 전화 없이 진행하고 싶은 고객이 주소·희망 설치일 2개·설치 조건(M24 진단 결과 자동 첨부)·색상·약정·관리방식·카드 선택을 제출 → 리드 상태 `remote-request`(칸반 새 열 "비대면 요청"), 상담원은 확인 후 포털 메시지로 확정 안내. 계약·서명은 코웨이 본사 절차이므로 "확정 후 코웨이에서 계약 안내가 갑니다"라고만 적는다(허위 약속 금지).
6. **절차 안내** `HowItWorks.tsx`(홈·포털): 신청 → 확인 연락(선호 방식) → 설치 → 관리, 각 단계 "누가·언제·무엇을" 한 줄과 "전화 없이도 됩니다" 표시. M24 관리 일정과 이어 붙인다.
7. **상담원 쪽 강제**: 칸반 카드·리드 상세에 연락 선호 배지("전화 금지 · 문자만 · 평일 12~14시"). 리드 상세의 전화 버튼은 `no-call`이면 비활성 + 사유 표시(팀장이 사유를 적고 해제 가능, 감사로그). 활동 기록에 `contactAttempt` 카운트(통계용, 제한 없음). 연락 가능 시간 밖이면 버튼에 "지금은 연락 시간 아님" 표시. 이런 규칙은 `client/src/lib/contactGuard.ts`(순수 함수)로.
8. **리포트**: M7 리포트에 진입 경로별(전화/무전화/견적만) 건수·전환율 열 추가. 이벤트 `entry_choice{mode}`, `portal_message{who}`, `remote_request`.
9. 테스트 `server/portalMessages.test.ts`(rateLimit·알림 대상·읽음), `client/src/lib/contactGuard.test.ts`(시간창·요일·최대 횟수·팀장 해제), `server/consultations.quote.test.ts`에 `contactPreference` 저장·`no-call`일 때 `preferredChannel≠phone` 강제 추가.
10. 로케일 `entry.*`, `contactPref.*`, `selfQuote.*`, `portalMsg.*`, `remoteInstall.*`, `howItWorks.*` 8개 번역.
**owns**: `customer-home/client/src/components/home/{ConsultEntryChooser,SelfQuoteSheet,HowItWorks,ConsultDialog}.tsx`, `customer-home/client/src/components/home/1an/{HomeConsultModal,MobileCartSheet}.tsx`, `customer-home/client/src/components/portal/{PortalMessages,RemoteInstallRequest}.tsx`, `customer-home/client/src/pages/{CustomerPortal,Home}.tsx`, `customer-home/client/src/hooks/useHomeDialogs.ts`, `customer-home/client/src/lib/contactGuard.ts`, `customer-home/client/src/lib/contactGuard.test.ts`, `customer-home/server/routers/{consultations,consultationPortal,portalMessages,systemConfigs}.ts`, `customer-home/server/routers.ts`, `customer-home/server/db/{portalMessages,crm,crmTypes}.ts`, `customer-home/server/portalMessages.test.ts`, `customer-home/server/consultations.quote.test.ts`, `customer-home/client/src/components/admin/{AdminKanbanCRM,AdminLeadDetailDrawer,LeadMessagesPanel,AdminCustomerSettingsTab}.tsx`, `customer-home/client/src/pages/AdminReports.tsx`, `customer-home/client/src/locales/*.json`
**verify**: `cd customer-home && npm test -- server/portalMessages.test.ts client/src/lib/contactGuard.test.ts server/consultations.quote.test.ts && node scripts/check-artifacts.mjs M25 && npm run harness`

---

## M26 — 본사 접수 패킷 자동화 (상담 없이 코웨이 접수까지)
**근거(2026-09-03 코웨이 계약 흐름 리서치)**: 계약은 코웨이 본사가 본인확인·신용조사 후 카카오톡으로 계약서를 보내 서명받고, 설치기사가 방문해 현장 전자서명으로 성립한다. 판매인은 "성명+휴대폰번호"로 접수하고 본사 해피콜이 이어진다. 카톡 경로를 타면 본사 전화 0회가 가능하지만 **설치일 아침 설치기사 전화 1회 + 방문 1회는 구조적으로 불가피**하다. 판매인 전산 연동 API는 공개된 것이 없다 → 본사 접수는 상담원이 수동 입력한다. 따라서 우리 앱의 자동화 목표는 **"접수 전 데이터 완결성"**으로 해피콜·서류 반려 왕복을 없애는 것이다.
**결정(2026-09-03)**: 실적은 접수 시점에 판매인 코드로 귀속되므로 결제수단 수집 여부와 무관하다. 특판 접수 전산의 **필수 입력 항목 목록은 사장님이 회사에서 내일(09-04) 받는다.** 그때까지는 **항목을 코드에 박지 않고 관리자가 편집하는 스키마 표로** 껍데기를 만든다. 결제수단(계좌·카드)은 기본 **꺼짐**이며 필요하다고 확인되면 관리자 화면에서 켠다(아래 5).
**할 일**
1. **접수 스키마(관리자 편집)** `systemConfigs.intakeSchema`: `{ version, contractorTypes: ["individual","soleProprietor","corporate","nonProfit"], fields: [{ key, label, type: "text"|"date"|"select"|"phone"|"address"|"file"|"checkbox"|"sensitive", required: { individual: bool, soleProprietor: bool, corporate: bool, nonProfit: bool }, options?, help?, hqOrder: number }] }`. 기본값은 리서치 기준(성명·생년월일·성별·국적·연락처·설치주소·제품·색상·약정·관리방식·특판 코드·희망 설치일 2개·설치 환경 진단·선호 연락 방식·계약자=결제자 확인·사업자 서류 4종)이며, **내일 받는 목록으로 관리자 화면에서 항목을 추가·삭제·필수 여부·본사 입력 순서(`hqOrder`)를 바꿀 수 있어야 한다**(코드 수정 없이). 편집 화면 `AdminIntakeSchemaEditor.tsx`(president). 스키마 변경마다 `version+1` + 감사로그.
1b. **접수 패킷** `server/db/intakePackets.ts`: 상담 신청·비대면 설치 요청(M25)에서 현재 스키마 기준으로 항목을 한 문서로 조립, 누락 항목 목록과 "접수 가능/보완 필요" 상태를 자동 판정(`shared/intakeRules.ts` 순수 함수, 스키마를 인자로 받는다 — 하드코딩 금지). 패킷에 `schemaVersion` 기록.
2. **보완 요청 자동화**: 누락이 있으면 고객 포털에 "보완 필요 항목" 카드 + 입력 폼(`PortalIntakeForm.tsx`)이 뜨고, 채우면 패킷이 갱신되고 상담원에게 알림. 상담원이 전화할 필요가 없어진다.
3. **사업자 서류 사전 검사**: 사업자 유형이면 출금이체신청서·법인인감증명서·사용인감계·위임장 업로드(R2, 관리자만 열람), 발급일 3개월 이내(고객 입력 날짜 기준), 파일 형식·용량 검사, 체크리스트. 반려 사유 문구는 관리자 편집 표(`systemConfigs.intakeDocRules`).
4. **상담원 접수 화면** `LeadIntakePanel.tsx`(리드 상세 탭): 패킷을 스키마의 `hqOrder` 순서대로 정리해 보여 주고 항목별 "복사" 버튼·"전체 복사(본사 입력 순서, 탭 구분)", "접수 완료" 버튼 → 리드 상태 `submitted-to-hq`, 접수 일시·담당자·`schemaVersion` 기록, 고객 포털 상태가 "코웨이 접수 완료 · 카카오톡 계약서를 확인해 주세요"로 바뀜.
5. **민감정보 봉투(껍데기, 기본 꺼짐)** `server/_core/sensitiveEnvelope.ts` + `server/db/sensitiveEnvelopes.ts`: 스키마 필드 `type:"sensitive"`(예: 자동이체 계좌)가 하나라도 **필수로 켜지면** 동작한다. 고객 포털에서 입력 → 서버에서 `SENSITIVE_ENVELOPE_KEY`(env, 32바이트, 없으면 기능 비활성 + `/api/health` 경고)로 AES-256-GCM 암호화 → 우리 DB에는 암호문·마지막 4자리·입력 시각만. 상담원은 `LeadIntakePanel`에서 "열람"을 눌러 1회 복호화(감사로그: 누가·언제·어느 리드), **접수 완료 시 자동 삭제**, 미접수 건은 14일 후 자동 삭제(관리자 진입 시 실행). 카드번호는 스키마에서 `type:"sensitive"`로 만들 수 없게 막는다(계좌만 허용, 사유: 카드정보 보관 규제). 켜져 있지 않으면 포털·상담원 화면 모두 해당 UI가 렌더되지 않는다. 기본 스키마에는 이 필드가 **없다**(내일 확인 후 관리자가 추가).
5. **진행 상태 추적**: 리드 상태에 `hq-review`(본사 심사) → `contract-sent`(카톡 계약서 발송) → `install-scheduled`(설치일 확정) → `installed` 추가. 상담원이 갱신하면 고객 포털 타임라인(M24 `CareTimeline` 앞단)에 반영. 각 단계에 고객이 해야 할 일 한 줄("카카오톡에서 서명해 주세요", "설치일 아침 설치기사 전화를 받아 주세요").
6. **안내 문구 정직성**: 앱 어디에도 "우리가 계약을 체결한다", "신용조회를 우리가 한다"고 쓰지 않는다. 본인확인·신용조사·계약서·설치는 코웨이가 한다고 명시. 청약철회(설치 후 14일, 소모품비) 안내는 본사 FAQ 문구를 그대로.
7. 테스트 `shared/intakeRules.test.ts`(스키마를 인자로: 유형별 필수 항목·누락 판정·사업자 서류 3개월 경계·**스키마에 항목을 추가하면 코드 수정 없이 필수 판정에 반영**), `server/intakePackets.test.ts`(상태 전이 순서·접수 완료 기록·schemaVersion), `server/sensitiveEnvelope.test.ts`(키 없으면 비활성, 암복호화 왕복, 접수 완료 시 삭제, 카드 타입 거부, 열람 감사로그).
8. 로케일 `intake.*`, `hqStatus.*`, `sensitive.*` 8개 번역.
9. **내일(09-04) 목록을 받으면 할 일(코드 아님)**: 관리자 화면 `AdminIntakeSchemaEditor`에서 항목·필수·순서를 맞추고, 결제수단이 접수 필수로 확인되면 `type:"sensitive"` 계좌 필드를 추가하고 Vercel에 `SENSITIVE_ENVELOPE_KEY`를 넣는다. 아니면 그대로 둔다.
**owns**: `customer-home/shared/intakeRules.ts`, `customer-home/shared/intakeRules.test.ts`, `customer-home/server/_core/{sensitiveEnvelope,health,env}.ts`, `customer-home/server/db/{intakePackets,sensitiveEnvelopes,crm,crmTypes}.ts`, `customer-home/server/routers/{intake,consultationPortal,systemConfigs}.ts`, `customer-home/server/routers.ts`, `customer-home/server/{intakePackets,sensitiveEnvelope}.test.ts`, `customer-home/.env.example`, `customer-home/client/src/components/portal/{PortalIntakeForm,PortalHqStatus,PortalSensitiveField}.tsx`, `customer-home/client/src/pages/CustomerPortal.tsx`, `customer-home/client/src/components/admin/{LeadIntakePanel,AdminIntakeSchemaEditor,AdminLeadDetailDrawer,AdminKanbanCRM,AdminCustomerSettingsTab}.tsx`, `customer-home/client/src/hooks/useRunDuePublications.ts`, `customer-home/client/src/locales/*.json`
**verify**: `cd customer-home && npm test -- shared/intakeRules.test.ts server/intakePackets.test.ts server/sensitiveEnvelope.test.ts && node scripts/check-artifacts.mjs M26 && npm run harness`

---

## M27 — 후속: 쇼룸 하드코딩 상수 완전 제거 + 빈 카탈로그 상태 + .test.tsx 실행 누락 보정
**사실(2026-09-03 검수)**: M17이 삭제하기로 한 `CATEGORY_MODELS`가 남아 있다 — `MobileProductModelSheet.tsx:23` 정의, `:86` Firestore 제품 0개일 때 fallback, **`ShowroomRealsceneView.tsx:42`는 아예 상수에서 모델 목록을 만든다**(Firestore 제품을 안 봄). 카탈로그가 비면 가짜 가격(p1 29,900 등)이 고객에게 보인다. `vitest.config.ts:20 include`에 `client/src/**/*.test.tsx`가 없어 `SizeCompareOverlay.test.tsx`(M22)가 **한 번도 실행된 적이 없다**. `ShowroomRealsceneView.tsx`는 199줄.
**할 일**
1. `CATEGORY_MODELS`·`ModelVariant` 상수 정의와 모든 참조 삭제. `ShowroomRealsceneView`의 모델 목록은 `useHomeProducts()` 제품을 `currentAppliance.id`(품목)로 필터한 결과로 만든다(품목↔카테고리 매핑은 M15 이관 스크립트에 둔 표를 `client/src/lib/applianceCategoryMap.ts`로 옮겨 한 곳에서 import — 스크립트도 이것을 쓰도록). 199줄이므로 모델 목록 계산은 훅 `client/src/hooks/useApplianceModels.ts`로 분리.
2. 빈 상태: 품목에 제품이 0개면 모델 시트에 `EmptyCatalogNotice.tsx`("이 품목은 준비 중입니다 · 상담으로 문의") + M25 진입 버튼. 가격·색상 칩·약정 선택은 렌더하지 않는다. `useHomeProducts.status === "loading"`이면 스켈레톤, `"error"`면 재시도 버튼. 어떤 경우에도 상수 가격이 보이면 안 된다.
3. `vitest.config.ts` `include`에 `client/src/**/*.test.tsx` 추가 → `SizeCompareOverlay.test.tsx`가 실제로 돌게 하고, 실패하면 고친다(지금까지 안 돌았으므로 실패 가능성 있음). jsdom 환경 설정이 필요하면 해당 테스트 파일 상단 `// @vitest-environment jsdom`.
4. 테스트 `client/src/hooks/useApplianceModels.test.ts`(품목 필터·0개 → 빈 배열·단종 제외), `client/src/components/home/1an/EmptyCatalogNotice.test.tsx`(렌더·진입 버튼). `grep -rn "CATEGORY_MODELS" client/src`가 0건이어야 한다(테스트에서 소스 파일을 읽어 검사).
5. 로케일 `catalog.empty.*` 8개 번역.
**owns**: `customer-home/client/src/components/home/1an/{MobileProductModelSheet,ShowroomRealsceneView,EmptyCatalogNotice,MobileProductModelSheetDetail}.tsx`, `customer-home/client/src/components/home/1an/EmptyCatalogNotice.test.tsx`, `customer-home/client/src/hooks/{useApplianceModels,useHomeProducts}.ts`, `customer-home/client/src/hooks/useApplianceModels.test.ts`, `customer-home/client/src/lib/applianceCategoryMap.ts`, `customer-home/client/src/components/home/1an/SizeCompareOverlay.test.tsx`, `customer-home/scripts/migrate-product-pricing.mjs`, `customer-home/vitest.config.ts`, `customer-home/scripts/harness/line-limit-baseline.json`(MobileProductModelSheet·ShowroomRealsceneView 값 **낮추기만** 허용), `customer-home/client/src/locales/*.json`
**verify**: `cd customer-home && npm test -- client/src/hooks/useApplianceModels.test.ts client/src/components/home/1an/EmptyCatalogNotice.test.tsx client/src/components/home/1an/SizeCompareOverlay.test.tsx && node scripts/check-artifacts.mjs M27 && npm run harness`

---

## M28 — 프로덕션 모바일 실사 검수 결함 8건 + 톤앤매너 정리
**사실(2026-09-03 23:40, https://eorldjq1019-glitch-coway-4dsk.vercel.app 모바일 375px 실측)**
1. `ShowroomRealsceneView.tsx:123,145`(및 `:105` 토스트)가 `t(\`showroom.model.${activeModel.id}.name\`)`로 제품명을 만든다. Firestore 제품 id(`water-purifier`)에는 로케일 키가 없어 화면에 `showroom.model.water-purifier.name` 원문 키가 노출된다.
2. `Home.tsx:27 isQuizOpen`을 `true`로 바꾸는 코드가 없다. `HomeQuiz` 모달은 렌더되지만 열 방법이 없다(30초 진단 도달 불가). `ResumeCard`는 정상.
3. `CartBenefitCalculator.tsx:47 cardDiscountAmount = applyCardDiscount ? 15000 : 0` 하드코딩. 로케일 `showroom.cart.cardDiscountDesc`("전월 실적 30만원 시 매월 15,000원 캐시백"), `cardApplied`("적용됨 (-15,000원)"), `feeExemptSub`("등록비·설치비 전액 면제 (0원)")가 새 가격 규칙과 무관하게 찍힌다.
4. `shared/pricing.ts:146-154 DEFAULT_PRICING_RULES.cards` 9개 카드사가 전부 `annualFee 15000`, `13000/17000`으로 같다. 리서치 값(Inbox/coway_렌탈가격구조_리서치_20260903.md §할인): 신한 27,000/13,000·17,000·30,000, 현대 30,000/15,000·20,000, 롯데 —/13,000·16,000·25,000, 삼성 15,000/7,000·10,000·13,000(120만), IBK 12,000/13,000·17,000·23,000(120만), KB 30,000/15,000·20,000, 우리 —/10,000·15,000·20,000, 하나 25,000/13,000·18,000·25,000, NH 10,000/10,000·15,000·30,000.
5. 예산 추천 카드(`BudgetSlider.tsx`) 제품 이미지가 깨진다. Firestore 제품 `image`가 `/manus-storage/product-water-purifier-real.png`처럼 존재하지 않는 경로. 실제 폴더에는 `air-purifier_7015fd9d.png` 등 다른 이름만 있다. 코드가 아니라 데이터 문제.
6. `/?sp=TEST`로 진입하면 쿼리가 사라지고 아무 안내가 없다. 입력창 경로(`SpecialCodeEntry.tsx:50`)는 토스트가 뜨지만 URL 경로(`Home.tsx:19 parseSpecialCodeFromSearch`)는 무효 시 침묵.
7. 모바일 헤더(`HybridShowroom1An.tsx`): 뒤로가기 버튼 라벨과 "3D 전체도면" 버튼이 같은 문구로 두 번, 힌트 `showroom.floorplan.hint`가 헤더 아래에 겹쳐 안 읽힘, 버튼 텍스트가 두 줄로 꺾임, 예산 팝업(`BudgetSlider`) 상단이 헤더 뒤에 가림. 도면 뷰(`ShowroomFloorplanView.tsx`)에서 핀이 서로 겹치고(정수기↔인덕션) 안마의자 핀이 이미지 밖, 위아래 빈 영역 과다.
8. `HousingSelectionScreen.tsx:131`이 `KitchenSpaceScaleWidget`(아이콘 정수기2 18cm 고정)을 주거 선택 화면 하단에 렌더한다. 제품을 고르기 전이라 맥락이 없다.
9. 톤: 주거 선택·쇼룸은 다크 그린, 예산 팝업·시트는 `:root` 베이지/주황(`index.css:27 --primary oklch(0.61 0.142 42)`), 도면 핀은 파란 캡슐. 카피에 검증 안 된 주장("방문 약속 스트레스 0%", "코디 4개월 고온·파동 살균 케어", "12종 + 하트서비스", "원터치 자가관리 (월 -3,000원 추가 할인)").

**할 일**
1. 제품명: `activeModel.name`(Firestore 문서 이름)을 쓴다. 로케일 조회는 `activeModel.nameKey`가 있을 때만. `ShowroomRealsceneView.tsx:105,123,145` 세 곳 모두. 테스트 `client/src/components/home/1an/ShowroomRealsceneView.name.test.tsx`: id가 임의 문자열이어도 원문 키가 화면에 나오지 않는다(정규식 `/showroom\.model\./` 0건).
2. 진단 진입: 주거 선택 화면 상단(반려동물 배너 위)에 "30초 우리 집 진단" 카드(`QuizEntryCard.tsx`) → `setIsQuizOpen(true)`. 진단 완료·건너뛰기 후에는 localStorage로 숨김, `ResumeCard`가 있으면 그 아래. 이벤트 `quiz_start`는 여기서.
3. 장바구니 할인: `CartBenefitCalculator`가 `computeRentalQuote`(항목별 약정·관리방식·채널·`pricingRules.get`)로 계산. 카드 할인은 "적용 카드 선택"(M19 `CardCompareWidget` 재사용, 기본 미선택) 없이는 0. 문구 교체: `cardDiscountDesc` → "제휴카드 청구할인은 카드사·전월 실적에 따라 다릅니다", `cardApplied` → "{issuer} {tier} 적용 (-{amount}원)", `feeExemptSub` → 규칙의 등록비·프로모션(`registrationWaived`)이 실제로 있을 때만 "등록비 면제 프로모션 적용", 없으면 "등록비 {registrationFee}원(10회 분납)". "캐시백"·"전액 면제"·"0%" 문구 삭제(8개 로케일).
4. 카드 기본값: `DEFAULT_PRICING_RULES.cards`를 위 리서치 값으로 교체(연회비 불명은 `null`, 3구간 없는 카드는 2구간). `shared/rentalQuote.test.ts`에 "카드사별 값이 서로 다르다"(최소 3개 카드의 30만 구간 할인이 상이) 케이스 추가. 카드 비교 위젯은 연회비 `null`이면 "연회비 카드사 확인" 표기.
5. 깨진 이미지: 코드 쪽은 `<img onError>`로 제품 기본 사진(`/products/coway_<appliance>.png`, `applianceCategoryMap` 사용) 대체 + `EmptyCatalogNotice` 스타일의 자리표시. 데이터 쪽은 `scripts/check-product-images.mjs`(dry-run: Firestore 제품 `image`·`variants[].productImage`·`sceneImages` URL이 `client/public`에 존재하거나 R2/https인지 검사, 깨진 목록 출력, `--fix`면 `/manus-storage/*` 중 파일명 접두어가 같은 실제 파일로 매핑 제안만 기록). **실행은 사장님이.** 관리자 제품 목록에 "이미지 깨짐" 배지(HEAD 요청 결과 캐시).
6. 특판 URL: `parseSpecialCodeFromSearch` 결과가 있으면 `pricingRules.validateSpecialCode`를 호출해 유효 → 토스트 성공 + 배지, 무효·만료 → `toast.error`(입력창과 같은 문구) + 일반가. 검증 전에는 쿼리를 지우지 않고, 검증 후 `history.replaceState`로 정리. 테스트 `client/src/lib/specialChannel.test.ts`에 무효 코드 → 안내 콜백 호출 케이스.
7. 모바일 헤더·도면(375px 기준):
   - 헤더는 한 줄 고정 높이 56px: 좌 뒤로가기(아이콘만, `aria-label`), 중앙 현재 화면 제목 1개(주거명 또는 품목명, 말줄임), 우 아이콘 버튼 2개(도면/실사 토글, 예산) + 언어(아이콘). 텍스트 라벨은 `sm:` 이상에서만. `HybridShowroom1An`이 커지면 `ShowroomHeader.tsx`로 분리.
   - 힌트 문구는 헤더 아래 별도 띠(헤더 높이만큼 `padding-top`), 3초 후 자동 페이드.
   - 예산·시트·진단 팝업은 `top: 56px` 아래에서 시작(헤더 뒤로 들어가지 않음), 배경 스크롤 잠금.
   - 도면 뷰: 핀 좌표를 이미지 비율 기준(%)으로 두고 이미지 `object-fit: contain` 영역 안에만 배치, 겹치는 핀은 세로로 24px씩 밀어내기(`resolvePinCollisions()` 순수 함수, 테스트), 이미지가 뷰포트를 다 못 채우면 위아래 빈 영역에 주거 설명 카드(제품 수·월 최저가 합)를 채운다.
8. 크기 비교 위젯: `HousingSelectionScreen`에서 제거. 모델 시트의 `SizeCompareOverlay`(M22)만 남긴다. `KitchenSpaceScaleWidget.tsx`는 참조 0이면 삭제.
9. 톤앤매너:
   - 팔레트: 쇼룸의 다크 그린을 기준으로 `index.css`에 `[data-theme="showroom"]` 토큰 세트(`--background/--card/--primary/--accent/--border`)를 정의하고, 홈·쇼룸·예산·시트·진단·장바구니·비교표가 전부 이 토큰만 쓴다(하드코딩 `#`·`oklch` 색상을 컴포넌트에서 제거, `client/src/components/home/**`에 색상 리터럴 0건 테스트). 도면 핀도 같은 토큰(파란색 제거). 관리자 화면은 건드리지 않는다.
   - 카피: `client/src/locales/ko.json`의 홈·쇼룸 문구 중 검증 안 된 주장 삭제·교체 — "방문 약속 스트레스 0%"→"택배로 받아 직접 교체", "코디 4개월 고온·파동 살균 케어"→"코웨이 방문관리 4개월 주기", "12종 + 하트서비스"→"12종", "원터치 자가관리 (월 -3,000원 추가 할인)"→"셀프관리 시 월 렌탈료 절감(제품별 상이)", 주거 카드의 "매트리스, 공기청정기, 슬림정수기, 인덕션, 비데 5종" 같은 구성 문구는 실제 Firestore 제품 수로 계산해 표기. 금지어 테스트 `client/src/lib/copyGuard.test.ts`: 홈·쇼룸 키(`showroom.*`, `housing.*`, `budget.*`, `quiz.*`, `catalog.*`) 값에 `0%|전액 면제|캐시백|100%|완벽|무조건|최저가 보장` 없음(8개 로케일 ko 기준 검사).
   - 시각 규격: 터치 타겟 44px, 본문 14px 이상, 한 화면에 강조색 버튼 1개.
10. 검사기 보강(`check-artifacts.mjs`): `wired` 항목에 문자열 대신 객체 `{ symbol, trigger }`를 허용하고 `trigger`가 있으면 그 정규식이 소스 어딘가에 있어야 PASS(예: `HomeQuiz` → `setIsQuizOpen\(true\)`). 기존 문자열 항목은 그대로 동작. `check-artifacts.test.mjs`에 케이스 추가. **ARTIFACTS.json은 이번에도 수정 금지**(M28 명세는 클로드가 이미 넣었다).
11. 로케일: 바뀐 문구 전부 8개 로케일 실번역. 테스트 통과 후 REPORT에 "삭제한 카피 목록"을 원문·대체문 표로.
**owns**: `customer-home/client/src/components/home/1an/{ShowroomRealsceneView,HybridShowroom1An,ShowroomHeader,ShowroomFloorplanView,HousingSelectionScreen,CartBenefitCalculator,BudgetSlider,MobileProductModelSheet,MobileProductModelSheetDetail,KitchenSpaceScaleWidget}.tsx`, `customer-home/client/src/components/home/1an/*.css`, `customer-home/client/src/components/home/1an/ShowroomRealsceneView.name.test.tsx`, `customer-home/client/src/components/home/{QuizEntryCard,HomeQuiz,ResumeCard,SpecialCodeEntry,ProductCompareSheet}.tsx`, `customer-home/client/src/pages/Home.tsx`, `customer-home/client/src/lib/{specialChannel,pinCollisions,copyGuard}.ts`, `customer-home/client/src/lib/{specialChannel,pinCollisions,copyGuard}.test.ts`, `customer-home/client/src/index.css`, `customer-home/shared/pricing.ts`, `customer-home/shared/rentalQuote.test.ts`, `customer-home/scripts/check-product-images.mjs`, `customer-home/scripts/check-artifacts.mjs`, `customer-home/scripts/check-artifacts.test.mjs`, `customer-home/client/src/components/admin/AdminProductList.tsx`, `customer-home/client/src/locales/*.json`
**verify**: `cd customer-home && node --test scripts/check-artifacts.test.mjs && npm test -- client/src/components/home/1an/ShowroomRealsceneView.name.test.tsx client/src/lib/specialChannel.test.ts client/src/lib/pinCollisions.test.ts client/src/lib/copyGuard.test.ts shared/rentalQuote.test.ts && node scripts/check-artifacts.mjs M28 && npm run harness`

---

## M29 이후
M29·M30·M31은 `_prod_batches/NIGHT_PLAN_20260904.md`에 있다(이 파일에는 완료된 M15~M28만 남김). 새 배치는 그 파일 또는 새 야간 플랜 파일에 쓴다.
