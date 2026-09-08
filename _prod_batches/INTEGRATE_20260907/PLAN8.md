---
intent: 워크트리(C:/tmp/cw-wt-p1) 합격 커밋 3개 — P2(9bd2717) → P2-FIX 플랜(1c1e80e) → P2-FIX(d6ed97d) — 를 main(HEAD 599b1b0 C6-C)에 순서대로 cherry-pick. 파트너스 히어로 카드 동선(보드 하단→슬롯 연속). 코드 수정 없음
risk: low
owns:
  - _prod_batches/ARTIFACTS.json
  - _prod_batches/INTEGRATE_20260907/REPORT8.md
verify: cd "C:/Users/cs376/안티그래비티/코웨이" && git log --oneline -4 | grep -q "P2-FIX: 카드 동선" && git log --oneline -4 | grep -q "P2: 히어로" && cd partners-recruiting && npm run check && npm test -- --run && npm run build
attempt: 8
prior_failure:
  - 6차에서 ARTIFACTS를 theirs로 채택해 main 항목이 사라졌다. ARTIFACTS는 main 작업트리 버전을 기준으로 두고, 워크트리 커밋의 P2·P2-FIX 두 키만 추가한다
open:
  - none
---
# INTEGRATE 8차 — P2 + P2-FIX (파트너스)
0. `cd C:/Users/cs376/안티그래비티/코웨이`, `git branch --show-current`=main, `git rev-parse --short HEAD`=599b1b0 확인(아니면 중단·보고). `git stash push -m artifacts8 -- _prod_batches/ARTIFACTS.json`. `git checkout -- customer-home/shared/sceneAssets.generated.json _prod_batches/C6-C/agy_stdout.txt`.
1. `git cherry-pick 9bd2717 1c1e80e d6ed97d` (순서 고정). 충돌은 **`_prod_batches/ARTIFACTS.json`만 허용**: `git checkout --ours -- _prod_batches/ARTIFACTS.json && git add _prod_batches/ARTIFACTS.json && git cherry-pick --continue`. 다른 파일 충돌 시 `git cherry-pick --abort` 후 보고.
2. `git stash pop`(충돌 시 stash 버전 채택). 그 다음 P2·P2-FIX 두 키를 `git show d6ed97d:_prod_batches/ARTIFACTS.json`에서 읽어 main의 ARTIFACTS.json에 **추가**(다른 키는 손대지 않음, UTF-8 BOM 없이 indent 2 저장). 파이썬 한 줄로 해도 된다.
   확인 출력: 키 개수, `P2`·`P2-FIX`·`C6-C`·`HOTFIX21` 존재 여부 → 4개 전부 True여야 한다. 커밋 `chore(integrate): ARTIFACTS 동기화(P2, P2-FIX)`.
3. verify 실행, 출력 원문 + `git log --oneline -6` + `git status --short`를 REPORT8.md에.
규칙: 코드 수정 금지(위 ARTIFACTS 병합 예외). push·rebase·force·amend 금지. 세컨드브레인 접근 금지. 검증 포그라운드.
