---
intent: PL-RP1b — PL-RP1(plrp1 3a4e4e3) 클로드 검수에서 하네스 check-admin-help 게이트 실패. 게이트 스크립트가 메뉴 경로 수를 24로 고정해 두어(새 '직급별 메뉴 권한' 메뉴로 25개) "메뉴 경로 추출 실패: 25개" 로 멈춘다. 스크립트의 고정 개수를 25로 맞춘다. **plrp1 레인 위에서 이어서.**
risk: low
owns:
  - customer-home/scripts/check-admin-help.mjs
  - _prod_batches/REPORT_PL-RP1b.md
owns_source: 클로드 확인(plrp1 3a4e4e3) — customer-home/scripts/check-admin-help.mjs:22 `if (uniqueRoutes.length !== 24) throw new Error(\`메뉴 경로 추출 실패: ${uniqueRoutes.length}개\`);` / 시험 scripts/check-admin-help.test.mjs:175 는 이미 `toHaveLength(25)` 로 갱신됨 / `node scripts/check-admin-help.mjs` → "게이트 실행 실패: 메뉴 경로 추출 실패: 25개".
verify: cd customer-home && node scripts/check-admin-help.mjs && npx vitest run scripts/check-admin-help.test.mjs --testTimeout=30000 && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-RP1b — 도움말 게이트 메뉴 수 25

owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지. 커밋 1개 `fix(coway): PL-RP1b 도움말 게이트 메뉴 경로 수 25` + REPORT(verify 원문 끝 30줄). 하네스 포그라운드.

## 할 일
1. check-admin-help.mjs:22 의 `24` 를 `25` 로. 그 밖의 줄은 바꾸지 마라(검사를 느슨하게 — 예 `>=` — 바꾸지 마라).
2. `node scripts/check-admin-help.mjs` 가 PASS 인지, 실패면 새로 낡은 도움말 항목을 원문 그대로 REPORT 에 적고 멈춘다(도움말 파일은 owns 밖).
