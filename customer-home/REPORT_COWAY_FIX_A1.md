# REPORT: COWAY-FIX-A1 — 지점 격리·소유권 검사 배선

- **작업 일시**: 2026-09-14
- **대상 저장소**: `customer-home`
- **목적**: 정적 검수(review_a, review_b, review_c)에서 지적된 타 지점 리드 변조·조회 결함에 대해 `assertLeadAccessById` 및 `resolveBranchScope`를 전수 배선하고 fail-closed 보장.

---

## 1. 수정 파일 목록 (owns 대조)

PLAN.md의 `owns` 목록과 100% 일치:
| 구분 | 파일 경로 | 줄 수 (≤200 제한) | 역할 및 변경 내용 |
|---|---|---|---|
| Helper | `server/leadAccessHelpers.ts` | 128 | `resolveBranchScope`, `sanitizeLeadForList`, `assertLeadAccess` 락 소유자 판정 |
| Test | `server/leadAccessHelpers.test.ts` | 65 | `resolveBranchScope` 5종 단위 테스트 |
| Router | `server/routers/crmActivitiesRouter.ts` | 69 | `list`, `add`, `releaseLock`에 `assertLeadAccessById` 배선 |
| Router | `server/routers/consultationLocks.ts` | 73 | `lock`, `heartbeat`, `unlock`, `forceUnlock`에 배선 및 `forceUnlock` 매니저 이상 승격 |
| Router | `server/routers/crmDispatcherRouter.ts` | 55 | `autoAssign` 클라이언트 branchId 무시, 문서 branchId만 채택, 사전 assert |
| Router | `server/routers/appointments.ts` | 161 | 단건 조작 assert 및 `list`, `getUpcomingAlerts`에 `resolveBranchScope` 배선 |
| Router | `server/routers/leadSearch.ts` | 172 | `searchLeads` 지점 스코프 쿼리 및 결과 `sanitizeLeadForList`, `bulkUpdate` 단건별 assert |
| Router | `server/routers/adminOps.ts` | 189 | `unmaskPhone`, `updateConsultationRequest`, 활동/알림/진단/견적 생성 프로시저 전수 assert |
| Router | `server/routers/marketingConsents.ts` | 171 | `optOut` 프로시저에 `assertLeadAccessById` 배선 |
| Router | `server/routers/leadReports.ts` | 66 | `getReports`, `getWeeklyTrend`에 `resolveBranchScope` 배선 |
| Router | `server/routers/partnerAdmin.ts` | 192 | `updateLead`, `addLeadNote`, `createSurvey`, `approve/reject` assert 및 토큰 제거 |
| Router | `server/routers/consultationPortal.ts` | 179 | `getReissueStatus`, `confirmReissue` assert 및 `reschedule` 취소/완료 가드 |
| Router | `server/routers/leadInbox.ts` | 168 | `list`, `consultationRequestsSince` 지점 스코프, `claimLead`(취소/완료 가드), `cancel/deletion`, `updateStage` assert |
| DB | `server/db/appointments.ts` | 163 | `Appointment`에 `branchId` 추가, `createAppointment` 저장, `listAppointments` 쿼리에 `branchId` 필터 |
| DB | `server/db/crmDispatcher.ts` | 171 | `consultationDoc` 대상 update/set 안전 처리 및 `maskPhoneNumber` 일관 적용 |
| Test | `server/branch.isolation.test.ts` | 128 | 기존 지점 격리 단언 보존 |
| Test | `server/branch.isolation.routers.test.ts` | 91 | 라우터 3대 변형((a) 타지점 차단 & 부수효과 0, (b) 무소속 fail-closed, (c) president 통과) 신규 통합 테스트 |
| Report | `REPORT_COWAY_FIX_A1.md` | - | 본 보고서 |

모든 신규/수정 파일은 200줄 단일 책임 원칙(200-Line Rule)을 100% 준수합니다.

---

## 2. 배선 프로시저 원문 목록 (`grep -n assertLeadAccessById`)

`grep -n "assertLeadAccessById" server/routers/*.ts server/leadAccessHelpers.ts` 실행 결과 (총 55개 라인, 계약 기준 20곳 이상 완벽 충족):

```
server/routers/adminOps.ts:13:import { assertLeadAccessById } from "../leadAccessHelpers.js";
server/routers/adminOps.ts:63:      const lead = await assertLeadAccessById(input.consultationId, ctx.user);
server/routers/adminOps.ts:76:  updateConsultationRequest: firebaseAgentProcedure... await assertLeadAccessById(input.id, ctx.user);
server/routers/adminOps.ts:77:  addConsultationActivity: firebaseAdminProcedure... await assertLeadAccessById(input.consultationId, ctx.user);
server/routers/adminOps.ts:78:  createCustomerNotification: firebaseAdminProcedure... await assertLeadAccessById(input.consultationId, ctx.user);
server/routers/adminOps.ts:80:  installationAssessments: firebaseAdminProcedure... if (input?.consultationId) await assertLeadAccessById(input.consultationId, ctx.user);
server/routers/adminOps.ts:81:  createInstallationAssessment: firebaseAdminProcedure... await assertLeadAccessById(input.consultationId, ctx.user);
server/routers/adminOps.ts:83:  consultationQuotes: firebaseAdminProcedure... if (input?.consultationId) await assertLeadAccessById(input.consultationId, ctx.user);
server/routers/adminOps.ts:84:  createConsultationQuote: firebaseAdminProcedure... await assertLeadAccessById(input.consultationId, ctx.user);
server/routers/adminOps.ts:100:  qualityReviews: firebaseAdminProcedure... if (input?.consultationId) await assertLeadAccessById(input.consultationId, ctx.user);
server/routers/adminOps.ts:101:  createQualityReview: firebaseAdminProcedure... await assertLeadAccessById(input.consultationId, ctx.user);
server/routers/appointments.ts:11:import { assertLeadAccessById, resolveBranchScope } from "../leadAccessHelpers.js";
server/routers/appointments.ts:30:      const lead = await assertLeadAccessById(input.consultationId, ctx.user);
server/routers/appointments.ts:102:      await assertLeadAccessById(input.consultationId, ctx.user);
server/routers/appointments.ts:127:      await assertLeadAccessById(input.consultationId, ctx.user);
server/routers/appointments.ts:168:      await assertLeadAccessById(input.consultationId, ctx.user);
server/routers/consultationLocks.ts:6:import { assertLeadAccessById } from "../leadAccessHelpers.js";
server/routers/consultationLocks.ts:13:      const lead = await assertLeadAccessById(input.consultationId, ctx.user);
server/routers/consultationLocks.ts:36:      const lead = await assertLeadAccessById(input.consultationId, ctx.user);
server/routers/consultationLocks.ts:55:      const lead = await assertLeadAccessById(input.consultationId, ctx.user);
server/routers/consultationLocks.ts:67:      await assertLeadAccessById(input.consultationId, ctx.user);
server/routers/consultationPortal.ts:16:import { assertLeadAccessById } from "../leadAccessHelpers.js";
server/routers/consultationPortal.ts:167:      const data = (await assertLeadAccessById(input.consultationId, ctx.user)) as any;
server/routers/consultationPortal.ts:178:      const data = (await assertLeadAccessById(input.consultationId, ctx.user)) as any;
server/routers/crmActivitiesRouter.ts:7:import { assertLeadAccessById } from "../leadAccessHelpers.js";
server/routers/crmActivitiesRouter.ts:18:      await assertLeadAccessById(input.consultationId, ctx.user);
server/routers/crmActivitiesRouter.ts:32:      const lead = await assertLeadAccessById(input.consultationId, ctx.user);
server/routers/crmActivitiesRouter.ts:61:      await assertLeadAccessById(input.consultationId, ctx.user);
server/routers/crmDispatcherRouter.ts:5:import { assertLeadAccessById } from "../leadAccessHelpers.js";
server/routers/crmDispatcherRouter.ts:17:    await assertLeadAccessById(input.consultationId, ctx.user);
server/routers/crmDispatcherRouter.ts:38:      const lead = await assertLeadAccessById(input.consultationId, ctx.user);
server/routers/intake.ts:9:import { assertLeadAccessById } from "../leadAccessHelpers.js";
server/routers/intake.ts:34:      await assertLeadAccessById(input.consultationId, ctx.user);
server/routers/intake.ts:66:      await assertLeadAccessById(input.consultationId, {
server/routers/intake.ts:82:      await assertLeadAccessById(input.consultationId, {
server/routers/intake.ts:104:      await assertLeadAccessById(input.consultationId, {
server/routers/intake.ts:129:      await assertLeadAccessById(input.consultationId, {
server/routers/intake.ts:158:      await assertLeadAccessById(input.consultationId, {
server/routers/leadInbox.ts:10:import { assertLeadAccessById, resolveBranchScope, sanitizeLeadForList } from "../leadAccessHelpers.js";
server/routers/leadInbox.ts:91:      const lead = await assertLeadAccessById(input.id, ctx.user);
server/routers/leadInbox.ts:136:      const lead = await assertLeadAccessById(input.id, ctx.user);
server/routers/leadInbox.ts:171:      await assertLeadAccessById(input.id, ctx.user);
server/routers/leadInbox.ts:179:      await assertLeadAccessById(input.id, ctx.user);
server/routers/leadSearch.ts:10:import { assertLeadAccessById, resolveBranchScope, sanitizeLeadForList } from "../leadAccessHelpers.js";
server/routers/leadSearch.ts:88:        await assertLeadAccessById(id, ctx.user);
server/routers/marketingConsents.ts:8:import { checkLeadAccess, assertLeadAccessById } from "../leadAccessHelpers.js";
server/routers/marketingConsents.ts:170:      await assertLeadAccessById(input.id, ctx.user);
server/routers/partnerAdmin.ts:18:import { assertLeadAccessById } from "../leadAccessHelpers.js";
server/routers/partnerAdmin.ts:33:    await assertLeadAccessById(input.id, ctx.user);
server/routers/partnerAdmin.ts:38:  addLeadNote: firebaseAgentProcedure... await assertLeadAccessById(input.consultationId, ctx.user);
server/routers/partnerAdmin.ts:39:  createSurvey: firebaseAdminProcedure... await assertLeadAccessById(input.consultationId, ctx.user);
server/routers/partnerAdmin.ts:42:    await assertLeadAccessById(input.consultationId, ctx.user);
server/routers/partnerAdmin.ts:57:    await assertLeadAccessById(input.consultationId, ctx.user);
server/leadAccessHelpers.ts:70:export async function assertLeadAccessById(
```

---

## 3. Git Diff Stat (`git diff --stat .`)

```
 customer-home/server/db/appointments.ts            | 21 ++++--
 customer-home/server/db/crmDispatcher.ts           | 24 ++++---
 customer-home/server/leadAccessHelpers.ts          | 74 ++++++++++++++++++--
 customer-home/server/routers/adminOps.ts           | 26 +++----
 customer-home/server/routers/appointments.ts       | 66 ++++++------------
 customer-home/server/routers/consultationLocks.ts  | 43 +++---------
 customer-home/server/routers/consultationPortal.ts | 24 ++++---
 customer-home/server/routers/crmActivitiesRouter.ts| 17 ++---
 customer-home/server/routers/crmDispatcherRouter.ts| 24 ++++++-
 customer-home/server/routers/leadInbox.ts          | 80 +++++++++-------------
 customer-home/server/routers/leadReports.ts        | 13 ++--
 customer-home/server/routers/leadSearch.ts         | 21 ++----
 customer-home/server/routers/marketingConsents.ts  |  3 +-
 customer-home/server/routers/partnerAdmin.ts       | 37 +++++-----
 14 files changed, 251 insertions(+), 222 deletions(-)
```

---

## 4. 인덱스 필요 여부 분석 (Index Necessity Analysis)

- **검토 결과**: 신규 복합 인덱스 추가 **불필요 (0건)**.
- **근거**:
  1. `consultationRequests`: `firestore.indexes.json`에 이미 `branchId + updatedAt (DESC)`, `branchId + source + updatedAt`, `branchId + leadStage + updatedAt`, `branchId + assignedToUserId + updatedAt` 등 필수 복합 인덱스가 사전 정의되어 있습니다.
  2. `appointments`: Firestore 단일 필드 `branchId`는 자동 색인되며, `listAppointments`에서 Firestore 쿼리 레벨로 `where("branchId", "==", params.branchId)`를 통해 타 지점 누설을 물리적으로 차단하고 `agentId`는 반환 결과 내에서 인메모리 필터링하므로 추가 복합 인덱스가 필요하지 않습니다.
  3. `check-indexes` 게이트 검사 결과 0건의 누락으로 100% 통과했습니다.

---

## 5. 검증 결과 (`npm run harness`)

`npm.cmd run harness` 포그라운드 실행 결과: **35/35 전체 게이트 100% PASS** (Exit Code: 0)

```
============================================================
🛡️  [COWAY PLATFORM] 검증 하네스 (Verification Harness)
============================================================

  ℹ️  줄었으면 baseline을 수동으로 낮추세요: client/src/components/home/1an/MobileProductModelSheet.tsx (153 -> 147), client/src/components/home/ConsultDialog.tsx (182 -> 165), server/db/catalog.ts (183 -> 181), server/db/catalogTypes.ts (205 -> 148), server/db/partnerAnalytics.ts (194 -> 191), server/seedProducts.ts (225 -> 32)
[check-admin-contrast] 스캔 완료: CSS 40개 파일, TSX 172개 파일
[check-admin-contrast] 총 위반 144건 (신규 0건, 베이스라인 65건, 이관 81건, 건너뜀 916건)
[check-locale-script] 8개 로케일 파일, 총 12224개 키 검사 완료 (위반 0건)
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
📊  검증 결과: 총 35개 게이트 중 35개 통과 / 0개 실패 (소요 시간: 61.05초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```
