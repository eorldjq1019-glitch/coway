---
intent: PL-B3d1 — 본사 대사(HQ CSV 매칭) 결함 정리. matchHq 가 대상 월과 무관하게 전체 추천 기록을 대조해 다른 달 기록이 '당사 전용'으로 쏟아지고, 대사 결과가 저장되지 않아 확정 근거가 남지 않으며, confirmHq 는 대사를 한 번도 안 한 달도 확정하고, 확정 감사 기록이 재호출 때 중복될 수 있다. (금액 비교 기준은 사장님 질문 대상 — 이 계약 범위 밖)
risk: medium
owns:
  - customer-home/server/routers/partnerSettlementRouter.ts
  - customer-home/server/db/hqSettlement.ts
  - customer-home/server/db/hqReconcile.ts
  - customer-home/server/hqReconcile.b3d1.test.ts
  - customer-home/server/hqSettlement.match.test.ts
  - customer-home/server/routers/partnerSettlementRouter.test.ts
  - customer-home/server/adminMutations.system.integration.test.ts
  - customer-home/server/auditCoverage.test.ts
  - customer-home/server/sec2.branchLeak.test.ts
  - customer-home/server/settlement.failclosed.test.ts
  - customer-home/server/payoutGuard.test.ts
  - customer-home/server/idm4b.test.ts
  - customer-home/server/piiSettleRefSat.test.ts
  - customer-home/server/formAbuse.test.ts
  - customer-home/docs/design/dual-store/public-writes.json
  - _prod_batches/REPORT_PL-B3d1.md
owns_source: 클로드 확인(서브 조사 + 원문, main 1a79c41 이후) — customer-home/server/routers/partnerSettlementRouter.ts(188줄):124-161 matchHq(presidentProcedure, 입력 yearMonth·rows ≤500): :137 saveHqSettlementRows(server/db/hqSettlement.ts:93-101 → hqSettlementRows/{ym}/rows), :138 `listReferralUsages()` **전체**(yearMonth 미필터), :145 ourRows.estimatedAmount = u.monthlyTotal, :150 matchHqSettlement(server/db/hqSettlement.ts:41-91, 판매인코드 + 접수일 ±3일), :152-158 감사(건수만), 결과는 응답으로만(저장 없음) / :163-174 confirmHq: confirmMonthRewards(server/db/rewardSettlement.ts:160-179 — 월 문서 closed 아니면 PRECONDITION_FAILED, 트랜잭션) 만 호출, 대사 검사 0, 감사는 createAuditLog(`confirm`·`close` 는 :5 auditOnce 멱등 사용), 응답에 snapshot 그대로(confirm 은 :70 accountNumber 제거) / 화면 client/src/components/admin/HqSettlementUpload.tsx:22 matchHq, confirmHq 호출 화면 없음 / 시험 열거 `grep -rln "partnerSettlementRouter\|matchHq\|confirmHq\|matchHqSettlement\|hqSettlement" server client/src scripts --include=*.test.*`(고객 상담 서랍 시험들은 intake.confirmHqTransferred 라 무관 — 수정 금지).
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-B3d1 — 본사 대사 결함 정리

## 공통 규칙
1. 재해석 금지. owns 밖 수정 금지. 미커밋 변경 원복 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. 화면 디자인 변경 금지.
2. **명령 실행**: 시작 전 기준선 하네스를 돌리지 마라. 모든 명령은 동기로 끝까지 기다린다. "기다리는 중"으로 끝내기 금지.
3. **실패하는 시험 먼저**(새 시험은 새 파일 `server/hqReconcile.b3d1.test.ts`). 200줄 규칙(partnerSettlementRouter.ts 188줄 — 대사 로직은 새 파일 server/db/hqReconcile.ts 로 빼고 라우터는 호출만).
4. 커밋은 항목별(`fix(coway): PL-B3d1-<번호> …`), 마지막 REPORT(verify 출력 원문 끝 30줄·항목별 판정).
5. 시험을 속이지 마라: 기존 expect 삭제 금지, SDK 메서드 존재 분기 금지.
6. 한글은 파일 편집 도구로 쓰고 셸로 쓰지 마라. 커밋 전 diff 에 `??` 깨짐이 없는지 확인.

## 할 일
0. **입력 검증(matchHq zod)**: rows `.min(1).max(500)`, sellerCode·id 는 `trim()` 후 1자 이상, orderDate 는 `YYYY-MM-DD` 이고 실제 달력 날짜(Date.UTC 왕복 — 2026-02-30 거부)이며 **앞 7자가 yearMonth 와 같아야**(전월·익월 행 거부), id 중복이면 BAD_REQUEST — 거부 시 rows 저장·대사 문서·감사 0. 시험: `rows: []` / sellerCode "  " / orderDate "2026-02-30" / id 중복 / yearMonth "2026-10" 에 orderDate "2026-09-30"·"2026-11-01" 각각 거부·쓰기 0.
   - **원본 행 월별 전체 교체**: saveHqSettlementRows(hqSettlement.ts:93-101)를 같은 달 기존 rows 를 모두 지우고 새 rows 로 바꾸는 방식으로(한 batch — 기존 삭제 + 새 set 합계가 500 을 넘으면 기존 삭제를 먼저 별도 batch 로 나누되 실패 시 오류 전파). 시험: 기존 2행 → 새 1행 업로드 후 listHqSettlementRows 결과 1행.
1. **대상 월만 대조**: matchHq 의 우리 쪽 기록을 `yearMonth` 의 KST 월로 한정 — 후보 기간은 shared/kstRange.ts(:11-18) 의 KST 경계로 **[월 시작 3일 전 00:00 KST, 다음 달 1일 + 3일 00:00 KST)**(예 10월: [9/28 00:00, 11/4 00:00) KST, 끝 미포함), 매칭 뒤 '당사 전용(onlyOurs)' 목록에는 **대상 월 [10/1 00:00, 11/1 00:00) KST 안의 것만** 남긴다. listReferralUsages 에 기간 인자가 없으면 hqReconcile.ts 에서 기간 조회를 새로 쓴다(createdAt 범위 where, 조회 오류는 삼키지 말고 전파) — 결과 문서는 기존 변환(fromFirestoreDoc 류, partnerReferrals.ts:105 가 하는 방식)으로 바꾸고 **customerName 은 `decryptLeadField(customerName, false)`** 로 복호화한다(`enc:v1…` 노출 금지). 필요한 색인이 firestore.indexes.json 에 없으면 REPORT 에 적고 색인 파일은 건드리지 마라.
   - 시험: 9월 30일 기록·10월 2일 HQ 행 → 10월 대사에서 매칭(경계 ±3일) / 9월 15일 기록 → 10월 대사의 onlyOurs 에 없음 / 10월 31일 기록·HQ 행 없음 → onlyOurs 에 있음 / 11월 2일 기록 → onlyOurs 에 없음 / 경계: 9/27 23:59:59 KST 기록은 후보 밖·9/28 00:00 KST 는 후보 안·11/3 23:59:59 KST 는 후보 안·11/4 00:00 KST 는 밖 / 암호화된 customerName(`enc:v1:` 목) → 결과에 복호화된 이름 / 조회 실패 목 → matchHq 실패·대사 문서 0.
2. **대사 결과 저장**: matchHq 가 끝나면 `hqReconciliations/{yearMonth}` 문서에 `{ yearMonth, ranAt, actorId, hqRowCount, matchedCount, onlyHqCount, onlyOursCount, unmappedCount }`(건수만 — 고객명·금액 목록 저장 금지)를 set(같은 달 재실행은 덮어쓴다 — 최신 대사가 기준). 감사 afterJson 은 지금처럼.
   - 시험: matchHq 후 문서 존재·건수 일치·고객명 필드 없음 / 재실행 → 최신 값.
3. **본사 확정 전제**: confirmHq 는 `hqReconciliations/{yearMonth}` 가 없으면 `TRPCError PRECONDITION_FAILED("이 달의 본사 대사를 먼저 실행하세요.")`, 쓰기·감사 0. 대사 결과의 불일치 건수(onlyHq·onlyOurs·unmapped)가 있어도 확정은 허용하되(정책은 사장님 결정 대기) 감사 afterJson 에 그 건수를 함께 남긴다. confirmHq 입력의 `idempotencyKey` 를 **필수**(`z.string().trim().min(1).max(128)`)로 하고, 확정 감사는 `auditOnce`(:5, confirm·close 와 같은 멱등 id 규칙 — 원문 확인, 키에서 id 를 만든다)로 바꿔 재호출 때 중복이 생기지 않게 — 확정은 됐는데 감사 쓰기가 실패한 경우 같은 키로 다시 호출하면 confirmMonthRewards 가 멱등 반환하고 감사가 1건 복구된다. 응답에서 snapshot 을 돌려줄 때 confirm(:70)과 같은 방식으로 accountNumber 를 제거한다.
   - 시험: 대사 없음 → PRECONDITION_FAILED·confirmMonthRewards 0회 / 대사 있음 + closed → 성공·감사 1건(불일치 건수 포함) / 같은 idempotencyKey 재호출 → 감사 여전히 1건 / idempotencyKey 없음 → 입력 거부 / 감사 쓰기 1회 실패 후 같은 키 재호출 → 감사 1건 / 응답 snapshot 에 accountNumber 없음 / 팀장 → FORBIDDEN(기존 단언 유지).
4. (뺐다 — 화면 문구 추가 없음. HqSettlementUpload.tsx 는 수정하지 마라.)
5. 마지막에 `node scripts/ds/scan-public-writes.mjs --write`(customer-home 에서) 재생성(재생성 전 파일이 정상 JSON 인지 확인).

## 하지 마라 / 해도 된다
- 하지 마라: 금액 비교·허용 오차 도입(사장님 결정 대기), 매칭 규칙(판매인코드·±3일) 변경, confirmMonthRewards·close·confirm 수정, 권한 변경, 색인 파일 수정, 새 화면.
- 해도 된다: 새 순수 함수 파일, 시험 목에 hqReconciliations 컬렉션 추가.
