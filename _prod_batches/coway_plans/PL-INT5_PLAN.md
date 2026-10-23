---
intent: PL-INT5 — PL-B3d1 이 본사 대사 CSV 행의 orderDate 가 대상 월 안이어야 한다는 검증을 추가해, 관리자 QA 시나리오 partnerSettlement.matchHq 가 400 으로 실패(배포 전 레인 133건 중 1건). 시나리오의 대상 월은 2026-01~08 무작위인데 행 날짜가 2026-09-01 고정이다. 행 날짜를 대상 월 안으로 맞춘다(검증은 그대로).
risk: low
owns:
  - customer-home/scripts/admin-qa/scenarios/destructive-partnerApi.mjs
  - _prod_batches/REPORT_PL-INT5.md
owns_source: 클로드 확인(main, 레인 dep1023f facts) — customer-home/scripts/admin-qa/scenarios/destructive-partnerApi.mjs:4 `const cYearMonth = \`2026-0${Math.floor(Math.random() * 8) + 1}\``, :186 `rows: [{ id: rowId, sellerCode: "HQ001", orderDate: "2026-09-01", settlementAmount: 200000 }]` / 서버 검증 customer-home/server/db/hqReconcile.ts(matchHqInputSchema: orderDate 앞 7자 == yearMonth).
verify: cd customer-home && node --check scripts/admin-qa/scenarios/destructive-partnerApi.mjs && npx vitest run scripts/admin-qa --testTimeout=20000
attempt: 1
open:
  - none
---

# PL-INT5 — 대사 QA 시나리오 날짜 정합

owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지. 시나리오를 실제로 실행하지 마라(레인은 클로드가 돌린다). 커밋 `fix(coway): PL-INT5 대사 QA 시나리오 행 날짜를 대상 월 안으로` 1개 + REPORT(verify 출력 원문).

## 할 일
1. :186 의 `orderDate: "2026-09-01"` 을 `orderDate: \`${cYearMonth}-01\`` 로. 다른 줄 변경 금지.
