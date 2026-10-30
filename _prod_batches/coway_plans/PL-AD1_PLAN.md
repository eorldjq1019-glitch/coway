---
intent: PL-AD1 — 사장님 10-31 "관리자 검수한 거까지 쭉 진행, 쓸모없는 것들 안 보이게, 고객 문의 누락 절대 없어야". 관리자 정리 묶음(결정 불필요분): ① 세컨드잡 지원자 목록 날짜 기본값 "이번 달" → "올해 전체"(11-01 광고 시작 날 10월 문의가 기본 화면에서 안 보이는 문제) ② 이름 혼용 정리(지점 현황·운영 대시보드·전체 현황 구분, 고객 사이트/스토어/고객 홈 통일, "히어로", "관리자 승인 센터", "AI 공간 합성 스튜디오") ③ 같은 설정 두 곳(홈 영상·이달의 혜택 카드) → 홈 편집기 한 곳 + 다른 쪽은 이동 링크 ④ AI 콜센터 데모는 개발자 기능 스위치 카드 안 링크로, 스위치 설명을 실제와 맞춤. 삭제 없음(숨김·이동·이름만).
risk: medium
owns:
  - customer-home/client/src/components/admin/partner-leads/usePartnerLeadFilters.ts
  - customer-home/client/src/components/admin/partner-leads/ad1.dateDefault.test.tsx
  - customer-home/client/src/lib/adminNavGroups.ts
  - customer-home/client/src/lib/adminNavGroups.test.ts
  - customer-home/client/src/locales/ko.json
  - customer-home/client/src/components/admin/AdminNavAccordion.rp1.test.tsx
  - customer-home/client/src/components/admin/home-editor/homeEditorTexts.ts
  - customer-home/client/src/components/admin/home-editor/HomeEditor.test.tsx
  - customer-home/client/src/lib/storeSiteAdminTexts.ts
  - customer-home/client/src/pages/AdminDashboard.tsx
  - customer-home/client/src/pages/AdminOverview.tsx
  - customer-home/client/src/pages/AdminOpsDashboard.test.tsx
  - customer-home/client/src/components/admin/ops/ops1.numbers.test.tsx
  - customer-home/client/src/pages/AdminUserApproval.tsx
  - customer-home/client/src/components/admin/adminDialog.test.tsx
  - customer-home/client/src/components/admin/AdminProductFormBasic.tsx
  - customer-home/client/src/components/admin/AdminProductFormBasic.test.tsx
  - customer-home/client/src/components/admin/AdminProductForm.pr1.test.tsx
  - customer-home/client/src/components/admin/studio/studioCompose.ts
  - customer-home/client/src/components/admin/growth/growthTexts.ts
  - customer-home/client/src/components/admin/growth/growthPanels.test.tsx
  - customer-home/client/src/lib/adminHelp/screens/operations.ts
  - customer-home/client/src/lib/adminHelp/screens/showroom.ts
  - customer-home/client/src/lib/adminHelp/screens/marketing.ts
  - customer-home/client/src/lib/adminHelp/screens/today.ts
  - customer-home/client/src/lib/adminPolling.test.ts
  - customer-home/client/src/pages/AdminLoginForm.tsx
  - customer-home/client/src/components/admin/DeveloperSections.tsx
  - customer-home/client/src/pages/AdminSystem.tsx
  - customer-home/server/db/featureFlags.ts
  - customer-home/scripts/admin-qa/scenarios/routes-all.mjs
  - customer-home/scripts/admin-qa/uxTabTargets.mjs
  - customer-home/scripts/admin-qa/ux-sweep.test.mjs
  - _prod_batches/REPORT_PL-AD1.md
owns_source: 클로드 확인(서브 조사 2건 10-30 + git grep -lE 로 대상 문자열 전부 열거). ① usePartnerLeadFilters.ts:54-58 기본 dateRange { kind: "month", year, month: 오늘 월 }(resetFilters 도 같은 기본값을 쓰는지 확인), 타입 client/src/lib/leadDateRange.ts:5 month: number  또는  "ALL"(올해 전체 = month "ALL"). 목록 서버 경로(leadInbox)·필터 판정 함수(leadFilterUtils·leadDateRange.ts)는 바꾸지 않는다. ② 문자열 열거: git grep -lE "지점 현황 또는 운영 대시보드 또는 전체 현황 또는 스토어 사이트 관리로 또는 스토어 보기 또는 스토어 홈 또는 고객 홈 편집기 또는 홈 화면 편집 또는 메인 배너 \(히어로\) 또는 히어로는 첫 번째 또는 링크 시험 또는 관리자 승인 센터 또는 AI 공간 합성 스튜디오" -- client/src scripts/admin-qa 결과 26개 파일(위 owns). ③ 홈 영상 AdminHomeVideoPanel 이 개발자  의  기능 스위치(DeveloperSections.tsx:18)와 홈 편집기(ExternalSectionSettings.tsx:19) 두 곳, 이달의 혜택 카드 AdminHomeBenefitsCard 가 고객 문구·운영 기준(AdminSystem.tsx:6)과 편집기 두 곳. ④ /callcenter(AdminApp.tsx:79)는 메뉴 없이 개발자 콘솔 링크(AdminDeveloperConsole.tsx:114)로만 닿고, 기능 스위치 ai_callcenter 설명(server/db/featureFlags.ts:37)은 "관리자 메뉴에 보이거나 숨김"인데 메뉴 항목이 없다. 관리자 도움말 해시 원천 파일을 바꾸면 node scripts/admin-help-hash.mjs 화면 경로 의  갱신, 검사 node scripts/check-admin-help.mjs. 세컨드잡 도움말 partners.ts 는 다른 계약(PL-BR2A)이 고치는 중 — 이 계약에서 건드리지 마라.
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-AD1 — 관리자 정리 묶음(지원자 목록 기본 기간·이름·중복 설정·데모)

이 레인에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. **모든 명령은 포그라운드로 끝날 때까지 기다려라.** 한글은 파일 편집 도구로(커밋 전 diff 에 "??" 없는지). 모든 .ts/.tsx 200줄 이하. 기존 시험·QA 시나리오는 **기대 문자열만** 교체(단언 삭제 금지). 커밋 `fix(coway): PL-AD1 관리자 정리(지원자 기본 기간 올해 전체·이름 통일·중복 설정 한 곳·데모 이동)` + REPORT(§별 결과).

## §1 지원자 목록 기본 기간 (문의 누락 방지 — 최우선)
- `usePartnerLeadFilters.ts` 기본 dateRange 를 `{ kind: "month", year: 올해, month: "ALL" }`(올해 전체)로. 초기화(resetFilters)도 같은 값. 다른 필터 기본값·판정 로직은 그대로.
- 새 `ad1.dateDefault.test.tsx`: 오늘이 11-01(가짜 시계)일 때 10-31 생성 지원자 1명·11-01 생성 1명을 넣으면 기본 화면 목록에 **둘 다** 보인다; 초기화 후에도 둘 다; 날짜 칩으로 "이번 달"을 고르면 11-01 것만(기존 기능 유지).

## §2 이름 정리 (확정 — 그대로)
| 지금 | 바꿀 글자 |
|---|---|
| 메뉴1 "지점 현황" | 오늘 지점 현황 |
| "운영 대시보드" | 상담 성과 분석 |
| 운영 설정 "전체 현황" | 전체 지점 현황 |
| "스토어 사이트 관리로 돌아가기"·"스토어 보기"·"스토어 홈" | 고객 사이트 관리로 돌아가기 · 고객 사이트 보기 · 고객 사이트 홈 |
| "고객 홈 편집기"·"홈 화면 편집" | 고객 사이트 홈 편집 |
| "메인 배너 (히어로)" · "히어로는 첫 번째 자리에 고정됩니다" | 메인 배너 · 메인 배너는 첫 번째 자리에 고정됩니다 |
| "링크 시험" | 링크 미리 눌러보기 |
| "관리자 승인 센터" | 직원 승인·권한 |
| "AI 공간 합성 스튜디오 열기" | AI 이미지 편집 열기 |
문자열이 다른 문맥(예: "지점 현황" 이 문장 일부)이면 메뉴·제목 자리만 바꾸고 REPORT 에 적어라. ko.json 같은 키도 같이.

## §3 같은 설정 두 곳 → 한 곳
- 홈 영상: 개발자 > 기능 스위치(DeveloperSections.tsx:18)의 AdminHomeVideoPanel 렌더를 빼고 그 자리에 "홈 영상은 고객 사이트 홈 편집에서 바꿔요" + 홈 편집기로 가는 링크(기존 라우트 경로 그대로). 편집기 쪽은 그대로.
- 이달의 혜택 카드: AdminSystem.tsx:6 쪽 렌더를 빼고 같은 형식의 이동 안내·링크. 편집기 쪽 그대로.

## §4 AI 콜센터 데모
- 라우트·화면은 그대로. featureFlags.ts:37 ai_callcenter 설명을 "개발자 콘솔의 AI 콜센터(데모) 링크를 보이거나 숨김" 으로(실제 동작과 일치). 메뉴 추가 없음.

## 마무리
단일 vitest(바뀐 시험 전부) → `node scripts/check-admin-help.mjs` exit 0 → verify 포그라운드 끝까지 exit 0 → owns 파일만 경로 지정 add → 커밋(빠뜨리지 마라). REPORT 에 §별 바꾼 줄, 해시 갱신 목록, verify 끝 30줄.

## 하지 마라 / 해도 된다
- 하지 마라: 지원자 목록 서버·조회·필터 판정 함수 수정, 메뉴 구조·권한 변경, 파일 삭제, CSS 변경(PL-UI1 몫), partners.ts 도움말 수정, 홈 편집기 쪽 영상·혜택 카드 동작 변경.
- 해도 된다: 위 기본값 한 곳, 표의 글자, 중복 렌더 대신 이동 링크, 설명 문구, 시험·QA 기대값, 도움말 문구·해시.
