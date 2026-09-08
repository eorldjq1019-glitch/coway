---
intent: 워크트리 합격 커밋 4개를 main(HEAD 7f6b761 E1-FIX)에 cherry-pick — cw-wt17a의 99e303b(C7 플랜·명세) → 2effdf8(C7 본체: 실사 뷰 16종 앵커, 확대 선래스터, 라인업 시트 잘림, 마우스 드래그 스와이프), cw-wt-p1의 7769ec4(P3 플랜·명세) → d6eb0e6(P3 헤더 로고 최상단). 코드 수정 없음
risk: low
owns:
  - _prod_batches/ARTIFACTS.json
  - _prod_batches/INTEGRATE_20260907/REPORT9.md
verify: cd "C:/Users/cs376/안티그래비티/코웨이" && git log --oneline -5 | grep -q "C7: 실사 뷰" && git log --oneline -5 | grep -q "P3: 헤더" && cd customer-home && npm run check && npx vitest run && npm run build && npm run harness
attempt: 9
prior_failure:
  - 6차에서 ARTIFACTS를 theirs로 채택해 main 항목이 사라졌다. ARTIFACTS는 main 작업트리 버전을 기준으로 두고, 워크트리 커밋의 C7·P3 두 키만 덮어쓴다
open:
  - none
---
# INTEGRATE 9차 — C7 + P3

## 공통 규칙
재해석 금지. 코드 수정 금지(아래 ARTIFACTS 병합만 예외). push·rebase·force·amend 금지. 세컨드브레인 접근 금지. 검증 포그라운드. REPORT는 명령 출력 원문.

## 순서
0. `cd "C:/Users/cs376/안티그래비티/코웨이"`. `git branch --show-current`=main, `git rev-parse --short HEAD`=7f6b761 확인(다르면 중단·보고). `git stash push -m artifacts9 -- _prod_batches/ARTIFACTS.json`. 다른 미커밋 변경은 그대로 둔다.
1. `git cherry-pick 99e303b 2effdf8 7769ec4 d6eb0e6` (순서 고정). 충돌은 **`_prod_batches/ARTIFACTS.json`만 허용** — `git checkout --ours -- _prod_batches/ARTIFACTS.json && git add _prod_batches/ARTIFACTS.json && git cherry-pick --continue`. 다른 파일이 충돌하면 `git cherry-pick --abort` 후 중단·보고.
2. `git stash pop`(충돌 시 stash 버전 채택). 그 다음 `git show 2effdf8:_prod_batches/ARTIFACTS.json`의 `C7` 키와 `git show d6eb0e6:_prod_batches/ARTIFACTS.json`의 `P3` 키를 main의 `_prod_batches/ARTIFACTS.json`에 덮어쓴다(다른 키는 손대지 않음, BOM 없이 indent 2). 확인 출력: 전체 키 개수와 `C7`·`P3`·`E1`·`C6-C`·`HOTFIX21` 존재 여부(5개 전부 True여야 한다). 커밋 `chore(integrate): ARTIFACTS 동기화(C7, P3)`.
3. verify 실행. 출력 원문 + `git log --oneline -7` + `git status --short`를 `REPORT9.md`에.
4. 추가로 파트너스도 검증: `cd partners-recruiting && npm run check && npm test -- --run && npm run build` 출력 원문을 REPORT9.md에 이어서.

## 금지·허용
- 소스 파일 수정 금지. 충돌 마커 해결과 위 ARTIFACTS 병합은 허용.
- 워크트리(C:/tmp/**)는 건드리지 말 것.
