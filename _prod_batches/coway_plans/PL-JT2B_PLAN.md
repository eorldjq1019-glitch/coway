---
intent: PL-JT2B — PL-JT2(e534e74, 레인 jt2) 2차. 클로드가 돌린 하네스에서 JT2 때문에 생긴 실패 3건(다른 1건 npm audit 는 PL-JT3 가 고침)을 고친다.
risk: low
owns:
  - customer-home/client/src/components/admin/partner-leads/PartnerLeadRow.tsx
  - customer-home/client/src/components/admin/partner-leads/partnerLeadTexts.ts
  - customer-home/client/src/components/admin/partner-leads/jt2.leadRowCreatedAt.test.tsx
  - customer-home/client/src/pages/AdminPartnerLeads.css
  - customer-home/client/src/lib/adminHelp/screens/partners.ts
  - customer-home/client/src/lib/adminHelp/screens/operations.ts
  - _prod_batches/REPORT_PL-JT2B.md
owns_source: 클로드 확인 — 하네스 출력 ① check-css-classes "정의 안 된 CSS 클래스 1건 PartnerLeadRow.tsx:71 (.lead-created-at)" 와 이 때문에 scripts/check-css-classes.test.mjs 의 실저장소 통과 단언 1건 실패 ② check-i18n "관리자 TSX 한글 (2074) 초과 2073" — PartnerLeadRow.tsx:72 의 접수 리터럴 ③ check-admin-help "도움말 낡음" 3건 /partner-leads(AdminPartnerLeads.tsx), /partner-hub(AdminPartnerHub.tsx 등), /pricing-rules(AdminPricingRules.tsx). 도움말 항목 partners.ts:5,58 과 operations.ts:77, 해시 명령 scripts/admin-help-hash.mjs. 행 글자 상수 partnerLeadTexts.ts:59 unspecifiedTime 옆. 행 CSS AdminPartnerLeads.css:35-37 lead-preferred-time.
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 2
prior_failure:
  - 새 className 을 쓰고 CSS 선언을 안 해 check-css-classes 게이트와 그 시험이 깨졌다
  - TSX 에 한글 리터럴을 직접 넣어 관리자 한글 래칫을 1 넘겼다 — 글자는 texts 상수로
  - 화면 문구를 바꾸고 도움말 sourceHash 를 갱신하지 않았다
open:
  - none
---

# PL-JT2B — JT2 하네스 실패 3건

이 레인(jt2, HEAD e534e74)에서 이어서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. **npm run harness·전체 npm test 를 돌리지 마라, 백그라운드 실행 금지.** 전체 검증은 클로드가 한다. 커밋 `fix(coway): PL-JT2B 접수 일시 CSS 선언·글자 상수·도움말 해시` + REPORT.

## 할 일
1. partnerLeadTexts.ts 에 `createdAtPrefix: "접수",` 추가(unspecifiedTime 옆). PartnerLeadRow.tsx:72 의 `접수` 리터럴을 `{PARTNER_LEAD_TEXTS.createdAtPrefix}` 로 교체(뒤 공백 유지). 렌더 결과 글자는 그대로.
2. AdminPartnerLeads.css 의 .lead-preferred-time 규칙 근처에 `.lead-created-at { display: block; margin-top: 2px; font-size: 11px; color: var(--admin-text-muted); white-space: nowrap; }` 추가. `--admin-text-muted` 가 이 파일이나 adminTokens.css 에 없으면 같은 파일에서 다른 small 글자가 쓰는 색 변수를 그대로 써라(새 hex 금지).
3. 도움말: partners.ts 의 /partner-leads·/partner-hub 항목, operations.ts 의 /pricing-rules 항목 문구를 확인(JT2 에서 이미 장팀장렌탈로 바뀌었는지, 지원자 목록에 접수 일시가 보인다는 한 줄이 필요하면 /partner-leads tasks 에 추가). 그다음 `node scripts/admin-help-hash.mjs /partner-leads`, `/partner-hub`, `/pricing-rules` 각각 포그라운드로 실행해 나온 값으로 그 항목의 sourceHash 를 바꾸고 reviewedAt 을 "2026-10-31" 로.
4. 포그라운드 확인: `node scripts/check-css-classes.mjs`, `node scripts/check-i18n.mjs`(없으면 package.json 의 check:i18n 스크립트), `node scripts/check-admin-help.mjs`(없으면 package.json 해당 스크립트) 가 각각 통과, `npx vitest run scripts/check-css-classes.test.mjs client/src/components/admin/partner-leads/jt2.leadRowCreatedAt.test.tsx --testTimeout=20000` 통과 → owns 파일만 경로 지정 add → 커밋(빠뜨리지 마라) → REPORT.

## 하지 마라 / 해도 된다
- 하지 마라: 게이트 스크립트·baseline·래칫 수치 수정(css-classes.baseline.json, i18n 기준값 포함), 다른 화면 수정.
- 해도 된다: 글자 상수 1개, CSS 규칙 1개, 도움말 해시·날짜와 한 줄.
