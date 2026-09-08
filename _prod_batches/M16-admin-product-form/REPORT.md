# M16: 관리자 제품 폼 개편(색상·쇼룸 이미지 표·가격표·프로모션) + 전역 가격 규칙 화면 완료 보고서

## 1. 수행 개요
- **배치**: M16
- **커밋**: `f1697c2`
- **목표**:
  - 관리자 제품 폼 탭 개편: 기본 정보 / 색상 / 쇼룸 이미지 / 가격표 / 프로모션 5개 탭 분리
  - 색상 탭 (`AdminProductVariantsTab`): 색상 추가·삭제, 대표(기본) 색상 지정, 품절/단종 상태 제어, 색상별 단독 누끼 사진 업로드 연동
  - 쇼룸 이미지 탭 (`AdminProductSceneImagesTab`): 색상 × 3개 씬(studio, tworoom, apt84) 2D 매트릭스 표, 파일명 자동 패턴 매칭기(`sceneImageMatcher`), 4단계 대체 라벨 표시
  - 가격표 탭 (`AdminProductPriceTableTab`): 채널 탭(일반/특판), 약정(36~108) × 관리방식(방문/셀프), 엑셀 TSV 붙여넣기 파서, 표시 최저가(`minMonthlyFee`) 자동 연동
  - 프로모션 탭 (`AdminProductPromotionsTab`): 개별 제품 할인 프로모션(정액/반값/등록비면제 등) 등록 및 만료 감지
  - 전역 가격 규칙 화면 (`AdminPricingRules`): 사장 권한(`minRole="president"`), 공통 렌탈 정책, 제휴카드 9개사 구간표, 특판 코드(`specialCodes`) 관리
  - 저장 전 5종 비차단 경고 배너 (`productPricingWarnings`)
  - WebP 사본 지원 키워드 보강 (`server/storage.ts`) 및 8개 국어 로케일 동기화

## 2. 검증 결과
- `check-artifacts M16`: PASS (파일 9종, grep 13종, wired 7종 100% 통과)
- `npm test -- client/src/lib/sceneImageMatcher.test.ts client/src/lib/productPricingWarnings.test.ts`: 12/12 PASS
- `customer-home` 하네스: 16개 게이트 100% PASS (16/16)
- `partners-recruiting`: check / test / build 100% PASS

## 3. 미완료 항목
- 없음 (전체 완료)
