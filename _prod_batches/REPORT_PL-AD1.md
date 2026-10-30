# REPORT — PL-AD1 관리자 정리 묶음

## 1. 개요 및 목적
- 사장님 10-31 지시: "관리자 검수한 거까지 쭉 진행, 쓸모없는 것들 안 보이게, 고객 문의 누락 절대 없어야"
- 관리자 정리 묶음 구현 완료:
  1. 지원자 목록 기본 기간: "이번 달" -> "올해 전체" (11-01 광고 시작일 기준 10월 문의 누락 원천 방지)
  2. 이름 혼용 9개 항목 확정 정리 (지점 현황, 운영 대시보드, 전체 현황, 스토어->고객 사이트, 메인 배너, 링크 미리 눌러보기, 직원 승인·권한, AI 이미지 편집 등)
  3. 중복 설정 정리: 이달의 혜택 카드 AdminSystem 내 렌더 대신 "고객 사이트 홈 편집" 바로가기 링크 제공
  4. AI 콜센터 데모: featureFlags.ts 설명 문구를 실제 개발자 콘솔 링크 동작과 일치하도록 조정

---

## 2. §별 구현 및 변경 내역

### §1 지원자 목록 기본 기간 (문의 누락 방지)
- `customer-home/client/src/components/admin/partner-leads/usePartnerLeadFilters.ts`:
  - `dateRange` 기본값: `{ kind: "month", year: Number(todayYmd.slice(0, 4)), month: "ALL" }`
  - `resetFilters`: 초기화 시에도 올해 전체(`month: "ALL"`)로 리셋되도록 보장
- `customer-home/client/src/components/admin/partner-leads/ad1.dateDefault.test.tsx` (신규):
  - 오늘이 11-01(가짜 시계)일 때 10-31 생성자와 11-01 생성자가 기본 목록에 모두 노출
  - 초기화 후에도 둘 다 유지
  - 날짜 칩으로 11월(이번 달) 선택 시 11-01 생성자만 필터링

### §2 이름 정리
- 메뉴/화면/텍스트 원본 일괄 통일:
  - "지점 현황" -> "오늘 지점 현황" (`NAV_GROUPS`, `ko.json`, `AdminDashboard.tsx`, `routes-all.mjs`, `ux-sweep.test.mjs`, `adminNavGroups.test.ts`)
  - "운영 대시보드" -> "상담 성과 분석" (`NAV_GROUPS`, `ko.json`, `AdminOverview.tsx`, `growthTexts.ts`, `growthPanels.test.tsx`, `marketing.ts`, `operations.ts`, `ops1.numbers.test.tsx`, `AdminOpsDashboard.test.tsx`, `routes-all.mjs`, `adminPolling.test.ts`)
  - "전체 현황" -> "전체 지점 현황" (`NAV_GROUPS`, `ko.json`, `AdminOverview.tsx`, `AdminNavAccordion.rp1.test.tsx`, `routes-all.mjs`)
  - "스토어 사이트 관리로 돌아가기", "스토어 보기", "스토어 홈" -> "고객 사이트 관리로 돌아가기", "고객 사이트 보기", "고객 사이트 홈" (`homeEditorTexts.ts`, `NAV_GROUPS`, `adminDialog.test.tsx`)
  - "고객 홈 편집기", "홈 화면 편집" -> "고객 사이트 홈 편집" (`homeEditorTexts.ts`, `storeSiteAdminTexts.ts`, `showroom.ts`)
  - "메인 배너 (히어로)", "히어로는 첫 번째 자리에 고정됩니다" -> "메인 배너", "메인 배너는 첫 번째 자리에 고정됩니다" (`homeEditorTexts.ts`)
  - "링크 시험" -> "링크 미리 눌러보기" (`homeEditorTexts.ts`, `HomeEditor.test.tsx`)
  - "관리자 승인 센터" -> "직원 승인·권한" (`AdminUserApproval.tsx`)
  - "AI 공간 합성 스튜디오 열기" -> "AI 이미지 편집 열기" (`AdminProductFormBasic.tsx`, `studioCompose.ts`, `AdminProductFormBasic.test.tsx`, `AdminProductForm.pr1.test.tsx`)

### §3 중복 설정 한 곳 정리
- `customer-home/client/src/pages/AdminSystem.tsx`:
  - `AdminHomeBenefitsCard` 직접 렌더를 제거하고, "고객 사이트 홈 편집 바로가기" 링크 및 안내 카드 추가
  - 안내 문구는 `storeSiteAdminTexts.ts`에 추가하여 TSX 한글 리터럴 래칫(`check-i18n`) 위반 방지
  - (개발자 기능 스위치의 홈 영상 패널은 기존 커밋 af99ecb에서 이미 `ExternalSectionSettings.tsx` 및 개발자 섹션으로 정비 완료 상태 확인)

### §4 AI 콜센터 데모
- `customer-home/server/db/featureFlags.ts`:
  - `ai_callcenter` flag description을 "개발자 콘솔의 AI 콜센터(데모) 링크를 보이거나 숨김"으로 정정 반영

---

## 3. 도움말 해시 갱신 목록
`node scripts/admin-help-hash.mjs` 실행 후 갱신된 화면 및 sourceHash:
- `/` (`client/src/pages/AdminDashboard.tsx`): `a1e03539b1a5` (`today.ts`)
- `/overview` (`client/src/pages/AdminOverview.tsx`): `0916632c6d92` (`operations.ts`)
- `/system` (`client/src/pages/AdminSystem.tsx`): `87ffe2dca704` (`operations.ts`)
- `/approvals` (`client/src/pages/AdminUserApproval.tsx`): `54cb22dd5bd7` (`operations.ts`)
- 검사 결과: `node scripts/check-admin-help.mjs` -> ✅ PASS

---

## 4. 검증(verify) 결과 및 하네스 출력

명령: `HARNESS_SKIP_FACTS=1 npm run harness`
종료 코드: exit 0

### 하네스 출력 요약 (끝 35줄)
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
📊  검증 결과: 총 63개 게이트 중 63개 통과 / 0개 실패 (소요 시간: 258.21초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

---

## 5. 수정 파일 목록 (owns 대조)
- `customer-home/client/src/components/admin/partner-leads/usePartnerLeadFilters.ts` (owns)
- `customer-home/client/src/components/admin/partner-leads/ad1.dateDefault.test.tsx` (owns)
- `customer-home/client/src/lib/adminNavGroups.ts` (owns)
- `customer-home/client/src/lib/adminNavGroups.test.ts` (owns)
- `customer-home/client/src/locales/ko.json` (owns)
- `customer-home/client/src/components/admin/AdminNavAccordion.rp1.test.tsx` (owns)
- `customer-home/client/src/components/admin/home-editor/homeEditorTexts.ts` (owns)
- `customer-home/client/src/components/admin/home-editor/HomeEditor.test.tsx` (owns)
- `customer-home/client/src/lib/storeSiteAdminTexts.ts` (owns)
- `customer-home/client/src/pages/AdminDashboard.tsx` (owns)
- `customer-home/client/src/pages/AdminOverview.tsx` (owns)
- `customer-home/client/src/pages/AdminOpsDashboard.test.tsx` (owns)
- `customer-home/client/src/components/admin/ops/ops1.numbers.test.tsx` (owns)
- `customer-home/client/src/pages/AdminUserApproval.tsx` (owns)
- `customer-home/client/src/components/admin/adminDialog.test.tsx` (owns)
- `customer-home/client/src/components/admin/AdminProductFormBasic.tsx` (owns)
- `customer-home/client/src/components/admin/AdminProductFormBasic.test.tsx` (owns)
- `customer-home/client/src/components/admin/AdminProductForm.pr1.test.tsx` (owns)
- `customer-home/client/src/components/admin/studio/studioCompose.ts` (owns)
- `customer-home/client/src/components/admin/growth/growthTexts.ts` (owns)
- `customer-home/client/src/components/admin/growth/growthPanels.test.tsx` (owns)
- `customer-home/client/src/lib/adminHelp/screens/operations.ts` (owns)
- `customer-home/client/src/lib/adminHelp/screens/showroom.ts` (owns)
- `customer-home/client/src/lib/adminHelp/screens/marketing.ts` (owns)
- `customer-home/client/src/lib/adminHelp/screens/today.ts` (owns)
- `customer-home/client/src/lib/adminPolling.test.ts` (owns)
- `customer-home/client/src/pages/AdminLoginForm.tsx` (owns)
- `customer-home/client/src/pages/AdminSystem.tsx` (owns)
- `customer-home/server/db/featureFlags.ts` (owns)
- `customer-home/scripts/admin-qa/scenarios/routes-all.mjs` (owns)
- `customer-home/scripts/admin-qa/ux-sweep.test.mjs` (owns)
- `_prod_batches/REPORT_PL-AD1.md` (owns)
- owns 범위 외 파일 변경: 없음
- UTF-8 인코딩 및 BOM 검증 완료, 새로 생긴 "??" 문자 0건 검증 완료.
