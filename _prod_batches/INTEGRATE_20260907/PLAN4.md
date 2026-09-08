---
intent: 워크트리 검수 합격 커밋 2개(P2-IMG-FIX2 5b5d54f, C4-B fa50c04)를 main(HEAD 25eefb7 C4-A2)에 cherry-pick. 코드 수정 없음
risk: medium
owns:
  - customer-home/client/src/locales/*.json
  - _prod_batches/ARTIFACTS.json
  - _prod_batches/INTEGRATE_20260907/REPORT4.md
verify: cd "C:/Users/cs376/안티그래비티/코웨이" && git log --oneline -3 | grep -q "C4-B" && git log --oneline -3 | grep -q "P2-IMG-FIX2" && node customer-home/scripts/check-i18n.mjs && cd customer-home && npm run harness
attempt: 4
prior_failure:
  - 2차·3차: 로케일 JSON 충돌은 합집합, ARTIFACTS는 theirs — 같은 규칙
open:
  - none
---
# INTEGRATE 4차 — FIX2 + C4-B cherry-pick
0. main·HEAD `25eefb7` 확인. `git stash push -m artifacts4 -- _prod_batches/ARTIFACTS.json`(변경 있을 때만). `sceneAssets.generated.json`이 수정돼 있으면 `git checkout -- customer-home/shared/sceneAssets.generated.json`.
1. `git cherry-pick 5b5d54f` (P2-IMG-FIX2, partners만) → 2. `git cherry-pick fa50c04` (C4-B, customer-home). 충돌이 `customer-home/client/src/locales/*.json`·`_prod_batches/ARTIFACTS.json`뿐이면 로케일 합집합·ARTIFACTS theirs, `git add`, `GIT_EDITOR=true git cherry-pick --continue`. 그 외 충돌은 abort·보고.
3. stash가 있으면 pop, ARTIFACTS 충돌 시 stash 버전, 커밋 `chore(integrate): ARTIFACTS 동기화(FIX2·C4-B)`.
4. verify 실행, 출력 원문과 `git log --oneline -6`을 REPORT4.md에.
규칙: 코드 수정 금지(충돌 마커 해결 예외). push·rebase·force 금지. 세컨드브레인 접근 금지. 대화형 명령 금지. 검증 포그라운드.
