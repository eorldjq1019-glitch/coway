---
intent: 4차 실패 원인 = P2-IMG-FIX2(5b5d54f)가 P2-IMG-FIX(75cd7a6) 위에 있는데 75cd7a6를 빼고 cherry-pick했다. 이번엔 75cd7a6 → 5b5d54f → fa50c04 순서
risk: medium
owns:
  - customer-home/client/src/locales/*.json
  - _prod_batches/ARTIFACTS.json
  - _prod_batches/INTEGRATE_20260907/REPORT5.md
verify: cd "C:/Users/cs376/안티그래비티/코웨이" && git log --oneline -5 | grep -q "C4-B" && git log --oneline -5 | grep -q "P2-IMG-FIX2" && git log --oneline -5 | grep -q "P2-IMG-FIX:" && node customer-home/scripts/check-i18n.mjs && cd customer-home && npm run harness
attempt: 5
prior_failure:
  - 4차: 선행 커밋(75cd7a6) 누락으로 partners WalletArt·WalletCard 충돌 → abort(규칙대로). 이번엔 선행 커밋 포함
open:
  - none
---
# INTEGRATE 5차
0. main·HEAD `25eefb7` 확인, cherry-pick 진행 중 상태가 없어야 함(`git status`에 CHERRY_PICK_HEAD 없음; 있으면 `git cherry-pick --abort`). ARTIFACTS 변경 있으면 stash.
1. `git cherry-pick 75cd7a6` → 2. `git cherry-pick 5b5d54f` → 3. `git cherry-pick fa50c04`. 충돌이 로케일 JSON·ARTIFACTS뿐이면 합집합·theirs로 continue, 그 외는 abort·보고.
4. stash pop(있으면), ARTIFACTS 충돌 시 stash 버전, 커밋 `chore(integrate): ARTIFACTS 동기화(FIX·FIX2·C4-B)`.
5. verify, 출력 원문과 `git log --oneline -7`을 REPORT5.md에.
규칙: 코드 수정 금지(마커 해결 예외). push·rebase·force 금지. 세컨드브레인 접근 금지. 검증 포그라운드.
