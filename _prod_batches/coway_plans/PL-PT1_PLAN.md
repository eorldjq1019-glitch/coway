---
intent: PL-PT1 — 사장님 10-23 "세컨드잡 우선". 세컨드잡 회원 포털(/partner/p/:token)이 서버가 이미 내려주는 정보를 안 보여 준다 — ① 추천 링크가 코드 문자열뿐(공유 링크·공정위 고지 없음) ② 월별 정산 내역(summary.monthlySettlements: 계약 수·세전·원천징수·실지급·상태·지급일)을 안 그림 ③ 예상 수수료(stats.pendingCommission) 미표시 ④ 심사 진행 상황(partnerReviews: 신분증·계좌 사본·교육 확인, 심사 결과)을 회원이 볼 수 없음. 결정이 필요 없는 표시 보강만 한다(서류 올리기·전자계약은 별도).
risk: medium
owns:
  - customer-home/client/src/pages/PartnerPortal.tsx
  - customer-home/client/src/pages/PartnerPortal.test.tsx
  - customer-home/client/src/components/partner/PartnerShareLinkCard.tsx
  - customer-home/client/src/components/partner/PartnerMonthlySettlements.tsx
  - customer-home/client/src/components/partner/PartnerReviewStatusCard.tsx
  - customer-home/client/src/components/partner/partnerPortalTexts.ts
  - customer-home/client/src/components/partner/pt1.test.tsx
  - customer-home/server/routers/partnerPortal.ts
  - customer-home/server/db/partnerOnboarding.ts
  - customer-home/server/partner.portal.pt1.test.ts
  - customer-home/server/_core/maintenanceGate.ts
  - _prod_batches/REPORT_PL-PT1.md
owns_source: 클로드 확인(main, 서브 조사) — client/src/pages/PartnerPortal.tsx(152줄) :15 `trpc.partnerPortal.summary`, :20 `partnerPortal.inbox`, 화면은 헤더(코드)·통계 3카드·정산 계좌 카드(:117 PartnerBankAccountCard)·리드 목록 / 서버 server/routers/partnerPortal.ts:75-89 summary(publicProcedure + verifyPartnerPortalToken + IP 30회/분, 패턴 그대로 복사), :91 inbox / 요약 형 server/db/partnerPortal.ts:85-97 `PartnerPortalSummary`(stats.pendingCommission, commissionIsEstimate, monthlySettlements[] {month, contracts, grossAmount, withholdingTax, netAmount, status "scheduled"|"paid"|"review", confirmedAt, paidAt, estimated, hqAmount, isEstimate}) / 공유 링크 client/src/lib/referralLink.ts buildReferralLink(code)=`${origin}/m/${code}`, buildReferralShareText(code)(FTC_DISCLOSURE_NOTICE 결합), REFERRAL_UI_TEXT.copyShareTextBtn·thirtyDayNotice — 관리자 쪽 사용 예 AdminPartnerCodeIssuer.tsx:80 / 심사 문서 server/db/partnerOnboarding.ts(81줄) `partnerReviews/{partnerId}` {idVerified, bankAccountVerified, trainingCompleted, reviewStatus pending|approved|rejected, reviewNotes(내부 메모), reviewerId, reviewedAt} / 민감 조회 목록 server/_core/maintenanceGate.ts:10-27 SENSITIVE(포털 getBankAccount 있음) / 기존 포털 격리 시험 server/partner.portal.isolation.test.ts·server/idor.test.ts(토큰 남의 것 거부 패턴).
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-PT1 — 세컨드잡 회원 포털 보강(링크·월별 정산·예상 수수료·심사 상황)

## 공통 규칙
owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. 한글은 파일 편집 도구로, 커밋 전 diff 에 `??` 없는지 확인. 200줄 규칙(PartnerPortal.tsx 는 새 카드를 import 해 끼우는 정도로 — 늘어나도 200줄 이하). **실패하는 시험 먼저**. 하네스 포그라운드. 커밋 항목별 `feat(coway): PL-PT1-<번호> …` + REPORT(verify 원문 끝 30줄). 회원 화면 문구는 쉬운 한국어, 모바일(375px) 기준, 버튼·탭 높이 44px 이상. 문구는 partnerPortalTexts.ts 상수에.

## 할 일
1. **추천 링크 카드** PartnerShareLinkCard.tsx: summary.code 로 `buildReferralLink(code)` 링크 표시 + '링크 복사'(링크만) + '안내 문구와 함께 복사'(`buildReferralShareText`) 버튼, 아래에 FTC_DISCLOSURE_NOTICE 와 REFERRAL_UI_TEXT.thirtyDayNotice 를 작은 글씨로. 복사 성공·실패 토스트. 시험: 두 버튼이 각각 링크만/링크+고지 문구를 clipboard 에 1회씩, 고지 문구가 화면에 보인다.
2. **월별 정산 내역** PartnerMonthlySettlements.tsx: monthlySettlements 를 최근 월부터 — 월·계약 수·세전 금액·원천징수(3.3%)·실지급액·상태(scheduled "지급 예정"/paid "지급 완료"/review "확인 중")·지급일(paidAt 있으면). isEstimate 또는 estimated 있는 줄은 "예상" 배지와 "본사 확정 전 예상 금액입니다" 안내. 금액은 천 단위 쉼표 + "원". 빈 배열이면 "아직 정산 내역이 없습니다". 휴대폰에서는 표 대신 월별 카드 목록. 시험: 3개 상태 라벨, 예상 배지, 빈 상태, 금액 형식.
3. **예상 수수료**: 통계 카드 영역에 stats.pendingCommission > 0 이면 "확정 전 예상 수수료 ○○원" 한 줄(예상 배지).
4. **심사 진행 상황**: 서버 partnerPortal.ts 에 `reviewStatus` 프로시저 — summary 와 같은 토큰 검증·IP 레이트리밋 패턴(30회/분), payload.partnerId 의 partnerReviews 문서에서 `{ reviewStatus, idVerified, bankAccountVerified, trainingCompleted, reviewedAt }` 만 돌려준다(**reviewNotes·reviewerId 는 절대 돌려주지 마라** — 내부 메모). 문서 없으면 `{ reviewStatus: "pending", idVerified:false, bankAccountVerified:false, trainingCompleted:false, reviewedAt:null }`. 읽는 함수는 partnerOnboarding.ts 에 `getPartnerReviewPublic(partnerId)` 로. maintenanceGate.ts SENSITIVE 목록에 이 프로시저 추가(포털 getBankAccount 옆). 화면 PartnerReviewStatusCard.tsx: 3개 확인 항목 체크 표시 + 결과(진행 중/승인/보완 필요 — rejected 는 "담당자에게 문의해 주세요"). 시험(server/partner.portal.pt1.test.ts): 정상 토큰 → 5개 필드만(키 집합 정확히 일치, reviewNotes 없음) / 만료·위조 토큰 → UNAUTHORIZED / 다른 회원 문서를 읽지 않음(payload.partnerId 만 사용) / 문서 없음 → 기본값.
5. PartnerPortal.tsx 순서: 헤더 → 통계(+예상 수수료) → 심사 진행 상황 → 추천 링크 → 월별 정산 → 정산 계좌 → 리드 목록. PartnerPortal.test.tsx 기존 단언 유지하고 새 카드 렌더 확인 추가.

## 하지 마라 / 해도 된다
- 하지 마라: 서류 올리기(partner_doc_upload 플래그)·전자계약·계좌 카드 동작 변경, 서버 정산 계산 변경, 토큰 형식 변경, 심사 메모 노출.
- 해도 된다: 새 컴포넌트·시험 파일.
