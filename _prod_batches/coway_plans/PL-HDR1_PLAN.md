---
intent: PL-HDR1 — 관리자 블랙 테마에서 고정 상단바 배경이 반투명(rgba(23,23,23,0.85))이라, 스크롤하면 그 밑으로 지나가는 페이지 제목("세컨드잡 지원자")과 도움말 ? 버튼이 상단바 햄버거·로고 위에 흐릿하게 비친다(사장님 10-25 모바일 스크린샷). 상단바 배경을 불투명으로 바꾸고 다시 반투명이 되지 않게 시험을 건다.
risk: low
owns:
  - customer-home/client/src/pages/AdminShell.css
  - customer-home/client/src/pages/AdminShell.topbar.test.ts
  - _prod_batches/REPORT_PL-HDR1.md
owns_source: 클로드 확인 — `git grep -n "rgba(23, 23, 23, 0.85)" -- customer-home` → AdminShell.css:142 한 곳(.admin-shell.admin-shell-dark .admin-shell-topbar). 라이트 테마는 var(--admin-card) 불투명이라 문제없음. AdminShell.css 를 읽는 검사는 check-admin-contrast(대비)뿐 — 배경을 같은 색의 불투명값으로 바꾸므로 대비는 같거나 좋아진다.
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-HDR1 — 블랙 테마 상단바 비침 제거

이 레인에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지, 모든 명령 포그라운드. 커밋 `fix(coway): PL-HDR1 블랙 테마 상단바가 반투명이라 스크롤 시 페이지 제목이 비치던 것 — 불투명 배경` + REPORT.

## 할 일 (순서대로)
1. **실패하는 시험 먼저** — 새 파일 `client/src/pages/AdminShell.topbar.test.ts`: `fs.readFileSync(path.resolve(__dirname, "AdminShell.css"), "utf8")` 에서 `.admin-shell.admin-shell-dark .admin-shell-topbar {` 블록(다음 `}` 까지)을 잘라, 그 안의 `background:` 값이 `rgba(` 를 포함하지 않음을 단언. 라이트 블록 `.admin-shell-topbar {`(첫 번째) 의 background 도 `rgba(` 없음을 단언. 기존 패턴: `client/src/store/storeQaFixes.test.ts:34`. 단일 vitest 로 지금은 실패하는지 확인.
2. `AdminShell.css` 142행 `background: rgba(23, 23, 23, 0.85);` → `background: #171717;` (같은 색, 불투명). 그 외 줄은 바꾸지 마라.
3. 단일 vitest(--testTimeout=20000) 통과 → verify 포그라운드 끝까지 exit 0 → 커밋. REPORT 에 시험 결과와 verify 끝 30줄.

## 하지 마라 / 해도 된다
- 하지 마라: 다른 CSS 줄 수정, backdrop-filter 추가, 상단바 구조(AdminShell.tsx) 수정, 대비 검사 스크립트 수정.
- 해도 된다: 위 한 줄 교체, 새 시험 파일.
