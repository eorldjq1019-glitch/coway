# PROGRESS_SEC1.md: 개인정보 보호 강화(SEC1) 구현 내역

## 1. 항목별 변경 파일 및 라인

### (1) 상담원(agent) 2단계 인증 필수화
- `customer-home/shared/roles.ts:31-45`: `MFA_REQUIRED_ROLES` 배열 및 `isMfaRequiredRole` 타입가드 정의
- `customer-home/server/_core/trpc.ts:58-61`: `mfaRoleRequired = isMfaRequiredRole(user.role)` 로 상담원 포함 통합
- `customer-home/server/routers/misc.ts:25-27`: `isMfaRequiredRole(user.role)` 적용
- `customer-home/server/routers/securityMfa.ts:28-31,39-41`: `getClientIp` export, `MFA_REQUIRED_ROLES` 등록 허용 및 에러 메시지 변경 ("직원 계정만 2단계 인증을 등록할 수 있습니다.")
- `customer-home/client/src/pages/AdminAuth.tsx:125`: `userRank >= ROLE_RANK.agent && mfaEnforced` 로 변경
- `customer-home/server/mfa.agent.test.ts`: 신규 테스트 작성 (131 lines)
- `customer-home/server/mfa.enforce.test.ts:139-148`: (5) agent MFA 미등록 시 차단 테스트로 갱신 (183 lines)
- `customer-home/server/mfa.router.test.ts:63-68`: (1) agent enroll.start 호출 허용 테스트로 갱신 (399 lines)

### (2) 본사 접수 서류 평문 → 암호화
- `customer-home/server/db/intakePackets.ts:108-142`: 저장 시 `values`의 문자열 필드 전건 `encryptLeadField` 암호화(`enc:v1:` 중복 방지), 조회 시 `decryptLeadField` 복호화 처리 (198 lines)
- `customer-home/server/intakePackets.encrypt.test.ts`: 신규 테스트 작성 (143 lines)

### (3) 알림 문구 고객 실명 가림 (마스킹)
- `customer-home/server/routers/consultations.ts:124`: `maskDisplayName(input.name)` 적용
- `customer-home/server/db/autoAssign.ts:113,147,154`: `maskDisplayName(params.customerName)` 적용
- `customer-home/server/db/notifications.ts:126`: `maskDisplayName(customerName)` 적용
- `customer-home/server/db/crmDispatcher.ts:175`: `maskDisplayName(params.name)` 적용
- `customer-home/server/db/portalMessages.ts:63`: `maskDisplayName(leadData.customerName || "고객")` 적용
- `partners-recruiting/server/db/leadNotification.ts:16-29`: 로컬 `maskDisplayName` 복사 및 알림 본문 가림 처리 (37 lines)
- `partners-recruiting/server/leadNotification.test.ts:36`: 기대 알림 문자열 마스킹 반영 (99 lines)
- `customer-home/server/notificationMasking.test.ts`: 신규 테스트 작성 (74 lines)

### (4) CSV 내보내기 복호화 & 마케팅 동의 횟수 제한
- `customer-home/server/routers/consultationsExport.ts:88-115`: `enc:v1:` 암호화 데이터 `decryptLeadField` 선복호화 후 마스킹 (170 lines)
- `customer-home/server/routers/marketingConsents.ts:98-158`: 시간당 10회 레이트리밋, 상단 "내보낸 사람/시각" 행 추가, 복호화 선행 (198 lines)
- `customer-home/server/exportDecrypt.test.ts`: 신규 테스트 작성 (123 lines)

### (5) 공개 토큰 조회 IP 레이트리밋 (30 req / min)
- `customer-home/server/routers/appointments.ts:143,185`: `token:appointments.getLatestEstimate:${ip}`, `token:appointments.getSatisfaction:${ip}` 30 req/min 제한 (199 lines)
- `customer-home/server/routers/adminQuotes.ts:69`: `token:adminQuotes.getLatest:${ip}` 30 req/min 제한 (122 lines)
- `customer-home/server/routers/partnerPortal.ts:75,89,151,157`: `summary`, `inbox`, `docs`, `getBankAccount` 30 req/min 제한 (195 lines)
- `customer-home/server/tokenLookupRateLimit.test.ts`: 신규 테스트 작성 (85 lines)

### (6) 파트너스 고객 확인 토큰 만료 (30일)
- `partners-recruiting/server/db/operationsSurveys.ts:8-60`: `createLeadSurvey`에 30일 `expiresAt` 저장, `getLeadSurvey` 및 `getCustomerPortal` 만료 시 `null` 반환 (107 lines)
- `partners-recruiting/server/operationsSurveys.expiry.test.ts`: 신규 테스트 작성 (136 lines)

---

## 2. 테스트 이름 및 결과

| 테스트 파일 | 테스트 수 | 결과 | 비고 |
|---|---|---|---|
| `customer-home/server/mfa.agent.test.ts` | 6 | PASS (6/6) | SEC1 상담원 MFA 강제 시나리오 전건 통과 |
| `customer-home/server/intakePackets.encrypt.test.ts` | 3 | PASS (3/3) | 암호화 저장, 복호화 조회, 중복 암호화 방지 |
| `customer-home/server/notificationMasking.test.ts` | 2 | PASS (2/2) | 알림 내 실명 가림 검증 |
| `customer-home/server/exportDecrypt.test.ts` | 3 | PASS (3/3) | CSV 복호화 및 마케팅 내보내기 10회 제한 |
| `customer-home/server/tokenLookupRateLimit.test.ts` | 2 | PASS (2/2) | 토큰 조회 30회 후 차단 및 DB 미조회 |
| `customer-home/server/mfa.test.ts` | 5 | PASS (5/5) | 기존 MFA TOTP 검증 통과 |
| `customer-home/server/mfa.enforce.test.ts` | 12 | PASS (12/12) | (5) agent MFA 미등록 차단 갱신 통과 |
| `customer-home/server/mfa.router.test.ts` | 14 | PASS (14/14) | (1) agent enroll.start 호출 허용 갱신 통과 |
| `partners-recruiting/server/leadNotification.test.ts` | 4 | PASS (4/4) | 파트너스 알림 마스킹 통과 |
| `partners-recruiting/server/operationsSurveys.expiry.test.ts` | 5 | PASS (5/5) | 토큰 30일 만료, 구 문서 호환 통과 |

---

## 3. verify 출력 끝 15줄

```
 RUN  v4.1.11 A:/안티그래비티/코웨이-laneSEC/partners-recruiting


 Test Files  2 passed (2)
      Tests  9 passed (9)
   Start at  05:29:57
   Duration  2.38s (transform 482ms, setup 102ms, import 3.30s, tests 22ms, environment 0ms)
```
