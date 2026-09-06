# HOTFIX 15-C 검증 보고서 (사장 전용 본사 보고용 암호화 xlsx 내보내기)

## 1. 개요 및 요약
- **목적**:
  1. 본사 월간 위탁 보고를 위한 사장 전용 암호화 XLSX 내보내기 라우터(`server/routers/hqReportExport.ts`, `create: presidentProcedure`) 구현.
  2. 본사 접수일(`submittedToHqAt`) 기준 60일 이내 보관 중이며 민감정보 봉투가 존재하는 접수 완료 건만을 대상으로 주민등록번호 원문 포함 추출.
  3. `xlsx-populate` 라이브러리를 통한 AES-256 암호화 XLSX 파일 생성 및 16자리 1회용 난수 비밀번호 발급 (DB 미저장, 클라이언트 1회 표시).
  4. Cloudflare R2 `hq-reports/` 업로드 및 10분 유효 임시 서명 다운로드 URL 발급.
  5. WORM 감사로그 `hq_report.export` 전건 기록 (actor, reason, count, consultationIds, file sha256). 사장님 결정(2026-09-07)에 따라 횟수 제한 없음 (사유 필수 및 감사로그 통제).
  6. 관리자 인박스 상단 전용 모달 버튼(`HqReportExportButton.tsx`) 구현 및 `AdminInbox.tsx` 마운트 (사장/최고관리자만 노출).
  7. 8개 언어(ko, en, ja, zh, vi, th, ms, id) 실번역 키 탑재 및 375px 모바일 반응형 스크린샷 캡처.
- **결과**: `check-artifacts.mjs HOTFIX15-C`, `vitest run server/hqReportExport.test.ts`, `npm run check`, `npm run build`, `npm run harness` 전건 0 에러 통과 (exit code 0).

---

## 2. 수정한 파일 목록 (owns 대조)
- `customer-home/server/routers/hqReportExport.ts` (신규, owns 일치)
- `customer-home/server/routers.ts` (수정, hqReportExportRouter 마운트, owns 일치)
- `customer-home/server/hqReportExport.test.ts` (신규, owns 일치)
- `customer-home/server/db/sensitiveEnvelopes.ts` (수정, batchGetSensitiveEnvelopes 추가, owns 일치)
- `customer-home/client/src/components/admin/HqReportExportButton.tsx` (신규, owns 일치)
- `customer-home/client/src/components/admin/HqReportExportButton.test.tsx` (신규, owns `client/src/components/admin/*.test.tsx` 일치)
- `customer-home/client/src/pages/AdminInbox.tsx` (수정, HqReportExportButton 마운트, owns 일치)
- `customer-home/client/src/locales/*.json` (수정, 8개 언어 파일 19개 i18n 키 추가, owns 일치)
- `customer-home/package.json` (수정, xlsx-populate 추가, owns 일치)
- `customer-home/package-lock.json` (수정, lockfile 갱신, owns 일치)
- `docs/operations-runbook.md` (수정, 섹션 6 본사 보고용 암호화 내보내기 추가, owns 일치)
- `_prod_batches/HOTFIX15-C/**` (신규, testbed, playwright 스크립트, 스크린샷 2종, REPORT.md, owns 일치)

---

## 3. 200줄 단일 책임 원칙 준수 확인
모든 신규 및 수정 파일 200줄 이하 엄격 유지:
- `customer-home/server/routers.ts`: 86 lines
- `customer-home/client/src/components/admin/HqReportExportButton.test.tsx`: 118 lines
- `customer-home/docs/operations-runbook.md`: 116 lines
- `customer-home/server/routers/hqReportExport.ts`: 123 lines
- `customer-home/client/src/components/admin/HqReportExportButton.tsx`: 137 lines
- `customer-home/server/hqReportExport.test.ts`: 160 lines
- `customer-home/client/src/pages/AdminInbox.tsx`: 192 lines
- `customer-home/server/db/sensitiveEnvelopes.ts`: 198 lines

---

## 4. 검증 결과 원문 (Raw Verify Output)

### 4-1. Artifacts Gate (check-artifacts.mjs HOTFIX15-C)
```
> node scripts/check-artifacts.mjs HOTFIX15-C
✅ [check-artifacts] Batch HOTFIX15-C: PASS (files, grep, wired, absent, maxLines, minCount verified)
Exit code: 0
```

### 4-2. Dedicated Unit & Integration Test (vitest run server/hqReportExport.test.ts)
```
> npx vitest run server/hqReportExport.test.ts

 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ server/hqReportExport.test.ts (2 tests) 960ms
   ✓ hqReportExport router > allows president (사장) caller, filters by 60-day limit and envelope existence, logs audit, and generates password-encrypted xlsx 956ms

 Test Files  1 passed (1)
      Tests  2 passed (2)
   Start at  05:46:41
   Duration  3.27s (transform 332ms, setup 15ms, collect 1.73s, tests 960ms, environment 0ms, prepare 115ms)
Exit code: 0
```

### 4-3. TypeScript Strict Type Check (npm run check)
```
> npm run check
> tsc --noEmit

Exit code: 0
```

### 4-4. Production Build (npm run build)
```
> npm run build
> vite build && node esbuild.config.mjs && node scripts/copy-dist.mjs && node scripts/build-i18n-shells.mjs && node scripts/build-sitemap.mjs

vite v7.3.6 building client environment for production...
transforming...
✓ 2560 modules transformed.
rendering chunks...
computing gzip size...
dist/server/index.js  867.2kb
Done in 393ms
[copy-dist] Mirrored local dist/public to local dist
✓ built in 9.26s
Exit code: 0
```

### 4-5. Customer Home Harness (npm run harness)
```
> npm run harness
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
📊  검증 결과: 총 24개 게이트 중 24개 통과 / 0개 실패 (소요 시간: 75.86초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
Exit code: 0
```
