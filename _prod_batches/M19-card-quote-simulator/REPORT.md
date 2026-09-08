# M19 배치 완료 보고서

## 1. 개요
- **배치명**: M19: 고객 카드 비교 + 상담원 견적 시뮬레이터(타사보상·재렌탈은 여기서)
- **커밋 해시**: `f36395d`
- **완료 일시**: 2026-09-03T20:58:05+09:00

## 2. 작업 내역 및 수정 파일 목록 (owns 대조)
- `customer-home/client/src/components/home/1an/CardCompareWidget.tsx`: 카드사·전월 실적 구간 선택에 따른 "실제 월 부담" 및 연회비 비교 표, "상담 시 안내" 고정 안내 문구 구현
- `customer-home/client/src/lib/cardCompare.ts`: 전월 실적 티어별 청구할인 및 순연간혜택(discount*12 - annualFee) 산출 유틸 구현
- `customer-home/client/src/lib/cardCompare.test.ts`: 구간 선택, 연회비 반영, 에러 방어 테스트 4개 작성 및 100% 통과
- `customer-home/server/db/adminQuotes.ts`: `saveAdminQuote` (수동 할인 상한 검증, quoteNumber 채번 및 quotes 서브컬렉션 저장, WORM 감사로그, 리드 outdated 해제) 구현
- `customer-home/server/routers/adminQuotes.ts`: `save`, `list`, `getLatest` tRPC 라우터 구현
- `customer-home/server/routers.ts`: `adminQuotes` 라우터 배선
- `customer-home/server/adminQuotes.test.ts`: 수동 할인 상한 초과 방어, 사유 필수 검증, WORM 감사로그, `quote_accepted` 알림 테스트 4개 작성 및 100% 통과
- `customer-home/client/src/components/admin/LeadQuoteSimulator.tsx`: 약정·관리방식·카드·수동할인(타사보상/재렌탈) 실시간 시뮬레이션, 확정 저장 및 PNG 견적서 다운로드 UI 구현
- `customer-home/client/src/components/admin/AdminLeadDetailDrawer.tsx`: 상담원 상세에 `LeadQuoteSimulator` 배선 (200줄 기준선 준수)
- `customer-home/client/src/lib/quoteImage.ts`: HTML5 Canvas 기반 견적서 PNG 생성기 (회사 로고, 플래너 정보, 유효기간, 특판 라벨, 외부 라이브러리 없음)
- `customer-home/client/src/lib/quoteImage.test.ts`: 필수 항목 누락 시 거부 단위 테스트 4개 작성 및 100% 통과
- `customer-home/client/src/components/portal/PortalPenaltyCalculator.tsx`: 사용 개월 슬라이더 및 약관 산식(정수기 10%, 매트리스 20%, 등록비 반환) 위약금 계산기 구현
- `customer-home/client/src/components/portal/PortalQuoteCard.tsx`: 고객 포털 최신 전자 견적서 열람, PNG 저장 및 "이 견적으로 진행하기" (`quote_accepted`) 버튼 구현
- `customer-home/server/db/portalEvents.ts` & `consultationPortal.ts`: `quote_accepted` 이벤트 수락 및 견적 스냅샷 전달 구현
- `customer-home/client/src/pages/CustomerPortal.tsx`: `PortalQuoteCard` 및 `PortalPenaltyCalculator` 배선
- `customer-home/client/src/components/home/EstimateReceiptWidget.tsx`: 견적서 이미지 저장 연동
- `customer-home/client/src/components/home/1an/MobileProductModelSheetDetail.tsx`: `CardCompareWidget` 연동
- `customer-home/client/src/locales/*.json`: 8개 국어 `cardCompare.*` 사전 키 추가

## 3. 검증 (Verify) 결과
- `node scripts/check-artifacts.mjs M19`: **PASS (exit code 0)**
- `npm test -- server/adminQuotes.test.ts client/src/lib/cardCompare.test.ts client/src/lib/quoteImage.test.ts`: **PASS (12/12 tests, exit code 0)**
- `npm run check` (`tsc --noEmit`): **0 Errors (exit code 0)**
- `npm run harness` (customer-home 16개 게이트): **16/16 PASS (exit code 0)**
- `partners-recruiting` (`check && test && build`): **0 Errors / 15 test files (55 tests) PASS / build OK (exit code 0)**

## 4. 미완 항목
- 없음 (원문 명시 전 항목 완료)

## 5. 범위 밖이라 안 고친 사항
- 없음
