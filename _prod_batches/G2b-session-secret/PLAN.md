---
intent: 세션 쿠키가 sameSite none·1년 만료·폐기 불가이고, dev 폴백 시크릿이 NODE_ENV 미설정 배포에서 살아남으며, 세션 토큰을 Bearer 헤더로도 받고, set-super-admin 스크립트가 확인 없이 권한을 부여한다. 세션·시크릿을 잠그고 승인 대기 화면을 붙인다 (G2 후반부)
risk: high
owns:
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/_core/cookies.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/_core/sdk.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/_core/oauth.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/_core/trpc.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/session.version.test.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/auth.logout.test.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/pages/AdminAuth.tsx
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/locales/*.json
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/set-super-admin.mjs
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/scripts/set-super-admin.mjs
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/vitest.config.ts
verify: cd "C:/Users/cs376/안티그래비티/코웨이/customer-home" && npm run harness && npm test -- server/session.version.test.ts server/auth.logout.test.ts
attempt: 1
prior_failure:
  - none
open:
  - none
---

# G2b — 세션·시크릿 잠금 + 승인 대기 화면

> **실행 순서: G2a 완료 후**(`sessionVersion` 필드·`bumpSessionVersion`이 G2a에서 생긴다). 시작 전 `grep -n sessionVersion server/db/admin.ts`로 확인해 보고. **시간 규칙**: 하네스는 마지막에 한 번만.

## 사실(파일:줄, 직접 확인함)
- `server/_core/cookies.ts:45-46` `sameSite: "none"`, `secure: isSecureRequest(req)`.
- `server/_core/sdk.ts:157` `secret = ENV.cookieSecret || (ENV.isProduction ? "" : "dev-insecure-…-32chars")` — NODE_ENV 미설정이면 공개된 키로 서명. `sdk.ts:266-274` 쿠키 없으면 `Authorization: Bearer`를 세션 토큰으로 수용. `sdk.ts:188` 기본 만료 `THIRTY_DAYS_MS`, `oauth.ts:53,57`은 `ONE_YEAR_MS`.
- `set-super-admin.mjs`(루트, `scripts/`에 동일 사본): 인자 없으면 `admin@cobil.kr`에 super_admin 클레임 부여.

## 할 일
1. **쿠키**: `sameSite: "lax"`, `secure: process.env.NODE_ENV === "production" ? true : isSecureRequest(req)`. `oauth.ts` 콜백은 top-level GET 내비게이션이라 lax에서 쿠키 전송됨 — 흐름을 읽고 확인 결과 보고.
2. **세션 만료**: `oauth.ts`의 `ONE_YEAR_MS` 두 곳 → `THIRTY_DAYS_MS`(`shared/const.ts`에 이미 있음).
3. **세션 버전**: 세션 JWT 발급 시 페이로드에 `sv: user.sessionVersion ?? 1` 포함(`sdk.ts` 발급 함수). 세션 검증 경로(`sdk.ts` `authenticateRequest` 및 `trpc.ts`의 `requireUser`가 사용자 문서를 읽는 지점)에서 토큰의 `sv`가 DB `sessionVersion ?? 1`과 다르면 UNAUTHORIZED. `sv`가 없는 기존 토큰은 **1로 간주**(기존 로그인 사용자를 한꺼번에 튕기지 않는다).
4. **Bearer 폴백**: 먼저 `requireFirebaseUser`(trpc.ts:34 부근)가 Firebase ID 토큰을 어느 헤더에서 읽는지와 `sdk.ts:266-274`가 같은 `Authorization` 헤더를 읽는지 확인. 같은 헤더를 공유하면 sdk의 Bearer 분기는 **우리 세션 JWT로 검증 성공한 경우에만** 세션으로 인정하고 실패 시 조용히 무시(Firebase 경로로 넘김)하도록 좁힌다. 공유하지 않으면 제거. 근거와 함께 보고.
5. **시크릿 폴백**: `sdk.ts:157` 폴백은 `process.env.NODE_ENV === "development"`일 때만. `production`·미설정이면 `throw new Error("JWT_SECRET is required")`. 테스트는 `vitest.config.ts` `test.env`에 32자 이상의 명백한 더미(`test-only-secret-…`)를 넣어 통과시킨다.
6. **`set-super-admin.mjs`**: 루트 사본 삭제(`scripts/` 것만 유지). 남긴 스크립트는 `--confirm`과 이메일 인자가 둘 다 없으면 사용법만 출력하고 exit 1. 기본 이메일 하드코딩 제거.
7. **클라이언트 `AdminAuth.tsx`**: `admin.me`의 role이 `pending`이면 "가입이 접수되었습니다. 최고관리자 승인 후 이용할 수 있습니다", `rejected`면 "가입이 거절되었습니다. 관리자에게 문의하세요" 화면 + 로그아웃 버튼. 문구는 8개 `locales/*.json`에 `admin.auth.pending.*` 키로(하네스 i18n 게이트 통과 필수).
8. **테스트 `server/session.version.test.ts`**: `sv` 불일치 → UNAUTHORIZED, `sv` 없음 → 통과(1로 간주), 쿠키 옵션이 production에서 `secure:true`·`sameSite:"lax"`. 기존 `server/auth.logout.test.ts`가 깨지면 새 정책에 맞게 갱신.

## 하지 말 것
- `roles.ts`·`db/admin.ts`·`routers/**`(G2a 완료분) 로직 변경 금지 — import만. `env.ts`(G1) 수정 금지.
- 시크릿 값 로그 출력 금지. **파일 200줄 초과 금지**(코빌 규정). sdk.ts가 이미 353줄이라 **손대는 김에 세션 발급·검증 부분을 `session.ts`로 분리**해 sdk.ts를 200줄 이하로 만든다(동작 불변).

## 보고
diff 요약(파일별 줄 수, sdk.ts 분리 결과) / Bearer 공유 여부·lax 확인 / 하네스 마지막 6줄 / 테스트 출력
