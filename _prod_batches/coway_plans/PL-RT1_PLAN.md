---
intent: PL-RT1 — 개인정보 파기에 PL-B7b2 새 컬렉션 연동. 파트너 재신청 보호 문서(partnerLeadGuards, 문서 id = 전화번호 해시)와 별칭(partnerLeadAliases)은 리드를 파기해도 남아, 파기된 사람의 전화 해시가 영구 보관된다(PIPA 파기 누락).
risk: medium
owns:
  - customer-home/server/db/retentionScope.ts
  - customer-home/server/retentionScope.test.ts
  - customer-home/server/sup5a.purge.test.ts
  - customer-home/server/retentionScope.rt1.test.ts
  - customer-home/docs/design/dual-store/public-writes.json
  - _prod_batches/REPORT_PL-RT1.md
owns_source: 클로드 확인(main 56424ef) — customer-home/server/db/retentionScope.ts(186줄):149-153 리드 파기 때 `leadGuards.where("consultationId","==",cId)` 를 forEachPage + batchDeleteDocs 로 지우고 counts.leadGuards 에 더함, 실패는 counts.errors 에 이름. 파트너스가 쓰는 두 컬렉션(partners-recruiting/server/db/leadReapply.ts, PL-B7b2): partnerLeadGuards 문서 `{ leadId, consultationId, createdAt }`(consultationId = 그 전화의 첫 리드 id), partnerLeadAliases 문서 `{ leadId, consultationId, branchId, referralCode, createdAt }`(consultationId = 병합된 리드 id) — 둘 다 consultationId 필드가 있다. 시험은 `grep -rln "retentionScope" customer-home/server --include=*.test.*`.
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-RT1 — 파기에 재신청 보호 기록 포함

## 공통 규칙
1. 재해석 금지. owns 밖 수정 금지. push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지.
2. 모든 명령은 동기로 끝까지 기다린다. "기다리는 중"으로 끝내기 금지. 시작 전 기준선 하네스 금지.
3. **실패하는 시험 먼저**(새 시험 `server/retentionScope.rt1.test.ts`). retentionScope.ts 200줄 이하 유지.
4. 커밋은 항목별(`fix(coway): PL-RT1-<번호> …`), 마지막 REPORT(verify 출력 원문 끝 30줄).
5. 기존 expect 삭제 금지(counts 객체 단언이 있으면 새 키를 추가해 의미 유지).
6. 한글은 파일 편집 도구로 쓰고 셸로 쓰지 마라.

## 할 일
1. retentionScope.ts 의 leadGuards 블록(:149-153) 바로 뒤에 같은 방식으로 두 블록 추가: `partnerLeadGuards.where("consultationId","==",cId)` → batchDeleteDocs(counts.partnerLeadGuards), `partnerLeadAliases.where("consultationId","==",cId)` → batchDeleteDocs(counts.partnerLeadAliases). 실패는 각각 counts.errors 에 이름. counts 초기값에 두 키 0 추가(정의 위치 원문 확인). 컬렉션 이름은 문자열 그대로(고객앱에 상수가 있으면 그것을 쓴다).
   - 시험: 파기 대상 리드 L 의 guard(consultationId L)·alias 2건(consultationId L) → 모두 삭제, counts.partnerLeadGuards 1·partnerLeadAliases 2 / 다른 리드 M 의 guard·alias 는 남음 / partnerLeadAliases 조회 실패 목 → errors 에 "partnerLeadAliases"·다른 단계는 계속.
2. 마지막에 `node scripts/ds/scan-public-writes.mjs --write`(정상 JSON 확인 후)·`node scripts/db/classify-collections.mjs --check`.

## 하지 마라 / 해도 된다
- 하지 마라: 파트너스 코드 수정, 파기 대상·주기 변경, 다른 단계 수정.
- 해도 된다: 시험 목에 두 컬렉션 추가.
