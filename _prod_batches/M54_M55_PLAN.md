---
intent: 실운영 준비도 점검(2026-09-06) 차단 항목 해소 — M54 파트너스 데이터 정합(배포는 이미 존재)·포털 정산 유출 차단 / M55 관리자 운영 UX(사이드바·인박스 필터·통지)·대리접수 파기 스케줄·고객 취소/삭제요청 경로·런북
risk: high
owns:
  - (배치별 owns 참조)
verify: (배치별 verify 참조; 대화형 명령 금지)
attempt: 1
prior_failure:
  - 지난 배치들에서 신설 컴포넌트 미배선·테스트 목 과대매칭·은닉 문자열·REPORT 허위 diff가 반복됐다. 완료 조건은 전부 "운영 라우트에서 동작"과 "되돌리면 실패하는 실제 diff hunk"로 적는다
  - 실운영 점검이 지적한 "최초 포털 토큰 무기한"은 오탐이었다(`consultations.ts:50`에서 30일 설정 확인) — 이 플랜에 넣지 않는다
open:
  - 정정(2026-09-06 05:40, 사장님 지적): 파트너스는 **이미 별도 Vercel 프로젝트로 배포돼 있다**(`eorldjq1019-glitch-coway-partners`, https://eorldjq1019-glitch-coway-124d.vercel.app — 클로드 확인: 200, Pretendard 폰트·JSON-LD 2개 서빙, manus-runtime 0). "미배포"는 클로드 점검 오탐. 사장님이 새로 만들 것 없음. 파트너스 Vercel env에는 R2 5종·Supabase 4종·Firebase SA·OWNER_OPEN_ID·VITE_FIREBASE 7종만 있고 **JWT_SECRET·UPSTASH 없음** → M54-A의 env fail-closed는 이 사실에 맞춘다(아래 4항)
---

# M54 · M55 — 실운영 차단 해소 (2026-09-06, 순서 M54-A → M54-B → M55-A → M55-B → M55-C)

## 공통 규칙
재해석 금지. 미커밋 변경 원복 금지. **push 금지.** 세컨드브레인 접근 금지(agy는 `second-brain` 폴더에 어떤 파일도 쓰지 않는다 — 위반 3회 발생). 대화형 명령 금지. 배치별 독립 커밋(제목 접두 `M54-A:` … `M55-C:`). 8개 로케일 실번역. 375px 기준. 운영 컴포넌트에 테스트 전용 prop·DOM·퍼센트 인코딩 문자열 금지. 신설·수정 컴포넌트는 운영 라우트에서 렌더(import 0건이면 삭제). 테스트는 testing-library 렌더 + 사용자 이벤트, Firestore 목은 **필드 일치만**. REPORT 되돌림 증빙은 실제 `git stash` diff hunk + FAIL 출력. vercel.json `functions` 패턴은 파일 매칭 필수, `crons` 금지. **금지·허용 짝**: 새 npm 의존성 금지 — 단 없음. 컬렉션 이름 변경은 상수 파일 한 곳에서만 — 단 마이그레이션 스크립트는 dry-run 기본으로 허용.

---
## M54-A — 파트너스 배포 준비 + 컬렉션 정합
**사실(클로드 확인)**: `partners-recruiting/server/db/core.ts:112` 등 18곳이 `collection("consultations")`에 쓰고, customer-home 관리자(`server/db/partnerLeads.ts:25`)는 `CONSULTATIONS = "consultationRequests"`(`collections.ts:3`)를 읽는다 → 파트너 지원서가 관리자 화면에 도달하지 않는다. `partners-recruiting/server/_core/firestore.ts:12,22`는 비프로덕션에서 `projectId: "demo-coway"` 폴백(프로덕션은 throw — 정상). `partners-recruiting/server/routers.ts:56` 알림 `actionUrl: "/admin/leads"`는 어느 앱에도 없는 라우트(관리자는 `/admin/partner-leads`). 저장소에 `.vercel`·배포 워크플로 없음, `partners-recruiting/OPERATIONS.md`에 Vercel 절차 없음. partners `server/_core/env.ts`는 JWT_SECRET·SA JSON 2개만 검사.
**할 일**
1. `partners-recruiting/shared/collections.ts` 신설: `CONSULTATIONS = "consultationRequests"`, `CONSULTATION_EVENTS`, `CONSULTATION_NOTES` 등 customer-home `server/db/collections.ts`와 **동일 값**. partners 서버의 문자열 리터럴 `collection("consultations")` 18곳을 상수로 교체(다른 컬렉션도 상수화). 테스트: `grep -rn 'collection("' partners-recruiting/server` 0건(상수만), 두 앱 상수 파일의 공통 키 값 일치 테스트(`shared/collections.parity.test.ts` — customer-home 파일을 읽어 비교).
2. 문서 스키마 정합: partners가 쓰는 리드 문서에 customer-home `partnerLeads.ts`·`AdminPartnerLeads.tsx`가 읽는 필드(`source`, `leadStage`, `status`, `createdAt`, `assignedToUserId`, `name`, `phone`, `preferredTime`, `referralCode`, `utm*`)가 모두 있고 `source: "partner_application"`으로 구분되게 맞춘다. customer-home `partnerLeads.ts` 조회가 그 source를 포함하는지 확인·정정. **통합 테스트**: partners `submitConsultation` → 인메모리 Firestore 목 → customer-home `listPartnerLeads`가 그 문서를 반환(두 모듈을 한 테스트에서 import, `partners-recruiting/server/leadFlow.parity.test.ts`).
3. 마이그레이션 `partners-recruiting/scripts/migrate-consultations-collection.mjs`: 기존 `consultations` 문서를 `consultationRequests`로 복사(dry-run 기본, `--apply`로 실행, 원본은 `migratedAt` 표시만, 삭제 금지). REPORT에 dry-run 출력.
4. Firebase 기본값: 비프로덕션 폴백은 유지하되 `demo-coway` 대신 `VITE_FIREBASE_PROJECT_ID`가 없으면 throw. partners `server/_core/env.ts` 프로덕션 필수는 **현재 파트너스 Vercel에 실제로 있는 것만**: `FIREBASE_SERVICE_ACCOUNT_JSON`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`. `JWT_SECRET`·`UPSTASH_*`는 파트너스 서버가 실제로 사용하는지 `grep`으로 확인해 **사용하면 경고 로그(fail-open)**, 사용하지 않으면 검사 대상에서 제외한다. 배포를 깨는 fail-closed 추가 금지(REPORT에 각 변수의 사용처 grep 결과 첨부). 테스트 `env.test.ts`.
5. `actionUrl: "/admin/leads"` → `"/admin/partner-leads"`(상수 `ADMIN_PARTNER_LEADS_PATH`를 partners shared에). 테스트.
6. 배포 문서 `partners-recruiting/OPERATIONS.md`에 현재 배포 사실 기록: Vercel 프로젝트 `eorldjq1019-glitch-coway-partners`(URL 124d), 같은 저장소·Root `partners-recruiting`, 현재 등록 env 이름 목록(값 없이), Hobby 크론 금지, customer-home과 같은 Firestore. `partners-recruiting/vercel.json` 검토: `functions` 패턴이 실제 `api/**` 파일과 매칭되는지 테스트(customer-home `vercelConfig.test.ts` 방식으로 `partners-recruiting/server/vercelConfig.test.ts`), `crons` 없음.
**owns**: `partners-recruiting/shared/collections.ts`, `partners-recruiting/shared/*.parity.test.ts`, `partners-recruiting/server/**/*.ts`, `partners-recruiting/server/_core/{env,firestore}.ts`, `partners-recruiting/scripts/migrate-consultations-collection.mjs`, `partners-recruiting/OPERATIONS.md`, `partners-recruiting/vercel.json`, `customer-home/server/db/partnerLeads.ts`, `customer-home/server/partnerLeads.test.ts`, `_prod_batches/M54-A/**`
**verify**: `cd partners-recruiting && npm run check && npm test && npm run build && cd ../customer-home && node scripts/check-artifacts.mjs M54-A && npm run harness`

---
## M54-B — 파트너 포털 정산 유출 차단 + 수수료 실값
**사실**: `customer-home/server/db/partnerPortal.ts:112` `firestore.collection("settlements").limit(12).get()` — 파트너 필터 없음 → 모든 파트너가 지점 전체 월 집계(`grossAmount`·`netAmount`)를 본다. `:147` `commissionPerUnit = 50000`, `:159` `pendingCommission = *0.3` 하드코딩. `partnerSettlementExport.ts:53,133`도 동일. 파트너별 정산 문서는 `partnerSettlements/{yearMonth}_{partnerId}`(`partnerSettlements.ts:110`). 수수료 CMS는 `getCommissionTiers`(`partnerSettings.ts:117`) — 조회용으로만 쓰임.
**할 일**
1. 포털 요약: `settlements` 조회 삭제 → `partnerSettlements`에서 `where("partnerId","==",me).orderBy("yearMonth","desc").limit(12)`(인덱스 `firebase.json`에 추가 + `check-indexes` 게이트 통과). 응답 필드는 그 파트너의 `estimated`·`hqAmount`·`confirmedAt`·`paidAt`만. 테스트: 파트너 A 토큰으로 조회 시 B 문서·지점 집계가 응답 JSON에 0건(되돌리면 실패).
2. 수수료: `commissionPerUnit`/`0.3` 하드코딩 3곳 → `getCommissionTiers()`(없으면 partners `DEFAULT_COMMISSION`과 동일한 customer-home 상수 `shared/commissionDefaults.ts` 신설·단일 출처) + 원천징수 3.3%. `computeReferralPayout` 재사용. 테스트: tiers 변경 시 포털·export 금액이 함께 변함.
3. 포털 화면(`PartnerPortal.tsx`)에서 "정산 확정 전(추정치)" 라벨은 `confirmedAt` 기준(이미 M53-D), 지점 집계 항목 렌더 제거.
**owns**: `customer-home/server/db/{partnerPortal,partnerSettlementExport,partnerSettlements}.ts`, `customer-home/shared/commissionDefaults.ts`, `customer-home/server/{partnerPortal,partnerSettlementExport,partnerPortal.summary,partner.settlement}.test.ts`(레거시 2건은 50,000원 하드코딩 기댓값을 **tiers 기반 계산값**으로 갱신 — 단언 삭제·약화 금지, 클로드 승인 2026-09-06 05:50), `customer-home/firebase.json`, `customer-home/firestore.indexes.json`, `customer-home/client/src/pages/PartnerPortal.tsx`, `customer-home/client/src/pages/PartnerPortal.test.tsx`, `_prod_batches/M54-B/**`
**verify**: `cd customer-home && node scripts/check-artifacts.mjs M54-B && npm run harness`

---
## M55-A — 관리자 운영 UX: 사이드바·인박스 필터·승인 통지·시스템 설정 메뉴
**사실**: `AdminInbox.tsx`·`AdminPricingRules.tsx`·`AdminLegalDocs.tsx`·`AdminKanbanCRM.tsx`(pages)에 `AdminShell` import 0건(29개 관리자 페이지 중 나머지는 사용) → 사이드바 없음. `pages/AdminKanbanCRM.tsx`는 라우트 없음(컴포넌트 버전이 별도 존재). `server/routers/leadInbox.ts:35`는 `updatedAt desc limit 300`만 — 대리접수 대기 필터 없음. 파트너 승인(`partnerAdmin.approvePartner`) 후 포털 링크 통지 수단 없음(`PartnerTokenIssuer.tsx`에서 수동 생성). `SystemConfigForm`이 `AdminCustomers.tsx` 안에 렌더되고 메뉴 없음.
**할 일**
1. `AdminInbox`·`AdminPricingRules`·`AdminLegalDocs`를 `AdminShell`로 감싼다(다른 페이지와 같은 패턴). `pages/AdminKanbanCRM.tsx` 삭제(라우트 없음). 테스트: 세 페이지 렌더 시 내비(`AdminNavAccordion`) 존재.
2. 인박스: 상단 상태 탭 `전체 / 대리접수 대기 / 미배정 / 진행중`. `leadInbox.list`에 `status`·`source` 필터 입력 추가 + 대리접수 대기 건수 배지(별도 count 쿼리, 인덱스 추가). 테스트: 필터 적용 시 해당 건만.
3. 승인 통지 체크리스트: 파트너 행에 "포털 링크 발송 완료" 체크(관리자가 문자 발송 후 체크, `portalLinkSentAt` 저장, 감사로그). 승인됐는데 미체크면 경고 배지. 문자 문구 생성은 기존 `prepareSmsTemplate` 재사용(자동 발송 없음 유지).
4. "시스템 설정" 메뉴 신설(`/admin/system`): `SystemConfigForm`을 `AdminCustomers`에서 분리해 독립 페이지 + `AdminNavAccordion` 항목(manager 이상). 정적 셸 스냅샷 갱신 버튼도 이 페이지로 이동.
**owns**: `customer-home/client/src/pages/{AdminInbox,AdminPricingRules,AdminLegalDocs,AdminKanbanCRM,AdminSystem,AdminCustomers,AdminPartnerLeads}.tsx`, `customer-home/client/src/pages/*.test.tsx`, `customer-home/client/src/App.tsx`, `customer-home/client/src/components/admin/{AdminNavAccordion,LeadInboxPanel,PartnerTokenIssuer,SystemConfigForm}.tsx`, `customer-home/client/src/components/admin/*.test.tsx`, `customer-home/server/routers/{leadInbox,partnerAdmin}.ts`, `customer-home/server/db/{partnerLeads,partnerReferrals}.ts`, `customer-home/server/**/*.test.ts`, `customer-home/firestore.indexes.json`, `customer-home/client/src/locales/*.json`, `_prod_batches/M55-A/**`
**verify**: `cd customer-home && node scripts/check-artifacts.mjs M55-A && npm run harness`

---
## M55-B — 배치 스케줄 정합: 대리접수 파기·일별 집계·스텁 제거
**사실**: `cronRoutes.ts:116` `/api/cron/expire-agent-pending`과 `:128` `/api/cron/aggregate-daily`는 라우트만 있고 nightly(`:89`, 5단계)와 `.github/workflows/cron.yml`(nightly·run-publications만) 어디서도 호출되지 않는다 → 72h 자동 파기·일별 집계가 영구 미실행(llms.txt·처리방침 약속 위반). nightly `filter-delivery` 단계는 `return 0` 스텁으로 매일 "성공" 기록.
**할 일**
1. nightly에 `expire-agent-pending`·`aggregate-daily` 단계 추가(순서: retention-purge → purge-envelopes → expire-agent-pending → aggregate-daily → run-publications → retry-sync). 각 단계 결과 `{step, ok, count, ms}` 유지. cron.yml은 변경 없음(nightly가 포함).
2. `filter-delivery` 스텁 삭제(구현체 `services/filterAutoDeliveryDispatcher.ts`는 import 0건 → 함께 삭제. 필터 배송은 후속 배치에서 재설계).
3. 테스트: nightly 결과 배열에 7단계 이름 순서, 한 단계 throw 시 나머지 계속(기존), `expireUnconfirmedAgentIntakes`가 실제 호출됨(spy).
**owns**: `customer-home/server/_core/cronRoutes.ts`, `customer-home/server/cronRoutes.test.ts`, `customer-home/server/services/filterAutoDeliveryDispatcher.ts`, `customer-home/server/**/*.test.ts`, `_prod_batches/M55-B/**`
**verify**: `cd customer-home && node scripts/check-artifacts.mjs M55-B && npm run harness`

---
## M55-C — 고객 취소·삭제요청 경로 + 운영 런북
**사실**: `server/routers/consultationPortal.ts`에 취소/철회/삭제요청 프로시저 없음, `CustomerPortal.tsx`에 관련 UI 없음 → 고객이 접수를 스스로 취소하거나 개인정보 삭제를 요구할 수단이 없다(개인정보보호법 삭제요구권 대응 부재). `docs/operations-runbook.md`에 인덱스 배포·크론·필수 env 절차 없음(`_prod_batches/M35c/REPORT.md`에만 흩어져 있음).
**할 일**
1. `consultationPortal.requestCancel`(포털 토큰 인증, 사유 선택형 3개 + 자유 100자): `status: "cancel_requested"`, `cancelRequestedAt`, 감사로그 `consultation_cancel_requested`. 관리자 인박스에 "취소 요청" 칩 + 처리 버튼(`cancelled`로 전환 + 감사로그). 이미 `installed/completed`면 거부(409).
2. `consultationPortal.requestDeletion`(동일 인증): `deletionRequestedAt` 기록 + 감사로그 → 관리자 인박스 "삭제 요청" 칩 → 관리자 확인 시 기존 `retention` 마스킹 로직으로 즉시 마스킹(`phone`·`name`·주소) + `deletedAt`. 법정 보존 대상(계약 성립 건)은 마스킹 대신 "보존 사유" 표시. 처리 기한 배지(접수 후 10일).
3. `CustomerPortal.tsx`에 "상담 취소" / "개인정보 삭제 요청" 버튼(확인 다이얼로그, 8개 로케일). 테스트: 토큰 없이 호출 → 401, 타인 토큰 → 404, 취소 후 상태 반영, 삭제 요청 후 관리자 처리 → 마스킹.
4. `docs/operations-runbook.md`에 절 추가: Firestore 인덱스 배포(`firebase deploy --only firestore:indexes`), GitHub Actions 크론 2개와 `CRON_SECRET`, 필수 env 목록(값 없이)과 fail-closed 동작, 백업 워크플로와 `FIRESTORE_BACKUP_BUCKET`, MFA 복구 절차 링크(`_prod_batches/M52/RECOVERY.md`), 파트너스 별도 Vercel 프로젝트(M54-A 문서 링크).
**owns**: `customer-home/server/routers/{consultationPortal,leadInbox}.ts`, `customer-home/server/db/{consultations,retention,crm}.ts`, `customer-home/server/**/*.test.ts`, `customer-home/client/src/pages/CustomerPortal.tsx`, `customer-home/client/src/components/portal/**`, `customer-home/client/src/components/admin/{LeadInboxPanel,AdminLeadDetailDrawer}.tsx`, `customer-home/client/src/**/*.test.tsx`, `customer-home/client/src/locales/*.json`, `docs/operations-runbook.md`, `_prod_batches/M55-C/**`
**verify**: `cd customer-home && node scripts/check-artifacts.mjs M55-C && npm run harness`

## 완료 후
`git log --oneline -6`, 하네스 마지막 6줄, partners test/build 마지막 3줄, M54-A parity 테스트 출력, 마이그레이션 dry-run 출력. push 금지.
