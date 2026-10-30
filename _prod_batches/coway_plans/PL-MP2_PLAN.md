---
intent: PL-MP2 — 사장님 10-30 Meta 픽셀 코드를 새 ID(1421212916308337)로 다시 받아 "이걸로 바꾸고". 세컨드잡 사이트 픽셀 ID 1637086887909055 → 1421212916308337 교체. 삽입 방식(PL-MP1 — public 초기화 파일 + CSP 허용)·Lead 전송·CSP 는 그대로.
risk: low
owns:
  - partners-recruiting/client/public/meta-pixel-init.js
  - partners-recruiting/client/index.html
  - _prod_batches/REPORT_PL-MP2.md
owns_source: 클로드 확인(main d1d1939) — grep "1637086887909055"(node_modules 제외) 소스 2곳뿐: partners-recruiting/client/public/meta-pixel-init.js:24 `fbq("init", "1637086887909055");`, partners-recruiting/client/index.html:99 noscript img src 의 `id=1637086887909055`. 시험(metaPixel.test.ts·vercelConfig.test.ts)은 ID 를 단언하지 않는다(grep 0건).
verify: cd partners-recruiting && npm run check && npm run harness && npm test && npm run build
attempt: 1
open:
  - none
---

# PL-MP2 — 세컨드잡 Meta 픽셀 ID 교체

이 레인에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. **모든 명령은 포그라운드로 끝날 때까지 기다려라(하네스를 백그라운드로 띄우고 대기 금지).** 빌드가 다시 만든 partners-recruiting/shared/productImageManifest.json 은 커밋하지 마라(checkout 으로 되돌림). 커밋 `fix(coway): PL-MP2 세컨드잡 Meta 픽셀 ID 교체(1421212916308337)` + REPORT.

## 할 일
1. `meta-pixel-init.js:24` 의 `1637086887909055` → `1421212916308337`. 그 외 그대로.
2. `index.html:99` noscript 의 `id=1637086887909055` → `id=1421212916308337`. 그 외 그대로.
3. `grep -rn 1637086887909055 partners-recruiting --exclude-dir=node_modules --exclude-dir=dist` 0줄, `grep -rn 1421212916308337 partners-recruiting/client` 2줄 → verify 포그라운드 exit 0 → 커밋. REPORT 에 바꾼 줄, grep 결과, verify 끝 20줄.

## 하지 마라 / 해도 된다
- 하지 마라: 픽셀 코드 구조·CSP·metaPixel.ts·Lead 전송 변경, 사장님이 붙인 원문의 인라인 `<script>` 를 그대로 넣기(CSP 가 막는다).
- 해도 된다: ID 문자열 두 곳.
