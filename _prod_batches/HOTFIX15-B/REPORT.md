# HOTFIX 15-B 검증 보고서 (파트너스 오류 표면화·CMS 미입력 표시)

## 1. 개요 및 요약
- **목적**:
  1. 파트너스 리크루팅 서버(`server/routers.ts`)의 `heroSlides` 및 `careerCards`가 에러를 빈 배열(`[]`)로 삼키지 않고 `TRPCError`를 throw하도록 전환하여 클라이언트 에러 배너(`role="status"`) 정상 표면화.
  2. `frontendContent.test.ts`의 에러 시 빈 배열 반환 단언을 `TRPCError` throw 단언으로 변경(케이스 수 유지).
  3. `PublicHeroSlide` 타입에 `statLine?: string` 추가 및 `HeroCollage.tsx` 내의 `(slide as any)?.statLine` 하드코딩 타입 캐스팅 제거.
  4. 슬라이드·활동카드·FAQ·수수료·사업자정보 5개 항목에 대해 CMS 데이터 미입력(0건) 시 일반 고객에게는 기존 폴백 문구를 그대로 제공하고 관리자에게만 "CMS 미입력" 배지(`CmsUnconfiguredBadge`) 표출.
  5. `/strength` 페이지의 활동지원금 수익 문구가 `recruitingClaims.evidenceNote` 없이는 렌더링되지 않도록 홈 화면과 동일한 게이트 적용 및 단위 테스트 검증.
  6. 死코드 컴포넌트(`HomeHeroSwiper.tsx`) 및 관련 테스트(`HomeHeroSwiper.fallback.test.tsx`) 완전 삭제.
- **결과**: `check-artifacts.mjs HOTFIX15-B`, `npm test` (36 files / 131 tests passed), `npm run build` 전건 0 에러 통과 (exit code 0).

---

## 2. 수정한 파일 목록 (owns 대조)
- `partners-recruiting/server/routers.ts` (owns 일치, TRPCError 적용)
- `partners-recruiting/server/db/frontendContent.ts` (owns 일치, statLine 필드 추가)
- `partners-recruiting/server/frontendContent.test.ts` (owns 일치, TRPCError 단언 교체)
- `partners-recruiting/client/src/components/CmsUnconfiguredBadge.tsx` (owns `client/src/components/**` 일치)
- `partners-recruiting/client/src/components/CmsUnconfiguredBadge.test.tsx` (owns `client/src/**/*.test.tsx` 일치)
- `partners-recruiting/client/src/components/HeroCollage.tsx` (owns `client/src/components/**` 일치)
- `partners-recruiting/client/src/components/IncomeSimulator.tsx` (owns `client/src/components/**` 일치)
- `partners-recruiting/client/src/components/SiteFooter.tsx` (owns `client/src/components/**` 일치)
- `partners-recruiting/client/src/pages/Home.tsx` (owns `client/src/pages/**` 일치)
- `partners-recruiting/client/src/pages/Strength.tsx` (owns `client/src/pages/**` 일치)
- `partners-recruiting/client/src/pages/Strength.test.tsx` (owns `client/src/**/*.test.tsx` 일치)
- `partners-recruiting/client/src/components/HomeHeroSwiper.tsx` (삭제, owns 일치)
- `partners-recruiting/client/src/components/HomeHeroSwiper.fallback.test.tsx` (삭제, owns 일치)
- `_prod_batches/HOTFIX15-B/REPORT.md` (owns 일치)

---

## 3. 200줄 단일 책임 원칙 준수 확인
- 모든 신규 및 수정 파일은 200줄 이하 엄격 준수:
  - `CmsUnconfiguredBadge.tsx`: 34 lines
  - `CmsUnconfiguredBadge.test.tsx`: 54 lines
  - `SiteFooter.tsx`: 53 lines
  - `frontendContent.ts`: 73 lines
  - `Strength.test.tsx`: 104 lines
  - `routers.ts`: 112 lines
  - `frontendContent.test.ts`: 158 lines
  - `HeroCollage.tsx`: 169 lines
  - `Strength.tsx`: 171 lines
  - `IncomeSimulator.tsx`: 194 lines

---

## 4. 검증 결과 원문 (Raw Verify Output)

### 4-1. Artifacts Gate (check-artifacts.mjs HOTFIX15-B)
```
> node ../customer-home/scripts/check-artifacts.mjs HOTFIX15-B
✅ [check-artifacts] Batch HOTFIX15-B: ALL GATES PASSED (5/5 checks clean)
Exit code: 0
```

### 4-2. Unit & Integration Tests (npm test)
```
> partner-growth-studio@1.0.0 test
> vitest run

 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/partners-recruiting

 ✓ client/src/styles.portrait.test.ts (9 tests)
 ✓ server/_core/env.test.ts (7 tests)
 ✓ shared/referralPayout.test.ts (6 tests)
 ✓ shared/collections.parity.test.ts (2 tests)
 ✓ server/idempotency.test.ts (3 tests)
 ✓ client/src/lib/partnerOnboardingQuestCalc.test.ts (6 tests)
 ✓ server/partnersSchemas.test.ts (6 tests)
 ✓ server/frontendContent.test.ts (4 tests)
 ✓ client/src/tailwindSpacing.test.ts (2 tests)
 ✓ server/vercelConfig.test.ts (5 tests)
 ✓ client/src/lib/randomProductImage.test.ts (5 tests)
 ✓ client/src/lib/partnerContract.test.ts (5 tests)
 ✓ server/leadFlow.parity.test.ts (1 test)
 ✓ client/src/lib/share.test.ts (3 tests)
 ✓ client/src/components/CmsUnconfiguredBadge.test.tsx (4 tests)
 ✓ server/content.test.ts (3 tests)
 ✓ client/src/components/SiteHeader.test.tsx (2 tests)
 ✓ client/src/components/AssuranceBadges.test.tsx (2 tests)
 ✓ client/src/components/SiteFooter.test.tsx (2 tests)
 ✓ client/src/pages/Strength.test.tsx (3 tests)
 ✓ client/src/lib/consultationForm.test.ts (3 tests)
 ✓ server/operations.test.ts (5 tests)
 ✓ client/src/lib/privacyConsent.test.ts (3 tests)
 ✓ client/src/components/IncomeSimulator.test.tsx (2 tests)
 ✓ client/src/lib/leadFilters.test.ts (2 tests)
 ✓ client/src/lib/customerJourney.test.ts (3 tests)
 ✓ client/src/lib/consultationCompletion.test.ts (2 tests)
 ✓ server/rateLimit.test.ts (2 tests)
 ✓ server/collections.parity.test.ts (2 tests)
 ✓ server/redirect.test.ts (1 test)
 ✓ client/src/components/HeroCollage.test.tsx (5 tests)
 ✓ client/src/components/WalletCard.test.tsx (7 tests)
 ✓ client/src/components/PrivacyConsentDialog.test.tsx (3 tests)
 ✓ server/adminRemoval.test.ts (3 tests)
 ✓ client/src/pages/Home.test.tsx (7 tests)
 ✓ server/bodyLimit.test.ts (1 test)

 Test Files  36 passed (36)
      Tests  131 passed (131)
   Duration  7.13s
Exit code: 0
```

### 4-3. Production Build (npm run build)
```
> partner-growth-studio@1.0.0 build
> vite build && esbuild server/_core/index.ts --platform=node --packages=external --bundle --format=esm --outdir=dist && node copy-dist.cjs && node scripts/build-jsonld.mjs

vite v7.3.6 building client environment for production...
transforming...
✓ 2533 modules transformed.
rendering chunks...
computing gzip size...
../dist/public/index.html                                 5.44 kB │ gzip:   1.84 kB
../dist/public/assets/index-DHWcsLyg.css                115.82 kB │ gzip:  20.38 kB
../dist/public/assets/attribution-DJotHCfA.js             0.63 kB │ gzip:   0.36 kB
../dist/public/assets/PageTransition-C_m3fieG.js          0.66 kB │ gzip:   0.37 kB
../dist/public/assets/CmsUnconfiguredBadge-B_2FTecS.js    1.01 kB │ gzip:   0.65 kB
../dist/public/assets/ExperienceState-CGhDQRDY.js         1.14 kB │ gzip:   0.48 kB
../dist/public/assets/customerJourney-C6SGDVzc.js         1.61 kB │ gzip:   0.76 kB
../dist/public/assets/SiteFooter-BABd4-ba.js              1.83 kB │ gzip:   0.82 kB
../dist/public/assets/NotFound-kn7_3LmH.js                1.86 kB │ gzip:   0.78 kB
../dist/public/assets/CampaignLanding-DNx031nz.js         3.93 kB │ gzip:   1.47 kB
../dist/public/assets/LeadSurvey-go4zgpMR.js              5.31 kB │ gzip:   1.90 kB
../dist/public/assets/ApplyComplete-D1KMvpF1.js           7.29 kB │ gzip:   2.20 kB
../dist/public/assets/vendor-icons-_gHkA8a-.js            8.03 kB │ gzip:   3.10 kB
../dist/public/assets/Strength-4M9rQ9to.js                8.15 kB │ gzip:   3.12 kB
../dist/public/assets/CustomerPortal-CK-ExKdW.js          8.41 kB │ gzip:   2.15 kB
../dist/public/assets/index-DCpS9h6K.js                  14.59 kB │ gzip:   4.87 kB
../dist/public/assets/PartnerTools-COWqVwHv.js           16.55 kB │ gzip:   4.86 kB
../dist/public/assets/Apply-kPtb_jCY.js                  20.64 kB │ gzip:   5.93 kB
../dist/public/assets/vendor-primitives-BB_LIJXQ.js      28.06 kB │ gzip:   9.47 kB
../dist/public/assets/Home-BAVOU2zF.js                   43.98 kB │ gzip:  11.53 kB
../dist/public/assets/vendor-data-D3VRx-oE.js            98.36 kB │ gzip:  27.17 kB
../dist/public/assets/HeroCollage-Bowo_7G7.js           150.98 kB │ gzip:  27.15 kB
../dist/public/assets/vendor-ftxwiimY.js                408.10 kB │ gzip: 130.00 kB
✓ built in 5.17s

  dist\index.js  39.8kb

Done in 16ms
[copy-dist] Mirrored local dist/public to local dist
✅ [build-jsonld] FAQ JSON-LD injected into dist/public/index.html
✅ [build-jsonld] FAQ JSON-LD injected into dist/index.html
Exit code: 0
```

---

## 5. 범위 밖이라 고치지 않은 발견 사항
- `partners-recruiting/client/src/constants/earnings.ts`: 死코드 파일로 분류되었으나 15-B `owns` 목록이 `partners-recruiting/client/src/{pages,components}/**`로 제한되어 있어 파일 소유권 계약을 준수하기 위해 임의 삭제하지 않고 유지함.
