---
intent: **프로덕션 장애** — 9c90d1d 배포 후 고객앱 홈(`/`) 첫 화면이 ErrorBoundary("문제가 발생했습니다")로 떨어짐. 원인: C4-D가 `products.published`의 `monthlyFee`를 null로 보존했는데 `client/src/hooks/useHomeProducts.ts:24`가 `product.monthlyFee.toLocaleString("ko-KR")`을 null 가드 없이 호출. 콘솔 `TypeError: Cannot read properties of null (reading 'toLocaleString') at useHo…`
risk: high
owns:
  - customer-home/client/src/hooks/useHomeProducts.ts
  - customer-home/client/src/hooks/useHomeProducts.test.tsx
  - customer-home/client/src/components/admin/AdminManualLeadModal.tsx
  - customer-home/client/src/components/admin/LeadQuoteSimulator.tsx
  - customer-home/client/src/components/home/1an/RentalTermPicker.tsx
  - customer-home/client/src/components/home/ProductCompareSheet.tsx
  - customer-home/client/src/lib/productPricingWarnings.ts
  - customer-home/client/src/lib/formatMoney.ts
  - customer-home/client/src/lib/formatMoney.test.ts
  - customer-home/client/src/**/*.test.ts*
  - customer-home/scripts/check-null-money.mjs
  - customer-home/scripts/harness.mjs
  - customer-home/scripts/harness/baseline.json
  - _prod_batches/HOTFIX21/**
verify: cd customer-home && node scripts/check-artifacts.mjs HOTFIX21 && npx vitest run && npm run check && npm run build && npm run harness && python ../_prod_batches/HOTFIX21/check_home_renders.py
attempt: 1
prior_failure:
  - C4-D 검수가 실사 뷰·API 페이로드만 보고 **홈 첫 화면 렌더**를 안 봤다. 배포 후 확인은 항상 "/" 첫 화면 375 스크린샷 + 콘솔 error 0으로 시작한다
open:
  - none
---
# HOTFIX21 — 홈 크래시(monthlyFee null) 긴급 정정

## 사실(클로드 확인, 프로덕션 375)
- `/` 로드 → ErrorBoundary. 콘솔: `TypeError: Cannot read properties of null (reading 'toLocaleString') at u (…/assets/useHo…)`.
- grep `monthlyFee.toLocaleString` 직접 호출(null 가드 없음): `hooks/useHomeProducts.ts:24`, `components/admin/AdminManualLeadModal.tsx:134`, `components/admin/LeadQuoteSimulator.tsx:152`(quote?.monthlyFee — quote가 있어도 fee null 가능), `components/home/ProductCompareSheet.tsx:123,127`, `components/home/1an/RentalTermPicker.tsx:69,109`(fee), `lib/productPricingWarnings.ts:81`(cell.monthlyFee).
- published 136건 중 127건이 `monthlyFee: null`(매니페스트 시드, 사장님 결정 "가격 문의").

## 할 일(순서대로, 1번부터 커밋 가능 상태 유지)
1. `lib/formatMoney.ts` 신설: `formatWon(value: number | null | undefined, opts?: { suffix?: string; inquiryLabel?: string }) → string` — null/undefined/NaN이면 `"가격 문의"`(i18n 키 `price.inquiry`가 있으면 그것), 숫자면 `월 N원` 형식. 기존 `formatMonthlyOrInquiry`가 있으면 그것을 이 함수로 위임(중복 금지).
2. 위 7곳 전부 `formatWon`으로 교체. `useHomeProducts.ts`의 `price` 문자열은 null이면 `"가격 문의"`(접미 `~` 없음).
3. **게이트** `scripts/check-null-money.mjs`: `client/src`에서 `\.monthlyFee\??\.toLocaleString\(|\bfee\.toLocaleString\(` 패턴 0건(테스트 제외) → 하네스 1계층에 등록(게이트 25). 깨뜨려 확인: 임시로 한 줄 넣고 FAIL 나는지 출력 후 되돌림(REPORT에 출력).
4. `check_home_renders.py`(vite preview + Playwright chrome, 375·1280): published 응답을 route로 가로채 **가격 null 제품 3개 포함**한 mock으로 바꿔 `/` 로드 → ErrorBoundary 텍스트("문제가 발생했습니다") 0건, 콘솔 error 0건, 주거형 칩 렌더, 실사 뷰 진입 후 담기 카드 "가격 문의" 표시. 스크린샷 4장.
5. 테스트: formatWon null/0/24900, useHomeProducts null fee → "가격 문의".
규칙: 재해석 금지. push 금지. 세컨드브레인 접근 금지. 검증 포그라운드. 커밋 1개 `HOTFIX21: monthlyFee null 크래시 정정(formatWon 통일·7곳·null-money 게이트·홈 렌더 게이트)`. REPORT 원문.
