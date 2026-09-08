---
intent: 워크트리 cw-wt-p1의 합격 커밋 2개(P5 9acc461 파트너스 모바일 레이아웃 6건, P6 4c5a6f8 공개 화면 CSS 복구·법정 문서 라우트·데드링크·수수료 상수)와 그 앞의 플랜 등록 커밋을 main에 cherry-pick. 코드 수정 없음
risk: low
owns:
  - _prod_batches/ARTIFACTS.json
  - _prod_batches/INTEGRATE_20260907/REPORT11.md
verify: cd "C:/Users/cs376/안티그래비티/코웨이" && git log --oneline -6 | grep -q "P6: 공개 화면" && git log --oneline -6 | grep -q "P5: 파트너스 모바일" && cd partners-recruiting && npm run check && npm test -- --run && npm run build
attempt: 11
prior_failure:
  - ARTIFACTS를 theirs로 채택하면 main 항목이 사라진다. main 작업트리 버전을 기준으로 두고 P5·P6 키만 덮어쓴다
open:
  - none
---
# INTEGRATE 11차 — P5 + P6 (파트너스)

## 공통 규칙
재해석 금지. 코드 수정 금지(ARTIFACTS 병합만 예외). push·rebase·force·amend 금지. 세컨드브레인 접근 금지. 검증 포그라운드(백그라운드 대기 금지). REPORT는 명령 출력 원문.

## 선행 조건
`cd "C:/Users/cs376/안티그래비티/코웨이"`에서 `git branch --show-current`가 `main`이어야 한다. **작업 트리에 A3 배치의 미커밋 변경이 있을 수 있다 — 절대 원복하거나 stash 하지 말 것.** `_prod_batches/ARTIFACTS.json`만 stash 대상이다.

## 순서
1. `git stash push -m artifacts11 -- _prod_batches/ARTIFACTS.json`.
2. `git log --oneline -6` 로 cw-wt-p1의 커밋 해시를 확인한 뒤 `git cherry-pick 7769ec4 d6eb0e6` 는 **이미 통합됐으므로 하지 말 것**. 이번 대상은 `9acc461`(P5)와 `4c5a6f8`(P6), 그리고 그 사이의 플랜 등록 커밋이다. `git -C C:/tmp/cw-wt-p1 log --oneline -6`으로 실제 순서를 확인하고, main에 없는 커밋만 **오래된 것부터** cherry-pick 하라.
3. 충돌은 `_prod_batches/ARTIFACTS.json`만 허용(`--ours` 채택 후 `--continue`). 다른 파일 충돌 시 `git cherry-pick --abort` 후 중단·보고.
4. `git stash pop`. `git show 4c5a6f8:_prod_batches/ARTIFACTS.json`의 `P5`·`P6` 키를 main ARTIFACTS에 **그대로** 덮어쓴다(다른 키 유지, BOM 없이 indent 2). 확인 출력: 전체 키 개수와 `P5`·`P6`·`C9`·`A2`·`HOTFIX22` 존재 여부. 커밋 `chore(integrate): ARTIFACTS 동기화(P5, P6)`.
5. verify 실행. 출력 원문 + `git log --oneline -8` + `git status --short`를 `REPORT11.md`에.

## 금지·허용
- 소스 파일 수정 금지. 충돌 마커 해결과 ARTIFACTS 병합만 허용.
- A3의 미커밋 변경을 커밋하지 말 것(별도 배치가 처리한다).
- 워크트리(C:/tmp/**) 수정 금지.
