---
intent: PL-PX3b — PL-PX3(plpx3 6cefa8f) 클로드 검수에서 하네스 check-admin-help 1건 실패. PX3-4 가 가격 규칙 화면의 "(specialCodes)" 영문 병기를 지워 AdminPricingRules.tsx 가 바뀌었고 그 화면 도움말 해시가 낡았다. 문구 확인 후 해시만 갱신. **plpx3 레인 위에서 이어서.**
risk: low
owns:
  - customer-home/client/src/lib/adminHelp/screens/operations.ts
  - _prod_batches/REPORT_PL-PX3b.md
owns_source: 클로드 확인(plpx3 6cefa8f) — `node scripts/check-admin-help.mjs` → "도움말 낡음: /pricing-rules — client/src/pages/AdminPricingRules.tsx 이 바뀌었습니다 … node scripts/admin-help-hash.mjs /pricing-rules 로 나온 값으로 sourceHash·reviewedAt 갱신", 도움말 항목 위치 customer-home/client/src/lib/adminHelp/screens/operations.ts 의 '/pricing-rules'.
verify: cd customer-home && node scripts/check-admin-help.mjs && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-PX3b — 가격 규칙 도움말 해시 갱신

owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지. 커밋 1개 `fix(coway): PL-PX3b 가격 규칙 도움말 해시 갱신` + REPORT(verify 원문 끝 30줄). 하네스 포그라운드.

## 할 일
1. 도움말 '/pricing-rules' 문구에 "specialCodes" 같은 영문 필드명이 있으면 "특판 프로모션 코드"로 바꾸고, 그 밖의 문구는 그대로.
2. customer-home 폴더에서 `MSYS_NO_PATHCONV=1 node scripts/admin-help-hash.mjs /pricing-rules` 값으로 sourceHash 갱신, reviewedAt 은 "2026-10-23".
