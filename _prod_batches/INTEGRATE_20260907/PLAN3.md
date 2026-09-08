---
intent: 검수 합격한 HOTFIX20-B(워크트리 커밋 a10a450)를 main(HEAD 589a129)에 cherry-pick한다. 코드 수정 없음
risk: medium
owns:
  - customer-home/client/src/locales/*.json
  - _prod_batches/ARTIFACTS.json
  - _prod_batches/INTEGRATE_20260907/REPORT3.md
verify: cd "C:/Users/cs376/안티그래비티/코웨이" && git log --oneline -2 | grep -q "HOTFIX20-B" && cd customer-home && npm run harness
attempt: 3
prior_failure:
  - 2차: 로케일 JSON 충돌은 합집합으로 해결(성공). 같은 규칙 적용
open:
  - none
---
# INTEGRATE 3차 — 20-B cherry-pick
0. main·HEAD `589a129` 확인. `git stash push -m artifacts3 -- _prod_batches/ARTIFACTS.json`(변경이 있을 때만).
1. `git cherry-pick a10a450`. 충돌이 `customer-home/client/src/locales/*.json`·`_prod_batches/ARTIFACTS.json`뿐이면 로케일은 양쪽 키 합집합, ARTIFACTS는 **cherry-pick 쪽(theirs)** 채택 후 `git add`, `GIT_EDITOR=true git cherry-pick --continue`. 그 외 충돌은 abort·보고.
2. stash가 있으면 `git stash pop`, ARTIFACTS 충돌 시 stash 버전 채택, 커밋 `chore(integrate): ARTIFACTS 동기화(20-B)`.
3. verify 실행, 출력 원문과 `git log --oneline -5`를 REPORT3.md에.
규칙: 코드 수정 금지(충돌 마커 해결 예외). push·rebase·force 금지. 세컨드브레인 접근 금지. 대화형 명령 금지.
