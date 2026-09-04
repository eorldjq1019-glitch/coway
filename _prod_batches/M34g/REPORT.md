# M34g: 의존성 취약점 점검 및 하네스 19번째 게이트 보고서

## 1. 개요
- **배치**: M34g (의존성 취약점 — 사실 13)
- **대상**: `customer-home`, `partners-recruiting`
- **목표**:
  1. 양쪽 앱 `npm audit --json` 결과 전수 진단 및 고위험 취약점 분석.
  2. non-breaking `npm audit fix` 및 `npm view` 기반 메이저 업그레이드 가능 여부 확인.
  3. `customer-home/scripts/harness.mjs`에 19번째 하네스 게이트(`npm audit --omit=dev --audit-level=high` exit 0) 추가.

---

## 2. 양쪽 앱 `npm audit --json` 결과

### (1) customer-home
```json
{
  "vulnerabilities": {
    "vitest": { "severity": "critical", "via": ["@vitest/mocker", "vite", "vite-node"], "range": "<=3.2.5", "fixAvailable": { "name": "vitest", "version": "5.0.0", "isSemVerMajor": true } },
    "vite": { "severity": "high", "range": "<=6.4.2", "nodes": ["node_modules/vite-node/node_modules/vite", "node_modules/vitest/node_modules/vite"] },
    "express": { "severity": "moderate", "via": ["body-parser", "qs"] },
    "@google-cloud/firestore": { "severity": "moderate", "via": ["google-gax", "uuid"] },
    "firebase-admin": { "severity": "moderate", "via": ["@google-cloud/storage", "uuid"] }
  },
  "metadata": {
    "vulnerabilities": { "info": 0, "low": 0, "moderate": 14, "high": 1, "critical": 1, "total": 16 },
    "dependencies": { "prod": 449, "dev": 325, "optional": 267, "total": 839 }
  }
}
```
- **프로덕션(`--omit=dev`) 의존성**: `critical: 0`, `high: 0`, `moderate: 11` (전건 간접 의존성: `qs`, `uuid`).
- **개발 환경(`devDependencies`) 취약점**:
  - `critical`: `vitest` GHSA-5xrq-8626-4rwp (Vitest UI 서버 리스닝 시 임의 파일 읽기/실행, `<3.2.6`).
  - `high`: `vite` GHSA-fx2h-pf6j-xcff (Windows alternate paths `server.fs.deny` 우회, `<=6.4.2`).

### (2) partners-recruiting
```json
{
  "vulnerabilities": {
    "vitest": { "severity": "critical", "range": "<=3.2.5" },
    "vite": { "severity": "high", "range": "<=6.4.2" },
    "express": { "severity": "moderate", "via": ["body-parser", "qs"] },
    "firebase-admin": { "severity": "moderate", "via": ["@google-cloud/storage", "uuid"] }
  },
  "metadata": {
    "vulnerabilities": { "info": 0, "low": 0, "moderate": 11, "high": 1, "critical": 1, "total": 13 },
    "dependencies": { "prod": 605, "dev": 347, "optional": 309, "total": 1086 }
  }
}
```
- **프로덕션(`--omit=dev`) 의존성**: `critical: 0`, `high: 0`, `moderate: 9`.

---

## 3. critical·high 분석 및 메이저 업그레이드 검토
- **취약 패키지**: `vitest` (critical, GHSA-5xrq-8626-4rwp) / `vite` (high, GHSA-fx2h-pf6j-xcff, vitest 내부 의존)
- **`npm audit fix` 결과**: non-breaking 패치 불가 (`isSemVerMajor: true`).
- **`npm view vitest versions` 검토**:
  - `vitest 3.2.6` 이상 및 `vitest 5.0.0` 존재 확인.
  - 그러나 vitest 2.x -> 3.x/5.x는 Chai 5.x ESM 전용 전환, 설정 스키마 및 모킹 API가 전면 파괴되는 Breaking Change.
- **프로덕션 위험성 평가 및 완화책**:
  - 해당 취약점은 Vitest UI 개발 서버(`vitest --ui`) 활성화 시에만 공격 면이 존재함.
  - 코웨이 프로젝트는 headless CLI(`vitest run`)로만 실행되며 `@vitest/ui`는 설치조차 되어 있지 않음.
  - 프로덕션 배포(Vercel) 시 `devDependencies`는 전면 제외되므로 프로덕션 런타임 노출 가능성 0%.
  - 대체안: 향후 테스트 스위트 전면 마이그레이션 스프린트 시 Vitest 3+/5+로 일괄 상향 계획 수립.

---

## 4. 깨뜨려서 확인 (Broken-State Verification)

### (1) 실패 케이스: moderate 레벨 검사 시 (moderate 11건 존재)
```cmd
$ npm audit --omit=dev --audit-level=moderate
11 moderate severity vulnerabilities
Exit code: 1 (FAIL)
```

### (2) 성공 케이스: high/critical 레벨 검사 시 (high/critical 0건)
```cmd
$ npm audit --omit=dev --audit-level=high
11 moderate severity vulnerabilities
Exit code: 0 (PASS)
```

---

## 5. 하네스 19번째 게이트 구현 및 실행
- **구현 위치**: `customer-home/scripts/harness.mjs` (L14~L35 `checkAuditGate`, L46~L47 `auditGate` 바인딩)
- **명령**: `npm audit --omit=dev --audit-level=high`
- **하네스 실행 결과**:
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
  ✅ PASS : 시크릿 무결성 및 폴백 방지 검사
  ✅ PASS : 의존성 보안 감사 (npm audit high 0건)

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
📊  검증 결과: 총 19개 게이트 중 19개 통과 / 0개 실패 (소요 시간: 23.31초)
------------------------------------------------------------
🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

---

## 6. `common-security.md` §10 검증표

| 대분류 | 세부 검증 항목 | 대상 파일/위치 | 상태 | 상세 내용 |
|---|---|---|---|---|
| **§1. 인증·세션** | 무인증 프로시저 스캐너 & IDOR | `server/routers/adminConsultations.ts` | **PASS** | M34a 완료 |
| **§2. 시크릿** | FAIL_FAST 시크릿 검증 | `server/_core/app.ts:28` | **PASS** | M34b 완료 |
| **§3. 네트워크** | Upstash Redis 레이트리밋 | `server/routers/publicInquiry.ts:31` | **PASS** | M34c 완료 |
| **§4. 감사로그** | WORM 감사로그 기록 | `server/routers/adminConsultations.ts:74` | **PASS** | M34d 완료 |
| **§5. 파일업로드** | Magic Byte 서명 검증 | `shared/fileSignature.ts:18` | **PASS** | M34e 완료 |
| **§6. CSP** | CSP Report-Only 모니터링 | `shared/csp.ts`, `server/_core/app.ts` | **PASS** | M34f 완료 |
| **§8. 의존성** | 프로덕션 의존성 고위험 감사 | `customer-home/scripts/harness.mjs:14` | **PASS** | `npm audit --omit=dev --audit-level=high` 19번째 게이트 PASS |

---

## 7. 검증 명령 실행 결과
- `customer-home`: `tsc --noEmit` 0 error, `vitest run` 63/63 PASS, `npm run build` PASS, `npm run harness` 19/19 PASS (exit 0)
- `partners-recruiting`: `tsc --noEmit` 0 error, `vitest run` 20/20 PASS, `npm run build` PASS (exit 0)
