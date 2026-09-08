---
intent: G1이 R2·Upstash·OAuth 서버를 프로덕션 필수로 만들어 셋 중 하나만 없어도 API 전체가 503이 된다. 관리자 로그인은 Firebase Auth라 OAuth 서버는 레거시이고, R2는 관리자 업로드에만, Upstash는 레이트리밋에만 쓰인다. 필수는 JWT·서비스계정만 남기고 나머지는 기동 시 경고 + 헬스체크 표시 + 기능 단위 fail-loud로 낮춘다
risk: medium
owns:
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/_core/env.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/rateLimit.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/failloud.test.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/app.factory.test.ts
verify: cd "C:/Users/cs376/안티그래비티/코웨이/customer-home" && npm test -- server/failloud.test.ts server/app.factory.test.ts && npm run harness
attempt: 1
prior_failure:
  - none
open:
  - none
---

# G1b — 프로덕션 필수 env 축소 (Vercel 첫 배포용)

## 사실(직접 확인함)
- Vercel `coway-customer` 프로젝트에 등록된 env: Supabase 4종, `OWNER_OPEN_ID`, `FIREBASE_SERVICE_ACCOUNT_JSON`, `JWT_SECRET`, `VITE_FIREBASE_*` 7종. **없음**: `R2_*` 4종, `UPSTASH_*` 2종, `OAUTH_SERVER_URL`, `CRON_SECRET`.
- `server/_core/env.ts:63,73,78` — 위 셋이 없으면 `validateCoreEnv`가 throw → `createApp()`이 모든 `/api/*`에 503.
- 관리자 로그인은 Firebase Auth(`client/src/pages/AdminAuth.tsx`가 `firebaseAuth` 사용). `/api/oauth/callback`(`server/_core/oauth.ts:14`)은 클라이언트에서 `client/src/const.ts`의 상수 외 참조 없음 → 레거시.
- R2 사용처: `routers/adminAssets.ts`, `routers/partnerAdmin.ts`, `_core/imageGeneration.ts`(관리자 업로드·이미지 생성)뿐. `storage.ts`는 이미 프로덕션에서 미설정 시 throw(G3).
- `server/rateLimit.ts:108` — 프로덕션에서 Redis 미설정이면 `assertRateLimit`이 throw → 상담 신청 전부 500.

## 할 일
1. `env.ts` `validateCoreEnv`: 프로덕션 **필수(throw)** 는 `JWT_SECRET`(≥32자)·`FIREBASE_SERVICE_ACCOUNT_JSON`(파싱 가능)만. `R2_*`·`UPSTASH_*`·`OAUTH_SERVER_URL`은 **경고 목록**으로 모아 `console.warn("[ENV WARN] ...")` 한 번 출력(값 미출력). 반환값을 `{ warnings: string[] }`로 바꾸거나 별도 `getEnvWarnings(env)`를 export해 헬스체크가 쓸 수 있게 한다.
2. `rateLimit.ts`: 프로덕션에서 Redis 미설정이면 throw 대신 **인메모리로 동작하되** 인스턴스당 한 번 `captureServerError(new Error("RATE_LIMIT_DEGRADED: UPSTASH not configured"))`를 호출하고 `console.warn`. (헬스체크는 이미 `redis: "missing"`을 보여준다.)
3. `failloud.test.ts` (b) 케이스를 "프로덕션 + Upstash 없음 → reject" 에서 "→ 통과하되 captureServerError가 1회 호출됨"으로 바꾼다(`vi.mock("./_core/monitoring.js")`). `app.factory.test.ts` (b)는 `configError`가 JWT만 언급하면 통과하도록, R2·UPSTASH는 경고 배열에 있는지로 검사.
4. verify 통과.

## 하지 말 것
- `storage.ts`의 프로덕션 throw는 유지(업로드 기능 단위 fail-loud). `app.ts`·`health.ts`는 수정 금지(경고 표시가 필요하면 env.ts export만 추가하고 보고). **200줄 초과 금지**.

## 보고
diff 요약 / 테스트 출력 / 하네스 마지막 6줄 / 프로덕션 필수 env 최종 목록
