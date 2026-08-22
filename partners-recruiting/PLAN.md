# 레거시 관리자 페이지 + OAuth 인증 제거

## 배경
관리자 페이지가 customer-home(Firebase Auth)으로 통합됐다. partners-recruiting의
`/admin/*`는 더 이상 안 쓴다. 이 앱의 관리자 로그인은 레거시 Manus OAuth 세션 쿠키
방식(`server/_core/oauth.ts`, `server/_core/sdk.ts`)이었는데, 실제 배포되는
`api/index.ts`에는 OAuth 콜백 라우트 자체가 등록 안 되어 있어서 프로덕션에서 정상
동작한 적이 없었을 가능성이 높다. 이번에 전부 제거한다.

**주의**: 이 앱의 공개 페이지(Home, Strength, Apply, CustomerPortal, CampaignLanding,
LeadSurvey, PartnerTools)는 전혀 안 건드린다. `consultations.create`(Apply.tsx 제출),
콘텐츠/캠페인 공개 조회 등 `publicProcedure` 기반 로직은 그대로 유지.

## 삭제 대상

### 클라이언트
- `client/src/pages/admin/` 폴더 전체(`AdminOverview.tsx`, `AdminLeads.tsx`,
  `AdminMessages.tsx`, `AdminContent.tsx`, `AdminCampaigns.tsx`, `AdminReferrals.tsx`,
  `AdminReferralPerformance.tsx`, `AdminSettings.tsx` 및 관련 `.css`)
- `client/src/lib/adminAccess.ts`
- `client/src/App.tsx`: `/admin`, `/admin/leads`, `/admin/messages`, `/admin/content`,
  `/admin/campaigns`, `/admin/referrals`, `/admin/referral-performance`, `/admin/settings`
  라우트 및 해당 lazy import 전부 삭제
- `client/src/components/DashboardSidebarNav.tsx`: 이 파일 자체가 관리자 전용
  네비게이션이면 파일째 삭제하고 그걸 import하던 곳(admin 페이지들, 이미 삭제 대상)도
  자연히 정리됨. 혹시 다른 공개 페이지에서 재사용 중이면(레이아웃 공용 컴포넌트일 수도
  있음) 그 경우엔 삭제하지 말고 admin 관련 항목 배열만 비우기 — **먼저 grep으로 이
  컴포넌트가 admin 페이지 밖에서도 쓰이는지 확인 후 판단할 것**.

### 서버
- `server/routersAdmin.ts` 삭제, `server/routers.ts`에서 `admin: adminRouter` 마운트 제거
- `server/routers.ts`에서 `staffProcedure`로 게이트된 그룹(`users`, `leads`, `lead`,
  `updateLead`, `addNote`, `queueLeadAutomations`, `messageQueue`, `updateMessageJob`,
  `createSurvey`, `onboardingToggle`, `notifications`, `readNotification` 등 — 실제
  라우터 안에서 어떤 이름의 서브라우터에 묶여있는지 파일 읽고 확인) 전체 삭제.
  **`me: publicProcedure.query((opts) => opts.ctx.user)`는 유지해도 되고 지워도 됨 —
  다른 곳에서 참조 안 하면 지울 것.**
- `server/_core/oauth.ts`, `server/_core/sdk.ts` 파일 삭제
- `server/_core/context.ts`: `sdk.authenticateRequest` 의존 제거하고 `ctx.user`를
  `null`로 고정하거나(가장 단순), 이 컨텍스트가 정말 아무 데도 안 쓰이면 타입만 남기고
  로직 단순화. **새 인증 시스템을 여기 새로 만들지 말 것** — 이 앱은 이제 관리자 기능이
  없으니 인증 자체가 불필요.
- `server/_core/trpc.ts`: `adminProcedure`, `staffProcedure` export가 위 삭제로 인해
  아무 데서도 안 쓰이면 같이 삭제 (미사용 코드 방치 금지).
- `server/_core/index.ts`(standalone 개발 서버 진입점, Vercel 배포엔 안 쓰이지만
  로컬 개발용으로는 여전히 씀): `registerOAuthRoutes(app)` 호출 제거.

## 검증
- `npx tsc --noEmit` / `npm run build` 0 에러
- `grep -rn "adminProcedure\|staffProcedure\|_core/oauth\|_core/sdk" server client/src`
  결과가 없어야 함
- 공개 페이지(Apply.tsx의 상담 신청 제출 등)가 이번 삭제로 안 깨졌는지 확인
- Git 상태 확인 후 커밋(푸시는 하지 말 것)
