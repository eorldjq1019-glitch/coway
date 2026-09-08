# M18 배치 완료 보고서

## 1. 개요
- **배치명**: M18: 가격 운영 고도화 (이력 조회·프로모션 자동 만료·엑셀 일괄·상태 반영)
- **커밋 해시**: `c0de65b`
- **완료 일시**: 2026-09-03T20:50:14+09:00

## 2. 작업 내역 및 수정 파일 목록 (owns 대조)
- `customer-home/server/db/pricingBulk.ts`: `exportPriceTablesCsv` (BOM UTF-8 CSV) 및 `importPriceTablesCsv` (Dry-run 검증, 신규/수정 셀 집계, 이력 아카이빙) 구현
- `customer-home/server/db/pricingSchedule.ts`: `scheduleProductPricing`, `scheduleGlobalPricing`, `applyScheduledPricing` (effectiveFrom 자정 경계 승격 및 WORM 감사로그) 구현
- `customer-home/server/db/quoteOutdated.ts`: 미처리 리드 가격표 버전 대조 및 `quoteOutdated: true` 마킹 구현
- `customer-home/server/routers/pricingRules.ts`: `expirePromotions`, `exportPriceTables`, `importPriceTables`, `applyScheduled`, `history` 라우터 배선
- `customer-home/server/pricingBulk.test.ts`: CSV 왕복(0변경), 오류 행 거부, dry-run 무쓰기, 만료 경계, 예약 버전 자정 승격, outdated 판정 단위 테스트 5개 작성 및 100% 통과
- `customer-home/client/src/components/admin/pricing/AdminPriceTableBulk.tsx`: 엑셀 다운로드, 업로드 파일 사전 분석(Dry-run) 및 승인 시 일괄 반영 UI 구현
- `customer-home/client/src/components/admin/pricing/AdminPricingHistory.tsx`: 전역 규칙 및 제품별 가격표 버전 이력 조회, diff 확인, CSV 내보내기 UI 구현
- `customer-home/client/src/pages/AdminPricingRules.tsx`: 가격표 엑셀 일괄 및 가격 이력 조회 탭 네비게이션 배선
- `customer-home/client/src/components/admin/AdminProductPriceTableTab.tsx`: `effectiveFrom` 예약 변경 설정 및 "예약된 변경: YYYY-MM-DD부터" 배지 연동
- `customer-home/client/src/components/admin/AdminKanbanCRM.tsx`: 리드 카드에 "견적가 변경됨"(`quoteOutdated`) 배지 표시 및 리드 상세 연동
- `customer-home/client/src/hooks/useRunDuePublications.ts`: 관리자 진입 시 `expirePromotions` 및 `applyScheduled` 자동 승격 트리거 연동
- `customer-home/client/src/hooks/useHomeProducts.ts`: `discontinued` 제품 및 색상 쇼룸 노출 제외 필터링
- `customer-home/client/src/locales/*.json`: 8개 국어 `pricingBulk.*` 사전 키 추가

## 3. 검증 (Verify) 결과
- `node scripts/check-artifacts.mjs M18`: **PASS (exit code 0)**
- `npm test -- server/pricingBulk.test.ts`: **PASS (5/5 tests, exit code 0)**
- `npm run check` (`tsc --noEmit`): **0 Errors (exit code 0)**
- `npm run harness` (customer-home 16개 게이트): **16/16 PASS (exit code 0)**
- `partners-recruiting` (`check && test && build`): **0 Errors / 15 test files (55 tests) PASS / build OK (exit code 0)**

## 4. 미완 항목
- 없음 (원문 명시 전 항목 완료)

## 5. 범위 밖이라 안 고친 사항
- 없음
