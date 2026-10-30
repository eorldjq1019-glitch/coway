---
intent: PL-LP6 — 사장님 10-30 "병렬로 진행하자"(장팀장렌탈 브랜드 정리 ①②). 세컨드잡 사이트의 브라우저 아이콘·홈 화면 추가 아이콘(지금 코웨이 원형 로고)과 카톡·SNS 공유 썸네일·설명 문구(지금 옛 "코웨이 더좋은 공식대리점 활동 안내…")를 새 랜딩 v2 브랜드(장팀장렌탈)로 교체.
risk: low
owns:
  - partners-recruiting/client/index.html
  - partners-recruiting/shared/routeHeads.ts
  - partners-recruiting/scripts/build-route-heads.mjs
  - partners-recruiting/scripts/build-route-heads.test.mjs
  - partners-recruiting/server/routeHeads.c4.test.ts
  - partners-recruiting/client/public/og-jtj.jpg
  - partners-recruiting/client/public/brand/jtj-icon-32.png
  - partners-recruiting/client/public/brand/jtj-icon-64.png
  - partners-recruiting/client/public/brand/jtj-icon-128.png
  - _prod_batches/REPORT_PL-LP6.md
owns_source: 클로드 확인(main 6af2b7d). client/index.html:6 meta description·:11 og:description(옛 문구)·:12 og:image "/og-partners.png"(960×504)·:16 icon "/brand/coway-logo-circle-64.webp"·:17 apple-touch-icon "/brand/coway-logo-circle-128.webp"·:24 ld+json Organization "name": "코웨이 더좋은 공식대리점". scripts/build-route-heads.mjs:57 og:image(`${siteUrl}/og-partners.png`, width 960)·:61 twitter:image·:73 og:site_name "코웨이 더좋은 공식대리점". shared/routeHeads.ts:14 "/" description(옛 문구, 다른 경로 description 은 이번 범위 밖). 이 값들을 단언하는 시험 scripts/build-route-heads.test.mjs:22·29·73·74·77, server/routeHeads.c4.test.ts:66(git grep "og-partners\|og:site_name\|coway-logo-circle" 결과). 썸네일 원본 HTML(클로드 작성, 레인 밖) C:/Users/cs376/AppData/Local/Temp/claude/A--------/36a85e45-2f3e-4889-9644-0780309a2aca/scratchpad/brand/og.html(960×504, 원본 로고·히어로 사진·Pretendard 를 file:// 로 읽는다). 스크린샷 도구 playwright 는 A:/안티그래비티/코웨이/customer-home/node_modules 에만 있다. assets 게이트: client/public 이미지 파일당 200KB 이하.
verify: cd partners-recruiting && npm run check && npm run harness && npm test && npm run build
attempt: 1
open:
  - none
---

# PL-LP6 — 아이콘·공유 썸네일·설명 문구 장팀장렌탈로

이 레인에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. **모든 명령은 포그라운드로 끝날 때까지 기다려라.** 한글은 파일 편집 도구로. 빌드가 다시 만든 partners-recruiting/shared/productImageManifest.json·server-dist·public/fonts·.env.example 은 커밋하지 마라. 옛 이미지(og-partners.png·coway-logo-circle-*)는 지우지 마라(다른 화면이 쓴다). 커밋 `feat(coway): PL-LP6 세컨드잡 아이콘·공유 썸네일·설명 문구 장팀장렌탈` + REPORT.

## 할 일
1. 이미지 만들기(레인 밖 작업 폴더 `C:/tmp/lp6_assets`):
   - `icon.html`: 128×128, 모서리 반경 30px, 배경 #4154FF, 가운데 흰 글자 "장"(Pretendard Variable — `@font-face` 로 `file:///A:/안티그래비티/코웨이/partners-recruiting/client/public/fonts/PretendardVariable.woff2`, weight 900, font-size 84px).
   - `shot.mjs`: `import { createRequire } from "node:module"; const require = createRequire("A:/안티그래비티/코웨이/customer-home/package.json"); const { chromium } = require("playwright");` 로 playwright 를 불러와 ① 위 og.html 을 viewport 960×504 로 열고 `document.fonts.ready` 후 스크린샷 → og-jtj.png ② icon.html 의 `.i` 를 deviceScaleFactor 1·0.5·0.25 로 각각 찍어 128·64·32 PNG(배경 투명).
   - og-jtj.png 를 JPEG(품질 85, Python Pillow 사용 가능)로 바꿔 `client/public/og-jtj.jpg`(200KB 이하 확인), 아이콘 3개를 `client/public/brand/jtj-icon-{32,64,128}.png`.
   - REPORT 에 각 파일 크기·해상도를 적고, 썸네일에 "약정 끝난 정수기"·로고·인물이 보이는지 Pillow 로 열어 크기만 확인(눈 확인은 클로드가 한다).
2. `index.html`: :6 description·:11 og:description → `약정 끝난 정수기, 소개만 해도 수수료. 가입비·교육비 0원, 출퇴근·의무 실적 없는 장팀장렌탈 가전렌탈 세컨드잡 활동 안내와 상담 신청.` / :12 og:image → `/og-jtj.jpg` / :16 icon → `/brand/jtj-icon-64.png`(type image/png) / :17 apple-touch-icon → `/brand/jtj-icon-128.png` / ld+json Organization 의 name → `장팀장렌탈`(logo 필드가 있으면 `https://good.cowaygoodlife.kr/brand/jtj-icon-128.png`). FAQ JSON-LD 등 그 외 그대로.
3. `build-route-heads.mjs`: og:image·twitter:image 를 `${siteUrl}/og-jtj.jpg`(width 960·height 504 그대로), og:site_name → `장팀장렌탈`.
4. `shared/routeHeads.ts:14` "/" description 만 위 2번 문구로.
5. 시험(build-route-heads.test.mjs·routeHeads.c4.test.ts)은 **기대 문자열만** 새 값으로(단언 삭제 금지).
6. verify 포그라운드 끝까지 exit 0 → owns 파일만 경로 지정 add → 커밋(커밋을 빠뜨리지 마라). REPORT 에 바꾼 줄, 이미지 크기, `grep -o '<meta property="og:[a-z_]*" content="[^"]*"' dist/public/index.html`, verify 끝 20줄.

## 하지 마라 / 해도 된다
- 하지 마라: 다른 경로 description·법적 문서·사업자 정보 변경, 옛 이미지 삭제, SiteHeader·Apply·index.css 수정(PL-LP7 몫), 레인 안에 작업용 html·스크립트 남기기.
- 해도 된다: 새 이미지 4개, 위 문자열 교체.
