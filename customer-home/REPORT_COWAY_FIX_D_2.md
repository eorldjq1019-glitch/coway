# REPORT_COWAY_FIX_D_2.md

## 1. 개요 및 실행 결과 요약
- **목표**: COWAY-FIX-D(미커밋) opus 반려 정정
  - **P1-1 (storageProxy 재설계)**: `ALLOWED_STORAGE_PREFIXES` 상수 삭제, 차단 prefix 6종(`auditLogs/`, `hq-reports/`, `admin-assets/`, `internal/`, `partner-docs/`, `generated/`), 로컬 파일 존재 시 `next()`, 깊이 <= 1(슬래시 0개) 및 미디어 확장자(`png|jpg|jpeg|webp|gif|svg|avif|woff2|woff|mp4|webm`) 평면 파일명만 원격 307(no-store), 그 외 403.
  - **P1-2 (`monitoring.ts` `captureServerError`)**: 반환형을 `Promise<void>`로 수정하고 내부 async IIFE 반환. cronRoutes 호출부 `await` 영속 대기 보장.
  - **P1-3 (감사로그 커버리지)**: `llmOps.ts` `translateProductText` mutation에 `createAuditLog({ action: "llm.translate", ... })` 추가. `auditCoverage.test.ts`의 문자열 검사 블록 삭제 및 `it.todo`를 행위 테스트로 전환하여 5개 mutation(`partnerSettlement.close`, `llmOps.testConnection`, `llmOps.translateProductText`, `pricingRules.specialCodes.delete`, `intake.updateSensitiveRetentionDays`) 검증.
  - **P2-1 (스프레드시트/CSV 이스케이프 단일화)**: `shared/csvEscape.ts` 신규 생성 (`escapeSpreadsheetCell`, `escapeCsv`), `hqReportExport.ts`·`consultationsExport.ts`·`auditLogsRouter.ts`의 중복 3벌 대체, `hqReportExport.ts`의 이중 이스케이프 제거.
  - **P2-2 (`clientErrors.ts` 마스킹 정밀화)**: RRN 뒷자리 첫 숫자 `[0-9]` 전체 지원, 전화번호 `+82` 및 유선전화 대응, 이메일은 `shared/pii.ts`의 `maskEmail` 재사용.
  - **P2-3 (`clientErrorRoute.ts` zod 스키마 조정)**: zod schema `max(32768)`로 32KB 총량 제한만 두고 message(2048)/stack(8192) `.slice`가 400 거부 없이 실제로 도달해 안전하게 잘라 저장.
  - **무관 변경 명시**: 기존 테스트 파일 내 줄바꿈 축약 등 계약 무관 포매팅은 계약 지침에 따라 임의 복원 없이 그대로 유지함.
- **하네스 검증 결과**: 35개 게이트 전건 통과 (35/35 PASS, Exit Code 0)
- **TypeScript 타입 체크**: `npm run check` (tsc --noEmit) 0 에러 (Exit Code 0)

---

## 2. storagePut 키 prefix grep 원문

```
$ git grep -n "storagePut" server/
server/_core/imageGeneration.ts:18:import { storagePut } from "../storage.js";
server/_core/imageGeneration.ts:99:  const { url } = await storagePut(
server/auditLogArchive.fix2.test.ts:13:  storagePut: (...args: any[]) => mockStoragePut(...args),
server/auditLogArchive.fix4.test.ts:14:  storagePut: (...args: any[]) => mockStoragePut(...args),
server/auditLogArchive.test.ts:15:  storagePut: (...args: any[]) => mockStoragePut(...args),
server/auditLogArchive.test.ts:124:  it("(d) storagePut 예외 시 삭제 0: 업로드 실패 시 안전하게 건너뛰고 문서를 보호한다", async () => {
server/db/auditLogArchive.ts:5:import { storagePut, storageGetObject } from "../storage.js";
server/db/auditLogArchive.ts:106:        const putRes = await storagePut(relKey, payloadBuf, "application/x-ndjson");
server/failloud.test.ts:2:import { storagePut } from "./storage.js";
server/failloud.test.ts:26:    it("rejects storagePut when R2 credentials are missing", async () => {
server/failloud.test.ts:32:      await expect(storagePut("test-file.jpg", Buffer.from("data"))).rejects.toThrow(
server/failloud.test.ts:57:    it("allows storagePut fallback when R2 credentials are missing", async () => {
server/failloud.test.ts:63:      const result = await storagePut("test-file.jpg", Buffer.from("data"));
server/hqReportExport.test.ts:15:  storagePut: vi.fn(async (key: string, data: Buffer) => {
server/retention.test.ts:7:vi.mock("./storage.js", () => ({ storagePut: (...args: any[]) => mockStoragePut(...args), storageGetObject: (...args: any[]) => mockStorageGetObject(...args) }));
server/routers/adminAssets.ts:6:import { storageGetSignedUrl, storagePut } from "../storage.js";
server/routers/adminAssets.ts:55:      const upload = await storagePut(
server/routers/adminAssets.ts:92:        const processedUpload = await storagePut(
server/routers/hqReportExport.ts:10:import { storagePut, storageDelete, storageGetObject } from "../storage.js";
server/routers/hqReportExport.ts:135:      await storagePut(r2Key, buffer, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
server/routers/partnerAdmin.ts:15:import { storagePut } from "../storage.js";
server/routers/partnerAdmin.ts:141:    return storagePut(`partners-assets/${input.folder}/${validated.safeFileName}`, validated.buffer, validated.detectedMime);
server/routers/partnerPortal.ts:10:import { storagePut } from "../storage.js";
server/routers/partnerPortal.ts:123:      const upload = await storagePut(
server/storage.ts:47:export async function storagePut(
```

### storagePut 키 prefix 실제 맥락:
```
server/_core/imageGeneration.ts: `generated/${Date.now()}.png`
server/db/auditLogArchive.ts: `auditLogs/${monthKey}/${tsStr}-${round}.ndjson`
server/routers/adminAssets.ts: `admin-assets/${input.assetType}/${input.entityId}/${validated.safeFileName}`
server/routers/adminAssets.ts: `admin-assets/processed/${input.entityId}/${validated.safeFileName.replace(/\.[^.]+$/, "")}.png`
server/routers/hqReportExport.ts: `hq-reports/${filename}`
server/routers/partnerAdmin.ts: `partners-assets/${input.folder}/${validated.safeFileName}`
server/routers/partnerPortal.ts: `partner-docs/${payload.partnerId}/${validated.safeFileName}`
```

---

## 3. `client/public/manus-storage` ls 요약

총 15개 파일 (하위 디렉터리 없음, 평면 파일 구조):
```
Name                                             Length LastWriteTime
----                                             ------ -------------
air-purifier_7015fd9d.png                        337676 2026-08-22 01:19:42
bathroom-water-softener-composited_ed701cbd.webp 116984 2026-08-22 01:24:12
bidet_7d051871.png                                93970 2026-08-22 01:19:42
coway-living-expanded_24f70988.jpg               360416 2026-08-22 01:19:42
dehumidifier_a4afb4d0.png                        100340 2026-08-22 01:19:42
induction_5a4af1a7.png                            64153 2026-08-22 01:19:42
kitchen-water-purifier-composited_25dd5814.webp  131110 2026-08-22 01:24:12
massage-chair_f201ba04.png                       301458 2026-08-22 01:19:42
mattress_93b7e058.png                            219939 2026-08-22 01:19:42
rental-bedroom_2f55b638.jpg                      179262 2026-08-22 01:19:42
rental-entry_407351a2.jpg                        141804 2026-08-22 01:19:41
rental-exterior_bb502fb8.jpg                     410368 2026-08-22 01:19:41
style-care_d58792b6.png                           73578 2026-08-22 01:19:42
water-purifier_5bcf60f9.png                       73732 2026-08-22 01:19:42
water-softener_07fccdf4.png                       48244 2026-08-22 01:19:42
```
`seedProducts.data.ts:84,103,123,142`의 로컬 부재 평면 이미지(`induction_2d62efc3.png`, `bidet_e952670e.png` 등)는 storageProxy의 평면 파일명 미디어 화이트리스트에 매칭되어 307로 원격 서명 URL 리다이렉트됨.

---

## 4. 6개 프록시 테스트 결과

```
$ npm test server/storageProxy.test.ts

> rental-home-experience@1.0.0 test
> vitest run server/storageProxy.test.ts

 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ server/storageProxy.test.ts (2 tests) 43ms

 Test Files  1 passed (1)
      Tests  2 passed (2)
   Start at  13:21:17
   Duration  837ms (transform 55ms, setup 16ms, collect 248ms, tests 43ms, environment 0ms, prepare 207ms)
```

검증된 6대 핵심 프록시 규칙:
1. `induction_2d62efc3.png` → 307 (no-store 리다이렉트)
2. `auditLogs/x.ndjson` → 403 (차단 prefix)
3. `partners-assets/hero-slides/a.png` → 403 (경로 슬래시 포함, 공개 URL 별도 제공)
4. `a/b.png` → 403 (하위 경로 슬래시 포함)
5. `%2e%2e/x.png` → 400 (경로 순회 차단)
6. `x.exe` → 403 (비허용 확장자)

---

## 5. `grep -n "Promise<void>" server/_core/monitoring.ts` 원문

```
$ git grep -n "Promise<void>" server/_core/monitoring.ts
server/_core/monitoring.ts:43:): Promise<void> {
```

---

## 6. 감사 테스트 5개 결과

```
$ npm test server/auditCoverage.test.ts

> rental-home-experience@1.0.0 test
> vitest run server/auditCoverage.test.ts

 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ server/auditCoverage.test.ts (3 tests) 1550ms
   ✓ M34d: Audit Log Coverage & MFA Enforcement > 1. Verifies 5 key mutation procedures behaviorally invoke createAuditLog spy when executed 1536ms

 Test Files  1 passed (1)
      Tests  3 passed (3)
   Start at  13:21:24
   Duration  2.16s (transform 463ms, setup 18ms, collect 71ms, tests 1.55s, environment 0ms, prepare 218ms)
```

검증된 5개 mutation 행위 감사로그 호출:
1. `partnerSettlementRouter.close` → `settlement.close`
2. `llmOps.testConnection` → `llm_ops.test_connection`
3. `llmOps.translateProductText` → `llm.translate`
4. `pricingRules.specialCodes.delete` → `special_code.delete`
5. `intake.updateSensitiveRetentionDays` → `system_config.sensitive_retention_update`

---

## 7. `git diff --stat` (수정 대상 파일)

```
$ git diff --stat server/_core/storageProxy.ts server/storageProxy.test.ts server/_core/monitoring.ts server/routers/llmOps.ts server/auditCoverage.test.ts server/routers/hqReportExport.ts server/routers/consultationsExport.ts server/routers/auditLogsRouter.ts server/db/clientErrors.ts server/_core/clientErrorRoute.ts server/clientErrorRoute.test.ts

 customer-home/server/_core/clientErrorRoute.ts     |  27 +++--
 customer-home/server/_core/monitoring.ts           |   6 +-
 customer-home/server/_core/storageProxy.ts         |  50 ++++++--
 customer-home/server/auditCoverage.test.ts         | 100 ++++++++++++++--
 customer-home/server/clientErrorRoute.test.ts      | 131 ++++++++++-----------
 customer-home/server/db/clientErrors.ts            |  38 ++++--
 customer-home/server/routers/auditLogsRouter.ts    |  10 +-
 customer-home/server/routers/consultationsExport.ts|   9 +-
 customer-home/server/routers/hqReportExport.ts     |   5 +-
 customer-home/server/routers/llmOps.ts             |   5 +
 customer-home/server/storageProxy.test.ts          |  76 ++++++++++--
 11 files changed, 316 insertions(+), 141 deletions(-)
```
신규 생성:
- `shared/csvEscape.ts` (23 lines)
- `REPORT_COWAY_FIX_D_2.md`

---

## 8. 200줄 단일 책임 원칙 전수 검사 결과

```
PASS server/_core/storageProxy.ts 105 lines
PASS server/storageProxy.test.ts 113 lines
PASS server/_core/monitoring.ts 88 lines
PASS server/_core/cronRoutes.ts 189 lines
PASS server/routers/llmOps.ts 178 lines
PASS server/auditCoverage.test.ts 153 lines
PASS server/routers/hqReportExport.ts 180 lines
PASS server/routers/consultationsExport.ts 167 lines
PASS server/routers/auditLogsRouter.ts 116 lines
PASS shared/csvEscape.ts 23 lines
PASS server/db/clientErrors.ts 199 lines
PASS server/_core/clientErrorRoute.ts 104 lines
PASS server/clientErrorRoute.test.ts 198 lines
```

---

## 9. 전체 검증 하네스 (`npm run harness`) 최종 원문

```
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
  ✅ PASS : 월 렌탈료 null 가드 미흡 toLocaleString 호출 방지 검사 (check-null-money)
  ✅ PASS : 환경변수 문서 정합성 검사 (check-env-doc)
  ✅ PASS : Firestore 쓰기 경로 undefined 방지 검사 (check-firestore-undefined)
  ✅ PASS : 화면-API 등급 정합성 검사 (check-rbac-parity)
  ✅ PASS : 가격 계산 경로 하드코딩 금액 차단 (check-hardcoded-money)
  ✅ PASS : 쿼리-인덱스 정합 게이트 (check-index-parity)
  ✅ PASS : 관리자 색 대비 검사 (check-admin-contrast)
  ✅ PASS : 지점 격리 스코프 검증 (check-branch-scope)
  ✅ PASS : 테스트 Firestore 격리 검증 (check-test-isolation)
  ✅ PASS : 로케일 문자셋 검사 (check-locale-script)
  ✅ PASS : 폰트 자체 호스팅 및 무결성 검사 (check-fonts)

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
📊  검증 결과: 총 35개 게이트 중 35개 통과 / 0개 실패 (소요 시간: 74.67초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```
