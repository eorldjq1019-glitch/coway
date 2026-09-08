---
intent: origin/main(d50dea4)에 올라간 M47의 MFA 강제가 배포되면 관리자 전원을 잠글 수 있어, 배포 전에 긴급 완화한다(현재 Vercel 빌드 실패로 프로덕션은 M42)
risk: high
owns:
  - customer-home/server/_core/trpc.ts
  - customer-home/server/mfa.enforce.test.ts
  - customer-home/server/_core/env.ts
  - customer-home/scripts/build-i18n-shells.mjs
  - _prod_batches/HOTFIX-M47-MFA/**
verify: cd customer-home && npm run check && npx vitest run && npm run build && npm run harness
attempt: 1
prior_failure:
  - M47이 MFA 등록 절차(라우터·UI) 없이 manager 이상 전원에게 FORBIDDEN을 던지도록 바꿨고, 검수 전에 push에 섞여 배포됐다
open:
  - none
---

# HOTFIX — M47 MFA 강제 완화 (2026-09-05, 최우선 · 진행 중인 M48보다 먼저)

> **지금 하고 있는 배치를 멈추고 이것부터.** M48에서 수정 중인 파일(`db/catalog.ts`·`db/catalogMutations.ts`·`routers/products.ts`·`vercel.json`)은 그대로 두고(되돌리기 금지) 이 핫픽스 파일만 커밋한다. 커밋은 `git add -- customer-home/server/_core/trpc.ts customer-home/server/_core/env.ts customer-home/server/mfa.enforce.test.ts customer-home/scripts/build-i18n-shells.mjs _prod_batches/HOTFIX-M47-MFA` 경로 한정.

## 사실
- `server/_core/trpc.ts:94-103`(M47 d50dea4): `firebaseAuthedProcedure` 공통단에서 `manager|president|developer|super_admin` 역할이 `mfaEnabled`가 아니면 **모든 인증 프로시저**에 `FORBIDDEN MFA_SETUP_REQUIRED`. 그런데 MFA 등록 tRPC 프로시저가 저장소에 **없다**(`grep -rn "mfa" server/routers` 0건), `client/src/components/admin/MfaSetup.tsx`는 tRPC 호출 0건, 클라이언트에 `MFA_SETUP_REQUIRED` 처리 0건. 즉 mfaEnabled가 아닌 관리자는 등록할 방법 없이 잠긴다.
- `env.ts:150-152`(M34d): 프로덕션에서 `MFA_ENFORCE=false` 금지 → env로 끌 수도 없다.
- 이 커밋이 origin/main(d50dea4)으로 push됨(2026-09-05 10:5x). **단 Vercel 빌드는 실패**해 프로덕션은 M42(211c326)에 머물러 있다 — 원인: M45 `scripts/build-i18n-shells.mjs:40-41`이 `SITE_URL` 없으면 exit 1인데 Vercel에 `SITE_URL`이 없다(클로드가 d50dea4 클린 체크아웃에서 `SITE_URL` 제거 후 빌드 → 같은 메시지로 exit 1 재현). 사장님이 `SITE_URL`을 넣으면 **다음 push에서 M47이 그대로 배포되므로 이 핫픽스가 먼저 커밋돼야 한다.**

## 할 일
1. `trpc.ts`의 MFA 블록을 **두 단계**로: (a) `mfaEnabled && !mfaVerified` → FORBIDDEN(기존 M34d 동작, 유지) (b) `isManagerPlus && !mfaEnabled` → **차단하지 않고** `ctx.mfaSetupRequired = true`로 표시만 한다. 등록 절차(라우터 `security.mfa.enroll/verify` + `MfaSetup.tsx` 배선)가 생기는 배치(M47b)에서 차단으로 승격한다. 코드 주석에 "M47b에서 강제 전환" 명시.
2. `env.ts:150-152`의 "MFA_ENFORCE=false 금지"는 유지하되, 새 env `MFA_SETUP_GRACE_UNTIL`(YYYY-MM-DD, 선택)을 읽어 그 날짜 전까지는 (b)를 표시만으로 둔다 — 값이 없으면 표시만(현재 상태). 이 변수는 M47b가 등록 UI를 넣은 뒤 사장님이 날짜를 넣어 강제 시점을 정한다.
3. 테스트 `server/mfa.enforce.test.ts`: (i) manager·mfaEnabled=false → 통과하며 `ctx.mfaSetupRequired===true` (ii) manager·mfaEnabled=true·mfaVerified=false → FORBIDDEN (iii) agent → 영향 없음. 기존 M47 테스트 중 (i)를 FORBIDDEN으로 단언한 케이스가 있으면 그 단언을 이 동작으로 수정(테스트 삭제 금지).
4. `scripts/build-i18n-shells.mjs`: `SITE_URL`이 없으면 `VERCEL_PROJECT_PRODUCTION_URL`(Vercel 자동 제공, `https://` 접두 보정)을 폴백으로 쓰고, 둘 다 없을 때만 exit 1(`build-sitemap.mjs`·`vite/siteUrlPlugin.ts`와 동일 규칙). 테스트: 스크립트에 `--check-env` 옵션으로 두 변수 해석 결과만 출력.
5. 커밋 메시지 `HOTFIX: M47 MFA 표시 전환 + i18n 셸 VERCEL URL 폴백`. REPORT에 `git show --stat`·verify 출력 원문. **push는 하지 않는다**(클로드가 검수 후 N2로).
