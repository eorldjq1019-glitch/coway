# M34a REPORT: 무인증 프로시저 스캐너 게이트 + IDOR 봉쇄

## 1. 개요 및 구현 내용
1. **공개 프로시저 허용목록 스캐너 (17번째 게이트)**:
   - `customer-home/scripts/harness/public-procedures.json`: 37개 공인 publicProcedure 화이트리스트 고정.
   - `customer-home/scripts/harness/scan-public-procedures.mjs`: `server/routers/*.ts`를 정적 분석하여 화이트리스트 외 publicProcedure 감지 시 `exit 1`.
   - `customer-home/scripts/harness.mjs`: 17번째 하네스 게이트 `"공개 프로시저 허용목록"` 등록.
2. **IDOR(상담 데이터 위변조/탈취) 전면 봉쇄**:
   - `intake.getPacket`, `intake.updatePacket`, `intake.storeSensitive`: `consultationId` -> `portalToken: z.string().min(24).max(48)`으로 교체.
   - `portalMessages.send`, `portalMessages.list`, `portalMessages.markRead`: `portalToken` 검증 강제 및 반환 필드 화이트리스트 적용.
   - `adminQuotes.getLatest`: `portalToken` 검증 강제 및 스프레드 반환(`...doc.data()`) 금지, 화이트리스트 필드만 반환.
   - `appointments.getLatestEstimate`, `appointments.submitSatisfaction`, `appointments.getSatisfaction`: `portalToken` 검증 강제.
   - 관리자/상담원용 전용 프로시저(`*ByConsultationId`)는 `agentProcedure`로 격리.
   - 클라이언트 포털 호출부(`CustomerPortal`, `PortalIntakeForm`, `PortalMessages`, `PortalSensitiveField`, `RemoteInstallRequest`, `SatisfactionCard`) 및 관리자 화면(`LeadIntakePanel`, `LeadMessagesPanel`) 연동 수정.
3. **권한 상승 봉쇄**:
   - `partnerPortal.issueToken`: 기존 `agentProcedure` -> `managerProcedure`(지점장/팀장 이상)로 승격 및 `createAuditLog` 감사로그 필수 기록.
4. **검증 테스트**:
   - `customer-home/server/idor.test.ts`: 4/4 테스트 전건 통과.

---

## 2. "깨뜨려서 확인" (Broken-State Validation Results)

### ① IDOR 시도: consultationId를 portalToken으로 직접 넘겨 호출
```json
{
  "request": {
    "procedure": "intake.getPacket",
    "input": { "portalToken": "consultation-doc-id-12345678" }
  },
  "response": {
    "name": "TRPCError",
    "code": "NOT_FOUND",
    "message": "상담 정보를 찾을 수 없거나 만료되었습니다."
  }
}
```
```json
{
  "request": {
    "procedure": "portalMessages.list",
    "input": { "portalToken": "consultation-doc-id-12345678" }
  },
  "response": {
    "name": "TRPCError",
    "code": "NOT_FOUND",
    "message": "상담 정보를 찾을 수 없거나 만료되었습니다."
  }
}
```
```json
{
  "request": {
    "procedure": "adminQuotes.getLatest",
    "input": { "portalToken": "consultation-doc-id-12345678" }
  },
  "response": {
    "name": "TRPCError",
    "code": "NOT_FOUND",
    "message": "상담 정보를 찾을 수 없거나 만료되었습니다."
  }
}
```
```json
{
  "request": {
    "procedure": "appointments.getSatisfaction",
    "input": { "portalToken": "consultation-doc-id-12345678" }
  },
  "response": {
    "name": "TRPCError",
    "code": "NOT_FOUND",
    "message": "상담 정보를 찾을 수 없거나 만료되었습니다."
  }
}
```

### ② 권한 우회 시도: agent 권한 사용자가 partnerPortal.issueToken 호출
```json
{
  "request": {
    "procedure": "partnerPortal.issueToken",
    "user": { "id": "user-agent", "role": "agent" },
    "input": { "partnerId": "partner-001", "branchId": "main", "code": "REC123" }
  },
  "response": {
    "name": "TRPCError",
    "code": "FORBIDDEN",
    "message": "지점장/팀장 이상의 권한이 필요합니다. (You do not have required permission (10002))"
  }
}
```

---

## 3. common-security.md §10 전사 공통 보안 규칙 점검표

| 항목 | 점검 대상 (파일:행) | 판정 | 근거 및 설명 |
|---|---|---|---|
| 1. 인증·인가 (공개 라우트 허용목록) | `scripts/harness/public-procedures.json:1` | **PASS** | 37개 공인 publicProcedure 외 임의 공개 라우트 추가 시 게이트 FAIL |
| 1. 인증·인가 (IDOR 차단) | `server/routers/intake.ts:35-70` | **PASS** | consultationId 대신 portalToken 검증으로 타인 인테이크 열람/수정 불가 |
| 1. 인증·인가 (메시지 IDOR 차단) | `server/routers/portalMessages.ts:10-50` | **PASS** | portalToken 검증을 통과한 상담 건의 메시지만 송수신/조회 가능 |
| 1. 인증·인가 (견적 IDOR 차단) | `server/routers/adminQuotes.ts:40-70` | **PASS** | portalToken 검증 및 스프레드 제거, 화이트리스트 필드만 반환 |
| 1. 인증·인가 (만족도/견적 IDOR) | `server/routers/appointments.ts:86-130` | **PASS** | getLatestEstimate/submitSatisfaction/getSatisfaction 모두 portalToken 강제 |
| 1. 인증·인가 (권한 상승 방지) | `server/routers/partnerPortal.ts:31-48` | **PASS** | issueToken을 managerProcedure로 승격하여 agent의 임의 토큰 발급 차단 |
| 2. DB 접근 / WORM 감사로그 | `server/routers/partnerPortal.ts:42-47` | **PASS** | 파트너 포털 전용 링크 발급 시 auditLogs에 불변 WORM 감사로그 기록 |
| 3. 시크릿 fail-closed | `server/db/partnerPortal.ts` | **N/A** | M34b 배치 대상 |
| 4. 입력 검증 | `server/routers/intake.ts:36`, `portalMessages.ts:13` | **PASS** | portalToken 길이를 zod `min(24).max(48)`으로 엄격 제약 |
| 5. 결제·금전 무결성 | `server/routers/adminQuotes.ts:56-68` | **PASS** | DB 원문 문서 스프레드 금지, 견적 필드 명시적 화이트리스트 적용 |
| 6. 남용 방지 (레이트리밋) | `server/routers/portalMessages.ts:22` | **PASS** | 메시지 전송 시 IP 기준 assertRateLimit 적용 |
| 7. 전송·보안 헤더 | `vercel.json` | **N/A** | M34c / M34f 배치 대상 |
| 8. 의존성·빌드 | `package.json` | **N/A** | M34g 배치 대상 |
| 9. 개인정보 마스킹 | `server/db/crm.ts:60` | **PASS** | 만료된 portalToken 조회 차단 및 PII 노출 방지 |

---

## 4. 검증 명령 실행 결과 출력 전문

### (1) scan-public-procedures.mjs
```
> node scripts/harness/scan-public-procedures.mjs
✅ [PASS] 공개 프로시저 허용목록 검증 완료 (총 37개 공인 프로시저 확인)
```

### (2) npm run check (tsc --noEmit)
```
> tsc --noEmit
(Exit Code 0, 0 Errors)
```

### (3) npx vitest run
```
 ✓ server/idor.test.ts (4 tests) 6ms
 Test Files  27 passed (27)
      Tests  165 passed (165)
   Duration  6.31s
```

### (4) node scripts/check-artifacts.mjs M34a
```
✅ [check-artifacts] Batch M34a: PASS (files, grep, wired, absent, maxLines, minCount verified)
```

### (5) npm run harness (17개 게이트 100% PASS)
```
============================================================
🛡️  [COWAY PLATFORM] 검증 하네스 (Verification Harness)
============================================================

📌 1계층: 정적 무결성 & 타입 & 테스트 가드
  ✅ PASS : TypeScript 엄격 컴파일 (tsc --noEmit)
  ✅ PASS : 단위 및 통합 테스트 전건 통과 (vitest run)
  ✅ PASS : 200줄 단일 책임 원칙 준수(래칫)
  ✅ PASS : esbuild 프로덕션 서버 번들링
  ✅ PASS : tRPC 라우터 100% 바인딩
  ✅ PASS : ESM 상대 경로 import .js 확장자 누락 검사
  ✅ PASS : 다국어 사전 키 누락 래칫 검사 (check-i18n)
  ✅ PASS : 상담 컬렉션 리터럴 금지
  ✅ PASS : 공개 프로시저 허용목록

📌 2계층: 비즈니스 산식 & 보안 가드
  ✅ PASS : 파트너스 3.3% 원천징수 정밀 산식 (computeReferralPayout)
  ✅ PASS : 4-Tier Stealth RBAC 권한 매트릭스 (trpc.ts)
  ✅ PASS : 무인증 요청 차단 (런타임 tRPC 호출)
  ✅ PASS : PIPA 전화번호 마스킹 (maskPhoneNumber)
  ✅ PASS : 렌탈 견적 산식 (computeRentalQuote)

📌 3계층: 실무 라이프사이클 E2E 시뮬레이터
  ✅ PASS : 시나리오 1: 상담 락 소유권 및 15분 Stale-Lock 타임아웃 검증
  ✅ PASS : 시나리오 2: 30일 추천인 쿠키 귀속 및 커미션 실제 산식 연동
  ✅ PASS : 시나리오 3: 팀장 강제 잠금 해제 및 WORM 감사로그 검증

------------------------------------------------------------
📊  검증 결과: 총 17개 게이트 중 17개 통과 / 0개 실패 (소요 시간: 21.56초)
------------------------------------------------------------
🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```
