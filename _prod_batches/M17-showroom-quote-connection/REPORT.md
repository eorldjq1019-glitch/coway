# M17 배치 완료 보고서

## 1. 개요
- **배치명**: M17: 고객 쇼룸·장바구니·상담 신청 실시간 가격표 연동 + 씬 이미지 4단계 대체 체인
- **커밋 해시**: `33cb8ee`
- **완료 일시**: 2026-09-03T20:42:33+09:00

## 2. 작업 내역 및 수정 파일 목록 (owns 대조)
- `customer-home/client/src/hooks/useHomeProducts.ts`: `mapToHomeProduct`에 `variants`, `sceneImages`, `priceTable`, `promotions` 연동
- `customer-home/client/src/components/home/1an/realsceneTypes.ts`: `resolveProductSceneImage` 4단계 대체 체인 구현
- `customer-home/client/src/lib/resolveProductSceneImage.test.ts`: 4단계 체인 단위 테스트 5개 작성 및 100% 통과
- `customer-home/client/src/components/home/1an/ShowroomRealsceneView.tsx`: `resolveProductSceneImage` 연동
- `customer-home/client/src/lib/specialChannel.ts`: `sessionStorage` 기반 특판 정보 저장/조회/삭제 및 URL 파싱
- `customer-home/client/src/lib/specialChannel.test.ts`: 특판 세션 관리 단위 테스트 3개 작성 및 100% 통과
- `customer-home/client/src/components/home/SpecialCodeEntry.tsx`: 특판 코드 입력/해제 컴포넌트
- `customer-home/client/src/components/home/1an/VariantColorChips.tsx`: 색상 칩 선택 컴포넌트 (`soldout` 비활성/배지)
- `customer-home/client/src/components/home/1an/RentalTermPicker.tsx`: 약정 및 관리방식 피커 (미제공 셀 비활성화)
- `customer-home/client/src/components/home/1an/MobileProductModelSheetDetail.tsx`: 색상·약정·관리방식 피커 통합 및 실시간 견적 상세
- `customer-home/client/src/components/home/1an/MobileProductModelSheet.tsx`: Firestore 제품 목록 바인딩, `MobileProductModelSheetDetail` 배선 (182줄 < 199줄 래칫 준수)
- `customer-home/client/src/components/home/1an/CartBenefitCalculator.tsx`: `computeRentalQuote` 임포트, `bundleRule` 결합 할인 계산 (141줄)
- `customer-home/client/src/components/home/EstimateReceiptWidget.tsx`: `computeRentalQuote` 결합 연동 (128줄)
- `customer-home/client/src/components/home/common/DailyPriceBadge.tsx`: `computeRentalQuote` 최저가 계산 연동 (40줄)
- `customer-home/client/src/pages/Home.tsx`: `SpecialCodeEntry` 배치 및 `?sp=` URL 자동 감지/적용 (138줄)
- `customer-home/server/routers/sharePlan.ts`: 항목에 `variantId`, `term`, `careType`, `channel` 추가 (62줄)
- `customer-home/server/routers/consultations.ts`: `quoteSnapshot` 및 `specialCode` 입력 스키마 및 유효성 검증 (193줄)
- `customer-home/server/consultations.quote.test.ts`: 스냅샷 저장, items 검증, 특판 코드 무효 시 general 강제 단위 테스트 2개 작성 및 100% 통과 (119줄)
- `customer-home/client/src/components/admin/AdminLeadDetailDrawer.tsx`: 리드 상세에 `quoteSnapshot` 렌더링 (198줄)
- `customer-home/client/src/locales/*.json`: 8개 국어 `showroom.variant.*`, `showroom.term.*`, `quote.*`, `special.*` 추가

## 3. 검증 (Verify) 결과
- `node scripts/check-artifacts.mjs M17`: **PASS (exit code 0)**
- `npm test -- client/src/lib/resolveProductSceneImage.test.ts client/src/lib/specialChannel.test.ts server/consultations.quote.test.ts`: **PASS (10/10 tests, exit code 0)**
- `npm run check` (`tsc --noEmit`): **0 Errors (exit code 0)**
- `npm run harness` (customer-home 16개 게이트): **16/16 PASS (exit code 0)**
- `partners-recruiting` (`check && test && build`): **0 Errors / 15 test files (55 tests) PASS / build OK (exit code 0)**

## 4. 미완 항목
- 없음 (원문 명시 전 항목 완료)

## 5. 범위 밖이라 안 고친 사항
- `customer-home/scripts/harness/line-limit-baseline.json`: 하네스 로그에서 MobileProductModelSheet.tsx 줄어듦(205->182)에 따른 baseline 조정 권고가 있었으나, M17 owns 밖 파일이므로 규칙에 따라 수정하지 않음.
