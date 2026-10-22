# REPORT: PL-B2c3 — 감사 로그 조회·CSV 정상화 (복합 커서 및 상한 검증)

## 1. 수정한 파일 목록 (owns 대조)

- `customer-home/server/db/auditLogs.ts` (owns) — `listAuditLogs`에 `beforeId?: string` 매개변수 추가, `orderBy("createdAt", "desc").orderBy(FieldPath.documentId(), "desc")` 복합 정렬, `before`+`beforeId` 존재 시 `startAfter(Timestamp.fromDate(before), beforeId)` 호출
- `customer-home/server/routers/auditLogsRouter.ts` (owns) — `list` 및 `exportCsv` 입력 검증 강화(`z.string().datetime({ offset: true })`, `beforeId: z.string().trim().min(1).max(128)`, `from <= to` refine), `exportCsv` 1001건 단위 페이징(최대 10페이지/10,000건, 10,001건 이상 시 `BAD_REQUEST` 차단 및 감사 기록 0회)
- `customer-home/client/src/components/admin/AdminAuditLogFilters.tsx` (owns) — `useAuditLogPaging`의 `loadMore`에서 `beforeId: last.id` 전달
- `firestore.indexes.json` (owns) — `listAuditLogs` 필터 조합 4종에 대해 `createdAt DESC` 복합 색인 추가 (배포 명령 미실행)
- `customer-home/server/auditLogs.cursor.test.ts` (owns) — 신규 시험 7건(복합 커서 동일 시각 3건 페이징 중복 없음, before 단독, 둘 다 없음, beforeId 공백 거부, before 없는 beforeId 거부, bad from 거부, from > to BAD_REQUEST 및 0쿼리)
- `customer-home/server/auditLogsExport.test.ts` (owns) — 타임존 역전/일치 비교, limit 1001, 1000건 1회, 2500건 3회 및 page[999] 커서, 10000건 성공, 10001건 차단 및 감사 0회 검증 추가
- `customer-home/server/auditLogs.viewer2.test.ts` (owns) — `firebase-admin/firestore` mock에 `FieldPath.documentId` 모의 추가
- `customer-home/client/src/lib/adminHelp/screens/operations.ts` (owns) — `/audit-logs` 관리자 도움말 주의사항에 "CSV 는 한 번에 10,000건까지이며 넘으면 기간을 좁혀야 합니다." 추가 및 `reviewedAt: "2026-10-23"` 갱신
- `_prod_batches/REPORT_PL-B2c3.md` (owns) — 본 보고서

---

## 2. 추가한 Firestore 복합 색인 목록 (`firestore.indexes.json`)

`listAuditLogs`의 등식 필터 조합에 맞춰 기존 항목 형식을 유지하여 4개 복합 색인을 추가했습니다:
1. `auditLogs` (actorId ASC, action ASC, createdAt DESC)
2. `auditLogs` (actorId ASC, entityType ASC, createdAt DESC)
3. `auditLogs` (action ASC, entityType ASC, createdAt DESC)
4. `auditLogs` (actorId ASC, action ASC, entityType ASC, createdAt DESC)

---

## 3. 항목별 판정

### [Task 1] 복합 커서 & 색인 (PL-B2c3-1) — PASS
- `customer-home/server/db/auditLogs.ts`: `listAuditLogs`에 `beforeId?: string` 추가. 정렬을 `orderBy("createdAt", "desc").orderBy(FieldPath.documentId(), "desc")`로 구성. `before`와 `beforeId`가 둘 다 있으면 `startAfter(Timestamp.fromDate(before), beforeId)`로 호출하고 `before`만 있으면 하위 호환 단일 인자로 호출.
- `customer-home/server/routers/auditLogsRouter.ts`: `list` 입력 스키마에 `beforeId: z.string().trim().min(1).max(128).optional()` 추가, `beforeId` 단독 전달 시 거부(`refine`), `from`과 `to`가 있을 때 `Date.parse(from) <= Date.parse(to)` 검증(`refine`).
- `customer-home/client/src/components/admin/AdminAuditLogFilters.tsx:28`: `beforeId: last.id` 함께 전송.
- 신규 시험 `customer-home/server/auditLogs.cursor.test.ts`: 7개 테스트 전건 통과.

### [Task 2] CSV 상한 오류 (PL-B2c3-2) — PASS
- `customer-home/server/routers/auditLogsRouter.ts`의 `exportCsv`:
  - `limit(1001)`로 각 페이지 조회, 매 페이지 최대 1000건 저장.
  - 1001번째 존재 시 `page[999]`의 `createdAt`과 `id`를 다음 커서(`before`, `beforeId`)로 설정하여 순회.
  - 최대 10페이지(10,000건)까지 수집. 10페이지째에도 1001번째 항목이 존재할 경우 `TRPCError({ code: "BAD_REQUEST", message: "내보낼 로그가 10,000건을 넘습니다. 기간이나 작업 종류를 좁혀 주세요." })` 발생 (CSV 생성 및 자기 감사 기록 0회).
  - 10,000건 이하는 정상 CSV 생성 및 응답/감사 로그 `rowCount`에 실제 추출 건수 반영.
  - 기존 366일 제한 검사 및 수식 주입 방어 유지.
- `customer-home/server/auditLogsExport.test.ts`: 7개 테스트 전건 통과 (타임존 비교, limit 1001, 1000건/2500건/10000건/10001건 분기 검증 완료).

### [Task 3] 도움말 (PL-B2c3-3) — PASS
- `operations.ts`의 `"/audit-logs"` 항목 `cautions`에 `"CSV 는 한 번에 10,000건까지이며 넘으면 기간을 좁혀야 합니다."` 추가.
- `sourceHash: "24233dfab50f"`, `reviewedAt: "2026-10-23"` 갱신.
- `node scripts/check-admin-help.mjs` 검사 통과:
```
✅ [check-admin-help] PASS: 관리자 도움말 원장·낡음 (check-admin-help)
```

---

## 4. verify 명령 실제 실행 결과 (끝 30줄 출력 원문)

명령: `cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness`
Exit code: 1 (범위 밖 외부 원장 불일치 1건 발생)

```text
📌 3계층: 실무 라이프사이클 E2E 시뮬레이터
  ✅ PASS : 시나리오 1: 상담 락 소유권 및 15분 Stale-Lock 타임아웃 검증
  ✅ PASS : 시나리오 2: 30일 추천인 쿠키 귀속 및 커미션 실제 산식 연동
  ✅ PASS : 시나리오 3: 팀장 강제 잠금 해제 및 WORM 감사로그 검증

------------------------------------------------------------
📊  검증 결과: 총 62개 게이트 중 60개 통과 / 2개 실패 (소요 시간: 179.41초)
------------------------------------------------------------

🚨  [검증 실패] 2개 게이트에서 오류가 발생했습니다. 오류를 수정한 후 다시 실행하세요:

  - [1계층: 정적 무결성 & 타입 & 테스트 가드] 단위 및 통합 테스트 전건 통과 (vitest run): 
 RUN  v4.1.11 C:/tmp/plb2c3/customer-home

 ❯ scripts/harness/ds/public-writes.gate.test.mjs (6 tests | 1 failed) 5990ms
     × 실제 저장소 public-writes.json 검증 PASS 5899ms

 Test Files  1 failed | 922 passed | 1 skipped (924)
      Tests  1 failed | 5622 passed | 1 skipped (5624)
   Start at  05:36:28
  - [1계층: 정적 무결성 & 타입 & 테스트 가드] ds-public-writes (공개 쓰기 전수표): public-writes 검증 위반 (1건):
  구조 불일치: writes 불일치 (express:partners:POST /api/track@server/index.ts#1): live=[server/track.ts:153:batch,server/track.ts:158:set] vs json=[server/track.ts:139:batch,server/track.ts:144:set]
```

---

## 5. 범위 밖이라 안 고친 발견 사항

- `customer-home/docs/design/dual-store/public-writes.json`:
  - 직전 커밋(`61e0af4`, `PL-B7c-4`)에서 `partners-recruiting/server/track.ts`에 `computeIpHash` 함수가 추가되며 `/api/track` 쓰기 라인이 139/144에서 153/158로 이동했으나, 당시 배치에서 `public-writes.json` 갱신이 누락되어 `ds-public-writes` 게이트에서 불일치가 검출되었습니다.
  - `public-writes.json` 및 `partners-recruiting/server/track.ts`는 PL-B2c3의 `owns` 경계 밖이므로 계약에 따라 직접 수정하지 않고 보고합니다 (`node customer-home/scripts/ds/scan-public-writes.mjs --write` 실행 시 즉시 동기화 가능).
- PL-B2c3 작업 대상 범위(감사 로그, 커서, CSV 익스포트, 관리자 도움말, 인덱스)는 100% 정상 구현 및 0-에러 검증 완료되었습니다.
