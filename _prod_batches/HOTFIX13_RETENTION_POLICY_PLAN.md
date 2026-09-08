---
intent: 사장님 결정(2026-09-07) — 수동 "봉투 파기" 버튼 제거, 보존·파기는 전부 자동 배치로. 계약 관련 정보는 전자상거래법상 5년 보존 후 자동 파기, 주민등록번호만 본사 접수 완료 후 야간 배치가 자동 파기(대리점은 주민번호 보유 법적 근거 없음). 5년 보존 기록의 CSV 내보내기는 사장(president) 이상만
risk: high
owns:
  - (배치별 owns 참조)
verify: (배치별 verify 참조)
attempt: 1
prior_failure:
  - none
open:
  - none
---

# HOTFIX13 — 보존·파기 자동화 + 사장 전용 CSV (2026-09-07, 13-A → 13-B)

## 사실(클로드 확인)
- `server/db/retention.ts:26` 보존 기본 365일 → `runLeadRetentionPurge`가 야간 `retention-purge`(`cronRoutes.ts:96`)로 상담을 비식별 파기. `consultations.ts:118-126` 삭제요청 시 `installed`/`completed`/`contractNumber` 건은 "5년 법정 보존"으로 보류(즉 계약 판정 기준은 이미 있다).
- `intake.confirmHqTransferred`(`routers/intake.ts:148-165`)가 `deleteSensitiveEnvelope`로 봉투 전체 삭제 + `envelopeDeleted: true` 감사. 봉투에는 `sensitive` 타입 필드 전부(주민번호·주소 등, `shared/intakeRules.ts`)가 들어간다.
- `cronRoutes.ts:97` `purge-envelopes`(`cleanupStaleSensitiveEnvelopes`) 이미 존재. `presidentProcedure`(`trpc.ts:108`) 존재. 상담 CSV 내보내기 없음(가격표만).
- HOTFIX12(9a24ecf)에서 버튼 라벨은 "본사 이관 완료 처리"로 바뀌었고 아직 파기를 수행한다.

## 공통 규칙
재해석 금지. push 금지. 세컨드브레인 접근 금지. 대화형 명령 금지. 테스트 삭제·약화 금지. 배치별 독립 커밋(제목 그대로). 8로케일 실번역. REPORT는 명령 출력 원문. **Firestore 운영 데이터 쓰기 금지**(코드만).

---
## HOTFIX13-A: 파기 자동화 (버튼에서 파기 제거, 주민번호 야간 자동 파기, 계약 건 5년)
1. `shared/intakeRules.ts`: `sensitive` 타입은 **주민등록번호(및 외국인등록번호) 필드만**. 주소·생년월일 등은 일반 필드로 상담 기록(`consultationRequests`/`intakePackets`)에 남는다. 봉투 스키마·기존 봉투 호환: 봉투에 남은 비민감 필드는 읽을 때 상담 기록으로 폴백.
2. `intake.confirmHqTransferred`: 봉투 삭제 호출 제거 → 상태만 `hq-transferred`(+`hqTransferredAt`, 감사 `envelopeDeleted` 필드 삭제). `LeadIntakePanel.tsx` 캡션을 "주민등록번호는 본사 접수 완료 후 야간 배치에서 자동 파기됩니다. 상담 기록·계약 정보는 5년 보존 후 자동 파기됩니다."로, 확인 다이얼로그도 동일(8로케일).
3. 야간 배치 `purge-envelopes`: 기존 stale 정리에 더해 **`submitted-to-hq` 또는 `hq-transferred` 상태인 상담의 봉투를 파기**(감사로그 `sensitive_envelope_delete`, reason `hq_transferred_auto`). 배치 100건 반복 최대 10회.
4. `retention.ts`: 보존 판정 이원화 — 계약 건(`installed`/`completed`/`contractNumber`)은 `contractCompletedAt ?? installedAt ?? updatedAt` 기준 **5년(1826일)**, 비계약 상담은 기존 `getRetentionDays()`(365일). `computeCutoffDate` 시그니처 유지, 새 함수 `resolveRetentionDays(doc)` 순수 함수 + 테스트(계약/비계약/경계).
5. 테스트: (a) confirmHqTransferred가 봉투를 삭제하지 않는다(목 delete 미호출) (b) 야간 배치가 submitted-to-hq 봉투를 삭제하고 감사로그를 남긴다 (c) 5년 미만 계약 건은 retention-purge에서 제외, 5년 초과는 파기 (d) 주소 필드가 봉투가 아닌 상담 기록에 저장된다.
**owns**: `customer-home/shared/intakeRules.ts`, `customer-home/shared/intakeRules.test.ts`, `customer-home/server/routers/intake.ts`, `customer-home/server/db/{intakePackets,sensitiveEnvelopes,retention,consultations}.ts`, `customer-home/server/_core/cronRoutes.ts`, `customer-home/server/**/*.test.ts`, `customer-home/client/src/components/admin/LeadIntakePanel.tsx`, `customer-home/client/src/components/admin/*.test.tsx`, `customer-home/client/src/locales/*.json`, `docs/operations-runbook.md`(보존 정책 절 추가), `_prod_batches/HOTFIX13-A/**`
**verify**: `cd customer-home && node scripts/check-artifacts.mjs HOTFIX13-A && npx vitest run server/intake.hqTransfer.test.ts server/retention.test.ts shared/intakeRules.test.ts && npm run build && npm run harness`

## HOTFIX13-B: 상담 기록 CSV 내보내기 — 사장 이상만
1. `server/routers/consultationsExport.ts` `exportCsv: presidentProcedure`(팀장·상담원 403). 입력: 기간(from/to)·상태 필터·`includeContact: boolean`. 출력: UTF-8 BOM CSV(AGENTS §4 표준). 열: 접수일·고객명·연락처(`includeContact` 아니면 마스킹)·지역·상태·담당·계약번호·본사접수일·설치일·정산금액. **주민등록번호는 어떤 경우에도 열에 없다.**
2. 내보내기마다 감사로그(`consultations.export_csv`, 행 수·필터·includeContact). 레이트리밋 10회/시간/사용자.
3. 관리자 인박스 상단 "CSV 내보내기" 버튼 — `president`·`super_admin`에게만 렌더(클라이언트 숨김 + 서버 403 이중). 375px 스크린샷(사장 계정 뷰·팀장 계정 뷰 각 1장).
4. 테스트: 팀장 호출 403, 사장 호출 200 + BOM + 헤더 열 검사 + 주민번호 열 부재, 감사로그 기록.
**owns**: `customer-home/server/routers/consultationsExport.ts`, `customer-home/server/routers.ts`, `customer-home/server/consultationsExport.test.ts`, `customer-home/client/src/pages/AdminInbox.tsx`, `customer-home/client/src/components/admin/AdminInboxExportButton.tsx`, `customer-home/client/src/components/admin/*.test.tsx`, `customer-home/client/src/locales/*.json`, `_prod_batches/HOTFIX13-B/**`
**verify**: `cd customer-home && node scripts/check-artifacts.mjs HOTFIX13-B && npx vitest run server/consultationsExport.test.ts && npm run build && npm run harness`

## 완료 후
클로드가 처리방침 문안 초안("계약 관련 정보 5년 보존 후 자동 파기, 주민등록번호는 본사 접수 완료 후 즉시 자동 파기, 내보내기는 대표 권한자만·감사기록")을 사장님 확인용으로 작성한다.

## HOTFIX13-C: 주민번호 보관 기간 설정화 (사장님 2026-09-07 — 지점 월간 본사 보고에 필요, 즉시 파기 불가)
**근거**: 코웨이 본사 월간 보고를 지점이 수행(위탁 업무) → 그 기간 보유 근거. 기본 **60일**(본사 접수 완료일 `submittedToHqAt` 기준), 사장이 30~90일 범위에서 조정.
1. `system_config/retention` 문서에 `sensitiveEnvelopeDays`(기본 60, 허용 30~90) 추가. 읽기 헬퍼 `getSensitiveRetentionDays()`(없으면 60). 관리자 `/admin/system` 설정 화면에 입력란(president 이상만 수정, 감사로그).
2. 야간 `purge-envelopes`: 13-A의 "submitted-to-hq/hq-transferred면 파기"를 **`submittedToHqAt + sensitiveEnvelopeDays < now`일 때만 파기**로 변경. 접수일이 없으면 파기하지 않고 경고 로그.
3. `LeadIntakePanel.tsx` 캡션: "주민등록번호는 본사 접수 완료 후 {N}일 보관(월간 보고용) 뒤 야간 배치에서 자동 파기됩니다."(N은 설정값, 8로케일).
4. 테스트: 접수 후 59일 → 미파기, 61일 → 파기, 설정 30일이면 31일 → 파기, 범위 밖 값(10, 120) 저장 거부.
**owns**: `customer-home/server/db/{sensitiveEnvelopes,systemConfig}.ts`, `customer-home/server/routers/{systemConfig,intake}.ts`, `customer-home/server/_core/cronRoutes.ts`, `customer-home/server/**/*.test.ts`, `customer-home/client/src/pages/AdminSystem*.tsx`, `customer-home/client/src/components/admin/LeadIntakePanel.tsx`, `customer-home/client/src/components/admin/*.test.tsx`, `customer-home/client/src/locales/*.json`, `docs/operations-runbook.md`, `_prod_batches/HOTFIX13-C/**`
**verify**: `cd customer-home && node scripts/check-artifacts.mjs HOTFIX13-C && npx vitest run server/ && npm run build && npm run harness`
5. **감사로그 1년 보존(사장님 2026-09-07)**: 야간 배치에 `purge-audit-logs` 단계 추가 — `auditLogs.createdAt < now - 365일` 문서를 배치 삭제(500건 반복, 최대 20회). 삭제 건수는 `retentionRuns`(또는 기존 실행 기록 컬렉션)에 남긴다(감사로그 자체엔 남기지 않음 — 순환 방지). 기간은 고정 365일(설정화하지 않는다). 테스트: 364일 → 유지, 366일 → 삭제. 런북·처리방침 문안에 "개인정보 접근·처리 기록 1년 보존 후 자동 파기".
6. **감사로그 CSV 내보내기 — 개발자(super_admin)만**(사장님 2026-09-07): `auditLogs.exportCsv: superAdminProcedure`(사장 포함 그 외 403). 입력 기간(from/to, 최대 1년)·action 필터. UTF-8 BOM CSV, 열: 시각(KST)·action·actorEmail·entityType·entityId·reason·before/after 요약. 내보내기 자체를 감사로그(`auditLogs.export_csv`)에 남긴다. 관리자 감사로그 화면(`AdminAuditLogs.tsx`)에 버튼 — super_admin에게만 렌더 + 서버 403 이중. 테스트: president 403, super_admin 200+BOM, 기록 생성.
**owns 추가**: `customer-home/server/routers/auditLogsRouter.ts`, `customer-home/server/auditLogsExport.test.ts`, `customer-home/client/src/pages/AdminAuditLogs.tsx`

## HOTFIX13-C 추가 항목 — A/B 검수 결함 정정 (클로드 감사 2ec9170, 2026-09-07; C와 같은 커밋)
**High(반드시)**
7. `db/sensitiveEnvelopes.ts:83-117` 파기 배치가 `orderBy`/`startAfter` 없이 매 라운드 같은 100건을 읽고 `deletedInRound===0`이면 종료 → 앞 100건이 비대상이면 주민번호 봉투가 영구 미파기. **커서 페이지네이션**(`orderBy(documentId)` + `startAfter(last)`)으로 전건 순회, 대상만 삭제. 테스트: 비대상 150건 뒤에 대상 1건 → 파기됨.
8. `db/retention.ts:83-129` 같은 결함 — 365일 초과·5년 미만 계약 건이 선두면 비계약 만료 리드 파기가 멈춤(A4가 만든 회귀). 커서 페이지네이션으로 전건 순회. 테스트: 계약 건 120건 뒤 만료 리드 1건 → 파기됨.
**Medium**
9. `intakeRules.ts:165-175` sensitive 판정을 부분 문자열(`includes("rrn")`)에서 **명시 키 화이트리스트**(`residentRegistrationNumber`, `foreignerRegistrationNumber` + 라벨 정규식 `주민\s*등록\s*번호|외국인\s*등록\s*번호`)로. `validateIntakeFieldType`(호출자 0) 삭제하거나 저장·조회 양쪽에서 호출.
10. `consultationsExport.ts:80` `region` 열이 `address`로 폴백 → 상세주소 유출. `region`만(시·구 단위). 상세주소는 CSV에 넣지 않는다.
11. CSV 수식 주입 방어: 값이 `= + - @ \t \r`로 시작하면 앞에 `'` 부착. 테스트 1건.
12. `limit(1000)` 무음 절단 → `orderBy(createdAt)` + 1000 초과 시 응답에 `truncated: true`와 감사로그 `rowCount`·`totalMatched` 둘 다 기록, 버튼에 경고 표시.
13. 상태 필터 이중 적용(`:41-50`) 정리 — 쿼리 필터 하나로.
14. 내보내기 사유(`reason`, 5~200자) 입력 필수 → 감사로그에 기록(로케일 안내문과 일치시킴).
15. 봉투 파기·패킷 조회의 건당 consultationRequests 읽기(N+1)는 `getAll` 배치 읽기로.
**owns 추가**: `customer-home/server/routers/consultationsExport.ts`, `customer-home/server/consultationsExport.test.ts`, `customer-home/server/db/retention.ts`, `customer-home/server/retention.test.ts`, `customer-home/shared/intakeRules.ts`, `customer-home/shared/intakeRules.test.ts`, `customer-home/server/intake.hqTransfer.test.ts`, `customer-home/client/src/components/admin/AdminInboxExportButton.tsx`

## HOTFIX13-D: C 검수 정정 (클로드 감사 a57407f, 2026-09-07) — push 전 필수
**Critical**
1. `db/sensitiveEnvelopes.ts:18` 저장 시 `expiresAt = now+14일`을 계속 심고, `cleanupStaleSensitiveEnvelopes`(`:172-186`)가 이를 무조건 삭제 → **60일 정책 무력화**. 정정: `expiresAt`은 `submittedToHqAt`이 없는 미접수 봉투에만 적용(접수 전 방치분 정리, 기본 30일), 접수된 봉투는 `purgeTransferredEnvelopes`(설정일수)만 담당. 기존 봉투의 `expiresAt`은 접수 완료 시 삭제(`confirmHqTransferred`/`submitIntakeToHq`에서 `FieldValue.delete()`). 테스트: 접수 완료 20일 된 봉투 → nightly 전체 체인(`retention-purge`→`purge-envelopes`) 실행 후 **잔존**; 접수 완료 61일 → 파기; 미접수 31일 → 파기.
2. `getSensitiveRetentionDays` 읽기 실패 시 60 반환(`:87-89`) → 파기 방향 fail-open. 실패 시 **파기 건너뜀**(null 반환 → 배치 skip + 경고 로그). 테스트 1건.
**High**
3. CSV 기간·상태 필터: `orderBy(createdAt desc).limit(1001)` 후 메모리 필터 → 과거 구간 누락. 기간·상태를 **Firestore 쿼리 조건**으로(복합 인덱스 필요하면 `firestore.indexes.json`에 추가 — 루트와 customer-home 두 파일 동일하게), `limit(1001)`은 그 뒤. `createdAt` 없는 문서는 기간 필터에서 **제외**(`:62,73` fail-open 제거). 삭제됐던 "상태·기간 필터링" 테스트 복원(+createdAt 없는 문서 제외 케이스).
4. `retention.test.ts` mock `where`가 필터를 무시해 364/366일 케이스가 무의미 → mock에 createdAt 비교 구현 또는 `resolveRetentionDays`+`computeCutoffDate`를 직접 단언하는 순수 테스트로. 364일 유지 케이스 추가.
**Low**
5. `validateIntakeFieldType` 삭제. 마스킹 값(`***`)·`purgedReason`·`includeContact:false`·봉투 파기 감사로그 단언 복원.
**owns**: `customer-home/server/db/{sensitiveEnvelopes,intakePackets,retention}.ts`, `customer-home/server/routers/consultationsExport.ts`, `customer-home/shared/intakeRules.ts`, `customer-home/server/**/*.test.ts`, `customer-home/firestore.indexes.json`, `firestore.indexes.json`, `_prod_batches/HOTFIX13-D/**`
**수정 금지**: `server/_core/trpc.ts`, `server/_core/roles.ts`
**verify**: `cd customer-home && node scripts/check-artifacts.mjs HOTFIX13-D && npx vitest run server/ && npm run build && npm run harness && cd .. && cmp firestore.indexes.json customer-home/firestore.indexes.json`
