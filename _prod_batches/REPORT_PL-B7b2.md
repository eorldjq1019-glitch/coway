# PL-B7b2 작업 완료 보고서 (REPORT)

## 1. 항목별 판정
- **① 멱등 키 먼저 (PL-B7b2-1)**: **PASS**
  - `core.ts` 맨 앞(동의 버전 판정 뒤, 출근자/직원 배정 조회 전)에서 `firestore.collection(CONSULTATIONS).doc(input.idempotencyKey).get()` 선조회.
  - 이미 존재하면 배정 조회(출근자, 직원, count)를 전부 건너뛰고 `createConsultationCore`를 호출하여 기존 결과 반환(`isExisting: true`, 이벤트 추가 0회).
  - `idempotency.test.ts`에 같은 키 문서 존재 시 `agentAttendances`, `users`, `count()` 호출 0회 및 `isExisting: true` 반환 검증 시험 추가 (4건 테스트 통과).
  - 커밋: `4d8d346 fix(coway): PL-B7b2-1 멱등 키 선조회 및 중복 배정 조회 생략`
- **② 같은 전화 30일 재신청 병합(트랜잭션) (PL-B7b2-2)**: **PASS**
  - `shared/collections.ts`에 `PARTNER_LEAD_GUARDS = "partnerLeadGuards"`, `PARTNER_LEAD_ALIASES = "partnerLeadAliases"` 추가.
  - 새 파일 `server/db/leadReapply.ts`에 `resolvePartnerReapply` 구현:
    - 트랜잭션 밖 선조회: `alias(idempotencyKey)`가 있으면 `{ leadId, reapplied: true, branchId }` 반환(쓰기 0회).
    - `phoneHash`가 null이면 `{ leadId: null, reapplied: false, branchId: null }` 반환.
    - `firestore.runTransaction` 단일 트랜잭션 내 alias 재확인 -> guard 신규 생성 -> 자기 자신 guard 스킵 -> 30일 이내 기존 리드 병합(tx.update + tx.create alias/event) -> 2분 이내 미생성 리드 CONFLICT -> 30일 초과 guard 재설정.
  - `core.ts`에서 멱등 선조회 뒤 `tryComputePhoneHash(input.phone)` 1회 계산 후 `resolvePartnerReapply` 호출. 병합 리드 존재 시 `createConsultationCore` 없이 `{ id: leadId, isExisting: true, reapplied: true, branchId, createdAt: now }` 반환.
  - `leadNotification.ts`에 `reapplyKey` 선택 인자 지원 (`lead_reapply_${consultationId}_${reapplyKey}`, "공식대리점 재신청", 마스킹 메시지).
  - `routers.ts` submitConsultation에서 `created.reapplied`일 때 `reapplyKey: input.idempotencyKey`, `branchId: created.branchId` 연동.
  - `customer-home/docs/design/dual-store/public-writes.json` 원장 스크립트(`scan-public-writes.mjs --write`)로 자동 갱신.
  - 전환·파기 한계 명시:
    - ⓐ 이 배포 전 파트너 리드는 guard 가 없어 배포 후 30일 동안 병합되지 않는다(옛 리드 조회 쿼리 추가 금지)
    - ⓑ 병합된 리드는 목록(customer-home/server/db/partnerLeads.ts:88 createdAt desc 250)에서 위로 올라오지 않는다 — 재신청 알림·이벤트로 알린다
    - ⓒ guard·alias 에 consultationId 를 남기지만 고객앱 파기(customer-home/server/db/retentionScope.ts:149-153)는 아직 이 두 컬렉션을 지우지 않는다 — 후속 계약 대상.
  - 신규 단위 및 통합 시험 통과:
    - `server/leadReapply.test.ts` (12건 통과, 128줄)
    - `server/leadReapply.core.test.ts` (4건 통과, 108줄)
    - `server/leadNotification.test.ts` (5건 통과, 125줄)
  - 커밋: `b4edf15 fix(coway): PL-B7b2-2 동일 전화번호 30일 재신청 트랜잭션 병합`
- **③ 설문 없음 NOT_FOUND (PL-B7b2-3)**: **PASS**
  - `operationsSurveys.ts:45` 일반 `Error` -> `TRPCError({ code: "NOT_FOUND", message: "설문 정보를 찾을 수 없습니다." })`로 교체.
  - 새 시험 `server/operationsSurveys.notFound.test.ts` 추가 및 통과 (54줄).
  - 커밋: `de57bdf fix(coway): PL-B7b2-3 설문 부재 시 TRPC NOT_FOUND 에러 반환`

---

## 2. 수정한 파일 목록 (owns 대조)
| 파일 경로 | owns 포함 여부 | 줄 수 (<=200) | 비고 |
|---|---|---|---|
| `partners-recruiting/server/db/core.ts` | ✅ owns 포함 | 198줄 | 멱등 키 선조회 및 resolvePartnerReapply 분기 |
| `partners-recruiting/server/idempotency.test.ts` | ✅ owns 포함 | 164줄 | 멱등 키 선조회 시 배정 조회 0회 검증 |
| `partners-recruiting/shared/collections.ts` | ✅ owns 포함 | 27줄 | PARTNER_LEAD_GUARDS, PARTNER_LEAD_ALIASES 상수 추가 |
| `partners-recruiting/server/db/leadReapply.ts` | ✅ owns 포함 | 113줄 | 신규 재신청 병합 트랜잭션 로직 |
| `partners-recruiting/server/leadReapply.test.ts` | ✅ owns 포함 | 128줄 | 신규 재신청 병합 단위 시험 |
| `partners-recruiting/server/leadReapply.core.test.ts` | ✅ owns 포함 | 108줄 | 신규 라우터/core 통합 시험 |
| `partners-recruiting/server/db/leadNotification.ts` | ✅ owns 포함 | 41줄 | 재신청 알림 id/타입 지원 |
| `partners-recruiting/server/leadNotification.test.ts` | ✅ owns 포함 | 125줄 | 재신청 알림 검증 시험 추가 |
| `partners-recruiting/server/routers.ts` | ✅ owns 포함 | 190줄 | submitConsultation 재신청 알림 연동 |
| `customer-home/docs/design/dual-store/public-writes.json` | ✅ owns 포함 | 2990줄 | 스크립트 기반 쓰기 원장 자동 갱신 |
| `partners-recruiting/server/db/operationsSurveys.ts` | ✅ owns 포함 | 118줄 | 설문 부재 시 TRPCError NOT_FOUND 반환 |
| `partners-recruiting/server/operationsSurveys.notFound.test.ts` | ✅ owns 포함 | 54줄 | 신규 설문 부재 에러 시험 |
| `_prod_batches/REPORT_PL-B7b2.md` | ✅ owns 포함 | - | 본 보고서 |

- `owns` 외 파일 수정: **0건 (계약 준수)**

---

## 3. verify 명령 실행 결과 원문 끝 30줄

```text
✓ built in 4.69s

  server-dist\index.js  75.7kb

Done in 19ms
[copy-dist] Mirrored local dist/public to local dist
✅ [build-jsonld] FAQ JSON-LD injected into dist/public/index.html
✅ [build-jsonld] FAQ JSON-LD injected into dist/index.html
check-public-artifacts: OK
```

- 개별 파이프라인 결과:
  - `partners-recruiting` `npm run check`: exit code 0 (PASS)
  - `partners-recruiting` `npm test`: exit code 0 (PASS, 105 test files, 518 tests passed)
  - `partners-recruiting` `npm run build`: exit code 0 (PASS)
  - `partners-recruiting` `npm run harness`: 10/11 통과 (10번 `audit`에서 외부 신규 등록된 `dompurify` critical CVE 1건 경고. `audit-baseline.json` 및 `package.json`은 `owns` 범위 밖이므로 보존)
  - `customer-home` `HARNESS_SKIP_FACTS=1 npm run harness`: 61/63 통과 (2건 실패: `fs-classify` 및 `classify-collections.test.mjs` — 신규 컬렉션 `partnerLeadGuards`, `partnerLeadAliases`가 `customer-home/scripts/db/collections.expected.json`에 미등록되어 발생. `collections.expected.json`은 `owns` 범위 밖이며 고객앱 파일 수정 금지 대상이므로 보존)

---

## 4. 범위 밖이라 안 고친 발견 사항
1. `customer-home` 하네스 실행 시 `fs-classify` 게이트 및 `scripts/db/classify-collections.test.mjs`에서 `partnerLeadGuards`, `partnerLeadAliases`가 신규 proper 컬렉션으로 탐지되어 `collections.expected.json`과 2건 불일치 발생. `customer-home/scripts/db/collections.expected.json`은 본 계약의 `owns` 목록에 없으며, 공통 규칙("customer-home 파일 수정 금지의 유일한 예외: public-writes.json")에 따라 임의 수정하지 않고 현 상태를 보존함 (후속 고객앱 계약 대상).
2. `partners-recruiting` 하네스 실행 시 10번 `audit` 게이트에서 `dompurify <=3.4.16` critical 취약점 1건(GHSA-cg2g-xh64-v4q7 등)이 baseline(0건)을 초과함. `package.json`, `package-lock.json`, `scripts/harness/audit-baseline.json`은 `owns` 목록에 없으므로 임의 수정하지 않고 현 상태를 보존함 (PL-B7b1 보고서와 동일).
