# M34b — 시크릿 fail-closed + 파트너 포털 시크릿 검증 보고서

> **⚠️ [중요 경고] 배포 전 Vercel env 4개 설정 필수**  
> 본 배포 반영 시 프로덕션 환경에서 아래 4개 환경변수가 설정되어 있지 않으면 fail-closed 원칙에 의해 서버 기동이 중단됩니다. 배포 전 반드시 Vercel 환경변수 등록을 완료해야 합니다:
> 1. `PARTNER_PORTAL_SECRET` (32자 이상 고유 시크릿 문자열)
> 2. `UPSTASH_REDIS_REST_URL` (Upstash Redis REST 엔드포인트 URL)
> 3. `UPSTASH_REDIS_REST_TOKEN` (Upstash Redis REST 인증 토큰)
> 4. `SENSITIVE_ENVELOPE_KEY` (base64 인코딩된 32바이트 암호화 키)

---

## 1. 깨뜨려서 확인 (Broken-State Verification)

### (1) 프로덕션 필수 환경변수 누락 시 Fail-Closed 예외 발생 검증
`server/env.test.ts`를 통해 프로덕션 모드(`NODE_ENV=production`)에서 각 시크릿 변수가 누락되거나 규격 미달일 때 즉시 프로세스 기동이 차단되는지 실측 확인:

```text
1. PARTNER_PORTAL_SECRET 누락 시:
   Error: [CONFIG] Production environment validation failed:
   - PARTNER_PORTAL_SECRET must be configured and at least 32 characters long in production.

2. PARTNER_PORTAL_SECRET 32자 미만 시:
   Error: [CONFIG] Production environment validation failed:
   - PARTNER_PORTAL_SECRET must be configured and at least 32 characters long in production.

3. UPSTASH_REDIS_REST_URL 누락 시:
   Error: [CONFIG] Production environment validation failed:
   - UPSTASH_REDIS_REST_URL is required in production.

4. UPSTASH_REDIS_REST_TOKEN 누락 시:
   Error: [CONFIG] Production environment validation failed:
   - UPSTASH_REDIS_REST_TOKEN is required in production.

5. SENSITIVE_ENVELOPE_KEY 누락 시:
   Error: [CONFIG] Production environment validation failed:
   - SENSITIVE_ENVELOPE_KEY is required in production.

6. SENSITIVE_ENVELOPE_KEY 32바이트 미만(16바이트 base64) 시:
   Error: [CONFIG] Production environment validation failed:
   - SENSITIVE_ENVELOPE_KEY must be a valid base64 32-byte key in production.
```

### (2) 서명 불일치 파트너 포털 토큰 검증 시 거부 응답
`PARTNER_PORTAL_SECRET` 폴백 제거 후 위조/서명 불일치 토큰 요청 시:
```json
{
  "error": {
    "message": "링크가 만료되었습니다. 담당자에게 새 링크를 요청하세요",
    "code": -32001,
    "data": {
      "code": "UNAUTHORIZED",
      "httpStatus": 401
    }
  }
}
```
다국어 키 `partnerPortal.linkExpired` 8개 국어 번역 등록 검증 완료:
`ko`, `en`, `ja`, `zh`, `th`, `vi`, `id`, `ms` (`scripts/check-i18n.mjs` PASS)

### (3) 시크릿 스캐너 게이트 실측 (`scripts/harness/secret-scan.mjs`)
하네스 18번째 게이트로 정식 등록되어 코드베이스 내 하드코딩 시크릿 및 `process.env.* || "fallback"` 리터럴 전수 스캔:
```text
🔍 [시크릿 무결성 스캐너] 소스 코드 내 하드코딩 시크릿 및 폴백 검사...
  - 검사 대상 디렉토리: server, client, shared, scripts
✅ [PASS] 시크릿 무결성 및 폴백 방지 검증 완료 (0건 위반)
```

---

## 2. common-security.md §10 보안 점검 매트릭스

| 항목 | 점검 기준 | 관련 파일:행 | 판정 | 근거 및 실측 내용 |
| :--- | :--- | :--- | :--- | :--- |
| **§1. 인증·인가** | 토큰 서명 무결성 및 폴백 금지 | `customer-home/server/db/partnerPortal.ts:16` | **PASS** | `PORTAL_SECRET`의 `|| JWT_SECRET || "fallback"` 리터럴 영구 제거, prod 시 미설정 throw |
| **§2. DB 접근** | WORM 및 Firestore 권한 | `customer-home/firestore.rules` | **N/A** | M34b 범위 외 (기존 deny-all 유지) |
| **§3. 시크릿·env** | Fail-Closed 필수 환경변수 검증 | `customer-home/server/_core/env.ts:90-120` | **PASS** | `PARTNER_PORTAL_SECRET`, `UPSTASH_*`, `SENSITIVE_ENVELOPE_KEY` 누락 시 즉각 기동 중단 |
| **§3. 시크릿 스캔** | 하드코딩 시크릿 리터럴 0건 | `customer-home/scripts/harness/secret-scan.mjs:1-92` | **PASS** | 소스 트리 전수 검사 결과 0건 위반 (하네스 18게이트 등록) |
| **§4. 입력 검증** | 파트너 토큰 유효성 검증 | `customer-home/server/routers/partnerPortal.ts:40,55,75,95` | **PASS** | 서명 틀린 토큰 요청 시 일관된 401 Unauthorized 및 다국어 안내 메시지 반환 |
| **§5. 결제·금전** | 금액 위변조 방지 | `customer-home/server/routers/partnerSettlementRouter.ts` | **N/A** | M34d에서 감사로그 및 정산 보강 예정 |
| **§6. 남용 방지** | 레이트리밋 및 리소스 보호 | `customer-home/server/_core/env.ts:98` | **PASS** | Upstash Redis 환경변수를 프로덕션 필수로 격상 |
| **§7. 전송·헤더** | 보안 헤더 설정 | `customer-home/server/_core/app.ts` | **N/A** | M34c/M34f에서 CSP 및 헤더 강화 예정 |
| **§8. 의존성** | 의존성 취약점 | `customer-home/package.json` | **N/A** | M34g에서 처리 예정 |
| **§9. 로그** | 개인정보 보호 | `customer-home/server/_core/env.ts` | **PASS** | 시크릿 키 값 로깅 없이 누락된 변수명만 안전하게 에러 출력 |

---

## 3. 검증 하네스 실행 결과 (18개 게이트 100% 통과)

```text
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
  ✅ PASS : 시크릿 무결성 및 폴백 방지 검사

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
📊  검증 결과: 총 18개 게이트 중 18개 통과 / 0개 실패 (소요 시간: 21.60초)
------------------------------------------------------------
🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```
