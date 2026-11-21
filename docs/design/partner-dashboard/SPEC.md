# 기능명세 — 장팀장렌탈 현황 대시보드 (PDASH1)

근거 조사: 2026-11-22 저장소 8f1f5e9 읽기 조사. 지원자 = `consultationRequests` 중 `isPartnerApplication(data)`(server/leadSourceMatch.ts:22-31) 참이고 `isPurged` 아님.

## 0. 공통
- 화면 `client/src/pages/AdminPartnerDashboard.tsx`(새, 200줄 이하), 주소 `adminPath("/partner-dashboard")`.
- 데이터는 서버 프로시저 1개 `partnerAdmin.dashboardSummary`(조회 전용, 쓰기·감사 로그 없음). 화면은 이것 하나만 부른다.
- 권한(사장님 11-22 "일단 전부 다 볼 수 있게, 권한 칸에 한 줄 추가해서 제어"): `branchScopedProcedure`(agent 이상). 직급별 메뉴 권한 표에 새 메뉴 `partnerDashboard`("장팀장렌탈 현황", 기본 agent — 현장 3직급 모두 켜짐)를 추가하고, `shared/menuProcedureMap.ts` 의 `MENU_RESTRICT_PROCEDURES` 에 `"partnerAdmin.dashboardSummary": ["partnerDashboard"]` 를 넣어 표에서 끄면 서버도 거부한다. 이미 저장된 권한 문서에는 이 줄이 없으므로, 저장 문서를 읽는 곳(server/db/roleMenuPerms.ts:58·88)에서만 `fillLateMenuDefaults(raw)`(shared/roleMenuPerms.ts 새 함수)로 **나중에 추가된 메뉴(`LATE_ADDED_MENUS = ["partnerDashboard"]`)의 키가 아예 없을 때만** 기본 줄을 채운 뒤 `normalizeGrants` 에 넘긴다. `normalizeGrants` 자체는 바꾸지 않는다(입력이 객체가 아니면 전부 false, "누락 칸은 되살리지 않는다" 규칙 그대로 — shared/roleMenuPerms.test.ts:98). 조회 실패 시 fail-closed(`normalizeGrants(null)`)도 그대로. 지점 범위(`ctx.branchScope.kind === "only"`)면 그 지점 지원자만 센다. 방문 수 등 사이트 전체 분석은 `kind === "all"` 일 때만 채우고 아니면 `null`(partnerAnalytics.ts 와 같은 규칙).
- 기능 스위치: `partner_recruiting` 꺼짐이면 막힌다 — 서버 `PARTNER_FLAG_PROCEDURES` 에 `"partnerAdmin.dashboardSummary"`, 화면 `shared/adminNavFlags.ts` 에 `"/partner-dashboard": "partner_recruiting"`.
- 서버 캐시 60초(범위 키별). 화면은 `refetchInterval` 60초 + 새로고침 버튼.
- 날짜 경계는 KST(UTC+9). 오늘 = KST 자정부터, 이번 주 = KST 월요일 자정부터, 이번 달 = KST 1일 자정부터.
- 개인정보: 응답에 전화·이메일 없음. 이름은 서버에서 `maskName`(shared/pii.ts:40)으로 가려 보낸다.

## 1. 숫자 카드
| 카드 | 계산 | 출력 필드 |
|---|---|---|
| 오늘 새 지원 | 지원자 중 createdAt ≥ 오늘 KST 0시 | `todayNew`, 보조 `weekNew`(이번 주) |
| 아직 연락 안 함 | `partnerApprovalStatus==="pending"` 이고 `status==="new"` 이고 `firstContactAt` 없음 이고 `lastContactedAt` 없음 | `notContacted`, 보조 `oldestWaitingAt`(그중 createdAt 최솟값, ISO 또는 null) |
| 서류·승인 대기 | 서류: `partner_documents` 중 `status==="submitted"` 건수(지점 범위면 partnerId 가 그 지점 지원자 id 인 것만). 승인: `partnerApprovalStatus==="pending"` 건수 | `docsPending`, `approvalPending` |
| 활동 중 지원자 | `partnerApprovalStatus==="approved"` 이고 `status!=="archived"` | `activeApplicants`, 보조 `approvedThisMonth` = `referralCodes` 중 `ownerConsultationId` 가 있고 createdAt ≥ 이번 달 KST 1일(승인 때 추천 코드가 발급되므로 발급 시각을 승인 시각으로 쓴다) |

## 2. 처리 대기 지원자 목록
- 대상: `partnerApprovalStatus==="pending"` 지원자, createdAt 오래된 순 5명.
- 항목 출력 `waiting[]`: `{ id, maskedName, step, createdAt(ISO), nextFollowUpAt(ISO|null) }`.
- `step`: `status==="new"` 이고 연락 기록 없음 → `"not_contacted"`(연락 전), `status==="new"`·`"contacted"` 이고 연락 기록 있음 → `"contacted"`(연락함), `status==="qualified"` → `"guiding"`(안내 진행). 그 밖 → `"other"`.
- 화면: 이름 · 단계 배지 · "기다린 시간"(지금 − createdAt, 1시간 미만 "방금", 24시간 미만 "N시간", 그 이상 "N일"). `nextFollowUpAt` 이 있으면 단계 배지 옆에 "다음 연락 MM/DD HH:mm"(KST).
- 누르면 `adminPath("/partner-leads") + "?id=" + id` 로 이동. 지원자 화면(`AdminPartnerLeads.tsx:27`)은 첫 렌더에서 주소의 `id` 를 읽어 `selectedId` 초기값으로 쓴다(있을 때만).
- 0명: "처리 대기 지원자가 없어요."

## 3. 최근 30일 지원 흐름
- 방문·신청 시작·접수: `loadAnalyticsSummary({ app: "partners", fromTs: 지금−30일, toTs: 지금 })`(server/db/analyticsSummary.ts:132)의 `uniqueVisitors`, `funnel` 의 `apply_start`·`apply_submit` count. 지점 범위면 셋 다 `null`.
- 승인: 지원자 중 createdAt ≥ 지금−30일 이고 approved 인 수(지점 범위에도 채운다).
- 출력 `funnel30`: `{ visitors: number|null, applyStarts: number|null, applySubmits: number|null, approved: number }`.
- 화면: 4줄 막대(가장 큰 값 = 100%). null 은 "전체 권한에서만 보여요" 한 줄로 대체. 아래 한 줄 = 단계 사이 이탈이 가장 큰 구간 "A → B 에서 N% 빠짐"(계산 가능한 구간만).

## 4. 어디서 왔나
- 대상: 지원자 중 createdAt ≥ 지금−30일.
- 분류(앞에서부터 처음 맞는 것): `utmSource` 를 소문자로 → naver 포함 "네이버", kakao 포함 "카카오", instagram·ig 포함 "인스타그램", google 포함 "구글", youtube 포함 "유튜브", 그 밖 값이 있으면 그 값 그대로; `utmSource` 없고 `referralCode` 있으면 "장팀장 소개 링크"; 둘 다 없으면 "직접·알 수 없음".
- 출력 `sources30`: `{ label, count }[]` 많은 순 상위 5, 나머지는 "기타" 하나로 합침. 합계 `sourcesTotal`.

## 5. 요일별 접수
- 출력 `weekday`: `{ thisWeek: number[7], lastWeek: number[7] }` (월~일, KST, 지원자 createdAt 기준).
- 화면: 요일마다 막대 두 개(지난주 회색, 이번 주 강조). 오늘 이후 요일의 이번 주 막대는 0.

## 6. 사이트 점검
| 줄 | 계산 | 출력 |
|---|---|---|
| 공개 콘텐츠 마지막 수정 | `contentItems` 중 `locale==="ko"` updatedAt 최댓값 | `contentUpdatedAt`(ISO\|null) |
| 진행 중 모집 캠페인 | `campaigns` 중 `enabled===true` 수 + `partnerCampaigns` 중 `isActive===true` 수 | `activeCampaigns` |
| 준법 경고 | `compliance_flags` 중 `status in ["flagged","held"]`(해제 `cleared` 아닌 것 — 새 경고는 "held" 로 생긴다, server/db/partnerCompliance.ts:85) 수, `.limit(200)`. 이 컬렉션에는 branchId 가 없으므로 지점 범위면 `null` | `complianceOpen`(number\|null) |
- 지점 범위면 콘텐츠·캠페인은 전체 값을 그대로 보인다(지점 구분 없는 데이터).

## 7. 조회 한도·성능
- 지원자 조회는 `.limit()` 필수(하네스 비한도 쿼리 게이트). 전체 범위: `consultationRequests.where("partnerApprovalStatus","in",["pending","approved","rejected"]).limit(3000)`. 지점 범위: `where("branchId","in",묶음)`(10개씩 나눔, server/db/partnerLeads.ts:77-80 방식, orderBy 없음) + `partnerApprovalStatus` 조건은 메모리에서 거름, 묶음마다 `.limit(3000)`, 합계가 3000 을 넘거나 어느 묶음이 3000 에 닿으면 truncated.
- 집합 차이(설계 검수 [높] 반영): `isPartnerApplication` 은 `source` 가 partner 이거나 `issuedReferralCode` 만 있어도 참이다. 이 대시보드는 `partnerApprovalStatus` 가 있는 지원자만 센다. 지금 지원 경로(shared/consultationCore.ts:91-92)는 모든 지원서에 `partnerApprovalStatus:"pending"` 을 넣으므로 빠지는 것은 상태값이 생기기 전의 옛 문서뿐이고, 그 문서는 승인 대기·활동 중 어느 쪽에도 들 수 없다. 화면 "최근 3000건" 안내 옆에 쓰지 않는다(사용자에게 의미 없음). 조회 뒤 메모리에서 `isPartnerApplication(data) && !data.isPurged` 로 한 번 더 거른다.
- 3000건에 닿으면 응답 `truncated: true`, 화면 상단에 "최근 3000건까지만 셌어요" 한 줄.
- 새 복합 색인을 만들지 않는다(단일 필드 조건만 쓴다). `partner_documents`·`compliance_flags`·`referralCodes`·`contentItems` 조회도 각각 `.limit(1000)` 이하.

## 8. 예외
- 프로시저 실패: 화면 `ExperienceState` 오류 + 다시 시도 버튼(`ADMIN_STATE_TEXT`).
- 분석 이벤트 조회만 실패: 흐름 구역의 방문·시작·접수를 null 로 두고 나머지는 정상 표시(서버에서 try/catch, 실패 사유는 서버 로그만).
- 권한 표에서 끈 직급: 메뉴가 안 보이고 주소로 들어와도 `AdminProtected` 가 막는다. 서버도 menuGate 가 FORBIDDEN.

## 9. 양쪽 정렬 (같은 데이터를 쓰는 앱)
- `consultationRequests`·`partner_documents`·`referralCodes` 는 장팀장렌탈 모집 앱(partners-recruiting)과 고객 앱이 쓴다. 이 기능은 **읽기만** 하고 필드·스키마·규칙을 바꾸지 않는다 → 상대 앱 영향 없음.
- `analytics_events` 의 `app: "partners"` 이벤트는 모집 앱이 보낸다. 이벤트 이름(`page_view`·`apply_start`·`apply_submit`)은 shared/analytics.ts:36-46 기준이며 바꾸지 않는다.

## 10. 메뉴·도움말·시험에 같이 들어가는 것
- `client/src/lib/adminNavGroups.ts` partners 그룹 맨 앞: `{ section: "현황", href: adminPath("/partner-dashboard"), label: "장팀장렌탈 현황", icon: LayoutDashboard, minRole: "agent", menuId: "partnerDashboard" }`.
- 권한 표: `shared/roleMenuPerms.ts`(MENU_IDS 19개 — "partnerHub" 다음에 "partnerDashboard", MENU_DEFAULT_MIN_ROLE agent, LATE_ADDED_MENUS), `server/routers/roleMenuPermsRouter.ts` grantsInputSchema 에 한 줄, `client/src/lib/roleMenuPermsTexts.ts` MENU_META_LIST 에 한 줄(장팀장렌탈 그룹), `client/src/locales/ko.json` 에 `"roleMenuPerms.menus.partnerDashboard": "장팀장렌탈 현황"`.
- `client/src/AdminApp.tsx` 라우트 등록(`AdminProtected menuId="partnerDashboard"`).
- 도움말 `client/src/lib/adminHelp/screens/partners.ts` 의 `PARTNERS_HELP` 에 `"/partner-dashboard"` 1개(이 객체가 `client/src/lib/adminHelp/screens.ts:13` 의 SCREEN_HELP 로 합쳐진다 → 25 → 26). `sourceHash` 는 `node scripts/admin-help-hash.mjs /partner-dashboard` 값.
- 지원자 화면 `client/src/pages/AdminPartnerLeads.tsx:27` 의 `useState<string | null>(null)` 을 주소 `?id=` 를 읽는 초기값 함수로 바꾼다(줄 수 그대로). 이 파일이 바뀌므로 `/partner-leads` 도움말 `sourceHash`·`reviewedAt` 도 `node scripts/admin-help-hash.mjs /partner-leads` 값으로 갱신(scripts/check-admin-help.mjs:60 게이트).
- 시험 수정: adminNavGroups.test.ts 줄 45(3→4)·줄 131(section 배열 앞에 "현황"), screensContent.test.ts 키 개수 25→26. 확인만: adminNav.test.ts(새 라우트가 NAV 에 있으므로 예외 목록 수정 없음), server/_core/partnerFlagGate.test.ts. 상담원 순서 시험(adminNavGroups.test.ts 줄 26-31)은 "장팀장렌탈 지원자" 앞에 "장팀장렌탈 현황"이 들어간다. 메뉴 개수 시험: shared/roleMenuPerms.test.ts 줄 16(18→19)·고정 목록, client/src/pages/AdminRoleMenuPerms.test.tsx 줄 113·128(18→19).
- 파비콘: `client/public/favicon.svg` 를 64×64 viewBox 의 둥근 사각형(rx 14, fill #2d4b3d) + 가운데 흰 "장"(font-weight 800, Pretendard/Noto Sans KR/sans-serif) 으로 바꾼다. index.html 은 그대로.
- 경로 정정: 지점 나눔 근거는 `server/db/partnerLeads.ts:77-80`.
