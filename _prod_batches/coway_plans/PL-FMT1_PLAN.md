---
intent: PL-FMT1 — 10-25 운영 실테스트 보완 묶음 5번 중 작은 2건. ① 세컨드잡 쪽 4곳이 `fmtKst(x, { dateStyle: "short" … })` 를 써서 날짜가 "26. 8. 23. 오전 2:14" 처럼 2자리 연도로 나온다(다른 화면은 4자리). ② 모바일(640px 이하)에서 전역 규칙 `select { min-height: 40px }`(index.css @layer base) 때문에 상단바 출퇴근 셀렉트·지점 셀렉트가 40px 로 커져, 둥근 알약 테두리가 큰 타원이 되고 "전체 지점" 이 화면 오른쪽에서 잘린다.
risk: low
owns:
  - customer-home/client/src/pages/AdminPartnerAnalytics.tsx
  - customer-home/client/src/components/admin/partner-referrals/PerformanceUsageList.tsx
  - customer-home/client/src/components/admin/partner-referrals/PerformanceRow.tsx
  - customer-home/client/src/components/admin/RewardAdjustmentsPanel.tsx
  - customer-home/client/src/components/admin/AgentStatusBar.css
  - customer-home/client/src/components/admin/AdminBranchSelector.css
  - customer-home/client/src/components/admin/fmt1.dateTopbar.test.ts
  - _prod_batches/REPORT_PL-FMT1.md
owns_source: 클로드 확인(main c7d7c1d 이후) — `git grep -n 'dateStyle: *"short"' -- client/src` → AdminPartnerAnalytics.tsx:151, PerformanceUsageList.tsx:68, PerformanceRow.tsx:118, RewardAdjustmentsPanel.tsx:76 네 곳뿐. `year: "2-digit"` 0건. 상단바: index.css:309-312 `@layer base { @media (max-width: 640px) { button…, input, select { min-height: 40px } } }`, AgentStatusBar.css `.agent-status-bar`(padding 4px 8px, border-radius pill)·`.agent-status-select`, AdminBranchSelector.css `.admin-branch-select`. 레이어 밖 규칙은 레이어 안 규칙보다 우선하므로 두 CSS 파일에서 덮으면 된다(index.css 는 안 바꾼다 — 고객 화면 터치 크기 규칙). 도움말 원장 sourceFiles 에 위 파일 없음(AdminReferralPerformance.tsx 는 안 바꾼다). 이 파일들을 import·원문 검사하는 시험: `git grep -l -E "AdminPartnerAnalytics|PerformanceUsageList|PerformanceRow|RewardAdjustmentsPanel|AgentStatusBar|AdminBranchSelector" -- '*.test.*'` 로 열거해 owns 밖이면 통과만 유지(mt1.mobileTable.test.tsx 는 PerformanceRow.tsx 원문에 data-label 이 있는지 본다 — 그대로 둬라).
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-FMT1 — 2자리 연도 날짜 4곳 + 상단바 셀렉트 높이

이 레인에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지, 모든 명령 포그라운드. 커밋 `fix(coway): PL-FMT1 날짜 2자리 연도 4곳을 4자리로, 모바일 상단바 출퇴근·지점 셀렉트가 40px 로 부풀던 것` + REPORT.

## 할 일 (순서대로)
1. **실패하는 시험 먼저** — `client/src/components/admin/fmt1.dateTopbar.test.ts`:
   - (a) owns 의 tsx 4개 원문에 `dateStyle: "short"` 가 0회.
   - (b) `fmtKst("2026-08-22T17:14:00Z", { dateStyle: "medium", timeStyle: "short" })` 결과에 "2026" 이 들어 있고 "26." 으로 시작하지 않는다(fmtKst 는 `@/lib/adminDate` 또는 실제 경로에서 import — 파일을 읽고 맞춰라).
   - (c) AgentStatusBar.css 에 `.agent-status-select` 규칙의 `min-height` 가 있고, AdminBranchSelector.css 의 `.admin-branch-select` 에 `min-height` 가 있다(둘 다 40px 이 아닌 값).
   단일 vitest(--testTimeout=20000)로 지금 실패 확인.
2. 네 곳의 `dateStyle: "short"` 를 `dateStyle: "medium"` 으로(timeStyle 은 그대로). 다른 옵션·로직 그대로.
3. AgentStatusBar.css 의 `.agent-status-select` 규칙에 `min-height: 28px; height: 28px; line-height: 28px;` 추가, `.agent-status-bar` 에 `min-height: 36px; box-sizing: border-box;` 추가. AdminBranchSelector.css 의 `.admin-branch-select` 에 `min-height: 32px; height: 32px; max-width: 42vw; text-overflow: ellipsis;` 추가.
4. 단일 vitest(새 파일 + mt1.mobileTable.test.tsx) 통과 → `npx tsc --noEmit -p .` → verify 포그라운드 끝까지 exit 0 → 커밋. REPORT 에 바꾼 줄, verify 끝 30줄.

## 하지 마라 / 해도 된다
- 하지 마라: index.css 수정, fmtKst(adminDate.ts) 수정, 다른 화면의 날짜 옵션 수정, owns 밖 시험 수정, 하네스·검사 스크립트 수정.
- 해도 된다: 위 4곳 옵션 값 교체, 두 CSS 파일에 속성 추가, 새 시험 파일.
