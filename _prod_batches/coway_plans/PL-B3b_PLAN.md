---
intent: PL-B3b — 정산 내보내기 S 묶음(항목별 판정). ① 정산 CSV 셀이 수식 시작 문자(= + - @ 탭 CR)를 그대로 내보내 엑셀 수식 주입 가능 ② CSV 감사 로그가 건수만 남겨 누구 정산을 내보냈는지 모름 ③ 정산 화면 요약 카드 세금을 월 총액으로 다시 계산해 행별 세금 합과 어긋남.
risk: medium
owns:
  - customer-home/server/db/partnerExportName.ts
  - customer-home/server/partnerExportName.test.ts
  - customer-home/server/db/partnerSettlementExport.ts
  - customer-home/server/partnerSettlementExport.test.ts
  - customer-home/server/db/partnerSettlementRangeExport.ts
  - customer-home/server/db/partnerSettlementRangeExport.test.ts
  - customer-home/client/src/lib/confirmTexts.ts
  - customer-home/client/src/lib/confirmTexts.test.ts
  - _prod_batches/REPORT_PL-B3b.md
owns_source: 클로드 확인(main 028fcbf) — server/db/partnerExportName.ts:5-9 csvCell 은 따옴표 이스케이프만, 수식 문자 검사 없음 / 공용 shared/csvEscape.ts:16-20 escapeCsv(null→"", escapeSpreadsheetCell 후 따옴표 감쌈, :10 `/^[=+\-@\t\r]/` 에 `'` 접두) — 다른 CSV(server/routers/hqReportExport.ts:58)는 이미 사용 / csvCell 운영 사용처 2개: server/db/partnerSettlementExport.ts:3·36, server/db/partnerSettlementRangeExport.ts:3·60·67·74 / server/db/partnerSettlementRangeExport.test.ts:37-38 이 csvCell 을 자체 구현으로 목 처리 / 감사 afterJson: partnerSettlementExport.ts:41-45(건수·합계만), partnerSettlementRangeExport.ts:77-81 / client/src/lib/confirmTexts.ts:152 `tax: computeWithholding(gross).total`(월 총액 재계산), 행 타입 :127-135 에 gross·net 이 있어 행별 세금 = gross - net, 호출부 client/src/components/admin/SettlementBoard.tsx:101,136 뿐. 계좌·partnerSettlementRows.ts·partnerBankAccounts.ts 는 PL-A2·B3a 영역이라 제외.
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-B3b — 정산 내보내기 보정

## 공통 규칙
1. 재해석 금지. owns 밖 수정 금지. 미커밋 변경 원복 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지.
2. **명령 실행**: 시작 전 기준선 하네스를 돌리지 마라. 모든 명령은 동기로 끝까지 기다린다 — 백그라운드로 넘어가면 command_status 로 끝날 때까지 확인. "기다리는 중"으로 끝내기 금지.
3. **실패하는 시험 먼저**.
4. 커밋은 항목별(`fix(coway): PL-B3b-<번호> …`), 마지막 REPORT(verify 출력 원문 끝 30줄·항목별 판정).
5. 시험을 속이지 마라: 기존 expect 삭제 금지, 목에 맞춘 존재 분기 금지.

## 할 일
1. **수식 이스케이프**: partnerExportName.ts 의 csvCell 본문을 `shared/csvEscape.ts` 의 `escapeCsv` 에 위임(null/undefined → 기존처럼 `""` 두 글자 따옴표 — escapeCsv 가 빈 문자열을 돌려주면 csvCell 안에서 `'""'` 로 맞춘다; 기존 partnerExportName.test.ts 기대값 유지). csvEscape.ts 는 수정 금지. 호출부는 바꾸지 마라. partnerSettlementRangeExport.test.ts:37-38 의 csvCell 자체 구현 목을 지우고 실제 함수(`vi.importActual`)를 쓰게 한다.
   - 시험: partnerName 이 `=SUM(1+1)`·`+1`·`-1`·`@x`·`\tx`·`\rx` 일 때 월별·기간 CSV 두 곳 모두 셀이 `"'=SUM(1+1)"` 처럼 `'` 접두 / 일반 이름·숫자 열(유치건수·금액)은 변하지 않음 / 따옴표 포함 이름 `a"b` → `"a""b"`.
2. **감사 대상 목록**: 두 내보내기의 afterJson 에 `partnerCodes: string[]`(중복 제거·정렬, 행의 code) 추가. 기간 내보내기는 월 루프에서 모은다. 길이가 500 을 넘으면 앞 500 개 + `partnerCodesTruncated: true`. 기존 필드는 그대로.
   - 시험(월별·기간 **각각**): 2명 역순 입력 → `["A1","B2"]`(정렬) / 기간 3개월에 같은 코드 반복 → 중복 제거 / 정확히 500명 → 500개·`partnerCodesTruncated` 키 없음 / 501명 → 앞 500개(정렬 기준)·`partnerCodesTruncated: true`.
3. **요약 세금 = 행별 합**: confirmTexts.ts:152 를 `tax: partners.reduce((s, p) => s + (p.gross - p.net), 0)` 로. computeWithholding import 가 안 쓰이면 지운다.
   - 시험(confirmTexts.test.ts 에 추가): 35,000원 행 3개(각 행 세금 = 35000 - net)의 합이 tax 와 같고, 같은 입력에서 `computeWithholding(105000).total` 과 다를 수 있는 값이라도 행별 합을 따른다는 단언 / 빈 배열 → tax 0.

## 하지 마라 / 해도 된다
- 하지 마라: 계좌 마스킹(지급 업무에 전체 계좌가 필요한지 사장님 결정 — 범위 밖), partnerSettlementRows.ts·partnerBankAccounts.ts·SettlementBoard.tsx 수정, 서버 세금 계산 변경.
- 해도 된다: 위 시험 파일 수정·케이스 추가, 목을 실제 함수로 교체.
