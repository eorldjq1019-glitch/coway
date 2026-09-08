# 코드 정적 전수 감사 (2026-09-04 오후, M41 이후 · M42 실행 중)

> 방법: 읽기 전용 에이전트 3개(서버 DB 계층 / 클라이언트 번들·의존성·접근성·i18n / 파트너·고객 포털·테스트 품질) + 클로드가 번들 실측과 치명 항목 코드 재확인. 관리자 화면은 M42가 편집 중이라 제외(별도 M42_ADMIN_PLAN).
> 앞선 감사(READINESS_AUDIT_20260904)와 겹치는 항목은 뺐다. 여기 있는 것은 **새로 드러난 것**이다.

## 클로드가 직접 재확인한 치명 항목
| # | 사실 | 근거 |
|---|---|---|
| 1 | **파트너스 앱의 파트너 포털 4화면(`/partner/p/:token` 홈·인박스·서류·정산)이 전부 목업.** 추천코드 `COWAY-PARTNER-777`, 누적 정산금 928,320원, 유입 고객 5명이 코드에 박혀 있고 토큰 검증·API 호출이 없다. 서류 업로드는 setState 후 "암호화되어 제출되었습니다" 토스트만. | `partners-recruiting/client/src/pages/partner/PartnerHome.tsx:15-24`, `PartnerInbox.tsx:15`, `PartnerDocs.tsx:22`, `PartnerSettlement.tsx:16` |
| 2 | 관리자 "파트너 링크 발급"이 만드는 URL이 **그 목업 화면**을 가리킨다(`/partner/p/<token>`). 즉 파트너에게 보내는 링크가 가짜 실적 화면이다. | `customer-home/client/src/components/admin/PartnerTokenIssuer.tsx:26-27` |
| 3 | customer-home 쪽 진짜 포털(`pages/PartnerPortal.tsx`, HMAC 토큰, 실데이터)은 **라우트 미등록**으로 도달 불가. 서버 API 6개(summary·inbox·docs·uploadDoc·saveBankAccount·revealBankAccount)가 호출자 없음. | `customer-home/client/src/App.tsx` grep 0건 |
| 4 | 서버 `getPartnerPortalSummary`도 실패 시 `catch { // fallback }`로 조작값(방문자 = 리드×4, 수수료 12만원 상수, 2026-08 고정 정산행)을 돌려준다. | `customer-home/server/db/partnerPortal.ts:107-140` |
| 5 | 자동배정 근태 날짜가 여전히 UTC(`toISOString().slice(0,10)`) → KST 00~09시 온듀티 0명. M35c는 정산 월키만 고쳤다. | `server/db/autoAssign.ts:109` |
| 6 | 파트너 분석 대시보드가 `consultationRequests`·`campaigns`·`trackingEvents` **3개 컬렉션 전량 풀스캔**(limit 없음). trackingEvents는 무한 증가. | `server/db/partnerAnalytics.ts:106-111` |
| 7 | `vercel.json`에 crons 0건. 리텐션 파기 `runLeadRetentionPurge` 호출처는 테스트뿐. 예약 게시·봉투 만료·필터 배송도 수동. | `vercel.json`, `server/db/retention.ts:32` |
| 8 | 추천코드 발급·정산 confirm/markPaid에 `runTransaction` 0건 → 동시 승인 시 코드 중복, 동시 클릭 시 이중 지급 표시. | `server/db/partnerReferrals.ts`, `server/db/partnerSettlements.ts` |
| 9 | 고객 포털 메시지 `sender`를 클라이언트가 지정 → 고객이 `agent`·"코웨이 본사"로 사칭 가능. | `server/routers/portalMessages.ts:17` |
| 10 | 제품 이미지 매니페스트(469장)가 홈 첫 로드에 통째로 실림: 139KB(gz 23KB). 페이지 35개 지연 로드는 정상. | `dist/public/assets/productImageUrl-*.js`, `client/src/lib/randomProductImage.ts:1` |

## 에이전트 발견(재확인 일부) — 배치 후보로 정리

### M43 — 파트너 포털 단일화 (L, 결정 필요)
- **결정 필요**: 진짜 포털을 어디에 둘 것인가. (a) customer-home `PartnerPortal.tsx`를 라우트 등록하고 파트너스 앱의 목업 4화면을 삭제, 링크 발급 URL을 customer-home으로 (b) 파트너스 앱 4화면을 customer-home API(HMAC 토큰)로 실연결. **권고 (a)**: 실데이터·계좌·서류 API가 이미 customer-home에 있고, 파트너스 앱은 별개 브랜드(모집용)라 정산 화면이 거기 있을 이유가 없다.
- `getPartnerPortalSummary`의 조작값 폴백 제거(실패는 실패로), 클라·서버 필드명 불일치(`customerNameMasked` vs `maskedName`, `stage` vs `status`) 정렬, 수수료 단가 클라 50,000 vs 서버 120,000 → `pricingRules`/config 단일 소스.
- 토큰이 URL path → `<meta name="referrer" content="no-referrer">` + 외부 링크 `rel="noreferrer"`, 서류 조회 서명 URL 만료 확인. `saveBankAccount` 감사로그·리밋·예금주명.
- `params.token || "demo-token"` 제거.

### M44 — 서버 비용·정합성 (M)
- 풀스캔 8곳에 기간·limit: `partnerAnalytics.ts:49,108`, `specialCodeStats.ts:29,56`, `partnerPortal.ts:110`, `admin.users.ts:107`(상담 생성마다 `listUsers` 전량) 등. 집계는 `count()` 또는 일별 집계 문서.
- N+1: `autoAssign.ts:111-161`(에이전트당 근태 2쿼리 + 당일 리드 전량), `partnerLeads.ts:39,116`(`getAll`), `pricingSchedule.ts:95`(`collectionGroup`).
- 트랜잭션: `partnerReferrals.ts:36-82`(코드 docId=code), `partnerSettlements.ts:57-133`(상태 가드 + CAS), `scheduledTick.ts:60-70`(CAS), `adminQuotes.ts:80`(견적 번호 채번 → `counters.ts` 재사용), `intakePackets.ts:62`.
- KST 잔여 7곳: `autoAssign.ts:109,144`, `attendance.ts:21`, `metrics.ts:96`, `securityAlerts.ts:64`, `filterAutoDeliveryDispatcher.ts:33`, `routers/analytics.ts:68` → `shared/kst.ts` 전량 치환 + 테스트. `scheduledTick.ts:50-58`의 Timestamp/Date/string 혼재.
- 무음 catch 20여 곳 중 **쓰기 실패**를 삼키는 것부터: `intakePackets.ts:58,144,168,171,194`(봉투 삭제 실패 무음), `autoAssign.ts:129,161`, `timeline.ts:66,140`, `sensitiveEnvelopes.ts:49,68`. 최소 `captureServerError`로 보고.
- crons: `vercel.json`에 `crons` 4개(리텐션 파기·예약 게시·봉투 만료·필터 배송) + `CRON_SECRET` 검사 라우트. 파기는 `limit(100)` 반복 처리.
- 라우터 위생: `z.any()` 4곳(`systemConfigs.ts:74`, `pricingRules.ts:30` 가격 규칙 무검증, `sharePlan.ts:34` 공개, `intake.ts:63` 공개 — M37에서 이미 지적, 아직 미해결), raw `...doc.data()` 스프레드 3곳. `portalMessages.sender`는 서버가 결정(토큰 경로 = customer 고정).
- Supabase 미러 재시도 워커(sync_failures 재처리, 백오프) 또는 미러 폐기 결정.
- env 산개 53건/22파일 → `_core/env.ts` 단일화(테스트 불일치 원인).

### M45 — 고객 클라이언트 성능·i18n·접근성 (M)
- firebase 정적 import 동적화(고객은 로그인 안 함), 홈 모달 6종·퀴즈 lazy, `vite/chunks.ts:3` `includes("react")` 오매칭 수정, 매니페스트 카테고리별 분할.
- 미사용 의존성: `date-fns`, `@hookform/resolvers`, `next-themes`(테마 2중), `framer-motion`(useReducedMotion 1곳 → matchMedia 3줄), shadcn 껍데기 5종(cmdk·vaul·react-day-picker·react-resizable-panels·react-hook-form).
- 죽은 코드 20여 파일(`PlanSummaryDialog`, `PlannerBar`, `ProductDetailPanel`, `HomeMinimap`, `BundleUpsellChip`, `KitchenSpaceScaleWidget`(주의: M22 check-artifacts grep 대상 — 삭제 전 ARTIFACTS 확인), `FilterHealthGauge`, `offlineSyncManager` 등).
- **오프라인 접수 큐가 죽어 있음**: `setupOfflineAutoSync` 호출 0, 재시도 카운트 증가 없음, 이름·전화 평문 영구 보관 → 살리든지 지우든지 결정. 살리면 7일 만료 + 동기화 후 삭제.
- i18n: 7개 로케일에 한글 복사 키 65개(check-i18n이 못 잡음 → 가드 확장), TSX 하드코딩 상위 10파일(HomeQuiz 31행…), `App.tsx:47` 로딩 문구, `Home.tsx:44,48` 토스트.
- 홈 폴링 `useFeatureFlags` 30초 무한(백그라운드 중지 없음), 중복 쿼리 2쌍, 고객 홈이 `adminOps.sceneOrders` 호출(네임스페이스 정리).
- 접근성: `MobileCartSheet.tsx:70,77`·`MyRoomPlacer.tsx:129` 아이콘 버튼 aria-label, 자체 모달 2개 포커스 트랩, `PortalIntakeForm.tsx:116-133` label 연결, `SatisfactionCard.tsx:74` 포커스 링.
- SEO 셸: `build-i18n-shells.mjs:75` SITE_URL 없으면 `__SITE_URL__` 리터럴 노출 → 빌드 실패로 바꾸기.
- `main.tsx:32,40` tRPC 에러 전체 콘솔 덤프(입력 PII 포함 가능) → 코드만.

### M46 — 고객 포털 정합 (S~M)
- 재발급(M35f)이 새 링크를 **전달하지 않고 기존 링크만 무효화** → 상담원 CRM에 "재발급 요청" 배지 + 새 링크 복사 버튼, 또는 문자 수동 발송 흐름과 연결(사장님 결정: 문자 수동).
- 위약금 계산기 `PortalPenaltyCalculator.tsx:21-31` 하드코딩 산식 → `shared/rentalQuote.penaltyAt` 사용, 기본값 `termMonths 60`·`monthlyFee 33900` 제거(스냅샷 없으면 계산기 숨김).
- 만족도 `satisfaction.ts:22` `add()` → `doc(consultationId).set()` 멱등. `recordEvent`가 `consultationId` 직접 수용 → 토큰 경로.
- 만료/오타/삭제 구분 메시지, 메시지 리밋을 토큰 단위로.

### 테스트 품질 (M44·M45에 분산)
- 하네스 3계층 "E2E 시뮬레이터"가 실제로는 **소스 문자열 grep**(`scripts/harness/03-lifecycle-simulation.ts:9-21,73-88`, `02-business-guard.ts:42-52`). 락·감사로그 로직이 뒤집혀도 통과한다. → 실제 함수 호출 + Firestore mock으로 교체.
- 테스트 없는 핵심 모듈 36개(`satisfaction`, `partnerLeads`, `partnerMessaging`, `legalDocs`, `featureFlags`, `timeline`, `crmDispatcher`, `business.*`, `admin.*` …). `partnerBankAccounts` 암복호화 왕복 테스트 없음.
- 가짜 안심: `partner.portal.isolation.test.ts`(빈 결과 mock), `PrivacyConsentDialog.test.tsx`(toBeDefined만), `firebase.*.test.ts` 3종(env 없으면 skip → CI 항상 초록).

## 사장님 결정 3건
1. 파트너 포털 위치(M43 (a) 권고).
2. 오프라인 접수 큐 살릴지 지울지.
3. Supabase 리드 미러 유지(재시도 워커 추가) vs 폐기 — 3백엔드 유지 결정과 맞물림. 현재 미러 대상은 `consultation_leads` 1개뿐이고 `analytics_events`는 미러가 아니라 Supabase가 주 저장소다.
