---
intent: HOTFIX2 커밋(56a4291)의 cronRoutes.ts가 미커밋 파일 server/db/dailyAggregation.ts를 import해 클린 체크아웃 빌드가 깨진다 — 그 파일과 테스트만 추가 커밋한다
risk: low
owns:
  - customer-home/server/db/dailyAggregation.ts
  - customer-home/server/dailyAggregation.test.ts
  - _prod_batches/HOTFIX2-VERCEL-CRON/**
verify: cd customer-home && npm run check && npx vitest run server/dailyAggregation.test.ts server/cronRoutes.test.ts
attempt: 1
prior_failure:
  - HOTFIX2에서 경로 한정 커밋을 하면서 cronRoutes.ts가 새로 import한 dailyAggregation.ts를 함께 커밋하지 않았다(작업 트리에서는 통과, 클린 체크아웃에서는 tsc 실패)
open:
  - none
---

# HOTFIX2B — 누락 파일 추가 커밋 (2026-09-05)

## 할 일
1. 코드 수정 없음. `git add -- customer-home/server/db/dailyAggregation.ts customer-home/server/dailyAggregation.test.ts` 후 커밋 메시지 `HOTFIX2B: cronRoutes가 import하는 dailyAggregation 누락 커밋`.
2. 다른 미커밋 파일(M48)은 그대로 둔다. 되돌리기 금지. **push 금지.**
3. `_prod_batches/HOTFIX2-VERCEL-CRON/REPORT.md` 하단에 이 커밋 해시와 verify 출력 원문을 덧붙인다(같이 커밋해도 된다).
