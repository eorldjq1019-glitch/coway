# REPORT_PL-DEP2 — body-parser 보안 권고 해소(GHSA-27r3-jxmh-p828)

## 1. 개요
- **목적**: GHSA-27r3-jxmh-p828 (body-parser <1.20.9 서비스 거부 취약점) 해소를 위해 양쪽 앱(`customer-home`, `partners-recruiting`)의 `body-parser` 버전을 1.20.9 이상으로 승격.
- **방식**: 비파괴 `npm audit fix` 수행 (package.json 변경 없이 package-lock.json 내 의존성 해결).

## 2. 두 앱 `npm ls body-parser` 결과

### customer-home
```
rental-home-experience@1.0.0 A:\안티그래비티\코웨이\customer-home
`-- express@4.22.3
  `-- body-parser@1.20.9
```

### partners-recruiting
```
partner-growth-studio@1.0.0 A:\안티그래비티\코웨이\partners-recruiting
`-- express@4.22.3
  `-- body-parser@1.20.9
```

## 3. package.json diff
- `customer-home/package.json`: 변경 없음 (diff 0건)
- `partners-recruiting/package.json`: 변경 없음 (diff 0건)

## 4. verify 결과 및 실행 로그 요약
- **verify 명령**:
  `cd customer-home && npm audit --omit=dev --audit-level=high && HARNESS_SKIP_FACTS=1 npm run harness && cd ../partners-recruiting && npm audit --omit=dev --audit-level=high && npm run check && npm run harness && npm test && npm run build`
- **종료 코드**: `exit 0`

### verify 출력 끝 40줄 원문
```
Test Files  109 passed (109)
      Tests  544 passed (544)
   Start at  08:39:36
   Duration  13.97s (transform 10.46s, setup 1.57s, import 87.95s, tests 15.20s, environment 44.66s)

npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

> partner-growth-studio@1.0.0 prebuild
> node scripts/copy-shared.mjs && node scripts/copy-fonts.mjs

✅ Copied productImageManifest.json to partners-recruiting/shared
✅ Copied PretendardVariable.woff2 to client/public/fonts
✅ Copied plus-jakarta-sans-latin-600-normal.woff2 to client/public/fonts

> partner-growth-studio@1.0.0 build
> vite build && esbuild server/_core/index.ts --platform=node --packages=external --bundle --format=esm --outdir=server-dist && node copy-dist.cjs && node scripts/build-jsonld.mjs && node scripts/check-public-artifacts.mjs

vite v7.3.6 building client environment for production...
transforming...
✓ 2520 modules transformed.
rendering chunks...
computing gzip size...
../dist/public/index.html                               5.81 kB │ gzip:   1.90 kB
../dist/public/assets/index-BLI6qZ7o.css              114.26 kB │ gzip:  19.66 kB
../dist/public/assets/PageTransition-Cz7ad5cQ.js        0.66 kB │ gzip:   0.37 kB
../dist/public/assets/ExperienceState-CElebX1V.js       0.71 kB │ gzip:   0.43 kB
../dist/public/assets/NotFound-DPT9JMop.js              1.32 kB │ gzip:   0.69 kB
../dist/public/assets/privacyConsent-CNS_wPeW.js        1.50 kB │ gzip:   0.84 kB
../dist/public/assets/customerJourney-Dt2lzSB9.js       1.61 kB │ gzip:   0.76 kB
../dist/public/assets/SiteFooter-DvxrRehb.js            1.66 kB │ gzip:   0.97 kB
../dist/public/assets/CampaignLanding-DOqshHhy.js       2.10 kB │ gzip:   1.17 kB
../dist/public/assets/LegalPage-Cl_BGEXu.js             2.91 kB │ gzip:   1.41 kB
../dist/public/assets/HeroDiagOverlay-z8DFCD45.js       3.76 kB │ gzip:   1.37 kB
../dist/public/assets/LeadSurvey-BgVFeXlv.js            4.07 kB │ gzip:   1.74 kB
../dist/public/assets/ApplyComplete-PLPnyFgM.js         5.11 kB │ gzip:   2.14 kB
../dist/public/assets/vendor-icons-DFSKnxAh.js          5.65 kB │ gzip:   2.26 kB
../dist/public/assets/CustomerPortal-96hY40hD.js        6.09 kB │ gzip:   2.33 kB
../dist/public/assets/Strength-CbE1ejiV.js              6.58 kB │ gzip:   2.93 kB
../dist/public/assets/PartnerTools-DskCNVsu.js         13.62 kB │ gzip:   5.01 kB
../dist/public/assets/vendor-primitives-DLABDyXu.js    15.83 kB │ gzip:   5.76 kB
../dist/public/assets/Apply-BdCxc9vX.js                16.04 kB │ gzip:   5.98 kB
../dist/public/assets/index-n1JvQpfy.js                22.63 kB │ gzip:   8.03 kB
../dist/public/assets/Home-LLVIHkdr.js                 29.03 kB │ gzip:   8.91 kB
../dist/public/assets/vendor-data-B-8kCcWD.js          98.36 kB │ gzip:  27.17 kB
../dist/public/assets/HeroScrollSequence-B3U0xmkG.js  177.02 kB │ gzip:  35.21 kB
../dist/public/assets/vendor-BpARqS9_.js              401.86 kB │ gzip: 127.98 kB
✓ built in 4.14s

  server-dist\index.js  78.9kb

Done in 8ms
[copy-dist] Mirrored local dist/public to local dist
✅ [build-jsonld] FAQ JSON-LD injected into dist/public/index.html
✅ [build-jsonld] FAQ JSON-LD injected into dist/index.html
check-public-artifacts: OK
```

## 5. 변경 파일 목록 (owns 대조)
- `customer-home/package-lock.json` (owns 일치)
- `partners-recruiting/package-lock.json` (owns 일치)
- `_prod_batches/REPORT_PL-DEP2.md` (owns 일치)
