---
intent: PL-PX3 — 전체 실검수 1차(_prod_batches/AUDIT_VISUAL_20261023.md PX3) 관리자 공통 화면 결함. **PL-RP1 합류 뒤 main 에서 디스패치**(AdminAuth.tsx·AdminNavAccordion.tsx·ko.json 겹침).
risk: low
owns:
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
  - _prod_batches/REPORT_PL-PX3.md
owns_source: 클로드 확인(main, 서브 조사 — 줄 번호는 RP1 합류 전 기준이니 grep 으로 다시 찾아라) — ① 권한 없음: RoleGate(PL-RP1 이 client/src/pages/AdminRoleGate.tsx 로 옮김) 의 거부 카드가 `<main className="admin-auth-page">` 만 반환(옆 메뉴 없음), 문구 `t("admin.auth.insufficientDesc",{targetLabel,role})` 에 영문 role, ko.json `"…(현재 직책: {role})"`, 한글 라벨 shared/roleLabels.ts getRoleLabel ② 세컨드잡 하위 6화면(/partner-content·-campaigns·-messages·-analytics·-frontend·-settings): AdminNavAccordion 활성 판정이 `currentPath === item.href` 정확 일치, 메뉴엔 /partner-hub 만 / 도움말 AdminHelpButton → getScreenHelp(location)(lib/adminHelp/helpLogic.ts:37) 키 없으면 null, screensContent.test.ts 가 키 수 고정이라 키 추가 금지 ③ 버튼: AdminPartnerContent.tsx:107-110 '공개 등록'이 div 안이라 CSS `.content-create > button`(AdminPartnerContent.css:33) 미적용, AdminPartnerHeroSection.tsx:138-140 '슬라이드 등록'·:101-103 '업로드' className 없음, :128-131 '정렬 순서' 입력에 `.form-row` 래퍼 없음(테두리 규칙 AdminPartnerFrontend.css:17-28), AdminPartnerCareerSection.tsx:98 `admin-outline`(다른 화면 CSS 에만 정의) ④ 용어: AdminPartnerHeroCopyCard.tsx:30·46·65 "(eyebrow)·(headline)·(statLine)", AdminPartnerHeroSection.tsx:115 "(Alt)"·:119 "(Eyebrow)"·:123 "(Headline)", AdminPartnerCareerSection.tsx:102 "(Alt)", AdminPricingRules.tsx:147 "(specialCodes)", storeSiteAdminTexts.ts:14·16 "(slug)", CategoryForm.tsx:90 placeholder "e.g. water-purifier"·:154 `{label} ({code})`, PartnerLeaderboard.tsx:48 "Top 3 Leaders", AdminDashboard.tsx:114·adminHelp/screens/today.ts:9 "2분 자동 폴링", ko.json:1401 `admin.drawer.leadIntelligence` "중복 방지 가드"(사용 AdminLeadDetailDrawer.tsx:98), ko.json:986 `compliance.title` "컴플라이언스", 감사 로그 라벨 맵 lib/adminAuditActionLabels.ts 에 `feature_flag.enable/disable` 없음(발생 server/routers/featureFlagsRouter.ts:63), AdminAuditLogFilters.tsx:54-64 라벨에 "(consultation.unmask_phone)" 같은 코드 ⑤ 모바일: AdminBranchSelector.css:1 `.admin-branch-badge` 말줄임 없음, NotificationBell.tsx:92-105 패널 `position:absolute; width:320px` 가 AdminShell.css:193·198-202 의 overflow 에 잘림, 전역 `word-break: keep-all` 없음, AdminManualLeadModal.tsx:145-151 경고 줄 flexWrap 없음, AdminCustomers.tsx:80-134 탭 줄 가로 넘침 ⑥ AdminPartnerMessages.tsx:110-122 같은 안내 3번 + "켜는 곳: 개발자 → 기능 스위치"(팀장·대표 못 들어감).
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-PX3 — 관리자 공통 화면 정리

owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. 한글은 파일 편집 도구로, 커밋 전 diff 에 `??` 없는지 확인. 200줄 규칙. **실패하는 시험 먼저**(px3.test.tsx). 하네스 포그라운드. 커밋 항목별 `fix(coway): PL-PX3-<번호> …` + REPORT(verify 원문 끝 30줄). 도움말 해시가 낡으면 `MSYS_NO_PATHCONV=1 node scripts/admin-help-hash.mjs <경로>` 로 owns 안 도움말만 갱신하고, owns 밖 도움말이 낡으면 REPORT 에 적고 멈춰라.

## 할 일
1. **권한 없음 화면**: 거부 카드 문구의 role 을 getRoleLabel(role) 한글로(예 "현재 직책: 상담원"). 카드 아래에 "왼쪽 메뉴로 돌아가기"(관리자 홈 링크) 외에 지금 쓸 수 있는 첫 메뉴 링크 하나. AdminShell 로 감싸는 것은 순환 import·시험 목 위험이 있으니 하지 마라. 시험: agent·president 거부 카드에 영문 role 없음.
2. **세컨드잡 하위 6화면**: AdminNavAccordion 에 `activeHrefOf(path)` — 위 6경로는 `/partner-hub` 로 보고 활성 표시·그룹 펼침. helpLogic.ts getScreenHelp 도 같은 6경로를 `/partner-hub` 도움말로(키 추가 금지). 시험: /partner-content 에서 '세컨드잡 운영' 활성, 도움말 반환값 = /partner-hub 것.
3. **버튼·입력**: AdminPartnerContent.css 셀렉터를 `.content-create button`(자손)으로. AdminPartnerHeroSection '슬라이드 등록'·'업로드', CareerSection '업로드' 에 관리자 공통 버튼 클래스(`admin-btn` 계열 — AdminButtons.css 에 있는 이름을 grep 해 쓴다). '정렬 순서' 입력을 `<div className="form-row">` 로 감싼다(Career 쪽 정렬 입력도 같으면 같이).
4. **용어**: 괄호 영문 병기 삭제 — "(eyebrow)"·"(headline)"·"(statLine)"·"(Alt)"·"(Eyebrow)"·"(Headline)"·"(specialCodes)"·"(slug)". "e.g. water-purifier" → "예: water-purifier". 분류값 표시 `{label} ({code})` → `{label}`(코드는 title 속성으로). "Top 3 Leaders" → "상위 3명". "2분 자동 폴링"(화면·도움말) → "2분마다 자동 새로고침". ko.json `admin.drawer.leadIntelligence` → "중복 접수 확인", `compliance.title` → "확인 필요 문구". adminAuditActionLabels.ts 에 `feature_flag.enable: "기능 켜기"`, `feature_flag.disable: "기능 끄기"`. AdminAuditLogFilters 라벨에서 괄호 코드 제거. 시험: 위 영문 단어가 해당 화면 렌더에 없음.
5. **모바일**: `.admin-branch-badge { max-width: 40vw; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }`. NotificationBell 패널은 768px 이하에서 `position: fixed; left: 8px; right: 8px; top: 64px; width: auto`(데스크톱 그대로). AdminShell.css `.admin-shell { word-break: keep-all; overflow-wrap: anywhere; }`. AdminManualLeadModal 경고 줄 `flexWrap: "wrap"`·span `minWidth: 0`. AdminCustomers 탭 줄 `overflowX: "auto"`·버튼 `flexShrink: 0; whiteSpace: "nowrap"`.
6. **세컨드잡 문자 화면**: AdminPartnerMessages.tsx 의 제목 아래 안내 블록(:112-118)을 지우고 ExperienceState 하나만, 설명은 "문자 발송 기능이 꺼져 있습니다. 켜려면 본사(개발 담당)에 요청하세요."

## 하지 마라 / 해도 된다
- 하지 마라: 권한 판정 로직 변경(RP1 소관), 도움말 화면 키 추가, 감사 로그 저장 형식 변경, 직원 이름 마스킹 추가.
- 해도 된다: 새 시험 파일, 기존 시험 기대값을 새 문구로 갱신.
