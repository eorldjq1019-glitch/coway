# FIX2-B Implementation & Verification Report

## 1. Summary of Changes
- **`securityMfa.ts`**:
  - `enroll.confirm` rejects requests where `mfa.enabled === true` ("이미 MFA가 활성화된 계정입니다. 재등록은 enroll.start 경로를 사용하세요.").
  - Replay protection in `enroll.confirm` and `challenge.verify` uses `checkDelta(token, secret)` and enforces `delta.counter > mfa.lastTotpCounter`.
- **`_core/mfa.ts`**:
  - Exported `checkDelta` returning `{ valid, delta, counter }`.
  - Removed fallback string `"default-sensitive-envelope-mfa-backup-key"` (throws error if key missing).
- **`_core/env.ts`**:
  - Fail-fast enforcement: throws hard failure if `env.NODE_ENV === "test" && !env.VITEST`.
- **`_core/sdk.ts` & `_core/trpc.ts`**:
  - Extracted and exported `validateSessionLiveness(session, user)` in `sdk.ts`.
  - MFA gate in `trpc.ts` invokes `validateSessionLiveness` to verify session version match and liveness (`isSessionValid(sid)`).
  - Enforced `MFA_VERIFIED_MAX_AGE_MS` (12 hours) maximum age for MFA verified session.
- **`routers/misc.ts`**:
  - `auth.me` computes `mfaSetupRequired = Boolean(isManagerPlus && !mfaEnabled)`.
- **`MfaSetup.test.tsx`**:
  - Tested component user interaction via input & form submit triggering `confirmMutation.mutate({ token })` without directly calling helpers.
- **`AdminAuth.test.tsx`**:
  - Added `(globalThis as any).React = React;` and verified `mfaSetupRequired: true` correctly branches to `MfaSetup`.
- **`mfa.router.test.ts` & `mfa.enforce.test.ts`**:
  - Added tests for: enabled account `enroll.confirm` rejection, previous TOTP window token replay rejection, revoked `sid` session -> MFA unauthorized, 12h+ expired `mfaVerifiedAt` -> challenge required, and `auth.me.mfaSetupRequired: true`.

---

## 2. Modified Files Checklist (owns check)
- `customer-home/server/_core/trpc.ts` (owns: YES, lines: 169 <= 280)
- `customer-home/server/_core/sdk.ts` (owns: YES, lines: 196 <= 200)
- `customer-home/server/_core/mfa.ts` (owns: YES, lines: 147 <= 200)
- `customer-home/server/_core/env.ts` (owns: YES, lines: 149 <= 200)
- `customer-home/server/routers/securityMfa.ts` (owns: YES, lines: 179 <= 200)
- `customer-home/server/routers/misc.ts` (owns: YES, lines: 48 <= 200)
- `customer-home/shared/const.ts` (owns: YES)
- `customer-home/server/mfa.router.test.ts` (owns: YES, lines: 196 <= 200)
- `customer-home/server/mfa.enforce.test.ts` (owns: YES, lines: 178 <= 200)
- `customer-home/client/src/components/admin/MfaSetup.test.tsx` (owns: YES)
- `customer-home/client/src/pages/AdminAuth.test.tsx` (owns: YES)
- `_prod_batches/FIX2-B/REPORT.md` (owns: YES)

---

## 3. TDD Failing Test Outputs (Revert / Red state verification)

### Test 1: `enabled 계정 enroll.confirm 재호출 시 거부된다` (in `mfa.router.test.ts`)
When `if (mfa.enabled)` check in `securityMfa.ts:enroll.confirm` is temporarily commented out:
```
 FAIL  server/mfa.router.test.ts > Security MFA Router (M47b) > (4-b) [깨뜨려 확인] enabled 계정의 enroll.confirm 재호출 시 거부된다
AssertionError: expected [Function] to throw error matching /이미 MFA가 활성화/ but got '이미 사용된 인증번호입니다. 다음 번호를 기다려주세요.'

- Expected: 
/이미 MFA가 활성화/

+ Received: 
"이미 사용된 인증번호입니다. 다음 번호를 기다려주세요."

 ❯ server/mfa.router.test.ts:109:5
    107|     await caller.securityMfa.enroll.confirm({ token: validToken });
    108| 
    109|     await expect(
       |     ^
    110|       caller.securityMfa.enroll.confirm({ token: validToken })
    111|     ).rejects.toThrow(/이미 MFA가 활성화/);
```

### Test 2: `mfaVerifiedAt 12시간 초과(13시간 전) 세션 재챌린지 거부` (in `mfa.enforce.test.ts`)
When `isFresh` check in `trpc.ts:84` is temporarily bypassed with `const isFresh = true`:
```
 FAIL  server/mfa.enforce.test.ts > M47b: MFA Enforcement & Promotion Guard > (9) mfaVerifiedAt이 12시간 초과(13시간 전)인 세션은 재챌린지 거부된다
AssertionError: promise resolved "{ role: 'manager', …(1) }" instead of rejecting

- Expected
+ Received

- [Error: rejected promise]
+ Object {
+   "mfaSetupRequired": false,
+   "role": "manager",
+ }

 ❯ server/mfa.enforce.test.ts:164:38
    162|     } as any);
    163| 
    164|     await expect(caller.statusCheck()).rejects.toThrow(/2단계 인증\(MF…
       |                                      ^
    165|   });
```

---

## 4. Verification Execution
```
node scripts/check-artifacts.mjs FIX2-B
npm run harness
```
All checks passed with 0 errors.
