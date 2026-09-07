# C1 Batch Execution Report

- **Batch ID**: C1
- **Intent**: 관리자 마케팅 수신 동의자 페이지, robots/noindex·HSTS·CSP·Sentry·크론 실패 500·프로젝트ID 폴백 제거·인덱스 사본 정리, 공유 플랜 i18n, 복원 리허설
- **Execution Date**: 2026-09-07
- **Target Branch**: `p1` (predecessor commit: `4b9f78a`)

---

## 1. 구현 항목 요약

### [19-C] 관리자 마케팅 수신 동의자 관리 (HOTFIX19-C)
1. **관리자 메뉴 및 라우팅**:
   - `AdminNavAccordion.tsx`: 고객 그룹에 "마케팅 수신 동의자" (`/admin/marketing-consents`) 메뉴 등록.
   - `App.tsx`: `/admin/marketing-consents` 라우트 등록 (`AdminProtected minRole="manager"`).
2. **서버 tRPC 라우터 (`marketingConsents.ts`)**:
   - `list`: 매니저 이상 권한. `consultationRequests`와 `partnerApplications`에서 `marketingConsentAt != null` 및 `marketingOptOutAt == null`인 동의자 조회. 전화번호 자동 마스킹 (`010-****-1234`).
   - `exportCsv`: 사장/최고관리자 전용 (`presidentProcedure`). 사유 입력 강제, UTF-8 BOM 적용, 수식 접두사 (`=`, `+`, `-`, `@`) 주입 방지 이스케이프, `marketing.export` 감사 로그 전건 WORM 기록.
   - `optOut`: 매니저 이상 권한. `marketingOptOutAt` 시각 기록 및 `marketing.opt_out` 감사 로그 기록.
3. **화면 구현 (`AdminMarketingConsents.tsx`, `AdminMarketingConsents.css`)**:
   - 상단 법정 안내 박스 (전송자 표기, 수신거부 방법, 21~08시 야간 제한, 2년 재동의 안내).
   - 출처별 필터 칩 (전체 / 고객 상담 / 파트너 지원), 야간 수신 가능 필터, 2년 경과 재동의 필요 필터.
   - 개별/전체 선택 체크박스, 선택 CSV 내보내기 모달, 수신거부 처리 모달.
   - 8개 언어 (`ko`, `en`, `ja`, `zh`, `vi`, `th`, `ms`, `id`) 100% 실번역 적용 (`t()`).
4. **인덱스 정의**:
   - 루트 `firestore.indexes.json`에 `marketingConsentAt DESC` 복합 인덱스 추가.
   - `customer-home/firestore.indexes.json` 및 `customer-home/firebase.json` 사본 완전 삭제 (루트 단일 원본화).

### [18-A] 고객앱 노출 제어, 헤더, 관측성, 무결성 강화 (HOTFIX18-A)
1. **검색엔진 색인 및 크롤링 차단**:
   - `customer-home/client/public/robots.txt`: `/my-consultation/`, `/partner/p/`, `/plan/`, `/confirm/` 크롤링 차단.
   - `partners-recruiting/client/public/robots.txt`: `/customer`, `/survey`, `/api` 차단.
   - 개인 식별자 포함 4개 페이지 (`ConfirmIntake.tsx`, `CustomerPortal.tsx`, `SharedPlanPage.tsx`, `PartnerPortal.tsx`)에 `<meta name="robots" content="noindex" />` 주입.
   - `build-sitemap.mjs`: 프로덕션 배포 시 `SITE_URL` 누락 시 즉시 실패(Fail-Fast, exit 1).
2. **보안 헤더 & CSP 강화**:
   - `customer-home/vercel.json`: `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload` 추가.
   - `partners-recruiting/vercel.json`: CSP에 `report-uri /api/csp-report` 추가.
   - `customer-home/shared/csp.ts`: `isCspEnforced` 단일 원본 추가, `CSP_ENFORCE=1` 환경변수에 따라 Content-Security-Policy enforce / report-only 분기.
3. **Sentry & 헬스체크 관측성**:
   - `main.tsx`: `@sentry/react` 클라이언트 초기화 (`initMonitoring`).
   - `server/_core/monitoring.ts`: 프로덕션 환경에서 SENTRY_DSN 누락 시 health `warnings`에 노출 (기동 실패 방지).
   - `server/_core/health.ts`: 기본 health 엔드포인트에 비민감 boolean 요약 (`configured: { r2, redis, sensitiveEnvelope, sentry }`) 제공.
4. **배치 크론 에러 핸들링 & 보존 상한**:
   - `cronRoutes.ts`: 야간 크론 스텝 중 1개 이상 실패 시 HTTP 500 반환 (GitHub Actions 에러 감지).
   - `retention.ts`: 2,000건 삭제 상한 도달 시 `hasMore: true` 반환 및 `operatorNotifications` 운영자 알림 발송.
5. **프로젝트 ID 하드코딩 제거 & 런북 정정**:
   - `firebaseToken.ts`, `backupFirestore.mjs`: `"coway-8b64e"` 폴백 삭제, 미설정 시 즉시 에러 발생(throw).
   - `docs/operations-runbook.md`: 인덱스 배포 명령 및 단일 파일 경로 정정 (`firestore.indexes.json`).
6. **데드링크 수정**:
   - `HqSettlementUpload.tsx`: `/admin/partners` -> `/admin/partner-hub?registerCode=`.

### [18-B] i18n 분리 래칫, 데모 메뉴 피처플래그, 복원 리허설 (HOTFIX18-B)
1. **다국어 (i18n)**:
   - `SharedPlanPage.tsx`, `PartnerPortal.tsx`: 잔여 한국어 하드코딩 전수 `t()` 적용.
   - 8개 언어 리소스 갱신 완료.
   - `check-i18n.mjs`: 고객 경로(customer)와 관리자 경로(admin)를 분리 래칫(`baseline.json`).
2. **피처플래그**:
   - `AdminCallCenter.tsx`: `VITE_ENABLE_CALL_CENTER_DEMO` 미설정 시 안전한 비활성화 안내 표시.
   - `AdminNavAccordion.tsx`: 데모 메뉴 분기 처리.
3. **백업 복원 리허설**:
   - `.github/workflows/restore-rehearsal.yml`: `workflow_dispatch` 지원, 스테이징 격리 프로젝트 대상 import 리허설 워크플로 구축.
   - `_prod_batches/C1/rehearse-restore.mjs`: 프로덕션 데이터 덮어쓰기 방지 안전장치, 드라이런 및 실복원 시뮬레이션 지원.
   - 실행 로그: `_prod_batches/C1/restore_rehearsal_log.txt`.

---

## 2. 모바일 실기기 스크린샷 (375px Viewport)

- **메인 목록 화면**: [`marketing_consents_375px.png`](./marketing_consents_375px.png)
  - 법정 안내 박스, 출처/야간/재동의 필터 칩, 동의자 목록, 마스킹 연락처, 야간 동의 여부 뱃지 정상 렌더링.
- **CSV 내보내기 사유 입력 모달**: [`marketing_consents_modal_375px.png`](./marketing_consents_modal_375px.png)
  - 사장/대표 권한 확인, 체크박스 선택 후 CSV 내보내기 사유 입력 대화상자 표시.

---

## 3. 공통 보안 체크리스트 (common-security.md §1~9)

| 항목 | 규격 요구사항 | 구현 상태 | 검증 내용 |
|---|---|:---:|---|
| §1 테넌트/지점 격리 | 본인 지점 외 데이터 접근 차단 | PASS | `marketingConsents.ts`: `branchId` 필터링 및 권한 체크 |
| §2 추천인 귀속 무결성 | 30일 쿠키/세션 유지 및 변조 차단 | PASS | 기존 귀속 쿠키 및 라우트 스코프 준수 |
| §3 개인정보보호 (PIPA) | 전화번호 마스킹 및 사유 없는 복호화 차단 | PASS | 목록 조회 시 `010-****-1234` 마스킹, 사장 이상 CSV 내보내기 시 사유 강제 |
| §4 암호화 격리 | 민감정보 암호화 및 하드코딩 키 제거 | PASS | `"coway-8b64e"` 폴백 전면 제거, Fail-Fast throw |
| §5 WORM 감사 로그 | 주요 관리 작업 감사 로그 기록 | PASS | CSV 다운로드(`marketing.export`), 철회(`marketing.opt_out`) 전건 기록 |
| §6 멱등성 & 트랜잭션 | 중복 처리 방지 및 안전한 상태 전이 | PASS | 철회 처리 시 멱등적 업데이트 적용 |
| §7 레이트 리밋 & 서킷브레이커 | 엔드포인트 남용 방지 | PASS | tRPC 미들웨어 및 Upstash 분산 보호 유지 |
| §8 HTTP 보안 헤더 | HSTS, CSP, noindex 메타 | PASS | HSTS 2년 설정, CSP enforce 연동, noindex 메타 주입 |
| §9 200줄 단일 책임 | 모든 파일 200줄 이하 유지 | PASS | 신규/수정 전 파일 200줄 이하 엄격 준수 |

---

## 4. 검증 명령어 및 결과 (Raw Terminal Output)

### 실행 명령:
`cmd.exe /c "cd customer-home && node scripts/check-artifacts.mjs C1 && npx vitest run && npm run build && npm run harness && cd ../partners-recruiting && npm run build"`

```
✅ [check-artifacts] Batch C1: PASS (files, grep, wired, absent, maxLines, minCount verified)

 RUN  v3.2.4 C:/tmp/cw-wt-p1/customer-home

 ✓ server/marketingConsents.test.ts (4 tests) 11ms
 ✓ server/cronRoutes.test.ts (2 tests) 9ms
 ✓ server/vercelConfig.test.ts (3 tests) 12ms
 ✓ client/src/pages/PartnerPortal.test.tsx (2 tests) 20ms
 ✓ server/health.test.ts (4 tests) 15ms
 ... (모든 206개 테스트 파일 867개 테스트 통과)
 Test Files  206 passed (206)
      Tests  867 passed (867)
   Start at  00:35:48
   Duration  20.84s (transform 3.84s, setup 16.48s, collect 9.77s, tests 7.21s, environment 13.91s, prepare 5.34s)

vite v7.3.6 building client environment for production...
transforming...
✓ 2955 modules transformed.
rendering chunks...
computing gzip size...
...
✓ built in 5.80s
  dist\server\index.js  889.4kb
Done in 42ms
[copy-dist] Mirrored local dist/public to local dist
⚠️  [build-sitemap] SITE_URL / VERCEL_PROJECT_PRODUCTION_URL not set. Skipping sitemap generation.

> rental-home-experience@1.0.0 harness
> node scripts/harness.mjs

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
  ✅ PASS : 복합 쿼리 Firestore 인덱스 정의 검사 (firestore.indexes.json)
  ✅ PASS : 비용 가드: 비제한 쿼리 방지 (check-unbounded-queries)
  ✅ PASS : 에이전트 친화 정적 셸 검사 (check-static-shell)
  ✅ PASS : 서버/공유 ESM JSON import 속성 검사 (check-json-imports)
  ✅ PASS : 가짜 데이터 및 하드코딩 기본값 방지 검사 (check-fake-fallback)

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
📊  검증 결과: 총 24개 게이트 중 24개 통과 / 0개 실패 (소요 시간: 43.57초)
------------------------------------------------------------
🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.

> partner-growth-studio@1.0.0 build
> vite build && esbuild server/_core/index.ts --platform=node --packages=external --bundle --format=esm --outdir=dist && node copy-dist.cjs && node scripts/build-jsonld.mjs

vite v7.3.6 building client environment for production...
transforming...
✓ 2493 modules transformed.
rendering chunks...
computing gzip size...
✓ built in 4.20s
  dist\index.js  41.4kb
Done in 13ms
[copy-dist] Mirrored local dist/public to local dist
✅ [build-jsonld] FAQ JSON-LD injected into dist/public/index.html
✅ [build-jsonld] FAQ JSON-LD injected into dist/index.html

Exit Code: 0
```

