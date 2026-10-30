---
intent: PL-MF1c — 배포 전 QA 레인(클로드 10-30 깨끗한 폴더 dep1030, main f476121)에서 화면 대비 위반 10건(pc:dark:/partner-leads 의 10개 상태). PL-MF1 이 만든 유입 칩의 선택 상태가 `background: var(--admin-accent)` 위에 `color: "#fff"` 라 어두운 테마(강조색이 거의 흰색)에서 대비 1.09. 관리자 공통 규칙대로 강조색 위 글자는 `var(--admin-on-accent)`.
risk: low
owns:
  - customer-home/client/src/components/admin/partner-leads/PartnerLeadFilterChips.tsx
  - customer-home/client/src/components/admin/partner-leads/mf1.metaFilter.test.tsx
  - _prod_batches/REPORT_PL-MF1c.md
owns_source: 클로드 확인 — facts-full.json ux 항목 `{"key":"pc:dark:/partner-leads","contrast":1,"low":[{"t":"전체","fg":"rgb(255, 255, 255)","bg":"rgb(245,245,245)","ratio":1.09}]}`. PartnerLeadFilterChips.tsx:27-36 chipStyle — :31 `background: active ? "var(--admin-accent)" : "var(--admin-bg)"`, :32 `color: active ? "#fff" : "var(--admin-text-main)"`. 본보기 components/admin/AdminAligoPanel.tsx:98·AppointmentCreateForm.tsx:187 `background: "var(--admin-accent)", color: "var(--admin-on-accent)"`(토큰 --admin-on-accent 는 css 28곳에서 정의·사용).
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-MF1c — 유입 칩 선택 상태 글자색

이 레인에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. **모든 명령은 포그라운드로 끝날 때까지 기다려라(하네스를 백그라운드로 띄우고 대기 금지).** 커밋 `fix(coway): PL-MF1c 유입 칩 선택 상태 글자색(--admin-on-accent)` + REPORT.

## 할 일
1. `mf1.metaFilter.test.tsx` 에 시험 한 개 추가: 선택된 칩의 style.color 가 `var(--admin-on-accent)` 이고 "#fff"·"white" 가 아니다. 실패 확인.
2. `PartnerLeadFilterChips.tsx:32` 의 `"#fff"` → `"var(--admin-on-accent)"`. 그 외 그대로.
3. `grep -n '"#fff"\|#ffffff' customer-home/client/src/components/admin/partner-leads/PartnerLeadFilterChips.tsx` 0줄 → 단일 vitest → verify 포그라운드 exit 0 → 커밋. REPORT 에 바꾼 줄, verify 끝 20줄.

## 하지 마라 / 해도 된다
- 하지 마라: 다른 색·레이아웃 변경, 다른 파일 수정.
- 해도 된다: 색 한 줄, 시험 한 개.
