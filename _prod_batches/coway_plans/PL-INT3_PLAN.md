---
intent: PL-INT3 — PL-B6a(약관 개정 무결성) 합류 후 관리자 도움말 '/legal' 이 화면 변경으로 낡음(check-admin-help FAIL). 새 서버 동작(동시 개정 충돌·시행일 역행 거부·{{…}} 판정 확대)을 도움말에 반영하고 해시를 갱신한다.
risk: low
owns:
  - customer-home/client/src/lib/adminHelp/screens/operations.ts
  - _prod_batches/REPORT_PL-INT3.md
owns_source: 클로드 확인(main 합류 직후) — customer-home/client/src/lib/adminHelp/screens/operations.ts:93-109 '/legal' 항목(cautions 2줄, sourceHash "243fb4ef4134", reviewedAt "2026-10-20") / `node scripts/check-admin-help.mjs` 가 "/legal — AdminLegalDocs.tsx 이 바뀌었습니다" 로 FAIL / 새 해시는 `MSYS_NO_PATHCONV=1 node scripts/admin-help-hash.mjs /legal` → 8a7f419a5467(Git Bash 는 /legal 을 경로로 바꾸므로 MSYS_NO_PATHCONV=1 필수) / 서버 동작 원문: server/db/legalDocs.ts:97-102(버전 불일치 CONFLICT "다른 사람이 먼저 개정했습니다. 새로고침 후 다시 저장하세요.", 시행일 역행 BAD_REQUEST), shared/legalPlaceholders.ts(`/\{\{[^{}]*\}\}/`).
verify: cd customer-home && node scripts/check-admin-help.mjs && npx vitest run client/src/lib/adminHelp --testTimeout=20000
attempt: 1
open:
  - none
---

# PL-INT3 — '/legal' 도움말 갱신

## 공통 규칙
1. owns 밖 수정 금지. push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지.
2. 모든 명령은 동기로 끝까지 기다린다. 한글은 파일 편집 도구로 쓰고 셸로 쓰지 마라(셸로 쓰면 ?? 로 깨진다). 커밋 전 diff 에 `??` 가 없는지 확인.
3. 커밋 1개(`docs(coway): PL-INT3 /legal 도움말 갱신`) + REPORT(verify 출력 원문).

## 할 일
1. operations.ts '/legal' 의 cautions 를 다음으로 바꾼다(첫 줄 문구만 교체, 둘째 줄 유지, 두 줄 추가 — 순서 그대로):
   - `{ text: "본문에 채워지지 않은 {{…}} 항목이 하나라도 남아 있으면 저장이 거부됩니다.", minRole: "president" }`(기존 첫 줄 대체)
   - `{ text: "약관은 법적 구속력을 가지므로 충분한 법률 검토를 거친 뒤 개정하세요.", minRole: "president" }`(기존 그대로)
   - `{ text: "다른 사람이 먼저 개정하면 저장이 거부됩니다. 새로고침해 최신 본문을 확인한 뒤 다시 저장하세요.", minRole: "president" }`
   - `{ text: "시행일은 현재 시행 중인 날짜보다 앞당길 수 없습니다(같은 날은 가능).", minRole: "president" }`
2. 그 다음 `MSYS_NO_PATHCONV=1 node scripts/admin-help-hash.mjs /legal`(customer-home 폴더에서) 출력 해시로 sourceHash 를, reviewedAt 을 "2026-10-23" 으로 바꾼다. 해시는 직접 지어내지 말고 명령 출력값을 그대로 쓴다.
3. verify 실행 후 커밋·REPORT.

## 하지 마라 / 해도 된다
- 하지 마라: 다른 화면 항목·tasks·summary 수정, AdminLegalDocs.tsx 수정.
- 해도 된다: 위 4줄 문구의 띄어쓰기 정도의 다듬기는 하지 말 것 — 그대로 넣어라.
