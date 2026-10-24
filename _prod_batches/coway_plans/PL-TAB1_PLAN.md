---
intent: PL-TAB1 — 세컨드잡 지원자 관리(/admin/partner-leads) 단계 탭(전체·지원 중·승인 완료·보류·탈락)이 맨 버튼으로 보인다(사장님 10-25 "대충 만들어놓은 것 같다"). 원인은 PL-PLD1-5(c3b7830)가 컴포넌트 클래스를 `partner-tab-btn`/`active` 로 바꿨는데 CSS(adminFixes.css §7)는 `.partner-pipeline-tab`/`.is-active` 그대로라 탭 스타일 전체(높이·밑줄·선택 색)가 죽은 것. 클래스를 되돌리고, 개수를 괄호 대신 알약 배지로, 모바일 폭에서 4탭이 한 줄에 들어가게 한다. 클래스 이름이 다시 갈라지지 않게 CSS 실존 시험을 건다.
risk: low
owns:
  - customer-home/client/src/components/admin/partner-leads/PartnerPipelineTabs.tsx
  - customer-home/client/src/components/admin/partner-leads/PartnerPipelineTabs.test.tsx
  - customer-home/client/src/components/admin/partner-leads/PartnerPipelineTabs.style.test.tsx
  - customer-home/client/src/components/admin/adminFixes.css
  - customer-home/client/src/pages/AdminPartnerLeads.css
  - _prod_batches/REPORT_PL-TAB1.md
owns_source: 클로드 확인 — `git grep -l -E "PartnerPipelineTabs|partner-tab-count|partner-pipeline-tab" -- .` → adminFixes.css, PartnerPipelineTabs.test.tsx, PartnerPipelineTabs.tsx, AdminPartnerLeads.css, AdminPartnerLeads.tsx(import 만, 안 바꿈). 도움말 원장 /partner-leads sourceFiles 는 AdminPartnerLeads.tsx 하나뿐이라 해시 영향 없음. QA uxTabTargets.mjs 는 탭 글자만 보므로 영향 없음(글자 안 바꿈).
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-TAB1 — 세컨드잡 단계 탭 스타일 복구 + 개수 배지 + 모바일 한 줄

이 레인에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지, 모든 명령 포그라운드. 탭 글자(PARTNER_LEAD_TEXTS)는 바꾸지 마라. 커밋 `fix(coway): PL-TAB1 세컨드잡 단계 탭 스타일 복구 — 클래스 이름 불일치로 죽어 있던 밑줄 탭, 개수 배지, 모바일 한 줄` + REPORT.

## 할 일 (순서대로)
1. **실패하는 시험 먼저** — 새 파일 `PartnerPipelineTabs.style.test.tsx`:
   - (a) 렌더한 탭 4개 모두 class 에 `partner-pipeline-tab` 이 있고, activeTab="approved" 일 때 그 탭만 `is-active` 가 있다.
   - (b) `fs.readFileSync(path.resolve(__dirname, "../adminFixes.css"), "utf8")` 에 `.partner-pipeline-tab {`, `.partner-pipeline-tab.is-active`, `.partner-pipeline-tab .partner-tab-count {` 세 문자열이 있다(클래스 이름이 다시 갈라지면 실패하게). 기존 패턴: `client/src/store/storeQaFixes.test.ts:34`.
   - (c) 개수 span(`.partner-tab-count`) 글자가 괄호 없이 `"10"`, hasMore=true 면 `"10+"`.
   이 단계에서 (a)(c)가 실패하는지 단일 vitest 로 확인.
2. `PartnerPipelineTabs.tsx`: className 을 `` `partner-pipeline-tab ${isActive ? "is-active" : ""}`.trim() `` 로, `<Icon size={15} />`, 개수는 `<span className="partner-tab-count">{count}{hasMore ? "+" : ""}</span>`(괄호 제거). 그 외 구조·props·aria 그대로.
3. `PartnerPipelineTabs.test.tsx`(기존): 괄호 단언만 바꾼다 — `"(10)"→"10"`, `"(7)"→"7"`, `"(2)"→"2"`, `"(1)"→"1"`, hasMore 시험의 `"(N+)"` 형태가 있으면 `"N+"` 로. **expect 를 지우거나 줄이지 마라**(바꾼 줄 수 = 바꾸기 전 expect 수와 같아야 한다, REPORT 에 전후 `grep -c "expect("` 숫자).
   - 같은 숫자가 두 탭에 겹쳐 getByText 가 여러 개를 찾으면 getAllByText 로 바꾸지 말고 dummyCounts 숫자는 그대로 둔다(현재 10·7·2·1 로 안 겹친다).
4. `adminFixes.css` §7 에 추가(기존 `.partner-pipeline-tab` 규칙은 유지):
   ```css
   .partner-pipeline-tab .partner-tab-count {
     display: inline-flex; align-items: center; justify-content: center;
     min-width: 20px; height: 20px; padding: 0 6px; border-radius: 999px;
     background: var(--admin-bg); border: 1px solid var(--admin-card-border);
     color: var(--admin-text-muted); font-size: 12px; font-weight: 600;
     font-variant-numeric: tabular-nums; line-height: 1;
   }
   .partner-pipeline-tab.is-active .partner-tab-count {
     background: var(--admin-accent); border-color: var(--admin-accent); color: var(--admin-on-accent);
   }
   @media (max-width: 640px) {
     .partner-pipeline-tabs { gap: 0; }
     .partner-pipeline-tab { flex: 1 1 auto; justify-content: center; padding: 0 8px; gap: 4px; font-size: 13px; }
     .partner-pipeline-tab > svg { display: none; }
   }
   ```
   그리고 `.partner-pipeline-tabs` 에 `scrollbar-width: none;` 한 줄 추가.
5. `AdminPartnerLeads.css` 6행 `.partner-tab-count { font-size: 12px; margin-left: 2px; }` 삭제(새 규칙과 충돌).
6. 단일 vitest 2파일(--testTimeout=20000) 통과 → verify 포그라운드 끝까지 exit 0 → 커밋. REPORT 에 시험 결과, expect 전후 개수, verify 끝 30줄.

## 하지 마라 / 해도 된다
- 하지 마라: 탭 글자·탭 개수·분류 로직(leadFilterUtils) 수정, AdminPartnerLeads.tsx 수정, 다른 화면 CSS 수정, 하네스·검사 스크립트 수정, 새 색 하드코딩(위 변수만).
- 해도 된다: 위에 적힌 CSS 추가·삭제, 시험 파일 새로 만들기, 기존 시험의 괄호 단언 교체.
