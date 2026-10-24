# REPORT PL-HK4

## 1. 수정 파일 목록 (owns 대조)
- `partners-recruiting/client/src/pages/ApplyDayLockNotice.tsx` (owns 일치)
- `partners-recruiting/client/src/pages/Apply.tsx` (owns 일치, 196줄로 200줄 룰 준수)
- `partners-recruiting/client/src/pages/Apply.dayLock.test.tsx` (owns 일치)
- `partners-recruiting/client/src/pages/hk4.test.tsx` (신규 시험 작성, owns 일치)
- `_prod_batches/REPORT_PL-HK4.md` (owns 일치)

## 2. verify 명령 실제 실행 결과 및 exit code
- **명령**: `cmd.exe /c "cd partners-recruiting && npm run check && npm run harness && npm test && npm run build"`
- **Exit Code**: 0

### verify 원문 끝 30줄:
```text
✓ 2524 modules transformed.
rendering chunks...
computing gzip size...
../dist/public/index.html                               5.86 kB │ gzip:   1.97 kB
../dist/public/assets/index-R-xdxahy.css              114.37 kB │ gzip:  19.69 kB
../dist/public/assets/operatingHours-Dfe4c-Qh.js        0.15 kB │ gzip:   0.17 kB
../dist/public/assets/PageTransition-Cz7ad5cQ.js        0.66 kB │ gzip:   0.37 kB
../dist/public/assets/ExperienceState-WU_lWgzf.js       0.71 kB │ gzip:   0.43 kB
../dist/public/assets/NotFound-DPT9JMop.js              1.32 kB │ gzip:   0.69 kB
../dist/public/assets/privacyConsent-CNS_wPeW.js        1.50 kB │ gzip:   0.84 kB
../dist/public/assets/customerJourney-Dt2lzSB9.js       1.61 kB │ gzip:   0.76 kB
../dist/public/assets/SiteFooter-CWh7jZRH.js            1.66 kB │ gzip:   0.97 kB
../dist/public/assets/CampaignLanding-Drejw3Bj.js       2.10 kB │ gzip:   1.17 kB
../dist/public/assets/LegalPage-8yhOqNnc.js             2.91 kB │ gzip:   1.42 kB
../dist/public/assets/HeroDiagOverlay-z8DFCD45.js       3.76 kB │ gzip:   1.37 kB
../dist/public/assets/LeadSurvey-CnEW60_j.js            4.15 kB │ gzip:   1.74 kB
../dist/public/assets/ApplyComplete-BLzo36Z2.js         5.04 kB │ gzip:   2.11 kB
../dist/public/assets/vendor-icons-DFSKnxAh.js          5.65 kB │ gzip:   2.26 kB
../dist/public/assets/CustomerPortal-BAaNJ86M.js        6.09 kB │ gzip:   2.33 kB
../dist/public/assets/Strength-BOQ48Pc2.js              6.58 kB │ gzip:   2.93 kB
../dist/public/assets/PartnerTools-C2H-r62u.js         13.14 kB │ gzip:   4.88 kB
../dist/public/assets/vendor-primitives-DLABDyXu.js    15.83 kB │ gzip:   5.76 kB
../dist/public/assets/Apply-Cjk-25yC.js                17.33 kB │ gzip:   6.38 kB
../dist/public/assets/index-CWTBuCdT.js                24.36 kB │ gzip:   8.55 kB
../dist/public/assets/Home-FpneN4R2.js                 30.31 kB │ gzip:   9.39 kB
../dist/public/assets/vendor-data-B-8kCcWD.js          98.36 kB │ gzip:  27.17 kB
../dist/public/assets/HeroScrollSequence-Db3vgwu0.js  177.00 kB │ gzip:  35.27 kB
../dist/public/assets/vendor-BpARqS9_.js              401.86 kB │ gzip: 127.98 kB
✓ built in 4.27s

  server-dist\index.js  77.9kb

Done in 14ms
[copy-dist] Mirrored local dist/public to local dist
✅ [build-jsonld] FAQ JSON-LD injected into dist/public/index.html
✅ [build-jsonld] FAQ JSON-LD injected into dist/index.html
✅ [build-route-heads] Built route heads for 10 routes.
check-public-artifacts: OK
```

## 3. 처리하지 못한 항목
- 없음 (계획된 모든 작업 항목 100% 완료).

## 4. 작업 중 발견했으나 고치지 않은 것 (범위 밖이라)
- `npm run build` 시 prebuild 과정에서 `partners-recruiting/shared/productImageManifest.json` 파일이 자동 업데이트되나, 계약의 `owns` 범위 밖이므로 빌드/검증 완료 후 git 복원하여 uncommitted 변경이 남지 않도록 정리함.
