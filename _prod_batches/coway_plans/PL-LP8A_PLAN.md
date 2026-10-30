---
intent: PL-LP8A — 사장님 10-30 "관리자에 이상한 이름, 안 쓰는 탭 전부 찾아라"(서브 조사 2건). 이번 계약은 **결정이 필요 없는 이름·안내문 정리**만 — 같은 곳을 4가지로 부르는 이름 통일, 영어·개발 용어 제거, 틀린 placeholder, 실제와 다른 설명, 늘 "정상"만 보이는 거짓 상태 표시 제거. 살릴지 정해야 하는 항목(커리어 카드·히어로 슬라이드 이미지·수익 수치·본인 렌탈·메시지 제공자)은 이번 범위 밖(사장님 결정 후 별도).
risk: low
owns:
  - customer-home/client/src/pages/AdminPartnerHub.tsx
  - customer-home/client/src/pages/AdminPartnerHub.test.tsx
  - customer-home/client/src/pages/AdminPartnerHub.rp4.test.tsx
  - customer-home/client/src/pages/AdminPartnerContent.tsx
  - customer-home/client/src/pages/AdminPartnerAnalytics.tsx
  - customer-home/client/src/pages/AdminPartnerCampaigns.tsx
  - customer-home/client/src/pages/AdminPartnerSiteSettings.tsx
  - customer-home/client/src/pages/AdminCustomers.tsx
  - customer-home/client/src/pages/AdminShell.tsx
  - customer-home/client/src/pages/AdminPricingRules.tsx
  - customer-home/client/src/pages/AdminReferralPerformance.tsx
  - customer-home/client/src/components/admin/charts/FunnelBars.tsx
  - customer-home/client/src/components/admin/AdminPartnerHeroSection.tsx
  - customer-home/client/src/lib/adminNavGroups.ts
  - customer-home/client/src/lib/adminNavGroups.test.ts
  - customer-home/client/src/locales/ko.json
  - customer-home/client/src/lib/adminHelp/screens/partners.ts
  - customer-home/client/src/lib/adminHelp/screens/today.ts
  - customer-home/client/src/lib/adminHelp/screens/operations.ts
  - customer-home/client/src/lib/adminHelp/screensContent.test.ts
  - customer-home/scripts/admin-qa/scenarios/routes-all.mjs
  - customer-home/scripts/admin-qa/uxTabTargets.mjs
  - customer-home/client/src/pages/lp8a.adminNames.test.tsx
  - _prod_batches/REPORT_PL-LP8A.md
owns_source: 클로드 확인(main, 서브 조사 2건 + git grep -F 로 문자열별 파일 열거). AdminPartnerHub.tsx:18 탭 "콘텐츠 스튜디오"(AdminPartnerContent.tsx:167 제목도)·:51 "세컨드잡 운영 허브"·:55 "세컨드잡 리크루팅 & 운영 설정 허브". AdminPartnerSiteSettings.tsx:86 설명 "공개 세컨드잡 페이지의 채널, 히어로 수익 수치 및 수수료 정책…"·:136 "최고 수익" 입력 placeholder 가 "https://pf.kakao.com/..."(카카오 칸 복붙). FunnelBars.tsx:27 "파트너스 지원 완료". AdminPartnerAnalytics.tsx:63·AdminPartnerCampaigns.tsx:141 "파트너 사이트 …". AdminCustomers.tsx:40 브라우저 제목 "상담 관리 & 시스템 연동"·:49 "상담 전환 및 시스템 운영 관리"·:50 "결합할인·제휴카드 CMS, 개발자 전용 API 연동을 관리합니다"(실제 탭은 칸반·고객 목록·방문 설치 일정). AdminShell.tsx:104-106 사이드바 하단 고정 "시스템 정상" 초록 점(서버 상태와 무관한 상수). AdminPartnerHeroSection.tsx:154 "Firestore 데이터를 확인하고 있습니다". AdminPricingRules.tsx:101 탭 "전역 정책 & 특판코드". adminNavGroups.ts:60 "추천인 실적 & 정산"·:69 "직원 승인·권한·OTP"(ko.json:1859·1863 같은 문자열, adminNavGroups.test.ts:34 단언, AdminReferralPerformance.tsx 제목). QA 시나리오가 문자열로 찾는 곳: scripts/admin-qa/scenarios/routes-all.mjs("세컨드잡 운영 허브"·"콘텐츠 스튜디오"·"상담 전환 및 시스템 운영 관리"), scripts/admin-qa/uxTabTargets.mjs:8·:11(탭 이름 목록). 관리자 도움말 해시 원천: partners.ts 의 sourceFiles 에 AdminPartnerHub.tsx·AdminReferralPerformance.tsx, today.ts 에 AdminCustomers.tsx, operations.ts 에 AdminPricingRules.tsx — 이 파일을 바꾸면 `node scripts/admin-help-hash.mjs <경로>` 로 해시 갱신 필요, 검사 `node scripts/check-admin-help.mjs`.
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-LP8A — 관리자 이름·안내문 정리(결정 불필요분)

이 레인에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. **모든 명령은 포그라운드로 끝날 때까지 기다려라.** 한글은 파일 편집 도구로(셸로 쓰면 ?? 로 깨진다 — 커밋 전 diff 에 "??" 없는지). 모든 .ts/.tsx 200줄 이하. 커밋 `fix(coway): PL-LP8A 관리자 이름·안내문 정리(세컨드잡 운영 통일·거짓 상태 표시 제거)` + REPORT.

## 바꿀 글자 (확정 — 그대로 쓴다)
| 위치 | 지금 | 바꿀 글자 |
|---|---|---|
| AdminPartnerHub.tsx:51·:55 | 세컨드잡 운영 허브 / 세컨드잡 리크루팅 & 운영 설정 허브 | 세컨드잡 운영 / 세컨드잡 운영 |
| 허브 탭 + AdminPartnerContent.tsx:167 | 콘텐츠 스튜디오 | 공개 콘텐츠 |
| AdminPartnerSiteSettings.tsx:86 설명 | 공개 세컨드잡 페이지의 채널, 히어로 수익 수치 및 수수료 정책… | 세컨드잡 사이트의 첫 화면 문구·연락 방법·카카오 채널·신청 요일을 설정합니다. |
| AdminPartnerSiteSettings.tsx:136 "최고 수익" placeholder | https://pf.kakao.com/... | 예: 월 320만원 |
| FunnelBars.tsx:27 | 파트너스 지원 완료 | 세컨드잡 지원 완료 |
| AdminPartnerAnalytics.tsx:63·AdminPartnerCampaigns.tsx:141 | 파트너 사이트 | 세컨드잡 사이트 |
| AdminCustomers.tsx:40·:49 | 상담 관리 & 시스템 연동 / 상담 전환 및 시스템 운영 관리 | 상담 관리 / 상담 관리 |
| AdminCustomers.tsx:50 | 결합할인·제휴카드 CMS, 개발자 전용 API 연동을 관리합니다 | 상담 진행 현황·고객 목록·방문 설치 일정을 관리합니다. |
| AdminPartnerHeroSection.tsx:154 | Firestore 데이터를 확인하고 있습니다 | 불러오는 중입니다 |
| AdminPricingRules.tsx:101 탭 | 전역 정책 & 특판코드 | 공통 할인 정책·특판 코드 |
| adminNavGroups.ts:60·ko.json·AdminReferralPerformance 제목 | 추천인 실적 & 정산 | 추천인 실적·정산 |
| adminNavGroups.ts:69·ko.json | 직원 승인·권한·OTP | 직원 승인·권한·2단계 인증 |
| AdminShell.tsx:104-106 | 고정 "시스템 정상" 초록 점 | 삭제(그 요소만 — 실제 상태와 무관한 거짓 표시) |

## 할 일
1. 시험 먼저 — 새 `lp8a.adminNames.test.tsx`: 위 표의 "바꿀 글자" 가 각 화면에 보이고 "지금" 글자가 없음(렌더가 무거운 화면은 소스 원문 검사로 대신 — 어떤 방식인지 REPORT 에), AdminShell 렌더에 "시스템 정상" 없음. 실패 확인.
2. 위 표대로 바꾼다. 문자열이 정확히 그 줄에 없으면 git grep -F 로 찾아 같은 뜻의 자리만 바꾸고 REPORT 에 실제 줄 번호.
3. 기존 시험·QA 시나리오(owns 에 있는 AdminPartnerHub.test·rp4.test·adminNavGroups.test·screensContent.test·routes-all.mjs·uxTabTargets.mjs)는 **기대 문자열만** 새 글자로(단언 삭제 금지).
4. 관리자 도움말: partners.ts·today.ts·operations.ts 안의 같은 옛 이름("콘텐츠 스튜디오"·"파트너 사이트" 등)을 새 이름으로. 바뀐 원천 파일(AdminPartnerHub·AdminReferralPerformance·AdminCustomers·AdminPricingRules)마다 `node scripts/admin-help-hash.mjs <해당 화면 경로>` 로 sourceHash 갱신·reviewedAt "2026-10-31". `node scripts/check-admin-help.mjs` exit 0.
5. `git grep -nF "콘텐츠 스튜디오"`·`"세컨드잡 운영 허브"`·`"파트너스 지원 완료"`·`"https://pf.kakao.com/..."`(최고 수익 칸)·`"시스템 정상"` 을 customer-home/client/src·scripts/admin-qa 에서 0줄(테스트 기대값 제외 없이 0) → verify 포그라운드 끝까지 exit 0 → owns 파일만 경로 지정 add → 커밋(빠뜨리지 마라). REPORT 에 바꾼 줄·해시·verify 끝 30줄.

## 하지 마라 / 해도 된다
- 하지 마라: 탭 삭제·숨김, "세컨드잡 홈 화면" 탭·커리어 카드·히어로 슬라이드·수익 수치 칸의 동작이나 제목 변경(결정 대기), 메뉴 구조·권한 변경, 기능 스위치 변경.
- 해도 된다: 위 표의 글자 교체, 거짓 상태 점 삭제, 시험·QA 기대값 교체, 도움말 문구·해시 갱신.
