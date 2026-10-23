---
intent: PL-SJ2b — PL-SJ2-1 이 캠페인 '완료 전환'을 status closed 가 아니라 partnerApprovalStatus approved 로 세게 바꿨다(사장님 감사 결함 ①). owns 밖 시험 server/db/partnerAnalytics.scope.test.ts 가 옛 기준 기대값을 갖고 있어 하네스 vitest 게이트 실패. 기대값만 새 기준으로 고친다.
risk: low
owns:
  - customer-home/server/db/partnerAnalytics.scope.test.ts
  - _prod_batches/REPORT_PL-SJ2b.md
owns_source: 클로드 확인(c:/tmp/plsj2, HEAD 740b00f) — 시험 픽스처 :14 c1(camp1, approved, closed) :15 c2(camp1, approved, new) :16 c3(camp2, approved, closed) :17 c4(camp2, pending, new). 단독 실행 결과 (a)(b) 둘 다 "expected 2 to be 1" — :116 `expect(camp1?.completed).toBe(1)`, :146 `expect(camp1?.completed).toBe(1)`. camp1 은 승인 2건이라 새 기준 2 가 맞다. camp2 는 (a) 0(지점 격리)·(b) 1(c3 승인) 로 그대로 맞다.
verify: cd customer-home && npx vitest run server/db/partnerAnalytics.scope.test.ts server/partner.sj2.test.ts server/partner.analytics.test.ts --testTimeout=20000 && npx tsc --noEmit
attempt: 1
open:
  - none
---

# PL-SJ2b — 캠페인 승인 전환 시험 기대값 갱신

owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. 모든 명령 포그라운드. 한글은 파일 편집 도구로.

## 할 일
1. partnerAnalytics.scope.test.ts :116 과 :146 의 `expect(camp1?.completed).toBe(1)` 을 `toBe(2)` 로, 각 줄 위에 주석 `// 승인 전환 = partnerApprovalStatus approved (PL-SJ2-1) — camp1 승인 2건`. 다른 단언은 그대로(삭제 금지).
2. verify 실행. 커밋 `fix(coway): PL-SJ2b 캠페인 승인 전환 시험 기대값 새 기준으로` + REPORT(verify 원문 끝 20줄).
