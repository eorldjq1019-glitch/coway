---
intent: PL-B2c2 — 마케팅 동의 시각 문자열→Timestamp 보정 스크립트(기본 dry-run). optOut 이 marketingOptOutAt·updatedAt 을 ISO 문자열로 써 왔고(PL-B2c1 이 앞으로는 Date 로 고침) QA 시드·레거시 데이터에 marketingConsentAt 문자열이 있을 수 있어, Firestore 정렬·`!= null` 필터가 타입별로 갈라진다. 이미 쌓인 문자열을 고칠 도구를 만든다 — 실행(운영 쓰기)은 사장님 승인 후 배포 단계.
risk: medium
owns:
  - customer-home/server/db/consentTimeBackfillPlan.ts
  - customer-home/server/consentTimeBackfillPlan.test.ts
  - customer-home/scripts/backfill-consent-timestamps.ts
  - _prod_batches/REPORT_PL-B2c2.md
owns_source: 클로드 확인(서브 조사, main ef6ed4d) — 문자열 writer 는 customer-home/server/routers/marketingConsents.ts:176-182 optOut(`new Date().toISOString()` 을 marketingOptOutAt·updatedAt 에) 하나, QA 시드 scripts/admin-qa/scenarios/destructive-crmUi.mjs:169 marketingConsentAt ISO 문자열 / 정상 writer 는 shared/consultationCore.ts:96-98·server/db/autoAssign.ts:99-100·server/db/agentIntake.ts:117(Date) / 컬렉션 consultationRequests(server/db/collections.ts:3) / 시각 판정 헬퍼 server/db/consentTime.ts `toConsentDate`(PL-B2c1 이 만든다 — **B2c1 합류 후 출발**) / 백필 템플릿 scripts/backfill-lead-email-enc.ts(:17-60 인자, :68-93 자격증명, :98-101 project_id 대조, :142-147 documentId 페이지, :162 lastUpdateTime 전제조건 update, :187 요약 JSON) + 순수 함수 server/db/emailBackfillPlan.ts 와 시험 server/emailBackfillPlan.test.ts / `--confirm <건수>` 방식은 scripts/backfill-contracted-at.mjs:73-133.
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-B2c2 — 동의 시각 문자열 보정 스크립트

## 공통 규칙
1. 재해석 금지. owns 밖 수정 금지. 미커밋 변경 원복 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지.
2. **명령 실행**: 시작 전 기준선 하네스를 돌리지 마라. 모든 명령은 동기로 끝까지 기다린다 — 백그라운드로 넘어가면 command_status 로 끝날 때까지 확인. "기다리는 중"으로 끝내기 금지.
3. **실패하는 시험 먼저**. 200줄 규칙(새 파일 각각 200줄 이하).
4. 커밋은 항목별(`feat(coway): PL-B2c2-<번호> …`), 마지막 REPORT(verify 출력 원문 끝 30줄·항목별 판정).
5. **이 스크립트를 실제 Firestore 에 대고 실행하지 마라 — dry-run 도 금지**(운영 읽기도 할당량을 쓴다, 10-20 사고). 실행해도 되는 것은 `npx tsx scripts/backfill-consent-timestamps.ts --help` 하나. 동작 확인은 전부 목 Firestore 시험으로.
6. 한글은 파일 편집 도구로 쓰고 셸로 쓰지 마라. 커밋 전 diff 에 `??` 깨짐이 없는지 확인.

## 할 일
1. **순수 판정** `server/db/consentTimeBackfillPlan.ts`:
   - `export const CONSENT_TIME_FIELDS = ["marketingConsentAt", "marketingOptOutAt", "updatedAt"] as const`.
   - `export function planConsentTimeFix(data: Record<string, unknown>): { updates: Record<string, Date>; skipped: { field: string; reason: "date-only" | "no-offset" | "unparseable" }[] }` — 각 필드에 대해: 값이 **문자열이 아니면 아무것도 안 한다**(Date·Timestamp·null·undefined·숫자 그대로). 문자열이면 ① 앞뒤 공백 제거 후 `^\d{4}-\d{2}-\d{2}$`(날짜만) → skipped "date-only"(시각대를 추측하지 않는다) ② 끝이 `Z` 또는 `[+-]\d{2}:\d{2}` 가 아니면 → skipped "no-offset"(Date.parse 가 실행 PC 시각대로 읽어 결과가 기계마다 달라진다) ③ `toConsentDate(문자열)`(server/db/consentTime.ts) 가 null → skipped "unparseable" ④ 그 외 updates[field] = 그 Date.
   - 시험 `server/consentTimeBackfillPlan.test.ts`: `"2026-09-01T10:00:00Z"` → Date(같은 getTime) / `"2026-09-01T19:00:00+09:00"` → 위와 같은 순간 / `" 2026-09-01T10:00:00.123Z "` → Date / `"2026-09-01"` → date-only / `"2026-09-01T10:00:00"` → no-offset / `"2026-02-30T10:00:00Z"` → unparseable / `"abc"` → no-offset / `""`·`"   "` → unparseable(공백 제거 후 빈 문자열은 ① 전에 unparseable) / `"2026-09-01T10:00:00+0900"`(콜론 없는 오프셋) → no-offset / Date 객체·`{ toDate: () => new Date() }`·null·undefined·`1700000000` → updates·skipped 둘 다 비어 있음 / 세 필드 동시에 문자열 → updates 키 3개 / 이 함수 결과에 원래 문자열 값이 들어가지 않음(skipped 에 raw 없음).
2. **실행기** 같은 파일에 `export async function runConsentTimeBackfill(firestore: Firestore /* firebase-admin/firestore 의 타입 import, implicit any 금지 */, opts: { apply: boolean; confirm?: number; limit?: number; page: number; log: (s: string) => void })`:
   - `consultationRequests` 를 `orderBy(FieldPath.documentId()).limit(page)` + `startAfter(마지막 문서)` 로 끝까지(또는 limit 건까지) 읽으며, 각 문서에 planConsentTimeFix → updates 가 있으면 `{ ref, updateTime, updates }` 를 모은다. skipped 는 사유별 건수와 문서 id(최대 50개)만 집계.
   - 결과 `{ scanned, planned, skipped: {date-only, no-offset, unparseable}, skippedIds, written: 0, conflicts: 0 }`. **값(시각 문자열)·이름·전화 등 문서 내용은 log·결과 어디에도 넣지 않는다**(문서 id·필드명·건수만).
   - `apply` 가 false → 쓰기 0회, 결과 반환.
   - `apply` 가 true → `confirm !== planned` 이면 `Error("확인 건수 불일치: 예정 N건, --confirm M")` 를 던지고 쓰기 0회. 같으면 각 항목을 `ref.update(updates, { lastUpdateTime: updateTime })` — gRPC code 9(FAILED_PRECONDITION) 또는 메시지에 FAILED_PRECONDITION 이 있으면 conflicts++ 후 계속, 그 외 오류는 그대로 던진다. **updatedAt 을 새 시각으로 바꾸지 마라**(updates 에 있는 필드만 쓴다).
   - 시험(같은 시험 파일): 목 firestore(문서 5개: 문자열 2·Timestamp 1·date-only 1·필드 없음 1, page 2 로 3페이지) → scanned 5·planned 2·skipped date-only 1, 두 번째 조회의 startAfter 가 첫 페이지 마지막 문서 / dry-run → update 0회 / apply·confirm 1(불일치) → throw·update 0회 / apply·confirm 2 → update 2회, 각 두 번째 인자가 `{ lastUpdateTime: 그 문서 updateTime }` / 한 건이 FAILED_PRECONDITION → conflicts 1·written 1·throw 없음 / 다른 오류 → throw / limit 3 → scanned 3 에서 멈춤 / log 로 나간 문자열 전체에 원래 시각 문자열("2026-09-01T10:00:00Z")이 없음.
3. **CLI** `scripts/backfill-consent-timestamps.ts`(scripts/backfill-lead-email-enc.ts 의 자격증명 로드·요약 JSON 저장 방식을 복사 — 그 파일의 parseInt 인자 파싱과 project_id 대조는 **복사하지 말고** 위 순수 함수를 쓴다, 암호 키 사전점검 부분은 빼라): 인자 `[--apply --project <ID> --confirm <N>] [--limit N] [--page N(1~400, 기본 200)] [--help]`. **인자 파서·쓰기 대상 확인은 순수 함수로 consentTimeBackfillPlan.ts 에 두고 CLI 는 호출만**:
   - `export function parseBackfillArgs(argv: string[]): { ok: true; args } | { ok: false; error: string }` — `--confirm`·`--limit`·`--page` 값은 **문자열 전체가 `^[1-9]\d*$`** 일 때만 허용(`parseInt` 금지 — `2oops`·`1.5`·`""`·`-1`·`0` 거부), 같은 플래그 두 번·알 수 없는 플래그·값 없는 플래그 거부, `--apply` 인데 `--project`·`--confirm` 중 하나라도 없으면 거부. CLI 는 ok false 면 error 출력 후 exit 2.
   - `export function resolveTargetProject(input: { cli?: string; saProjectId?: string; envProjectId?: string }): { ok: true; projectId } | { ok: false; error }` — server/_core/firestore.ts:36-41 와 같은 우선순위(환경변수 VITE_FIREBASE_PROJECT_ID 가 있으면 그것, 없으면 서비스 계정 project_id)로 실제 대상 프로젝트를 정하고, apply 일 때는 `cli` 가 그 값과 **그리고** 서비스 계정 project_id 와 모두 같아야 ok(공백 trim 후 비교, 빈 값은 불일치). CLI 는 Firestore 를 열기 **전에** 이것을 부르고 ok false 면 쓰기·읽기 0회로 exit 2. dry-run 은 대상 프로젝트를 출력만.
   - 시험(같은 시험 파일): parseBackfillArgs — 정상 dry-run 인자 없음 / `--apply --project p --confirm 2` ok / `--confirm 2oops`·`1.5`·`""`·`0`·`-1` 거부 / `--confirm 2 --confirm 3` 거부 / `--apply --project p`(confirm 없음) 거부 / `--page 401` 거부 / 알 수 없는 `--force` 거부. resolveTargetProject — env B·sa A·cli A → 거부(대상은 B) / env 없음·sa A·cli A → ok A / env A·sa A·cli A → ok / cli 없음(apply) → 거부 / `" A "` 와 `"A"` → 같은 것으로.
   - CLI 나머지: 두 dotenv 호출에 `{ quiet: true }` 를 넣고, 다른 어떤 출력보다 먼저 `DRY-RUN` 또는 `APPLY` 를 첫 줄에 출력. 본문은 runConsentTimeBackfill 호출과 결과 출력·저장뿐(판정 로직 중복 금지). USAGE 에 "먼저 dry-run 으로 planned 건수를 확인하고 그 숫자를 --confirm 에 넣는다" 한 줄.
   - REPORT 에 `npx tsx scripts/backfill-consent-timestamps.ts --help` 출력 원문.

## 하지 마라 / 해도 된다
- 하지 마라: 스크립트 실제 실행(--help 외), marketingConsents.ts optOut 수정(PL-B2c1 소관), consentTime.ts 수정, 다른 컬렉션 대상 추가, 날짜만·오프셋 없는 문자열을 추측 변환, package.json 스크립트 추가.
- 해도 된다: 새 시험 파일의 목 firestore 직접 작성, emailBackfillPlan 시험의 목 방식 복사.
