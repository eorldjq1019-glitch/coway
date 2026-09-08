---
intent: 관리자 가입만 하면 즉시 agent 권한이 되고(trpc.ts:51), "admin" 프로시저 96개가 실제로는 agent 등급에 열려 있으며(trpc.ts:101), 소유자 이메일이 하드코딩돼 있다. 승인 게이트를 서버에 세우고 프로시저 등급을 페이지 권한 기준으로 재배정한다 (G2 전반부)
risk: high
owns:
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/_core/trpc.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/_core/roles.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/db/admin.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/routers/*.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/admin.approval.test.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/rbac.tier.test.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/scripts/harness/02-business-guard.mjs
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/scripts/harness/03-e2e-simulator.mjs
verify: cd "C:/Users/cs376/안티그래비티/코웨이/customer-home" && npm run harness && npm test -- server/admin.approval.test.ts server/rbac.tier.test.ts
attempt: 2
prior_failure:
  - 1차(G2 통합본)는 시작하자마자 baseline 하네스를 백그라운드로 돌리고 기다리다 5분 타임아웃으로 죽었다(변경 0). 하네스는 마지막에 한 번만, 중간엔 대상 테스트 파일만 실행할 것. 범위도 커서 G2a/G2b로 나눔
open:
  - none
---

# G2a — 권한 재배정 + 승인 게이트

> **시간 규칙**: 시작 시 하네스·전체 테스트를 돌리지 않는다. 구현 → `npm test -- <대상 파일>` → 마지막에 `npm run harness` 한 번. 5분 안에 끝내야 하므로 보고는 간결하게.

## 사실(파일:줄, 직접 확인함)
- `server/_core/trpc.ts:44` `isOwner = ... || email === "eorldjq1019@gmail.com"` — `email_verified` 미검증.
- `trpc.ts:46-52` 신규 사용자 upsert에 `role: isOwner ? "super_admin" : "agent"` — DB 기본값 `pending`(`server/db/admin.ts:112,128`)을 덮어씀.
- `trpc.ts:100-101` `firebaseAgentProcedure = agentProcedure; firebaseAdminProcedure = agentProcedure;` / `:136` `superAdminProcedure = presidentProcedure`.
- `server/routers/admin.ts:87` `setUserRole` zod가 `super_admin` 입력을 이미 차단(유지).
- `firebaseAdminProcedure` 사용: adminOps 65, partnerAdmin 31, products 5, adminAssets 3, systemConfigs 3, misc 2, consultationLocks 2. 클라이언트 `App.tsx`의 `minRole`: agent = AdminDashboard·AdminCustomers·AdminCallCenter·AdminPlannerMbo·AdminPartnerLeads·AdminReferralPerformance, president = AdminUserApproval·AdminPartnerFrontend·AdminPartnerSiteSettings, developer = AdminAuditLog·AdminDeveloperConsole, 나머지 manager.

## 할 일
1. **가입 = 대기(pending)**: 신규 사용자 upsert에서 `role`을 넘기지 않아 DB 기본값 `pending`이 적용되게(소유자는 3번 예외). `agentProcedure`는 `role ∈ {agent, manager, president, developer, super_admin}`만 통과, `pending`·`rejected`는 `FORBIDDEN`("승인 대기 중입니다"). **pending 허용**: `admin.me`와 가입 직후 프로필 등록 프로시저(`routers/admin.ts`에서 이름 확인)는 `firebaseAuthedProcedure`로.
2. **등급 재배정(결정적 절차)**: `firebaseAdminProcedure`를 `managerProcedure`로 정의. `client/src/pages/*.tsx`와 `client/src/components/admin/**`에서 `trpc.<router>.<proc>.use` 호출 전부를 grep해 (페이지 → 프로시저) 표를 만들고 페이지의 `minRole`을 붙인다. **프로시저 최종 등급 = 그 프로시저를 쓰는 페이지들의 minRole 최솟값**(agent 페이지가 쓰면 agent; manager 페이지만 쓰면 manager; 아무 페이지도 안 쓰면 manager; president/developer 페이지만 쓰면 그 등급). 컴포넌트(`components/admin/**`)가 쓰는 프로시저는 그 컴포넌트를 import하는 페이지의 minRole을 따른다. 표대로 라우터의 프로시저 종류를 `firebaseAgentProcedure`/`firebaseAdminProcedure`(=manager)/`presidentProcedure`/`developerProcedure`로 맞춘다. **표를 보고에 그대로 붙인다.**
3. **소유자 판정**: 하드코딩 이메일 삭제. `server/_core/roles.ts` 신설 — `isOwnerClaims(claims, openId): boolean` = (`process.env.OWNER_OPEN_ID`와 openId 일치 **또는** `process.env.OWNER_EMAILS`(콤마, 소문자) 중 이메일 일치) **그리고** `claims.email_verified === true`. `trpc.ts`는 이 헬퍼만 쓴다(`env.ts`는 건드리지 않음 — G1 완료 상태이나 소유 밖).
4. **최고관리자 분리**: `superAdminProcedure`는 `role === "super_admin"`만. `admin.setUserRole`: president는 대상 역할을 `agent|manager|rejected`로만, `president|developer`는 super_admin만. 자기 자신 변경 금지. 자신보다 높은 등급의 사용자 변경 금지. `admin.forceLogout(userId)` 신설(president 이상, 자신보다 높은 등급 대상 불가) → `server/db/admin.ts`의 `User`에 `sessionVersion?: number`(기본 1) 추가하고 `bumpSessionVersion(userId)` 헬퍼로 +1. (세션 검증 쪽 반영은 G2b.)
5. **테스트**: `admin.approval.test.ts` 확장 — pending이 `agentProcedure` 호출 시 FORBIDDEN, 승인 후 통과, pending의 `admin.me` 허용. 신규 `rbac.tier.test.ts` — agent가 `firebaseAdminProcedure` 호출 FORBIDDEN, manager 통과; president가 `setUserRole(target,"president")` FORBIDDEN; `isOwnerClaims`가 이메일 일치 + `email_verified:false` → false. 하네스 2계층 "4-Tier Stealth RBAC"·3계층 E2E가 새 정책과 어긋나면 **기대값을 새 정책으로 갱신**(약화 금지)하고 사유 보고.

## 하지 말 것
- `cookies.ts`·`sdk.ts`·`oauth.ts`·클라이언트·locales·`set-super-admin.mjs`(G2b), `env.ts`·`app.ts`·`index.ts`(G1), `storage.ts`·`rateLimit.ts`·`firestore.ts`·`catalog.ts`(G3) 수정 금지. `routers/consultations.ts`·`products.ts`는 프로시저 등급 줄만.
- 기존 `agent` 이상 사용자 문서를 바꾸는 마이그레이션 금지. 시크릿·이메일 값 로그 출력 금지.
- **파일 200줄 초과 금지**(코빌 규정). trpc.ts가 넘치면 판정 로직을 `roles.ts`로.

## 보고
프로시저 등급 표 / diff 요약(파일별 줄 수) / 하네스 마지막 6줄 / 두 테스트 출력
