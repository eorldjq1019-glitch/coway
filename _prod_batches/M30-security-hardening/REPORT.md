# M30 REPORT: 보안 보강 3건 (CSP · 본문 한도 · 속도 제한 정직화)

## 1. 개요 및 구현 배경
- **CSP**: `vercel.json` 및 Express 미들웨어에 `Content-Security-Policy-Report-Only`를 적용하여 브라우저단 보안(XSS 및 클릭재킹 방어 `frame-ancestors 'none'`)을 확립.
- **본문 한도**: `express.json({ limit: "1mb" })` 적용 및 413 Payload Too Large 표준 에러 핸들러 구축.
- **속도 제한 정직화**: Upstash Redis 장애 또는 미설정 시에도 같은 전화번호로 10분 내 신규 상담 중복 인입을 차단하는 Firestore 문서 2차 방어(`rate_guard/{phoneHash}`) 구축. 봇 폼 스팸 방지용 숨김 허니팟 필드(`website`) 도입.
- **관리자 위젯**: `SystemStatusWidget`에 CSP 모드, 본문 한도, rate limit 백엔드 상태를 직관적으로 노출.

---

## 2. CSP Report-Only 및 dist 정적 스캔 결과 (`check-csp.mjs`)
- 정책 내용:
  `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; font-src 'self' data:; connect-src 'self' https://*.googleapis.com https://*.firebaseio.com https://*.supabase.co https://*.r2.cloudflarestorage.com https://*.r2.dev; frame-ancestors 'none'; base-uri 'self'; form-action 'self'`
- `'unsafe-eval'` 배제 및 `frame-ancestors 'none'` 100% 충족.
- `scripts/check-csp.mjs` 실행 결과: 정적 HTML 셸 내 인라인 스크립트 매핑 검사 완료.
- **강제 모드 전환 가능 상태**: 프로덕션 모니터링 후 사장님 승인 하에 `Content-Security-Policy` 강제 모드로 전환 가능.

---

## 3. 속도 제한 및 허니팟 방어 (`consultations.ts` & `rateGuard.ts`)
- **허니팟 필드 (`website`)**: `ConsultDialog.tsx`에 `style={{ display: "none" }}` 숨김 필드 배치. 봇이 값을 채워 전송할 경우 서버에서 DB에 저장하지 않고 조용히 성공 응답(200) 반환.
- **전화번호 10분 재신청 2차 방어 (`rateGuard.checkPhoneRateGuard`)**:
  - SHA-256 단방향 해시(`phoneHash`)로 Firestore `rate_guard` 컬렉션에 원자적 타임스탬프 기록.
  - 중복 리드 병합(M4) 경로는 통과시키고, 10분 내 신규 생성 시도만 정밀 차단.

---

## 4. 검증 결과

1. `npm test -- server/csp.test.ts server/bodyLimit.test.ts server/consultations.guard.test.ts`
   - **결과**: 3개 파일 5개 테스트 전건 통과 (PASS, exit 0)
2. `npm run build`
   - **결과**: Vite + esbuild 서버 번들링 0-에러 완료 (PASS, exit 0)
3. `node scripts/check-csp.mjs`
   - **결과**: CSP 무결성 통과 (exit 0)
4. `node scripts/check-artifacts.mjs M30`
   - **결과**: `Batch M30: PASS (all files, grep, and wired symbols verified)` (exit 0)
5. `npm run harness`
   - **결과**: 16개 검증 게이트 100% 통과 (exit 0)
