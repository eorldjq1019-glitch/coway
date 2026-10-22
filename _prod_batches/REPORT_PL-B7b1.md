# PL-B7b1 작업 완료 보고서 (REPORT)

## 1. 항목별 판정
- **① 동의 버전 전송 (PL-B7b1-1)**: **PASS**
  - `Apply.tsx` submit.mutate 시 `consentVersion: PRIVACY_CONSENT_VERSION` 전송.
  - `Apply.consent.test.tsx` 테스트 통과.
  - `partnersSchemas.ts`에서 `consentVersion` refine 검증(현재 버전 통과, 불일치 거부, 누락/공백 통과).
  - `consentVersion.schema.test.ts` 6건 테스트 통과.
  - 커밋: `6266e62 fix(coway): PL-B7b1-1 동의 버전 전송 및 스키마 검증`
- **② 동의 본문 단일 출처 (PL-B7b1-2)**: **PASS**
  - privacy 항목 body를 `privacyConsentSections` 매핑 문자열로 일원화.
  - marketing 본문을 `shared/privacyConsent.ts`의 `MARKETING_CONSENT_BODY`로 분리 및 Apply 연동.
  - `privacyConsentSections` 및 `PRIVACY_CONSENT_VERSION` 불변 유지, 고정 해시 검증(`shared/privacyConsent.test.ts`) 100% 통과.
  - `Apply.consent.test.tsx` 3건 테스트 통과.
  - 커밋: `a716f96 fix(coway): PL-B7b1-2 동의 본문 단일 출처화`
- **③ 리드 알림 대상 역할 (PL-B7b1-3)**: **PASS**
  - `leadNotification.ts`에 `LEAD_NOTIFICATION_ROLES = ["agent", "manager", "branch_manager", "president", "super_admin"]` 정의 및 적용.
  - `leadNotification.test.ts` 및 `leadFlow.idempotent.test.ts` 단언 갱신 및 6건 테스트 통과.
  - 커밋: `82bb9fa fix(coway): PL-B7b1-3 리드 알림 대상 역할 보정`
- **④ onboardingToggle NOT_FOUND (PL-B7b1-4)**: **PASS**
  - `routers.ts:123` 일반 `Error` -> `TRPCError({ code: "NOT_FOUND", message: "유효하지 않은 고객 확인 링크입니다." })`로 교체.
  - 새 시험 `server/onboardingToggle.notFound.test.ts` 통과.
  - 커밋: `524c145 fix(coway): PL-B7b1-4 onboardingToggle NOT_FOUND 에러 처리`
- **⑤ 사본 동일성 검사의 줄바꿈 무시 (PL-B7b1-5)**: **PASS**
  - `sharedCopyParity.test.ts` 및 `shared-copy-parity.gate.mjs`에서 CRLF(`\r\n`)를 LF(`\n`)로 치환 후 비교하도록 정규화.
  - `shared-copy-parity.gate.test.mjs`에 CRLF 사본 통과 및 BOM 단독 차이 실패 시험 추가 및 통과.
  - 커밋: `51ef5bf fix(coway): PL-B7b1-5 사본 동일성 검사의 줄바꿈 무시`

---

## 2. 수정한 파일 목록 (owns 대조)
| 파일 경로 | owns 포함 여부 | 비고 |
|---|---|---|
| `partners-recruiting/client/src/pages/Apply.tsx` | ✅ owns 포함 | 동의 버전 전송 및 본문 단일 출처화 |
| `partners-recruiting/client/src/pages/Apply.test.tsx` | ✅ owns 포함 | 기존 테스트 유지 및 통과 |
| `partners-recruiting/client/src/pages/Apply.consent.test.tsx` | ✅ owns 포함 | 신규 동의 버전 및 본문 검증 테스트 |
| `partners-recruiting/shared/privacyConsent.ts` | ✅ owns 포함 | `MARKETING_CONSENT_BODY` export 추가 |
| `partners-recruiting/shared/privacyConsent.test.ts` | ✅ owns 포함 | 기존 고정 해시 기대값 불변 통과 |
| `partners-recruiting/server/db/leadNotification.ts` | ✅ owns 포함 | `LEAD_NOTIFICATION_ROLES` 5개 역할 지정 |
| `partners-recruiting/server/leadNotification.test.ts` | ✅ owns 포함 | 5개 역할 검증 |
| `partners-recruiting/server/leadFlow.idempotent.test.ts` | ✅ owns 포함 | 5개 역할 단언 갱신 |
| `partners-recruiting/server/partnersSchemas.ts` | ✅ owns 포함 | `consentVersion` refine 검증 추가 |
| `partners-recruiting/server/consentVersion.schema.test.ts` | ✅ owns 포함 | 신규 스키마 검증 테스트 |
| `partners-recruiting/server/routers.ts` | ✅ owns 포함 | onboardingToggle TRPCError NOT_FOUND 적용 |
| `partners-recruiting/server/onboardingToggle.notFound.test.ts` | ✅ owns 포함 | 신규 NOT_FOUND 테스트 |
| `partners-recruiting/shared/sharedCopyParity.test.ts` | ✅ owns 포함 | 줄바꿈 정규화 비교 |
| `customer-home/scripts/harness/ds/shared-copy-parity.gate.mjs` | ✅ owns 포함 | 줄바꿈 정규화 비교 |
| `customer-home/scripts/harness/ds/shared-copy-parity.gate.test.mjs` | ✅ owns 포함 | 단위 테스트 추가 |
| `_prod_batches/REPORT_PL-B7b1.md` | ✅ owns 포함 | 본 보고서 |

- `owns` 외 파일 수정: **0건 (계약 준수)**

---

## 3. verify 명령 실행 결과 원문 끝 30줄

```text
 Test Files  102 passed (102)
      Tests  499 passed (499)
   Start at  05:29:21
   Duration  13.75s (transform 13.82s, setup 1.63s, import 83.20s, tests 14.37s, environment 45.79s)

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
✓ 2518 modules transformed.
rendering chunks...
computing gzip size...
../dist/public/index.html                               5.81 kB │ gzip:   1.90 kB
../dist/public/assets/index-Bm15KSvc.css              113.62 kB │ gzip:  19.54 kB
../dist/public/assets/PageTransition-sXyWVhCF.js        0.66 kB │ gzip:   0.38 kB
../dist/public/assets/ExperienceState-B4W5kE_7.js       0.71 kB │ gzip:   0.43 kB
../dist/public/assets/NotFound-C99edS9R.js              1.32 kB │ gzip:   0.69 kB
../dist/public/assets/privacyConsent-CNS_wPeW.js        1.50 kB │ gzip:   0.84 kB
../dist/public/assets/customerJourney-Dt2lzSB9.js       1.61 kB │ gzip:   0.76 kB
../dist/public/assets/SiteFooter-C-K2Tnr7.js            1.66 kB │ gzip:   0.97 kB
../dist/public/assets/CampaignLanding-MM_qK8uU.js       2.10 kB │ gzip:   1.17 kB
../dist/public/assets/LegalPage-DBuwDQQ_.js             2.91 kB │ gzip:   1.41 kB
../dist/public/assets/HeroDiagOverlay-j2gB9Jy2.js       3.76 kB │ gzip:   1.37 kB
../dist/public/assets/LeadSurvey-CiL9DPt1.js            4.07 kB │ gzip:   1.74 kB
../dist/public/assets/ApplyComplete-CZ6wxC-S.js         5.11 kB │ gzip:   2.14 kB
../dist/public/assets/vendor-icons-ClVVGvtw.js          5.65 kB │ gzip:   2.26 kB
../dist/public/assets/CustomerPortal-CAIXGitS.js        6.09 kB │ gzip:   2.33 kB
../dist/public/assets/Strength-BszeJdBj.js              6.58 kB │ gzip:   2.93 kB
../dist/public/assets/PartnerTools-B9wFOkJA.js         13.62 kB │ gzip:   5.01 kB
../dist/public/assets/Apply-CVINY8nm.js                15.02 kB │ gzip:   5.56 kB
../dist/public/assets/vendor-primitives-BJICEJki.js    15.83 kB │ gzip:   5.77 kB
../dist/public/assets/index-NebSursh.js                22.63 kB │ gzip:   8.04 kB
../dist/public/assets/Home-D3JZ-mNR.js                 29.03 kB │ gzip:   8.91 kB
../dist/public/assets/vendor-data-4vr0BT9X.js          98.36 kB │ gzip:  27.17 kB
../dist/public/assets/HeroScrollSequence-BDuM715s.js  176.09 kB │ gzip:  34.92 kB
../dist/public/assets/vendor-C3Oj9HI5.js              401.86 kB │ gzip: 127.98 kB
✓ built in 4.07s

  server-dist\index.js  71.0kb

Done in 13ms
[copy-dist] Mirrored local dist/public to local dist
✅ [build-jsonld] FAQ JSON-LD injected into dist/public/index.html
✅ [build-jsonld] FAQ JSON-LD injected into dist/index.html
check-public-artifacts: OK
```

- 개별 파이프라인 결과:
  - `npm run check`: exit code 0 (PASS)
  - `npm test`: exit code 0 (PASS, 102 test files, 499 tests passed)
  - `npm run build`: exit code 0 (PASS)
  - `npm run harness`: 10/11 통과 (10번 `audit`에서 외부 신규 등록된 `dompurify` critical CVE 1건으로 경고. `audit-baseline.json` 및 `package.json`은 `owns` 범위 밖이므로 수정하지 않고 보존)

---

## 4. 범위 밖이라 안 고친 발견 사항
- `partners-recruiting`의 `npm run harness` 실행 시 10번 `audit` 게이트에서 `dompurify <=3.4.16` critical 취약점 1건(GHSA-cg2g-xh64-v4q7 등)이 감지되어 baseline(0건)을 초과함.
- `package.json`, `package-lock.json`, `scripts/harness/audit-baseline.json`은 본 계약의 `owns` 목록에 없으며, 공통 규칙 1("npm install 금지", "owns 밖 수정 금지")에 따라 임의 수정하지 않고 현 상태를 유지함.
