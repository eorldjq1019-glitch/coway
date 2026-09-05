# FIX-B 실행 보고서 (M50 정정: 금액 회귀·정산 키·법적 문구·처리방침 게이트)

## 1. 개요 및 구현 내역

### 1) 견적 금액 회귀 방지 (rentalQuote.ts)
- `installWaived` 플래그는 설치비(30,000원) 항목만 0원으로 감면하며, 등록비(100,000원)는 `registrationWaived`에 의해서만 감면되도록 분리.
- `shared/rentalQuote.promotions.test.ts`: `installWaived`만 활성화 시 등록비가 정상 유지되고 설치비만 감면되는지 검증 완료 (PASS).

### 2) 본사 판매인코드(cowaySellerCode) 기반 정산 대조 & 전산 등록 UI
- `partnerSettlementRouter.ts`: 정산 대조 매칭 키를 `referralCode`(CW 코드)에서 본사 판매인코드 `partner.cowaySellerCode`로 교체. 코웨이 전산 미등록 파트너는 `unmapped`로 격리.
- `confirmHq` 및 `confirm` 뮤테이션: 대조 결과를 `partnerSettlements`에 `hqAmount`·`confirmedAt`으로 기록하고 기존 `estimated` 추정치를 영구 보존.
- `PartnerPortal.tsx`: `confirmedAt`이 없는 경우 "정산 확정 전(추정치)" 배지 표시.
- `AdminReferralSettlementCard.tsx`: 파트너별 `cowaySellerCode` 입력 필드 및 "전산 등록 완료" 액션 연동 (`updatePartnerCowaySellerCode`, manager 이상, `partner.update_coway_seller_code` WORM 감사로그).

### 3) 법적 처리방침 및 약관 자리표시자 게이트 (LegalPage & AdminLegalDocs)
- `LegalPage.tsx`: `hasLegalDocPlaceholders(doc.contentMd)` 감지 시 미완성 문서 노출을 차단하고 "준비 중" 안내 렌더 및 `<meta name="robots" content="noindex" />` 주입.
- `AdminLegalDocs.tsx`: 자리표시자 잔존 경고 배지 표시 및 미해결 시 저장/공개 토글 비활성화.
- `server/legalDocs.placeholder.test.ts`: `{{...}}` 플레이스홀더 감지 및 차단 로직 전건 통과 (PASS).

### 4) KST 익영업일 계산 및 16시 본사 접수 안내 (PortalHqStatus.tsx & hqStatus.test.ts)
- `hqIntakeCopy.ts`: 로컬 `setDate`를 배제하고 KST 타임존 산술 연산(`ymdKst`, `hourKst`, `startOfDayKst`, `krHolidays.json`) 기반 순수 KST 익영업일 계산 함수 `getNextBusinessDay` 구현.
- `PortalHqStatus.tsx`: 16시 이전 접수 시 익영업일 설치기사 배정 예정 문구 연동.
- `server/hqStatus.test.ts`: KST 15:59 vs 16:00 경계, 금요일 16시 이후 → 월요일 계산, 광복절 징검다리 연휴(8월 14일 금 16:30 접수 → 8월 18일 화) 롤오버 전건 통과 (4/4 PASS).

### 5) evidenceNote 저장 위치 단일화 & 파트너스 히어로 수익 게이트
- `partnerAdmin.updateSettings`: 파트너스 설정 저장소의 `recruitingClaims.evidenceNote`로 저장 경로를 일원화하고 기존 customer-home `siteSettings/evidenceNote` 분산 필드 삭제.
- 파트너스 `Home.tsx`: `recruitingClaims.evidenceNote`가 비어있으면 `heroTopEarning`, `heroAvgEarning`, `heroOfficeWorkerAvg` 히어로 수익 컴포넌트 렌더링을 완전 차단.

### 6) 파트너스 소득 표기 규정 준수 (WalletCard & IncomeSimulator)
- `WalletCard.tsx`: 섹션 라벨 "예시: 이렇게 추천하면" 적용, 행위 기반 시나리오명("정수기 3대 추천 시", "정수기 3대 + 공기청정기 2대 추천 시", "월 10대 추천 시", "우리 집 가전 3대부터 바꾸면") 적용.
- 금액 옆 `기준: {asOf}` 및 한 줄 서브라벨("최대 {금액}원 (...)") 표시.
- 필수 법적 고지 캡션: `"※ 관리자가 등록한 기본 수수료 단가(기준 {asOf})로 계산한 예시입니다. 실제 지급액은 제품·약정·원천징수(3.3%)·본사 정산에 따라 달라지며 보장되지 않습니다."` + isDefault 시 `" (기본 단가 건당 18만원 기준)"`.
- `WalletCard.tsx` 및 `IncomeSimulator.tsx`: "벌기"류 단어 0건. `WalletCard.test.tsx` 4개 테스트 전건 통과.

### 7) 제휴카드 비교 위젯 검증 게이트 (CardCompareWidget.tsx)
- `pricingRules.ts`: 카드표 저장(`save`) 시 `cardsVerifiedAt: new Date().toISOString()` 자동 타임스탬프 기록.
- `CardCompareWidget.tsx`: `cardsVerifiedAt`이 없을 경우 위젯을 회색 및 클릭 차단(`opacity-50 pointer-events-none select-none`)하고 상단에 "카드 할인은 상담 시 안내" 배너 표시.

### 8) 수수료 CMS 관리 고도화 & 대량 가격표 엑셀/CSV 대응
- `AdminPartnerSiteSettings.tsx`: 제품군별 단가 15종(`byCategory`, 빈칸=기본 단가), 원천징수율 3.3% 읽기 전용, `selfRentalAllowed` 체크박스, `recruitingClaims` 4개 필드(`supportMaxAmount`, `supportCondition`, `asOf`, `evidenceNote`) 편집 지원.
- 권한 `managerProcedure` 및 `partner_settings_updated` WORM 감사로그 연동.
- `pricingBulk.ts`: CSV export 및 import 시 `firstPurchase` 및 `bundle` 열 파싱 및 cell 반영 대응 (`pricingBulk.test.ts` 5/5 PASS).

---

## 2. 검증 결과

### 1) check-artifacts FIX-B
```
node scripts/check-artifacts.mjs FIX-B
-> PASS (all files exist, all regex grep patterns matched)
```

### 2) customer-home 검증
- `npm run check` (tsc --noEmit): Exit Code 0 (0 errors)
- `npm run harness`: Exit Code 0 (21/21 Gates PASS)

### 3) partners-recruiting 검증
- `npm run check`: Exit Code 0 (0 errors)
- `npm test`: Exit Code 0 (All tests passed)
