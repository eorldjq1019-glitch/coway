---
intent: PL-RP4 — 사장님 10-23 C안("어느 메뉴든 상담원·팀장·지점장에게 켜고 끔")의 남은 구멍. PL-RP2 가 화면 안 직급 가드·지점 검사 부재 때문에 펼치지 않은(HELD_BACK) 19개 중, 돈이 안 움직이는 것만 펼친다 — ① 운영 대시보드(insights)와 세컨드잡 운영(partnerHub)의 분석·콘텐츠·캠페인 탭을 메뉴를 켠 상담원도 쓰게(서버 EXPAND + 화면 안 minRole 제거) ② 세컨드잡 심사 알림이 다른 지점 팀장·지점장에게 전사로 보이는 기존 누출을 막고(알림에 branchId 기록 + 읽기·읽음처리 지점 검사) ③ 목록이 대표 전용인 발송 작업 갱신(updateMessageJob)을 대표 전용으로. 정산·보상(partnerReferrals 의 7개)은 사장님 확인 전까지 그대로 둔다.
risk: high
owns:
  - customer-home/shared/menuProcedureMap.ts
  - customer-home/server/routers/partnerAdmin.ts
  - customer-home/server/db/partnerAnalytics.ts
  - customer-home/server/db/partnerOnboarding.ts
  - customer-home/client/src/AdminApp.tsx
  - customer-home/client/src/pages/AdminPartnerHub.tsx
  - customer-home/client/src/pages/AdminOpsDashboard.tsx
  - customer-home/server/_core/menuProcedureMap.test.ts
  - customer-home/server/_core/menuGate.test.ts
  - customer-home/server/partnerOps.m4.test.ts
  - customer-home/server/sec2.branchLeak.test.ts
  - customer-home/server/idm4.test.ts
  - customer-home/server/partner.sj2.test.ts
  - customer-home/server/partnerExclusion.aggregate.test.ts
  - customer-home/server/opsDashboard.route.test.ts
  - customer-home/server/opsDashboard.test.ts
  - customer-home/server/partnerCampaign.leaderboard.test.ts
  - customer-home/server/read1.cache.test.ts
  - customer-home/server/staffRoles.branchManager.test.ts
  - customer-home/client/src/lib/adminPolling.test.ts
  - customer-home/client/src/pages/AdminOpsDashboard.test.tsx
  - customer-home/client/src/pages/AdminPartnerHub.test.tsx
  - customer-home/server/routers/promoLinkRouter.ts
  - customer-home/server/promoLinks.test.ts
  - customer-home/server/promoLinks.race.test.ts
  - customer-home/client/src/components/admin/PromoLinkGenerator.test.tsx
  - customer-home/server/rp4.menuExpand.test.ts
  - customer-home/server/rp4.partnerNotifications.test.ts
  - customer-home/client/src/pages/AdminPartnerHub.rp4.test.tsx
  - _prod_batches/REPORT_PL-RP4.md
owns_source: 클로드 확인(main 1342ccf). 대상 프로시저·가드 위치는 서브에이전트 조사 + 클로드 재확인(menuProcedureMap.ts:84·95-115, partnerAdmin.ts:94·103·104, partnerAnalytics.ts:149-160, partnerOnboarding.ts:82-100, AdminPartnerHub.tsx:17-22·100, AdminOpsDashboard.tsx:163, AdminApp.tsx:84·86·88). 시험 파일은 명령으로 열거(customer-home 폴더에서 실행) — `git grep -l -E "opsDashboard|partnerAdmin\.(campaigns|content|setCampaignEnabled|templates|upsertCampaign|upsertContent|upsertTemplate|notifications|readNotification|updateMessageJob)|partnerCampaign\.leaderboard|listPartnerAppNotifications|markPartnerAppNotificationRead|submitPartnerReview|appNotifications|AdminPartnerHub|AdminOpsDashboard" -- '*.test.ts' '*.test.tsx' '*.integration.test.ts' 'scripts/admin-qa/**'` → 17개 중 시험 15개를 owns 에 넣음(나머지 2개 scripts/admin-qa/live-routes.mjs·scenarios/write-safe-partnerAdmin.mjs 는 대표 계정으로 돌아 영향 없음 — 바꾸지 마라). 연동 시험(*.integration.test.ts) 해당 0건. 줄 수: partnerAdmin.ts 200(상한 — 늘리지 마라), partnerAnalytics.ts 174, partnerOnboarding.ts 109, menuProcedureMap.ts 144.
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-RP4 — 메뉴를 켠 현장 직급이 운영 대시보드·세컨드잡 운영을 실제로 쓰게 + 심사 알림 지점 누출 차단

이 레인에서 실행. owns 밖 수정 금지(특히 server/_core/menuGate.ts·trpc.ts·leadAccessHelpers.ts·shared/roleMenuPerms.ts·scripts/admin-qa/**·검사 도구), push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지, 모든 명령 포그라운드. QA 레인(lane.mjs)은 돌리지 마라 — 클로드가 돌린다. 항목마다 커밋한다(`feat(coway): PL-RP4-<번호> …`). 마지막에 REPORT 커밋.

## 지금 동작(바꾸기 전 사실)
- 서버 메뉴 게이트: `server/_core/menuGate.ts` enforceRole 가 `shared/menuProcedureMap.ts` 두 지도를 읽는다. EXPAND = 빌더 직급 밖 현장 직급(상담원 agent)도 값 메뉴가 하나라도 켜지면 허용. RESTRICT = 빌더 직급 안 현장 직급은 값 메뉴가 전부 꺼지면 거부. 19개 대상은 전부 managerProcedure(=firebaseAdminProcedure, 허용 manager·branch_manager·president·super_admin).
- 화면: `AdminProtected`(pages/AdminAuth.tsx → AdminRoleGate.tsx:108-122)는 menuId 만 주면 `me.menuGrants[menuId]` 로 열리고, menuId+minRole 이면 둘 다 만족해야 한다. 그래서 AdminApp.tsx:84·86·88 과 컴포넌트 안 중첩 가드(AdminOpsDashboard.tsx:163, AdminPartnerHub.tsx:100)와 탭 minRole(AdminPartnerHub.tsx:17-22) 때문에 메뉴를 켠 상담원이 막힌다.
- 심사 알림: `submitPartnerReview`(partnerOnboarding.ts:82-100)가 `appNotifications` 에 targetRole "agent" 로 쓰는데 지점 필드가 없다. `partnerAdmin.notifications`(partnerAdmin.ts:103)는 팀장·지점장에게 전 지점 알림을 준다(기존 누출). `readNotification`(:104)은 아무 id 나 읽음 처리한다.
- 발송 작업: 목록 `partnerAdmin.messageQueue` 는 대표 전용(:93)인데 갱신 `updateMessageJob`(:94)은 팀장 등급이다.

## 할 일 (실패하는 시험 먼저)

### 1. 시험 먼저 (새 파일 3개 — 지금 코드에서 실패해야 한다)
- `server/rp4.menuExpand.test.ts`: menuProcedureMap.test.ts 시험 7 처럼 `getRoleMenuGrants` 를 목으로 두고 `enforceRole(경로, 직급, 빌더 허용 목록, "B")` 를 직접 부른다. 변형 입력 전부:
  - agent + `partnerHub` 켬 → 아래 8개 전부 통과: partnerAdmin.campaigns, content, setCampaignEnabled, upsertCampaign, upsertContent, notifications, readNotification, partnerCampaign.leaderboard
  - agent + `partnerHub` 끔(기본값) → 같은 8개 전부 거부
  - agent + `partnerHub` 켬 → partnerAdmin.templates·upsertTemplate **거부**(발송 탭은 팀장 이상 그대로 — 이번에 안 펼침)
  - agent + `insights` 켬 → opsDashboard.summary 통과 / 끔 → 거부
  - manager + `partnerHub` 끔 → 8개 거부(지금과 같음), manager 기본값 → 통과
  - agent + `partnerReferrals` 켬 → reward.approve·reward.reject·rewardSettlement.cancelConfirmed·reward.listPending·partnerSettlement.listForMonth·partnerSettlement.commissionTable·rewardSettlement.monthSummary 전부 **거부**(이번에 안 펼침)
  - partnerAdmin.updateMessageJob 은 두 지도 어디에도 없다
  - 라우터 호출(server/menuGate.router.test.ts 의 createCaller·목 방식을 따른다): agent(branchId "A") + partnerHub 켬 → `partnerAdmin.analytics({ days: 30 })`·`partnerAdmin.advancedAnalytics()` FORBIDDEN 이 아니다(db 목 반환) / partnerHub 끔 → FORBIDDEN / manager → `partnerAdmin.updateMessageJob` FORBIDDEN, 갱신 함수 호출 0회 / president → 호출 1회
  - 라우터 호출: agent(branchId "A") + partnerHub 켬 → `promoLink.create`·`promoLink.list`·`promoLink.counts` FORBIDDEN 이 아니다 / partnerHub 끔 → FORBIDDEN·쓰기 0회 / agent 지점 없음 + 켬 → create FORBIDDEN("소속 지점이 없습니다.")·쓰기 0회
  - 라우터 호출: agent(branchId "A") + partnerHub 켬 → 추천 캠페인 탭이 부르는 `partnerAdmin.leads`(AdminPartnerCampaigns.tsx:20)·`partnerAdmin.referralCodes`(LinkQrGenerator.tsx:20) FORBIDDEN 이 아니고 db 함수에 지점 ["A"] 가 넘어간다 / partnerHub 끔 → FORBIDDEN, db 함수 호출 0회. (두 프로시저는 이미 허용 구조라 코드 수정은 없다 — 시험만.)
- `server/rp4.partnerNotifications.test.ts`: firestore 목으로 db 함수를 직접 시험한다. 문서 4개 — branchId "A", "B", "main", 없음(필드 자체가 없음).
  - president·super_admin → 4개 전부
  - manager(branchId "A") → "A" 1개만 / branch_manager("A") → "A" 1개만 / agent("A") → "A" 1개만
  - manager(branchId "main") → "main" 1개만
  - manager(branchId 없음·빈 문자열·공백) → 빈 배열, **예외를 던지지 않는다**
  - 읽음 처리: manager "A" 가 "B" 문서 → NOT_FOUND, `update` 호출 0회 / "A" 문서 → `update({ isRead: true })` 1회 / 없는 id → NOT_FOUND, update 0회 / 필드 없는 문서 → manager 는 NOT_FOUND·0회, president 는 1회
  - `submitPartnerReview` 가 만드는 알림 문서에 `branchId` 가 들어간다: 파트너 지점 "A" 로 해석되면 "A", 해석 결과 null 이면 `branchId: null`
  - 거부 경로마다 쓰기(update·set·create) 0회를 단언하라.
- `client/src/pages/AdminPartnerHub.rp4.test.tsx`: `me.data = { role: "agent", menuGrants: { partnerHub: true } }` 로 렌더 → 탭 "운영 분석"·"콘텐츠 스튜디오"·"추천 캠페인" 보임, "발송 준비 목록"·"세컨드잡 홈 화면"·"사이트 설정" 안 보임. `role: "manager"` → "발송 준비 목록" 보임(SMS 플래그 켬). 기존 AdminPartnerHub.test.tsx 의 목 방식을 따른다.
- 셋 다 실행해 실패하는 것을 확인하고 REPORT 에 실패 줄 수를 적는다. 커밋 `test(coway): PL-RP4-1 …`.

### 2. 서버 지도 (shared/menuProcedureMap.ts)
- `MENU_RESTRICT_PROCEDURES` 에서 위 9개(partnerHub 8개 + opsDashboard.summary)를 빼고 `MENU_EXPAND_PROCEDURES` 에 같은 메뉴 값으로 넣는다: partnerHub 8개 → `["partnerHub"]`, opsDashboard.summary → `["insights"]`. 키는 알파벳 순서를 지킨다. partnerAdmin.templates·upsertTemplate 은 RESTRICT 그대로.
- `partnerAdmin.updateMessageJob` 은 RESTRICT 에서 지운다(3번에서 대표 전용이 된다 — 대표 전용 프로시저는 지도에 넣지 않는 RP2 규칙).
- 정산·보상 7개(reward.approve, reward.reject, reward.listPending, rewardSettlement.cancelConfirmed, rewardSettlement.monthSummary, partnerSettlement.listForMonth, partnerSettlement.commissionTable)는 **건드리지 마라**.
- 1행 주석 블록에 `PL-RP4: partnerHub 8·insights 1 을 EXPAND 로(사장님 C안), 발송 템플릿 2개는 발송 탭과 같이 팀장 이상, 정산·보상 7개는 사장님 확인 전 HELD_BACK` 한 줄을 더한다.
- `server/_core/menuProcedureMap.test.ts` 의 `HELD_BACK` 에서 옮긴 9개와 updateMessageJob 을 빼고 정산·보상 7개 + partnerAdmin.templates·upsertTemplate 2개만 남긴다. 다른 목록·시험 본문은 바꾸지 마라. `server/_core/menuGate.test.ts` 의 :28·:34·:50-54 처럼 옮긴 경로를 RESTRICT 로 고정한 단언은 **EXPAND 로 고정하는 단언으로 바꾼다**(지우지 마라). reward.approve 고정(:109-123)은 그대로.

### 3. 서버 알림·발송 (partnerAnalytics.ts, partnerOnboarding.ts, partnerAdmin.ts)
- `partnerAnalytics.ts` 에 지점 판정을 둔다: 직급이 president·super_admin 이면 "전부", 아니면 `user.actorBranchId ?? user.branchId` 를 trim 한 값, 비면 "없음". (leadAccessHelpers 의 resolveBranchScope 는 지점 없으면 예외를 던지므로 여기선 쓰지 마라 — 알림 목록은 빈 배열이어야 한다.)
- `listPartnerAppNotifications(role, user)`: 기존 쿼리(targetRole·isRead·createdAt·limit 50) 그대로 두고, 결과를 지점 판정으로 거른다 — "전부"면 그대로, 지점이면 `doc.branchId === 그 지점`만(필드 없음·null 은 제외), "없음"이면 빈 배열. 거르는 줄 위에 `// ponytail: limit(50) 뒤 지점 필터 — 다른 지점 알림이 몰리면 내 지점 알림이 덜 보인다, 필요하면 branchId 복합 색인` 주석.
- `markPartnerAppNotificationRead(id, user)`: 문서를 먼저 읽는다. 없으면 NOT_FOUND. 지점 판정이 "전부"가 아니면 `doc.branchId === 내 지점` 일 때만 update, 아니면 NOT_FOUND(다른 지점 존재를 알리지 않는다). TRPCError 메시지는 한국어("알림을 찾을 수 없습니다.").
- `submitPartnerReview`: 트랜잭션 **전에** `resolvePartnerBranchId(partnerId)`(server/db/partnerPortal.ts:66)로 지점을 구해 알림 문서 `tx.create(notifRef, { … })` 에 `branchId: 그 값 ?? null` 을 더한다. 다른 필드·문서 id 규칙·트랜잭션 구조는 바꾸지 마라.
- `partnerAdmin.ts`: :103 `notifications` 는 `listPartnerAppNotifications(<기존 직급 맵 식 그대로>, ctx.user)`, :104 `readNotification` 은 `({ input, ctx }) => markPartnerAppNotificationRead(input.id, ctx.user)`, :94 `updateMessageJob` 은 빌더만 `presidentProcedure` 로. **줄 수 200을 넘기지 마라**(한 줄 안에서만 고친다).
- `partnerAdmin.ts` :96(`analytics`)·:100(`advancedAnalytics`)의 `if (!MANAGER_PLUS.includes(…)) throw …` 한 줄씩을 지운다. 운영 분석 탭(AdminPartnerAnalytics.tsx:19)과 추천 캠페인 탭(AdminPartnerCampaigns.tsx:19)이 부르는데, 이 안쪽 가드 때문에 메뉴를 켠 상담원이 막힌다. 두 프로시저는 branchScopedProcedure(지점 범위 ctx.branchScope 유지)이고 RESTRICT `["partnerHub"]` + DEFAULT_CHANGE 라 기본값에서 상담원은 메뉴 게이트가 막는다. MANAGER_PLUS 의 다른 사용처(:48·:155·:161·:167·:174·:186)는 그대로.
- `server/routers/promoLinkRouter.ts` :24-26(create)·:69-71(list)·:84-86(counts)의 `if (!MANAGER_PLUS.includes(role)) { throw … }` 블록을 지운다(추천 캠페인 탭 PromoLinkForm·PromoLinkList 가 부른다). 세 프로시저는 branchScopedProcedure + RESTRICT `["partnerHub"]` + DEFAULT_CHANGE 라 기본값에서 상담원은 메뉴 게이트가 막는다. create 의 지점 없음 검사(:28-30)·`ctx.enforcedBranchId`·listPromoLinks 인자는 그대로. 쓰이지 않게 된 MANAGER_PLUS 상수·import 는 지운다. 기존 promoLinks.test.ts:549 "agent 직접 호출 → FORBIDDEN, 쓰기 0회" 는 메뉴 끔(기본 권한표) 조건으로 유지되어야 한다 — 실패하면 권한표 목을 기본값으로 명시해 맞추되 기대(FORBIDDEN·쓰기 0회)는 바꾸지 마라.
- `submitPartnerReview` 의 지점 읽기 줄 위에 `// ponytail: 트랜잭션 밖 지점 해석 — 심사와 지점 이동이 동시에 일어나면 옛 지점에 기록될 수 있다(라우터 assertPartnerBranchAccess 도 같은 한계), 필요하면 tx.get 으로 귀속 문서 재조회` 주석.
- `createPartnerAppNotification`(호출처 0건)은 건드리지 마라.
- 기존 시험(partnerOps.m4.test.ts:75-79 등)이 지점 필드 없는 문서를 팀장에게 보여 주는 걸 단언하면, 문서 픽스처에 branchId 를 넣거나 기대값을 새 규칙으로 바꾼다. 단언 삭제·건수 완화 금지. 바꾼 단언마다 REPORT 에 "파일:행 — 이전 → 이후 — 이유" 한 줄.

### 4. 화면 (AdminApp.tsx, AdminPartnerHub.tsx, AdminOpsDashboard.tsx)
- AdminApp.tsx:84(partner-content)·:86(partner-campaigns)·:88(partner-analytics): `minRole="manager"` 만 지운다(menuId="partnerHub" 유지). :85·:87(partner-messages)·:89 는 그대로.
- AdminPartnerHub.tsx: TABS 의 analytics·content·campaigns `minRole` 을 `"agent"` 로. messages(manager)·frontend·settings(president) 그대로. :100 `<AdminProtected minRole="manager">` → `<AdminProtected menuId="partnerHub">`.
- AdminOpsDashboard.tsx:163 `<AdminProtected minRole="manager">` → `<AdminProtected menuId="insights">`. :26 canSelectBranch(대표만 지점 선택)는 그대로.
- 화면 안의 다른 직급 판정은 건드리지 마라.

### 5. 마무리
- verify 를 포그라운드로 끝까지 돌려 exit 0 확인. 실패하면 고치고 다시(같은 게이트 3회 연속 실패면 멈춤).
- `_prod_batches/REPORT_PL-RP4.md`: 항목별 커밋 해시, 1번 시험의 작업 전 실패 줄 수·작업 후 통과, 바꾼 기존 단언 목록(파일:행 이전→이후 이유), 줄 수(partnerAdmin.ts ≤200), 지도 개수(EXPAND·RESTRICT 전후), verify 원문 끝 40줄. 커밋 `docs(coway): PL-RP4 REPORT`.

## 하지 마라 / 해도 된다
- 하지 마라: menuGate.ts·trpc.ts 수정, 정산·보상 7개 이동, 새 Firestore 색인, `typeof x === "function"` 같은 목 맞춤 분기, 문자열 쪼개기, 단언 삭제·대기 시간만 늘리기, 다른 지점 존재를 드러내는 오류 메시지(FORBIDDEN "다른 지점" 등), scripts/admin-qa 수정.
- 해도 된다: 새 시험 파일 3개 생성, owns 안 기존 시험의 픽스처에 branchId 추가, partnerAnalytics.ts 안에 작은 내부 함수 추가.
