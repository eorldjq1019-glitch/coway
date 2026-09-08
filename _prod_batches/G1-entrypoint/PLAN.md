---
intent: Vercel 서버리스 진입점(api/index.ts)이 로컬 서버(server/_core/index.ts)와 다른 앱이어서 OAuth·스토리지 프록시·예약 게시·request-id·trust proxy·환경변수 검증이 배포본에서 전부 빠진다. 앱 구성을 한 팩토리로 통일하고, 설정 누락은 조용히 넘어가지 않고 503으로 드러나게 한다
risk: high
owns:
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/api/index.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/_core/app.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/_core/health.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/_core/index.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/_core/env.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/app.factory.test.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/.env.example
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/vercel.json
verify: cd "C:/Users/cs376/안티그래비티/코웨이/customer-home" && npm run harness && npm test -- server/app.factory.test.ts
attempt: 1
prior_failure:
  - none
open:
  - none
---

# G1 — 배포 진입점·환경 검증 통일

## 배경(왜)
`api/index.ts`(26줄)는 tRPC와 `/api/health`만 마운트한다. `server/_core/index.ts`에만 있는 것: `validateCoreEnv()`, `trust proxy`, x-request-id 미들웨어, `registerStorageProxy`, `registerOAuthRoutes`, `/api/scheduled/publishScene`. 그래서 Vercel 배포본은 로그인 콜백 404, 스토리지 프록시 404, 예약 게시 콜백 404이고, JWT_SECRET이 없어도 기동한다. 두 파일이 각자 라우트를 나열하는 구조가 원인이다.

## 할 일
1. **`server/_core/app.ts` 신설 — `createApp(opts?: { env?: NodeJS.ProcessEnv }): { app: Express; configError: string | null }`**
   - `server/_core/index.ts`의 `startServer()` 안 `express()` 생성 ~ tRPC 마운트까지(`trust proxy`, json/urlencoded 50mb, x-request-id 미들웨어, `registerStorageProxy`, `registerOAuthRoutes`, `/api/scheduled/publishScene`, `/api/trpc`)를 **그대로 옮긴다**. 핸들러 내부 로직 변경 금지, 위치만 이동. 상대 import는 반드시 `.js` 확장자(하네스 게이트 6).
   - 순서가 중요하다: ① `validateCoreEnv(opts.env ?? process.env)`를 `try/catch` → `configError`(문자열 또는 null) ② **`/api/health` 라우트를 먼저 등록** ③ 그 다음 `configError`가 있으면 `/api/*` 나머지 전부에 `503 { error: "CONFIG", message }`를 응답하는 미들웨어 ④ 나머지 라우트. 이유: 헬스체크는 설정 오류 상태에서도 `checks.config: "fail"`을 상세로 보여야 한다.
2. **`server/_core/health.ts` 신설 — `buildHealthHandler(configError)`**: 응답 `{ ok, service: "rental-home-experience", timestamp, checks: { config: "ok"|"fail", firestore: "ok"|"fail"|"timeout", r2: "configured"|"missing", redis: "configured"|"missing" } }`. firestore는 `firestore.collection("systemConfigs").limit(1).get()`을 2초 `Promise.race` 타임아웃으로(컬렉션이 비어 있어도 ok). r2/redis는 env 존재 여부만. **상태코드: 프로덕션(`NODE_ENV==="production"`)에서 config fail 또는 firestore fail/timeout이면 503, 그 외 200. 개발에서는 항상 200**(상세는 그대로 노출).
3. **`server/_core/index.ts`**: `startServer()`는 `createApp()`을 부르고 `setupVite/serveStatic`·포트 탐색·`listen`만 남긴다. 상단 `unhandledRejection`/`uncaughtException` 핸들러는 `console.warn` 대신 `captureServerError(err, { source: "global" })`(`./monitoring.js`)를 호출하고 기존처럼 프로세스를 유지한다.
4. **`api/index.ts`**: `import { createApp } from "../server/_core/app.js"; export default createApp().app;` 서버리스에서 `setupVite`·`serveStatic`·`listen` 호출 금지.
5. **`vercel.json`**: `registerStorageProxy`가 등록하는 실제 경로 접두(파일을 읽어 확인, 예: `/manus-storage/(.*)` 또는 `/api/storage/(.*)`)가 `/api/(.*)` rewrite에 안 걸리면, 그 접두를 `/api/index.ts`로 보내는 rewrite를 **`/api/(.*)` 바로 뒤에 한 줄** 추가한다. 다른 rewrite·설정은 건드리지 않는다.
6. **`server/_core/env.ts`**: `validateCoreEnv(env: NodeJS.ProcessEnv = process.env)`로 시그니처 변경(호출부 호환). 검사는 `ENV` 싱글톤이 아니라 인자 `env`를 읽는다(테스트에서 주입 가능). 프로덕션 분기(`env.NODE_ENV==="production"`)에서 **오류를 배열에 모아 마지막에 한 번 throw**(메시지: 줄바꿈으로 항목 나열):
   - JWT_SECRET ≥ 32자 / FIREBASE_SERVICE_ACCOUNT_JSON 존재 + `JSON.parse` 성공 + `client_email`·`private_key` 문자열 / `R2_ACCOUNT_ID`·`R2_ACCESS_KEY_ID`·`R2_SECRET_ACCESS_KEY`·`R2_PUBLIC_URL` / `UPSTASH_REDIS_REST_URL`·`UPSTASH_REDIS_REST_TOKEN` / `OAUTH_SERVER_URL`.
   - 개발 분기는 기존처럼 경고만. 메시지에 **값은 절대 포함하지 않는다**(키 이름과 사유만).
7. **`.env.example`**: env.ts와 클라이언트 `import.meta.env.VITE_*`가 읽는 키 전부 나열(누락분: `OAUTH_SERVER_URL`, `VITE_APP_ID`, `OWNER_OPEN_ID`, `OWNER_EMAILS`, `BUILT_IN_FORGE_API_URL`, `BUILT_IN_FORGE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN/STORAGE_BUCKET/MESSAGING_SENDER_ID/APP_ID/MEASUREMENT_ID`). 값은 비우고 한 줄 주석으로 용도·"프로덕션 필수/선택". 실제 값 금지.
8. **테스트 `server/app.factory.test.ts`**(vitest, 기존 `server/*.test.ts` 처럼 `vi.mock`으로 `./_core/firestore.js` 등 외부 의존 모킹):
   - (a) `createApp({ env: <정상 프로덕션 env 가짜> })`의 `configError === null`이고 라우터 스택에 `/api/health`, `/api/trpc`, OAuth 콜백 경로(`registerOAuthRoutes` 실제 경로), 스토리지 프록시 경로, `/api/scheduled/publishScene`이 있다.
   - (b) `createApp({ env: { NODE_ENV: "production" } })`의 `configError`가 문자열이고 JWT_SECRET·R2·UPSTASH 항목을 모두 언급한다. `app.listen(0)`(OS가 빈 포트 배정) 후 `GET /api/health` → 503, `checks.config === "fail"`; `afterAll`에서 `server.close()`. `supertest`가 devDependencies에 있으면 그것을 써도 된다(없으면 설치하지 말고 listen(0) 방식).

## 하지 말 것
- 라우트 핸들러 내부 로직·응답 스키마 변경. `vite.ts`·`monitoring.ts`·`storage.ts`·`rateLimit.ts`·`firestore.ts`·`trpc.ts`는 다른 묶음 소유 — 수정 금지.
- `.env`·`.env.local` 열기/수정 금지. 로그·에러 메시지에 시크릿 값 출력 금지.
- **파일 200줄 초과 금지**(코빌 규정). app.ts가 넘치면 라우트 등록을 `routes.ts`로 더 분리.

## 보고
변경 파일 diff 요약 / `npm run harness` 마지막 6줄 / 신규 테스트 출력 / `.env.example` 추가 키 목록 / vercel.json에 추가한 rewrite(있으면)
