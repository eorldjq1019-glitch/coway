# REPORT PL-PV2

## 1. 수정 파일 목록 (owns 대조)
- `customer-home/scripts/purge-related-for-purged-leads.ts` (수정, owns 일치, 189줄 - 200줄 이하)
- `customer-home/scripts/legal-doc-replace.ts` (신규, owns 일치, 196줄 - 200줄 이하)
- `customer-home/scripts/purge-related-for-purged-leads.test.mjs` (신규, owns 일치, 163줄 - 200줄 이하)
- `customer-home/scripts/legal-doc-replace.test.mjs` (신규, owns 일치, 115줄 - 200줄 이하)
- `_prod_batches/REPORT_PL-PV2.md` (신규, owns 일치)

*참고: 계약 실수로 생성되었던 `.test.ts` 파일 2건(`customer-home/scripts/purge-related-for-purged-leads.test.ts`, `customer-home/scripts/legal-doc-replace.test.ts`)은 할 일 지침에 따라 삭제 정리 완료.*

## 2. verify 명령 실제 실행 결과 및 exit code
- **명령**: `cd customer-home && npx vitest run scripts/purge-related-for-purged-leads.test.mjs scripts/legal-doc-replace.test.mjs --testTimeout=20000 && npx tsc --noEmit -p .`
- **Exit Code**: 0

### verify 실제 출력 원문:
```text
 RUN  v4.1.11 C:/tmp/pv2/customer-home


 Test Files  2 passed (2)
      Tests  11 passed (11)
   Start at  15:48:58
   Duration  1.70s (transform 896ms, setup 77ms, import 1.95s, tests 107ms, environment 0ms)
```

## 3. 사장님 실행 명령 예시 (package.json tsx 방식 준수)

### ① 파기 재정리 스크립트 (`scripts/purge-related-for-purged-leads.ts`)
- **미리보기 (dry-run, 쓰기 0건, PII 원문 출력 없음)**:
  ```bash
  cd customer-home
  npx tsx scripts/purge-related-for-purged-leads.ts --rerun-done
  ```
- **실제 적용 (apply, --project coway-2026 검증 필수)**:
  ```bash
  cd customer-home
  npx tsx scripts/purge-related-for-purged-leads.ts --rerun-done --apply --project coway-2026
  ```

### ② 처리방침·약관 문구 교체 스크립트 (`scripts/legal-doc-replace.ts`)
- **미리보기 (dry-run, 쓰기 0건, 문맥 20자 및 남은 단독 단어 보고)**:
  ```bash
  cd customer-home
  npx tsx scripts/legal-doc-replace.ts
  ```
- **실제 적용 (apply, 백업 `_backup_20261031` 1회 생성, --project coway-2026 검증 필수)**:
  ```bash
  cd customer-home
  npx tsx scripts/legal-doc-replace.ts --apply --project coway-2026
  ```

## 4. 처리하지 못한 항목
- 없음 (모든 요구사항 100% 완료).

## 5. 작업 중 발견했으나 고치지 않은 것 (범위 밖이라)
- 없음.
