---
intent: PL-SJF3 — 세컨드잡 마무리(사장님 10-29 "ㄱ"). 본사 대사 확정(confirmHq)이 대사만 실행돼 있으면 본사에만 있는 건·우리에만 있는 건이 남아 있어도 경고 없이 확정된다. 미일치 건이 있으면 확정 화면에 건수를 보이고, 사람이 "확인했다"를 명시해야만 확정되게 한다. 정산 라우터의 yearMonth 형식 검증도 넣는다. (금액 대조는 이번 범위 밖 — 본사 settlementAmount 와 우리 estimatedAmount(=고객 월 렌탈료 monthlyTotal, hqReconcile.ts:114)는 서로 다른 값이라 비교 기준부터 사장님 정의가 필요하다.)
risk: medium
owns:
  - customer-home/server/routers/partnerSettlementRouter.ts
  - customer-home/server/db/hqReconcile.ts
  - customer-home/client/src/components/admin/HqConfirmButton.tsx
  - customer-home/server/routers/sjf3.confirmHqAck.test.ts
  - customer-home/client/src/components/admin/sjf3.hqConfirmAck.test.tsx
  - customer-home/server/hqReconcile.b3d1.test.ts
  - customer-home/client/src/components/admin/HqSettlementUpload.pr1.test.tsx
  - _prod_batches/REPORT_PL-SJF3.md
owns_source: 클로드 확인(main 60c23e9) — partnerSettlementRouter.ts(183줄) yearMonth 가 `z.string()` 인 곳 :22·:38·:48·:60·:76, confirmHq :136-150(대사 문서 존재만 검사 → confirmMonthRewards). 입력 스키마 confirmHqInputSchema 는 hqReconcile.ts:56-59(`yearMonth` 정규식 `^\d{4}-(0[1-9]|1[0-2])$` 이미 :29·:57 에 있음). 대사 문서 hqReconciliations/{ym} 저장 :135-144(matchedCount·onlyHqCount·onlyOursCount·unmappedCount). 확정 버튼 HqConfirmButton.tsx(65줄). 대사 화면 HqSettlementUpload.tsx 는 owns 밖(189줄, 바꾸지 마라). confirmHq 를 부르는 곳은 연동 시험 server/adminMutations.system.integration.test.ts:27-68 하나(대사 문서 미일치 0 → ack 없이 성공해야 함, admin-qa 시나리오는 matchHq 만 부른다) — 입력 새 필드는 **선택(optional)** 으로만 추가해 그 시험이 그대로 통과해야 한다(수정 금지).
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 2
prior_failure:
  - 1차는 구현·새 시험(6/6)까지 했지만 하네스 62/63 으로 커밋하지 못했다 — 계약이 confirmHq·HqConfirmButton 을 쓰는 기존 시험 2개를 owns 에 넣지 않았다(클로드 실수): server/hqReconcile.b3d1.test.ts:175-192(미일치 있는 대사 픽스처로 ack 없이 확정 → 새 PRECONDITION_FAILED), client/src/components/admin/HqSettlementUpload.pr1.test.tsx:14-31(trpc 목에 새 query partnerSettlement.hqReconciliation.useQuery 없음 → useQuery undefined)
open:
  - none
---

# PL-SJF3 — 본사 대사 미일치 확인 후 확정 + yearMonth 검증

## 2차 이어서 하기 (먼저 읽어라)
작업 트리에 1차 변경(partnerSettlementRouter.ts·hqReconcile.ts·HqConfirmButton.tsx·새 시험 2개·REPORT)이 미커밋으로 있다. 되돌리지 말고 이어서 한다. 클로드가 단독 재실행으로 확인한 실패는 아래 2파일 5개뿐이다.
1. `server/hqReconcile.b3d1.test.ts` :180·:185 의 확정 호출(미일치가 있는 대사 픽스처)에 `acknowledgeMismatch: true` 를 넣는다. :177(대사 없음 → "이 달의 본사 대사를 먼저 실행하세요.")·:192(AUDIT_FAIL) 단언은 그대로. **expect 를 지우거나 약하게 바꾸지 마라.** 그리고 같은 describe 에 시험 1개 추가: 같은 픽스처에서 ack 없이 확정 → "일치하지 않습니다" 오류, 정산 상태 그대로.
2. `client/src/components/admin/HqSettlementUpload.pr1.test.tsx` :14-31 trpc 목의 partnerSettlement 에 `hqReconciliation: { useQuery: () => ({ data: { onlyHqCount: 0, onlyOursCount: 0 }, isLoading: false }) }` 를 더한다(미일치 0 → 체크박스 없이 기존 4개 시험 그대로 통과). 기존 단언 수정 금지.
3. 두 파일 단독 vitest 통과 → verify 포그라운드 exit 0 → 1차 변경과 함께 커밋 하나. REPORT 에 2차 절(바꾼 줄, 두 파일 expect 개수 전·후, verify 끝 30줄) 추가.

이 레인에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지, 모든 명령 포그라운드. 한글은 파일 편집 도구로 쓴다(셸 리다이렉트 금지). 커밋 `fix(coway): PL-SJF3 본사 대사 미일치 건 확인 후 확정·정산 yearMonth 형식 검증` + REPORT.

## 할 일 (순서대로)
1. 시험 먼저(실패 확인):
   - `server/routers/sjf3.confirmHqAck.test.ts`: firestore 목(기존 partnerSettlementRouter 시험의 목 방식을 따른다). (a) 대사 문서 onlyHqCount=0·onlyOursCount=0 → ack 없이 확정 성공 (b) onlyHqCount=2 → ack 없으면 `PRECONDITION_FAILED`, 메시지에 "본사에만 2건" 포함, **confirmMonthRewards 호출 0회** (c) 같은 문서 + `acknowledgeMismatch: true` → 확정 성공, 감사 afterJson 에 `acknowledgedMismatch: { onlyHq: 2, onlyOurs: 0 }` (d) yearMonth `"2026-13"`·`"202610"`·`""` → board·confirm·close 각각 BAD_REQUEST.
   - `client/src/components/admin/sjf3.hqConfirmAck.test.tsx`: 미일치가 있는 대사 요약을 받으면 확정 버튼 옆에 "본사에만 N건 · 우리에만 M건" 문구와 체크박스 "미일치 건을 확인했습니다" 가 보이고, 체크 전에는 확정 버튼이 disabled. 미일치 0 이면 체크박스 없음.
2. `partnerSettlementRouter.ts`: 파일 위에 `const YM = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);` 한 줄, :22·:38·:48·:60·:76 의 `yearMonth: z.string()` → `yearMonth: YM`. confirmHq: 대사 문서의 onlyHqCount·onlyOursCount 합이 0 보다 크고 `input.acknowledgeMismatch !== true` 면 확정 전에 `PRECONDITION_FAILED`("본사에만 {a}건, 우리에만 {b}건이 일치하지 않습니다. 확인 후 다시 확정하세요."). 감사 afterJson 에 acknowledgedMismatch 추가. 대사 요약을 화면이 읽을 수 있게 기존 조회가 없으면 `hqReconciliation: presidentProcedure.input(z.object({ yearMonth: YM })).query(...)` 를 `getHqReconciliation`(hqReconcile.ts:164) 로 추가. **200줄 넘지 마라**(넘으면 YM 만 남기고 새 프로시저는 hqReconcile 쪽 함수 재사용으로 한 줄).
3. `hqReconcile.ts` confirmHqInputSchema 에 `acknowledgeMismatch: z.boolean().optional()` 만 추가.
4. `HqConfirmButton.tsx`: 대사 요약을 읽어(새 query) 미일치 문구·체크박스, 체크해야 버튼 활성, 확정 호출에 `acknowledgeMismatch: checked` 를 넘긴다. 글자는 375px 에서 줄바꿈되게(고정 폭 금지).
5. 새 query 가 관리자 화면 호출이면 shared/menuProcedureMap.ts 드리프트 시험이 요구하는 곳을 확인하라 — 대표 전용(presidentProcedure)은 지도에 넣지 않는 규칙(RP2)이라 보통 추가가 필요 없다. 시험이 실패하면 멈추고 보고(owns 밖).
6. 단일 vitest(두 새 시험 + 기존 partnerSettlementRouter·HqConfirmButton 관련 시험) → verify 포그라운드 exit 0 → 커밋. REPORT 에 바꾼 줄, 시험 결과, verify 끝 30줄.

## 하지 마라 / 해도 된다
- 하지 마라: 금액 비교 로직 추가, HqSettlementUpload.tsx·hqSettlement.ts 수정, confirmMonthRewards 수정, admin-qa 시나리오 수정, `typeof x === "function"` 목 맞춤 분기, 기존 시험 단언 삭제.
- 해도 된다: 새 query 1개, 입력 선택 필드 1개, 시험 파일 2개.
