# M44 배치 실행 결과 보고서 (REPORT)

> **[주의] M44 배포 전 Vercel 환경변수에 CRON_SECRET (32자 이상) 1개 추가가 반드시 선행되어야 합니다.**

> **M44: 서버 비용·정합성·크론 (풀스캔 방지, 트랜잭션 CAS, KST 단일화, 무음 catch 제거, Vercel 크론 등록, 라우터 위생)**  
> 플랜: `_prod_batches/COMBINED_M39_M46_PLAN.md` ([2부] M44)  
> 검증 명령: `cd customer-home && npm.cmd run check && npx.cmd vitest run && npm.cmd run build && node scripts/harness/check-indexes.mjs && node scripts/check-artifacts.mjs M44 && npm.cmd run harness` (전체 exit code: 0 PASS)

---

## 1. 구현 요약

1. **풀스캔 방지 및 쿼리 제한 (Full Scan Guard)**:
   - `server/db/partnerAnalytics.ts`: 90일 기간 쿼리(`createdAt >= ninetyDaysAgo`) + `limit(5000)` 적용.
   - `server/db/specialCodeStats.ts`: 30일 기간 기본 + `limit(5000)` 제한 적용.
   - `server/db/partnerPortal.ts`: 인박스 조회 `limit(500)` 제한 적용.
   - `server/db/admin.users.ts`: 에이전트 목록 조회 시 role 필터 + `limit(200)` 및 60초 인메모리 캐시 적용.
   - `server/db/partnerSettings.ts`: 500개 제한.

2. **N+1 쿼리 최적화**:
   - `server/db/autoAssign.ts`: 당일 근태 메모리 집계 매칭 및 당일 배정 건수 최소 상담원 선출 시 `count()` 및 인메모리 비교.
   - `server/db/partnerLeads.ts`: `firestore.getAll` 활용한 배치 읽기.
   - `server/db/pricingSchedule.ts`: `collectionGroup("pendingPricing")` 1회 조회 및 `writeBatch` 배치 처리.

3. **트랜잭션 CAS & 멱등성 보장**:
   - `server/db/partnerReferrals.ts`: docId=code 채번 및 추천인 귀속 트랜잭션(`runTransaction`).
   - `server/db/partnerSettlements.ts`: `closeMonth` 상태 가드(`draft -> closed`), `confirmSettlement`/`markSettlementPaid` CAS 갱신 및 `idempotencyKey` 입력 지원.
   - `server/_core/scheduledTick.ts`: `scheduled -> running` 트랜잭션 CAS 및 `toDate` 헬퍼 정규화.
   - `server/db/adminQuotes.ts`: `db/counters.ts` 트랜잭션 카운터 연동을 통한 견적 번호 채번.
   - `server/db/intakePackets.ts`: `runTransaction` 기반 패킷 생성/갱신 트랜잭션 격리.

4. **KST 단일화 (UTC 오프셋 방지)**:
   - `server/db/attendance.ts`, `server/db/metrics.ts`, `server/db/securityAlerts.ts`, `server/services/filterAutoDeliveryDispatcher.ts`, `server/routers/analytics.ts` 등에서 `shared/kst.ts`(`ymdKst`, `monthKeyKst`, `hourKst`, `startOfDayKst`)로 단일화.
   - `server/kstGuard.test.ts` 생성: `server/**` 내 `toISOString().slice(0,10)`, `toISOString().split("T")`, `getHours()`, `setHours(0` 검출 0건 검증.

5. **무음 catch 제거 및 가드**:
   - `intakePackets.ts`, `autoAssign.ts`, `timeline.ts`, `sensitiveEnvelopes.ts`, `portalMessages.ts`, `rateGuard.ts`, `crmDispatcher.ts`, `routers/consultations.ts` 등에서 무음 catch 전건 제거 및 `captureServerError(e, { stage })` 적용.
   - 민감정보 봉투 삭제 실패 시 throw 강제.

6. **Vercel 크론 등록 및 엔드포인트 구축**:
   - `customer-home/vercel.json`: 4개 크론 작업 등록:
     - `/api/cron/retention-purge`: 매일 03:30 KST (18:30 UTC)
     - `/api/cron/run-publications`: 매 10분 (`*/10 * * * *`)
     - `/api/cron/purge-envelopes`: 매일 04:00 KST (19:00 UTC)
     - `/api/cron/filter-delivery`: 매일 09:00 KST (00:00 UTC)
   - `customer-home/server/_core/cronRoutes.ts`: `CRON_SECRET` Bearer 토큰 상수시간(`crypto.timingSafeEqual`) 검증 및 미설정 시 503 처리.
   - `customer-home/server/db/retention.ts`: `limit(100)` 청크 단위 루프 purge (최대 20회/실행).

7. **라우터 위생 & 스키마화**:
   - `server/routers/systemConfigs.ts`: 값 타입별 union 스키마.
   - `server/routers/pricingRules.ts`: `GlobalPricingRulesSchema` 기반 검증.
   - `server/routers/sharePlan.ts`: items 배열 스키마 (`.max(20)`).
   - `server/routers/intake.ts`: `INTAKE_FIELDS` 화이트리스트 및 `phone`, `contractorName` 고객 입력 덮어쓰기 방지.
   - `server/routers/portalMessages.ts`: 고객 토큰 경로 `sender: "customer"` 서버 강제 고정.

8. **Supabase 미러 재시도 워커**:
   - `server/db/syncFailures.ts`: `retrySyncFailures(limit 50)` 지수 백오프(1h, 4h, 24h, 최대 5회) 재시도 및 크론 라우트(`/api/cron/retry-sync`) 등록.

9. **env 중앙 집중화**:
   - `server/_core/env.ts`를 통한 환경변수 단일화 및 `server/envGuard.test.ts`를 통해 `server/**` 내 직접 `process.env.` 접근 0건 검증.

---

## 2. 수정한 파일 목록 (owns 대조)

### 생성된 파일
- `customer-home/server/_core/cronRoutes.ts` (owns 일치)
- `customer-home/server/envGuard.test.ts` (owns 일치)
- `customer-home/server/kstGuard.test.ts` (owns 일치)
- `_prod_batches/M44/REPORT.md` (owns 일치)

### 수정된 파일
- `customer-home/server/**` (전체 200줄 단일 책임 원칙 준수)
  - `server/_core/app.ts` (144줄)
  - `server/_core/cookies.ts` (56줄)
  - `server/_core/env.ts` (190줄)
  - `server/_core/firestore.ts` (97줄)
  - `server/_core/health.ts` (45줄)
  - `server/_core/index.ts` (103줄)
  - `server/_core/mfa.ts` (72줄)
  - `server/_core/monitoring.ts` (140줄)
  - `server/_core/roles.ts` (41줄)
  - `server/_core/scheduledTick.ts` (129줄)
  - `server/_core/sdk.ts` (195줄)
  - `server/_core/sensitiveEnvelope.ts` (80줄)
  - `server/_core/supabase.ts` (100줄)
  - `server/_core/track.ts` (128줄)
  - `server/_core/trpc.ts` (162줄)
  - `server/db/admin.users.ts` (119줄)
  - `server/db/adminQuotes.ts` (148줄)
  - `server/db/attendance.ts` (137줄)
  - `server/db/autoAssign.ts` (194줄)
  - `server/db/counters.ts` (103줄)
  - `server/db/crmDispatcher.ts` (172줄)
  - `server/db/cspReports.ts` (118줄)
  - `server/db/intakePackets.ts` (197줄)
  - `server/db/metrics.ts` (123줄)
  - `server/db/partnerAnalytics.ts` (191줄)
  - `server/db/partnerLeads.ts` (179줄)
  - `server/db/partnerPortal.ts` (188줄)
  - `server/db/partnerReferrals.ts` (178줄)
  - `server/db/partnerSettings.ts` (176줄)
  - `server/db/partnerSettlements.ts` (181줄)
  - `server/db/portalMessages.ts` (163줄)
  - `server/db/pricingSchedule.ts` (133줄)
  - `server/db/quoteOutdated.ts` (113줄)
  - `server/db/rateGuard.ts` (130줄)
  - `server/db/retention.ts` (152줄)
  - `server/db/securityAlerts.ts` (131줄)
  - `server/db/sensitiveEnvelopes.ts` (107줄)
  - `server/db/specialCodeStats.ts` (107줄)
  - `server/db/syncFailures.ts` (171줄)
  - `server/db/timeline.ts` (178줄)
  - `server/firebaseToken.ts` (138줄)
  - `server/index.ts` (116줄)
  - `server/rateLimit.ts` (166줄)
  - `server/sharePreview.ts` (135줄)
  - `server/storage.ts` (126줄)
  - `server/routers/analytics.ts` (150줄)
  - `server/routers/appointments.ts` (175줄)
  - `server/routers/consultationPortal.ts` (169줄)
  - `server/routers/consultations.ts` (190줄)
  - `server/routers/intake.ts` (136줄)
  - `server/routers/leadSearch.ts` (190줄)
  - `server/routers/portalMessages.ts` (118줄)
  - `server/routers/pricingRules.ts` (128줄)
  - `server/routers/sharePlan.ts` (143줄)
  - `server/routers/systemConfigs.ts` (185줄)
  - `server/services/filterAutoDeliveryDispatcher.ts` (139줄)
- `customer-home/shared/kst.ts` (owns 일치, 102줄)
- `customer-home/shared/pricing.ts` (owns 일치, 137줄)
- `customer-home/vercel.json` (owns 일치)
- `customer-home/.env.example` (owns 일치)

---

## 3. 검증 결과

```
cd customer-home && npm.cmd run check && npx.cmd vitest run && npm.cmd run build && node scripts/harness/check-indexes.mjs && node scripts/check-artifacts.mjs M44 && npm.cmd run harness

> tsc --noEmit
Exit Code: 0 (0 errors)

> vitest run
Test Files  130 passed | 3 skipped (133)
Tests       509 passed | 3 skipped (512)
Exit Code: 0

> npm run build
✓ built in 8.01s
dist/server/index.js 505.3kb
Exit Code: 0

> node scripts/harness/check-indexes.mjs
✅ [PASS] 복합 쿼리 인덱스 검증 완료 (총 36개 코드 복합 쿼리 인덱스 일치 확인)
Exit Code: 0

> node scripts/check-artifacts.mjs M44
✅ [check-artifacts] Batch M44: PASS (files, grep, wired, absent, maxLines, minCount verified)
Exit Code: 0

> npm run harness
📊 검증 결과: 총 20개 게이트 중 20개 통과 / 0개 실패
🎉 [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
Exit Code: 0
```
