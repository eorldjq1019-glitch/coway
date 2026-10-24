---
intent: PL-LD2 — 10-25 운영 실테스트(375 블랙)에서 본 모바일 '짜치는' 곳 묶음. ① 세컨드잡 지원자: 카드 목록 위에 PC 표 머리글 6줄이 세로로 그대로 나온다(CSS 규칙 순서 버그), "UTM 없음" 개발 용어, 진행 상태·필터 셀렉트가 브라우저 기본 모양, "승인 완료" 칩이 좁으면 한 글자씩 꺾임. ② "추천 코드 이상 징후" 카드의 "0건 보류 중" 배지가 두 줄로 꺾임. ③ 홈 "지점 교대 인계·비상 공지" 카드 제목이 한 글자 폭으로 눌리고 긴급·중요·일반 라디오가 기본 모양. ④ 상담함 상단 버튼 4개가 줄바꿈 없이 눌려 3~5줄 알약이 되고, 툴팁이 영어("Realtime polling: 15s").
risk: low
owns:
  - customer-home/client/src/pages/AdminPartnerLeads.css
  - customer-home/client/src/components/admin/partner-leads/partnerLeadTexts.ts
  - customer-home/client/src/components/admin/ComplianceFlags.tsx
  - customer-home/client/src/components/admin/AdminHandoverNotes.tsx
  - customer-home/client/src/components/admin/AdminHandoverNotes.css
  - customer-home/client/src/pages/AdminInbox.tsx
  - customer-home/client/src/components/admin/AdminInboxExportButton.tsx
  - customer-home/client/src/components/admin/HqReportExportButton.tsx
  - customer-home/client/src/lib/adminHelp/screens/today.ts
  - customer-home/client/src/components/admin/ld2.mobilePolish.test.tsx
  - _prod_batches/REPORT_PL-LD2.md
owns_source: 클로드 확인(main, 서브에이전트 조사 + 원문 읽기) — 머리글: AdminPartnerLeads.css:119-130 의 768px 블록에서 `.lead-table-head-advanced { display: none; }` 다음 규칙 `.lead-table-head-advanced, .lead-row-advanced { … display: flex; }` 가 같은 우선순위로 뒤에 와서 머리글을 다시 보인다. noUtm: partnerLeadTexts.ts:62(로케일 아님), 쓰는 곳 PartnerLeadRow.tsx:99·PartnerLeadDetailSections.tsx:73(상수만 바꾸면 둘 다 반영, 두 파일은 안 바꾼다). 셀렉트: `.lead-row select`(AdminPartnerLeads.css:41), 필터 `.admin-filter-select`(PartnerLeadFilterChips.tsx:57,70-114, 부모 `.partner-filter-chips-row`). 칩: `.partner-tag`(AdminPartnerLeads.css:52). 배지: ComplianceFlags.tsx:57-59(Tailwind span). 인계 카드: AdminHandoverNotes.tsx:83 `.admin-handover-head`, :117-129 라디오에 CSS 와 같은 인라인 스타일 중복, AdminHandoverNotes.css 에 @media 없음. 상담함: AdminInbox.tsx:49 `flex items-center gap-2`(줄바꿈 없음), :53 영어 title, 내보내기 버튼 AdminInboxExportButton.tsx:71·HqReportExportButton.tsx:69. 시험 열거 `git grep -l -E "partnerLeadTexts|ComplianceFlags|AdminHandoverNotes|AdminInbox|HqReportExportButton|AdminInboxExportButton" -- '*.test.*'` → PartnerPipelineTabs.test.tsx, sj3.test.tsx, adminUiPerms.test.ts, AdminPartnerLeads.test.tsx, handover/AdminHandoverNotes.test.tsx, rd1.operationsMoved.test.tsx(:99 인계 제목·배지 렌더), AdminInbox.*.test.tsx 3개, AdminInboxExportButton(.sj1).test.tsx, HqReportExportButton.test.tsx, server/uxStatic.test.ts(:88,:206 AdminInbox.tsx 원문 검사 — 선택 탭에 text-[var(--admin-accent-text)] 금지) 등 — 전부 owns 밖, **바꾸지 말고 통과만 유지**. "UTM 없음" 을 단언하는 시험은 0건(grep). 도움말 원장: AdminInbox.tsx 가 today.ts:44(/inbox) sourceFiles — 해시 갱신. AdminDashboard.tsx·AdminPartnerLeads.tsx 는 안 바꾼다.
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-LD2 — 지원자 화면 잔재·인계 카드·상담함 버튼 모바일 정리

이 레인에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지, 모든 명령 포그라운드. 한글은 파일 편집 도구로만. 커밋 `fix(coway): PL-LD2 모바일 정리 — 지원자 머리글 잔재·셀렉트·칩, 보류 배지, 인계 카드, 상담함 버튼 줄바꿈` + REPORT.

## 할 일 (순서대로)
1. **실패하는 시험 먼저** — `client/src/components/admin/ld2.mobilePolish.test.tsx`(jsdom, 원문 검사는 fs.readFileSync):
   - (a) AdminPartnerLeads.css 의 `@media (max-width: 768px)` 블록 안에서 머리글 숨김 규칙이 `!important` 를 갖고, 그 블록의 flex 규칙 선택자에 `.lead-table-head-advanced` 가 더는 없다.
   - (b) `PARTNER_LEAD_TEXTS.noUtm === "유입 경로 없음"`.
   - (c) AdminPartnerLeads.css 에 `.partner-tag` 규칙에 `white-space: nowrap` 이 있고, `.lead-row select` 와 `.partner-filter-chips-row .admin-filter-select` 에 `appearance: none` 이 있다.
   - (d) ComplianceFlags.tsx 원문의 보류 배지 span className 에 `whitespace-nowrap` 과 `shrink-0` 이 있다.
   - (e) AdminHandoverNotes.css 에 `@media (max-width: 640px)` 가 있고 그 안에 `.admin-handover-head` 가 있다. AdminHandoverNotes.tsx 원문에 `whiteSpace: "nowrap"` 이 0회(라디오 인라인 중복 제거).
   - (f) AdminInbox.tsx 원문에 `Realtime polling` 0회, 버튼 묶음 div className 에 `flex-wrap` 이 있다. AdminInboxExportButton.tsx·HqReportExportButton.tsx 의 열기 버튼 className 에 `whitespace-nowrap` 이 있다.
   단일 vitest(--testTimeout=20000)로 지금 실패 확인.
2. AdminPartnerLeads.css 768px 블록: 첫 줄을 `.lead-table-head-advanced { display: none !important; }` 로, 다음 규칙 선택자를 `.lead-row-advanced` 하나로(속성은 그대로). 52행 `.partner-tag` 에 `white-space: nowrap;` 추가. 41행 `.lead-row select` 를 아래로 교체하고 필터 셀렉트에도 같은 모양을 준다:
   ```css
   .lead-row select, .partner-filter-chips-row .admin-filter-select { appearance: none; -webkit-appearance: none; height: 36px; border: 1px solid var(--admin-card-border); border-radius: 8px; background-color: var(--admin-card); background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%238a8a8a' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E"); background-repeat: no-repeat; background-position: right 10px center; padding: 0 30px 0 10px; color: var(--admin-text-main); font: inherit; font-size: 13px; font-weight: 600; cursor: pointer; }
   ```
3. partnerLeadTexts.ts:62 `noUtm` 값을 `"유입 경로 없음"` 으로.
4. ComplianceFlags.tsx: 보류 배지 span className 에 `whitespace-nowrap shrink-0` 추가, 그 부모 줄(49행 `flex items-center justify-between`)에 `gap-3` 추가.
5. 인계 카드:
   - AdminHandoverNotes.tsx 117-129: 라디오 div·label 의 인라인 style 에서 CSS 와 중복된 속성(display·gap·alignItems·flexShrink·whiteSpace·fontSize·cursor)을 지우고 `color` 만 남긴다(div 는 style 통째 삭제). 동작·name·checked 그대로.
   - AdminHandoverNotes.css 끝에 추가:
   ```css
   .admin-handover-head { gap: 10px; flex-wrap: wrap; }
   .admin-handover-head > div:first-child { flex: 1 1 220px; min-width: 0; }
   .admin-handover-radio-label { padding: 5px 10px; border: 1px solid var(--admin-card-border); border-radius: 999px; font-size: 12px; font-weight: 600; }
   .admin-handover-radio-label input { position: absolute; opacity: 0; width: 1px; height: 1px; }
   .admin-handover-radio-label:has(input:checked) { border-color: currentColor; background: var(--admin-bg); }
   .admin-handover-radio-label:has(input:focus-visible) { outline: 2px solid var(--admin-accent); outline-offset: 2px; }
   @media (max-width: 640px) {
     .admin-handover-card { padding: 16px; }
     .admin-handover-head { flex-direction: column; align-items: stretch; }
     .admin-handover-input-group > * { flex: 1 1 100%; }
     .admin-handover-radios { justify-content: flex-start; }
   }
   ```
   (head 의 첫 자식 div 가 제목 묶음이 아니면 실제 제목 묶음에 맞춰 선택자를 고쳐라 — 83행 다음 줄을 읽고 판단.)
6. 상담함: AdminInbox.tsx 49행 div className 을 `flex flex-wrap items-center gap-2` 로, 53행 title 을 `realtimeMode ? "15초마다 새로고침" : "60초마다 새로고침"` 으로. 자동 새로고침 버튼 className 앞에 `whitespace-nowrap ` 추가. AdminInboxExportButton.tsx:71 과 HqReportExportButton.tsx:69 의 버튼 className 에 `whitespace-nowrap` 추가.
7. 도움말: customer-home 에서 `node scripts/admin-help-hash.mjs /inbox` 결과로 today.ts `/inbox` 항목 sourceHash 교체, reviewedAt "2026-10-25". `node scripts/check-admin-help.mjs` exit 0.
8. 단일 vitest(새 파일 + owns 밖 관련 시험: sj3.test.tsx, AdminPartnerLeads.test.tsx, handover/AdminHandoverNotes.test.tsx, rd1.operationsMoved.test.tsx, AdminInbox.agent/president/unassigned.test.tsx, server/uxStatic.test.ts) 통과 → `npx tsc --noEmit -p .` → verify 포그라운드 끝까지 exit 0 → 커밋. REPORT 에 항목별 바꾼 줄, 새 해시, verify 끝 30줄.

## 하지 마라 / 해도 된다
- 하지 마라: owns 밖 시험 수정, 동작·권한·데이터 로직 수정, 문구 변경(noUtm·영어 title 외), adminFixes.css 수정, AdminDashboard.tsx·AdminPartnerLeads.tsx·PartnerLeadRow.tsx·PartnerLeadFilterChips.tsx 수정, 테스트 환경 감지 분기, 하네스·검사 스크립트 수정.
- 해도 된다: 새 시험 파일, 위 CSS 추가·교체, 인라인 중복 스타일 삭제, className 추가.
