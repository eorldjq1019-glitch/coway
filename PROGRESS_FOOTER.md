# 코웨이 푸터 사업자 정보 기본값 적용 경과 보고

## 1. 변경 요약
- `customer-home/shared/businessInfoDefaults.ts`, `partners-recruiting/shared/businessInfoDefaults.ts`: 사업자등록증(2026-10-02 발급) 기준 기본값 상수(`BUSINESS_INFO_DEFAULTS`) 추가 (유한회사 더좋은컴퍼니, 대표자 장종호, 사업자등록번호 164-81-03858, 주소 부산광역시 동구 중앙대로 263 지하 1층 505호).
- `customer-home/client/src/components/home/SiteFooter.tsx`: DB 설정값(business_info) 비어있을 시 기본값 병합 표시, `email` 추가, 카피라이트 운영자명(`© {연도} {companyName}`)으로 변경.
- `partners-recruiting/client/src/components/SiteFooter.tsx`: DB 설정값(businessInfo) 비어있을 시 기본값 병합 표시, `대표자: {ceoName}`, `통신판매업신고: {mailOrderNumber}`, `이메일: {email}` 추가.
- `partners-recruiting/server/partnersSchemas.ts`: `businessInfoSchema`에 `ceoName`, `mailOrderNumber`, `email` 선택적 필드 추가.
- `customer-home/client/src/components/home/SiteFooter.test.tsx`: 기본값 표시, DB 값 우선순위, 빈 필드 미표시 및 카피라이트 단언 테스트 3건 신규 작성.
- `partners-recruiting/client/src/components/SiteFooter.test.tsx`: (a) 기본값 표시 (b) DB 값 우선순위 (c) 빈 필드 미표시 단언 등 4건 테스트 작성.

## 2. 테스트 목록
- `customer-home/client/src/components/home/SiteFooter.test.tsx`
  1. `(a) renders default business info when businessInfo is empty/null`
  2. `(b) DB 에 bizNumber 가 다른 값이면 DB 값이 이김`
  3. `(c) csPhone·email 이 빈 문자열이면 고객 상담 / 접수 안내 및 이메일 줄이 없음`
- `partners-recruiting/client/src/components/SiteFooter.test.tsx`
  1. `(a) renders default business info when businessInfo is empty/null (기본값 도입)`
  2. `(b) DB 에 bizNumber 가 다른 값이면 DB 값이 이김`
  3. `(c) csPhone·email 이 빈 문자열이면 고객센터·이메일 글자가 없음`
  4. `renders business info line when businessInfo has values`

## 3. verify 실행 결과 (끝 10줄)
```
 RUN  v4.1.11 A:/안티그래비티/코웨이-laneFOOT/customer-home

 Test Files  1 passed (1)
      Tests  3 passed (3)
   Duration  1.32s

 RUN  v4.1.11 A:/안티그래비티/코웨이-laneFOOT/partners-recruiting

 Test Files  1 passed (1)
      Tests  4 passed (4)
   Duration  1.34s
```
