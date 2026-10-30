---
intent: PL-FX1 — 배포 전 깨끗한 폴더 QA 실주행(dep1031c, main 255c3cd)의 화면 대비 위반 2묶음. ① 세컨드잡 /privacy·/terms 다크 모드에서 122건(대비 1.09·1.16) — 새 장팀장렌탈 처리방침 화면(PL-BR2A)이 Tailwind 테마 클래스(bg-background·text-foreground·bg-card 등)를 써서, 다른 화면에서 켠 다크 테마가 섞인다. 홈 랜딩처럼 라이트 고정이어야 한다 ② 관리자 알림창 안 읽은 알림 16건(4.11) — 연파랑 바탕 var(--admin-accent-glow)(라이트에서 #E4E7FF) 위 보조 글자.
bundle: 같은 QA 실주행에서 나온 대비 위반 2건을 한 계약에 묶었다(배포 직전 마지막 수정).
risk: low
owns:
  - partners-recruiting/client/src/pages/LegalPage.tsx
  - partners-recruiting/client/src/pages/legalMarkdown.tsx
  - partners-recruiting/client/src/styles/landing.css
  - partners-recruiting/client/src/components/landing/fx1.legalLight.test.tsx
  - customer-home/client/src/components/admin/NotificationBell.tsx
  - customer-home/client/src/components/admin/fx1.notificationContrast.test.tsx
  - _prod_batches/REPORT_PL-FX1.md
owns_source: 클로드 확인 — QA facts(partners 키 pc·m375 다크 /privacy 4건·/terms 57건, 예 "장팀장렌탈" rgb(245,245,245) on rgb(255,255,255) 1.09, "제1조 (목적)" rgb(27,28,31) on rgb(10,10,10) 1.16; 관리자 pc·m375 라이트 [알림창] 8건씩, rgb(110,111,115) on rgb(228,231,255) 4.11). LegalPage.tsx:21 래퍼 className "lp min-h-screen flex flex-col bg-background text-foreground", :22 헤더 "bg-card/80 backdrop-blur border-border". landing.css:3 .lp color-scheme light(배경·글자색 지정 없음). NotificationBell.tsx:163 안 읽은 알림 background var(--admin-accent-glow), :180·184 보조 글자 var(--admin-text-muted).
verify: cd partners-recruiting && npm run check && npm run harness && npm test && npm run build && cd ../customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-FX1 — 처리방침 라이트 고정·관리자 알림 대비

이 레인에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. **npm run harness·전체 npm test 를 돌리지 마라, 백그라운드 실행 금지** — 아래 단독 명령만 포그라운드로. 전체 verify·QA 는 클로드가 돌린다. 한글은 파일 편집 도구로. 커밋 `fix(coway): PL-FX1 처리방침 라이트 고정·관리자 안 읽은 알림 대비` + REPORT.

## 할 일
1. 세컨드잡 처리방침: LegalPage.tsx·legalMarkdown.tsx 에서 테마를 따르는 Tailwind 색 클래스(bg-background·text-foreground·bg-card·border-border·text-muted-foreground·dark: 류)를 모두 빼고, landing.css 에 `.lp-legal` 규칙을 추가해 랜딩 토큰으로 고정 — 배경 `var(--white)`, 본문 `var(--neutral-main)`, 보조 `var(--neutral-sub)`, 선 `var(--neutral-weak2)`, 머리 바 흰 배경(반투명 금지). 래퍼에 `lp lp-legal`. `html.dark` 일 때도 같은 색(다크 테마 무시). 새 `fx1.legalLight.test.tsx`: `document.documentElement.classList.add("dark")` 상태로 LegalPage 렌더 → 래퍼·제목·본문 요소 className 에 bg-background·text-foreground·dark: 가 없고 lp-legal 이 있다; landing.css 원문에 `.lp-legal` 배경·글자색 규칙.
2. 관리자 알림: NotificationBell.tsx:163 안 읽은 알림 배경을 `var(--admin-info-soft)` 로, 대신 왼쪽 `borderLeft: "3px solid var(--admin-accent)"` 로 안 읽음 표시(읽은 알림은 그대로). 새 `fx1.notificationContrast.test.tsx`: 안 읽은 알림 행 style.background 가 admin-accent-glow 가 아니고 admin-info-soft, borderLeft 에 admin-accent.
3. 단독 시험 포그라운드: partners `npx vitest run client/src/components/landing/fx1.legalLight.test.tsx client/src/components/landing/br2a.legalKakaoDays.test.tsx --testTimeout=20000`, customer-home `npx vitest run client/src/components/admin/fx1.notificationContrast.test.tsx --testTimeout=20000` 통과 → owns 파일만 경로 지정 add → 커밋(빠뜨리지 마라) → REPORT.

## 하지 마라 / 해도 된다
- 하지 마라: 처리방침 데이터·렌더 로직·홈 랜딩 스타일 변경(.lp 기본 규칙 손대지 말고 .lp-legal 만 추가), 알림 로직 변경, 하네스 실행.
- 해도 된다: 위 클래스·스타일 교체, landing.css 에 .lp-legal 규칙 추가, 시험 2개.
