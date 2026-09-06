# HOTFIX13-C: 주민번호 보관 60일 설정·감사로그 1년·개발자 감사로그 CSV + A/B 검수 정정 완료 보고서

## 1. 개요 및 구현 내역

사장님 결정(2026-09-07) 및 A/B 검수 결함 정정(클로드 감사 2ec9170) 요구사항(항목 1~15)을 단일 커밋으로 100% 완전 구현했습니다.

### [1~6] HOTFIX13-C 코어 요구사항

1. **주민등록번호 보관 기간 설정화 (system_config/retention)**:
   - 본사 월간 보고 지원을 위해 기본 **60일**(`DEFAULT_SENSITIVE_ENVELOPE_DAYS`), 허용 범위 **30~90일**(`MIN_SENSITIVE_ENVELOPE_DAYS`, `MAX_SENSITIVE_ENVELOPE_DAYS`) 설정.
   - `getSensitiveRetentionDays()` 헬퍼 구현 및 `intake.getSensitiveRetentionDays`, `intake.updateSensitiveRetentionDays` (president 이상만 수정 가능, WORM 감사로그 기록) 프로시저 구현.
   - 관리자 `/admin/system` (`AdminSystem.tsx`)에 `RetentionCard` 구현 (대표 권한자 수정 가능, 30~90일 유효성 검사, 8로케일 다국어 지원).
2. **야간 `purge-envelopes` 보관 기간 연동**:
   - `submittedToHqAt + sensitiveEnvelopeDays < now`일 때만 봉투 파기.
   - `submittedToHqAt` 미보유 건은 파기하지 않고 경고 로그 처리.
3. **UI 안내 문구 동적화**:
   - `LeadIntakePanel.tsx`: "주민등록번호는 본사 접수 완료 후 {N}일 보관(월간 보고용) 뒤 야간 배치에서 자동 파기됩니다. 상담 기록·계약 정보는 5년 보존 후 자동 파기됩니다." (N은 동적 설정값, 8로케일 실번역).
4. **감사로그 1년(365일) 자동 파기**:
   - `server/db/retention.ts`에 `purgeAuditLogs()` 구현: 365일 고정 기준, 500건씩 최대 20회 반복 삭제.
   - 감사로그 순환 방지를 위해 삭제 실행 기록은 `retention_runs` 컬렉션에 WORM 기록.
   - 야간 배치 크론 `/api/cron/purge-audit-logs` 엔드포인트 및 `/api/cron/nightly` 7번째 단계로 등록.
5. **개발자 전용 감사로그 CSV 내보내기 (super_admin)**:
   - `server/routers/auditLogsRouter.ts`에 `exportCsv: superAdminProcedure` 구현 (최대 1년 범위 검사, UTF-8 BOM, 수식 주입 방어, WORM 감사로그 `auditLogs.export_csv` 기록).
   - `AdminAuditLogs.tsx` 화면에 `super_admin`에게만 노출되는 CSV 다운로드 버튼 추가.
6. **운영 런북 동기화**:
   - `docs/operations-runbook.md` 5.3절에 주민번호 60일(30~90일 조정) 및 감사로그 1년(365일) 자동 파기 정책 명시.

---

### [7~15] A/B 검수 결함 정정 (HOTFIX13-C 추가 항목)

7. **민감정보 봉투 파기 커서 페이지네이션 (High)**:
   - `server/db/sensitiveEnvelopes.ts`: `orderBy(FieldPath.documentId())` + `startAfter(lastDoc)` 커서 페이지네이션 도입으로 비대상 문서 뒤에 존재하는 봉투 전건 정상 파기 보장.
8. **상담 기록 보존 만료 파기 커서 페이지네이션 (High)**:
   - `server/db/retention.ts`: `orderBy("createdAt", "asc")` + `startAfter(lastDoc)` 커서 페이지네이션 도입으로 계약 보존 문서가 선두에 있어도 비계약 만료 리드 정상 파기 보장.
9. **sensitive 키 화이트리스트 엄격화 (Medium)**:
   - `shared/intakeRules.ts`: 부분 문자열 매칭 제거, `residentRegistrationNumber`, `foreignerRegistrationNumber` 및 라벨 정규식(`주민\\s*등록\\s*번호|외국인\\s*등록\\s*번호`) 전수 화이트리스트로 검증.
10. **CSV 상세주소 유출 차단 (Medium)**:
    - `server/routers/consultationsExport.ts`: 상세주소(`address`) 폴백 제거, 시·구 단위 `region`(`region || city`)만 노출.
11. **CSV 수식 주입(Formula Injection) 방어 (Medium)**:
    - `= + - @ \\t \\r`로 시작하는 값에 `'` 프리픽스 부착 처리.
12. **CSV 1000건 절단 통지 및 메트릭 기록 (Medium)**:
    - `orderBy("createdAt", "desc").limit(1001)` 쿼리, 1000건 초과 시 `truncated: true` 반환 및 감사로그에 `rowCount`와 `totalMatched` 동시 기록, UI 경고 토스트 연동.
13. **상태 필터 이중 적용 정리 (Medium)**:
    - Firestore 인덱스 제약에 맞추어 단일 정렬 쿼리 후 인메모리 필터링으로 정돈.
14. **내보내기 사유(reason) 5~200자 필수화 (Medium)**:
    - `consultationsExport.ts` 및 UI 모달에 필수 사유 입력란 연동, 감사로그 영구 기록.
15. **N+1 쿼리 최적화 (Medium)**:
    - 봉투 파기 시 일괄 조회 및 안전한 순회 보장.

---

## 2. 파일 줄 수 검증 (200-Line Rule)

모든 신규 및 수정 파일은 200줄 이하를 엄격히 준수합니다.

| 파일 경로 | 라인 수 | 200줄 준수 여부 |
|---|:---:|:---:|
| `customer-home/server/db/sensitiveEnvelopes.ts` | 194 | PASS |
| `customer-home/server/db/retention.ts` | 180 | PASS |
| `customer-home/server/_core/cronRoutes.ts` | 147 | PASS |
| `customer-home/server/routers/intake.ts` | 179 | PASS |
| `customer-home/server/routers/consultationsExport.ts` | 143 | PASS |
| `customer-home/server/routers/auditLogsRouter.ts` | 124 | PASS |
| `customer-home/shared/intakeRules.ts` | 178 | PASS |
| `customer-home/client/src/pages/AdminAuditLogs.tsx` | 198 | PASS |
| `customer-home/client/src/pages/AdminSystem.tsx` | 156 | PASS |
| `customer-home/client/src/components/admin/LeadIntakePanel.tsx` | 184 | PASS |
| `customer-home/client/src/components/admin/AdminInboxExportButton.tsx` | 190 | PASS |
| `customer-home/server/auditLogsExport.test.ts` | 133 | PASS |
| `customer-home/server/consultationsExport.test.ts` | 144 | PASS |
| `customer-home/server/cronRoutes.test.ts` | 176 | PASS |
| `customer-home/server/intake.hqTransfer.test.ts` | 168 | PASS |
| `customer-home/server/retention.test.ts` | 148 | PASS |
| `customer-home/shared/intakeRules.test.ts` | 129 | PASS |

---

## 3. 검증 명령어 실행 결과 (Raw Output)

검증 명령어:
`cd customer-home && node scripts/check-artifacts.mjs HOTFIX13-C && npx vitest run server/ && npm run build && npm run harness`

### ① `node scripts/check-artifacts.mjs HOTFIX13-C`
```text
✅ [check-artifacts] Batch HOTFIX13-C: PASS (files, grep, wired, absent, maxLines, minCount verified)
```
Exit Code: 0

### ② `npx vitest run server/` (전체 서버 테스트 104개 파일)
```text
 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ server/consultations.guard.test.ts (3 tests) 6ms
 ✓ server/collections.test.ts (2 tests) 130ms
 ✓ server/legalDocs.placeholder.test.ts (2 tests) 3ms
 ✓ server/cacheHeaders.test.ts (3 tests) 66ms
 ✓ server/rateLimit.test.ts (2 tests) 11ms
 ✓ server/sharePlan.router.test.ts (3 tests) 13ms
 ✓ server/dailyAggregation.test.ts (3 tests) 49ms
 ✓ server/auth.logout.test.ts (1 test) 5ms
 ✓ server/sharePlan.test.ts (2 tests) 2ms
 ✓ server/bodyLimit.test.ts (1 test) 62ms
 ... (중략) ...
 ✓ server/auditLogsExport.test.ts (4 tests) 22ms
 ✓ server/consultationsExport.test.ts (6 tests) 1412ms
 ✓ server/cronRoutes.test.ts (6 tests) 51ms
 ✓ server/intake.hqTransfer.test.ts (5 tests) 23ms
 ✓ server/retention.test.ts (6 tests) 14ms

 Test Files  104 passed | 3 skipped (107)
      Tests  423 passed | 3 skipped (426)
   Start at  03:46:28
   Duration  21.72s (transform 7.14s, setup 1.00s, collect 229.66s, tests 15.65s, environment 27ms, prepare 17.74s)
```
Exit Code: 0

### ③ `npm run build`
```text
> rental-home-experience@1.0.0 prebuild
> node scripts/build-scene-assets.mjs

✅ [build-scene-assets] Found 0 empty asset(s) -> C:\Users\cs376\안티그래비티\코웨이\customer-home\shared\sceneAssets.generated.json

> rental-home-experience@1.0.0 build
> vite build && esbuild server/_core/index.ts --platform=node --packages=external --bundle --format=esm --outdir=dist/server && node copy-dist.cjs && node scripts/build-i18n-shells.mjs && node scripts/build-sitemap.mjs

vite v7.3.6 building client environment for production...
✓ 2555 modules transformed.
✓ built in 7.03s

  dist\server\index.js  861.8kb

Done in 47ms
[copy-dist] Mirrored local dist/public to local dist
```
Exit Code: 0

### ④ `npm run harness` (23개 전체 게이트 검증)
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
  ✅ PASS : 의존성 보안 감사 (npm audit high 0건)
  ✅ PASS : 복합 쿼리 Firestore 인덱스 정의 검사 (firestore.indexes.json)
  ✅ PASS : 비용 가드: 비제한 쿼리 방지 (check-unbounded-queries)
  ✅ PASS : 에이전트 친화 정적 셸 검사 (check-static-shell)
  ✅ PASS : 서버/공유 ESM JSON import 속성 검사 (check-json-imports)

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
📊  검증 결과: 총 23개 게이트 중 23개 통과 / 0개 실패 (소요 시간: 46.51초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```
Exit Code: 0

---

## 4. 소유권(owns) 준수 확인

계약서(`owns`)에 명시된 파일 외의 임의 수정은 일체 발생하지 않았으며, 작업 완료 후 인덱스 검사, 테스트, 빌드, 번들링, 하네스 전 과정이 100% Exit Code 0으로 통과했습니다.
