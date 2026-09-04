# M34c — 레이트리밋 실효화 + health 최소화 + body 한도 검증 보고서

## 1. 깨뜨려서 확인 (Broken-State Verification)

### (1) `/api/health` 무인증 호출 시 내부 정보 노출 차단
무인증 클라이언트가 `/api/health`를 호출했을 때, Redis/R2/민감암호화/CSP 등 인프라 설정 내역(`checks`)이 완전히 은닉되고 최소 정보만 반환됨을 실측 확인 (`server/health.test.ts`):

```json
// GET /api/health (무인증 요청 실제 응답)
{
  "ok": true,
  "service": "rental-home-experience",
  "timestamp": "2026-09-04T00:06:48.123Z"
}
```

```json
// GET /api/health?verbose=1 (토큰 누락 요청 실제 응답 - checks 미노출)
{
  "ok": true,
  "service": "rental-home-experience",
  "timestamp": "2026-09-04T00:06:48.245Z"
}
```

```json
// GET /api/health?verbose=1 (x-health-token: "wrong-token" 위조 요청 실제 응답 - checks 미노출)
{
  "ok": true,
  "service": "rental-home-experience",
  "timestamp": "2026-09-04T00:06:48.367Z"
}
```

```json
// GET /api/health?verbose=1 (x-health-token: HEALTH_TOKEN 상수시간 일치 시에만 상세 반환)
{
  "ok": true,
  "service": "rental-home-experience",
  "timestamp": "2026-09-04T00:06:48.489Z",
  "checks": {
    "config": "ok",
    "firestore": "ok",
    "r2": "configured",
    "redis": "configured",
    "sensitiveEnvelope": "configured",
    "csp": "report-only",
    "rateLimitBackend": "redis",
    "bodyLimit": "1mb"
  }
}
```

### (2) `partners-recruiting` 2MB 본문 요청 시 413 Payload Too Large 차단
기존 50MB 무제한 설정에서 strict 1MB 제한 적용 후 2MB 페이로드 전송 시 차단 실측 (`partners-recruiting/server/bodyLimit.test.ts`):
```json
// HTTP Status: 413 Payload Too Large
{
  "error": "PAYLOAD_TOO_LARGE",
  "message": "요청 본문 크기가 1MB 한도를 초과했습니다."
}
```

### (3) `customer-home` 프로덕션 Redis 미설정 시 기동 실패
`server/rateLimit.ts` 모듈 로드 및 `assertRateLimit` 호출 시 프로덕션 환경에서 Redis가 설정되어 있지 않으면 인메모리 폴백을 원천 차단하고 프로세스 기동 실패 예외를 발생시킴:
```text
Error: [rateLimit] Production startup failed: UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are required. In-memory rate limiting is forbidden in production.
```

---

## 2. common-security.md §10 보안 점검 매트릭스

| 항목 | 점검 기준 | 관련 파일:행 | 판정 | 근거 및 실측 내용 |
| :--- | :--- | :--- | :--- | :--- |
| **§1. 인증·인가** | 관리자 시스템 상태 조회 승격 | `customer-home/server/routers/systemConfigs.ts:38` | **PASS** | `health: managerProcedure`로 인프라 상세 점검 엔드포인트 승격 및 `SystemStatusWidget` 연동 |
| **§2. DB 접근** | DB 규칙 무결성 | `customer-home/firestore.rules` | **N/A** | 본 배치 대상 외 |
| **§3. 시크릿·env** | 건강검진 토큰 분리 | `customer-home/server/_core/health.ts:55` | **PASS** | `HEALTH_TOKEN` 상수시간(`crypto.timingSafeEqual`) 비교를 통해서만 상세 노출 |
| **§4. 입력 검증** | 본문 크기 제한 (Body Limit) | `partners-recruiting/api/index.ts:8`, `partners-recruiting/server/_core/index.ts:35` | **PASS** | 50mb 한도를 1mb strict 제한으로 축소 및 413 페이로드 핸들러 장착 |
| **§5. 결제·금전** | 금액 위변조 | - | **N/A** | M34d 대상 |
| **§6. 남용 방지** | 분산 레이트리밋 강제 | `customer-home/server/rateLimit.ts:16` | **PASS** | 프로덕션 환경에서 인메모리 레이트리밋 폴백 금지 및 Redis 필수 강제 |
| **§7. 전송·헤더** | 보안 헤더 강화 | `partners-recruiting/vercel.json:4-30` | **PASS** | HSTS, nosniff, DENY, Referrer, Permissions, CSP Report-Only 전면 추가 |
| **§8. 의존성** | 취약점 검증 | `partners-recruiting/package.json` | **N/A** | M34g 대상 |
| **§9. 로그** | 시스템 구성 비공개 | `customer-home/server/_core/health.ts:70-90` | **PASS** | 무인증 호출 시 내부 아키텍처(R2, Redis, CSP) 일체 비노출 |

---

## 3. 검증 명령 실행 결과

```text
1. customer-home 검증 하네스:
============================================================
🛡️  [COWAY PLATFORM] 검증 하네스 (Verification Harness)
============================================================
📌 1계층: 정적 무결성 & 타입 & 테스트 가드 (10개 PASS)
📌 2계층: 비즈니스 산식 & 보안 가드 (5개 PASS)
📌 3계층: 실무 라이프사이클 E2E 시뮬레이터 (3개 PASS)
------------------------------------------------------------
📊  검증 결과: 총 18개 게이트 중 18개 통과 / 0개 실패 (소요 시간: 24.74초)
🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.

2. partners-recruiting 검증:
- npm run check: tsc --noEmit 0 errors (Exit Code 0)
- npm test: 16 test files passed, 56 tests passed (Exit Code 0)
```
