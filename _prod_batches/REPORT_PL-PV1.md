# REPORT_PL-PV1: 즉시 파기 누락 3곳 처리 완료

## 1. 개요 및 의사결정
- **목적**: 사장님 10-31 지시 "파기 신청 때 백엔드까지 삭제가 잘 되나" 대응. 즉시 파기(`purgeLeadRelated`) 시 누락되던 개인정보 3곳 수술적 보완.
  1. 상담 활동 기록(`consultationActivities`)의 `body` 및 `metadataJson.reasonDetail`, `metadataJson.actorIp` 삭제.
  2. 상담 원본 문서의 `statusHistory` 배열 내 각 항목의 `note` 마스킹(null 처리) 및 하위 컬렉션 `statusHistory` 문서의 `note` 삭제.
  3. 승인된 파트너 계좌(`partnerBankAccounts`), 신분증/통장 사본(`partner_documents` 및 R2 저장소 파일), 추천 코드(`referralCodes`)의 `ownerName`/`partnerName`/`label`/`enabled`, 파트너 포털 토큰(`partnerPortalTokens`) 파기 처리 (`retentionPartnerScope.ts`).
  4. 정산 기록(`partnerSettlements`)이 존재하는 경우 세금 신고용 법정 보관을 위해 계좌는 `retentionLegalHold: true` 처리하고 사본 서류 및 추천인/토큰은 파기.

## 2. owns 파일 수정 목록
- `customer-home/server/db/retentionScope.ts` (180줄)
- `customer-home/server/db/retentionScopeFields.ts` (55줄)
- `customer-home/server/db/retentionPartnerScope.ts` (99줄 - 신규)
- `customer-home/server/retentionScope.pv1.test.ts` (160줄 - 신규)
- `customer-home/server/retentionPartnerScope.pv1.test.ts` (189줄 - 신규)
- `_prod_batches/REPORT_PL-PV1.md` (본 보고서)

## 3. 검증 결과
### 단위/회귀 테스트 (포그라운드)
`npx vitest run server/retentionScope.test.ts server/retentionScope.rt1.test.ts server/retentionScope.pv1.test.ts server/retentionPartnerScope.pv1.test.ts server/leadJunk.test.ts server/final3.test.ts server/idm3.test.ts server/messageJobRetention.test.ts --testTimeout=20000`
- 출력: 8 passed (8), Tests: 50 passed (50)
- Exit code: 0

### TypeScript 컴파일 검증
`npx tsc --noEmit -p .` (in customer-home)
- Exit code: 0 (0 error)

## 4. 파일 200줄 제한 준수
- 모든 신규 및 수정 파일 200줄 이하 엄격 준수 확인 완료.
