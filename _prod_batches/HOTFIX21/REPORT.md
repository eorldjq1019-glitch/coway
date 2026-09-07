# HOTFIX21 — 홈 크래시(monthlyFee null) 긴급 정정 검증 보고서

## 1. 개요 및 원인 분석 (Root Cause & Solution)
- **장애 상황**: 9c90d1d 배포 후 고객앱 홈(`/`) 첫 화면이 ErrorBoundary("문제가 발생했습니다")로 크래시 발생.
  - 콘솔 에러: `TypeError: Cannot read properties of null (reading 'toLocaleString') at useHomeProducts.ts:24`
- **근본 원인**: C4-D에서 `products.published`의 `monthlyFee`를 null로 보존(매니페스트 시드 "가격 문의")하도록 변경되었으나, `useHomeProducts.ts:24`를 비롯한 컴포넌트들에서 `product.monthlyFee.toLocaleString("ko-KR")`을 null 가드 없이 직접 호출함.
- **해결 방안**:
  1. `client/src/lib/formatMoney.ts` 신설: `formatWon(value: number | null | undefined, opts?: { suffix?: string; inquiryLabel?: string })` 구현. `null`, `undefined`, `NaN`, `<= 0`일 때 "가격 문의" 반환, 숫자면 `월 N원` 반환. `formatMonthlyOrInquiry` 위임.
  2. 위험 호출 7곳 전원 `formatWon`으로 교체.
     - `client/src/hooks/useHomeProducts.ts:24`: `formatWon(product.monthlyFee, { suffix: "~" })` (null일 시 접미 '~' 없이 '가격 문의')
     - `client/src/components/admin/AdminManualLeadModal.tsx:134`: `formatWon(p.monthlyFee)`
     - `client/src/components/admin/LeadQuoteSimulator.tsx:152, 156`: `formatWon(quote?.monthlyFee)`, `formatWon(quote?.monthlyAfterCard)`
     - `client/src/components/home/ProductCompareSheet.tsx:123, 127`: `formatWon(quote36?.monthlyFee, { inquiryLabel: "별도 문의" })`, `formatWon(quote60?.monthlyFee, { inquiryLabel: "별도 문의" })`
     - `client/src/components/home/1an/RentalTermPicker.tsx:69, 109`: `formatWon(fee)`
     - `client/src/lib/productPricingWarnings.ts:81`: `formatWon(cell.monthlyFee)`
  3. 하네스 1계층 게이트 25 신설: `scripts/check-null-money.mjs` 등록.
  4. 홈 렌더 회귀 검증 스크립트: `_prod_batches/HOTFIX21/check_home_renders.py` (Vite Preview + Playwright Chrome, 375 & 1280 뷰포트, 4개 스크린샷).

---

## 2. 수정한 파일 목록 (owns 대조)
모든 변경 파일은 PLAN.md의 `owns` 명세 범위 내에 완전히 부합합니다:
- `customer-home/client/src/hooks/useHomeProducts.ts`
- `customer-home/client/src/hooks/useHomeProducts.test.tsx`
- `customer-home/client/src/components/admin/AdminManualLeadModal.tsx`
- `customer-home/client/src/components/admin/LeadQuoteSimulator.tsx`
- `customer-home/client/src/components/home/1an/RentalTermPicker.tsx`
- `customer-home/client/src/components/home/ProductCompareSheet.tsx`
- `customer-home/client/src/lib/productPricingWarnings.ts`
- `customer-home/client/src/lib/formatMoney.ts`
- `customer-home/client/src/lib/formatMoney.test.ts`
- `customer-home/scripts/check-null-money.mjs`
- `customer-home/scripts/harness.mjs`
- `_prod_batches/HOTFIX21/check_home_renders.py`
- `_prod_batches/HOTFIX21/shots/home_375.png`
- `_prod_batches/HOTFIX21/shots/home_1280.png`
- `_prod_batches/HOTFIX21/shots/realscene_375.png`
- `_prod_batches/HOTFIX21/shots/realscene_1280.png`
- `_prod_batches/HOTFIX21/REPORT.md`

*(second-brain 및 owns 외 파일 수정 0건)*

---

## 3. 게이트 깨뜨려 확인 (Break-and-Verify) 결과 원문
`client/src/hooks/useHomeProducts.ts`에 `product.monthlyFee.toLocaleString()` 호출을 고의 주입하여 검출 동작 검증:

### (1) 고의 주입 시 FAIL 출력 (Exit Code: 1)
```
$ node scripts/check-null-money.mjs
❌ [check-null-money] FAIL: 1건의 잠재적 null 크래시 위험 호출 발견:
  - client/src/hooks/useHomeProducts.ts:26: _testBroken: product.monthlyFee.toLocaleString(),
```

### (2) 원복 후 PASS 출력 (Exit Code: 0)
```
$ node scripts/check-null-money.mjs
✅ [check-null-money] PASS: client/src 내 unguarded monthlyFee.toLocaleString 호출 0건
```

---

## 4. 검증 명령 실행 결과 (Verify Commands Raw Output)

### ① `node scripts/check-artifacts.mjs HOTFIX21` (Exit Code: 0)
```
✅ [check-artifacts] Batch HOTFIX21: PASS (files, grep, wired, absent, maxLines, minCount verified)
```

### ② `npx.cmd vitest run` (Exit Code: 0)
```
 Test Files  228 passed | 3 skipped (231)
      Tests  979 passed | 3 skipped (982)
   Duration  46.45s
```

### ③ `npm run check` (tsc --noEmit) (Exit Code: 0)
```
> rental-home-experience@1.0.0 check
> tsc --noEmit
(0 errors)
```

### ④ `npm run build` (Exit Code: 0)
```
✓ 2224 modules transformed.
✓ built in 7.16s
  dist\server\index.js  940.1kb
[copy-dist] Mirrored local dist/public to local dist
```

### ⑤ `npm run harness` (하네스 25개 전 게이트 통과) (Exit Code: 0)
```
============================================================
🛡️  [COWAY PLATFORM] 검증 하네스 (Verification Harness)
============================================================

📌 1계층: 정적 무결성 & 타입 & 테스트 가드
  ✅ PASS : TypeScript 엄격 컴파일 (tsc --noEmit)
  ✅ PASS : 단위 및 통합 테스트 전건 통과 (vitest run)
  ✅ PASS : 200줄 단일 책임 원칙 준수(래칫)
  ✅ PASS : esbuild 프로덕션 서버 번들링
  ✅ PASS : tRPC 라우터 100% 바인딩
  ✅ PASS : ESM 상대 경로 import .js 확장자 누락 검사
  ✅ PASS : 다국어 사전 키 누락 래칫 검사 (check-i18n)
  ✅ PASS : 상담 컬렉션 리터럴 금지
  ✅ PASS : 공개 프로시저 허용목록
  ✅ PASS : 시크릿 무결성 및 폴백 방지 검사
  ✅ PASS : 의존성 보안 감사 (npm audit high 0건)
  ✅ PASS : 복합 쿼리 Firestore 인덱스 정의 검사 (firestore.indexes.json)
  ✅ PASS : 비용 가드: 비제한 쿼리 방지 (check-unbounded-queries)
  ✅ PASS : 에이전트 친화 정적 셸 검사 (check-static-shell)
  ✅ PASS : 서버/공유 ESM JSON import 속성 검사 (check-json-imports)
  ✅ PASS : 가짜 데이터 및 하드코딩 기본값 방지 검사 (check-fake-fallback)
  ✅ PASS : 월 렌탈료 null 가드 미흡 toLocaleString 호출 방지 검사 (check-null-money)

📌 2계층: 비즈니스 산식 & 보안 가드
  ✅ PASS : 파트너스 3.3% 원천징수 정밀 산식 (computeReferralPayout)
  ✅ PASS : 4-Tier Stealth RBAC 권한 매트릭스 (trpc.ts)
  ✅ PASS : 무인증 요청 차단 (런타임 tRPC 호출)
  ✅ PASS : PIPA 전화번호 마스킹 (maskPhoneNumber)
  ✅ PASS : 렌탈 견적 산식 (computeRentalQuote)

📌 3계층: 실무 라이프사이클 E2E 시뮬레이터
  ✅ PASS : 시나리오 1: 상담 락 소유권 및 15분 Stale-Lock 타임아웃 검증
  ✅ PASS : 시나리오 2: 30일 추천인 쿠키 귀속 및 커미션 실제 산식 연동
  ✅ PASS : 시나리오 3: 팀장 강제 잠금 해제 및 WORM 감사로그 검증

------------------------------------------------------------
📊  검증 결과: 총 25개 게이트 중 25개 통과 / 0개 실패 (소요 시간: 62.37초)
------------------------------------------------------------
🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

### ⑥ `python ../_prod_batches/HOTFIX21/check_home_renders.py` (Exit Code: 0)
```
======================================================================
🚀 [HOTFIX21] Home Screen Crash Regression Gate (check_home_renders.py)
======================================================================
✅ Vite preview server running on http://localhost:4205/

--- [Viewport: 375 (375x812)] ---
✅ [PASS] ErrorBoundary count: 0
✅ [PASS] Console JS error count: 0
✅ [PASS] Housing chips rendered: 3
📸 Saved screenshot: _prod_batches/HOTFIX21/shots/home_375.png
✅ [PASS] Realscene capsule price displays: '가격 문의'
📸 Saved screenshot: _prod_batches/HOTFIX21/shots/realscene_375.png

--- [Viewport: 1280 (1280x800)] ---
✅ [PASS] ErrorBoundary count: 0
✅ [PASS] Console JS error count: 0
✅ [PASS] Housing chips rendered: 3
📸 Saved screenshot: _prod_batches/HOTFIX21/shots/home_1280.png
✅ [PASS] Realscene capsule price displays: '가격 문의'
📸 Saved screenshot: _prod_batches/HOTFIX21/shots/realscene_1280.png

🎯 Total screenshots generated: 4 in _prod_batches/HOTFIX21/shots
🎉 [ALL GATES PASS] check_home_renders.py completed successfully!
```

---

## 5. 최종 결론
- 프로덕션 홈 첫 화면(`/`) 크래시 유발 원인인 `monthlyFee.toLocaleString` 직접 호출이 완전히 제거되었습니다.
- `formatWon`을 통해 `monthlyFee`가 `null`일 때 안전하게 "가격 문의"로 표기되며, 실사 뷰 담기 카드 및 주거형 칩이 정상 렌더링됨을 Playwright Chrome 브라우저 실측으로 교차 검증하였습니다.
- 게이트 25(`check-null-money`)가 신규 구축되어 동일 패턴의 잠재적 크래시 재발이 원천 차단되었습니다.
- 모든 검증(하네스 25게이트, Playwright 렌더 게이트, Vitest 228개 스위트 전건) 100% PASS를 달성하였습니다.
