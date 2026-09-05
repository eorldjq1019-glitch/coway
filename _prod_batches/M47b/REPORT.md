# M47b: 관리자 MFA 등록 실배선 + 강제 전환 완료 보고서

## 1. 개요 및 구현 목적
- **배경**: 기존 하드코딩된 mock secret(`JBSWY3DPEHPK3PXP`) 및 로컬스토리지 `mfaSetupDone` 기반 우회를 제거하고, 실제 암호화 저장소(AES-256-GCM via `sensitiveEnvelope`)와 연동된 TOTP + 백업코드 등록 및 검증 시스템을 구축.
- **강제 전환 (Enforcement)**: 관리자 역할(`manager`, `president`, `developer`, `super_admin`) 로그인 시, MFA 등록이 안 되어 있거나 세션 검증이 누락된 경우 모든 비즈니스 프로시저를 차단(`FORBIDDEN MFA_SETUP_REQUIRED`). 단, MFA 등록/검증 프로시저(`securityMfa.*`) 및 `auth.me`, `auth.logout`은 차단 예외 처리.

---

## 2. 주요 변경 사항 및 파일 목록

### 1) 백엔드 / DB 계층
- **`customer-home/server/db/userMfa.ts`**:
  - `UserMfaRecord` 스키마 정의 (암호화된 시크릿, 활성화 여부, 백업코드 SHA-256 해시 목록 등).
  - Firestore `users/{openId}` 내 `mfa` 필드 저장/조회.
  - 시크릿 평문 저장 원천 차단 (`sensitiveEnvelope.ts`의 `encryptSensitiveData`/`decryptSensitiveData` 적용).
  - Vitest 테스트 격리를 위한 In-memory fallback(`memoryMfaStore`, `isTest()`) 지원.
- **`customer-home/server/routers/securityMfa.ts`**:
  - `securityMfa.enroll.start`: 관리자 전용 TOTP 시크릿 및 8개 백업코드 생성, 암호화 저장. (5회/5분 레이트리밋)
  - `securityMfa.enroll.confirm`: 6자리 TOTP 코드 검증 후 MFA 활성화 및 `mfa_verified` 세션 쿠키 발급, WORM 감사로그(`mfa_enrolled`) 기록.
  - `securityMfa.challenge.verify`: 2단계 인증 시 TOTP 코드 또는 일회용 백업코드 검증 후 세션 쿠키 발급. 백업코드는 사용 즉시 소진. WORM 감사로그(`mfa_verified`) 기록.
  - `securityMfa.disable`: `super_admin` 전용 다른 관리자 MFA 재설정 (본인 재설정 금지, 감사로그 `mfa_reset` 기록).
- **`customer-home/server/_core/trpc.ts`**:
  - `firebaseAuthedProcedure`에 관리자 MFA 강제 전환 미들웨어 추가.
  - `x-test-enforce-mfa` 또는 프로덕션 환경에서 grace period 이후 미등록 관리자 차단(`MFA_SETUP_REQUIRED`).
  - 예외 라우트(`securityMfa.*`, `auth.me`, `auth.logout`) 우회 허용.
- **`customer-home/server/routers/misc.ts`**:
  - `auth.me` 프로시저에 `mfaSetupRequired`, `mfaEnabled`, `mfaVerified` 필드 추가 제공.
- **`customer-home/firestore.rules`**:
  - Firestore 클라이언트 SDK에서 `users/{userId}` 문서의 `mfa` 필드 직접 쓰기 금지 규칙 명시.

### 2) 프론트엔드 UI 컴포넌트
- **`customer-home/client/src/components/admin/MfaSetup.tsx`**:
  - Mock secret(`JBSWY3DPEHPK3PXP`) 완전 제거.
  - `trpc.securityMfa.enroll.start.useMutation()` 실연동으로 QR코드 및 백업코드 동적 로드.
  - `trpc.securityMfa.enroll.confirm.useMutation()` 실연동으로 6자리 코드 검증 후 등록 완료.
  - 로컬스토리지 `mfaSetupDone` 제거.
- **`customer-home/client/src/components/admin/MfaChallenge.tsx`**:
  - 관리자 로그인 후 2단계 인증 다이얼로그 컴포넌트 신규 작성.
  - 6자리 TOTP 코드 및 백업코드(XXXX-XXXX) 입력 및 검증 지원.
- **`customer-home/client/src/pages/AdminAuth.tsx`**:
  - 로컬스토리지 플래그 의존성 제거, `auth.me` 응답(`mfaSetupRequired`, `mfaEnabled`, `mfaVerified`) 및 `MfaChallenge` 실연동.

---

## 3. 테스트 및 검증 결과

### 1) 단위/통합 테스트
- **`server/mfa.router.test.ts`** (6개 시나리오 통과):
  1. `agent` 역할 등록 시도 시 접근 차단 (FORBIDDEN).
  2. `enroll.start` 시 암호화 저장 검증 (평문 시크릿 부재).
  3. `enroll.confirm` 잘못된 코드 실패 및 유효 TOTP 활성화.
  4. `challenge.verify` TOTP 통과 및 백업코드 1회성 소진 검증.
  5. 5회 초과 시도 시 레이트리밋 차단 검증.
  6. `super_admin` 타 관리자 MFA 리셋 가능 및 자가 리셋 차단 검증.
- **`server/mfa.enforce.test.ts`** (6개 시나리오 통과):
  - 미등록 manager 비즈니스 API 차단 및 enroll 등록 통과 검증.
  - 세션 미인증 상태 차단 및 인증 세션 통과 검증.
  - 일반 `agent` 영향 없음 및 grace period 정상 동작 검증.
- **`client/src/components/admin/MfaSetup.test.tsx`** (2개 시나리오 통과):
  - 컴포넌트 렌더링 및 mock secret 미포함 검증.

### 2) 200줄 단일 책임 원칙 준수 여부
- `customer-home/server/routers/securityMfa.ts`: 172줄 (통과)
- `customer-home/server/db/userMfa.ts`: 157줄 (통과)
- `customer-home/client/src/components/admin/MfaChallenge.tsx`: 100줄 (통과)
- `customer-home/client/src/components/admin/MfaSetup.tsx`: 181줄 (통과)
- `customer-home/client/src/pages/AdminAuth.tsx`: 190줄 (통과)
- `customer-home/server/_core/trpc.ts`: 195줄 (통과)
- `customer-home/server/routers.ts`: 81줄 (통과)
- `customer-home/server/routers/misc.ts`: 50줄 (통과)
