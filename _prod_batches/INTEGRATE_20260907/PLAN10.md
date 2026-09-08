---
intent: 워크트리 cw-wt-p1의 합격 커밋 1f9de06(P4 — 파트너스 히어로 인앱 브라우저 방어: 100vh 폴백·visualViewport 재측정·스크롤 진행률 폴백·?diag=1 진단 오버레이)을 main(HEAD 5b8b628)에 cherry-pick. 코드 수정 없음
risk: low
owns:
  - _prod_batches/ARTIFACTS.json
  - _prod_batches/INTEGRATE_20260907/REPORT10.md
verify: cd "C:/Users/cs376/안티그래비티/코웨이" && git log --oneline -3 | grep -q "P4: 히어로 시퀀스" && cd partners-recruiting && npm run check && npm test -- --run && npm run build
attempt: 10
prior_failure:
  - ARTIFACTS를 theirs로 채택하면 main 항목이 사라진다. main 작업트리 버전을 기준으로 두고 P4 키만 덮어쓴다
open:
  - none
---
# INTEGRATE 10차 — P4

## 공통 규칙
재해석 금지. 코드 수정 금지(ARTIFACTS 병합만 예외). push·rebase·force·amend 금지. 세컨드브레인 접근 금지. 검증 포그라운드. REPORT는 명령 출력 원문.

## 순서
0. `cd "C:/Users/cs376/안티그래비티/코웨이"`. main·HEAD `5b8b628` 확인(다르면 중단·보고). `git stash push -m artifacts10 -- _prod_batches/ARTIFACTS.json`.
1. `git cherry-pick 1f9de06`. 충돌은 `_prod_batches/ARTIFACTS.json`만 허용(`--ours` 채택 후 `--continue`). 다른 파일 충돌 시 `--abort` 후 중단·보고.
2. `git stash pop`(충돌 시 stash 버전 채택). `git show 1f9de06:_prod_batches/ARTIFACTS.json`의 `P4` 키를 main ARTIFACTS에 **그대로** 덮어쓴다(값 수정 금지, 다른 키 유지, BOM 없이 indent 2). 확인 출력: 전체 키 개수와 `P4`·`C7`·`P3`·`E1` 존재 여부(4개 True). 커밋 `chore(integrate): ARTIFACTS 동기화(P4)`.
3. verify 실행. 출력 원문 + `git log --oneline -4` + `git status --short`를 `REPORT10.md`에.
