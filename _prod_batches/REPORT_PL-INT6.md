# REPORT PL-INT6

1. 수정 파일(owns 대조):
   - firestore.indexes.json (owns 포함, dsInbox {status, receivedAt} 중복 항목 삭제: 총 80개 유일 인덱스 유지)
   - customer-home/scripts/harness/check-indexes.mjs (owns 포함, findDuplicateIndexes 함수 추가 및 checkIndexes 게이트 중복 검증 연동, 197줄 유지)
   - customer-home/scripts/harness/check-indexes.dup.test.mjs (owns 포함, 중복 색인 검출 단위 시험 5건 신규 작성)
   - _prod_batches/REPORT_PL-INT6.md (owns 포함, 생성)

2. verify 실제 출력 및 exit code (exit 0):

- `npx tsc --noEmit -p .` (customer-home, exit code 0):
```
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.
```

- vitest (바뀐·새 시험 파일, exit code 0):
```
$ cd customer-home && npx vitest run scripts/harness/check-indexes.test.mjs scripts/harness/check-indexes.dup.test.mjs --testTimeout=20000

 RUN  v4.1.11 C:/tmp/plint6/customer-home

 Test Files  2 passed (2)
      Tests  8 passed (8)
   Start at  14:18:10
   Duration  591ms (transform 205ms, setup 62ms, import 47ms, tests 474ms, environment 0ms)
```

- PLAN.md verify (exit code 0):
```
$ cd customer-home && node --check scripts/harness/check-indexes.mjs && npx vitest run scripts/harness/check-indexes.test.mjs scripts/harness/check-indexes.dup.test.mjs --testTimeout=20000 && node -e "const j=require('../firestore.indexes.json');const k=i=>i.collectionGroup+'|'+(i.queryScope||'')+'|'+JSON.stringify(i.fields);const s=new Set(j.indexes.map(k));if(s.size!==j.indexes.length)process.exit(1);console.log('indexes',j.indexes.length,'unique',s.size)"

 RUN  v4.1.11 C:/tmp/plint6/customer-home

 Test Files  2 passed (2)
      Tests  8 passed (8)
   Start at  14:18:18
   Duration  656ms (transform 245ms, setup 84ms, import 46ms, tests 513ms, environment 0ms)

indexes 80 unique 80
```

3. 처리하지 못한 항목: 없음
4. 범위 밖이라 안 고친 발견 사항: 없음
