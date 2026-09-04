# M34f — CSP 강화 준비 검증 보고서

## 1. 깨뜨려서 확인 (Broken-State Verification)

### (1) script-src 내 'unsafe-inline' 제거 및 정책 드리프트 실시간 차단 실측
`shared/csp.ts`에 정의된 단일 진실 공급원(SSOT)과 `vercel.json`의 헤더 정의를 대조하여, 누군가 임의로 `script-src`에 `'unsafe-inline'`을 삽입하거나 정책이 어긋날 경우 `check-csp.mjs`가 즉각 실패(exit 1)로 차단함을 검증:
```text
❌ [check-csp] vercel.json CSP 헤더가 shared/csp.ts 정의와 일치하지 않습니다 (정책 드리프트).
  vercel.json : default-src 'self'; script-src 'self' 'unsafe-inline'; ...
  shared/csp  : default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; ...
❌ [check-csp] CSP script-src에 'unsafe-inline'이 포함되어 있습니다 (보안 위반).
```

### (2) `/api/csp-report` 16kb 본문 상한 초과 시 413 Payload Too Large 차단
16KB 이상의 비정상/대용량 위반 페이로드를 `/api/csp-report`로 공격 주입 시 413 에러로 즉각 차단:
```json
{
  "error": "PAYLOAD_TOO_LARGE",
  "message": "요청 본문 크기 한도를 초과했습니다."
}
```

### (3) `/api/csp-report` 남용 및 DoS 방지 (분당 120회 레이트리밋 초과 시 429 차단)
무차별적인 브라우저 리포트 폭주 공격 시 레이트리밋 가드가 작동하여 429 응답 반환:
```json
{
  "error": "TOO_MANY_REQUESTS"
}
```

### (4) 관리자 SystemStatusWidget 에 24시간 내 CSP 위반 건수 표시 실측
tRPC `systemConfigs.health` 프로시저에서 `getRecentCspViolationCount(24)`를 조회하여 `SystemStatusWidget`의 보안 가드 영역에 `csp: report-only (N건)` 형태로 위반 추세를 실시간 모니터링할 수 있도록 연동 완료.

---

## 2. common-security.md §10 보안 점검 매트릭스

| 항목 | 점검 기준 | 관련 파일:행 | 판정 | 근거 및 실측 내용 |
| :--- | :--- | :--- | :--- | :--- |
| **§1. 인증·인가** | 관리자 시스템 상태 헬스체크 권한 | `server/routers/systemConfigs.ts:39` | **PASS** | `managerProcedure` 통과 세션만 CSP 위반 통계 및 내부 헬스체크 조회 가능 |
| **§2. DB 접근** | CSP 위반 보고서 7일 TTL 적재 | `server/db/cspReports.ts:40` | **PASS** | `cspReports` 컬렉션에 `expiresAt = now + 7일` 메타데이터 부여하여 7일 후 자동 파기 보장 |
| **§3. 시크릿·env** | 단일 CSP 상수 공유로 시크릿 누출 방지 | `shared/csp.ts:7-38` | **PASS** | `shared/csp.ts` 단일 소스에서 Vercel 헤더와 Helmet 미들웨어 공통 생성 |
| **§4. 입력 검증** | 16kb 파서 상한 및 IP 마스킹 | `server/_core/app.ts:75`, `server/db/cspReports.ts:18` | **PASS** | 16kb 초과 413 차단, 리포터 클라이언트 IP는 `123.45.*.*`로 마스킹 저장 |
| **§5. 결제·금전** | 관련 없음 | `shared/csp.ts` | **N/A** | CSP 정책 배치 |
| **§6. 남용 방지** | CSP 리포트 수집 엔드포인트 DoS 방어 | `server/_core/app.ts:81` | **PASS** | `assertRateLimit("csp-report:ip", 120req/min)` 적용으로 수집 서버 자원 고갈 방지 |
| **§7. 전송·헤더** | script-src 'unsafe-inline' 제거 | `shared/csp.ts:9`, `vercel.json:26` | **PASS** | `script-src 'self'`로 제한하고 Report-Only 수집 후 enforce 모드 전환 대기 |
| **§8. 의존성** | 정적 무결성 스크립트 및 테스트 | `scripts/check-csp.mjs:1-91`, `server/csp.test.ts` | **PASS** | vercel.json ↔ shared/csp.ts 동기화 검사 및 script-src 안전성 4개 테스트 100% PASS |
| **§9. 로그** | 개인정보 배제된 위반 로그 수집 | `server/db/cspReports.ts:30` | **PASS** | PII 없이 violatedDirective, blockedUri, userAgent만 적재 |

---

## 3. 검증 명령 실행 결과

```text
cd customer-home && node scripts/check-csp.mjs && npm run check && npx vitest run && npm run build && node scripts/check-artifacts.mjs M34f && npm run harness

🛡️  [check-csp] CSP 정적 무결성 스캔 시작...
✅ [check-csp] vercel.json ↔ shared/csp.ts 정책 일치 확인
✅ [check-csp] script-src 'unsafe-inline' 완전 제거 및 /api/csp-report 구성 검증 완료
✅ [check-artifacts] Batch M34f: PASS (files, grep, wired, absent, maxLines, minCount verified)

============================================================
🛡️  [COWAY PLATFORM] 검증 하네스 (Verification Harness)
============================================================
📌 1계층: 정적 무결성 & 타입 & 테스트 가드 (10개 PASS)
📌 2계층: 비즈니스 산식 & 보안 가드 (5개 PASS)
📌 3계층: 실무 라이프사이클 E2E 시뮬레이터 (3개 PASS)
------------------------------------------------------------
📊  검증 결과: 총 18개 게이트 중 18개 통과 / 0개 실패 (소요 시간: 20.93초)
🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```
