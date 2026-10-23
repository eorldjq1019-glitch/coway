# REPORT: PL-C1c — 세컨드잡 GA4

## 1. 수정한 파일 목록 (`owns` 대조)

| 파일 경로 | owns 일치 | 작업 내용 | 라인 수 (200줄 제한) |
|---|---|---|---|
| `partners-recruiting/client/src/lib/ga4.test.ts` | ✅ 일치 | 신규 작성 (단위 테스트 7종) | 101줄 (PASS) |
| `partners-recruiting/client/src/lib/ga4.ts` | ✅ 일치 | 신규 작성 (GA4 도우미 & PII 차단) | 114줄 (PASS) |
| `partners-recruiting/client/public/ga-init.js` | ✅ 일치 | 신규 작성 (GA4 초기화 스크립트 복사) | 11줄 (PASS) |
| `partners-recruiting/client/index.html` | ✅ 일치 | GA4 스크립트 태그 2개 추가 | 107줄 (PASS) |
| `partners-recruiting/client/src/App.tsx` | ✅ 일치 | 라우트 변경 시 gaPageView 호출 연동 | 129줄 (PASS) |
| `partners-recruiting/client/src/pages/Apply.tsx` | ✅ 일치 | 신청 성공 시 gaLead 호출 연동 | 177줄 (PASS) |
| `partners-recruiting/client/src/pages/Home.tsx` | ✅ 일치 | 히어로 CTA 클릭 시 gaCtaClick 호출 연동 | 150줄 (PASS) |
| `partners-recruiting/vercel.json` | ✅ 일치 | CSP script-src 및 connect-src GA4 출처 추가 | 141줄 (PASS) |
| `partners-recruiting/server/vercelConfig.test.ts` | ✅ 일치 | CSP GA4/GTM 허용 단언 테스트 추가 | 182줄 (PASS) |
| `_prod_batches/REPORT_PL-C1c.md` | ✅ 일치 | 본 보고서 작성 | PASS |

> **owns 외 수정 파일**: 0건 (엄격 준수)

---

## 2. 작업 내용

1. **실패하는 시험 먼저 작성 (ga4.test.ts)**:
   - gtag 미정의 시 안전 무시
   - PII 키(`phone`, `name`, `referralCode`, `code`, `token`, `customerName`, `email` 등 대소문자 무관) 파라미터 포함 시 이벤트 미전송
   - 문자열 100자 자름 및 유효 타입(`string`/`number`/`boolean`) 보존
   - `gaPageView` 경로 토큰/쿼리/해시 제거
   - `gaLead` generate_lead 이벤트 1회 전송 (값 파라미터 없음)
   - `gaCtaClick("hero")` cta_click 이벤트 및 location 파라미터 전송
   - `GA_MEASUREMENT_ID` (`G-YHK3C9JT0Y`) 상수 검증
2. **ga4.ts 구현**:
   - `gaEvent`, `gaPageView`, `gaLead`, `gaCtaClick` 구현
   - PII 키 검출 함수 내장 및 200줄 규칙 준수
3. **index.html & public/ga-init.js**:
   - `customer-home`과 동일한 측정 ID `G-YHK3C9JT0Y` 스크립트 2개 태그 추가
   - `ga-init.js` 복사 (send_page_view: false 설정)
4. **App.tsx / Apply.tsx / Home.tsx 연동**:
   - `App.tsx`: `Router` 내 `useLocation` 변경 시 `useEffect`로 `gaPageView(location)` 호출
   - `Apply.tsx`: `submitConsultation.useMutation`의 `onSuccess` 첫 줄에 `gaLead()` 호출
   - `Home.tsx`: `HeroScrollSequence`의 `onCtaClick`에 기존 track 유지 및 `gaCtaClick("hero")` 추가
5. **vercel.json & vercelConfig.test.ts**:
   - CSP `script-src`에 `https://www.googletagmanager.com` 추가
   - CSP `connect-src`에 `https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com` 추가
   - `vercelConfig.test.ts`에 CSP GA4 출처 단언 테스트 추가 (10/10 PASS)

---

## 3. `verify` 명령의 실제 실행 결과와 exit code

- **실행 명령**: `cd partners-recruiting && npm run check && npm run harness && npm test && npm run build`
- **종료 코드 (Exit Code)**: `0` (성공)

### `verify` 출력 원문 끝 30줄

```text
 Test Files  117 passed (117)
      Tests  577 passed (577)
   Start at  14:42:30
   Duration  14.41s (transform 9.36s, setup 1.43s, import 85.34s, tests 18.34s, environment 48.17s)

npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

> partner-growth-studio@1.0.0 prebuild
> node scripts/copy-shared.mjs && node scripts/copy-fonts.mjs

✅ Copied productImageManifest.json to partners-recruiting/shared
✅ Copied PretendardVariable.woff2 to client/public/fonts
✅ Copied plus-jakarta-sans-latin-600-normal.woff2 to client/public/fonts

> partner-growth-studio@1.0.0 build
> vite build && esbuild server/_core/index.ts --platform=node --packages=external --bundle --format=esm --outdir=server-dist && node copy-dist.cjs && node scripts/build-jsonld.mjs && node scripts/build-route-heads.mjs && node scripts/check-public-artifacts.mjs

vite v7.3.6 building client environment for production...
transforming...
✓ 2523 modules transformed.
rendering chunks...
computing gzip size...
✓ built in 4.32s

  server-dist\index.js  77.9kb

Done in 15ms
[copy-dist] Mirrored local dist/public to local dist
✅ [build-jsonld] FAQ JSON-LD injected into dist/public/index.html
✅ [build-jsonld] FAQ JSON-LD injected into dist/index.html
✅ [build-route-heads] Built route heads for 10 routes.
check-public-artifacts: OK
```

---

## 4. 미처리 항목

- **없음**: PLAN.md의 모든 할 일 1~5 항목을 100% 완료하였습니다.

---

## 5. 범위 밖이라 안 고친 발견 사항

- **없음**: `owns` 범위 밖 파일 수정 없이 완수하였습니다.
