# SPEC — 운영 대시보드 · 4판 · 2026-10-19 (PRD 1판 기준)

> 상태: **설계**(구현 전). 선행: PSEP1a(판정 함수 `isPartnerApplication`, server/leadSourceMatch.ts) 본선 합류.
> **2판 변경(codex REVIEW1 "승인 불가" 6항 중 5결함 반영 — 아래가 본문 해당 부분을 대체):**
> - **배정자**: `assigneeId` 만 읽지 말고 기존 정규 헬퍼 `leadAssigneeOf(lead)`(server/leadAccessHelpers.ts:19-20 — assigneeId·assignedToUserId 둘 다)로. **제품**: `planJson.productIds` 와 수동 접수의 단수 `planJson.productId`(server/procedures/manualConsultation.ts:98-100)를 합쳐 정규화.
> - **응답 KPI 두 개로 분리**: ① 30분 응답률 = firstContactAt − createdAt ≤ 30분 비율 ② 마감 준수율 = firstContactAt ≤ slaDueAt 비율(slaDueAt 은 실제로 접수+4시간 — shared/consultationCore.ts:58). 화면 이름도 둘로("30분 안 응답", "마감 안 응답").
> - **지점 범위·방문 통계**: 비본사는 입력 branchId 무시·자기 지점 강제(리드 쪽 기존 헬퍼 server/leadAccessHelpers.ts:101-125). 방문 이벤트에는 branchId 가 없으므로(server/db/analyticsEvents.ts:7-16) **지점 사용자에게는 방문 관련 값(visitors·funnel visit/product_view/consult_open·devices) 전부 null** + 화면 "방문 통계는 본사 화면에서만 — 지점별 방문은 아직 구분하지 않아요". 본사(전 지점 보기)만 방문 숫자. 본사가 특정 지점을 골라도 방문은 null(전 지점 값을 지점 값처럼 보이지 않게).
> - **날짜**: 입력 `from`/`to` 는 `YYYY-MM-DD` 문자열(zod regex), 서버가 `[from KST 00:00, to 다음 날 KST 00:00)` 로 변환. 포함 일수 `(to − from) + 1 ≤ 92`. 상한은 **5001건 조회 → 5001건이면 5000 만 쓰고 truncated=true**.
> - **방문 이벤트 재사용**: analytics.summary 의 집계가 라우터 안에 인라인(server/routers/analytics.ts:40-166)이라 그대로 못 쓴다 → OPS1 에서 `loadAnalyticsSummary({ app, fromTs, toTs })`(db 모듈) + 순수 집계 함수로 **추출**하고 analytics.summary 는 그걸 호출하게(동작 동일 — 기존 시험 통과). 저장소 상한(Firestore 1000·Supabase 5000, server/db/analyticsEvents.ts:76-105)에 닿으면 `truncated` 를 돌려주고 대시보드 방문 KPI 옆에 "일부만 셈" 표시.
> - **옛 페이지 삭제 파급(OPS2 owns 에 포함)**: AdminApp.tsx:34-36,89-90 라우트·lazy import, client/src/lib/adminPreload.ts:30-32, client/src/lib/adminHelp/screens/marketing.ts:4-35, client/src/lib/adminPolling.test.ts:90-96(파일 직접 검사 시험). 시험 추가: /reports·/visitors → /insights 리다이렉트, /insights 는 manager 미만 차단, 상담 관리에 '방문·설치 일정' 탭 렌더. 견적 편집기는 상담 상세(AdminLeadDetailDrawer.tsx:183)에 이미 있으므로 성과 리포트 미리보기만 삭제(컴포넌트 유지).
> - **3판(codex REVIEW2 7항)**: 본문 §1 을 2판 블록과 일치시킴(날짜 문자열·5001·leadAssigneeOf·productId 단수), 마감 전 응답률(slaComplianceRate)을 kpi·agents 반환·화면·시험에 추가, 방문 이벤트명 매핑 명시, 리드/방문 절단 플래그 분리(leadTruncated·analyticsTruncated), OPS2 owns 에 client/src/lib/adminNavGroups.ts(:47-48 메뉴) 추가.
> - **4판(codex REVIEW3)**: 날짜 zod regex+실제 날짜, 미응답 분모 규칙, 방문 절단 표시·화면 시험, /visitors 리다이렉트 시험, 반환 블록 줄바꿈 정리, OPS2 owns 명시(§6). 나머지 지적 없음 — 클로드 핀 검수로 확정(4라운드 생략).
> - 색인: (branchId, createdAt DESC)·users(role, branchId) 이미 있음(codex 확인) — 새 색인 없음.

## 1. 서버 — `opsDashboard.summary`(새 라우터 server/routers/opsDashboard.ts, managerProcedure)
입력(zod): `{ from, to: z.string().regex(/^d{4}-d{2}-d{2}$/) 이고 실제 있는 날짜(2026-02-30 거부), to 포함, branchId?: string }` → 서버가 `[from KST 00:00, to 다음 날 KST 00:00)` 로 변환
- 포함 일수 `(to − from) + 1 ≤ 92`, from ≤ to, 미래 to 는 오늘로 자름. 위반은 BAD_REQUEST(한국어 문구).
- 지점 범위: 기존 지점 범위 헬퍼(leadInbox 등과 같은 것)로 — 지점 사용자는 자기 branchId 강제, 본사(president·super_admin)만 입력 branchId 사용(없으면 전 지점). scripts/check-branch-scope.mjs 통과.

계산(server/db/opsDashboard.ts, 순수 함수 `computeOpsDashboard(leads, users, visitors, range)` 를 따로 — 시험 대상):
- 원천: consultationRequests `createdAt` ∈ [from, to+1일) (+ branchId), `orderBy createdAt desc` `limit 5001` — 5001건이면 마지막 건을 버리고 `leadTruncated: true` → 화면 "기간이 너무 넓어 일부만 셌어요" 경고. 색인: 기존 (branchId, createdAt) / (createdAt) 확인 — 없으면 구현 배치가 firestore.indexes.json 에 추가하고 REPORT 에 "배포는 사장님" 명시.
- 제외: `isPartnerApplication(d)`, `isPurged === true`, status/leadStage 가 삭제(deleted) 인 것.
- 단계 판정: `leadStage ?? status`. 계약 = "won" 또는 "contract_ready"(기존 analyticsLeads 와 같은 규칙 — 공유 상수로 뽑아 재사용).
- 첫 응답: `firstContactAt - createdAt`(둘 다 있을 때). 중앙값(분, 반올림), 30분 이내 비율(within30Rate), 마감 전 응답률(slaComplianceRate = firstContactAt ≤ slaDueAt 비율, slaDueAt 없는 건은 분모 제외. 미응답 건: 지금이 slaDueAt 전이면 분모 제외, 지났으면 실패로 분모 포함), 24시간 초과 건수. 첫 응답 없는 건은 "미응답 N".
- 반환:
```
{ range:{from,to}, leadTruncated, analyticsTruncated, kpi:{ leads, won, conversionRate, firstResponseMedianMin|null, within30Rate|null, slaComplianceRate|null, over24hCount, unanswered, visitors|null, visitorsApprox:true },
  daily:[{ date:"YYYY-MM-DD"(KST), visitors|null, leads, won }],   // 기간 모든 날짜 채움(0 포함)
  funnel:[{ step:"visit"|"product_view"|"consult_open"|"lead"|"won", count|null }],
  channels:[{ channel, label, leads, won }],                       // leadSourceChannel 기준, 라벨은 UX1 칩 라벨과 같은 표
  agents:[{ userId, name, role, assigned, won, conversionRate, firstResponseMedianMin|null, within30Rate|null, slaComplianceRate|null, over24hCount }],
  products:[{ productId, name, interested, won }],                // planJson.productIds + 단수 planJson.productId 합쳐 중복 제거, 상위 20
  devices:{ mobile, desktop }|null }
```
- agents: users 를 `role in ["agent","manager"]` **and** 지점 범위로 **쿼리에서** 거른다(limit 100 앞자르기 금지 — 지점 범위 쿼리 `where role in` 로). 배정자는 `leadAssigneeOf(lead)`(server/leadAccessHelpers.ts:19-20 — assigneeId·assignedToUserId)로 판정하고, 그 값이 이 집합 밖이면 순위에 넣지 않는다(대표·개발자 배정 건 제외). 이름 = `name` 우선, 없으면 이메일 @ 앞부분. 정렬: 계약↓ → 전환율↓ → 배정↓, 배정 0은 맨 아래.
- products: 이름은 products 컬렉션 일괄 조회(ID 30개씩 in) — 없으면 "삭제된 제품".
- visitors·funnel 의 visit/product_view/consult_open·devices: OPS1 이 추출하는 `loadAnalyticsSummary({app:"customer",fromTs,toTs})` 사용. 이벤트 매핑: visit←page_view, product_view←product_sheet, consult_open←consult_open(server/routers/analytics.ts:46-53,140-149). 저장소 조회는 각 상한+1건(Firestore 1001·Supabase 5001)으로 해 초과면 `analyticsTruncated: true`. 지점 사용자·본사의 특정 지점 선택에서는 방문 값 전부 null(2판 블록). `analyticsTruncated` 면 방문 KPI·일별 방문·전환 단계 옆에 "일부만 셈" 표시. **쇼룸 단계(showroom·scene)는 쓰지 않는다**. 이벤트가 없으면 null(화면 "아직 집계 전"). 날짜 경계는 KST.

## 2. 기존 서버 정리
- server/db/analyticsLeads.ts computeAgentPerformanceMetrics: 위 agents 규칙과 같게(역할 agent·manager, 파트너 지원 제외) — 옛 /reports 가 사라져도 다른 호출부(주간 CSV 등)가 쓰면 같은 숫자가 나와야 한다. 호출부 grep 후 쓰는 곳 없으면 opsDashboard 로 대체하고 함수 삭제는 하지 않는다(다음 정리 배치).
- server/routers/analytics.ts:142 고객 퍼널 2단계 "showroom" 고정 → 제거(단계 배열에서 빼고 클라이언트 FunnelBars 라벨도).

## 3. 화면 — client/src/pages/AdminOpsDashboard.tsx(+ 하위 컴포넌트, 각 200줄 이하)
- 라우트 `/insights`(AdminApp.tsx, minRole manager). 메뉴: client/src/lib/adminNavGroups.ts(:47-48 성과 리포트·방문자 행동 분석 항목 삭제 — 시험으로 확인) 고객·마케팅 그룹 첫 항목 "운영 대시보드". "성과 리포트"·"방문자 행동 분석" 메뉴 삭제, 라우트 `/reports`·`/visitors` 는 `/insights` 로 리다이렉트(기존 리다이렉트 패턴 — /audit 처럼).
- 상단: 기간 칩 [오늘][어제][이번 주][이번 달][지난 30일] + 직접(시작·끝 `<input type="date">`), 본사면 지점 선택. 선택은 URL 쿼리(?from=&to=&branch=)로 — 새로고침·공유 유지.
- 섹션 순서: ① 요약 7칸(상담 접수·계약·전환율·첫 응답 중앙값·30분 안 응답·마감 전 응답률·방문자) — 각 "?" 툴팁에 PRD §4 문장 ② 일별 추이(막대: 접수·계약, 선: 방문자 — 기존 charts/BarChart 재사용) ③ 전환 단계(기존 FunnelBars 재사용, 쇼룸 라벨 삭제) ④ 유입 경로별 표 ⑤ 상담원 순위(기존 AgentPerformanceTable 을 새 칸으로 고쳐 재사용, CSV 다운로드 유지 — 칸 이름 한글) ⑥ 제품별 상위 20 ⑦ 기기.
- 빈 기간: 섹션별 "이 기간엔 아직 기록이 없어요".
- 문구는 ko.json `opsDashboard.*`(i18n 래칫), tsx 한글 리터럴 금지.

## 4. 옮기기·삭제
- AppointmentCalendar → AdminCustomers.tsx 탭 "방문·설치 일정"(칸반 / 고객 목록 / 방문·설치 일정).
- EstimateEditor 미리보기(AdminReports.tsx:175) → 삭제(컴포넌트 파일은 상담 상세에서 쓰면 유지, 아무도 안 쓰면 삭제 — grep).
- AdminReports.tsx·AdminVisitorAnalytics.tsx: 라우트에서 빠지면 파일 삭제(시험 포함 grep 후). 세컨드잡 사이트 방문 통계는 AdminPartnerAnalytics 에 이미 있으면 버리고, 없으면 그 화면에 카드 하나로.
- 도움말 client/src/lib/adminHelp/screens: reports·visitors 항목을 insights 하나로.

## 5. 3D 쇼룸 잔재(관리자) — 별도 배치 SHR1(같은 날 병렬 가능, 파일 겹침 없게)
파일:행 목록은 10-19 전수 조사(이 폴더 REVIEW 이전 메모 — 클로드 대화) 기준으로 구현 배치 owns 에 명령으로 열거해 넣는다: AdminGrowthStudio.tsx:32, catalogStats.ts:44-63(마커 클릭 → 제품 상세 조회 이벤트), AdminOperationsMonitor.tsx:58,78, AdminTagManager.tsx:60, AdminLeadCtiSection.tsx:27,110,115·leadDrawerText.ts:1(버튼 "상품 안내 링크 복사", 링크는 고객 스토어 주소), adminHelp/screens/{marketing,operations,dev,showroom}.ts, ko.json:1316 로그인 설명, 제품 폼 장면 관련(AdminLegacySceneFields·AdminProductSceneImagesTab·AdminProductFormPlacement·AdminProductList 장면 필터·SchedulePublicationForm 장면·AdminImageStudioModal "실사 쇼룸 씬으로 적용")은 '옛 쇼룸 설정' 접기 안으로 숨김(데이터·API 그대로). 고아 페이지 pages/AdminSceneEditor.tsx 삭제(라우트·import 0건 확인 후).

## 6. 배치
- **OPS1** 서버(opsDashboard 라우터·순수 계산·analyticsLeads 순위 규칙·analytics showroom 단계 제거) + 시험.
- **OPS2** 화면(owns 필수: client/src/AdminApp.tsx·client/src/lib/adminNavGroups.ts·client/src/lib/adminPreload.ts·client/src/lib/adminHelp/screens/marketing.ts·client/src/lib/adminPolling.test.ts·client/src/pages/AdminCustomers.tsx — /insights·메뉴·리다이렉트·캘린더 이동·견적 미리보기 삭제·옛 페이지 삭제·도움말). OPS1 뒤.
- **SHR1** 쇼룸 잔재 정리(OPS 와 파일 겹침 없음 — FunnelBars·AdminVisitorAnalytics 는 OPS 쪽).
- 시험(필수): ① 파트너 지원·삭제·퍼지 건 제외 ② 대표·개발자·지점장·pending 은 순위에 없음, 배정 0 상담원은 있음 ③ 첫 응답 중앙값 — [5분, 10분, 26149분] → 10분, 24시간 초과 1, 마감 전 응답률(slaDueAt 접수+4h) 2/3, slaDueAt 없는 건 분모 제외, assignedToUserId 만 있는 건도 순위에 집계 ④ 일별 배열이 빈 날 0 으로 채워짐, KST 경계(UTC 15:00 = 다음 날) ⑤ 92일 초과 BAD_REQUEST ⑥ 지점 사용자가 다른 branchId 넣어도 자기 지점 ⑦ 5001건 → 5000건만 쓰고 leadTruncated, 방문 상한+1 → analyticsTruncated ⑧ 화면: 기간 칩 → URL 쿼리, /reports·/visitors 둘 다 → /insights, 메뉴에 두 항목 없음, "마감 전 응답률" 라벨과 값 렌더, analyticsTruncated 면 "일부만 셈" 표시, 지점 사용자 화면에 방문 숫자 대신 안내 문구 ⑨ 미응답 마감 전/후 분모 처리.
- M 완료 조건(handoff 0-1): QA 계정 실주행(admin-qa-drive) 스크린샷 — /insights 기간 바꾸기 → 순위표 → 상담 관리 일정 탭.
