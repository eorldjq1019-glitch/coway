# M27: 쇼룸 하드코딩 상수 완전 제거 + 빈 카탈로그 상태 + .test.tsx 실행 누락 보정 완료 보고서

## 1. 수정 및 신규 파일 목록 (owns 대조)
- [NEW] `customer-home/shared/applianceCategoryMap.json`: 품목(Appliance)↔카테고리(Category) 대응표를 단일 JSON으로 정의하여 TS와 MJS가 공통 참조 (26줄)
- [NEW] `customer-home/client/src/lib/applianceCategoryMap.ts`: `applianceCategoryMap.json`을 읽어 `CATEGORY_TO_APPLIANCE`, `APPLIANCE_CATEGORIES`, `isApplianceMatch`, `getApplianceForCategory` 순수 함수 export (28줄)
- [MOD] `customer-home/scripts/migrate-product-pricing.mjs`: 인라인 `categoryToAppliance` 대신 `applianceCategoryMap.json`을 직접 파싱하여 동일 매핑 참조하도록 수정 (63줄)
- [NEW] `customer-home/client/src/hooks/useApplianceModels.ts`: `isApplianceMatch`를 활용하여 품목별 제품 필터링 및 단종(`status: "discontinued"`) 제외 모델 목록 계산 훅 (22줄)
- [NEW] `customer-home/client/src/components/home/1an/EmptyCatalogNotice.tsx`: 제품 0개 시 "이 품목은 준비 중입니다" + M25 비대면/상담 진입 버튼, loading 시 스켈레톤, error 시 재시도 버튼 렌더링 (108줄)
- [MOD] `customer-home/client/src/components/home/1an/MobileProductModelSheet.tsx`: `CATEGORY_MODELS` 및 `ModelVariant` 인터페이스 완전 삭제, 빈 카탈로그/로딩/에러 시 `EmptyCatalogNotice` 렌더링 및 가격/칩/약정/적용 버튼 일체 숨김 (153줄로 축소)
- [MOD] `customer-home/client/src/components/home/1an/ShowroomRealsceneView.tsx`: `CATEGORY_MODELS` import 및 참조 삭제, `useApplianceModels` 훅 바인딩, `products={products}` 전달 (194줄로 축소)
- [MOD] `customer-home/scripts/harness/line-limit-baseline.json`: `MobileProductModelSheet.tsx` 기준선을 205줄에서 155줄로 하향 조정
- [MOD] `customer-home/vitest.config.ts`: `include` 배열에 `"client/src/**/*.test.tsx"` 추가하여 컴포넌트 단위 테스트 실행 활성화
- [NEW] `customer-home/client/src/hooks/useApplianceModels.test.ts`: 품목 필터링, 0개 처리, 단종 제외, 그리고 `client/src` 내 `CATEGORY_MODELS` 검색 0건 검증 (62줄)
- [NEW] `customer-home/client/src/components/home/1an/EmptyCatalogNotice.test.tsx`: 빈 카탈로그 안내, 로딩 스켈레톤, 에러 alert 역할 검증 (44줄)
- [MOD] `customer-home/client/src/locales/*.json` (8개 국어): `catalog.empty.*` (title, desc, consultBtn, noCallBtn, retry, loading, error) 키 반영

## 2. 검증 6단계 실행 결과 (Exit Code 0 전건 확인)
1. `node scripts/check-i18n.mjs`:
   - ✅ PASS: 코드→사전 누락 0건, 언어별 미번역 0건 (exit code 0)
2. `node scripts/check-artifacts.mjs M27`:
   - ✅ PASS: 파일 5개 존재, Grep 6건 매칭, Wired 심볼 3건 확인 (exit code 0)
3. `npm test -- client/src/hooks/useApplianceModels.test.ts client/src/components/home/1an/EmptyCatalogNotice.test.tsx client/src/components/home/1an/SizeCompareOverlay.test.tsx`:
   - ✅ PASS: 3개 파일 10/10 단위 테스트 전건 통과 (exit code 0)
4. `npm run check`:
   - ✅ PASS: TypeScript 엄격 컴파일 `tsc --noEmit` 0 Errors (exit code 0)
5. `npm run harness`:
   - ✅ PASS: 16개 게이트(정적 무결성, 200줄 원칙, esbuild 번들링, 4-Tier RBAC, PIPA 마스킹, 라이프사이클 E2E 시뮬레이터) 100% 통과 (exit code 0)
6. `cd ../partners-recruiting && npm run check && npm test && npm run build`:
   - ✅ PASS: 파트너스 리크루팅 빌드 및 55/55 테스트 전건 통과 (exit code 0)

## 3. 처리하지 못한 항목 (미완)
- 없음. 전 항목 요구사항 및 사용자 제약사항 완수.

## 4. 작업 중 발견 사항 (범위 밖)
- 없음.
