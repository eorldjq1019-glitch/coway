# 코웨이 푸터 사업자 정보 기본값 적용 경과 보고 (attempt 2)

## 1. 변경 요약
- `customer-home/shared/businessInfoDefaults.ts`, `partners-recruiting/shared/businessInfoDefaults.ts`: 사장님 지정에 따라 기본값 상수(`BUSINESS_INFO_DEFAULTS`)의 `email`을 `"eorldjq1019@gmail.com"`으로 설정 (통신판매업 신고번호 및 전화번호는 빈 값 유지).
- `customer-home/client/src/components/home/SiteFooter.test.tsx`:
  - (a) 기본 이메일(`eorldjq1019@gmail.com`) 표시 단언 추가.
  - (c) 테스트명을 `(c) csPhone 이 비면 고객센터 줄이 없고, email 이 비면 기본 이메일이 보임`으로 수정하고 기본 이메일 노출 단언으로 업데이트.
- `partners-recruiting/client/src/components/SiteFooter.test.tsx`:
  - (a) 기본 이메일(`eorldjq1019@gmail.com`) 표시 단언 추가.
  - (c) 테스트명을 `(c) csPhone 이 비면 고객센터 줄이 없고, email 이 비면 기본 이메일이 보임`으로 수정하고 기본 이메일 노출 단언으로 업데이트.

## 2. 테스트 목록
- `customer-home/client/src/components/home/SiteFooter.test.tsx`
  1. `(a) renders default business info when businessInfo is empty/null`
  2. `(b) DB 에 bizNumber 가 다른 값이면 DB 값이 이김`
  3. `(c) csPhone 이 비면 고객센터 줄이 없고, email 이 비면 기본 이메일이 보임`
- `partners-recruiting/client/src/components/SiteFooter.test.tsx`
  1. `(a) renders default business info when businessInfo is empty/null (기본값 도입)`
  2. `(b) DB 에 bizNumber 가 다른 값이면 DB 값이 이김`
  3. `(c) csPhone 이 비면 고객센터 줄이 없고, email 이 비면 기본 이메일이 보임`
  4. `renders business info line when businessInfo has values`

## 3. verify 실행 결과 (끝 10줄)
```
 RUN  v4.1.11 A:/안티그래비티/코웨이-laneFOOT/customer-home

 Test Files  1 passed (1)
      Tests  3 passed (3)
   Duration  1.31s

 RUN  v4.1.11 A:/안티그래비티/코웨이-laneFOOT/partners-recruiting

 Test Files  1 passed (1)
      Tests  4 passed (4)
   Duration  1.45s
```
