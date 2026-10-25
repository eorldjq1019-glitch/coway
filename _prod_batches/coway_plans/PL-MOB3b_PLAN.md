---
intent: PL-MOB3b — PL-MOB3 ③(약관 관리를 미리보기로 열기)를 되돌린다. 깨끗한 폴더 QA 레인(798a20d)에서 시나리오 legal.update 가 `locator('textarea').first()` 를 10초 기다리다 실패했다(132/133). 약관 화면에 들어오는 사람은 대부분 고치러 오므로 편집칸이 먼저 보이는 원래 동작이 맞다고 클로드가 판단 — ①②(긴급 카드·허브 2열)는 그대로 둔다.
risk: low
owns:
  - customer-home/client/src/pages/AdminLegalDocs.tsx
  - customer-home/client/src/lib/adminHelp/screens/operations.ts
  - customer-home/client/src/components/admin/mob3.layout.test.tsx
  - _prod_batches/REPORT_PL-MOB3b.md
owns_source: 클로드 확인(main 798a20d) — AdminLegalDocs.tsx:23 `const [previewMode, setPreviewMode] = useState(true);`(MOB3 이전 값 false). mob3.layout.test.tsx 의 (c) 시험이 `useState(true)` 를 단언한다. operations.ts `/legal` sourceHash 는 MOB3 에서 바뀌었다 → 되돌린 원문 기준으로 다시 계산. QA 시나리오(scripts/admin-qa/…legal.update)는 owns 밖 — 건드리지 마라.
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-MOB3b — 약관 관리 편집칸 먼저(미리보기 기본값 되돌림)

이 레인에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지, 모든 명령 포그라운드. 커밋 `fix(coway): PL-MOB3b 약관 관리는 다시 편집칸으로 열기(QA 시나리오 legal.update 회귀)` + REPORT.

## 할 일 (순서대로)
1. mob3.layout.test.tsx 의 (c) 시험을 바꾼다: AdminLegalDocs.tsx 원문에 `const [previewMode, setPreviewMode] = useState(false);` 가 있고 `useState(true)` 로 된 previewMode 선언은 없다. 시험 이름에 "편집칸 먼저 — QA legal.update 가 textarea 를 기다린다" 를 넣는다. (a)(b) 는 한 글자도 바꾸지 마라. 단일 vitest 로 지금 실패 확인.
2. AdminLegalDocs.tsx:23 `useState(true)` → `useState(false)`. 그 외 그대로.
3. customer-home 에서 `node scripts/admin-help-hash.mjs /legal` 결과로 operations.ts `/legal` sourceHash 교체(reviewedAt 은 "2026-10-25" 유지). `node scripts/check-admin-help.mjs` exit 0.
4. 단일 vitest(mob3.layout.test.tsx + pages/AdminLegalDocs.test.tsx + components/admin/dev1.plainWords.test.ts) 통과 → verify 포그라운드 끝까지 exit 0 → 커밋. REPORT 에 바꾼 줄, 새 해시, verify 끝 30줄.

## 하지 마라 / 해도 된다
- 하지 마라: AdminDeveloperConsole.css·AdminPartnerStyles.css 수정, 미리보기 버튼 제거, QA 시나리오·하네스 스크립트 수정, (a)(b) 시험 수정.
- 해도 된다: 위 기본값 한 글자, (c) 시험 단언 교체, 해시 갱신.
