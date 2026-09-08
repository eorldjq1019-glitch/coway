---
intent: 워크트리 합격 커밋 C5-C(b3104fe, C5-B 위)를 main(HEAD 4db429d C6)에 cherry-pick. 코드 수정 없음
risk: low
owns:
  - customer-home/client/src/locales/*.json
  - _prod_batches/ARTIFACTS.json
  - _prod_batches/INTEGRATE_20260907/REPORT7.md
verify: cd "C:/Users/cs376/안티그래비티/코웨이" && git log --oneline -3 | grep -q "C5-C" && cd customer-home && npm run check && npm run harness
attempt: 7
prior_failure:
  - 6차에서 ARTIFACTS를 theirs로 채택해 main에서 추가한 C6·C5-C 항목이 사라졌다. 이번엔 ARTIFACTS 충돌 시 **stash(작업 트리) 버전을 채택**하고, cherry-pick 커밋의 ARTIFACTS 변경은 무시한다
open:
  - none
---
# INTEGRATE 7차 — C5-C
0. main·HEAD `4db429d` 확인. `git stash push -m artifacts7 -- _prod_batches/ARTIFACTS.json`. `sceneAssets.generated.json` 변경은 checkout으로 버림.
1. `git cherry-pick b3104fe`. 충돌: 로케일 JSON 합집합, `_prod_batches/ARTIFACTS.json`은 **ours(main)** 채택. 그 외 파일 충돌은 abort·보고.
2. `git stash pop`, ARTIFACTS 충돌 시 stash 버전 채택, 커밋 `chore(integrate): ARTIFACTS 동기화(C5-C)`.
3. verify, 출력 원문 + `git log --oneline -5`를 REPORT7.md에.
규칙: 코드 수정 금지(마커 해결 예외). push·rebase·force 금지. 세컨드브레인 접근 금지. 검증 포그라운드.
