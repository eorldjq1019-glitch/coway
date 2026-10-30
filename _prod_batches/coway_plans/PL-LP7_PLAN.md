---
intent: PL-LP7 — 사장님 10-30 "병렬로 진행하자"(장팀장렌탈 브랜드 정리 ③). 홈은 새 랜딩 v2(장팀장렌탈)인데 신청·완료·개인정보처리방침·이용약관 등 나머지 화면은 옛 헤더(코웨이 원형 로고 + "코웨이 더좋은 공식대리점")와 옛 기본색(검정 #111111)이다. 헤더 브랜드·신청 화면 상단 로고·기본 강조색·공유 문구를 새 랜딩 톤으로 맞춘다.
risk: medium
owns:
  - partners-recruiting/client/src/components/SiteHeader.tsx
  - partners-recruiting/client/src/components/SiteHeader.test.tsx
  - partners-recruiting/client/src/pages/Apply.tsx
  - partners-recruiting/client/src/index.css
  - partners-recruiting/client/src/lib/share.ts
  - partners-recruiting/client/src/components/landing/lp7.brandChrome.test.tsx
  - _prod_batches/REPORT_PL-LP7.md
owns_source: 클로드 확인(main 6af2b7d). SiteHeader.tsx(133줄) :45-77 브랜드 블록(aria-label "코웨이 더좋은 공식대리점 홈으로 이동", img /brand/coway-logo-circle-64.webp 32px 원형, "코웨이"+" 더좋은 공식대리점" 글자, 아래 "공식대리점 세컨드잡") — SiteHeader.test.tsx:92·107·145 가 그 aria-label 로 찾는다. Apply.tsx:141 `<span className="coway-logo"><img src="/brand/coway-logo-circle-64.webp" alt="코웨이" …/><small>공식대리점</small></span>`(197줄 — 늘리지 마라). index.css:21-30 `:root` 토큰(--color-primary #111111, --color-primary-foreground #ffffff), :32-40 `.dark`(그대로 둔다). lib/share.ts:26-27 기본 공유 제목·문구 "코웨이 더좋은 공식대리점…". 새 랜딩 로고 /landing/logo.png(1206×241 워드마크), 랜딩 토큰 primary #4154FF(partners-recruiting/DESIGN.md 0절). 법적 표기(LegalPage·partnerContract·faqFallback·LandingFine·LandingFooter 의 "코웨이 더좋은 공식대리점")는 실제 사업자 표기라 범위 밖.
verify: cd partners-recruiting && npm run check && npm run harness && npm test && npm run build
attempt: 1
open:
  - none
---

# PL-LP7 — 나머지 화면 헤더·강조색·공유 문구 장팀장렌탈 톤

이 레인에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. **모든 명령은 포그라운드로 끝날 때까지 기다려라.** 한글은 파일 편집 도구로. 모든 .ts/.tsx 200줄 이하. 빌드가 다시 만든 partners-recruiting/shared/productImageManifest.json·server-dist·public/fonts·.env.example 은 커밋하지 마라. 커밋 `feat(coway): PL-LP7 세컨드잡 나머지 화면 헤더·강조색·공유 문구 장팀장렌탈` + REPORT.

## 할 일
1. 시험 먼저 — 새 `lp7.brandChrome.test.tsx`: (a) SiteHeader 렌더 시 `/landing/logo.png` img(alt "장팀장렌탈") 1개, 링크 aria-label "장팀장렌탈 홈으로 이동", "코웨이" 글자·coway-logo-circle 이미지 없음 (b) Apply 렌더 시 상단에 `/landing/logo.png` 이 있고 coway-logo-circle 없음 (c) index.css 원문에서 `:root` 블록의 `--color-primary: #4154FF` (d) share 기본 제목 "장팀장렌탈"(share.ts 가 기본값을 export 하지 않으면 navigator.share 목으로 호출 인자 확인). 실패 확인.
2. `SiteHeader.tsx` 브랜드 블록: 원형 로고+글자 묶음을 `<img src="/landing/logo.png" alt="장팀장렌탈" width={120} height={24} className="h-6 w-auto" />` + 그 오른쪽 작은 글자 "가전렌탈 세컨드잡"(기존 아래 줄 자리·클래스 재사용, 640px 미만에서는 숨김 유지)으로. aria-label → "장팀장렌탈 홈으로 이동". 탭·테마 토글 등 나머지 그대로. SiteHeader.test.tsx 의 aria-label 기대값만 새 값으로(단언 삭제 금지).
3. `Apply.tsx:141`: `<span className="coway-logo"><img src="/landing/logo.png" alt="장팀장렌탈" className="coway-logo-mark" width={100} height={20} style={{ width: "auto", height: 20 }} /></span>`(`<small>공식대리점</small>` 제거). 줄 수 늘리지 마라.
4. `index.css` `:root`: `--color-primary: #4154FF;`(흰 글자 대비 4.5 이상) — `--color-primary-foreground` #ffffff 그대로, `.dark` 블록은 그대로. 다른 토큰 그대로.
5. `share.ts:26-27` 기본값: 제목 `장팀장렌탈 | 가전렌탈 세컨드잡`, 문구 `약정 끝난 정수기, 소개만 해도 수수료. 가입비·교육비 0원으로 시작하는 가전렌탈 세컨드잡.`
6. 단일 vitest(lp7·SiteHeader·Apply·Apply.consent·share 관련 시험) → verify 포그라운드 끝까지 exit 0 → owns 파일만 경로 지정 add → 커밋(커밋을 빠뜨리지 마라). REPORT 에 바꾼 줄, verify 끝 20줄.

## 하지 마라 / 해도 된다
- 하지 마라: 법적 표기·사업자 정보·약관 본문 변경, `.dark` 토큰 변경, 랜딩(components/landing/*) 수정, index.html·routeHeads 수정(PL-LP6 몫), 옛 이미지 파일 삭제.
- 해도 된다: 위 다섯 곳, 시험 1개 추가, SiteHeader.test 기대값 교체.
