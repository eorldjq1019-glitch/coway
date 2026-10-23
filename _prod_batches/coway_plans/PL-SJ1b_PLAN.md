---
intent: PL-SJ1b — PL-SJ1-3 의 지원자 내보내기 조회에서, source 없는 옛 지원자를 찾는 두 번째 조회가 `collection(CONSULTATIONS).limit(1001)` 로 순서 없이(문서 ID 순) 1001건만 읽는다. 예전 동작(최신 1001건에서 걸러냄)보다 나빠져 최근 옛 형식 지원자가 빠질 수 있다. 최신순으로 바꾼다.
risk: low
owns:
  - customer-home/server/routers/consultationsExport.ts
  - customer-home/server/consultationsExport.sj1.test.ts
  - _prod_batches/REPORT_PL-SJ1b.md
owns_source: 클로드 확인(c:/tmp/plsj1, HEAD 03b4f84) — server/routers/consultationsExport.ts:30-41 fetchPartnerDocs, :33 `firestore.collection(CONSULTATIONS).limit(1001).get()`(orderBy 없음). 같은 파일 :23 fetchConsultations 는 `q.orderBy("createdAt", "desc").limit(1001)` 로 이미 같은 형태를 쓴다(목이 orderBy 지원).
verify: cd customer-home && npx vitest run server/consultationsExport.sj1.test.ts server/consultationsExport.test.ts server/consultationsExport.bk1.test.ts --testTimeout=20000 && npx tsc --noEmit
attempt: 1
open:
  - none
---

# PL-SJ1b — 옛 형식 지원자 조회를 최신순으로

owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. 모든 명령 포그라운드. 한글은 파일 편집 도구로. 200줄 규칙.

## 할 일
1. **실패하는 시험 먼저**: consultationsExport.sj1.test.ts 에 시험 1건 — 목에서 두 번째 조회(전체 컬렉션)에 `orderBy("createdAt","desc")` 가 걸렸는지 단언(목이 호출 기록을 남기지 않으면 orderBy 호출을 기록하는 목으로 확장). 지금 코드에서 실패해야 한다.
2. consultationsExport.ts:33 을 `firestore.collection(CONSULTATIONS).orderBy("createdAt", "desc").limit(1001).get()` 으로. 첫 조회(source in)는 색인 문제를 피하려고 그대로 둔다.
3. verify 실행. 커밋 `fix(coway): PL-SJ1b 옛 형식 지원자 조회 최신순` + REPORT(verify 원문 끝 20줄).

## 하지 마라
- 고객(source 없음) 내보내기 경로 변경, 헤더 변경, Firestore 색인 추가, 기존 단언 삭제.
