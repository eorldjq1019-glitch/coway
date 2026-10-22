---
intent: PL-B6a — 약관·개인정보처리방침 개정 무결성. 공개 조회(legal.get)가 문서가 없으면 시드를 '쓰는' 읽기 중 쓰기이고, 개정 저장이 이력 백업·본문 저장 두 번의 비원자 쓰기라 동시 개정 시 같은 버전 이력이 덮어써지며, 서버가 `{{자리표시자}}` 남은 본문·존재하지 않는 날짜(2026-02-30)·이전보다 이른 시행일을 그대로 받는다.
risk: high
owns:
  - customer-home/server/db/legalDocs.ts
  - customer-home/server/routers/legal.ts
  - customer-home/server/legal.revision.test.ts
  - customer-home/server/legalEffective.test.ts
  - customer-home/server/legal.test.ts
  - customer-home/server/legal.audit.test.ts
  - customer-home/server/legalAdminGet.test.ts
  - customer-home/server/legalDocs.placeholder.test.ts
  - customer-home/server/consentLead.test.ts
  - customer-home/server/supabaseWriteChecks.test.ts
  - customer-home/server/resendSms.rateKey.test.ts
  - customer-home/server/repo/tx-ledger.json
  - customer-home/docs/design/dual-store/public-writes.json
  - customer-home/scripts/admin-qa/scenarios/destructive-catalogUi.mjs
  - customer-home/shared/legalPlaceholders.ts
  - customer-home/client/src/pages/AdminLegalDocs.tsx
  - _prod_batches/REPORT_PL-B6a.md
owns_source: 클로드 확인(main 6074b9f) — customer-home/server/db/legalDocs.ts:45-58 getLegalDoc 이 문서 없으면 `docRef.set(initial)`(공개 legal.get → getEffectiveLegalDoc :101-105 → getLegalDoc, 상담 접수 server/db/consultationPostCreate.ts 도 경유) / :60-91 updateLegalDoc 은 getLegalDoc → history.doc(version).set → docRef.set 비원자, title 은 current.title(QA 시드에는 title 없음) / 기본 문서 updatedAt 이 모듈 로드 시각(:31·:40) / server/routers/legal.ts:19-39 update zod: contentMd min(10), effectiveDate 정규식만 / 자리표시자 판정 shared/legalPlaceholders.ts hasLegalDocPlaceholders(`/\{\{[A-Z0-9_]+\}\}/`), 서버 검사 0건(클라이언트 AdminLegalDocs.tsx:45·LegalPage.tsx:24 만) / 트랜잭션 원장 server/repo/tx-ledger.json(새 runTransaction 은 사이트 `server/db/legalDocs.ts#updateLegalDoc#1` 추가 필요, scripts tx-ledger-check 가 누락·초과 모두 실패) / admin-qa scripts/admin-qa/scenarios/destructive-catalogUi.mjs:70-132 legal.update(시드 effectiveDate 2026-01-01, 저장 2026-10-01, 시드에 title 없음) / legalDocs 를 목·호출하는 시험은 `grep -rln "legalDocs\|legal\.\(get\|update\|getForAdmin\)" --include=*.test.* server` 로 열거(owns 에 전부). public-writes.json(customer-home/docs/design/dual-store/public-writes.json) 의 legal.get 행은 읽기 전용화로 writes 가 바뀌므로 레인에서 `node scripts/ds/scan-public-writes.mjs --write` 로 재생성해 같이 커밋(손으로 고치지 마라).
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-B6a — 약관 개정 무결성

## 공통 규칙
1. 재해석 금지. owns 밖 수정 금지. 미커밋 변경 원복 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지.
2. **명령 실행**: 시작 전 기준선 하네스를 돌리지 마라. 모든 명령은 동기로 끝까지 기다린다 — 백그라운드로 넘어가면 command_status 로 끝날 때까지 확인. "기다리는 중"으로 끝내기 금지.
3. **실패하는 시험 먼저**. 200줄 규칙(legalDocs.ts 125줄).
4. 커밋은 항목별(`fix(coway): PL-B6a-<번호> …`), 마지막 REPORT(verify 출력 원문 끝 30줄·항목별 판정).
5. 시험을 속이지 마라: 기존 expect 삭제 금지, 목에 맞춘 SDK 메서드 존재 분기(`typeof firestore.runTransaction === "function"` 등) 금지 — 트랜잭션이 없는 목이면 목에 runTransaction 을 추가한다.

## 할 일
1. **읽기 전용 조회**: getLegalDoc 에서 `docRef.set(initial)` 을 지운다 — 문서가 없으면 기본 문서를 메모리로만 반환(updatedAt 은 호출 시각이 아니라 기본 문서 상수 `"2026-09-18T00:00:00+09:00"` 고정). 이로써 legal.get·getForAdmin·consultationPostCreate 경로 모두 쓰기 0회.
   - 시험 `server/legal.revision.test.ts`: 문서 없음 → get 결과가 기본 문서·set/create/update 호출 0회 / legalEffective.test.ts 기존 단언 유지.
2. **원자 개정(기대 버전)**: 라우터 update 입력에 `expectedVersion: z.number().int().min(1)`(관리자 화면 AdminLegalDocs.tsx 가 getForAdmin 으로 받은 version 을 보내야 하므로 **AdminLegalDocs.tsx 를 owns 에 추가**한 것으로 보고 저장 호출에 그 값을 넣는다 — 그 외 화면 변경 금지). updateLegalDoc 을 `firestore.runTransaction` 하나로 — tx.get(docRef) → 없으면 기본 문서를 current 로 → **`current.version !== expectedVersion` 이면 `TRPCError CONFLICT("다른 사람이 먼저 개정했습니다. 새로고침 후 다시 저장하세요.")`**(트랜잭션 재실행 때도 같은 검사라 두 요청이 둘 다 성공하지 않는다) → 3번의 시행일 검사를 **트랜잭션 안에서 다시 읽은 current.effectiveDate** 로 → **이력 복구 규칙**: 트랜잭션 안에서 `tx.get(historyRef(current.version))` 을 먼저 읽고 — 없으면 `tx.create(historyRef, {...})`, 있고 그 contentMd·effectiveDate 가 current 와 같으면(옛 비원자 코드가 이력만 쓰고 본문 저장에 실패한 흔적) create 를 건너뛰고 재사용, 있는데 다르면 `TRPCError CONFLICT("개정 이력이 현재 문서와 맞지 않습니다. 관리자에게 문의하세요.")` → `tx.set(docRef, updated)` → **감사 기록도 같은 트랜잭션에서** `txAuditLog(tx, <트랜잭션 밖에서 한 번 미리 받은 auditLogs.doc().id>, { action: "legal_doc.update", ... 지금 legal.ts:29-30 의 필드 그대로 })`(server/db/txAudit.ts:5, server/db/timeline.ts:67 형식) — 라우터의 별도 createAuditLog 호출은 지운다(감사 실패 시 약관만 바뀐 반쪽 상태 방지). 레거시 필드 기본값: title `current.title ?? 기본 title`, history 의 updatedBy `current.updatedBy ?? "system_init"`, contentMd·effectiveDate 도 없으면 기본 문서 값(undefined 를 Firestore 에 쓰지 않는다). tx-ledger.json 에 사이트 `server/db/legalDocs.ts#updateLegalDoc#1` 항목을 기존 항목 형식 그대로 추가(guarantee 문장 + raceTest 는 아래 동시 시험 이름).
   - 시험: 동시 update 2건(둘 다 expectedVersion 1, 트랜잭션 재실행 목) → 하나 성공·하나 CONFLICT, history 쓰기는 create 만(set 0회) / expectedVersion 불일치 → CONFLICT·쓰기 0회 / 문서 없음에서 첫 개정(expectedVersion 1) → history v1(기본 본문)·문서 v2 / title·updatedBy 없는 문서 → 기본값으로 저장, undefined 필드 0 / 감사 쓰기가 트랜잭션 안에서 실패 → 문서·이력 모두 미변경 / legal.audit.test.ts 기존 감사 필드 단언 유지(검사 위치만 트랜잭션 쪽으로) / 같은 버전 이력이 이미 있고 내용이 current 와 같음 → 개정 성공·history create 0회 / 내용이 다름 → CONFLICT·쓰기 0회 / 시행일 경쟁: A(2026-12-01)가 먼저 커밋된 뒤 B(2026-11-01, 같은 expectedVersion)는 CONFLICT.
3. **서버 검증**(legal.ts update): ⓪ contentMd 를 `trim()` 한 길이가 10 미만이면 BAD_REQUEST(공백만인 본문 차단) ① `hasLegalDocPlaceholders(contentMd)` 면 BAD_REQUEST("본문에 채워지지 않은 {{…}} 항목이 남아 있습니다.") ② effectiveDate 가 실제 달력 날짜(YYYY-MM-DD 를 Date.UTC 로 만들어 같은 Y·M·D 로 되돌아오는지) 아니면 BAD_REQUEST ③ 현재 문서 effectiveDate 보다 **이른** 날짜면 BAD_REQUEST("시행일은 현재 시행일(YYYY-MM-DD)보다 빠를 수 없습니다.") — 같은 날은 허용, 과거 날짜 자체는 허용(오늘 이전이어도 현재 시행일 이후면 통과). 거부 시 updateLegalDoc·감사 0회.
   - **자리표시자 판정 넓히기**: shared/legalPlaceholders.ts 의 정규식을 `/\{\{[^{}]*\}\}/` 로(영문 대문자만이 아니라 `{{company_name}}`·`{{ COMPANY_NAME }}`·`{{회사명}}` 도). 이 함수는 화면(AdminLegalDocs.tsx:45·LegalPage.tsx:24)도 쓴다 — 기존 기본 약관 본문(legalDefaults*.ts)이 `{{` 를 다른 용도로 쓰는지 grep 해 REPORT 에(쓰면 멈추고 보고).
   - 시험: `{{COMPANY_NAME}}`·`{{company_name}}`·`{{ COMPANY_NAME }}`·`{{회사명}}` 포함 → 거부 / 공백 10칸 본문 → 거부 / legalDocs.placeholder.test.ts 기존 단언 유지 / "2026-02-30"·"2026-13-01"·"2026-1-01" → 거부 / 현재 2026-10-01 에 "2026-09-30" → 거부, "2026-10-01" → 통과 / 각 거부에서 runTransaction·createAuditLog 0회.
4. **QA 시나리오**: destructive-catalogUi.mjs 의 legal.update 시나리오가 새 검증·트랜잭션과 맞는지 원문으로 확인(시드 2026-01-01 → 저장 2026-10-01 은 통과 예상). 시드 doc 에 title·updatedBy·version 이 없어도 통과해야 한다 — version 이 없으면 getLegalDoc·트랜잭션 모두 `version ?? 1` 로 취급해 화면이 보낸 expectedVersion(1)과 맞게. 시나리오는 **고치지 않는 것이 기본**(화면 UI 로 저장하므로 expectedVersion 은 화면이 보낸다) — 바꿔야 한다면 이유를 REPORT 에.

## 하지 마라 / 해도 된다
- 하지 마라: 약관 본문(legalDefaults*.ts)·LegalPage.tsx 수정, AdminLegalDocs.tsx 는 저장 호출에 expectedVersion 을 넣고 CONFLICT 메시지를 기존 오류 토스트로 보여주는 것 외 수정 금지, shared/legalPlaceholders.ts 는 정규식 한 줄 외 수정 금지, public-writes.json 손 편집(재생성 스크립트만), 시행일 '오늘 이후' 강제.
- 해도 된다: owns 시험의 목에 runTransaction 추가, 새 시험 파일, tx-ledger 항목 1개 추가.
