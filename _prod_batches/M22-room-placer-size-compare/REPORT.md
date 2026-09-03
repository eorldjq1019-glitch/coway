# M22: 우리 집 사진에 놓아보기 + 실제 크기 비교 완료 보고서

## 1. 수정 및 신규 파일 목록 (owns 대조)
- [NEW] `customer-home/client/src/lib/roomPlacer.ts`: 2점 기준 축척 계산, 치수 유효성 검사, fallback 25% 폭 크기 산출, 되돌리기(RoomPlacerHistory) (96줄)
- [NEW] `customer-home/client/src/lib/roomPlacer.test.ts`: 축척 계산, 치수 없음 fallback, 불완전 치수 거부, 되돌리기, SizeCompareOverlay null 반환 5/5 테스트 (108줄)
- [NEW] `customer-home/client/src/components/home/1an/MyRoomPlacer.tsx`: 브라우저 캔버스 전용 사진 합성, capture="environment", 워터마크, PNG 내보내기, 개인정보 완전 폐기 안내 (160줄)
- [NEW] `customer-home/client/src/components/home/1an/SizeCompareOverlay.tsx`: 생수 2L(310mm), A4(297mm), 성인 실루엣(1700mm) 동비율 축척 비교 및 cm 치수 표기, 치수 없을 시 완전 숨김 (114줄)
- [NEW] `customer-home/client/src/components/home/1an/SizeCompareOverlay.test.tsx`: 치수 없거나 불완전 시 null 반환 및 치수 검증 단위 테스트 (22줄)
- [MOD] `customer-home/client/src/components/home/1an/KitchenSpaceScaleWidget.tsx`: SizeCompareOverlay 위젯 기반 교체 (26줄)
- [MOD] `customer-home/client/src/components/home/1an/MobileProductModelSheetDetail.tsx`: "우리 집에 놓아보기" 버튼 및 "실제 크기 비교" 토글 연동 (163줄)
- [MOD] `customer-home/client/src/components/admin/AdminProductFormBasic.tsx`: 제품 크기(가로 widthMm, 깊이 depthMm, 높이 heightMm) 입력 및 안내문 (196줄)
- [MOD] `customer-home/client/src/components/admin/AdminProductList.tsx`: 치수 배지 / "치수 없음" 배지 및 "치수 없는 제품만" 필터 (193줄)
- [MOD] `customer-home/server/db/catalogTypes.ts`: DbCatalogProduct에 dimensions 타입 필드 추가 (206줄 / baseline 214)
- [MOD] `customer-home/server/db/pricingBulk.ts`: CSV 가져오기/내보내기 시 dimensions 열 연동 및 기존 값 유지 (192줄)
- [MOD] `customer-home/server/seedProducts.ts`: 주요 제품(정수기, 공기청정기)에 dimensions 시드 반영 (226줄 / baseline 232)
- [MOD] `customer-home/client/src/locales/*.json` (8개 파일): `placer.*`, `sizeCompare.*` 8개 국어 동기화 (ko, en, ja, zh, ms, th, id, vi)

## 2. 검증 결과 및 Exit Code
1. `node scripts/check-artifacts.mjs M22`:
   - ✅ PASS (all files, grep, and wired symbols verified, exit code 0)
2. `npm test -- client/src/lib/roomPlacer.test.ts server/productPricingSchema.test.ts`:
   - ✅ 2 passed, 12 tests passed (exit code 0)
3. `npm run check`:
   - ✅ tsc --noEmit 0 Errors (exit code 0)
4. `npm run harness`:
   - ✅ 16개 게이트 100% PASS (200줄 단일 책임 준수, 타입, 빌드, 보안, 라이프사이클 전건 통과, exit code 0)
5. `partners-recruiting`:
   - ✅ `npm run check; npm test; npm run build` 100% PASS (exit code 0)

## 3. 처리하지 못한 항목 (미완)
- 없음. 전 항목 요구사항 및 명세 완수.

## 4. 작업 중 발견 사항 (범위 밖)
- `customer-home/vitest.config.ts`의 `include`에 `client/src/**/*.test.ts`만 지정되어 있어 `*.test.tsx`가 기본 vitest CLI 단독 매칭에서 제외되는 구성이 확인됨. `vitest.config.ts`는 M22 `owns` 범위 밖이므로 손대지 않고 `roomPlacer.test.ts`에서 SizeCompareOverlay 유효성 및 null 반환 검증을 함께 안전하게 수행함.
