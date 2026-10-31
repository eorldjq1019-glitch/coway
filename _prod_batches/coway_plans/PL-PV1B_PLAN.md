---
intent: PL-PV1B — PL-PV1(d4d808c, 레인 pv1) 2차. 클로드가 돌린 하네스 실패 3건 ① 비용 가드 check-unbounded-queries "partnerPortalTokens in db/retentionPartnerScope.ts" ② fs-classify 와 그 시험 scripts/db/classify-collections.test.mjs — statusHistory(하위) 가 새 파기 단계 때문에 단순→정석 분류로 바뀌었는데 collections.expected.json 미갱신.
risk: medium
owns:
  - customer-home/server/db/retentionPartnerScope.ts
  - customer-home/server/retentionPartnerScope.pv1.test.ts
  - customer-home/scripts/db/collections.expected.json
  - _prod_batches/REPORT_PL-PV1B.md
owns_source: 클로드 확인 — 하네스 출력 "비제한 쿼리 감지 (1건): partnerPortalTokens in db/retentionPartnerScope.ts", retentionPartnerScope.ts 의 limit 없는 조회 :39 partner_documents, :66-67 referralCodes 두 개, :87 partnerPortalTokens(:15 partnerSettlements 는 limit(1)). 페이지 순회 도우미 server/db/retentionScopeFields.ts:4 forEachPage(queryBuilder, fn, onDoc). classify 차이 — 새 결과 proper 에 statusHistory(하위) 추가·expected simple 에서 빠짐, collections.expected.json 키 total·properCount 74·simpleCount 46·proper·simple. ds-policy.json:866 statusHistory(하위) 항목은 이미 있다(수정 불필요).
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 2
prior_failure:
  - 새 조회에 limit·페이지 순회 없이 .get() 을 써서 비용 가드에 걸렸다 — 파기처럼 전건 처리는 forEachPage 로
  - 컬렉션 사용 방식을 바꾸고 collections.expected.json 분류 등록부를 갱신하지 않았다
open:
  - none
---

# PL-PV1B — 파트너 파기 조회 페이지 순회·분류 등록부

이 레인(pv1, HEAD d4d808c)에서 이어서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. **하네스·전체 npm test 를 돌리지 마라, 백그라운드 실행 금지, 운영 접속 금지.** 커밋 `fix(coway): PL-PV1B 파트너 파기 조회 페이지 순회·컬렉션 분류 등록부` + REPORT.

## 할 일
1. retentionPartnerScope.ts: limit 없는 조회 4곳(partner_documents, referralCodes partnerId·ownerConsultationId, partnerPortalTokens)을 `forEachPage(() => 쿼리, async (docs) => { … })` 로 바꿔라(retentionScopeFields.ts 에서 import, retentionScope.ts 의 사용법과 같게). 처리 규칙·카운트·오류 이름·정산 기록 분기(limit(1))는 그대로. referralCodes 두 조회가 같은 문서를 주면 한 번만 처리(기존 동작이 그렇다면 유지 — Set 으로 id 중복 제거).
2. retentionPartnerScope.pv1.test.ts 의 firestore 목이 forEachPage 의 orderBy·limit·startAfter 호출을 받도록 보강(목만, 단언 삭제·완화 금지). 페이지가 2쪽 이상일 때(예: partnerPortalTokens 101건) 전건 처리되는 단언 1개 추가 — 200줄을 넘으면 새 파일 retentionPartnerScope.pages.test.ts 로(owns 에 없으니 이 파일은 만들어도 된다고 허용한다).
3. collections.expected.json: "statusHistory(하위)" 를 simple 배열에서 빼서 proper 배열의 알파벳 정렬 위치에 넣고 properCount 75, simpleCount 45 (total 그대로). `node scripts/db/classify-collections.mjs --json` 결과와 proper·simple 이 완전히 같은지 확인.
4. 포그라운드 확인: `node scripts/check-unbounded-queries.mjs`(없으면 package.json 해당 스크립트) 통과, `npx vitest run scripts/db/classify-collections.test.mjs server/retentionPartnerScope.pv1.test.ts server/retentionScope.pv1.test.ts server/retentionScope.test.ts server/retentionScope.rt1.test.ts --testTimeout=20000`(새 pages 시험 파일 있으면 함께) 통과, `npx tsc --noEmit -p .` 통과 → owns 파일(+ 새 pages 시험)만 경로 지정 add → 커밋(빠뜨리지 마라) → REPORT.

## 하지 마라 / 해도 된다
- 하지 마라: 비용 가드·분류 스크립트·ds-policy 수정, 파기 규칙 변경, 시험 단언 삭제.
- 해도 된다: 조회를 forEachPage 로, 목 보강, 분류 등록부 한 항목 이동, 새 pages 시험 파일.
