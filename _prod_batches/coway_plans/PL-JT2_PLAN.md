---
intent: PL-JT2 — 사장님 10-31 지적 2건(관리자). ① 관리자 메뉴·화면 제목이 아직 "세컨드잡"(사이드바 그룹 "세컨드잡", "세컨드잡 지원자", "세컨드잡 운영") — 고객 사이트 브랜드가 장팀장렌탈이므로 관리자 화면에 보이는 "세컨드잡" 문구를 "장팀장렌탈" 로 바꾼다 ② 지원자 목록에 언제(날짜·시·분) 지원했는지 안 보인다 — 행에 접수 일시(KST)를 보인다.
bundle: 사장님이 같은 관리자 화면(세컨드잡 지원자)을 보며 연달아 지적한 2건을 묶었다. 같은 저장소, 파일 겹침은 partnerLeadTexts 하나.
risk: low
owns:
  - customer-home/client/src/components/admin/AdminCommissionTableCard.tsx
  - customer-home/client/src/components/admin/AdminInboxExportButton.sj1.test.tsx
  - customer-home/client/src/components/admin/AdminPartnerCareerSection.tsx
  - customer-home/client/src/components/admin/AdminPartnerCommissionTab.empty.test.tsx
  - customer-home/client/src/components/admin/AdminPartnerCommissionTab.test.tsx
  - customer-home/client/src/components/admin/AdminPartnerCommissionTab.tsx
  - customer-home/client/src/components/admin/AdminPartnerHeroCopyCard.tsx
  - customer-home/client/src/components/admin/AdminPartnerHeroSection.tsx
  - customer-home/client/src/components/admin/AdminReferralSettlementCard.tsx
  - customer-home/client/src/components/admin/PartnerReviewPanel.tsx
  - customer-home/client/src/components/admin/charts/FunnelBars.tsx
  - customer-home/client/src/components/admin/kanban/kanbanDrop.test.ts
  - customer-home/client/src/components/admin/kanban/kanbanDrop.ts
  - customer-home/client/src/components/admin/lpw.heroCopyCard.test.tsx
  - customer-home/client/src/components/admin/partner-leads/PartnerLeadDetail.test.tsx
  - customer-home/client/src/components/admin/partner-leads/partnerLeadTexts.ts
  - customer-home/client/src/components/admin/px3.test.tsx
  - customer-home/client/src/lib/adminHelp/screens/operations.ts
  - customer-home/client/src/lib/adminHelp/screens/partners.ts
  - customer-home/client/src/lib/adminNav.test.ts
  - customer-home/client/src/lib/adminNavGroups.test.ts
  - customer-home/client/src/lib/adminNavGroups.ts
  - customer-home/client/src/lib/auditLogText.ts
  - customer-home/client/src/lib/confirmTexts.ts
  - customer-home/client/src/lib/partnerWithdrawTexts.ts
  - customer-home/client/src/lib/referralLink.ts
  - customer-home/client/src/lib/rewardTexts.ts
  - customer-home/client/src/locales/ko.json
  - customer-home/client/src/pages/AdminPartnerAnalytics.tsx
  - customer-home/client/src/pages/AdminPartnerCampaigns.tsx
  - customer-home/client/src/pages/AdminPartnerContent.tsx
  - customer-home/client/src/pages/AdminPartnerFrontend.tsx
  - customer-home/client/src/pages/AdminPartnerHub.rp4.test.tsx
  - customer-home/client/src/pages/AdminPartnerHub.tsx
  - customer-home/client/src/pages/AdminPartnerLeads.test.tsx
  - customer-home/client/src/pages/AdminPartnerLeads.tsx
  - customer-home/client/src/pages/AdminPartnerSiteSettings.tsx
  - customer-home/client/src/pages/AdminPricingRules.tsx
  - customer-home/client/src/pages/lp8a.adminNames.test.tsx
  - customer-home/scripts/admin-qa/scenarios/routes-all.mjs
  - customer-home/scripts/admin-qa/uxTabTargets.mjs
  - customer-home/client/src/components/admin/partner-leads/PartnerLeadRow.tsx
  - customer-home/client/src/components/admin/partner-leads/jt2.leadRowCreatedAt.test.tsx
  - customer-home/client/src/pages/jt2.adminBrandName.test.ts
  - _prod_batches/REPORT_PL-JT2.md
owns_source: 클로드 확인 — git grep -l 세컨드잡 client/src(css 제외) 39개와 QA 대상 routes-all.mjs:28,30,35(expectHeading 세컨드잡 지원자·운영·운영 분석)·uxTabTargets.mjs:10(탭 이름 세컨드잡 제품 단가). adminNavGroups.ts:57 그룹 title 세컨드잡, :59 세컨드잡 지원자, :61 세컨드잡 운영. ko.json:1846,1858,1860 역할 메뉴 권한 이름, :1440-1441 내보내기. PartnerLeadRow.tsx:63-67 이름·전화 칸, lead.createdAt 타입은 :32 Date 또는 string. KST 포맷 함수 fmtKst 는 client/src/lib/adminDate.ts:24(PartnerLeadDetailPanel.tsx:12,101 에서 이미 사용).
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-JT2 — 관리자 "세컨드잡" → "장팀장렌탈", 지원자 행에 접수 일시

이 레인에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. **npm run harness·전체 npm test·QA 레인을 돌리지 마라, 백그라운드 실행 금지** — 아래 단독 시험만 포그라운드로. 전체 검증은 클로드가 한다. 한글은 Edit 도구나 node 스크립트(utf-8)로 써라 — 셸 리다이렉트로 한글을 쓰면 ?? 로 깨진다. 커밋 `feat(coway): PL-JT2 관리자 세컨드잡 명칭을 장팀장렌탈로·지원자 행 접수 일시` + REPORT.

## 할 일 (실패하는 시험 먼저)
1. 새 시험 `client/src/pages/jt2.adminBrandName.test.ts`: owns 의 비시험 소스(.ts/.tsx/.json, scripts 두 개 포함)를 fs 로 읽어 "세컨드잡" 이 0회임을 단언, adminNavGroups 의 partners 그룹 title === "장팀장렌탈", 라벨에 "장팀장렌탈 지원자"·"장팀장렌탈 운영" 포함 단언. 먼저 실패 확인.
2. 새 시험 `client/src/components/admin/partner-leads/jt2.leadRowCreatedAt.test.tsx`: PartnerLeadRow 를 createdAt "2026-10-31T05:07:00Z"(KST 14:07) 로 렌더 → 행 안에 "10. 31." 와 "14:07" 이 들어 있는 접수 일시 요소(`.lead-created-at`)가 있다. createdAt 이 잘못된 값("x")이면 "-" 가 아니라 요소를 렌더하지 않는다. 먼저 실패 확인.
3. 이름 바꾸기: owns 의 비시험 소스에서 화면에 보이는 문자열 "세컨드잡" 을 "장팀장렌탈" 로 바꾼다(node 스크립트로 일괄 치환 후 diff 확인 가능). 주석·변수명·키·id·menuId·라우트 경로는 바꾸지 마라(문자열 값만). "세컨드잡(파트너)" 처럼 괄호 설명이 붙은 것은 "장팀장렌탈(파트너)". routes-all.mjs expectHeading, uxTabTargets.mjs 탭 이름도 같은 새 이름으로 맞춘다.
4. owns 의 기존 시험(.test.)에서 옛 문구 "세컨드잡" 을 단언하는 곳은 새 문구로 고친다. **단언을 지우지 말고 기대 문자열만 바꿔라.** 단, 시험의 목 데이터(서버가 주는 값 흉내)는 서버를 안 바꾸므로 그대로 둔다. lp8a.adminNames.test.tsx 의 `not.toContain("세컨드잡 운영 허브")` 같은 부재 단언은 새 이름 기준("장팀장렌탈 운영 허브")으로 바꾸고 유지.
5. PartnerLeadRow.tsx: 이름·전화 칸(:63-67) 전화 링크 바로 아래에 `<small className="lead-created-at">접수 {fmtKst(lead.createdAt, { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false })}</small>` — createdAt 이 비었거나 날짜로 못 바꾸면 렌더하지 않는다. fmtKst 는 `@/lib/adminDate` 에서 import. 스타일은 기존 `small` 과 같게(새 색 하드코딩 금지).
6. 단독 시험 포그라운드: `npx vitest run client/src/pages/jt2.adminBrandName.test.ts client/src/components/admin/partner-leads/jt2.leadRowCreatedAt.test.tsx` 그리고 owns 의 기존 시험 파일 전부를 경로로 지정해 `npx vitest run <파일들> --testTimeout=20000`, 그리고 `npx tsc --noEmit -p .` 통과 → owns 파일만 경로 지정 add → 커밋(빠뜨리지 마라) → REPORT(바꾼 파일 수·치환 건수·남은 "세컨드잡" 0 확인 명령 출력).

## 하지 마라 / 해도 된다
- 하지 마라: server/·shared/·partners-recruiting 수정(서버 문구·약관 기본값·랜딩 글자 목록은 이번 범위 밖), css 주석 수정, QA 도구 본체 수정, 시험 단언 삭제·완화, 시드 데이터 수정.
- 해도 된다: owns 안 화면 문자열 치환, 시험 기대 문자열 갱신, 행에 접수 일시 한 줄.
