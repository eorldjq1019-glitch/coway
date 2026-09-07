# C3-FIX: csp-report 라우트를 Vercel 진입점(api/index.ts)에 연결

## 1. 수정 파일 목록 (owns 대조)
- [x] `partners-recruiting/api/index.ts` (owns 일치)
- [x] `partners-recruiting/server/_core/app.ts` (owns 일치)
- [x] `partners-recruiting/server/cspReport.test.ts` (owns 일치)
- [x] `_prod_batches/C3-FIX/REPORT.md` (owns 일치)

## 2. 작업 내용
1. `partners-recruiting/server/_core/app.ts`:
   - `registerCspReport(app: Express)` 함수 분리 및 export
   - route-specific body parser type을 `["application/csp-report", "application/reports+json"]`로 설정 (16kb 제한 유지)
   - 기존 `createApp()`에서도 `registerCspReport(app)`를 호출하도록 유지하여 하위 호환성 보장
2. `partners-recruiting/api/index.ts`:
   - `registerCspReport` import 및 실제 Vercel 엔트리포인트 `app`에 tRPC 미들웨어보다 앞서 등록
3. `partners-recruiting/server/cspReport.test.ts`:
   - `api/index.ts`의 default export(`app`)를 import하여 실제 Vercel 진입점 앱을 대상으로 `POST /api/csp-report` 204 및 16kb 초과 시 413 테스트 통과 검증

## 3. verify 명령 및 결과
- **명령**: `cd partners-recruiting && npm run check && npm test && npm run build && node -e "const s=require('fs').readFileSync('api/index.ts','utf8'); if(!/csp-report|registerCspReport|createApp/.test(s)) { console.error('api/index.ts not wired'); process.exit(1) } console.log('wired')"`
- **Exit Code**: 0

### Raw Verify Output:
```
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

> partner-growth-studio@1.0.0 check
> tsc --noEmit

npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

> partner-growth-studio@1.0.0 test
> npm run check && npm run check:fake-fallback && npm run check:i18n && npm run check:assets && node scripts/prebuild.test.mjs && npm run prebuild && vite build && node scripts/build-jsonld.mjs && vitest run

npm warn Unknown env config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

> partner-growth-studio@1.0.0 check
> tsc --noEmit

npm warn Unknown env config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

> partner-growth-studio@1.0.0 check:fake-fallback
> node ../customer-home/scripts/check-fake-fallback.mjs

✅ [check-fake-fallback] PASS: 가짜 데이터 및 금지 식별자가 발견되지 않았습니다.
npm warn Unknown env config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

> partner-growth-studio@1.0.0 check:i18n
> node ../customer-home/scripts/check-i18n.mjs

[check-i18n] 동적 키 제외        : 20건
[check-i18n] 코드→사전 누락     : 0건
[check-i18n] 언어별 미번역       : 0건
[check-i18n] 비-ko 한글 복사     : 0건
[check-i18n] 고객 TSX 한글 리터럴: 453건 / 기준: 455건
[check-i18n] 관리자 TSX 리터럴   : 2043건 / 기준: 2045건
✅ [check-i18n] 모든 다국어 검사 통과
npm warn Unknown env config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

> partner-growth-studio@1.0.0 check:assets
> node scripts/check-assets.mjs

✅ [check-assets] All public images are within the 200KB limit.
🧪 [prebuild.test] Starting prebuild isolation test...
⚠️ Source productImageManifest.json not found, using committed copy in partners-recruiting/shared
  ✅ Case 1 passed: exit 0 when customer-home is missing but committed copy exists.
  ✅ Case 2 passed: exit 1 when both source and copy are missing.
🎉 [prebuild.test] All isolation tests passed successfully!
npm warn Unknown env config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

> partner-growth-studio@1.0.0 prebuild
> node scripts/copy-shared.mjs && node scripts/copy-fonts.mjs

✅ Copied productImageManifest.json to partners-recruiting/shared
✅ Copied PretendardVariable.woff2 to client/public/fonts
✅ Copied plus-jakarta-sans-latin-600-normal.woff2 to client/public/fonts
vite v7.3.6 building client environment for production...
transforming...
✓ 2494 modules transformed.
rendering chunks...
computing gzip size...
../dist/public/index.html                               5.60 kB │ gzip:   1.90 kB
../dist/public/assets/index-CuwG58T2.css              118.91 kB │ gzip:  20.95 kB
../dist/public/assets/attribution-DJotHCfA.js           0.63 kB │ gzip:   0.36 kB
../dist/public/assets/PageTransition-C-FWVpFx.js        0.66 kB │ gzip:   0.37 kB
../dist/public/assets/ExperienceState-GGqfy7IX.js       1.14 kB │ gzip:   0.48 kB
../dist/public/assets/customerJourney-C6SGDVzc.js       1.61 kB │ gzip:   0.76 kB
../dist/public/assets/SiteFooter-D54fSyuE.js            1.67 kB │ gzip:   0.76 kB
../dist/public/assets/NotFound-XrXv37Xf.js              1.86 kB │ gzip:   0.78 kB
../dist/public/assets/CampaignLanding-Bf7upjM5.js       3.90 kB │ gzip:   1.45 kB
../dist/public/assets/LeadSurvey-BH67e9vl.js            5.31 kB │ gzip:   1.90 kB
../dist/public/assets/ApplyComplete-CGVQEhc9.js         7.29 kB │ gzip:   2.20 kB
../dist/public/assets/vendor-primitives-CwzLyyjU.js     7.40 kB │ gzip:   2.97 kB
../dist/public/assets/Strength-BS4xOQ0i.js              7.98 kB │ gzip:   3.06 kB
../dist/public/assets/vendor-icons-Sqbe59ut.js          8.03 kB │ gzip:   3.10 kB
../dist/public/assets/CustomerPortal-BTY7zWHk.js        8.37 kB │ gzip:   2.12 kB
../dist/public/assets/PartnerTools-DOKeDCBU.js         16.50 kB │ gzip:   4.83 kB
../dist/public/assets/index-D6ij54W7.js                17.66 kB │ gzip:   5.61 kB
../dist/public/assets/Apply-BnV3zZI7.js                18.59 kB │ gzip:   5.91 kB
../dist/public/assets/Home-B6LopoX1.js                 33.17 kB │ gzip:   8.95 kB
../dist/public/assets/vendor-data-BsRD71_k.js          98.36 kB │ gzip:  27.17 kB
../dist/public/assets/HeroScrollSequence-BYEKV5U2.js  174.17 kB │ gzip:  33.08 kB
../dist/public/assets/vendor-BAfSvGik.js              395.20 kB │ gzip: 125.38 kB
✓ built in 6.63s
✅ [build-jsonld] FAQ JSON-LD injected into dist/public/index.html
✅ [build-jsonld] FAQ JSON-LD injected into dist/index.html

 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/partners-recruiting

 ✓ server/idempotency.test.ts (3 tests) 7ms
 ✓ client/src/styles.portrait.test.ts (9 tests) 90ms
(node:14888) ExperimentalWarning: localStorage is not available because --localstorage-file was not provided.
(Use `node --trace-warnings ...` to show where the warning was created)
 ✓ client/src/components/SiteFooter.test.tsx (2 tests) 151ms
 ✓ server/db/cmsNightCheck.test.ts (4 tests) 8ms
 ✓ client/src/pages/Strength.test.tsx (4 tests) 390ms
(node:45708) ExperimentalWarning: localStorage is not available because --localstorage-file was not provided.
(Use `node --trace-warnings ...` to show where the warning was created)
 ✓ client/src/components/AssuranceBadges.test.tsx (2 tests) 223ms
 ✓ client/src/components/SiteHeader.test.tsx (6 tests) 397ms
 ✓ client/src/components/ConsentAccordion.test.tsx (4 tests) 631ms
   ✓ ConsentAccordion > 필수 항목 미체크 시 role=alert 경고가 표시된다 376ms
 ✓ client/src/components/WalletArt.test.tsx (3 tests) 197ms
stderr | server/_core/env.test.ts > partners-recruiting server env validation > 개발 환경에서는 UPSTASH 누락 시 throw하지 않는다
[CONFIG WARN] Neither FIREBASE_SERVICE_ACCOUNT_JSON nor VITE_FIREBASE_PROJECT_ID is configured.

 ✓ server/_core/env.test.ts (7 tests) 32ms
 ✓ client/src/components/IncomeSimulator.test.tsx (5 tests) 633ms
   ✓ IncomeSimulator > renders net payout value matching computePayout and contains disclaimer and 12-month projection 391ms
(node:26236) ExperimentalWarning: localStorage is not available because --localstorage-file was not provided.
(Use `node --trace-warnings ...` to show where the warning was created)
 ✓ client/src/pages/Apply.test.tsx (3 tests) 1758ms
   ✓ Apply Page (HOTFIX19-B & 18-B-1) > ConsentAccordion이 렌더링되고 필수 동의 없이는 제출 버튼이 비활성화된다 546ms
   ✓ Apply Page (HOTFIX19-B & 18-B-1) > 필수 및 선택 동의 체크 후 폼 제출 시 marketingConsent, nightConsent, idempotencyKey가 전달된다 1086ms
 ✓ shared/collections.parity.test.ts (2 tests) 200ms
 ✓ client/src/components/heroLayout.test.ts (4 tests) 10ms
 ✓ shared/referralPayout.test.ts (6 tests) 6ms
 ✓ server/cmsStatus.test.ts (4 tests) 10ms
 ✓ client/src/components/WalletCard.test.tsx (10 tests) 1119ms
   ✓ WalletCard (Orange Leather Wallet Section) > prefers-reduced-motion 환경에서는 날아가는 시퀀스 없이 즉시 최종 금액이 표시되고 화살표가 즉시 활성화된다 378ms
 ✓ client/src/components/HeroCollage.test.tsx (5 tests) 799ms
   ✓ HeroCollage (Portrait Hero Collage) > 헤드라인에 rainbow-word 클래스를 가진 단어가 정확히 1개 존재한다 497ms
 ✓ client/src/components/PrivacyConsentDialog.test.tsx (3 tests) 1809ms
   ✓ PrivacyConsentDialog > shows collection, purpose, retention and refusal information 1273ms
   ✓ PrivacyConsentDialog > closes, reopens and accepts the privacy notice 478ms
 ✓ server/partnersSchemas.test.ts (6 tests) 9ms
 ✓ client/src/components/HeroScrollSequence.test.tsx (5 tests) 1109ms
   ✓ HeroScrollSequence (HOTFIX16 Scroll Motion) > (a) reduced-motion 시 sticky 트랙 미렌더·정적 2상태(헤드라인+카드 → 지갑) 순차 렌더 724ms
 ✓ client/src/tailwindSpacing.test.ts (2 tests) 6ms
 ✓ client/src/lib/partnerOnboardingQuestCalc.test.ts (6 tests) 6ms
 ✓ client/src/lib/randomProductImage.test.ts (6 tests) 7ms
 ✓ server/leadFlow.parity.test.ts (1 test) 10ms
 ✓ server/vercelConfig.test.ts (5 tests) 18ms
 ✓ client/src/lib/partnerContract.test.ts (5 tests) 6ms
 ✓ client/src/components/heroCardTheme.test.ts (6 tests) 7ms
 ✓ client/src/lib/share.test.ts (3 tests) 8ms
 ✓ client/src/lib/privacyConsent.test.ts (3 tests) 5ms
 ✓ client/src/lib/consultationForm.test.ts (3 tests) 5ms
 ✓ shared/categoryLabels.test.ts (2 tests) 4ms
 ✓ client/src/lib/leadFilters.test.ts (2 tests) 4ms
(node:25424) ExperimentalWarning: localStorage is not available because --localstorage-file was not provided.
(Use `node --trace-warnings ...` to show where the warning was created)
 ✓ client/src/pages/Home.test.tsx (8 tests) 1747ms
   ✓ Home Page (Portrait Reskin) > 홈 화면 전체에서 .rainbow-outline 클래스를 가진 요소가 정확히 1개 존재한다 (유일한 주 CTA) 823ms
 ✓ client/src/lib/consultationCompletion.test.ts (2 tests) 3ms
 ✓ client/src/lib/customerJourney.test.ts (3 tests) 4ms
 ✓ server/rateLimit.test.ts (2 tests) 5ms
 ✓ server/content.test.ts (3 tests) 6ms
 ✓ server/redirect.test.ts (1 test) 39ms
 ✓ server/operations.test.ts (5 tests) 6ms
 ✓ server/collections.parity.test.ts (2 tests) 105ms
stderr | server/frontendContent.test.ts > frontendContent public queries and tRPC fallback > tRPC public.heroSlides & public.careerCards error handling > throws TRPCError when listPublicHeroSlides throws error
[public.heroSlides error] Error: Firestore error
    at C:\Users\cs376\안티그래비티\코웨이\partners-recruiting\server\frontendContent.test.ts:144:37
    at file:///C:/Users/cs376/%EC%95%88%ED%8B%B0%EA%B7%B8%EB%9E%98%EB%B9%84%ED%8B%B0/%EC%BD%94%EC%9B%A8%EC%9D%B4/partners-recruiting/node_modules/@vitest/runner/dist/index.js:146:14
    at file:///C:/Users/cs376/%EC%95%88%ED%8B%B0%EA%B7%B8%EB%9E%98%EB%B9%84%ED%8B%B0/%EC%BD%94%EC%9B%A8%EC%9D%B4/partners-recruiting/node_modules/@vitest/runner/dist/index.js:533:11
    at runWithTimeout (file:///C:/Users/cs376/%EC%95%88%ED%8B%B0%EA%B7%B8%EB%9E%98%EB%B9%84%ED%8B%B0/%EC%BD%94%EC%9B%A8%EC%9D%B4/partners-recruiting/node_modules/@vitest/runner/dist/index.js:39:7)
    at runTest (file:///C:/Users/cs376/%EC%95%88%ED%8B%B0%EA%B7%B8%EB%9E%98%EB%B9%84%ED%8B%B0/%EC%BD%94%EC%9B%A8%EC%9D%B4/partners-recruiting/node_modules/@vitest/runner/dist/index.js:1056:17)
    at processTicksAndRejections (node:internal/process/task_queues:104:5)
    at runSuite (file:///C:/Users/cs376/%EC%95%88%ED%8B%B0%EA%B7%B8%EB%9E%98%EB%B9%84%ED%8B%B0/%EC%BD%94%EC%9B%A8%EC%9D%B4/partners-recruiting/node_modules/@vitest/runner/dist/index.js:1205:15)
    at runSuite (file:///C:/Users/cs376/%EC%95%88%ED%8B%B0%EA%B7%B8%EB%9E%98%EB%B9%84%ED%8B%B0/%EC%BD%94%EC%9B%A8%EC%9D%B4/partners-recruiting/node_modules/@vitest/runner/dist/index.js:1205:15)
    at runSuite (file:///C:/Users/cs376/%EC%95%88%ED%8B%B0%EA%B7%B8%EB%9E%98%EB%B9%84%ED%8B%B0/%EC%BD%94%EC%9B%A8%EC%9D%B4/partners-recruiting/node_modules/@vitest/runner/dist/index.js:1205:15)
    at runFiles (file:///C:/Users/cs376/%EC%95%88%ED%8B%B0%EA%B7%B8%EB%9E%98%EB%B9%84%ED%8B%B0/%EC%BD%94%EC%9B%A8%EC%9D%B4/partners-recruiting/node_modules/@vitest/runner/dist/index.js:1262:5)

stderr | server/frontendContent.test.ts > frontendContent public queries and tRPC fallback > tRPC public.heroSlides & public.careerCards error handling > throws TRPCError when listPublicCareerCards throws error
[public.careerCards error] Error: Firestore error
    at C:\Users\cs376\안티그래비티\코웨이\partners-recruiting\server\frontendContent.test.ts:151:37
    at file:///C:/Users/cs376/%EC%95%88%ED%8B%B0%EA%B7%B8%EB%9E%98%EB%B9%84%ED%8B%B0/%EC%BD%94%EC%9B%A8%EC%9D%B4/partners-recruiting/node_modules/@vitest/runner/dist/index.js:146:14
    at file:///C:/Users/cs376/%EC%95%88%ED%8B%B0%EA%B7%B8%EB%9E%98%EB%B9%84%ED%8B%B0/%EC%BD%94%EC%9B%A8%EC%9D%B4/partners-recruiting/node_modules/@vitest/runner/dist/index.js:533:11
    at runWithTimeout (file:///C:/Users/cs376/%EC%95%88%ED%8B%B0%EA%B7%B8%EB%9E%98%EB%B9%84%ED%8B%B0/%EC%BD%94%EC%9B%A8%EC%9D%B4/partners-recruiting/node_modules/@vitest/runner/dist/index.js:39:7)
    at runTest (file:///C:/Users/cs376/%EC%95%88%ED%8B%B0%EA%B7%B8%EB%9E%98%EB%B9%84%ED%8B%B0/%EC%BD%94%EC%9B%A8%EC%9D%B4/partners-recruiting/node_modules/@vitest/runner/dist/index.js:1056:17)
    at processTicksAndRejections (node:internal/process/task_queues:104:5)
    at runSuite (file:///C:/Users/cs376/%EC%95%88%ED%8B%B0%EA%B7%B8%EB%9E%98%EB%B9%84%ED%8B%B0/%EC%BD%94%EC%9B%A8%EC%9D%B4/partners-recruiting/node_modules/@vitest/runner/dist/index.js:1205:15)
    at runSuite (file:///C:/Users/cs376/%EC%95%88%ED%8B%B0%EA%B7%B8%EB%9E%98%EB%B9%84%ED%8B%B0/%EC%BD%94%EC%9B%A8%EC%9D%B4/partners-recruiting/node_modules/@vitest/runner/dist/index.js:1205:15)
    at runSuite (file:///C:/Users/cs376/%EC%95%88%ED%8B%B0%EA%B7%B8%EB%9E%98%EB%B9%84%ED%8B%B0/%EC%BD%94%EC%9B%A8%EC%9D%B4/partners-recruiting/node_modules/@vitest/runner/dist/index.js:1205:15)
    at runFiles (file:///C:/Users/cs376/%EC%95%88%ED%8B%B0%EA%B7%B8%EB%9E%98%EB%B9%84%ED%8B%B0/%EC%BD%94%EC%9B%A8%EC%9D%B4/partners-recruiting/node_modules/@vitest/runner/dist/index.js:1262:5)

 ✓ server/frontendContent.test.ts (4 tests) 25ms
stderr | server/cspReport.test.ts > C3: partners-recruiting CSP Report and Body Limit > returns 204 for valid csp-report payload
[CSP] violation: document-uri=https://partners.coway.com/, violated-directive=font-src 'self' data:, blocked-uri=https://fonts.gstatic.com/s/plusjakartasans/v8/something.woff2

 ✓ server/cspReport.test.ts (2 tests) 45ms
 ✓ server/adminRemoval.test.ts (3 tests) 4ms
 ✓ server/bodyLimit.test.ts (1 test) 51ms

 Test Files  45 passed (45)
      Tests  177 passed (177)
   Start at  19:29:27
   Duration  9.72s (transform 6.65s, setup 0ms, collect 44.11s, tests 11.72s, environment 34.88s, prepare 10.17s)

npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

> partner-growth-studio@1.0.0 prebuild
> node scripts/copy-shared.mjs && node scripts/copy-fonts.mjs

✅ Copied productImageManifest.json to partners-recruiting/shared
✅ Copied PretendardVariable.woff2 to client/public/fonts
✅ Copied plus-jakarta-sans-latin-600-normal.woff2 to client/public/fonts

> partner-growth-studio@1.0.0 build
> vite build && esbuild server/_core/index.ts --platform=node --packages=external --bundle --format=esm --outdir=dist && node copy-dist.cjs && node scripts/build-jsonld.mjs

vite v7.3.6 building client environment for production...
transforming...
✓ 2494 modules transformed.
rendering chunks...
computing gzip size...
../dist/public/index.html                               5.60 kB │ gzip:   1.90 kB
../dist/public/assets/index-CuwG58T2.css              118.91 kB │ gzip:  20.95 kB
../dist/public/assets/attribution-DJotHCfA.js           0.63 kB │ gzip:   0.36 kB
../dist/public/assets/PageTransition-C-FWVpFx.js        0.66 kB │ gzip:   0.37 kB
../dist/public/assets/ExperienceState-GGqfy7IX.js       1.14 kB │ gzip:   0.48 kB
../dist/public/assets/customerJourney-C6SGDVzc.js       1.61 kB │ gzip:   0.76 kB
../dist/public/assets/SiteFooter-D54fSyuE.js            1.67 kB │ gzip:   0.76 kB
../dist/public/assets/NotFound-XrXv37Xf.js              1.86 kB │ gzip:   0.78 kB
../dist/public/assets/CampaignLanding-Bf7upjM5.js       3.90 kB │ gzip:   1.45 kB
../dist/public/assets/LeadSurvey-BH67e9vl.js            5.31 kB │ gzip:   1.90 kB
../dist/public/assets/ApplyComplete-CGVQEhc9.js         7.29 kB │ gzip:   2.20 kB
../dist/public/assets/vendor-primitives-CwzLyyjU.js     7.40 kB │ gzip:   2.97 kB
../dist/public/assets/Strength-BS4xOQ0i.js              7.98 kB │ gzip:   3.06 kB
../dist/public/assets/vendor-icons-Sqbe59ut.js          8.03 kB │ gzip:   3.10 kB
../dist/public/assets/CustomerPortal-BTY7zWHk.js        8.37 kB │ gzip:   2.12 kB
../dist/public/assets/PartnerTools-DOKeDCBU.js         16.50 kB │ gzip:   4.83 kB
../dist/public/assets/index-D6ij54W7.js                17.66 kB │ gzip:   5.61 kB
../dist/public/assets/Apply-BnV3zZI7.js                18.59 kB │ gzip:   5.91 kB
../dist/public/assets/Home-B6LopoX1.js                 33.17 kB │ gzip:   8.95 kB
../dist/public/assets/vendor-data-BsRD71_k.js          98.36 kB │ gzip:  27.17 kB
../dist/public/assets/HeroScrollSequence-BYEKV5U2.js  174.17 kB │ gzip:  33.08 kB
../dist/public/assets/vendor-BAfSvGik.js              395.20 kB │ gzip: 125.38 kB
✓ built in 4.43s

  dist\index.js  41.4kb

Done in 15ms
[copy-dist] Mirrored local dist/public to local dist
✅ [build-jsonld] FAQ JSON-LD injected into dist/public/index.html
✅ [build-jsonld] FAQ JSON-LD injected into dist/index.html
wired
```

## 4. 미처리 항목
- 없음 (모든 요구사항 100% 완료)

## 5. 작업 중 발견했으나 범위 밖이라 미수정한 항목
- 없음
