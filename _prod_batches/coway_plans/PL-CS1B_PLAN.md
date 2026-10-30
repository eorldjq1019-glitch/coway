---
intent: PL-CS1B — PL-CS1(고객 사이트 공식·대리점 제거) 후속 묶음. 클로드 검증에서 고객 하네스 시험 1건 실패 + 남은 노출 2곳 발견: ① scripts/build-i18n-shells.mjs:126 프로모 페이지 설명에 "코웨이 공식대리점 상담 신청" + 시험 build-i18n-shells.test.mjs:187 이 옛 제목을 기대(실패) ② 고객 사이트 링크 미리보기 이미지 client/public/og/og-home.jpg 에 "코웨이 공식대리점" 글자(scripts/build-og-image.mjs:131 이 그린다) ③ 재발 방지: 금지어 게이트 check-store-forbidden-words 가 "공식 파트너"만 막고 "코웨이 공식대리점"은 PASS 로 시험까지 걸어 둠.
bundle: CS1 이 남긴 시험 실패와 같은 원인(공식대리점 문구)의 남은 노출·재발 방지 게이트를 한 계약에 묶었다. 진행 중 UI1 은 관리자 CSS 라 합칠 수 없다.
risk: low
owns:
  - customer-home/scripts/build-i18n-shells.mjs
  - customer-home/scripts/build-i18n-shells.test.mjs
  - customer-home/scripts/build-og-image.mjs
  - customer-home/client/public/og/og-home.jpg
  - customer-home/scripts/check-store-forbidden-words.mjs
  - customer-home/scripts/check-store-forbidden-words.test.mjs
  - _prod_batches/REPORT_PL-CS1B.md
owns_source: 클로드 확인 — 고객 하네스(레인 cs11031) 실패 "(f) /promo shell has promo metadata and does not alter root index.html title" (build-i18n-shells.test.mjs:187 이 루트 제목 "코웨이 공식대리점 온라인 쇼룸" 을 기대, CS1 이 제목을 "장팀장렌탈 온라인 쇼룸 및 코웨이 렌탈 맞춤 상담" 으로 바꿈). build-i18n-shells.mjs:126 promoDesc 끝 문구. build-og-image.mjs:131 SVG 텍스트 "코웨이 공식대리점", :44 출력 client/public/og/og-home.jpg(1200x630, sharp — customer-home 에 설치됨). check-store-forbidden-words.mjs:9 FORBIDDEN_REGEX 가 파트너스·공식 파트너만, 시험 :86-91 "'코웨이 공식대리점'은 PASS".
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-CS1B — 고객 사이트 공식대리점 남은 노출·재발 방지

이 레인에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. **하네스·전체 시험을 백그라운드로 띄우지 마라 — 모든 명령은 포그라운드로 끝날 때까지 기다려라**(직전 계약 2개가 백그라운드 대기로 멈췄다). 한글은 파일 편집 도구로. 커밋 `fix(coway): PL-CS1B 고객 사이트 공식대리점 남은 노출(프로모 설명·미리보기 이미지)·금지어 게이트` + REPORT.

## 할 일
1. `build-i18n-shells.mjs:126` 끝 문구 → `— 장팀장렌탈 상담 신청`. 시험 :187 의 옛 제목 기대를 `장팀장렌탈 온라인 쇼룸` 으로(단언 개수 유지).
2. `build-og-image.mjs:131` 글자 → `장팀장렌탈`(크기·위치 그대로, 글자 수가 줄어 넘치지 않는지 확인). 스크립트를 실행해 `client/public/og/og-home.jpg` 를 다시 만든다(실행 방법은 스크립트 머리말·package.json 을 따른다, 출력 1200x630 확인). 200KB 이하 확인.
3. `check-store-forbidden-words.mjs:9` 정규식에 `공식[\s　]*대리점` 추가. 시험 :86-91 을 "'코웨이 공식대리점'은 FAIL" 로 바꾸고(단언 반전), "공식대리점 공백 변형(공식 대리점·전각 공백)도 FAIL" 시험 1개 추가. 게이트가 실제 store 폴더에서 0건인지 `node scripts/check-store-forbidden-words.mjs` 로 확인(남은 게 있으면 고치지 말고 REPORT 에 목록 — 클로드가 처리).
4. 단독 vitest(두 시험 파일) 포그라운드 → verify 포그라운드 끝까지 exit 0 → owns 파일만 경로 지정 add → 커밋(빠뜨리지 마라). REPORT 에 바꾼 줄, 이미지 크기, 3번 게이트 결과, verify 끝 20줄.

## 하지 마라 / 해도 된다
- 하지 마라: 다른 파일 수정, 시험 단언 삭제, 게이트 기준 완화.
- 해도 된다: 위 owns 의 해당 줄, 이미지 재생성, 게이트 정규식 확장·시험 추가.
