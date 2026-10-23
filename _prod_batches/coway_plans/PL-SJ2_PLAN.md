---
intent: PL-SJ2 — 세컨드잡 관리 감사(10-23) 실제 결함 5건: ① 캠페인 '완료 전환'을 status "closed"(=보류·탈락 쪽)로 세어 승인과 무관 ② 심사 의견만 기록해도 직원 알림이 "파트너스 승인 완료", 토스트도 "[승인] 처리되었습니다"(실제 승인은 '정식 승인' 버튼) ③ 세컨드잡 지원이 들어와도 직원 알림이 "새 상담 신청 / ○○님이 상담을 신청했습니다"(source 를 안 넘김) ④ 본사 대사 화면의 '코드 등록' 링크가 /partner-hub?registerCode= 로 가는데 허브는 tab 만 읽어 죽은 링크(코드 입력칸은 /partner-referrals) ⑤ 심사 체크 '신분증 확인'·'계좌 사본 확인'이 기본으로 켜져 있어 확인 없이 통과, 그런데 계좌는 승인 뒤 포털에서 등록한다.
risk: medium
owns:
  - customer-home/server/db/partnerAnalytics.ts
  - customer-home/server/partner.analytics.test.ts
  - customer-home/server/db/partnerOnboarding.ts
  - customer-home/client/src/components/admin/PartnerReviewPanel.tsx
  - customer-home/client/src/components/admin/PartnerReviewPanel.sj2.test.tsx
  - customer-home/server/db/consultationPostCreate.ts
  - customer-home/server/routers/consultations.ts
  - customer-home/server/idm4.test.ts
  - customer-home/client/src/components/admin/HqSettlementUpload.tsx
  - customer-home/server/partner.sj2.test.ts
  - _prod_batches/REPORT_PL-SJ2.md
owns_source: 클로드 확인(main fae1099, 서브 감사) — ① server/db/partnerAnalytics.ts:105-118 campaignStats 루프 `if (lead.status === "closed") completed += 1;`(consultationList 에 status·utmCampaign·referralCode 만 담음 :106) ② server/db/partnerOnboarding.ts:97-104 알림 `title: input.reviewStatus === "approved" ? "파트너스 승인 완료" : "파트너스 심사 보류/거절"`, client/src/components/admin/PartnerReviewPanel.tsx:28-30 토스트 `[${statusText}] 처리되었습니다`, :22-23 `useState(true)` 두 개(idVerified·bankAccountVerified), 버튼 활성 조건 :127 `!idVerified || !bankAccountVerified` ③ server/routers/consultations.ts:115 `await runPostCreateEffects(id, { name: input.name, branchId: input.branchId });`(source 미전달), server/db/consultationPostCreate.ts:80-81 `title: "새 상담 신청"`, 본문 "○○님이 상담을 신청했습니다." ④ client/src/components/admin/HqSettlementUpload.tsx:169 `href={adminPath(\`/partner-hub?registerCode=…\`)}`(코드 입력칸은 /partner-referrals 의 AdminReferralSettlementCard) ⑤ 위 :22-23·:127. 관련 시험: server/partner.analytics.test.ts, server/idm4.test.ts.
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-SJ2 — 세컨드잡 알림·심사·캠페인 집계 바로잡기

owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. 한글은 파일 편집 도구로, 커밋 전 diff 에 `??` 없는지 확인. 200줄 규칙. **실패하는 시험 먼저**(server/partner.sj2.test.ts·PartnerReviewPanel.sj2.test.tsx). 하네스 포그라운드. 커밋 항목별 `fix(coway): PL-SJ2-<번호> …` + REPORT(verify 원문 끝 40줄). 바뀐 관리자 화면의 도움말이 낡으면 owns 밖이므로 고치지 말고 REPORT 에 적는다. **고객 상담 알림 문구는 그대로**.

## 할 일
1. **캠페인 승인 전환**: partnerAnalytics.ts consultationList 에 partnerApprovalStatus 를 담고, `completed` 는 `partnerApprovalStatus === "approved"` 일 때만 센다(status closed 로 세지 마라). 시험: closed+미승인 → 0, approved → 1.
2. **심사 알림 문구**: partnerOnboarding.ts 알림 제목을 "세컨드잡 심사 의견: 승인 권고" / "세컨드잡 심사 의견: 보류·거절"로(승인 '완료'라고 하지 않는다), 본문은 그대로. PartnerReviewPanel 토스트를 `${partnerName} 님의 심사 의견이 기록되었습니다. 실제 승인은 '정식 승인' 버튼으로 진행하세요.` 로.
3. **지원 접수 알림**: consultations.ts:115 에서 `runPostCreateEffects(id, { name, branchId, source: input.source })` 처럼 source 를 넘기고(입력 객체에 source 필드명이 다르면 실제 이름으로), consultationPostCreate.ts 는 source 가 "partner" 또는 "partner_application" 이면 제목 "새 세컨드잡 지원", 본문 "○○님이 세컨드잡에 지원했습니다." 그 외는 기존 그대로. 시험: 파트너 source → 새 문구, 고객 → 기존 문구.
4. **코드 등록 링크**: HqSettlementUpload.tsx:169 을 `adminPath("/partner-referrals")` 로(쿼리 없음 — 그 화면에서 코드를 입력). 링크 글자는 그대로.
5. **심사 체크 기본값**: PartnerReviewPanel :22-23 기본값을 둘 다 false 로. '승인 권고' 버튼 활성 조건은 **신분증 확인만** 필수(계좌 사본은 승인 뒤 포털에서 등록하므로 선택). 체크 라벨 옆 계좌 항목에 "(승인 뒤 회원이 포털에서 등록 — 선택)" 안내. 시험: 처음 렌더 시 두 체크 해제, 신분증만 체크하면 버튼 활성, 아무것도 안 하면 비활성.

## 하지 마라 / 해도 된다
- 하지 마라: 승인(approvePartner) 로직 변경, 고객 알림 문구 변경, 심사 문서 구조 변경.
- 해도 된다: 새 시험 파일, 기존 시험 기대값을 새 문구로 갱신(단언 삭제 금지).
