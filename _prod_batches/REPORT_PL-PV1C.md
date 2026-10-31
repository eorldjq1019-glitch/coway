# REPORT: PL-PV1C 정산 조회 실패 시 파트너 계좌 보관

## 1. 수정한 파일 목록 (owns 대조)
- `customer-home/server/db/retentionPartnerScope.ts`: 정산 기록 조회(`partnerSettlements`) `catch` 블록에서 `hasSettlements = true;` 설정 (조회 실패 시 원천징수 5년 보관 대상 계좌 오삭제 방지 및 안전한 보관 처리)
- `customer-home/server/retentionPartnerScope.legalHold.test.ts`: 신규 생성 (조회 예외 시 legalHold: true 적용, 에러 카운트 기록, 계좌 delete 0회 검증 및 정상 0건 시 delete 1회 검증, 151줄)
- `_prod_batches/REPORT_PL-PV1C.md`: 본 보고서

## 2. 검증 명령 실제 실행 결과와 exit code
### ① 단위 테스트 (vitest)
```powershell
cmd /c "cd customer-home && npx vitest run server/retentionPartnerScope.legalHold.test.ts server/retentionPartnerScope.pv1.test.ts server/retentionPartnerScope.pages.test.ts --testTimeout=20000"
# Test Files  3 passed (3)
#      Tests  7 passed (7)
# Exit code: 0
```

### ② TypeScript 타입 검사 (tsc)
```powershell
cmd /c "cd customer-home && npx tsc --noEmit -p ."
# Output: 0 errors
# Exit code: 0
```

## 3. 커밋 로그
```
fix(coway): PL-PV1C 정산 조회 실패 시 파트너 계좌 보관
```

## 4. 처리하지 못한 항목
- 없음 (요구사항 100% 충족)

## 5. 작업 중 발견했으나 고치지 않은 것
- 없음 (owns 범위 밖 파일 미수정)
