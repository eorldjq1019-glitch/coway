# 코웨이 관리자 로그인 단계별 잠금 설계 (2026-11-17, 안티 적대 검수 1회 반영)

> 판정 기준(사장님 11-17): "요청 많이 할 때 잠그는 것도 설정해놔야 돼 — 5분 잠금, 10분 잠금, 30분 잠금, 관리자 문의 이런 식으로", "둘 다(OTP·비밀번호) 같이 설계".
> 대상: customer-home 관리자 앱(관리자·대표·지점장·팀장·상담원이 모두 같은 로그인 사용). partners-recruiting 은 로그인이 없어서(`partners-recruiting/server/_core/context.ts:10-18`) 대상이 아니다.

## 1. 현재 사실 (11-17 조사, 경로는 customer-home 기준)
- 비밀번호는 브라우저에서 Firebase SDK 가 직접 확인한다(`client/src/pages/AdminLoginForm.tsx:25` `signInWithEmailAndPassword`). **틀린 비밀번호는 우리 서버에 오지 않는다.** 보호 장치는 Firebase 자체 `auth/too-many-requests`(`client/src/pages/adminAuthUtils.ts:12`)뿐이고, 임계값은 우리가 정할 수 없다.
- 서버는 이후 모든 요청의 `Authorization: Bearer <ID 토큰>` 만 본다(`server/firebaseToken.ts:78,95`, `server/_core/firebaseAuth.ts:13,28-56`, `server/_core/trpc.ts:49`).
- OTP(TOTP·백업 코드)는 서버가 확인한다. 인증번호를 검증하는 프로시저는 셋이다.
  - `server/routers/securityMfa.ts:90-110` `challenge.verify`
  - `:113-125` `regenerateBackupCodes`
  - `enroll.start` 재등록(`currentToken` → `startReenrollmentAtomic`)
- 위 셋은 모두 `trpc.ts:83` `isMfaBypass` 경로라서, **OTP 를 통과하기 전에도 호출할 수 있다.** 불일치 오류는 `server/db/authSecrets.ts:116`.
- OTP 필수 역할은 `shared/roles.ts:45` 에 정의돼 있고, 미검증이면 FORBIDDEN(`trpc.ts:89`).
- 지금의 OTP 제한은 사용자별 5회/5분 + IP별 20회/5분 슬라이딩 창이다. 단계 상승·영구 잠금·실패 감사 기록은 없다.
- `server/rateLimit.ts`: 운영에서는 Upstash Redis 가 필수다(`:17-23`). 제한에 걸리면 TOO_MANY_REQUESTS 를 고정 문구로 던진다(`:134,152`).
- 잠금 필드는 0건이다. 관리자 조치 수단:
  - 강제 로그아웃: `server/routers/admin.ts:149` → `server/db/admin.users.ts:50-61` bumpSessionVersion
  - MFA 초기화: `securityMfa.ts:127`
  - 계정 비활성: `admin.ts:20-22`
- 감사 로그: `server/db/auditLogs.ts:17`, `server/db/userMfa.ts:42`.
- App Check 는 쓰지 않는다. 다른 Firebase Auth 사용처:
  - 회원가입 `client/src/pages/AdminSignUpForm.tsx:84` `createUserWithEmailAndPassword`
  - QA 자동화 `scripts/admin-qa/auth.mjs:81-88`(REST)
  - CSP `vercel.json:41`

## 2. 공통 잠금 규칙
| 단계 | 조건 | 잠금 |
|---|---|---|
| 1 | 시도 5회 실패 | 5분 |
| 2 | 1단계가 풀린 뒤 다시 5회 실패 | 10분 |
| 3 | 2단계가 풀린 뒤 다시 5회 실패 | 30분 |
| 4 | 3단계가 풀린 뒤 다시 5회 실패 | **관리자가 해제할 때까지** |

- 성공하면 횟수와 단계를 0으로 초기화한다. 마지막 실패 뒤 24시간 동안 실패가 없어도 0으로 초기화한다.
- 잠긴 동안의 시도는 즉시 거절하고, 횟수에 넣지 않는다(계속 눌러도 다음 단계로 밀리지 않게).
- 거절 문구:
  - 1~3단계: "인증 시도가 너무 많아 잠겼습니다. N분 뒤 다시 시도하세요."
  - 4단계: "보안을 위해 잠겼습니다. 관리자에게 문의하세요."
- **원자성(검수 반영)**: 조회와 기록을 나누지 않는다. `reserveAttempt(kind, subject)` 하나가 Firestore 트랜잭션 안에서 다음을 한 번에 처리한다.
  1. 잠금 여부를 확인해, 잠겨 있으면 거절한다.
  2. 잠겨 있지 않으면 `fails+1` 을 미리 차감해 기록한다.
  3. 차감 결과 5회째가 되면 그 자리에서 단계를 올리고 lockedUntil 을 기록한다.
  - 검증에 성공하면 `recordSuccess` 가 0으로 되돌린다.
  - 그래서 동시에 보낸 요청이 각각 1회씩 차감되고, 6번째 요청부터는 검증 단계에 들어가지 못한다.
- 저장소는 Firestore `authLocks/{kind}_{subjectHash}`(서버 전용)다.
  - 문서 필드: `{ kind:"otp"|"pw", subjectHash, openId?, emailMasked?, fails, stage, lockedUntil|null, lastFailAt, updatedAt }`
  - Firestore 를 쓰는 이유: 관리자 화면에서 목록 조회·해제·감사가 필요하고, 트랜잭션으로 원자화할 수 있다.
- 새 컬렉션 등록(검수 반영):
  - `scripts/db/collections.expected.json`(`authSecrets` 옆)
  - `scripts/db/ds-policy.json` 에 `authSecrets` 와 같은 `copy: "exclude"` 등급
  - `firestore.rules` 에 클라이언트 거부를 명시
- 엔진은 새 파일 `server/authLock.ts` 에 둔다: `reserveAttempt`, `recordSuccess`, `unlock`, `listLocks`. 시각은 서버 기준이고, 표시만 KST 로 한다.

## 3. OTP 단계 잠금 (계약 C1)
- `challenge.verify`·`regenerateBackupCodes`·`enroll.start`(재등록, `currentToken` 이 있을 때)의 인증번호 검증 직전에 `reserveAttempt("otp", openId)` 를 넣는다. 기존 assertRateLimit 줄은 그대로 둔다.
- 검증에 성공하면 `recordSuccess("otp", openId)` 를 호출한다.
- `authSecrets.ts` 의 activeInvalid·MFA 미활성 오류(사용자 잘못이 아님)는 실패로 세지 않는다. 즉 그 경우 차감분을 되돌린다(`refundAttempt`).
- 4단계에 도달하면 감사 `auth_lock`(stage 4)을 남기고 bumpSessionVersion 으로 강제 로그아웃한다.
- 감사 액션: `mfa_fail`, `auth_lock`(stage 포함), `auth_unlock`.

## 4. 비밀번호 단계 잠금 (계약 C2·C3)
### C2 — 서버 경유 로그인
- `POST /api/auth/password-login` 을 `server/_core/app.ts` 에 등록한다.
  - 입력 `{email,password}` 를 zod 로 검증한다(email ≤254, password ≤128).
  - IP 제한은 `pwlogin:ip:${ip}` 20회/5분이다.
- 처리 순서:
  1. `reserveAttempt("pw", sha256(lower(trim(email))))` — 잠겨 있으면 Firebase REST 를 호출하지 않는다.
  2. Identity Toolkit `accounts:signInWithPassword` 를 서버에서 호출한다.
  3. 응답에 따라 나눈다.
     - `INVALID_LOGIN_CREDENTIALS`·`EMAIL_NOT_FOUND`·`INVALID_PASSWORD`: 실패로 남긴다(차감 유지). 문구는 하나로 통일한다("이메일 또는 비밀번호가 올바르지 않습니다").
     - `USER_DISABLED`·네트워크 오류: `refundAttempt` 로 차감을 되돌리고 해당 오류를 안내한다.
  4. 성공하면 `recordSuccess` 후 firebase-admin `createCustomToken(localId)` 를 반환한다. 클라이언트는 `signInWithCustomToken` 으로 로그인하고, 이후 ID 토큰·세션 흐름은 지금과 같다.
- 4단계에 도달하면 `getUserByEmail` 로 uid 를 찾는다(실패 응답에는 uid 가 없다). 계정이 있으면 다음을 한다.
  - `updateUser(uid,{disabled:true})`
  - `revokeRefreshTokens(uid)`
  - bumpSessionVersion
- 해제할 때는 `disabled:false` 로 되돌린다.
- **우회 대비(검수 반영)**: C3 전까지는 공개 웹 API 키로 Firebase REST 를 직접 두드려 이 라우트를 건너뛸 수 있다. 그래서 `firebaseAuth.ts` 의 사용자 확인 단계에서, 해당 이메일의 pw 잠금이 1~4단계인 동안 발급된 ID 토큰(`auth_time` ≥ 잠금 시작)을 거절한다.
  - 조회는 사용자당 60초 메모리 캐시로 읽기 예산을 지킨다.
  - 이것으로 막히는 것은 "잠긴 계정이 우회로 로그인하는 것"이다. 우회 경로에서 틀린 시도를 세는 것은 C3 가 해야 한다.
  - C3 전까지 실질적인 방어는 OTP 잠금(C1)이다. 전 직원이 OTP 필수다.
### C3 — App Check 로 우회 차단
- App Check(reCAPTCHA Enterprise)를 등록하고 **Authentication 에 강제**한다. 서버 REST 호출에는 `getAppCheck().createToken(appId)` 토큰을 `X-Firebase-AppCheck` 헤더로 붙인다.
- 강제하기 전에 할 일(검수 반영):
  1. 회원가입 `AdminSignUpForm.tsx:84` 를 서버 경유로 바꾸거나 App Check 를 붙인다.
  2. QA 스크립트 `scripts/admin-qa/auth.mjs` 에 App Check 디버그 토큰을 쓴다.
  3. `vercel.json` CSP 에 `https://www.google.com/recaptcha/`·`https://www.gstatic.com/recaptcha/` 를 script-src·frame-src 에 허용한다.
- 진행 순서:
  1. C2 를 배포하고 최소 1일 관찰한다.
  2. App Check 를 모니터 모드로 켠다.
  3. 미검증 요청 비율이 0에 가까운지 확인한다.
  4. 강제한다(콘솔 작업, 사장님 몫).

## 5. 관리자 해제 화면 (C1 에 포함)
- `admin.listAuthLocks`(president 이상): 잠긴 항목 목록. 종류·이름 또는 마스킹 이메일·단계·풀리는 시각(KST)을 보여 준다.
- `admin.unlockAuth({id})`(president 이상): 문서를 초기화한다. pw 4단계였으면 Firebase 계정을 다시 활성화하고, 감사 `auth_unlock` 을 남긴다.
- 화면은 새 컴포넌트 `client/src/components/admin/AuthLocksPanel.tsx` 로 분리한다. `AdminUserApproval.tsx` 에는 import 한 줄과 배치만 넣는다(200줄 래칫 때문).
- 비상 해제: `scripts/auth-unlock.mjs <email>`. 서비스 계정으로 개발 PC 에서만 돌리고, 감사 기록을 남긴다.

## 6. 위험
- **잠금 악용**: 관리자 이메일을 아는 사람이 일부러 틀려서 계정을 잠글 수 있다. 대응은 D1.
- **대표가 잠기면 풀어 줄 사람이 없다**: D1 과 비상 해제 스크립트로 대응한다.
- 로그·감사에는 비밀번호·OTP 원문을 남기지 않고, 이메일은 마스킹한다.

## 7. 시험 (실패하는 시험을 먼저 쓴다)
- 엔진:
  - 5회째 차감에서 1단계·5분
  - 잠긴 동안은 횟수가 늘지 않음
  - 해제 후 5회 → 2단계·10분 → 3단계·30분 → 4단계·무기한
  - 성공하면 0, 24시간이 지나면 0
  - **동시 요청 10건 중 5건만 검증 단계로 들어감**
  - refund 하면 횟수가 줄어듦
- OTP:
  - 세 프로시저 각각에서 틀린 코드 5회 뒤에는 맞는 코드도 TOO_MANY_REQUESTS
  - activeInvalid 는 세지 않음
  - 성공하면 초기화
  - 4단계에서 sessionVersion 이 증가함
- 비밀번호 라우트(REST 는 모의):
  - 실패 문구가 하나로 같음
  - 잠긴 동안 REST 호출 0회(부수효과 0)
  - USER_DISABLED 는 차감을 되돌림
  - 4단계에서 getUserByEmail·updateUser(disabled)·revokeRefreshTokens·bump 를 호출함
  - 잠금 중 `auth_time` 토큰이 거절됨
- 해제:
  - president 미만은 FORBIDDEN
  - 해제 후 문서가 초기화되고, 계정이 다시 활성화되며, 감사가 1건 남음
- 등록부: collections·ds-policy 게이트 PASS.

## 8. 사장님 결정 (11-17 확정)
- **D1 = 모두 동일하게.** 대표·최고관리자도 4단계 영구 잠금까지 간다. 해제는 다른 president 이상 계정이나 비상 해제 스크립트(`scripts/auth-unlock.mjs`, 필수)로 한다.
- **D2 = 예, 순서대로.** C2 배포 → 1일 관찰 → 모니터 모드 → 강제.
- **D3 = 단계마다 5회.**

### (참고) 결정 전 질문
- **D1 대표·최고관리자 계정도 4단계(관리자 해제)까지 갈까?**
  - 추천: 대표·최고관리자는 3단계(30분) 반복에서 멈추고 4단계는 없음. 비상 해제 스크립트를 함께 둔다.
  - 이유: 대표가 잠기면 풀어 줄 사람이 없고, 외부인이 대표 이메일로 일부러 잠글 수 있다.
- **D2 App Check 강제(C3)** — 콘솔에서 reCAPTCHA Enterprise 키를 발급하고 강제 버튼을 누르는 일은 사장님 몫이다.
- **D3 실패 횟수** — 단계마다 5회(지금 OTP 의 5회/5분과 같은 숫자).

## 9. 계약 순서
- C1: 엔진 + OTP 세 경로 + 해제 화면 + 비상 스크립트 + 등록부
- C2: 서버 경유 비밀번호 로그인 + 토큰 교차 확인
- C3: 회원가입·QA·CSP 준비 후 App Check

엔진 파일을 공유하므로 C1 → C2 → C3 순서로 직렬로 진행한다.
