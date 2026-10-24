---
intent: PL-DEV1 — 10-25 운영 실테스트 보완 6번 '개발 용어 노출' 중 확실한 4건. ① 감사 로그에 한글 이름이 없는 액션 코드 8종이 영어 그대로("consultation.unassign_system_account" 등) 나온다. ② 약관 이력에 내부 작성자 ID("by claude_publish_20260918", "by system_init")가 그대로 나온다. ③ 약관 화면·개인정보 모달 2곳에 "WORM 규격/WORM 감사 로그" 같은 기술 용어. ④ 영업 문구 편집기 라벨에 "(shareText)", "(corePitch)" 변수명.
risk: low
owns:
  - customer-home/client/src/lib/adminAuditActionLabels.ts
  - customer-home/client/src/lib/adminAuditActionLabelsExtra.ts
  - customer-home/client/src/pages/AdminLegalDocs.tsx
  - customer-home/client/src/lib/legalAuthorLabel.ts
  - customer-home/client/src/components/admin/AdminSalesCopyEditor.tsx
  - customer-home/client/src/components/admin/AdminUserPurgeLeadModal.tsx
  - customer-home/client/src/components/admin/partner-leads/partnerLeadTexts.ts
  - customer-home/client/src/lib/adminHelp/screens/operations.ts
  - customer-home/client/src/components/admin/dev1.plainWords.test.ts
  - _prod_batches/REPORT_PL-DEV1.md
owns_source: 클로드 확인(main) — ① 서버·스크립트가 쓰는 액션 코드와 AUDIT_ACTION_MAP 대조(`git ls-files 'scripts/*.mjs' 'server/**/*.ts' | xargs grep -ho 'action: *"[a-z_]*\.[a-z_]*"'` vs 맵 키) → 빠진 7종 capacity.save_limits, consultation.unassign_system_account, operation_note.delete, operation_note.update, settlement.policy_change, system_config.save, system_config.sensitive_retention_update + 운영 화면에서 본 user.create_system_account(맵에 없음). adminAuditActionLabels.ts 는 정확히 200줄(줄 수 래칫 — 늘리면 하네스 실패) → 새 파일로 분리. 기존 시험 adminAuditActionLabels.test.ts 는 "모르는 코드는 코드 그대로" 를 단언한다(유지 — 대체 문구로 바꾸지 마라). ② AdminLegalDocs.tsx:154 `by {h.updatedBy}`. ③ AdminLegalDocs.tsx:63, AdminUserPurgeLeadModal.tsx:27, partnerLeadTexts.ts:91. ④ AdminSalesCopyEditor.tsx:117,121. 시험 열거 `git grep -l -E "AdminAuditLogs|adminAuditActionLabels|AdminLegalDocs|AdminSalesCopyEditor|AdminUserPurgeLeadModal|partnerLeadTexts" -- '*.test.*'` → px3.test.tsx, adminAuditActionLabels.test.ts, AdminLegalDocs.test.tsx, check-rbac-parity.test.mjs, leadDrawer2.static.test.ts, uxStatic.test.ts, PartnerPipelineTabs.test.tsx, sj3.test.tsx, ld2.mobilePolish.test.tsx — 전부 owns 밖, 바꾸지 말고 통과 유지. 도움말 원장: AdminLegalDocs.tsx → operations.ts:111(/legal) 해시 갱신. AdminAuditLogs.tsx 는 안 바꾼다.
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-DEV1 — 관리자 화면 개발 용어를 쉬운 말로

이 레인에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지, 모든 명령 포그라운드. 한글은 파일 편집 도구로만(셸로 쓰면 ?? 로 깨진다 — 커밋 전 diff 에 ?? 가 새로 없는지 확인). 커밋 `fix(coway): PL-DEV1 관리자 화면 개발 용어 정리 — 감사 로그 액션 8종 한글, 약관 이력 작성자, WORM·변수명 표기` + REPORT.

## 할 일 (순서대로)
1. **실패하는 시험 먼저** — `client/src/components/admin/dev1.plainWords.test.ts`:
   - (a) `auditActionLabel` 로 아래 8개 코드가 각각 아래 한글이 된다.
   - (b) `auditActionLabel("unknown.action.code") === "unknown.action.code"`(기존 동작 유지).
   - (c) 원문 검사: AdminLegalDocs.tsx 에 `by {h.updatedBy}` 0회·`WORM` 0회, AdminUserPurgeLeadModal.tsx·partnerLeadTexts.ts 에 `WORM` 0회, AdminSalesCopyEditor.tsx 에 `(shareText)`·`(corePitch)` 0회.
   - (d) `legalAuthorLabel`(아래 3번) 이 "claude_publish_20260918"·"system_init"·"qa-check@x" → "시스템", "홍길동" → "홍길동", "" 또는 undefined → "시스템".
   단일 vitest(--testTimeout=20000)로 지금 실패 확인.
2. 새 파일 `client/src/lib/adminAuditActionLabelsExtra.ts`: `export const AUDIT_ACTION_MAP_EXTRA: Record<string, string> = { … }` 에 아래 8개:
   - capacity.save_limits → "용량 한도 저장"
   - consultation.unassign_system_account → "시스템 계정 배정 해제"
   - operation_note.delete → "운영 메모 삭제"
   - operation_note.update → "운영 메모 수정"
   - settlement.policy_change → "정산 정책 변경"
   - system_config.save → "시스템 설정 저장"
   - system_config.sensitive_retention_update → "민감정보 보관 기간 변경"
   - user.create_system_account → "시스템 계정 생성"
   `adminAuditActionLabels.ts` 의 `auditActionLabel` 반환을 `AUDIT_ACTION_MAP[code] || AUDIT_ACTION_MAP_EXTRA[code] || code` 로. import 1줄이 늘어 200줄을 넘으면, AUDIT_ACTION_MAP 의 기존 항목을 필요한 만큼(글자 그대로) Extra 파일로 옮겨 원 파일을 200줄 이하로 맞춘다(항목 삭제·문구 변경 금지 — 옮긴 항목 목록을 REPORT 에).
3. 새 파일 `client/src/lib/legalAuthorLabel.ts` 에 `export function legalAuthorLabel(v?: string | null): string` — 비었거나 `/^(claude|system|qa)/i` 이거나 `@` 를 포함하면 "시스템", 아니면 그대로(페이지 파일에서 export 하면 react-refresh 린트에 걸리므로 반드시 lib 파일로). `AdminLegalDocs.tsx` 는 import 1줄 추가, 154행 `by {h.updatedBy}` → `· 작성 {legalAuthorLabel(h.updatedBy)}`, 63행 "WORM 규격으로 불변 보관됩니다." → "수정할 수 없게 그대로 보관됩니다." AdminLegalDocs.tsx 는 200줄 이하 유지(현재 195줄).
4. `AdminUserPurgeLeadModal.tsx:27` 의 "WORM 감사로그" → "변경할 수 없는 감사 기록". `partnerLeadTexts.ts:91` 의 "WORM 감사 로그" → "변경할 수 없는 감사 기록".
5. `AdminSalesCopyEditor.tsx:117,121` 라벨에서 " (shareText)", " (corePitch)" 만 지운다(필드명·상태 키는 그대로).
6. 도움말: customer-home 에서 `node scripts/admin-help-hash.mjs /legal` 결과로 operations.ts `/legal` 항목 sourceHash 교체, reviewedAt "2026-10-25". `node scripts/check-admin-help.mjs` exit 0.
7. 단일 vitest(새 파일 + adminAuditActionLabels.test.ts + AdminLegalDocs.test.tsx + px3.test.tsx + sj3.test.tsx + server/uxStatic.test.ts) 통과 → `npx tsc --noEmit -p .` → verify 포그라운드 끝까지 exit 0 → 커밋. REPORT 에 바꾼 줄, 옮긴 항목, 새 해시, verify 끝 30줄.

## 하지 마라 / 해도 된다
- 하지 마라: 모르는 코드의 대체 문구 도입(기존 시험이 코드 그대로를 단언), 기존 라벨 문구 변경, 감사 로그 화면(AdminAuditLogs.tsx) 수정, 서버 액션 코드 변경, owns 밖 시험 수정, 하네스·검사 스크립트 수정, 줄 수를 맞추려 시험 단언 삭제.
- 해도 된다: 새 Extra 파일, 기존 맵 항목을 글자 그대로 옮기기, 위 문구 교체, 새 시험 파일.
