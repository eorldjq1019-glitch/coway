---
intent: PL-DEN1 — 10-25 운영 실테스트 보완 7번 '너무 길거나 빽빽함' 중 4건(모바일 375). ① 상담원 계정은 "신규 운영자 온보딩 체크리스트" 카드가 모든 화면 맨 위에 붙어 본문이 한 화면 아래로 밀린다 → 홈에서만 보인다. ② 홈 지표 카드 9개가 세로 1열이라 약 1500px → 모바일 2열. ③ 상담 관리 칸반의 빈 열이 안내 없이 빈 상자 → "고객 없음" 한 줄. ④ 고객 혜택·추천 설정의 대상 제품 칩 90~100개가 한꺼번에 펼쳐져 폼이 1700px → 검색칸 + 선택한 것 먼저 + 높이 제한 스크롤.
risk: low
owns:
  - customer-home/client/src/pages/AdminShell.tsx
  - customer-home/client/src/pages/AdminDashboard.tsx
  - customer-home/client/src/components/admin/AdminKanbanCRM.tsx
  - customer-home/client/src/components/admin/growth/PromotionRulePanel.tsx
  - customer-home/client/src/components/admin/growth/growthTexts.ts
  - customer-home/client/src/lib/adminHelp/screens/today.ts
  - customer-home/client/src/components/admin/den1.density.test.tsx
  - _prod_batches/REPORT_PL-DEN1.md
owns_source: 클로드 확인(main, 서브에이전트 조사 + 원문) — ① AdminShell.tsx:150-152 조건 `meQuery.data && !onboardingDone && userRole === "agent"`, 같은 파일 :3 `useLocation`(wouter)·:17 `adminPath`·:32 `const [location] = useLocation()`·:67-72 에서 `location === adminPath("/…")` 비교를 이미 쓴다. ② AdminDashboard.tsx:153 `grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-3`, 카드 9개 :84-92. ③ AdminKanbanCRM.tsx:96 열 카드 영역(minHeight 60px, 빈 열 분기 없음). ④ PromotionRulePanel.tsx:79-101 칩 목록(검색 없음, allProducts 전체 map), 문구 growthTexts.ts. 시험 열거 `git grep -l -E "AdminShell|AdminDashboard|AdminKanbanCRM|PromotionRulePanel|growthTexts|OnboardingChecklist" -- '*.test.*'` → AdminShell.roleLabel.test.tsx, AdminShell.topbar.test.ts, rd1.operationsMoved.test.tsx(:110-114 AdminDashboard 원문에 `<AdminHandoverNotes />` 포함 검사), AdminApp.remount.test.tsx, AdminKanbanCRM.test.tsx, server/uxStatic.test.ts(:23-24 Kanban 원문), server/exportPermission.test.ts, server/leadDrawer2.static.test.ts, growthPanels.test.tsx(:149 렌더) 등 — 전부 owns 밖, 바꾸지 말고 통과 유지. 도움말: AdminDashboard.tsx → today.ts:21(/) 해시 갱신. AdminCustomers.tsx·AdminGrowthStudio.tsx 는 안 바꾼다. 줄 수: AdminDashboard.tsx 198·AdminKanbanCRM.tsx 188·PromotionRulePanel.tsx 170·AdminShell.tsx 162 — 200 넘기지 마라.
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-DEN1 — 모바일 밀도 4건

이 레인에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지, 모든 명령 포그라운드. 한글은 파일 편집 도구로만(커밋 전 diff 에 ?? 새로 없는지). 커밋 `fix(coway): PL-DEN1 모바일 밀도 — 온보딩 체크리스트 홈에서만, 홈 지표 2열, 칸반 빈 열 안내, 혜택 제품 칩 검색` + REPORT.

## 할 일 (순서대로)
1. **실패하는 시험 먼저** — `client/src/components/admin/den1.density.test.tsx`(jsdom, 원문 검사는 fs.readFileSync):
   - (a) AdminShell.tsx 원문의 OnboardingChecklist 렌더 조건에 `location === adminPath("/")` 가 들어 있다.
   - (b) AdminDashboard.tsx 원문의 지표 그리드 className 이 `grid-cols-2` 로 시작하는 기본값을 갖고 `grid grid-cols-1 gap-3 sm:grid-cols-2` 문자열은 없다.
   - (c) AdminKanbanCRM.tsx 원문에 `stageItems.length === 0` 분기와 문구 "고객 없음" 이 있다.
   - (d) PromotionRulePanel 을 제품 5개(이름 "정수기A","정수기B","공기청정기C","비데D","연수기E")로 렌더(필요한 trpc 목은 growthPanels.test.tsx 방식을 따른다)해서 검색칸(placeholder 는 growthTexts 의 새 문구)에 "정수기" 를 입력하면 칩이 2개만 보이고, 검색을 지우면 5개. 칩 목록 컨테이너 style 에 maxHeight 가 있다.
   단일 vitest(--testTimeout=20000)로 지금 실패 확인.
2. AdminShell.tsx:150 조건 끝에 `&& location === adminPath("/")` 추가(다른 줄 그대로).
3. AdminDashboard.tsx:153 className → `grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-3`. 카드 내용·순서 그대로.
4. AdminKanbanCRM.tsx:96 카드 영역: `stageItems.length === 0` 이면 카드 대신 `<div style={{ padding: "10px 0", textAlign: "center", fontSize: "12px", color: "var(--admin-text-muted)" }}>고객 없음</div>` 하나, 그 경우 minHeight 는 0. 비어 있지 않으면 지금과 같다.
5. PromotionRulePanel.tsx 칩 목록:
   - growthTexts.ts 에 `promoProductSearch: "제품 이름으로 찾기"` 추가.
   - `const [productQuery, setProductQuery] = useState("")` 와 `<input type="search" placeholder={GROWTH_TEXTS.promoProductSearch} …>`(스타일은 같은 파일 다른 입력칸과 같은 인라인 스타일)를 개수 라벨 아래에.
   - 보여 줄 목록 = 이름에 productQuery 가 들어간 것(대소문자 무시, 공백 trim), 정렬은 선택된 것 먼저(그 안 순서는 원래 순서).
   - 칩 컨테이너 style 에 `maxHeight: "240px", overflowY: "auto"` 추가. 칩 버튼에 `aria-pressed={on}` 추가. 선택·토글 로직은 그대로.
6. 도움말: customer-home 에서 `node scripts/admin-help-hash.mjs /` 결과로 today.ts `/` 항목 sourceHash 교체, reviewedAt "2026-10-25". `node scripts/check-admin-help.mjs` exit 0.
7. 단일 vitest(새 파일 + growthPanels.test.tsx + AdminKanbanCRM.test.tsx + rd1.operationsMoved.test.tsx + AdminShell.roleLabel.test.tsx + server/uxStatic.test.ts) 통과 → `npx tsc --noEmit -p .` → verify 포그라운드 끝까지 exit 0 → 커밋. REPORT 에 항목별 바꾼 줄, 각 파일 줄 수, 새 해시, verify 끝 30줄.

## 하지 마라 / 해도 된다
- 하지 마라: OnboardingChecklist.tsx 수정, 지표 카드 수·내용 변경, 칸반 열·카드 로직 변경, 프로모션 저장 로직 변경, owns 밖 시험 수정, 하네스·검사 스크립트 수정, 테스트 환경 감지 분기, 200줄 초과.
- 해도 된다: 위 조건·className·빈 열 분기·검색 상태 추가, 새 시험 파일, growthTexts 문구 1개 추가.
