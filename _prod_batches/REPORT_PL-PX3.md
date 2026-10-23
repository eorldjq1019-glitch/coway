# PL-PX3 작업 보고서

## 1. 개요
- 작업 목표: 전체 실검수 1차 관리자 공통 화면 결함 정리 및 모바일/용어 순화/도움말 매핑
- 수행 내용:
  - 1. 권한 없음 화면: RoleGate 거부 카드 직책 라벨 한글화(`getRoleLabel(role)` 적용) 및 내 상담 목록 이동 버튼 추가.
  - 2. 세컨드잡 하위 6화면: `AdminNavAccordion` 활성 판정 및 `helpLogic.ts` getScreenHelp에서 6개 서브 경로를 `/partner-hub`로 매핑.
  - 3. 버튼·입력: `AdminPartnerContent.css` 자손 셀렉터(`.content-create button`), `AdminPartnerHeroSection` / `AdminPartnerCareerSection`의 `admin-btn` 공통 클래스 및 `.form-row` 래퍼 정비.
  - 4. 용어 순화: 영문 괄호 병기(eyebrow, headline, statLine, Alt, Eyebrow, Headline, specialCodes, slug) 제거, "e.g." -> "예:", 분류값 코드 숨김/title 속성 이동, "Top 3 Leaders" -> "상위 3명", "2분 자동 폴링" -> "2분마다 자동 새로고침", `ko.json` 문구 정리, 감사로그 라벨 맵에 `feature_flag.enable`/`disable` 추가 및 필터 괄호 코드 정리.
  - 5. 모바일: `.admin-branch-badge` 말줄임(`max-width: 40vw; ellipsis`), `NotificationBell` 768px 이하 fixed 패널, `AdminShell.css` `word-break: keep-all; overflow-wrap: anywhere;`, `AdminManualLeadModal` 경고 줄 `flexWrap: wrap`, `AdminCustomers` 탭 줄 가로 스크롤 허용.
  - 6. 세컨드잡 문자 화면: `AdminPartnerMessages.tsx` 중복 헤더 및 안내 블록 축소 정리.

## 2. 수정한 파일 목록 (owns 대조)
- customer-home/client/src/pages/AdminRoleGate.tsx
- customer-home/client/src/pages/AdminAuth.test.tsx
- customer-home/client/src/locales/ko.json
- customer-home/client/src/components/admin/AdminNavAccordion.tsx
- customer-home/client/src/lib/adminHelp/helpLogic.ts
- customer-home/client/src/lib/adminHelp/helpLogic.test.ts
- customer-home/client/src/pages/AdminPartnerContent.css
- customer-home/client/src/components/admin/AdminPartnerHeroSection.tsx
- customer-home/client/src/components/admin/AdminPartnerCareerSection.tsx
- customer-home/client/src/components/admin/AdminPartnerHeroCopyCard.tsx
- customer-home/client/src/pages/AdminPricingRules.tsx
- customer-home/client/src/lib/storeSiteAdminTexts.ts
- customer-home/client/src/components/admin/store-site/CategoryForm.tsx
- customer-home/client/src/components/admin/PartnerLeaderboard.tsx
- customer-home/client/src/pages/AdminDashboard.tsx
- customer-home/client/src/lib/adminHelp/screens/today.ts
- customer-home/client/src/lib/adminAuditActionLabels.ts
- customer-home/client/src/lib/adminAuditActionLabels.test.ts
- customer-home/client/src/components/admin/AdminAuditLogFilters.tsx
- customer-home/client/src/components/admin/AdminBranchSelector.css
- customer-home/client/src/components/admin/NotificationBell.tsx
- customer-home/client/src/pages/AdminShell.css
- customer-home/client/src/components/admin/AdminManualLeadModal.tsx
- customer-home/client/src/pages/AdminCustomers.tsx
- customer-home/client/src/pages/AdminPartnerMessages.tsx
- customer-home/client/src/components/admin/px3.test.tsx

## 3. 커밋 내역
- 1a8d84b fix(coway): PL-PX3-1 RoleGate 거부 카드 한글 직책 및 이동 버튼 보강
- 8d281b8 fix(coway): PL-PX3-2 세컨드잡 하위 6화면 메뉴 활성화 및 도움말 매핑
- 27a8edf fix(coway): PL-PX3-3 세컨드잡 관리자 버튼 클래스 및 폼 레이아웃 정비
- 870ed5f fix(coway): PL-PX3-4 관리자 화면 불필요한 영문 병기 및 용어 순화
- 924a9e4 fix(coway): PL-PX3-5 관리자 상단바 알림 및 모바일 반응형 가로 넘침 개선
- 0e03d5d fix(coway): PL-PX3-6 세컨드잡 문자 발송 미지원 안내 문구 단일화

## 4. 범위 밖이라 안 고치고 멈춘 사항 (계약 준수)
- PLAN.md 계약 규칙: "도움말 해시가 낡으면 MSYS_NO_PATHCONV=1 node scripts/admin-help-hash.mjs <경로> 로 owns 안 도움말만 갱신하고, owns 밖 도움말이 낡으면 REPORT 에 적고 멈춰라."
- owns 안 도움말인 `today.ts`의 `/` 및 `/customers`는 해시 갱신 완료(`2ac8552265f8`, `53443cac87c4`).
- 그러나 `/pricing-rules`의 도움말 정의 파일은 `customer-home/client/src/lib/adminHelp/screens/operations.ts`에 위치하며, 이는 PLAN.md의 `owns` 목록에 포함되어 있지 않습니다.
- 따라서 계약에 따라 owns 밖인 `operations.ts`는 임의 수정하지 않고 중단하여 보고합니다. (/pricing-rules 계산 해시: `493c91fb4390`)

## 5. verify 실행 결과 (하네스 출력 끝 30줄)
```
------------------------------------------------------------
📊  검증 결과: 총 63개 게이트 중 62개 통과 / 1개 실패 (소요 시간: 257.05초)
------------------------------------------------------------

🚨  [검증 실패] 1개 게이트에서 오류가 발생했습니다. 오류를 수정한 후 다시 실행하세요:

  - [1계층: 정적 무결성 & 타입 & 테스트 가드] 관리자 도움말 원장·낡음 (check-admin-help): 총 1건 위반:
  - 도움말 낡음: /pricing-rules — client/src/pages/AdminPricingRules.tsx 이 바뀌었습니다. 화면을 확인하고 문구를 고친 뒤 node scripts/admin-help-hash.mjs /pricing-rules 로 나온 값으로 sourceHash·reviewedAt 갱신
```
