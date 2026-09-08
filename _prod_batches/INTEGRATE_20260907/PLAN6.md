---
intent: 워크트리 합격 커밋 3개(C4-D 5a45b11, C5 ca43969, C5-B 5c8e0c9)를 main(HEAD dd91147 C4-C)에 cherry-pick. C4-C와 C4-D가 같은 파일(`ShowroomRealsceneView.tsx`)을 고쳐 충돌이 예상됨 — 이 파일만 **양쪽 변경을 모두 살리는** 수동 해결 허용
risk: medium
owns:
  - customer-home/client/src/components/home/1an/ShowroomRealsceneView.tsx
  - customer-home/client/src/locales/*.json
  - _prod_batches/ARTIFACTS.json
  - _prod_batches/INTEGRATE_20260907/REPORT6.md
verify: cd "C:/Users/cs376/안티그래비티/코웨이" && git log --oneline -5 | grep -q "C5-B" && git log --oneline -5 | grep -q "C4-D" && cd customer-home && npx vitest run && npm run check && npm run build && npm run harness && python ../_prod_batches/C4-C/check_uniform.py
attempt: 6
prior_failure:
  - 4차: 선행 커밋 누락으로 abort. 이번 3개는 각각 6629c5a 기반(C5-B는 C5 기반)이라 순서 C4-D → C5 → C5-B
open:
  - none
---
# INTEGRATE 6차
0. main·HEAD `dd91147`, 진행 중 cherry-pick 없음 확인. ARTIFACTS 변경 있으면 stash. `sceneAssets.generated.json` 변경은 checkout으로 버림.
1. `git cherry-pick 5a45b11`(C4-D). 충돌: 로케일 JSON → 합집합, ARTIFACTS → theirs, **`ShowroomRealsceneView.tsx` → C4-C의 `getUniformScale` 스케일 로직과 C4-D의 variants/색상 칩 로직을 모두 유지**하도록 수동 병합(둘 중 하나를 버리면 실패). 그 외 파일 충돌은 abort·보고.
2. `git cherry-pick ca43969`(C5) → 3. `git cherry-pick 5c8e0c9`(C5-B). 같은 규칙(로케일·ARTIFACTS만 자동, 나머지 abort).
4. stash pop, ARTIFACTS 충돌 시 stash 버전, 커밋 `chore(integrate): ARTIFACTS 동기화(C4-D·C5·C5-B)`.
5. verify(C4-C 균일 크기 게이트 포함 — 병합이 스케일 로직을 깨지 않았는지) 실행, 출력 원문 + `git log --oneline -7` + 병합한 `ShowroomRealsceneView.tsx` diff 요약을 REPORT6.md에.
규칙: 코드 수정은 1번 파일 충돌 해결에 한함. push·rebase·force 금지. 세컨드브레인 접근 금지. 검증 포그라운드.
