---
intent: PL-INT6 — 운영 색인 배포가 409(이미 있는 색인)로 중간에 멈췄다. 원인은 firestore.indexes.json 에 dsInbox `status ASC + receivedAt ASC` 색인이 두 번 들어 있어서(배열 74번째·78번째) 두 번째 생성 요청이 409 가 난 것. 그 뒤의 dsInbox 3필드 색인 2개(status+nextAttemptAt+receivedAt, status+leaseUntil+receivedAt)가 운영에 아직 없다. 중복 1건을 지우고, 같은 일이 다시 생기지 않게 색인 게이트에 중복 검사를 더한다.
risk: low
owns:
  - firestore.indexes.json
  - customer-home/scripts/harness/check-indexes.mjs
  - customer-home/scripts/harness/check-indexes.dup.test.mjs
  - _prod_batches/REPORT_PL-INT6.md
owns_source: 클로드 확인(main 1f00ee0) — firestore.indexes.json:1175-1189 두 번째 dsInbox {status ASCENDING, receivedAt ASCENDING} 항목(첫 번째는 :1115 부근, 배열 index 74) / 운영 대조(`firebase.cmd firestore:indexes --project coway-2026`) 결과 파일 81개 중 운영에 없는 것 2개(위 3필드 dsInbox) / customer-home/scripts/harness/check-indexes.mjs(185줄): :15 loadDefinedIndexes, :118 checkIndexes, :152 checkIndexesGate — 기존 시험 check-indexes.test.mjs(68줄).
verify: cd customer-home && node --check scripts/harness/check-indexes.mjs && npx vitest run scripts/harness/check-indexes.test.mjs scripts/harness/check-indexes.dup.test.mjs --testTimeout=20000 && node -e "const j=require('../firestore.indexes.json');const k=i=>i.collectionGroup+'|'+(i.queryScope||'')+'|'+JSON.stringify(i.fields);const s=new Set(j.indexes.map(k));if(s.size!==j.indexes.length)process.exit(1);console.log('indexes',j.indexes.length,'unique',s.size)"
attempt: 1
open:
  - none
---

# PL-INT6 — 색인 중복 제거 + 중복 검사 게이트

owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지, firebase 배포 금지(배포는 클로드가 따로 맡긴다). 커밋 항목별 `fix(coway): PL-INT6-<번호> …` + REPORT(verify 출력 원문).

## 할 일
1. **실패하는 시험 먼저** `check-indexes.dup.test.mjs`: 임시 폴더에 같은 collectionGroup·queryScope·fields 항목이 두 번 든 indexes 파일을 만들고, check-indexes.mjs 에서 새로 export 하는 `findDuplicateIndexes(indexes)` 가 그 1건을 돌려준다 / 중복 없는 파일 → 빈 배열 / fields 순서가 다르면 다른 색인(중복 아님) / queryScope 만 다르면 중복 아님.
2. check-indexes.mjs 에 `findDuplicateIndexes` 추가(키 = collectionGroup + queryScope + fields 배열 JSON 그대로), `checkIndexes`(또는 `checkIndexesGate`)가 중복이 1건 이상이면 실패하고 중복 항목을 출력하게 한다. 기존 판정·출력은 그대로.
3. firestore.indexes.json 에서 **두 번째** dsInbox {status ASCENDING, receivedAt ASCENDING} 항목(:1175-1189) 하나만 삭제. 다른 항목 순서·내용·들여쓰기 그대로.
