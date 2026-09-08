---
intent: INTEGRATE 1차에서 C1(5685eb3) cherry-pick이 8개 로케일 JSON의 "파일 끝 키 추가" 충돌로 abort됐다. 양쪽이 서로 다른 키를 같은 위치에 추가한 것뿐이므로 합집합으로 해결한다. 코드 로직 수정은 없다
risk: medium
owns:
  - customer-home/client/src/locales/*.json
  - _prod_batches/ARTIFACTS.json
  - _prod_batches/INTEGRATE_20260907/REPORT2.md
verify: cd "C:/Users/cs376/안티그래비티/코웨이" && git log --oneline -2 | grep -q "C1:" && node customer-home/scripts/check-i18n.mjs && cd customer-home && npm run harness
attempt: 2
prior_failure:
  - 1차: C1이 20-A 미반영 베이스라 로케일 JSON 끝부분에서 충돌 → 규칙대로 abort. 이번엔 로케일 JSON 충돌만 합집합으로 해결하도록 허용한다
open:
  - none
---
# INTEGRATE 2차 — C1 cherry-pick (로케일 합집합 해결)
0. `git branch --show-current` == main, HEAD == `b1020d4`(HOTFIX20-A) 확인. `git stash push -m artifacts2 -- _prod_batches/ARTIFACTS.json`.
1. `git cherry-pick 5685eb3`. 충돌 파일이 `customer-home/client/src/locales/*.json` **뿐**이면: 각 파일에서 충돌 마커 블록의 **양쪽 키를 모두 유지**(순서: ours 다음 theirs), 마커 제거, 쉼표 정합, 8개 파일 모두 JSON 파싱 통과 확인 후 `git add`, `GIT_EDITOR=true git cherry-pick --continue`. 로케일 외 파일 충돌이 있으면 abort·보고.
2. `git stash pop` → ARTIFACTS.json 충돌 시 stash(작업 트리) 버전 채택, `git add`, 커밋 `chore(integrate): ARTIFACTS 동기화`.
3. verify 실행, 출력 원문과 `git log --oneline -8`을 REPORT2.md에. 8개 로케일의 키 수를 표로.
규칙: 코드 수정 금지(로케일 충돌 마커 해결 예외). push·rebase·force 금지. 세컨드브레인 접근 금지. 대화형 명령 금지.
