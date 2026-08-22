# 관리자 페이지 통합 (customer-home 기준으로 흡수) — Phase 1

## 배경
customer-home과 partners-recruiting은 같은 Firebase 프로젝트(coway-8b64e)를 쓰는 별개
앱인데, 관리자 페이지가 두 군데로 나뉘어 있었다. partners-recruiting은 로그인 방식이
레거시 Manus OAuth라 프로덕션에서 실제로는 로그인이 안 될 가능성이 높기도 하다.
customer-home의 Firebase Auth + 승인 워크플로 기준으로 **하나의 관리자 페이지**로
합친다. partners-recruiting의 관리자 기능(리드/CRM, 추천인코드+파트너스 승인, 콘텐츠,
캠페인, 메시지 템플릿, 사이트 설정, 분석)을 customer-home으로 그대로 이식한다.
**Firestore 컬렉션 이름은 절대 바꾸지 말 것** — partners-recruiting의 공개 페이지(Apply.tsx,
Home.tsx 등)가 계속 같은 컬렉션(`consultations`, `referralCodes`, `contentItems`,
`campaigns`, `messageTemplates`, `messageJobs`, `siteSettings` 등)을 쓰므로, customer-home
쪽 새 코드도 정확히 같은 컬렉션 이름으로 읽고 써야 한다.

**참고**: 이 앱(customer-home)에 이미 있는 `admin.listUsers`/`admin.setUserRole`/
`AdminUserApproval.tsx`(직원 승인)가 통합된 플랫폼 전체의 직원 권한 관리를 그대로
담당한다 — partners-recruiting의 `users`/`setUserRole`(구 4단계 role)은 이식하지 않는다
(이미 커버됨, 중복 금지).

## 원본 참고 위치
전부 `C:\Users\cs376\안티그래비티\코웨이\partners-recruiting`에 있음:
- `server/db/operations.ts`, `server/db/operationsSurveys.ts`, `server/db/operationsTypes.ts`
- `server/db/referrals.ts`
- `server/db/content.ts`
- `server/db/messaging.ts`, `server/db/core.ts`(의 `getAnalytics`)
- `server/routersAdmin.ts` (실제 프로시저 정의, 그대로 참고)
- `client/src/pages/admin/AdminLeads.tsx`, `AdminReferrals.tsx`, `AdminReferralPerformance.tsx`,
  `AdminContent.tsx`, `AdminCampaigns.tsx`, `AdminMessages.tsx`, `AdminOverview.tsx`(분석 부분),
  `AdminSettings.tsx`(카카오/발송 제공자/히어로 수익 설정 부분)

## 공통 규칙
- 새 Firestore 접근 코드는 customer-home의 기존 `server/_core/firestore.ts` 클라이언트를
  그대로 사용 (같은 프로젝트라 별도 인증 불필요).
- 게이트는 customer-home의 기존 `firebaseAdminProcedure`(agent 이상) 또는
  `superAdminProcedure`(super_admin 전용, 파트너스 승인/거절처럼 민감한 동작에 사용)를
  그대로 재사용. partners-recruiting의 `adminProcedure`(role==='admin')는 이 앱에 없는
  개념이니 이식하지 말고 `firebaseAdminProcedure`/`superAdminProcedure`로 매핑.
- id는 이미 양쪽 다 Firestore 문서 ID(string)라 타입 변환 불필요.
- 새 admin 페이지들은 `AdminShell.tsx` 네비게이션에 추가하고 `App.tsx`에 라우트 등록
  (기존 `/admin/*` 패턴 그대로).

## Phase 1 — 병렬 3개 (서로 다른 신규 파일만 생성)

### A — 파트너스 리드/CRM + 추천인코드/승인
- 신규: `server/db/partnerLeads.ts` — `server/db/operations.ts` +
  `operationsSurveys.ts`의 함수 전부(리드 목록/상세/수정, 메모, 고객포털, 설문,
  온보딩) 그대로 이식. 컬렉션명(`consultations`, `consultationNotes`,
  `consultationEvents`, `leadSurveys`, `onboardingProgress`) 유지.
- 신규: `server/db/partnerReferrals.ts` — `partners-recruiting/server/db/referrals.ts`
  전체 그대로 이식(코드 생성/승인/거절/실적 조회). 컬렉션명(`referralCodes`,
  `referralUsages`) 유지 — **이 앱이 이미 쓰는 `referralUsages`와 같은 컬렉션이니 필드
  구조가 충돌 안 하는지 재확인**(이미 같은 스키마로 맞춰뒀음, 검증만 할 것).
- `server/routers.ts`에 `partnerAdmin` 라우터 신규 추가(또는 기존 `admin` 라우터 아래
  서브라우터로): `leads`, `leadDetail`, `updateLead`, `addLeadNote`, `approvePartner`,
  `rejectPartner`, `referralCodes`, `createReferralCode`, `setReferralCodeEnabled`,
  `referralPerformance` 등 — `partners-recruiting/server/routersAdmin.ts`의 해당 부분을
  그대로 매핑하되 게이트만 `firebaseAdminProcedure`/`superAdminProcedure`로 교체
  (승인/거절/코드 활성화는 `superAdminProcedure`, 조회/메모는 `firebaseAdminProcedure`).
- 클라이언트: `client/src/pages/AdminPartnerLeads.tsx`(=원본 AdminLeads.tsx 이식,
  파트너스 허가/거절 버튼 포함), `client/src/pages/AdminReferralPerformance.tsx`(원본
  그대로 이식) 신규.

### B — 콘텐츠 + 캠페인
- 신규: `server/db/partnerContent.ts` — `partners-recruiting/server/db/content.ts`의
  `listContent`/`upsertContent`/`listCampaigns`/`getCampaign`/`upsertCampaign` 이식.
  컬렉션명(`contentItems`, `campaigns`) 유지.
- `server/routers.ts`에 관련 프로시저 추가(게이트 `firebaseAdminProcedure`).
- 클라이언트: `client/src/pages/AdminPartnerContent.tsx`, `AdminPartnerCampaigns.tsx` 신규
  (원본 AdminContent.tsx/AdminCampaigns.tsx 이식).

### C — 메시지 템플릿 + 분석 + 사이트 설정(파트너스 사이트용)
- 신규: `server/db/partnerMessaging.ts` — `messaging.ts`의 템플릿/발송큐 관련 함수
  이식(컬렉션 `messageTemplates`, `messageJobs`).
- 신규: `server/db/partnerAnalytics.ts` — `core.ts`의 `getAnalytics`, `content.ts`의
  `getAdvancedAnalytics` 이식.
- `getSetting`/`upsertSetting`은 이미 customer-home `db/admin.ts`에 동명 함수가 있을 수
  있으니 이름 충돌 나면 `partnerGetSetting`/`partnerUpsertSetting`으로 구분하고
  **컬렉션명은 partners-recruiting의 `siteSettings`를 그대로 가리키게 할 것**
  (customer-home 자체 설정 컬렉션과 절대 혼동하지 말 것 — 다른 컬렉션임을 명확히).
- 클라이언트: `client/src/pages/AdminPartnerMessages.tsx`, `AdminPartnerAnalytics.tsx`,
  `AdminPartnerSiteSettings.tsx`(카카오 채널/발송 제공자/히어로 수익 수치 — 원본
  AdminSettings.tsx의 해당 섹션만) 신규.

각 그룹 완료 시 새 파일들이 유효한 TypeScript인지 확인 (아직 routers.ts/App.tsx에
안 엮였으면 전체 빌드는 이 시점에 안 통과해도 정상).

## Phase 2 — 순차 통합 (Phase 1 세 그룹 완료 후)
1. `server/routers.ts`에 Phase 1의 모든 신규 프로시저 실제로 연결(아직 안 됐다면).
2. `client/src/App.tsx`에 6개 신규 페이지 라우트 등록, `AdminShell.tsx` 네비게이션에
   "파트너스 리드", "파트너스 추천인 실적", "파트너스 콘텐츠", "파트너스 캠페인",
   "파트너스 메시지", "파트너스 분석/설정" 항목 추가 (적절히 그룹핑해도 됨, 6개 다 개별
   메뉴로 안 늘어놔도 됨 — 예: "파트너스 관리"라는 상위 섹션 아래 서브 항목으로 묶어도 좋음,
   과설계 없이 실용적으로 판단).
3. `npx tsc --noEmit` 에러 전부 수정, `npm run build` 통과할 때까지 반복.
4. 기존 customer-home 자체 관리자 기능(제품 관리, 승인 워크플로, CRM 등)이 이번 작업으로
   안 깨졌는지 확인.
5. vitest 있으면 실행, 실패 시 테스트 mocking 문제인지 실제 버그인지 구분부터 할 것.

## 검증 체크리스트
- [ ] `npx tsc --noEmit` 0 에러
- [ ] `npm run build` 성공
- [ ] Firestore 컬렉션명이 partners-recruiting과 정확히 일치(재검색으로 확인:
      `consultations`, `consultationNotes`, `consultationEvents`, `leadSurveys`,
      `onboardingProgress`, `referralCodes`, `referralUsages`, `contentItems`,
      `campaigns`, `messageTemplates`, `messageJobs`, `siteSettings`)
- [ ] 기존 customer-home 관리자 기능(제품/승인/CRM) 회귀 없음
- [ ] Git 상태 확인 후 커밋(푸시는 하지 말 것)
