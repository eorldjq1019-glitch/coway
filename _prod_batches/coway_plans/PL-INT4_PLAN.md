---
intent: PL-INT4 — PL-B6e 합류 후 관리자 도움말 '/system' 이 AdminSystem.tsx 변경으로 낡음(배포 전 깨끗한 작업 폴더 하네스 check-admin-help FAIL). 바뀐 동작(SLA·자동배정을 한 번에 저장, 입력 범위 서버 검증)을 caution 한 줄로 반영하고 해시를 갱신한다.
risk: low
owns:
  - customer-home/client/src/lib/adminHelp/screens/operations.ts
  - _prod_batches/REPORT_PL-INT4.md
owns_source: 클로드 확인(main e45fb46) — customer-home/client/src/lib/adminHelp/screens/operations.ts:22-37 '/system'(cautions 2줄, sourceFiles AdminSystem.tsx, sourceHash 76d155025abc) / `node scripts/check-admin-help.mjs` → "/system — client/src/pages/AdminSystem.tsx 이 바뀌었습니다" / 새 해시는 customer-home 폴더에서 `MSYS_NO_PATHCONV=1 node scripts/admin-help-hash.mjs /system`(Git Bash 는 /system 을 경로로 바꾸므로 MSYS_NO_PATHCONV=1 필수) / 서버 검증 범위: server/routers/systemConfigs.ts sla(emergencySla 5~120분·normalSla 30~1440분), autoAssign(workStart < workEnd, HH:MM).
verify: cd customer-home && node scripts/check-admin-help.mjs && npx vitest run client/src/lib/adminHelp --testTimeout=20000
attempt: 1
open:
  - none
---

# PL-INT4 — '/system' 도움말 갱신

## 공통 규칙
owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지. 모든 명령은 동기로 끝까지. 한글은 파일 편집 도구로(셸로 쓰면 ?? 로 깨진다), 커밋 전 diff 에 `??` 없는지 확인. 커밋 `docs(coway): PL-INT4 /system 도움말 갱신` 1개 + REPORT(verify 출력 원문).

## 할 일
1. operations.ts '/system' 의 cautions 끝에 한 줄 추가(그대로): `{ text: "SLA(긴급 5~120분·일반 30~1440분)와 자동 배정 근무 시간(시작이 끝보다 빨라야 함)은 한 번에 저장되며, 범위를 벗어나면 저장이 거부됩니다.", minRole: "president" }`. 다른 줄 변경 금지.
2. customer-home 폴더에서 `MSYS_NO_PATHCONV=1 node scripts/admin-help-hash.mjs /system` 출력 해시로 sourceHash, reviewedAt 을 "2026-10-23" 으로. 해시를 지어내지 마라.
3. verify 실행 후 커밋·REPORT.
