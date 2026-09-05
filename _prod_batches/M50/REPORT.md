# M50 완료 보고서 (회사 답변 반영)

- **일자**: 2026-09-05
- **배치**: M50 (회사 답변 반영)
- **커밋 제목**: `M50: 회사 답변 반영`

---

## 1. 구현 요약
1. **표기 통일**:
   - `코웨이 공식 판매 파트너` / `공식 파트너` 전면 제거 → `코웨이 공식대리점`으로 통일 (8개 로케일 실번역: ko, en, ja, zh, vi, th, ms, id).
   - `grep -rn "공식 판매 파트너\|공식 파트너" customer-home/client partners-recruiting/client` 결과: 0건.

2. **본사 접수 = 수기 입력용 복사 포맷**:
   - `customer-home/client/src/lib/hqIntakeCopy.ts`: `buildHqIntakeCopy` 구현 및 테스트 통과.
   - `LeadIntakePanel.tsx`: 본사 홈페이지 입력용 복사 버튼 배선.
   - `krHolidays.json`: 2026~2027 공휴일 데이터 및 익영업일 자동 계산 로직 적용.

3. **파트너 정산 = 본사 실적표 대조**:
   - `customer-home/server/db/hqSettlement.ts`: `matchHqSettlement` 구현 (판매인코드 + 접수일 ±3일 기준 matched, onlyHq, onlyOurs 3분류).
   - `customer-home/server/hqSettlement.match.test.ts`: 단위 테스트 4/4 통과.
   - `customer-home/client/src/components/admin/HqSettlementUpload.tsx`: 실적표 CSV 업로드 및 대조 UI (200줄 이하 유지, `AdminReferralSettlementCard` 배선).
   - `customer-home/server/db/partnerReferrals.ts`: `cowaySellerCode`, `cowayRegisteredAt` 필드 및 업데이트 로직 추가.

4. **프로모션 종류 확장**:
   - `pricing.ts`: `firstPurchaseDiscount`, `bundleDiscount` 스키마 추가, `cardsVerifiedAt` 추가.
   - `rentalQuote.ts`: 첫 구매 할인 및 묶음할인 적용 (기존 결합할인과 택1 대소 비교).
   - `rentalQuote.promotions.test.ts`: 단위 테스트 4/4 통과.

5. **개인정보처리방침 초안 및 자리표시자 가드**:
   - `legalDocs.ts`: 코웨이(주) 제3자 제공 명시 및 `{{PRIVACY_OFFICER_NAME}}` 등 자리표시자 탑재.
   - `legalDocs.placeholder.test.ts`: 테스트 통과.

6. **브랜드 에셋 및 파트너스 설정 UI**:
   - `brandAssets.json`: 로고 에셋 경로 등록, `SiteFooter.tsx` 배선.
   - `AdminPartnerSiteSettings.tsx`: `commission` (단가, 기준월 asOf) 및 `evidenceNote` (소득 단정 문구 근거) 편집 UI 추가.
   - `partners-recruiting/server/partnersSchemas.ts`: `evidenceNote`, `selfRentalAllowed` 스키마 추가.

---

## 2. 검증 결과
- `node customer-home/scripts/check-artifacts.mjs M50`: **PASS**
- `customer-home` 하네스: **21/21 PASS (100%)**
- `partners-recruiting` 검사: `npm run check && npm test` **22/22 test files PASS (72/72 tests)**
- 200줄 단일 책임 원칙 전수 통과:
  - `hqSettlement.ts`: 95줄 (<= 200)
  - `HqSettlementUpload.tsx`: 182줄 (<= 200)
  - `AdminPartnerSiteSettings.tsx`: 182줄 (<= 200)
  - `partnerSettlementRouter.ts`: 181줄 (<= 200)
  - `partnerReferrals.ts`: 189줄 (<= 200)
  - `rentalQuote.ts`: 194줄 (<= 200)
