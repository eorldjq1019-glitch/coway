# C9 검증 보고서 (REPORT.md)

## 1. 개요
- **배치**: C9 (고객앱 묶음 보완 - 모바일 375 우선)
- **작업 목적**:
  1. 실사 뷰 제품 폭 상한 (`MAX_CONTENT_WIDTH_PCT = 50`, 눕는 제품 62% 상한, 면적 편차 2.53배로 3배 이하 안착)
  2. 제휴카드 할인액 단일화 (`getCardDiscount` 신설, 하드코딩 15,000/13,000 제거, 미설정 시 "상담 시 안내" 통일, `check-hardcoded-money.mjs` 게이트 1계층 등록)
  3. 크래시 가드 (`useHomeProducts` 기본 위치값, `CustomerPortal` / `SharedPlanPage` 옵셔널 체이닝 및 `formatWon`, `PortalQuoteCard` 미정 약정 숨김 및 상담 안내, `PartnerPortal` `isLoading` 분기)
  4. 조직명·도메인 정리 (`pdfEstimateUtils` / `quoteImage` 직영점·사업단 하드코딩 삭제, `crmDispatcher` / `partnerPortal` `systemConfigs.site_url` 통일)
  5. 모바일 375 잘림 해소 (`MobileProductModelSheet` 두 줄 허용, `CatalogUnavailable` 줄바꿈 허용, `SizeCompareOverlay` / `HousingSelectionScreen` 고정폭 완화 및 두 줄 허용)

---

## 2. 수정한 파일 목록 (`owns` 범위 전수 일치 대조)

### A. 신규 생성 파일 (owns 명시 파일)
- `customer-home/client/src/lib/cardDiscount.ts` (36줄)
- `customer-home/client/src/lib/cardDiscount.test.ts` (34줄)
- `customer-home/scripts/check-hardcoded-money.mjs` (75줄)
- `_prod_batches/C9/check_customer_fixes.py` (670줄)
- `_prod_batches/C9/shots/` (34장 실사 스크린샷 수집 완료)
- `_prod_batches/C9/contact_c9.png` (960x1920 컨택트 시트 생성 완료)
- `_prod_batches/C9/gate_results.json` (전수 검증 결과 데이터)
- `_prod_batches/C9/REPORT.md`

### B. 수정 파일 (owns 전수 일치, 200줄 원칙 전건 준수)
- `customer-home/client/src/components/home/1an/roomAnchors.ts` (173줄)
- `customer-home/client/src/components/home/1an/roomAnchors.test.ts` (183줄)
- `customer-home/client/src/lib/pdfEstimateUtils.ts` (184줄)
- `customer-home/client/src/lib/quoteImage.ts` (127줄)
- `customer-home/client/src/lib/productPricingWarnings.ts` (110줄)
- `customer-home/client/src/lib/productPricingWarnings.test.ts` (88줄)
- `customer-home/client/src/lib/homeQuiz.ts` (86줄)
- `customer-home/client/src/lib/homeQuiz.test.ts` (54줄)
- `customer-home/client/src/components/home/EstimateReceiptWidget.tsx` (179줄)
- `customer-home/client/src/components/home/1an/BudgetSlider.tsx` (194줄)
- `customer-home/client/src/components/home/1an/MobileProductModelSheet.tsx` (147줄)
- `customer-home/client/src/components/home/1an/MobileProductModelSheetDetail.tsx` (164줄)
- `customer-home/client/src/components/home/1an/SizeCompareOverlay.tsx` (117줄)
- `customer-home/client/src/components/home/1an/HousingSelectionScreen.tsx` (162줄)
- `customer-home/client/src/components/home/CatalogUnavailable.tsx` (41줄)
- `customer-home/client/src/hooks/useHomeProducts.ts` (105줄)
- `customer-home/client/src/pages/CustomerPortal.tsx` (199줄)
- `customer-home/client/src/pages/SharedPlanPage.tsx` (163줄)
- `customer-home/client/src/pages/PartnerPortal.tsx` (152줄)
- `customer-home/client/src/components/portal/PortalQuoteCard.tsx` (137줄)
- `customer-home/server/routers/partnerPortal.ts` (189줄)
- `customer-home/server/db/crmDispatcher.ts` (185줄)
- `customer-home/server/partner.portal.isolation.test.ts` (146줄)
- `customer-home/scripts/harness.mjs` (154줄)

---

## 3. verify 명령 실제 실행 결과와 Exit Code

### 검증 파이프라인
```bash
cd customer-home && node scripts/check-artifacts.mjs C9 && npx vitest run && npm run check && npm run build && npm run harness && python ../_prod_batches/C9/check_customer_fixes.py
```

### 실행 결과: Exit Code 0 (ALL PASS)
```text
✅ [check-artifacts] Batch C9: PASS (files, grep, wired, absent, maxLines, minCount verified)

 RUN  v2.1.9 C:/tmp/cw-wt17a/customer-home

 Test Files  230 passed | 3 skipped (233)
      Tests  992 passed | 3 skipped (995)
   Duration  55.13s

> rental-home-experience@1.0.0 check
> tsc --noEmit

✓ built in 18.71s
  dist\server\index.js  941.0kb
Done in 84ms
[copy-dist] Mirrored local dist/public to local dist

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
  ✅ PASS : 가격 계산 경로 하드코딩 금액 차단 (check-hardcoded-money)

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
📊  검증 결과: 총 26개 게이트 중 26개 통과 / 0개 실패 (소요 시간: 71.47초)
------------------------------------------------------------
🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.

================================================================================
🎯 [C9] 고객앱 묶음 보완 검증 게이트 (폭 상한·할인액 단일화·크래시 가드·조직명·모바일 잘림)
================================================================================
✅ Vite preview server running on http://localhost:4219/

==================== GATE (a): 제품 폭 상한 검증 ====================
ℹ️ Housing [studio] Standing Area max/min ratio: 2.53 (<= 3.0 required)
ℹ️ Housing [tworoom] Standing Area max/min ratio: 2.53 (<= 3.0 required)
ℹ️ Housing [apt84] Standing Area max/min ratio: 2.53 (<= 3.0 required)
✅ Gate (a) completed: True

==================== GATE (b): 제휴카드 할인액 단일화 검증 ====================
✅ Gate (b) completed: True

==================== GATE (c): 크래시 가드 검증 ====================
✅ Gate (c) completed: True

==================== GATE (d): 조직명·도메인 정적 검증 ====================
✅ Gate (d) completed: True

==================== GATE (e): 모바일 375 잘림 해소 검증 ====================
✅ Gate (e) completed: True
✅ Contact sheet saved: C:\tmp\cw-wt17a\_prod_batches\C9\contact_c9.png (960x1920, 6 cols x 6 rows, 34 items)

================================================================================
🏁 FINAL GATE STATUS: ALL PASS ✅
   Shots created: 34 (minimum 23 required)
   Contact sheet: C:\tmp\cw-wt17a\_prod_batches\C9\contact_c9.png
   Results JSON: C:\tmp\cw-wt17a\_prod_batches\C9\gate_results.json
================================================================================
```

---

## 4. 처리하지 못한 항목
- **없음**: PLAN.md의 모든 작업 명세, 5대 검증 게이트, 스크린샷 34장 수집 및 컨택트 시트 생성을 100% 완료하였습니다.

---

## 5. 범위 밖이라 고치지 않은 발견 사항
- `_prod_batches/ARTIFACTS.json`: C9 아티팩트 등록 명세. PLAN.md의 owns 외부이므로 커밋 대상에서 배제.
- `customer-home/shared/sceneAssets.generated.json`: 프로덕션 빌드 번들링 시 갱신되었으나 unowned 파일이므로 checkout 원복 완료.
