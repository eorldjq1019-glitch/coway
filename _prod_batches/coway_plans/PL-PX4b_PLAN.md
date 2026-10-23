---
intent: PL-PX4b — PL-PX4(plpx4 e2a360e) 클로드 검수에서 하네스 check-admin-help 1건 실패 — PX4 가 바꾼 관리자 화면 5개의 도움말 해시가 낡았다(/marketing-consents·/overview·/branches·/approvals·/audit-logs). 도움말 문구를 바뀐 화면에 맞추고 해시를 갱신한다. **plpx4 레인 위에서 이어서.**
risk: low
owns:
  - customer-home/client/src/lib/adminHelp/screens/marketing.ts
  - customer-home/client/src/lib/adminHelp/screens/operations.ts
  - _prod_batches/REPORT_PL-PX4b.md
owns_source: 클로드 확인(plpx4 e2a360e) — `node scripts/check-admin-help.mjs` → 도움말 낡음 5건: /marketing-consents(AdminMarketingConsents.tsx), /overview(AdminOverview.tsx), /branches(AdminBranchManager.tsx), /approvals(AdminUserApproval.tsx), /audit-logs(AdminAuditLogs.tsx). 항목 위치: customer-home/client/src/lib/adminHelp/screens/marketing.ts, customer-home/client/src/lib/adminHelp/screens/operations.ts.
verify: cd customer-home && node scripts/check-admin-help.mjs && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-PX4b — 관리자 도움말 5개 해시 갱신

owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지. 한글은 파일 편집 도구로. 커밋 1개 `fix(coway): PL-PX4b 관리자 도움말 5개 갱신` + REPORT(verify 원문 끝 30줄). 하네스 포그라운드.

## 할 일
1. 5개 화면 도움말 문구 중 바뀐 동작과 어긋나는 줄만 고친다: 마케팅 동의자 "0건이면 CSV 내보내기 버튼이 꺼집니다", 전체 현황 "데이터가 없는 기간은 '이 기간 데이터가 없습니다'로 표시", 지점·조직 "본사 행은 삭제할 수 없습니다", 직원 승인 "대표·본인 계정은 삭제할 수 없습니다", 감사 로그 "시각은 24시간 표기(예 00:40)". 이미 맞는 문구면 그대로.
2. customer-home 폴더에서 각 경로마다 `MSYS_NO_PATHCONV=1 node scripts/admin-help-hash.mjs <경로>` 값으로 sourceHash 갱신, reviewedAt "2026-10-23".
