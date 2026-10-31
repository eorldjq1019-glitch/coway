# REPORT PL-JT2

## 1. 수정한 파일 목록 (owns 대조)
총 44개 파일 (수정 42개 + 신규 테스트 2개):
- `customer-home/client/src/components/admin/AdminCommissionTableCard.tsx`
- `customer-home/client/src/components/admin/AdminInboxExportButton.sj1.test.tsx`
- `customer-home/client/src/components/admin/AdminPartnerCareerSection.tsx`
- `customer-home/client/src/components/admin/AdminPartnerCommissionTab.empty.test.tsx`
- `customer-home/client/src/components/admin/AdminPartnerCommissionTab.test.tsx`
- `customer-home/client/src/components/admin/AdminPartnerCommissionTab.tsx`
- `customer-home/client/src/components/admin/AdminPartnerHeroCopyCard.tsx`
- `customer-home/client/src/components/admin/AdminPartnerHeroSection.tsx`
- `customer-home/client/src/components/admin/AdminReferralSettlementCard.tsx`
- `customer-home/client/src/components/admin/PartnerReviewPanel.tsx`
- `customer-home/client/src/components/admin/charts/FunnelBars.tsx`
- `customer-home/client/src/components/admin/kanban/kanbanDrop.test.ts`
- `customer-home/client/src/components/admin/kanban/kanbanDrop.ts`
- `customer-home/client/src/components/admin/lpw.heroCopyCard.test.tsx`
- `customer-home/client/src/components/admin/partner-leads/PartnerLeadDetail.test.tsx`
- `customer-home/client/src/components/admin/partner-leads/PartnerLeadRow.tsx`
- `customer-home/client/src/components/admin/partner-leads/jt2.leadRowCreatedAt.test.tsx` (신규)
- `customer-home/client/src/components/admin/partner-leads/partnerLeadTexts.ts`
- `customer-home/client/src/components/admin/px3.test.tsx`
- `customer-home/client/src/lib/adminHelp/screens/operations.ts`
- `customer-home/client/src/lib/adminHelp/screens/partners.ts`
- `customer-home/client/src/lib/adminNav.test.ts`
- `customer-home/client/src/lib/adminNavGroups.test.ts`
- `customer-home/client/src/lib/adminNavGroups.ts`
- `customer-home/client/src/lib/auditLogText.ts`
- `customer-home/client/src/lib/confirmTexts.ts`
- `customer-home/client/src/lib/partnerWithdrawTexts.ts`
- `customer-home/client/src/lib/referralLink.ts`
- `customer-home/client/src/lib/rewardTexts.ts`
- `customer-home/client/src/locales/ko.json`
- `customer-home/client/src/pages/AdminPartnerAnalytics.tsx`
- `customer-home/client/src/pages/AdminPartnerCampaigns.tsx`
- `customer-home/client/src/pages/AdminPartnerContent.tsx`
- `customer-home/client/src/pages/AdminPartnerFrontend.tsx`
- `customer-home/client/src/pages/AdminPartnerHub.rp4.test.tsx`
- `customer-home/client/src/pages/AdminPartnerHub.tsx`
- `customer-home/client/src/pages/AdminPartnerLeads.test.tsx`
- `customer-home/client/src/pages/AdminPartnerLeads.tsx`
- `customer-home/client/src/pages/AdminPartnerSiteSettings.tsx`
- `customer-home/client/src/pages/AdminPricingRules.tsx`
- `customer-home/client/src/pages/jt2.adminBrandName.test.ts` (신규)
- `customer-home/client/src/pages/lp8a.adminNames.test.tsx`
- `customer-home/scripts/admin-qa/scenarios/routes-all.mjs`
- `customer-home/scripts/admin-qa/uxTabTargets.mjs`

## 2. 치환 및 신규 기능 구현 내역
- 비시험 소스 및 스크립트 29개 파일에서 "세컨드잡" -> "장팀장렌탈" 일괄 치환 (총 75건 치환).
- 기존 시험 12개 파일 단언문 기대값 "장팀장렌탈"로 갱신 (총 31건 갱신).
- `PartnerLeadRow.tsx`: 전화번호 링크 아래 접수 일시(KST) `.lead-created-at` 렌더링 (`fmtKst(lead.createdAt, { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false })`). 유효하지 않은 값이면 미렌더링.

## 3. 남은 "세컨드잡" 0건 검증 명령 출력
```
REMAINING_SECONDJOB_COUNT=0
```

## 4. 단독 시험 실행 결과
- `npx vitest run client/src/pages/jt2.adminBrandName.test.ts client/src/components/admin/partner-leads/jt2.leadRowCreatedAt.test.tsx`:
  - Test Files: 2 passed (2)
  - Tests: 4 passed (4)
- `npx vitest run <owns 시험 12개 파일>`:
  - Test Files: 12 passed (12)
  - Tests: 67 passed (67)
- `npx tsc --noEmit -p .`:
  - exit code 0 (오류 없음)

## 5. 커밋 확인
- 커밋 해시: `90359fd`
- 커밋 메시지: `feat(coway): PL-JT2 관리자 세컨드잡 명칭을 장팀장렌탈로·지원자 행 접수 일시`
