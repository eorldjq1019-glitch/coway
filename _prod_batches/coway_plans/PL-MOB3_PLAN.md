---
intent: PL-MOB3 — 10-25 운영 실테스트 보완 묶음 3건(모바일 375 + 원문 노출). ① 개발자 홈 "전사 비상 셧다운 킬스위치" 카드가 아이콘·설명·버튼을 한 줄 flex 로 두어 설명이 한두 글자씩 세로로 꺾인다(제목이 11줄). ② 세컨드잡 운영 허브 지표 카드 5개가 모바일에서 1열이라 화면 두 장을 차지 → 2열. ③ 약관 관리 화면이 열자마자 편집칸(마크다운 ##·** 원문)을 보여 준다 → 처음엔 미리보기로 열고 "편집 모드" 버튼으로 편집.
risk: low
owns:
  - customer-home/client/src/pages/AdminDeveloperConsole.css
  - customer-home/client/src/pages/AdminPartnerStyles.css
  - customer-home/client/src/pages/AdminLegalDocs.tsx
  - customer-home/client/src/lib/adminHelp/screens/operations.ts
  - customer-home/client/src/components/admin/mob3.layout.test.tsx
  - _prod_batches/REPORT_PL-MOB3.md
owns_source: 클로드 확인(main, 운영 캡처 live1025 m_developer__developer_home·m_president__partner-hub·d_president__legal) — ① AdminDeveloperConsole.css(66줄):3 `.dev-emergency-banner { display: flex; align-items: center; gap: 20px; … padding: 20px 24px; … }`, :5 아이콘 52px flex-shrink 0, :7 `.emergency-info { flex: 1; }`, :11 `.emergency-toggle-btn { … flex-shrink: 0; }`. 마크업 AdminDeveloperConsole.tsx:51-60(안 바꾼다). ② AdminPartnerStyles.css(124줄):50 `.metric-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 1rem; }`, 사용처는 AdminPartnerAnalytics.tsx:65 하나, 이미 :110 `@media (max-width: 700px)` 블록이 있다. ③ AdminLegalDocs.tsx(196줄):23 `const [previewMode, setPreviewMode] = useState(false);`, :67-69 토글 버튼("편집 모드"/"미리보기"), :129-135 미리보기(miniMarkdown)/textarea 분기. 도움말 operations.ts `/legal`(sourceFiles AdminLegalDocs.tsx, sourceHash 554f086c7cbe) 해시 갱신. 시험 열거 `git grep -l -E "AdminPartnerStyles|AdminDeveloperConsole|metric-grid|emergency-info|AdminLegalDocs|previewMode" -- '*.test.*'` → components/admin/dev1.plainWords.test.ts(:24 AdminLegalDocs 원문 읽음)·fmt1.dateTopbar.test.ts·pages/AdminLegalDocs.test.tsx(:142·161 렌더 후 "자리표시자 잔존" 경고·"개정 저장" 버튼 확인)·pages/AdminPartnerHub.test.tsx — owns 밖, 바꾸지 말고 통과 유지. AdminLegalDocs.test.tsx 가 편집칸(textarea)을 찾다 깨지면 시험을 고치지 말고 멈추고 REPORT 에 적어라.
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-MOB3 — 개발자 홈 긴급 카드·허브 지표 2열·약관 미리보기 기본

이 레인에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지, 모든 명령 포그라운드. 한글은 파일 편집 도구로만(커밋 전 diff 에 ?? 새로 없는지). 커밋 `fix(coway): PL-MOB3 개발자 홈 긴급 카드 모바일 줄바꿈, 세컨드잡 허브 지표 모바일 2열, 약관 관리 미리보기로 열기` + REPORT.

## 할 일 (순서대로)
1. **실패하는 시험 먼저** — `client/src/components/admin/mob3.layout.test.tsx`(원문 검사는 fs.readFileSync):
   - (a) AdminDeveloperConsole.css 에 `@media (max-width: 640px)` 블록이 있고 그 안에 `.dev-emergency-banner` 의 `flex-wrap: wrap`, `.emergency-info` 의 `min-width: 0`, `.emergency-toggle-btn` 의 `width: 100%` 가 있다.
   - (b) AdminPartnerStyles.css 의 `@media (max-width: 640px)` 블록 안에 `.metric-grid` 와 `grid-template-columns: repeat(2, minmax(0, 1fr))` 가 있다. :50 의 기본 규칙은 그대로 있다.
   - (c) AdminLegalDocs.tsx 원문에 `useState(true)` 로 시작하는 previewMode 선언이 있고 `previewMode, setPreviewMode] = useState(false)` 는 없다.
   단일 vitest(--testTimeout=20000)로 지금 실패 확인.
2. AdminDeveloperConsole.css 끝에 추가:
   ```css
   /* 모바일: 아이콘+설명 한 줄, 버튼은 아래 전체 폭 — 설명이 글자 단위로 꺾이지 않게 */
   @media (max-width: 640px) {
     .dev-emergency-banner { flex-wrap: wrap; gap: 12px; padding: 16px; }
     .emergency-info { flex: 1 1 0; min-width: 0; }
     .emergency-info h3 { font-size: 15px; }
     .emergency-toggle-btn { width: 100%; justify-content: center; }
   }
   ```
3. AdminPartnerStyles.css 끝에 추가:
   ```css
   @media (max-width: 640px) {
     .metric-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.75rem; }
   }
   ```
4. AdminLegalDocs.tsx:23 `useState(false)` → `useState(true)`. 그 외 한 글자도 그대로.
5. 도움말: customer-home 에서 `node scripts/admin-help-hash.mjs /legal` 결과로 operations.ts `/legal` sourceHash 교체, reviewedAt "2026-10-25". `node scripts/check-admin-help.mjs` exit 0.
6. 단일 vitest(새 파일 + pages/AdminLegalDocs.test.tsx + components/admin/dev1.plainWords.test.ts + components/admin/fmt1.dateTopbar.test.ts + pages/AdminPartnerHub.test.tsx) 통과 → `npx tsc --noEmit -p .` → verify 포그라운드 끝까지 exit 0 → 커밋. REPORT 에 바꾼 줄, 각 파일 줄 수, 새 해시, verify 끝 30줄.

## 하지 마라 / 해도 된다
- 하지 마라: AdminDeveloperConsole.tsx·AdminPartnerAnalytics.tsx 마크업 수정, 킬스위치 토글·확인창 로직 변경, 약관 저장·버전 로직 변경, 기존 CSS 규칙 수정·삭제(추가만), owns 밖 시험 수정, 하네스 스크립트 수정, 테스트 환경 감지 분기.
- 해도 된다: 위 미디어쿼리 두 블록 추가, useState 기본값 한 글자 변경, 도움말 해시·reviewedAt, 새 시험 파일.
