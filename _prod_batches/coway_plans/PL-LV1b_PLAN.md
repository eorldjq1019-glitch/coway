---
intent: PL-LV1b — PL-LV1(pllv1 레인 c83a0e7) 클로드 검수에서 owns 밖 시험 2건 실패. server/rbac.tier.test.ts 의 setAssignPause 시험이 옛 규칙을 기대 — ① `until: "2099-12-31"` 은 새 366일 한도로 BAD_REQUEST ② 해제(until null) 응답에 새 필드 `assignPauseFrom: null` 이 생겨 toEqual 불일치. 기능은 계약대로이고 시험만 새 규칙에 맞춘다(클로드가 setAssignPause 호출 시험을 owns 에 열거하지 않은 누락). **pllv1 레인 위에서 이어서.**
risk: low
owns:
  - customer-home/server/rbac.tier.test.ts
  - _prod_batches/REPORT_PL-LV1b.md
owns_source: 클로드 확인(pllv1 c83a0e7, `npx vitest run server/rbac.tier.test.ts`) — server/rbac.tier.test.ts:250 describe "AS1: setAssignPause tier gate & date validation", :256·:260·:263 `until: "2099-12-31"`(오류 "휴가 기간은 최대 366일까지 설정할 수 있습니다."), :269 과거 날짜 거부, :276 `until: null` 해제(AssertionError: expected { success: true, …(2) } to deeply equal { success: true, …(1) }).
verify: cd customer-home && npx vitest run server/rbac.tier.test.ts server/admin.assignPause.lv1.test.ts --testTimeout=30000 && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-LV1b — 권한 시험을 새 휴가 규칙에 맞춤

owns 밖 수정 금지(서버 코드 수정 금지 — 기능은 맞다), push 금지, 금고 접근 금지, BOM 금지. 커밋 1개 `fix(coway): PL-LV1b rbac 휴가 시험을 기간 규칙에 맞춤` + REPORT(verify 원문 끝 30줄). 하네스 포그라운드.

## 할 일
1. rbac.tier.test.ts AS1 의 `"2099-12-31"` 3곳을 **오늘(KST)+30일** 날짜로(시험 안에서 계산 — shared/kst.js 의 ymdKst 와 날짜 더하기, 고정 문자열 금지). 권한 단언(agent·manager FORBIDDEN, president 성공)은 그대로.
2. :276 해제 시험의 기대값에 `assignPauseFrom: null` 을 추가(나머지 그대로). 단언을 지우거나 약하게(toMatchObject 등) 바꾸지 마라.
