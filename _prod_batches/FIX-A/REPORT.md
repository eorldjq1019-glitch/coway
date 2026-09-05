# FIX-A 실행 보고서 (M47b MFA 보안 정정)

## 1. 개요 및 근본 원인 정정
- **x-test-mfa-verified 헤더 우회 제거**: `trpc.ts` 및 `routers/misc.ts`에서 해당 헤더 읽기 로직을 완전 삭제하고, 헤더 전달 시 FORBIDDEN으로 차단되도록 수정.
- **세션 JWT 기반 MFA 서명 전환**: 위조 가능한 `mfa_verified` 평문 쿠키를 제거하고, `_core/sdk.ts`의 `createSessionToken` 및 `signSession`을 통해 JWT 페이로드에 `sub` (openId 바인딩) 및 `mfaVerifiedAt`을 직접 서명하여 검증.
- **MFA 재등록 탈취 방지**: `enroll.start`에서 이미 MFA가 활성화된 계정은 기존 TOTP 또는 백업코드를 검증해야만 신규 시크릿을 발급하도록 차단 (`mfa_reenroll` 감사로그).
- **TOTP Replay 공격 방어**: `lastTotpCounter`(`Math.floor(Date.now() / 30000)`)를 저장·비교하여 동일 30초 윈도우 내 동일 코드 재사용 원천 거부, `otplib` window 1 명시.
- **백업코드 강화**: 10자리 Base32 (50비트) 포맷 + `SENSITIVE_ENVELOPE_KEY` 파생 HMAC-SHA256 해시 저장 및 `crypto.timingSafeEqual` 상수 시간 비교. 소진 시 `mfa_backup_used` 감사로그 및 잔여 개수 반환.
- **DB 무결성 보호**: `db/userMfa.ts`의 인메모리 스토어는 `isTest()`에서만 활성화되며, 프로덕션 Firestore 쓰기 실패 시 에러를 catch로 삼키지 않고 즉시 throw.
- **관리자 락아웃 방지 & 화면 분기**: `AdminAuth.tsx`에서 developer/super_admin role 제외 조건을 제거하여 서버와 동기화하고, `MFA_SETUP_REQUIRED` 에러 수신 시 MfaSetup 등록 화면으로 분기 처리.
- **Firestore 규칙 정리**: M47b 신규 생성되었던 `customer-home/firestore.rules`를 git에서 삭제. 클라이언트 앱은 Firebase Admin SDK 전용이며 클라이언트 측 직접 컬렉션 접근 0건 (`grep -rn "getFirestore\|collection(" customer-home/client` 0건).
- **다차원 레이트리밋**: 계정별 openId 버킷과 별도로 IP 기반 축(`mfa:ip:${ip}`, 20회/5분)을 추가하고, enroll과 challenge 버킷을 분리.
- **i18n 다국어 지원**: `mfa.generating`, `mfa.verifying`, `mfa.logout` 신규 키를 8개 로케일(ko, en, zh, ja, id, ms, th, vi)에 실번역 반영.

## 2. 코드 근거 및 검증 출력
- Firestore 클라이언트 접근 0건 확인:
  `grep -rn "getFirestore\|collection(" customer-home/client` -> 0 results
- x-test-mfa-verified 잔존 검사:
  `grep -rn "x-test-mfa-verified" customer-home/server/_core/trpc.ts customer-home/server/routers/misc.ts` -> 0 results
- mfa_verified 잔존 검사:
  `grep -rn "mfa_verified" customer-home/server/routers/securityMfa.ts` -> 0 results

## 3. 깨뜨려 확인하는 테스트 수행 내역
- (a) `x-test-mfa-verified: true` 헤더 전달 시 -> FORBIDDEN 차단 PASS
- (b) 위조 `mfa_verified=true` 쿠키 전달 시 -> FORBIDDEN 차단 PASS
- (c) 서명 세션에 mfaVerifiedAt 유효 시 통과, 타인 openId 세션 전달 시 FORBIDDEN 차단 PASS
- (d) 활성화 계정의 `enroll.start` 무단 호출 시 BAD_REQUEST 차단 PASS
- (e) 동일 TOTP 토큰 2회 연속 제출 시 2회째 Replay 차단 PASS
- (f) super_admin 미등록 시 예외 없이 FORBIDDEN MFA_SETUP_REQUIRED 차단 PASS
- (g) `MfaSetup.test.tsx` confirm 뮤테이션 호출 인자 `{ token: "654321" }` 단언 PASS
