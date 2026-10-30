---
intent: PL-LP5 — 사장님 10-30 "탭 제목도 장팀장렌탈로 바꿔". 세컨드잡 사이트 브라우저 탭 제목·공유 제목의 브랜드를 "코웨이 더좋은 공식대리점" → "장팀장렌탈" 로(새 랜딩 v2 기준). 홈 제목은 "장팀장렌탈 | 가전렌탈 세컨드잡". 설명 문구·사업자 표기·법적 문서 본문은 그대로.
risk: low
owns:
  - partners-recruiting/shared/routeHeads.ts
  - partners-recruiting/client/index.html
  - partners-recruiting/scripts/build-route-heads.test.mjs
  - partners-recruiting/server/notFound.c3.test.ts
  - partners-recruiting/server/notFoundHtml.ts
  - partners-recruiting/server/routeHeads.c4.test.ts
  - _prod_batches/REPORT_PL-LP5.md
owns_source: 클로드 확인(main c30e474). 제목 원천 shared/routeHeads.ts ROUTE_HEADS(:13 "/" "코웨이 더좋은 공식대리점 | 세컨드잡 활동 신청", :18·23·28·33·38·43·49·55·61 각 경로 "… | 코웨이 더좋은 공식대리점"), 빌드 때 scripts/build-route-heads.mjs 가 라우트별 HTML <title> 을 바꾼다. client/index.html:10 og:title·:18 <title> 이 같은 홈 제목. 이 문자열을 단언하는 시험: scripts/build-route-heads.test.mjs:70·:91, server/notFound.c3.test.ts:40(grep "| 코웨이 더좋은 공식대리점" 결과 전부). server/routeHeads.c4.test.ts:49 는 "/" 외 경로 제목에 브랜드 문자열 포함을 단언한다. 브랜드 금지어 게이트 check-brand 는 "파트너스" 만 막는다.
verify: cd partners-recruiting && npm run check && npm run harness && npm test && npm run build
attempt: 3
prior_failure:
  - 2차는 5개 파일을 고쳤지만 커밋 없이 끝났고, 클로드 verify 에서 server/routeHeads.c4.test.ts:49 `expect(route.title).toContain("코웨이 더좋은 공식대리점")`(하위 경로 제목에 브랜드 포함 단언) 1건이 실패했다 — 클로드가 "c4 는 제목 미단언"이라고 잘못 적었다
  - 1차는 routeHeads·index.html·build-route-heads 시험을 고쳤지만 404 화면 제목 원천 server/notFoundHtml.ts 가 owns 밖이라 notFound.c3.test 를 못 고치고 멈췄다(클로드가 owns 를 git grep 전체가 아닌 일부 폴더로만 열거)
open:
  - none
---

## 3차 이어서 하기 (먼저 읽어라)
작업 트리에 1·2차 변경(routeHeads.ts·index.html·build-route-heads.test.mjs·notFound.c3.test.ts·notFoundHtml.ts)이 미커밋으로 있다 — 내용은 클로드가 확인했다, 되돌리지 마라. 할 일은 하나: `server/routeHeads.c4.test.ts:49` 의 기대 문자열 `"코웨이 더좋은 공식대리점"` → `"장팀장렌탈"`(그 줄만, 단언 삭제 금지). 그다음 verify 포그라운드 끝까지 exit 0 → **owns 파일 6개를 경로로 지정해 add 하고 커밋**(커밋을 빠뜨리지 마라 — 2차가 커밋 없이 끝났다). REPORT 에 3차 절.

# PL-LP5 — 탭 제목 브랜드 "장팀장렌탈"

이 레인에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. **모든 명령은 포그라운드로 끝날 때까지 기다려라.** 한글은 파일 편집 도구로. 빌드가 다시 만든 partners-recruiting/shared/productImageManifest.json·server-dist·public/fonts·.env.example 는 커밋하지 마라. 커밋 `fix(coway): PL-LP5 세컨드잡 탭 제목 브랜드 장팀장렌탈` + REPORT.

## 할 일
1. `shared/routeHeads.ts`: "/" 의 title → `장팀장렌탈 | 가전렌탈 세컨드잡`. 나머지 경로 title 의 끝 `| 코웨이 더좋은 공식대리점` → `| 장팀장렌탈`(앞부분 그대로). description 은 건드리지 마라.
2. `client/index.html`: :18 `<title>` 과 :10 `og:title` 을 `장팀장렌탈 | 가전렌탈 세컨드잡` 으로. 그 외 줄(설명·ld+json·아이콘) 그대로.
2-1. `server/notFoundHtml.ts` 의 404 제목 끝 `| 코웨이 더좋은 공식대리점` → `| 장팀장렌탈`(그 외 그대로).
3. 시험 3곳(build-route-heads.test.mjs:70·:91, notFound.c3.test.ts:40)은 **기대 문자열만** 새 제목으로 바꾼다(단언 삭제 금지).
4. `grep -rn "| 코웨이 더좋은 공식대리점\|코웨이 더좋은 공식대리점 |" partners-recruiting/shared partners-recruiting/client/index.html partners-recruiting/client/src partners-recruiting/server partners-recruiting/scripts` 0줄 → verify 포그라운드 끝까지 exit 0 → 커밋. REPORT 에 바꾼 줄, grep 결과, `grep -o "<title>[^<]*</title>" dist/public/index.html dist/public/privacy/index.html` 류 빌드 산출 제목 확인, verify 끝 20줄.

## 하지 마라 / 해도 된다
- 하지 마라: description·법적 문서·사업자 정보·ld+json·아이콘 변경, 다른 시험 수정.
- 해도 된다: 제목 문자열과 그 기대값.
