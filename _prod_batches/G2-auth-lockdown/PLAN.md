---
intent: 관리자 가입만 하면 즉시 agent 권한이 되고(trpc.ts:51), "admin" 프로시저 96개가 실제로는 agent 등급에 열려 있으며(trpc.ts:101), 소유자 이메일이 하드코딩돼 있고 세션은 1년·폐기 불가다. 승인 게이트를 서버에 실제로 세우고 권한·세션·시크릿을 잠근다
risk: high
owns:
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/_core/trpc.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/_core/roles.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/_core/cookies.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/_core/sdk.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/_core/oauth.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/db/admin.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/routers/*.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/admin.approval.test.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/rbac.tier.test.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/pages/AdminAuth.tsx
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/locales/*.json
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/set-super-admin.mjs
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/scripts/set-super-admin.mjs
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/scripts/harness/*.mjs
verify: cd "C:/Users/cs376/안티그래비티/코웨이/customer-home" && npm run harness && npm test -- server/admin.approval.test.ts server/rbac.tier.test.ts
attempt: 1
prior_failure:
  - none
open:
  - none
---

# G2 — 권한·인증 잠금

## 사실(파일:줄, 직접 확인함)
- `server/_core/trpc.ts:44` `isOwner = ... || email === "eorldjq1019@gmail.com"` — `email_verified` 미검증.
- `trpc.ts:46-52` 신규 사용자 upsert 시 `role: isOwner ? "super_admin" : "agent"` — DB 기본값 `pending`(`server/db/admin.ts:112,128`)을 덮어씀.
- `trpc.ts:100-101` `firebaseAgentProcedure = agentProcedure; firebaseAdminProcedure = agentProcedure;` / `:136` `superAdminProcedure = presidentProcedure`.
- `cookies.ts:45-46` `sameSite: "none"`, `secure: isSecureRequest(req)`. `sdk.ts:157` dev 폴백 시크릿이 `!isProduction`이면 사용. `sdk.ts:271` 쿠키 없으면 `Authorization: Bearer` 세션토큰 수용. `oauth.ts:53,57` 세션 `ONE_YEAR_MS`.
- `server/routers/admin.ts:87` `setUserRole` zod가 이미 `super_admin` 입력을 차단(유지).
- 라우터별 `firebaseAdminProcedure` 사용: adminOps 65, partnerAdmin 31, products 5, adminAssets 3, systemConfigs 3, misc 2, consultationLocks 2.

## 할 일
1. **가입 = 대기(pending)**: `trpc.ts` 신규 사용자 upsert에서 `role`을 넘기지 않아 DB 기본값 `pending`이 적용되게 한다(소유자는 3번 예외). `agentProcedure`는 `role ∈ {agent, manager, president, developer, super_admin}`만 통과, `pending`·`rejected`는 `FORBIDDEN`(메시지 "승인 대기 중입니다"). **pending 허용 목록**: `admin.me`와 가입 직후 프로필 등록 프로시저(`server/routers/admin.ts`에서 이름 확인, 예 `registerProfile`) — 이 둘은 `firebaseAuthedProcedure`로 둔다.
2. **등급 재배정(결정적 절차)**: `firebaseAdminProcedure`를 `managerProcedure`로 정의한다. 그 다음 `client/src/pages/*.tsx`·`client/src/components/admin/**`를 grep해 **모든 `trpc.<router>.<proc>.use`** 호출을 (페이지 → 프로시저) 표로 만들고, 각 페이지의 `App.tsx` `minRole`을 붙인다. 프로시저의 최종 등급 = **그 프로시저를 쓰는 페이지들의 minRole 중 최솟값**(agent 페이지가 쓰면 agent, manager 페이지만 쓰면 manager, 어느 페이지도 안 쓰면 manager). 그 표대로 각 라우터의 프로시저를 `firebaseAgentProcedure`/`firebaseAdminProcedure`(=manager)/`presidentProcedure`로 맞춘다. 표를 보고에 그대로 붙인다(클로드가 재검토).
3. **소유자 판정**: 하드코딩 이메일 삭제. `process.env.OWNER_EMAILS`(콤마 구분, 소문자 비교)를 읽는 헬퍼를 **`server/_core/roles.ts`(신설)** 에 두고, `OWNER_OPEN_ID` 일치 **또는** 이메일 일치 **그리고** Firebase 클레임 `email_verified === true`일 때만 소유자. (`env.ts`는 G1 소유 — 건드리지 않고 보고에 "G1 완료 후 ENV로 이관" 메모.)
4. **최고관리자 분리**: `superAdminProcedure`는 `role === "super_admin"`만. `admin.setUserRole`: `super_admin` 부여는 API로 불가(기존 zod 유지). president는 대상 역할을 `agent|manager|rejected`로만, `president|developer` 부여·해제는 super_admin만. 자기 자신의 역할 변경 금지. 자신보다 높은 등급의 사용자는 변경 불가.
5. **쿠키**: `sameSite: "lax"`, `secure: NODE_ENV==="production" ? true : isSecureRequest(req)`. `oauth.ts` 콜백은 top-level GET 내비게이션이라 lax에서 쿠키가 전송됨 — 흐름을 읽고 확인해 보고.
6. **세션**: `oauth.ts` `ONE_YEAR_MS` → `THIRTY_DAYS_MS`(`shared/const.ts`에 이미 있음, const.ts 수정 불필요). `server/db/admin.ts`의 `User`·`upsertUser` 타입에 `sessionVersion?: number`(기본 1) 추가. 세션 JWT 페이로드에 `sv` 포함, 세션 검증 시 DB `sessionVersion`(없으면 1)과 다르면 UNAUTHORIZED. `admin.forceLogout(userId)` 신설(president 이상, **자신보다 높은 등급은 대상 불가**) → `sessionVersion += 1`.
7. **Bearer 폴백**: 먼저 확인 — Firebase ID 토큰은 어디서 파싱하는가(`requireFirebaseUser`, trpc.ts:34 부근)와 `sdk.ts:266-274`의 Bearer 분기가 **같은 헤더를 공유**하는지. 공유해서 제거 시 Firebase 로그인이 깨지면 **제거하지 말고**, sdk의 Bearer 분기는 "세션 JWT 형식(우리 서명)일 때만" 수용하도록 좁힌다. 공유하지 않으면 제거. 어느 쪽인지 근거와 함께 보고.
8. **시크릿 폴백**: `sdk.ts:157` 폴백은 `process.env.NODE_ENV === "development"`일 때만. `production`·미설정에서는 throw. 테스트(`NODE_ENV==="test"`)는 vitest 설정이나 테스트 파일에서 32자 이상 더미 시크릿을 주입(값은 명백한 더미).
9. **`set-super-admin.mjs`**: 루트 사본 삭제(`scripts/` 것만 남김). 남긴 스크립트는 `--confirm` 플래그와 이메일 인자가 **둘 다** 없으면 사용법만 출력하고 종료. 기본 이메일 하드코딩 제거.
10. **클라이언트 `AdminAuth.tsx`**: `admin.me`가 `pending`이면 "가입이 접수되었습니다. 최고관리자 승인 후 이용할 수 있습니다", `rejected`면 거절 안내. 문구는 8개 `locales/*.json`에 키 추가(기존 admin 네임스페이스 패턴). 로그아웃 버튼 유지.
11. **테스트**: `admin.approval.test.ts` 확장 — pending 사용자가 `agentProcedure` 호출 시 FORBIDDEN, 승인 후 통과. 신규 `rbac.tier.test.ts` — agent가 manager 프로시저 호출 FORBIDDEN, manager 통과; president가 `setUserRole(target,"president")` FORBIDDEN; sessionVersion 불일치 UNAUTHORIZED; `OWNER_EMAILS` 일치 + `email_verified:false` → 소유자 아님. 하네스 2계층 "4-Tier Stealth RBAC" 게이트(`scripts/harness/*.mjs`)가 새 정책과 어긋나면 **게이트 기대값을 새 정책으로 갱신**하고 사유를 보고(게이트를 약화시키는 방향은 금지).

## 하지 말 것
- `env.ts`·`index.ts`·`app.ts`(G1), `storage.ts`·`rateLimit.ts`·`firestore.ts`·`catalog.ts`(G3) 수정 금지. `routers/consultations.ts`·`routers/products.ts`는 **프로시저 등급 줄만** 바꾼다(다른 로직 금지, G3가 이어서 수정).
- 시크릿 값·서비스계정 내용 로그 출력 금지. 기존 `agent` 이상 사용자를 잠그는 마이그레이션 금지.
- **파일 200줄 초과 금지**(코빌 규정). trpc.ts가 넘치면 역할 판정·소유자 판정을 `roles.ts`로 분리.

## 보고
프로시저 등급 표(라우터.프로시저 → 이전 → 이후 → 근거 페이지·minRole) / diff 요약 / 하네스 마지막 6줄 / 두 테스트 출력 / Bearer 공유 여부 확인 결과 / lax 콜백 확인 결과
