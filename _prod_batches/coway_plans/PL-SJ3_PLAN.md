---
intent: PL-SJ3 — 사장님 10-23 "세컨드잡 … 디테일이 찾을 때마다 문제네". 세컨드잡 관리 화면(/partner-leads·/partner-referrals·/partner-hub)에 고객 상담용 문구가 그대로 남아 있다(감사 원문 _prod_batches/AUDIT_SECONDJOB_ADMIN_20261023.md C절). 지원자를 다루는 화면답게 문구만 바꾼다. 데이터 값(서버 enum)·동작은 바꾸지 않는다.
risk: low
owns:
  - customer-home/client/src/components/admin/partner-leads/PartnerLeadRow.tsx
  - customer-home/client/src/components/admin/partner-leads/PartnerLeadFilterChips.tsx
  - customer-home/client/src/components/admin/partner-leads/PartnerLeadFilterChips.test.tsx
  - customer-home/client/src/components/admin/partner-leads/partnerLeadTexts.ts
  - customer-home/client/src/components/admin/partner-leads/PartnerLeadHistory.tsx
  - customer-home/client/src/components/admin/partner-leads/PartnerLeadDetailSections.tsx
  - customer-home/client/src/components/admin/partner-leads/sj3.test.tsx
  - customer-home/client/src/lib/partnerLeadsText.ts
  - customer-home/client/src/pages/AdminPartnerLeads.tsx
  - customer-home/client/src/lib/adminNavGroups.ts
  - customer-home/client/src/lib/adminNavGroups.test.ts
  - customer-home/client/src/locales/ko.json
  - customer-home/client/src/components/admin/ComplianceFlags.tsx
  - customer-home/client/src/lib/referralLink.ts
  - customer-home/client/src/pages/AdminPartnerAnalytics.tsx
  - customer-home/client/src/pages/AdminPartnerCampaigns.tsx
  - customer-home/client/src/pages/adminPartner/CampaignFunnelSection.tsx
  - customer-home/client/src/pages/AdminPartnerSiteSettings.tsx
  - customer-home/client/src/lib/adminHelp/screens/partners.ts
  - customer-home/scripts/admin-qa/scenarios/routes-all.mjs
  - customer-home/server/db/partnerAutoIssue.ts
  - customer-home/server/partnerAutoIssue.test.ts
  - _prod_batches/REPORT_PL-SJ3.md
owns_source: 클로드 확인(main a5c76fb, grep) — PartnerLeadRow.tsx:54 골든타임 배지 "직장인 골든 (17:30~18:30)"/"주부 골든 (14:00~15:30)", :56 "결과 미정", :72 "파트너 거절" / PartnerLeadFilterChips.tsx:100-108 "상담 결과 필터"·"결과: 전체"·"결과 미정"(시험 PartnerLeadFilterChips.test.tsx:54 getByLabelText("상담 결과 필터")) / partnerLeadTexts.ts:59 recommenderCode "추천 코드", :68 approvedCodePrefix "추천인 코드: ", :69 rejectedStatus "가입 거절됨", :79 assigneeLabel "담당 상담원", :81 resultLabel "상담 결과", :33 toastMemoSaved "상담 메모가 저장되었습니다.", :86 notePlaceholder "상담 내용과 다음 조치를 기록하세요.", :96 emptyDesc "…상세 상담 내역과 세컨드잡 승인…", :116-122 CONSULTATION_RESULT_OPTIONS(상담 예정/관심 있음/보류/관심 없음/전환 완료 — 서버 enum server/db/partnerTypes.ts:6 과 shared/partnerStage.ts 가 "보류"·"관심 없음" 값에 의존) / PartnerLeadHistory.tsx:34 "상담 및 변경 이력", :36 작성자 기본값 / lib/partnerLeadsText.ts:6 "'정식 파트너 승인'" (버튼 이름은 '정식 승인') / 제목 AdminPartnerLeads.tsx:197·adminNavGroups.ts:59·ko.json:1852 "세컨드잡 리드"(시험 adminNavGroups.test.ts:19·30, QA 시나리오 scripts/admin-qa/scenarios/routes-all.mjs:28 expectHeading, 서버 알림 server/db/partnerAutoIssue.ts:121 "…세컨드잡 리드 화면에서…" 와 그 시험 server/partnerAutoIssue.test.ts:362) / ko.json:984 partnerReview.panelSubtitle "신분·계좌·교육 이수 검증 및 정식 승인/거절 처리", :986 compliance.title "확인 필요 문구", ComplianceFlags.tsx:31 토스트 `[${vars.status}]`(영문 FLAGGED/HELD/CLEARED 노출) / referralLink.ts:38 "추천인 코드 자동 발급"(실제는 대표 수동 발급 partnerAdmin.ts referral.manual_issue) / AdminPartnerAnalytics.tsx:13·38·49·89 "상담 버튼 클릭"·"상담 신청 데이터"·"상담 신청 건수" / AdminPartnerCampaigns.tsx:50·66·70·78·91 "리드·완료 전환"(PL-SJ2 로 기준이 승인 완료로 바뀜) / CampaignFunnelSection.tsx:43 / AdminPartnerSiteSettings.tsx:103·123·135·145 영문 키 노출 / 도움말 adminHelp/screens/partners.ts(/partner-leads :5-23, /partner-referrals :26-52, /partner-hub :55-80, sourceHash·reviewedAt).
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-SJ3 — 세컨드잡 관리 화면 문구를 '지원자' 기준으로

## 공통 규칙
owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. 한글은 파일 편집 도구로, 커밋 전 diff 에 `??` 없는지 확인. 200줄 규칙. **실패하는 시험 먼저**(sj3.test.tsx). 하네스 포그라운드. 커밋 항목별 `fix(coway): PL-SJ3-<번호> …` + REPORT(verify 원문 끝 40줄). **고객 상담 화면(/inbox·/customers 등) 문구는 한 글자도 바꾸지 마라** — ko.json 은 아래에 적은 키만. 서버에 저장되는 값(status·resultType·compliance status)은 그대로 두고 **화면 표시 라벨만** 바꾼다.

## 할 일
1. **지원자 목록·서랍(/partner-leads)**
   - PartnerLeadRow: 골든타임 배지(:54 와 그것을 그리는 부분) 삭제. "결과 미정" → "진행 미정". :72 "파트너 거절" → "탈락(거절)".
   - PartnerLeadFilterChips: aria-label·주석 "상담 결과 필터" → "지원 진행 결과 필터", "결과: 전체" → "진행 결과: 전체", "결과 미정" → "진행 미정". 시험 :54 라벨도 새 문구로.
   - partnerLeadTexts: recommenderCode "유입 추천코드", approvedCodePrefix "발급 추천코드: ", rejectedStatus "탈락(거절)", assigneeLabel "담당자", resultLabel "지원 진행 결과", toastMemoSaved "메모가 저장되었습니다.", notePlaceholder "지원자와 통화한 내용과 다음 조치를 기록하세요.", emptyDesc 의 "상세 상담 내역과" → "지원 내용 확인과".
   - 결과 선택지 표시 라벨: CONSULTATION_RESULT_OPTIONS **값은 그대로** 두고 `PARTNER_RESULT_LABELS = { "상담 예정": "면접·상담 예정", "관심 있음": "지원 의사 있음", "보류": "보류", "관심 없음": "지원 의사 없음", "전환 완료": "활동 시작" }` 를 partnerLeadTexts 에 추가, 선택지를 그리는 곳(PartnerLeadDetailSections·FilterChips·Row 의 결과칩)에서 option 글자만 이 라벨로(value 는 원래 값).
   - PartnerLeadHistory: "상담 및 변경 이력" → "지원·변경 이력", 작성자 기본값(상담원) → "담당자".
   - lib/partnerLeadsText.ts:6 "'정식 파트너 승인'" → "'정식 승인'".
2. **메뉴·제목**: "세컨드잡 리드" → "세컨드잡 지원자" — AdminPartnerLeads.tsx:197, adminNavGroups.ts:59, ko.json:1852, routes-all.mjs:28 expectHeading, partnerAutoIssue.ts:121 알림 문구(…세컨드잡 지원자 화면에서…)와 그 시험 :362, adminNavGroups.test.ts:19·30.
3. **심사·이상 징후(ko.json·ComplianceFlags)**: ko.json:984 → "심사 의견 기록 (실제 승인은 '정식 승인' 버튼)", :986 → "추천 코드 이상 징후". ComplianceFlags 화면에 보이는 상태 FLAGGED/HELD/CLEARED 를 "확인 필요"/"보류 중"/"해제됨" 표시로(값은 그대로), 토스트 `[${vars.status}]` 도 한글 라벨로.
4. **추천인 실적·허브**: referralLink.ts:38 → "추천인 코드 발급". AdminPartnerAnalytics :13 "신청 버튼 클릭", :38·:49 "상담 신청 데이터" → "지원 신청 데이터", :89 "…추천인 코드를 통해 유입된 상담 신청 건수입니다." → "…추천인 코드로 들어온 고객 상담 건수입니다."(이 숫자는 고객 상담이다). AdminPartnerCampaigns: "캠페인 리드" → "지원자 수", "완료 전환" → "승인 전환", "완료 전환당 광고비" → "승인 전환당 광고비", :50·:91 의 "완료 전환" → "승인 전환". CampaignFunnelSection:43 "상담 신청이 누적되면" → "지원 신청이 누적되면". AdminPartnerSiteSettings: :103 "문의 채널 및 메시지 제공자", :123 "히어로 수익 수치 및 단정 문구 근거", :135 "단정 문구 근거 메모 (비어 있으면 히어로 소득 미노출):", :145 "본인 렌탈 수수료 허용" (영문 키 괄호 제거, 저장 필드명은 그대로).
5. **도움말**: partners.ts 의 세 화면 문구를 바뀐 이름(세컨드잡 지원자·지원 진행 결과·[지원자 목록 엑셀 받기]·승인 전환)에 맞추고, 바뀐 화면마다 `MSYS_NO_PATHCONV=1 node scripts/admin-help-hash.mjs <경로>` 로 sourceHash·reviewedAt 갱신.
6. **시험 sj3.test.tsx**: Row 에 골든 배지 없음·"진행 미정", FilterChips 라벨 "지원 진행 결과 필터", 결과 선택지 option 글자 "지원 의사 없음" 이고 value "관심 없음", 이력 제목 "지원·변경 이력".

## 하지 마라 / 해도 된다
- 하지 마라: 서버 enum·저장 값 변경, 고객 화면 문구 변경, 세컨드잡 사이트(partners-recruiting) 수정, 발송 템플릿(partnerMessagingTypes) 변경, 감사 로그 라벨(adminAuditActionLabels·AdminAuditLogFilters) 변경.
- 해도 된다: 새 시험 파일, 바뀐 문구에 맞춰 기존 시험 기대값 갱신(단언 삭제 금지).
