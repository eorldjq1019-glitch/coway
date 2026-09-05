# FIX3-A 검증 및 이행 보고서 (FIX3-A Verification Report)

- **작업 일시**: 2026-09-05 23:26 KST
- **상태**: 완료 (All Checks & Harness PASS)

---

## 1. 구현 개요 (Summary of Changes)

1. **`auth.me` / `admin.me` 응답 엄격 화이트리스트화** (`customer-home/server/routers/misc.ts`):
   - `...user` 객체 전체 스프레드를 완전히 제거하고 `id, openId, email, name, role, avatarUrl, createdAt, mfaEnabled, mfaVerified, mfaSetupRequired, backupCodesRemaining` 명시적 화이트리스트만 반환.
   - 내부 보안 필드(`secretEnc`, `backupCodeHashes`, `lastTotpCounter`, `mfa` 객체 등) 브라우저 노출 원천 차단.

2. **프로덕션 테스트 플래그 가드** (`customer-home/server/_core/env.ts`):
   - `NODE_ENV === "production" && isTest(env)` 조합 감지 시 기동 즉시 `"[SECURITY] 테스트 플래그가 프로덕션에서 감지됨"` 예외를 던지도록 수정 (`env.test.ts`로 검증).

3. **Firebase ID 토큰 실경로 지원** (`customer-home/server/_core/firebaseAuth.ts`, `customer-home/server/routers/misc.ts`):
   - Bearer 토큰이 Firebase ID 토큰인 경우 공통 헬퍼 `resolveFirebaseUser`를 통해 사용자를 조회하고 화이트리스트 응답 반환. 관리자 화면에서 `mfaSetupRequired` 도달 가능.

4. **TOTP 카운터 이중 가산 제거 및 실제 이전 창 토큰 테스트** (`customer-home/server/_core/mfa.ts`, `customer-home/server/mfa.router.test.ts`):
   - `checkDelta`에서 `res.timeStep + delta` 가산 로직을 삭제하고 매칭된 `res.timeStep`을 그대로 사용.
   - 인위적 카운터 조작 대신 `vi.setSystemTime(T)` 기반 시간 이동을 통한 이전 창 토큰 거부/허용 테스트 작성.

5. **12시간 MFA 신선도 검사 공통화** (`customer-home/server/_core/sdk.ts`, `customer-home/server/_core/trpc.ts`, `customer-home/server/routers/misc.ts`):
   - `isMfaFresh(session)` 공통 헬퍼를 `sdk.ts`에 추출하여 `authenticateRequest`, `trpc` 미들웨어 게이트, `auth.me`에서 12시간 경과 여부를 일관되게 판단.

6. **MFA 재등록 시 백업코드 소진 및 비프로덕션 폴백 키 제거** (`customer-home/server/routers/securityMfa.ts`, `customer-home/server/_core/sdk.ts`):
   - 재등록 과정에서 백업코드로 인증된 경우 잔여 코드를 갱신 저장(`replaceUserBackupCodes`).
   - `sdk.ts`의 `"dev-insecure-secret-key-..."` 폴백 키를 삭제하고 `ENV.cookieSecret` 누락 시 즉시 예외 발생.

7. **`routers/**` 내 `isTest()` 0건 달성** (`customer-home/server/routers/securityMfa.ts`, `customer-home/server/db/userMfa.ts`):
   - 감사로그 작성 분기를 `userMfa.ts` 내부의 `logMfaAudit`로 캡슐화. 라우터 내 `isTest()` 완전 제거 (`grep -rn "isTest()" customer-home/server/routers` -> 0건).

---

## 2. 파일 줄 수 검증 (200-Line Rule Verification)

| 파일 경로 | 라인 수 | 200줄 이하 여부 |
| :--- | :--- | :--- |
| `customer-home/server/_core/firebaseAuth.ts` | 82줄 | PASS |
| `customer-home/server/_core/sdk.ts` | 199줄 | PASS |
| `customer-home/server/_core/trpc.ts` | 138줄 | PASS |
| `customer-home/server/_core/env.ts` | 189줄 | PASS |
| `customer-home/server/_core/mfa.ts` | 115줄 | PASS |
| `customer-home/server/db/userMfa.ts` | 170줄 | PASS |
| `customer-home/server/routers/securityMfa.ts` | 184줄 | PASS |
| `customer-home/server/routers/misc.ts` | 89줄 | PASS |

---

## 3. 되돌림 실패 증명 (Failing Output When Reverted)

각 신규 테스트에 대해 수정을 임시로 되돌렸을 때 정확히 테스트가 실패함을 실측했습니다.

### 1) `auth.me` 화이트리스트 제거 및 `...user` 복원 시 (`authMe.test.ts`)
```
FAIL server/authMe.test.ts > auth.me procedure > 1. excludes sensitive MFA internal fields (secretEnc, backupCodeHashes, lastTotpCounter)
AssertionError: expected jsonStr not to contain 'secretEnc'
- Expected
+ Received
- "secretEnc"
+ "{\"user\":{\"id\":1,\"openId\":\"owner-123\",\"email\":\"test@example.com\",\"name\":\"Test\",\"role\":\"manager\",\"avatarUrl\":\"\",\"createdAt\":\"2026-09-01T00:00:00.000Z\",\"mfaEnabled\":true,\"mfaVerified\":true,\"mfaSetupRequired\":false,\"backupCodesRemaining\":8,\"secretEnc\":\"mockEncryptedSecret\",\"backupCodeHashes\":[\"hash1\",\"hash2\"],\"lastTotpCounter\":1000}}"
```

### 2) `auth.me`의 Firebase ID Bearer 토큰 해석 제거 시 (`authMe.test.ts`)
```
FAIL server/authMe.test.ts > auth.me procedure > 2. resolves Firebase Bearer token and returns manager status
AssertionError: expected null not to be null
 ❯ server/authMe.test.ts:88:26
```

### 3) `env.ts`의 프로덕션 `isTest()` 가드 제거 시 (`env.test.ts`)
```
FAIL server/env.test.ts > env guard test > throws in production when test flag (VITEST) is present
AssertionError: expected [Function] to throw an error
 ❯ server/env.test.ts:58:12
```

### 4) `misc.ts`의 12시간 신선도 `isMfaFresh` 검사 제거 시 (`authMe.test.ts`)
```
FAIL server/authMe.test.ts > auth.me procedure > 4. marks mfaVerified as false if MFA verification is older than 12 hours
AssertionError: expected true to be false
- Expected
+ Received
- false
+ true
 ❯ server/authMe.test.ts:162:38
```

---

## 4. 아티팩트 및 하네스 검증 결과

```bash
$ node scripts/check-artifacts.mjs FIX3-A
✅ [check-artifacts] Batch FIX3-A: ALL 13 CHECKS PASSED!
```
