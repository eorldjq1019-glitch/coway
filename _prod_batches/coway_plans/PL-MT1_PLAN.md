---
intent: PL-MT1 — 관리자 표 4종이 모바일(375)에서 열이 찌그러져 글자가 한 글자씩 세로로 꺾인다(10-25 운영 실테스트 스크린샷, 사장님 "대충 만든 것 같다"). 앱에 표→카드 공통 방식이 없어 표마다 제각각이다. 공통 CSS 규칙 하나(`.admin-mtable` + td `data-label`)를 만들어 4개 표에 붙인다: 마케팅 동의 목록, 운영 대시보드 상담원 순위, 추천인 실적 표, 월별 파트너 정산 보드 행.
risk: low
owns:
  - customer-home/client/src/components/admin/adminMobileTable.css
  - customer-home/client/src/admin-main.tsx
  - customer-home/client/src/pages/AdminMarketingConsents.tsx
  - customer-home/client/src/components/admin/AgentPerformanceTable.tsx
  - customer-home/client/src/components/admin/ReferralPerformanceTable.tsx
  - customer-home/client/src/components/admin/partner-referrals/PerformanceRow.tsx
  - customer-home/client/src/components/admin/SettlementPartnerRow.tsx
  - customer-home/client/src/lib/adminHelp/screens/marketing.ts
  - customer-home/client/src/components/admin/mt1.mobileTable.test.tsx
  - _prod_batches/REPORT_PL-MT1.md
owns_source: 클로드 확인(main, 서브에이전트 조사 + grep) — 공통 표→카드 방식 없음(`data-label`·`admin-table` grep 0건). 마케팅 동의 AdminMarketingConsents.tsx:117-150 `<table className="amc-table">` 8열(CSS AdminMarketingConsents.css:62-86, @media 없음). 상담원 순위 AgentPerformanceTable.tsx:119-165 Tailwind 9열. 추천인 실적 ReferralPerformanceTable.tsx:52-61 `.partner-table` 7열 + PerformanceRow.tsx:51-153 셀(인라인 스타일, 코드 셀 :55-74 줄바꿈 없음). 정산 보드 행 SettlementPartnerRow.tsx:56-75 `flex justify-between` 줄바꿈 없음. 이 파일들을 import·원문 검사하는 시험: `git grep -l -E "AdminMarketingConsents|AgentPerformanceTable|ReferralPerformanceTable|PerformanceRow|SettlementPartnerRow" -- '*.test.*'` → 0건. admin-main.tsx 는 server/zodJitless.test.ts:29 가 "zodJitless 를 맨 먼저 import" 를 검사한다(새 import 는 그 뒤에). 도움말 원장: AdminMarketingConsents.tsx 만 marketing.ts:34(/marketing-consents) sourceFiles 에 있다 — 해시 갱신 필요. AdminOpsDashboard.tsx·AdminReferralPerformance.tsx 는 안 바꾼다.
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-MT1 — 모바일 표 공통 카드화 (표 4종)

이 레인에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지, 모든 명령 포그라운드. 한글은 파일 편집 도구로만. 커밋 `fix(coway): PL-MT1 모바일에서 표 글자가 한 글자씩 꺾이던 것 — 공통 카드 규칙(.admin-mtable)으로 마케팅 동의·상담원 순위·추천인 실적·정산 보드` + REPORT.

## 할 일 (순서대로)
1. **실패하는 시험 먼저** — `client/src/components/admin/mt1.mobileTable.test.tsx`(jsdom):
   - (a) `fs.readFileSync` 로 `adminMobileTable.css` 를 읽어 `@media (max-width: 640px)` 와 `.admin-mtable td::before` 와 `attr(data-label)` 가 있다.
   - (b) `admin-main.tsx` 원문에서 `adminMobileTable.css` import 가 있고, zodJitless import 보다 뒤에 있다(indexOf 비교).
   - (c) AgentPerformanceTable 을 상담원 1명 데이터로 렌더하면 `<table>` 에 class `admin-mtable` 가 있고, 본문 `td` 전부에 비어 있지 않은 `data-label` 이 있으며 그 값이 같은 열 `th` 글자와 같다(앞 2개 열만 비교해도 된다). 필요한 props·목은 컴포넌트를 읽고 맞춘다.
   - (d) `AdminMarketingConsents.tsx`·`ReferralPerformanceTable.tsx`·`PerformanceRow.tsx` 원문에 `admin-mtable` 또는 `data-label=` 가 있다(렌더가 무거우면 원문 검사로 충분).
   - (e) `SettlementPartnerRow.tsx` 원문의 행 컨테이너 className 에 `flex-wrap` 이 있다.
   단일 vitest(--testTimeout=20000)로 지금 실패 확인.
2. 새 파일 `client/src/components/admin/adminMobileTable.css`:
   ```css
   /* 관리자 표 모바일 카드화 — 표에 .admin-mtable, 각 td 에 data-label="열 이름" */
   @media (max-width: 640px) {
     .admin-mtable, .admin-mtable tbody, .admin-mtable tr, .admin-mtable td { display: block; width: 100%; }
     .admin-mtable thead { display: none; }
     .admin-mtable { min-width: 0 !important; }
     .admin-mtable tr { border: 1px solid var(--admin-card-border); border-radius: 12px; background: var(--admin-card); padding: 10px 12px; margin-bottom: 10px; }
     .admin-mtable td { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 6px 0 !important; border: none !important; text-align: right; white-space: normal; word-break: keep-all; }
     .admin-mtable td::before { content: attr(data-label); flex: 0 0 auto; color: var(--admin-text-muted); font-size: 12px; font-weight: 600; text-align: left; white-space: nowrap; }
     .admin-mtable td[data-label=""]::before { content: none; }
   }
   ```
3. `admin-main.tsx`: `import "./components/admin/adminFixes.css";` 바로 다음 줄에 `import "./components/admin/adminMobileTable.css";`. 다른 줄은 바꾸지 마라.
4. 표 4종에 적용(구조·데이터·핸들러 그대로, className 추가와 td 의 data-label 추가만):
   - `AdminMarketingConsents.tsx` 의 `<table className="amc-table">` → `className="amc-table admin-mtable"`, 각 td 에 해당 th 글자를 data-label 로(th 글자가 로케일 함수면 같은 함수 호출 결과를 넣는다).
   - `AgentPerformanceTable.tsx` 의 `<table …>` className 에 `admin-mtable` 추가, td 에 data-label. 순위 번호(#) 열은 `data-label="순위"`.
   - `ReferralPerformanceTable.tsx` 의 `.partner-table` 에 `admin-mtable` 추가, `PerformanceRow.tsx` 의 td 마다 data-label(ReferralPerformanceTable 의 th 글자와 같게). 코드 셀의 코드 글자 span 에 `whiteSpace: "nowrap"` 추가.
   - `SettlementPartnerRow.tsx` 행 컨테이너(56행 근처 `flex justify-between`)에 `flex-wrap gap-2` 추가, 금액·상태 묶음에 `whitespace-nowrap` 추가.
5. `client/src/lib/adminHelp/screens/marketing.ts` 의 `/marketing-consents` 항목: customer-home 폴더에서 `node scripts/admin-help-hash.mjs /marketing-consents` 로 나온 값으로 `sourceHash` 교체, `reviewedAt: "2026-10-25"`. 문구·다른 항목은 바꾸지 마라. `node scripts/check-admin-help.mjs` exit 0 확인.
6. 단일 vitest 통과 → `npx tsc --noEmit -p .`(포그라운드) → verify 포그라운드 끝까지 exit 0 → 커밋. REPORT 에 표별 바꾼 줄 수, 새 해시, verify 끝 30줄.

## 하지 마라 / 해도 된다
- 하지 마라: 표의 열 추가·삭제·순서 변경, 데이터·정렬·권한 로직 수정, 기존 CSS 파일(amc·partner·adminFixes) 수정, 다른 도움말 항목 수정, 하네스·검사 스크립트 수정, 테스트 환경 감지 분기.
- 해도 된다: 새 CSS·새 시험 파일, 위 className·data-label·nowrap 추가, 해시·날짜 교체.
