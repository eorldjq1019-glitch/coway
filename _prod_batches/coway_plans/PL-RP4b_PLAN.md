---
intent: PL-RP4b — PL-RP4(레인 c15ac55)가 운영 대시보드(/insights)·세컨드잡 운영(/partner-hub) 화면을 바꿔 관리자 도움말 원장 게이트(check-admin-help)가 "도움말 낡음" 2건으로 실패한다(클로드 계약 결함 — 도움말 원장을 owns 에 안 넣었다). 해시만 갱신하면 안 된다: 도움말 줄마다 minRole 이 있어 메뉴를 켠 상담원에게는 이번에 열린 탭의 도움말이 안 보인다. 열린 탭의 줄만 minRole "agent" 로 내리고 sourceHash·reviewedAt 을 갱신한다.
risk: low
owns:
  - customer-home/client/src/lib/adminHelp/screens/marketing.ts
  - customer-home/client/src/lib/adminHelp/screens/partners.ts
  - customer-home/client/src/lib/adminHelp/screensContent.test.ts
  - _prod_batches/REPORT_PL-RP4b.md
owns_source: 클로드 확인(레인 c:/tmp/plrp4, HEAD c15ac55) — `node scripts/check-admin-help.mjs` 실패 원문 "도움말 낡음: /insights — client/src/pages/AdminOpsDashboard.tsx", "도움말 낡음: /partner-hub — …PromoLinkForm.tsx, PromoLinkList.tsx, AdminPartnerHub.tsx". 원장 위치 `git grep -n -E 'route: "/(insights|partner-hub)"' -- client/src/lib/adminHelp/screens` → marketing.ts:4-20, partners.ts:56-83. 도움말을 단언하는 시험 `git grep -l -E "adminHelp/screens|SCREEN_HELP" -- '*.test.ts' '*.test.tsx'` → screensContent.test.ts(:30 /partner-hub 탭 이름 단언), showroomRemnants.test.ts(문구 잔재 검사 — 바꾸지 마라).
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-RP4b — RP4 로 열린 탭의 도움말 직급을 맞추고 해시 갱신

이 레인(c:/tmp/plrp4)에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지, 모든 명령 포그라운드. 문구 자체는 바꾸지 마라(직급 값·해시·날짜만). 커밋 `docs(coway): PL-RP4b 도움말 직급·해시 갱신` + REPORT.

## 할 일
1. `client/src/lib/adminHelp/screens/marketing.ts` 의 `"/insights"` 항목: tasks 3줄과 cautions 중 "조회 기간은 최대 92일…" 줄의 `minRole: "manager"` → `minRole: "agent"`. "방문 통계는 본사 전체 보기에서만…"·"지점 선택 목록에서 본사 단위는…" 두 줄은 지점 선택(대표 전용) 설명이라 그대로 둔다.
2. `client/src/lib/adminHelp/screens/partners.ts` 의 `"/partner-hub"` 항목: tasks 중 "운영 분석 —", "콘텐츠 스튜디오 —", "추천 캠페인 —", "프로모션 링크에 이름을 붙여…" 4줄과 cautions 중 "탭 안의 저장 및 삭제 작업은…", "캠페인 지원자 CSV 파일에는…" 2줄의 `minRole: "manager"` → `"agent"`. "발송 준비 목록 —" 줄과 "문자 기능(sms_send)…" 줄은 manager 그대로(발송 탭은 팀장 이상 유지). president 줄은 전부 그대로.
3. customer-home 폴더에서 `node scripts/admin-help-hash.mjs /insights`, `node scripts/admin-help-hash.mjs /partner-hub` 를 실행해 나온 값으로 두 항목의 `sourceHash` 를 바꾸고 `reviewedAt: "2026-10-24"` 로.
4. `client/src/lib/adminHelp/screensContent.test.ts` 에 시험 1개 추가: `/partner-hub` 의 "운영 분석"·"콘텐츠 스튜디오"·"추천 캠페인" 줄은 minRole "agent", "발송 준비 목록" 줄은 "manager". `/insights` tasks 3줄은 전부 "agent". 기존 시험은 바꾸지 마라.
5. `node scripts/check-admin-help.mjs` exit 0 확인 후 verify 를 포그라운드로 끝까지 실행해 exit 0. REPORT 에 바꾼 줄 수(항목별), 새 해시 두 개, verify 끝 30줄.

## 하지 마라 / 해도 된다
- 하지 마라: 도움말 문구 수정, 다른 화면 항목 수정, check-admin-help.mjs·admin-help-hash.mjs 수정, showroomRemnants.test.ts 수정.
- 해도 된다: 위 줄들의 minRole 값·sourceHash·reviewedAt 교체, screensContent.test.ts 에 시험 추가.
