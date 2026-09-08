# M15: 가격·색상·쇼룸 이미지 데이터 모델 + 견적 계산기 + 이관 완료 보고서

- **커밋 해시**: `aac4b38`
- **배치**: M15
- **완료 일시**: 2026-09-03
- **실행 명령**: `npm test -- shared/rentalQuote.test.ts server/productPricingSchema.test.ts`, `node scripts/check-artifacts.mjs M15`, `npm run harness`

## 1. 구현 내용 요약
1. **공통 타입 및 Zod 스키마 (`shared/pricing.ts`)**:
   - `TermMonths` (36/60/72/84/108), `CareType` (visit/self), `Channel` (general/special/affiliate/corporate).
   - `PriceTable`, `Promotion`, `Variant`, `SceneImages`, `SpecialCode`, `GlobalPricingRules` 타입 및 Zod 스키마 정의.
   - `DEFAULT_PRICING_RULES`: 자동이체 1,000원, 등록비 10만원(10회 분납), 결합할인 (신규 5%, 재렌탈 3%, 동시 10%, 동시재렌탈 6%, 등록비 면제), 선납/사업자 할인율, 위약금 잔여 10%/20%, 제휴카드 9개사 및 실적 구간.
   - `QuoteSnapshot` (`validUntil` 포함) 규격 구현.
2. **순수 견적 계산 함수 (`shared/rentalQuote.ts` & 단위 테스트)**:
   - `computeRentalQuote`: 기본 렌탈료 추출, 특판 셀 부재 시 일반가 자동 대체, 결합/선납/사업자/수동할인(0원 음수 하한 적용), 제휴카드 청구할인, 위약금 계산 클로저 (`calculatePenaltyAt(usedMonths)`).
   - `minMonthlyFee`: 표 내 최소 월 렌탈료 계산.
   - `shared/rentalQuote.test.ts`: 아이콘 정수기 3 8개 셀 기준 10개 시나리오 100% 검증.
3. **서버 검증 및 WORM 버전 아카이빙 (`server/db/productPricingSchema.ts`, `server/db/pricingHistory.ts`)**:
   - `productPricingSchema.ts`: `isDefault` 정확히 1개 검증, `discontinued` 색상 기본 설정 불가, aliases 소문자 정규화, housingId 검증.
   - `server/productPricingSchema.test.ts`: 7개 테스트 케이스 100% 통과.
   - `pricingHistory.ts`: `pricing_rules_history/{version}`, `products/{id}/priceHistory/{version}` 및 `auditLogs` WORM 감사로그 기록.
4. **tRPC 라우터 마운트 (`server/routers/pricingRules.ts`, `server/routers/products.ts`, `server/routers.ts`)**:
   - `pricingRules.get`, `pricingRules.save` (`presidentProcedure`), `pricingRules.specialCodes.*`, `validateSpecialCode` 구현 및 `appRouter` 바인딩.
   - `products.upsert`에 `productPricingFieldsSchema` 병합 및 가격표 이력 자동 저장 연동.
5. **하네스 16게이트 확장 (`scripts/harness/02-business-guard.ts`)**:
   - "렌탈 견적 산식 (computeRentalQuote)" 게이트 추가 (16/16 게이트 통과).
6. **시드 및 이관 스크립트 (`server/seedProducts.ts`, `scripts/migrate-product-pricing.mjs`)**:
   - 아이콘 정수기 2에 8셀 가격표, 2개 색상 variant, 쇼룸 3종 씬 이미지 시드 반영.
   - `migrate-product-pricing.mjs` 작성 완료 (지침에 따라 실행하지 않음).

## 2. 검증 결과
- `check-artifacts M15`: PASS
- `npm test -- shared/rentalQuote.test.ts server/productPricingSchema.test.ts`: PASS (exit code 0)
- `npm run harness`: 16/16 게이트 전건 PASS (소요 시간 16.72s)
- `partners-recruiting`: check, test, build 100% 통과 (0 Errors)
