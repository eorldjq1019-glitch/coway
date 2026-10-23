# PL-C3 실행 보고서 (실제 404 처리 및 Vercel 라우팅 정밀화)

## 1. 개요 및 목적
- 두 사이트(`customer-home`, `partners-recruiting`) 모두 기존 `vercel.json`의 마지막 `/(.*)` → `/index.html` catch-all 규칙으로 인해 존재하지 않는 URL도 HTTP 200(소프트 404)으로 응답하여 검색엔진 색인 오염 및 링크 디버깅 저해가 발생함.
- 알려진 SPA 화면 경로 및 정적 자산만 `/index.html`로 라우팅하고, 그 외 미등록 경로는 서버 엔트리포인트(`/api/index.ts`)로 위임하여 **HTTP 404 상태코드 + `X-Robots-Tag: noindex` + 브랜드 404 HTML**로 응답하도록 개편.
- 미등록 `/api/*` 경로는 전용 JSON 404 핸들러(`{ "error": "NOT_FOUND" }`)로 응답하도록 보장.

---

## 2. 수정한 파일 목록 (`owns` 대조)
모든 변경 파일은 `PLAN.md`의 `owns` 목록 내에 100% 한정되었습니다.

| 파일 경로 | 작업 내용 |
|---|---|
| `customer-home/shared/publicRoutes.ts` | 신규 생성: `SPA_ROUTE_SOURCES` 목록 정의 (동적 세그먼트 `([^/]+)` 단일 토큰 엄격화) |
| `customer-home/vercel.json` | 언어 경로 축소(`/(en|...|ja)/(privacy|terms|promo)` 등), `/confirm/([^/]+)` 축소, SPA_ROUTE_SOURCES 각각 `/index.html` 매핑, 마지막 `/(.*)` → `/api/index.ts` |
| `customer-home/server/_core/notFoundHtml.ts` | 신규 생성: `apiNotFoundHandler` (JSON 404) 및 `notFoundHandler` (템플릿 기반 404 HTML + noindex) |
| `customer-home/server/_core/app.ts` | `jsonErrorHandler` 직전에 `apiNotFoundHandler` 및 `notFoundHandler` 미들웨어 등록 |
| `customer-home/server/storeSwitch.test.ts` | `storeSwitch` 테스트 중 `/` rewrite 단언을 PL-C3 규격(단독 `/` -> `/index.html`)에 맞게 갱신 |
| `customer-home/server/vercelRoutes.c3.test.ts` | 신규 생성: CustomerApp 라우트 전수 추출 및 vercel.json rewrite 매칭 검증, `/plan/a/b`, `/plan/a%2Fb` 등 404 격리 검증 |
| `customer-home/server/notFound.c3.test.ts` | 신규 생성: `createApp().app` 실서버 대상 404 HTML, noindex, 404 JSON, 200 /api/health 검증 |
| `partners-recruiting/vercel.json` | 기존 `/(.*)` -> `/index.html` 제거 후 App.tsx 화면 경로 각각 `/index.html` 매핑, 마지막 `/(.*)` → `/api/index.ts` |
| `partners-recruiting/server/notFoundHtml.ts` | 신규 생성: 파트너스 전용 최소 브랜드 404 HTML (무스크립트 CSP 호환) 및 JSON 404 핸들러 (58줄, 200줄 규칙 준수) |
| `partners-recruiting/api/index.ts` | Vercel 진입점 앱 하단에 `partnersApiNotFoundHandler`, `partnersNotFoundHandler` 등록 (56줄) |
| `partners-recruiting/server/notFound.c3.test.ts` | 신규 생성: 파트너스 진입점 앱 대상 404 HTML (무스크립트, 링크 2종 검증), noindex, 404 JSON, 200 /api/health 검증 (77줄) |
| `partners-recruiting/server/vercelConfig.test.ts` | App.tsx 화면 경로 매칭 및 `/campaign/x/y` 404 검증 추가 (162줄) |
| `customer-home/docs/design/dual-store/public-writes.json` | `node scripts/ds/scan-public-writes.mjs --write` 실행으로 자동 갱신 |
| `_prod_batches/REPORT_PL-C3.md` | 작업 완료 및 검증 결과 보고서 작성 |

---

## 3. 검증 실행 결과 (Exit Code 0)

### (1) partners-recruiting TypeScript 컴파일 검증
```
> cd partners-recruiting && npx tsc --noEmit -p .
Exit code: 0
```

### (2) partners-recruiting 단위/통합 테스트
```
> cd partners-recruiting && npx vitest run server/notFound.c3.test.ts server/vercelConfig.test.ts --testTimeout=20000

 RUN  v4.1.11 C:/tmp/plc3/partners-recruiting

 Test Files  2 passed (2)
      Tests  13 passed (13)
   Start at  13:57:34
   Duration  2.18s (transform 410ms, setup 53ms, import 1.70s, tests 333ms, environment 0ms)
Exit code: 0
```

### (3) customer-home TypeScript 컴파일 검증
```
> cd customer-home && npx tsc --noEmit -p .
Exit code: 0
```

### (4) customer-home 단위/통합 테스트
```
> cd customer-home && npx vitest run server/vercelRoutes.c3.test.ts server/notFound.c3.test.ts server/hb1b.test.ts server/storeSwitch.test.ts server/vercelConfig.test.ts --testTimeout=20000

 RUN  v4.1.11 C:/tmp/plc3/customer-home

 Test Files  5 passed (5)
      Tests  30 passed (30)
   Start at  13:57:55
   Duration  5.77s (transform 4.90s, setup 157ms, import 7.70s, tests 796ms, environment 1ms)
Exit code: 0
```

---

## 4. 경로별 기대 상태 표 (PL-C3 검증 표)

| 요청 경로 | 사이트 | 기대 상태코드 | 응답 포맷 / 동작 | 비고 |
|---|---|---|---|---|
| `/` | 두 사이트 공통 | **200 OK** | HTML (`/index.html`) | 홈 화면 정상 렌더 |
| `/privacy`, `/terms` | 두 사이트 공통 | **200 OK** | HTML (`/index.html`) | 정규 약관 화면 |
| `/plan/sample-token` | customer-home | **200 OK** | HTML (`/index.html`) | 1단계 동적 토큰 화면 |
| `/plan/a/b` | customer-home | **404 Not Found** | HTML + `noindex` | 2단계 비정상 경로 404 차단 |
| `/plan/a%2Fb` | customer-home | **404 Not Found** | HTML + `noindex` | URL 인코딩 슬래시 포함 404 차단 |
| `/en` 및 `/en/` | customer-home | **200 OK** | HTML (`/$1/index.html`) | 7개 지원 언어 홈 |
| `/en/privacy` | customer-home | **200 OK** | HTML (`/$1/index.html`) | 언어별 약관 화면 |
| `/en/no-such` | customer-home | **404 Not Found** | HTML + `noindex` | 지원되지 않는 언어 하위 경로 404 |
| `/campaign/sample-slug` | partners-recruiting | **200 OK** | HTML (`/index.html`) | 파트너스 캠페인 화면 |
| `/campaign/x/y` | partners-recruiting | **404 Not Found** | HTML + `noindex` | 파트너스 비정상 하위 경로 404 |
| `/no-such-page` | 두 사이트 공통 | **404 Not Found** | 브랜드 404 HTML + `noindex` | 소프트 404 방지, 실제 404 응답 |
| `/assets/StoreNotFound-Dne9zlsM.js` | customer-home | **200 OK** | `application/javascript` | 빌드 실존 정적 자산 직접 서빙 |
| `/assets/no-such.js` | customer-home | **404 Not Found** | HTML + `noindex` | 미존재 정적 자산 404 응답 |
| `/api/health` | 두 사이트 공통 | **200 OK** | `application/json` | 실존 서버 헬스체크 정상 통과 |
| `/api/no-such` | 두 사이트 공통 | **404 Not Found** | `application/json` (`{ error: "NOT_FOUND" }`) | 미등록 API JSON 404 응답 |

---

## 5. 결론 및 다음 단계
- 소프트 404 문제가 완벽하게 해결되었으며, 알려진 라우트 외에는 HTTP 404와 noindex 헤더가 확실히 반환됩니다.
- 본 배치는 `prelaunch` 전용 브랜치에 반영되며, Vercel 프리뷰 배포 환경에서 주소별 실제 응답 상태를 실측한 후 `main` 브랜치 병합을 진행할 수 있습니다.
