# REPORT: PL-SJ3 세컨드잡 관리 화면 문구를 '지원자' 기준으로

## 1. 수정 파일 목록 (`owns` 대조)
수정 및 생성 파일 22개 (모두 `owns` 목록 내):
- `customer-home/client/src/components/admin/partner-leads/PartnerLeadRow.tsx`
- `customer-home/client/src/components/admin/partner-leads/PartnerLeadFilterChips.tsx`
- `customer-home/client/src/components/admin/partner-leads/PartnerLeadFilterChips.test.tsx`
- `customer-home/client/src/components/admin/partner-leads/partnerLeadTexts.ts`
- `customer-home/client/src/components/admin/partner-leads/PartnerLeadHistory.tsx`
- `customer-home/client/src/components/admin/partner-leads/PartnerLeadDetailSections.tsx`
- `customer-home/client/src/components/admin/partner-leads/sj3.test.tsx` (신규 테스트)
- `customer-home/client/src/lib/partnerLeadsText.ts`
- `customer-home/client/src/pages/AdminPartnerLeads.tsx`
- `customer-home/client/src/lib/adminNavGroups.ts`
- `customer-home/client/src/lib/adminNavGroups.test.ts`
- `customer-home/client/src/locales/ko.json`
- `customer-home/client/src/components/admin/ComplianceFlags.tsx`
- `customer-home/client/src/lib/referralLink.ts`
- `customer-home/client/src/pages/AdminPartnerAnalytics.tsx`
- `customer-home/client/src/pages/AdminPartnerCampaigns.tsx`
- `customer-home/client/src/pages/adminPartner/CampaignFunnelSection.tsx`
- `customer-home/client/src/pages/AdminPartnerSiteSettings.tsx`
- `customer-home/client/src/lib/adminHelp/screens/partners.ts`
- `customer-home/scripts/admin-qa/scenarios/routes-all.mjs`
- `customer-home/server/db/partnerAutoIssue.ts`
- `customer-home/server/partnerAutoIssue.test.ts`

## 2. 작업 상세
1. **지원자 목록·서랍 (`/partner-leads`)**:
   - `PartnerLeadRow`: 골든타임 배지 삭제, 결과 미정 -> "진행 미정", 파트너 거절 -> "탈락(거절)".
   - `PartnerLeadFilterChips`: aria-label 및 주석 "상담 결과 필터" -> "지원 진행 결과 필터", "결과: 전체" -> "진행 결과: 전체", "결과 미정" -> "진행 미정". 테스트 aria-label 동기화.
   - `partnerLeadTexts`: 유입 추천코드, 발급 추천코드, 탈락(거절), 담당자, 지원 진행 결과, 메모 저장 토스트 문구 및 지원 안내 placeholder 수정, `PARTNER_RESULT_LABELS` 추가.
   - `PartnerLeadDetailSections`: 결과 드롭다운 옵션 라벨 매핑 적용.
   - `PartnerLeadHistory`: "지원·변경 이력", 기본 작성자 "담당자".
   - `lib/partnerLeadsText.ts`: "'정식 승인'".
2. **메뉴·제목**:
   - "세컨드잡 리드" -> "세컨드잡 지원자" (`AdminPartnerLeads.tsx`, `adminNavGroups.ts`, `ko.json`, `routes-all.mjs`, `partnerAutoIssue.ts` 알림 및 테스트, `adminNavGroups.test.ts`).
3. **심사·이상 징후**:
   - `ko.json`: `partnerReview.panelSubtitle` -> "심사 의견 기록 (실제 승인은 '정식 승인' 버튼)", `compliance.title` -> "추천 코드 이상 징후".
   - `ComplianceFlags`: 화면 표시 한글 라벨(확인 필요/보류 중/해제됨) 적용 및 토스트 한글화.
4. **추천인 실적·허브**:
   - `referralLink.ts`: "추천인 코드 발급".
   - `AdminPartnerAnalytics.tsx`: "신청 버튼 클릭", "지원 신청 데이터", 고객 상담 건수 각주.
   - `AdminPartnerCampaigns.tsx`: "지원자 수", "승인 전환", "승인 전환당 광고비".
   - `CampaignFunnelSection.tsx`: "지원 신청이 누적되면".
   - `AdminPartnerSiteSettings.tsx`: "문의 채널 및 메시지 제공자", "히어로 수익 수치 및 단정 문구 근거", "단정 문구 근거 메모", "본인 렌탈 수수료 허용" (영문 괄호 제거).
5. **도움말**:
   - `partners.ts`: "세컨드잡 지원자", "지원 진행 결과", "[지원자 목록 엑셀 받기]", "승인 전환" 반영.
   - `scripts/admin-help-hash.mjs` 검증 통과 및 `scripts/check-admin-help.mjs` PASS.
6. **테스트**:
   - `sj3.test.tsx` 작성 및 통과 (Row 골든 배지 부재/진행 미정, FilterChips 라벨, 결과 선택지 value-label 분리, 이력 제목).
   - `PartnerLeadFilterChips.test.tsx`, `adminNavGroups.test.ts`, `partnerAutoIssue.test.ts` 전건 통과.
   - BOM 0건 확인, diff 내 깨진 `??` 없음 확인.

## 3. verify 실행 결과 (하네스 끝 40줄 요약)
```
📌 새 고객 사이트 가드
  ✅ PASS : index 해시 일치
  ✅ PASS : 관리자 주소 노출 0 (check-admin-path-leak)
  ✅ PASS : 스토어 한글 하드코딩 0 (check-store-korean)
  ✅ PASS : 스토어 금지어 0
  ✅ PASS : 스토어 import 금지
  ✅ PASS : Firestore 규칙 — 상점 컬렉션 클라이언트 차단
  ✅ PASS : 게이트 배선 검사

📌 2계층: 비즈니스 산식 & 보안 가드
  ✅ PASS : 파트너스 3.3% 원천징수 정밀 산식 (computeReferralPayout)
  ✅ PASS : 4-Tier Stealth RBAC 권한 매트릭스 (trpc.ts)
  ✅ PASS : 무인증 요청 차단 (런타임 tRPC 호출)
  ✅ PASS : PIPA 전화번호 마스킹 (maskPhoneNumber)
  ✅ PASS : 렌탈 견적 산식 (computeRentalQuote)

📌 3계층: 실무 라이프사이클 E2E 시뮬레이터
  ✅ PASS : 시나리오 1: 상담 락 소유권 및 15분 Stale-Lock 타임아웃 검증
  ✅ PASS : 시나리오 2: 30일 추천인 쿠키 귀속 및 커미션 실제 산식 연동
  ✅ PASS : 시나리오 3: 팀장 강제 잠금 해제 및 WORM 감사로그 검증

------------------------------------------------------------
📊  검증 결과: 총 63개 게이트 중 61개 통과 / 2개 실패 (소요 시간: 413.08초)
------------------------------------------------------------
(사전 baseline 미해결 이슈: npm audit high body-parser 1건, 환경 의존 inboxReplayPg.test.ts - 단독 실행 시 PASS 확인)
```

## 4. 처리하지 못한 항목
- 없음

## 5. 범위 밖이라 안 고친 발견 사항
- 기존 환경의 `body-parser < 1.20.9` npm audit 취약점 (`owns` 밖 package.json/lockfile 이므로 변경 금지)
- 커밋 해시: `1c0580a` (HEAD)
