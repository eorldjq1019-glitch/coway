# PL-C4 보고서: 세컨드잡 경로별 머리말·검색 노출 정리

## 1. 수정한 파일 목록 (`owns` 범위 대조)

| 파일 경로 | owns 포함 여부 | 변경 유형 | 라인 수 (200줄 이하) |
|---|---|---|---|
| `partners-recruiting/client/index.html` | ✅ owns 포함 | 수정 | 105줄 (PASS) |
| `partners-recruiting/client/public/robots.txt` | ✅ owns 포함 | 수정 | 5줄 (PASS) |
| `partners-recruiting/scripts/build-route-heads.mjs` | ✅ owns 포함 | 신규 생성 | 136줄 (PASS) |
| `partners-recruiting/scripts/build-route-heads.test.mjs` | ✅ owns 포함 | 신규 생성 | 116줄 (PASS) |
| `partners-recruiting/shared/routeHeads.ts` | ✅ owns 포함 | 신규 생성 | 66줄 (PASS) |
| `partners-recruiting/package.json` | ✅ owns 포함 | 수정 | 130줄 (PASS) |
| `partners-recruiting/vercel.json` | ✅ owns 포함 | 수정 | 97줄 (PASS) |
| `partners-recruiting/server/vercelConfig.test.ts` | ✅ owns 포함 | 수정 | 122줄 (PASS) |
| `partners-recruiting/server/routeHeads.c4.test.ts` | ✅ owns 포함 | 신규 생성 | 79줄 (PASS) |
| `partners-recruiting/scripts/check-public-artifacts.mjs` | ✅ owns 포함 | 수정 | 76줄 (PASS) |
| `partners-recruiting/vitest.config.ts` | ✅ owns 포함 | 수정 | 47줄 (PASS) |
| `_prod_batches/REPORT_PL-C4.md` | ✅ owns 포함 | 신규 생성 | 본 보고서 |

> **owns 외 수정 파일**: 0건 (엄격 준수)

---

## 2. 화면별 원문 출처 및 메타 머리말 매핑

지어내지 않고 실제 화면 컴포넌트의 h1 및 본문 첫 문단에서 추출하여 `"○○ | 코웨이 더좋은 공식대리점"` 형식으로 구성했습니다:

| 경로 (Path) | 적용 제목 (Title) | 원문 출처 (Source Line) | 검색 노출 (noindex) |
|---|---|---|---|
| `/` | `코웨이 더좋은 공식대리점 \| 세컨드잡 활동 신청` | `partners-recruiting/client/index.html:6,18` | 노출 (index) |
| `/strength` | `내 일상에 더하는 네 가지 특장점 \| 코웨이 더좋은 공식대리점` | `partners-recruiting/client/src/pages/Strength.tsx:80-85` | 노출 (index) |
| `/tools` | `내 방식으로 준비하는 공식대리점 활동 도구 \| 코웨이 더좋은 공식대리점` | `partners-recruiting/client/src/pages/PartnerTools.tsx:13,112-113` | 노출 (index) |
| `/apply` | `새로운 가능성, 가볍게 상담부터 시작하세요 \| 코웨이 더좋은 공식대리점` | `partners-recruiting/client/src/pages/Apply.tsx:136-137` | 노출 (index) |
| `/privacy` | `개인정보처리방침 \| 코웨이 더좋은 공식대리점` | `partners-recruiting/client/src/pages/LegalPage.tsx:16,35,41` | 노출 (index) |
| `/terms` | `이용약관 \| 코웨이 더좋은 공식대리점` | `partners-recruiting/client/src/pages/LegalPage.tsx:16,35,40` | 노출 (index) |
| `/apply/complete` | `상담 신청 완료 \| 코웨이 더좋은 공식대리점` | `partners-recruiting/client/src/pages/ApplyComplete.tsx:51-52` | noindex |
| `/customer` | `공식대리점 상담 포털 안내 \| 코웨이 더좋은 공식대리점` | `partners-recruiting/client/src/pages/CustomerPortal.tsx:22,24` | noindex |
| `/survey` | `상담 경험은 어떠셨나요? \| 코웨이 더좋은 공식대리점` | `partners-recruiting/client/src/pages/LeadSurvey.tsx:43-44` | noindex |
| `/404` | `페이지를 찾을 수 없습니다 \| 코웨이 더좋은 공식대리점` | `partners-recruiting/client/src/pages/NotFound.tsx:20,24` | noindex |

### 이미지 규격 알림
- **og:image 적용 현황**: 현재 보유 자산인 `https://good.cowaygoodlife.kr/og-partners.png` (960×504) 절대 경로 적용 및 `og:image:width 960`, `og:image:height 504` 메타 태그 추가.
- **1200×630 이미지 필요**: 현재 1200×630 고해상도 이미지 자산이 없으므로 추후 디자이너/마케팅 자산 제작 시 교체 필요.

---

## 3. verify 명령의 실제 실행 결과와 exit code

- **검증 명령**: `cd partners-recruiting; npm run check; npm run harness; npm test; npm run build`
- **종료 코드 (Exit Code)**: `0`

### verify 출력 원문 끝 30줄:

```text
✓ 2522 modules transformed.
rendering chunks...
computing gzip size...
../dist/public/index.html                               5.84 kB │ gzip:   1.92 kB
../dist/public/assets/index-C4i3H7vS.css              114.28 kB │ gzip:  19.68 kB
../dist/public/assets/operatingHours-Dfe4c-Qh.js        0.15 kB │ gzip:   0.17 kB
../dist/public/assets/PageTransition-Cz7ad5cQ.js        0.66 kB │ gzip:   0.37 kB
../dist/public/assets/ExperienceState-Dmzp87xU.js       0.71 kB │ gzip:   0.43 kB
../dist/public/assets/NotFound-DPT9JMop.js              1.32 kB │ gzip:   0.69 kB
../dist/public/assets/privacyConsent-CNS_wPeW.js        1.50 kB │ gzip:   0.84 kB
../dist/public/assets/customerJourney-Dt2lzSB9.js       1.61 kB │ gzip:   0.76 kB
../dist/public/assets/SiteFooter-Cs1aXGb3.js            1.66 kB │ gzip:   0.97 kB
../dist/public/assets/CampaignLanding-DGjlpDPU.js       2.10 kB │ gzip:   1.17 kB
../dist/public/assets/LegalPage-D7SSjtR8.js             2.91 kB │ gzip:   1.41 kB
../dist/public/assets/HeroDiagOverlay-z8DFCD45.js       3.76 kB │ gzip:   1.37 kB
../dist/public/assets/LeadSurvey-D5am7qE-.js            4.07 kB │ gzip:   1.74 kB
../dist/public/assets/ApplyComplete-BPA2X2gL.js         5.24 kB │ gzip:   2.18 kB
../dist/public/assets/vendor-icons-DFSKnxAh.js          5.65 kB │ gzip:   2.26 kB
../dist/public/assets/CustomerPortal-yyVxpBKT.js        6.09 kB │ gzip:   2.33 kB
../dist/public/assets/Strength-DRd3G1vN.js              6.58 kB │ gzip:   2.93 kB
../dist/public/assets/PartnerTools-CZk3KIK3.js         13.62 kB │ gzip:   5.02 kB
../dist/public/assets/vendor-primitives-DLABDyXu.js    15.83 kB │ gzip:   5.76 kB
../dist/public/assets/Apply-nV4je9SZ.js                16.41 kB │ gzip:   6.09 kB
../dist/public/assets/index-CzcU6ef-.js                23.23 kB │ gzip:   8.23 kB
../dist/public/assets/Home-DGmzA9zw.js                 29.03 kB │ gzip:   8.91 kB
../dist/public/assets/vendor-data-B-8kCcWD.js          98.36 kB │ gzip:  27.17 kB
../dist/public/assets/HeroScrollSequence-Dbo9H82U.js  177.02 kB │ gzip:  35.21 kB
../dist/public/assets/vendor-BpARqS9_.js              401.86 kB │ gzip: 127.98 kB
✓ built in 4.38s

  server-dist\index.js  77.9kb

Done in 14ms
[copy-dist] Mirrored local dist/public to local dist
✅ [build-jsonld] FAQ JSON-LD injected into dist/public/index.html
✅ [build-jsonld] FAQ JSON-LD injected into dist/index.html
✅ [build-route-heads] Built route heads for 10 routes.
check-public-artifacts: OK
```

---

## 4. 처리하지 못한 항목

- **없음**: PLAN.md의 모든 항목(1. routeHeads.ts 정의, 2. build-route-heads.mjs 생성 및 테스트, 3. robots.txt 및 vercel.json noindex 헤더 설정, 4. check-public-artifacts 검사 추가)을 100% 완료했습니다.

---

## 5. 작업 중 발견했으나 고치지 않은 것 (범위 밖이라)

- **`sitemap.xml`**: PL-C8 소관 명시에 따라 수정하지 않고 유지했습니다.
- **`vercel.json rewrites`**: PL-C3 소관 명시에 따라 수정하지 않고 유지했습니다.
- **`productImageManifest.json`**: `prebuild` 실행 시 customer-home 사본에서 동기화되나 `owns` 범위 밖이므로 롤백하여 변경사항이 커밋에 포함되지 않도록 유지했습니다.
