---
intent: PL-GATE1 — 10-25 운영 실테스트 보완 8번. 어두운 화면을 쓰는 상담원이 권한 없는 메뉴 주소로 들어가면 "권한 없음" 화면만 흰 배경으로 번쩍 바뀐다. 원인: 어두운 색 값(--admin-bg 등)은 AdminShell.css 의 `.admin-shell.admin-shell-dark` 안에서만 정의되는데, RoleGate(AdminRoleGate.tsx)의 권한 없음·인증 오류 화면은 AdminShell 밖이라 그 클래스가 없다. 로딩 화면(AdminLoadingScreen.tsx)이 이미 같은 문제를 localStorage "admin-theme" + resolveAdminTheme 로 풀고 있다 — 같은 방식을 쓴다.
risk: low
owns:
  - customer-home/client/src/pages/AdminRoleGate.tsx
  - customer-home/client/src/pages/AdminAuth.css
  - customer-home/client/src/pages/gate1.darkForbidden.test.tsx
  - _prod_batches/REPORT_PL-GATE1.md
owns_source: 클로드 확인(main cb07eda) — AdminRoleGate.tsx(178줄) RoleGate: 훅은 :37-49(useI18n·trpc.auth.me.useQuery·useEffect·useSessionExpiredSignOut), 인증 오류 화면 :58-67 `<main className="admin-auth-page">`, 권한 없음 화면 :131-142 `<main className="admin-auth-page">`. AdminLoadingScreen.tsx:10-16 `useState<AdminTheme>(() => { try { return resolveAdminTheme(window.localStorage.getItem("admin-theme")); } catch { return "light"; } })` 후 className 에 `"admin-shell", theme === "dark" && "admin-shell-dark"`. resolveAdminTheme 는 pages/adminTheme.logic.ts. AdminShell.css:2-9 `.admin-shell { display: flex; … }` 이고 AdminAuth.css:2-10 `.admin-auth-page { display: grid; place-items: center; … }` — 두 클래스를 같이 달면 display 가 CSS 로드 순서에 따라 갈린다 → AdminAuth.css 에 `.admin-auth-page.admin-shell { display: grid; }` 를 넣어 우선순위를 고정한다. 로그인 화면(AdminAuth.tsx)·PendingApprovalNotice·SessionExpiredNotice 는 이번에 안 바꾼다. 시험 열거 `git grep -l -E "AdminRoleGate|RoleGate|AdminAuth\.css|admin-auth-page" -- '*.test.*'` → AdminApp.remount.test.tsx·components/admin/px3.test.tsx·pages/AdminAuth.test.tsx·pages/AdminRoleGate.test.tsx — owns 밖, 바꾸지 말고 통과 유지. 도움말 원장 sourceFiles 에 두 파일 없음.
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-GATE1 — 권한 없음 화면을 어두운 테마에 맞춘다

이 레인에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지, 모든 명령 포그라운드. 한글은 파일 편집 도구로만(커밋 전 diff 에 ?? 새로 없는지). 커밋 `fix(coway): PL-GATE1 권한 없음·인증 오류 화면이 어두운 테마를 따르게` + REPORT.

## 할 일 (순서대로)
1. **실패하는 시험 먼저** — `client/src/pages/gate1.darkForbidden.test.tsx`(jsdom). 렌더 방식(trpc·firebase 목)은 AdminRoleGate.test.tsx 의 권한 없음 시험을 그대로 따른다:
   - (a) localStorage "admin-theme" = "dark" 에서 권한이 모자란 역할로 RoleGate 렌더 → 권한 없음 `main` 요소의 classList 에 `admin-auth-page`·`admin-shell`·`admin-shell-dark` 가 모두 있다.
   - (b) "admin-theme" = "light"(또는 없음) → `admin-auth-page` 만 있고 `admin-shell-dark` 는 없다.
   - (c) "admin-theme" = "green" → 어두운 쪽(resolveAdminTheme 규칙 그대로).
   - (d) localStorage.getItem 이 예외를 던지게 목 → 렌더가 죽지 않고 밝은 쪽.
   - (e) 원문 검사: AdminAuth.css 에 `.admin-auth-page.admin-shell` 규칙과 그 안의 `display: grid` 가 있다.
   단일 vitest(--testTimeout=20000)로 지금 실패 확인.
2. AdminRoleGate.tsx:
   - import 추가: `import { resolveAdminTheme } from "./adminTheme.logic";`
   - RoleGate 의 훅 구역(:37-49, 조건부 return 보다 **앞**)에 로딩 화면과 같은 `useState` 한 개: try 로 `resolveAdminTheme(window.localStorage.getItem("admin-theme")) === "dark"` 를 읽고 catch 면 false.
   - `const authPageClass = dark ? "admin-auth-page admin-shell admin-shell-dark" : "admin-auth-page";`
   - 인증 오류 화면(:59)과 권한 없음 화면(:132)의 `className="admin-auth-page"` 를 `className={authPageClass}` 로. 그 외 내용·문구·버튼 그대로.
3. AdminAuth.css 끝에 추가:
   ```css
   /* RoleGate 화면이 어두운 테마 클래스를 같이 달 때 .admin-shell 의 display:flex 가 이기지 않게 */
   .admin-auth-page.admin-shell { display: grid; }
   ```
4. 단일 vitest(새 파일 + AdminRoleGate.test.tsx + AdminAuth.test.tsx + components/admin/px3.test.tsx + AdminApp.remount.test.tsx) 통과 → `npx tsc --noEmit -p .` → verify 포그라운드 끝까지 exit 0 → 커밋. REPORT 에 바꾼 줄, AdminRoleGate.tsx 줄 수(200 이하), verify 끝 30줄.

## 하지 마라 / 해도 된다
- 하지 마라: 권한 판정 로직(isAllowed·rank·menuGrants·MFA 분기) 한 글자도 변경, 훅을 조건부 return 뒤에 두기, AdminShell.css·AdminLoadingScreen·AdminAuth.tsx·PendingApprovalNotice·SessionExpiredNotice 수정, html 요소 classList 조작, owns 밖 시험 수정, 하네스 스크립트 수정, 테스트 환경 감지 분기, 200줄 초과.
- 해도 된다: 위 import·useState·className 변수, CSS 한 규칙, 새 시험 파일.
