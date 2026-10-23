# REPORT: PL-PX2 — 세컨드잡 사이트 화면 정리

## 1. 수정한 파일 목록 (`owns` 대조)
- [x] `partners-recruiting/client/src/index.css` (@theme inline에 `--color-card`, `--color-card-foreground` 추가 및 `.tools-hero em` normal 지정)
- [x] `partners-recruiting/client/src/App.tsx` (`{!isApply && <SiteHeader />}`로 /apply 경로 이중 헤더 방지)
- [x] `partners-recruiting/client/src/pages/PartnerTools.tsx` (브랜드 링크 및 locale-toggle 버튼 숨김)
- [x] `partners-recruiting/client/src/pages/PartnerTools.test.tsx` (EN 토글 버튼 미노출 및 em 유지 테스트 추가)
- [x] `partners-recruiting/client/src/pages/LeadSurvey.tsx` (main 컨테이너에 `max-w-[560px] mx-auto` 추가)
- [x] `partners-recruiting/client/src/quality.css` (`.experience-state` 테두리 리터럴을 `var(--color-border)`로 수정)
- [x] `partners-recruiting/client/src/components/HeroScrollSequence.tsx` (모바일 headlineOpacity `[0,0.08,0.18,1]` 반영 및 각주 추가)
- [x] `partners-recruiting/client/src/components/HeroScrollSequence.test.tsx` (headlineOpacity 변화 구간 테스트 갱신)
- [x] `partners-recruiting/client/src/components/HeroCollage.tsx` (HeroHeadlineBlock statLine 하단 각주 추가)
- [x] `partners-recruiting/client/src/components/px2.test.tsx` (신규 회귀 시험 추가)
- [x] `_prod_batches/REPORT_PL-PX2.md` (본 보고서)

## 2. verify 명령 실행 결과 및 exit code
명령: `cmd /c "cd partners-recruiting && npm run check && npm run harness && npm test && npm run build"`
종료 코드: `exit 0`

```text
✓ 2523 modules transformed.
rendering chunks...
computing gzip size...
../dist/public/index.html                               5.86 kB │ gzip:   1.98 kB
../dist/public/assets/index-DBPJ6aXZ.css              114.47 kB │ gzip:  19.70 kB
../dist/public/assets/operatingHours-Dfe4c-Qh.js        0.15 kB │ gzip:   0.17 kB
../dist/public/assets/PageTransition-Cz7ad5cQ.js        0.66 kB │ gzip:   0.37 kB
../dist/public/assets/ExperienceState-Cufqktd8.js       0.71 kB │ gzip:   0.43 kB
../dist/public/assets/NotFound-DPT9JMop.js              1.32 kB │ gzip:   0.69 kB
../dist/public/assets/privacyConsent-CNS_wPeW.js        1.50 kB │ gzip:   0.84 kB
../dist/public/assets/customerJourney-Dt2lzSB9.js       1.61 kB │ gzip:   0.76 kB
../dist/public/assets/SiteFooter-Dh63uMXR.js            1.66 kB │ gzip:   0.97 kB
../dist/public/assets/CampaignLanding-zf32dpDo.js       2.10 kB │ gzip:   1.17 kB
../dist/public/assets/LegalPage-D1qqlKbC.js             2.91 kB │ gzip:   1.41 kB
../dist/public/assets/HeroDiagOverlay-z8DFCD45.js       3.76 kB │ gzip:   1.37 kB
../dist/public/assets/LeadSurvey-CF9vWdDW.js            4.15 kB │ gzip:   1.74 kB
../dist/public/assets/ApplyComplete-68PA2r4d.js         5.24 kB │ gzip:   2.18 kB
../dist/public/assets/vendor-icons-DFSKnxAh.js          5.65 kB │ gzip:   2.26 kB
../dist/public/assets/CustomerPortal-HEIXEl-u.js        6.09 kB │ gzip:   2.33 kB
../dist/public/assets/Strength-Fw5Qj8C_.js              6.58 kB │ gzip:   2.93 kB
../dist/public/assets/PartnerTools-CI3XGn6-.js         13.16 kB │ gzip:   4.88 kB
../dist/public/assets/vendor-primitives-DLABDyXu.js    15.83 kB │ gzip:   5.76 kB
../dist/public/assets/Apply-B74s_y0u.js                16.42 kB │ gzip:   6.10 kB
../dist/public/assets/index-CCycHb2v.js                24.36 kB │ gzip:   8.55 kB
../dist/public/assets/Home-XvTnszOB.js                 29.05 kB │ gzip:   8.92 kB
../dist/public/assets/vendor-data-B-8kCcWD.js          98.36 kB │ gzip:  27.17 kB
../dist/public/assets/HeroScrollSequence-C7L0I9aD.js  177.39 kB │ gzip:  35.28 kB
../dist/public/assets/vendor-BpARqS9_.js              401.86 kB │ gzip: 127.98 kB
✓ built in 5.11s

  server-dist\index.js  77.9kb

Done in 16ms
[copy-dist] Mirrored local dist/public to local dist
✅ [build-jsonld] FAQ JSON-LD injected into dist/public/index.html
✅ [build-jsonld] FAQ JSON-LD injected into dist/index.html
✅ [build-route-heads] Built route heads for 10 routes.
check-public-artifacts: OK
```

## 3. 처리하지 못한 항목
- 없음 (할 일 1~6 전체 완료)

## 4. 작업 중 발견했으나 고치지 않은 것 (범위 밖)
- `shared/productImageManifest.json`은 `prebuild` 실행 시 자동 갱신되므로 git diff 발생 방지를 위해 원복 처리 완료.
