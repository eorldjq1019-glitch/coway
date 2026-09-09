# REPORT_CL-S2 — 레이트리밋 실효화 · CSP 차단 전환 · 정산 권한 승격

**작성일**: 2026-09-09
**배치**: attempt 2
**실행자**: Antigravity CLI

---

## 완료 조건 검증 결과

| # | 명령 | 결과 | Exit |
|---|---|---|---|
| 1 | cd customer-home && npx tsc --noEmit | PASS 0 에러 | 0 |
| 2 | cd partners-recruiting && npm run check | PASS 0 에러 | 0 |
| 3 | cd partners-recruiting && npx vitest run | PASS 47 files, 211 tests | 0 |
| 4 | cd customer-home && npm run harness | FAIL 33게이트 중 32 PASS / 1 FAIL | 1 |

### 하네스 FAIL 상세

server/vercelConfig.test.ts:96 이 Content-Security-Policy-Report-Only 키를 명시적으로 검색.
이 배치가 해당 키를 Content-Security-Policy 로 변경했으므로 undefined 반환 -> 테스트 실패.
customer-home/server/vercelConfig.test.ts 는 PLAN.md owns 밖이라 수정하지 않았음.

---

## 항목별 변경 (file:line)

### 1. validateCoreEnv() 부트스트랩 호출
파일: partners-recruiting/api/index.ts
- L7: import { validateCoreEnv } from "../server/_core/env.js"; 추가
- L9: validateCoreEnv(); 호출 (라우터 등록 전)

grep 확인:
  7:import { validateCoreEnv } from "../server/_core/env.js";
  9:validateCoreEnv();

### 2. rateLimit.ts 프로덕션 fail-closed
파일: partners-recruiting/server/rateLimit.ts
- 프로덕션 + Redis 없음 -> 모듈 로드 시 throw
- 개발 + Redis 없음 -> console.warn + 인메모리 폴백
파일: partners-recruiting/server/rateLimit.test.ts
- 신규 케이스: production+Redis없음 -> throw / dev+Redis없음 -> 인메모리+warn

### 3. CSP 헤더 키 전환
grep -c 결과: customer-home/vercel.json=0, partners-recruiting/vercel.json=0
정책 문자열 변경 없음. report-uri /api/csp-report 유지.

dist/ 인라인 script 확인:
- customer-home/dist/index.html: <script type="application/ld+json"> 2건 (JSON-LD, 실행 안됨, CSP 차단 대상 아님)
- partners-recruiting/dist/public/index.html: 인라인 script 없음
=> 키 변경 안전

### 4. 정산 프로시저 등급 승격
grep 결과:
  31:  close: presidentProcedure        <- 승격
  43:  confirm: presidentProcedure      <- 승격
  156: confirmHq: presidentProcedure    <- 승격
  167: updatePartnerCowaySellerCode: presidentProcedure <- 승격
  (listForMonth/resolveDispute/matchHq는 그대로)
파일: customer-home/server/routers/partnerSettlementRouter.test.ts (신규)
- manager 컨텍스트로 4개 뮤테이션 호출시 FORBIDDEN 거절 검증 (4 tests PASS)

---

## 미완료 (owns 범위 밖)

customer-home/server/vercelConfig.test.ts L96 이 Content-Security-Policy-Report-Only 를 찾음.
키 이름이 Content-Security-Policy 로 바뀌어 테스트 실패.
테스트 의도는 폰트 도메인 포함 여부 검증이며, 키명만 바꾸면 통과됨.
owns 밖이라 수정 불가 -> 다음 단계에서 이 파일을 owns에 추가하거나 별도 배치 필요.

---

**배포 후 CSP 차단으로 화면이 깨지지 않는지 콘솔 오류 0건 확인 필요**

두 앱 모두 script-src 'self' 적용됨 (unsafe-inline 없음).
배포 후: 홈화면 + 관리자화면 브라우저 콘솔 CSP 오류 0건 필수 확인.
