---
intent: PL-MF1b — PL-MF1 마무리. MF1(main 66a756c)은 Meta 유입 칩·필터·건수를 만들었지만 페이지 AdminPartnerLeads.tsx 가 칩에 값을 넘기지 않아 칩이 동작하지 않는다. 1차 안티가 연결했다가, 이 파일이 관리자 도움말 해시 원천(client/src/lib/adminHelp/screens/partners.ts "/partner-leads" sourceFiles)이라 check-admin-help 가 실패하고 도움말 파일이 owns 밖이어서 되돌렸다(정상 판단 — 클로드 owns 누락). 연결 한 줄 + 도움말 해시 갱신.
risk: low
owns:
  - customer-home/client/src/pages/AdminPartnerLeads.tsx
  - customer-home/client/src/lib/adminHelp/screens/partners.ts
  - _prod_batches/REPORT_PL-MF1b.md
owns_source: 클로드 확인(main 66a756c) — AdminPartnerLeads.tsx(198줄) 의 `<PartnerLeadFilterChips` props 중 `isFiltered={filters.isFiltered}` 줄. 칩 props(PartnerLeadFilterChips.tsx) `sourceFilter?`·`onSourceFilterChange?`·`metaCount?`, 훅(usePartnerLeadFilters.ts) 이 `sourceFilter`·`setSourceFilter`·`counts.meta` 를 돌려준다. 도움말 partners.ts "/partner-leads" 항목 sourceFiles ["client/src/pages/AdminPartnerLeads.tsx"]·sourceHash "d97a75d1d100"·reviewedAt "2026-10-24". 해시 계산 `node scripts/admin-help-hash.mjs /partner-leads`, 검사 `node scripts/check-admin-help.mjs`.
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-MF1b — Meta 유입 칩 페이지 연결 + 도움말 해시

이 레인에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. **모든 명령은 포그라운드로 끝날 때까지 기다려라 — npm run harness 를 백그라운드로 띄우고 "대기"하지 마라(MF1 1·2차가 이것으로 1시간씩 멈췄다).** 커밋 `fix(coway): PL-MF1b Meta 유입 칩 페이지 연결·도움말 해시` + REPORT.

## 할 일
1. `AdminPartnerLeads.tsx` 의 `isFiltered={filters.isFiltered}` 줄을 `isFiltered={filters.isFiltered} sourceFilter={filters.sourceFilter} onSourceFilterChange={filters.setSourceFilter} metaCount={filters.counts.meta ?? 0}` 로(한 줄, 파일 198줄 유지). 그 외 그대로.
2. customer-home 에서 `node scripts/admin-help-hash.mjs /partner-leads` 출력 해시로 partners.ts "/partner-leads" 의 sourceHash 교체, reviewedAt "2026-10-30". 도움말 본문에 한 줄 추가: 이 화면 설명 목록(steps 또는 notes 중 기존 형식이 있는 곳)에 "유입 칩에서 'Meta 광고'를 고르면 Meta 광고로 들어온 지원자만 보이고, 'Meta 유입 N명'은 지금 불러온 목록 기준 건수입니다." `node scripts/check-admin-help.mjs` exit 0.
3. verify 포그라운드 exit 0 → 커밋. REPORT 에 바꾼 줄, 새 해시, check-admin-help 출력, verify 끝 20줄.

## 하지 마라 / 해도 된다
- 하지 마라: 칩·훅·다른 화면 수정, 다른 도움말 항목 수정.
- 해도 된다: 위 한 줄, 해시·날짜·설명 한 줄.
