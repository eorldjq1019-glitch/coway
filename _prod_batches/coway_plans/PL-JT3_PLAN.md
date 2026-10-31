---
intent: PL-JT3 — 10-25 공개된 follow-redirects 취약점(GHSA-mrwp-f3q8-3g9p, high, 1.16.0~1.16.1)으로 두 앱 하네스의 npm audit high 0건 게이트가 실패해 배포가 막혔다. axios 가 끌어오는 follow-redirects 를 잠금파일에서 1.16.2 로만 올린다.
bundle: 같은 배포(JT1·JT2)를 막는 의존성 1건이고, 두 앱 잠금파일을 한 계약에 묶었다.
risk: low
owns:
  - customer-home/package-lock.json
  - partners-recruiting/package-lock.json
  - _prod_batches/REPORT_PL-JT3.md
owns_source: 클로드 확인 — 두 앱 npm audit --omit=dev 출력 follow-redirects 1.16.0 - 1.16.1 Severity high, npm ls follow-redirects 경로 axios@1.20.0 아래 follow-redirects@1.16.1, partners-recruiting/package-lock.json:7990-7993 node_modules/follow-redirects version 1.16.1. npm view follow-redirects versions 최신 1.16.2(2026-10-25). axios 범위 ^1.12.0(두 package.json:62-63).
verify: cd partners-recruiting && npm audit --omit=dev --audit-level=high --package-lock-only && cd ../customer-home && npm audit --omit=dev --audit-level=high --package-lock-only
attempt: 1
open:
  - none
---

# PL-JT3 — follow-redirects 1.16.2 (잠금파일만)

이 레인에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지. **node_modules 를 건드리는 설치 금지 — 레인의 node_modules 는 main 과 연결돼 있다. 반드시 `--package-lock-only`.** 하네스 실행 금지, 백그라운드 실행 금지. 커밋 `fix(coway): PL-JT3 follow-redirects 1.16.2 잠금파일 갱신(GHSA-mrwp-f3q8-3g9p)` + REPORT.

## 할 일
1. `cd partners-recruiting && npm update follow-redirects --package-lock-only` 그리고 `cd ../customer-home && npm update follow-redirects --package-lock-only` (포그라운드).
2. `git diff --stat` 로 두 잠금파일만 바뀌었는지, `git diff` 에서 바뀐 항목이 node_modules/follow-redirects 의 version·resolved·integrity 뿐인지 확인. 다른 패키지 버전이 같이 바뀌었으면 잠금파일을 원래대로 되돌린 뒤, 잠금파일의 follow-redirects 항목 3줄만 1.16.2 값(`npm view follow-redirects@1.16.2 dist.integrity`·`dist.tarball` 로 확인)으로 Edit 하라. package.json 은 건드리지 마라.
3. 두 앱에서 `npm audit --omit=dev --audit-level=high --package-lock-only` 가 exit 0 인지 확인(moderate 는 남아도 된다) → 두 잠금파일만 경로 지정 add → 커밋(빠뜨리지 마라) → REPORT(바뀐 줄 diff 원문 포함).

## 하지 마라 / 해도 된다
- 하지 마라: package.json 수정, 다른 패키지 올리기, npm audit fix(범위 넓다), node_modules 설치.
- 해도 된다: 잠금파일의 follow-redirects 항목 갱신.
