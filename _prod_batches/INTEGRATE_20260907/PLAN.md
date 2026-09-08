---
intent: 워크트리 3곳에서 검수 합격한 커밋 4개(19-A·P1·20-A·C1)를 main에 순서대로 cherry-pick해 하나의 히스토리로 만든다(클로드는 게이트 정책상 git으로 코드 파일을 옮길 수 없어 agy가 수행). 코드 수정은 없다
risk: medium
owns:
  - _prod_batches/INTEGRATE_20260907/REPORT.md
  - _prod_batches/ARTIFACTS.json
verify: cd "C:/Users/cs376/안티그래비티/코웨이" && test "$(git log --oneline -6 | grep -cE 'C1:|HOTFIX20-A|P1:|HOTFIX19-A')" = "4" && cd customer-home && npm run harness && cd ../partners-recruiting && npm test && npm run build
attempt: 1
prior_failure:
  - none
open:
  - none
---

# INTEGRATE 2026-09-07 — main에 cherry-pick 4건

## 순서(이것만, 이 순서대로)
0. `cd C:/Users/cs376/안티그래비티/코웨이`, `git branch --show-current` == main, HEAD == `1038d8e` 확인(아니면 중단·보고). `git stash push -m artifacts -- _prod_batches/ARTIFACTS.json` (미커밋 ARTIFACTS 보관).
1. `git cherry-pick 83c3770` (HOTFIX19-A)
2. `git cherry-pick d18a6d7` (P1)
3. `git cherry-pick 24e4920` (HOTFIX20-A)
4. `git cherry-pick 5685eb3` (C1)
5. `git stash pop`. 충돌이 `_prod_batches/ARTIFACTS.json`에만 나면 **stash(작업 트리) 버전을 채택**(`git checkout --theirs` 또는 stash 내용으로 덮어쓰기)하고 `git add`. 그 외 파일 충돌은 해결하지 말고 `git cherry-pick --abort`·`git stash pop` 후 원인만 보고.
6. 커밋 `chore(integrate): 19-A·P1·20-A·C1 cherry-pick + ARTIFACTS 동기화` (ARTIFACTS만 변경이면).
7. verify 실행, 출력 원문을 REPORT.md에. `git log --oneline -7` 첨부.

## 규칙
코드·문서 수정 금지(충돌 해결 예외는 5번의 ARTIFACTS.json뿐). push·rebase·force·브랜치 생성 금지. 세컨드브레인 접근 금지. 대화형 명령 금지. cherry-pick 도중 다른 파일 충돌 시 즉시 abort.
