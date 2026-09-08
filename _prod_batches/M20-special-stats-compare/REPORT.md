# M20 배치 완료 보고서

## 1. 개요
- **배치명**: M20: 특판 성과·모델 비교·검색 노출
- **커밋 해시**: `3d7457a`
- **완료 일시**: 2026-09-03T21:05:06+09:00

## 2. 작업 내역 및 수정 파일 목록 (owns 대조)
- `customer-home/server/db/specialCodeStats.ts`: 특판 코드별 유입(`special_enter` 이벤트), 상담 신청 수, 계약 체결 수 및 전환율 집계 로직 구현
- `customer-home/server/routers/pricingRules.ts`: `specialCodeStats` tRPC 프로시저 추가 (manager 이상 열람 권한 적용)
- `customer-home/server/specialCodeStats.test.ts`: 코드별 유입·상담·계약 집계, 기간 경계 필터링, 데이터 무결성 단위 테스트 3개 작성 및 100% 통과
- `customer-home/client/src/components/admin/pricing/AdminSpecialCodeStats.tsx`: 기간 필터(7일, 30일, 전체), 성과 테이블 및 CSV 내보내기 UI 구현
- `customer-home/client/src/pages/AdminPricingRules.tsx`: 가격 규칙 하위 탭에 "특판 성과 분석" (`AdminSpecialCodeStats`) 배선
- `customer-home/client/src/lib/specialChannel.ts`: 특판 코드 저장 시 `special_enter` 이벤트 추적 연동
- `customer-home/client/src/lib/productCompare.ts`: sessionStorage 기반 모델 비교 상태 관리 (동일 카테고리 검증, 최대 3개 상한 제약) 구현
- `customer-home/client/src/lib/productCompare.test.ts`: 3개 상한 거부, 카테고리 불일치 거부, 추가/삭제 단위 테스트 3개 작성 및 100% 통과
- `customer-home/client/src/components/home/ProductCompareSheet.tsx`: 동일 카테고리 최대 3개 모델 스펙, 색상, 약정별 렌탈료, 카드할인가 나란히 비교 및 바로 장바구니 담기 UI 구현
- `customer-home/client/src/components/home/1an/MobileProductModelSheetDetail.tsx`: "다른 모델과 비교하기" 액션 버튼 배선
- `customer-home/client/src/components/home/ProductJsonLd.tsx`: 검색 엔진 최적화를 위한 Schema.org Product/Offer 구조화 데이터 생성기 (단종 제품 제외, 특판가 제외, 품절 상태 반영) 구현
- `customer-home/client/src/components/home/ProductJsonLd.test.ts`: 단종 제외, 특판가 미포함, 품절 여부, Schema.org 구조 검증 단위 테스트 4개 작성 및 100% 통과
- `customer-home/client/src/pages/Home.tsx`: `ProductJsonLd` 및 `ProductCompareSheet` 배선
- `customer-home/client/src/locales/*.json`: 8개 국어 `compare.*` 및 `specialStats.*` 사전 키 추가

## 3. 검증 (Verify) 결과
- `node scripts/check-artifacts.mjs M20`: **PASS (exit code 0)**
- `npm test -- server/specialCodeStats.test.ts client/src/lib/productCompare.test.ts client/src/components/home/ProductJsonLd.test.ts`: **PASS (10/10 tests, exit code 0)**
- `npm run check` (`tsc --noEmit`): **0 Errors (exit code 0)**
- `npm run harness` (customer-home 16개 게이트): **16/16 PASS (exit code 0)**
- `partners-recruiting` (`check && test && build`): **0 Errors / 15 test files (55 tests) PASS / build OK (exit code 0)**

## 4. 미완 항목
- 없음 (원문 명시 전 항목 완료)

## 5. 범위 밖이라 안 고친 사항
- 없음
