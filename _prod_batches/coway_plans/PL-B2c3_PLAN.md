---
intent: PL-B2c3 — 감사 로그 조회·CSV 정상화. 감사 CSV 가 1000건에서 조용히 잘리고(응답·감사 기록에 표시 없음), 목록 '더 불러오기' 커서가 createdAt 값 하나라 같은 시각에 찍힌 로그가 페이지 경계에서 빠진다.
risk: medium
owns:
  - customer-home/server/db/auditLogs.ts
  - customer-home/server/routers/auditLogsRouter.ts
  - customer-home/server/auditLogs.cursor.test.ts
  - customer-home/server/auditLogsExport.test.ts
  - customer-home/server/routers/auditLogsRouter.test.ts
  - customer-home/server/audit.viewer.test.ts
  - customer-home/server/auditLogs.viewer2.test.ts
  - customer-home/server/moduleSurface.test.ts
  - customer-home/server/qf3.securityWho.test.ts
  - customer-home/server/referralTracking.test.ts
  - customer-home/client/src/components/admin/AdminAuditLogFilters.tsx
  - customer-home/client/src/lib/adminHelp/screens/operations.ts
  - firestore.indexes.json
  - _prod_batches/REPORT_PL-B2c3.md
owns_source: 클로드 확인(main 6074b9f) — customer-home/server/db/auditLogs.ts:27-46 listAuditLogs `orderBy("createdAt","desc")` + `before` 가 있으면 `startAfter(Timestamp.fromDate(before))`(documentId 보조키 없음) / server/routers/auditLogsRouter.ts:18-30 list(before 문자열, limit ≤1000), :60-80 exportCsv(기간 366일 초과 BAD_REQUEST, `limit: 1000` 고정), :118-135 감사 afterJson·응답 rowCount 는 잘린 뒤 건수 / 화면 커서 client/src/components/admin/AdminAuditLogFilters.tsx:28 `before: new Date(last.createdAt).toISOString()` / listAuditLogs 운영 호출은 라우터 2곳뿐 / 시험은 `grep -rln "auditLogsRouter\|listAuditLogs\|auditLogs.exportCsv\|auditLogs\.list" --include=*.test.* server client scripts` 로 열거(owns 에 전부) / 도움말 '/audit-logs' 는 client/src/lib/adminHelp/screens/operations.ts:109-124(owns — PL-INT2 합류 후 출발), 감사 색인은 루트 firestore.indexes.json:498-537.
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-B2c3 — 감사 로그 커서·CSV 상한

## 공통 규칙
1. 재해석 금지. owns 밖 수정 금지. 미커밋 변경 원복 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. 화면 디자인 변경 금지.
2. **명령 실행**: 시작 전 기준선 하네스를 돌리지 마라. 모든 명령은 동기로 끝까지 기다린다 — 백그라운드로 넘어가면 command_status 로 끝날 때까지 확인. "기다리는 중"으로 끝내기 금지.
3. **실패하는 시험 먼저**.
4. 커밋은 항목별(`fix(coway): PL-B2c3-<번호> …`), 마지막 REPORT(verify 출력 원문 끝 30줄·항목별 판정).
5. 시험을 속이지 마라: 기존 expect 삭제 금지(목 체인 갱신은 의미 유지), SDK 메서드 존재 분기 금지. **감사 로그 쓰기(createAuditLog)·WORM 규칙은 건드리지 마라.**

## 할 일
1. **복합 커서**: listAuditLogs 에 `beforeId?: string` 추가 — 정렬을 `orderBy("createdAt","desc").orderBy(FieldPath.documentId(),"desc")` 로, before+beforeId 가 둘 다 있으면 `startAfter(Timestamp.fromDate(before), beforeId)`, before 만 있으면 지금처럼(하위 호환). 반환 AuditLog 에 문서 id 가 포함되는지 확인(fromFirestoreDoc 이 id 를 넣지 않으면 넣는다). 라우터 list 입력에 `beforeId: z.string().trim().min(1).max(128).optional()` + refine(beforeId 는 before 와 함께만). 공개 입력 검증: list 는 from·to·before, exportCsv 는 from·to 만(`before`·`beforeId` 는 exportCsv 공개 입력에 추가하지 말고 서버 내부 페이지 순회에만 쓴다) — `z.string().datetime({ offset: true }).optional()`, from 과 to 가 둘 다 있으면 `Date.parse(from) <= Date.parse(to)` 아니면 BAD_REQUEST("시작일이 종료일보다 늦습니다.")(문자열 비교 금지 — 오프셋이 달라도 실제 시각으로). 화면 AdminAuditLogFilters.tsx:28 에서 `beforeId: last.id` 도 보낸다.
   - 시험 `server/auditLogs.cursor.test.ts`: 같은 createdAt 3건이 페이지 경계(limit 2)에 걸려도 두 페이지 합이 3건·중복 없음(startAfter 인자 기록) / beforeId 없이 before 만 → startAfter 인자 1개 / 둘 다 없음 → startAfter 호출 0회 / beforeId "" 또는 공백 → 입력 거부 / beforeId 만(before 없음) → 거부 / from "bad" → 거부 / from > to → BAD_REQUEST·조회 0회.
   - **필요 색인**: 화면(client/src/pages/AdminAuditLogs.tsx:30-36)은 작업자·작업 종류·기간을 동시에 줄 수 있는데 루트 firestore.indexes.json 의 auditLogs 색인은 actorId·action·entityType 각각 + createdAt 뿐이다. listAuditLogs 가 만들 수 있는 등식 필터 조합(actorId+action, actorId+entityType, action+entityType, 셋 모두) 각각에 `createdAt DESC` 복합 색인을 기존 항목 형식대로 추가한다(기존 항목 삭제·수정 금지). 배포는 사장님 계정으로 배포 단계에서 — 이 계약에서 배포 명령 금지. 추가한 색인 목록을 REPORT 에.
2. **CSV 상한 오류**: exportCsv 는 위 커서로 매 페이지 `limit(1001)` 을 조회해 1000건만 쓰고 1001번째 존재로 다음 페이지 여부를 판단하며(다음 커서는 **마지막으로 쓴 1000번째 행(page[999])의 createdAt·id** — 1001번째는 다음 페이지 첫 행으로 다시 조회된다; 시험에서 두 번째 조회의 startAfter 인자가 page[999] 임을 단언) 최대 10페이지(10,000건)까지 모은다. 10페이지째에도 1001번째가 있으면(=10,001건 이상) 거부한다 — 기간 안 로그가 10,000건을 넘으면 `TRPCError({ code: "BAD_REQUEST", message: "내보낼 로그가 10,000건을 넘습니다. 기간이나 작업 종류를 좁혀 주세요." })` — 이 경우 CSV 생성·자기 감사 기록 0회. 이하면 전부 내보내고 응답·afterJson 의 rowCount 는 실제 건수. 366일 검사는 유지.
   - 시험(auditLogsExport.test.ts 에 추가): 각 조회의 limit 인자가 1001 / from=`2026-01-01T00:00:00+09:00`·to=`2025-12-31T16:00:00Z`(같은 순간 → 통과)와 to=`2025-12-31T14:00:00Z`(실제 역전 → BAD_REQUEST) / 1000 → 1회 조회 / 2500 → 3회·rowCount 2500 / 10000 → 성공 / 10001 → BAD_REQUEST·createAuditLog 0회 / 기존 수식 이스케이프 단언 유지.
3. **도움말**: operations.ts '/audit-logs' 항목(:109-124 부근)에 "CSV 는 한 번에 10,000건까지이며 넘으면 기간을 좁혀야 합니다" 한 줄(cautions), check-admin-help 가 낡음으로 보고하면 `node scripts/admin-help-hash.mjs /audit-logs` 로 해시·reviewedAt 갱신(보고하지 않아도 문구를 바꿨으니 갱신).

## 하지 마라 / 해도 된다
- 하지 마라: createAuditLog·auditLogArchive.ts·firestore.rules 수정, 인덱스 파일의 기존 항목 수정·삭제, 색인 배포 명령, 화면 자체 CSV(AdminAuditLogs.tsx:63-70) 수정, 권한 변경.
- 해도 된다: 새 시험 파일, owns 시험의 목 체인 갱신, AuditLog 타입에 id 포함.
