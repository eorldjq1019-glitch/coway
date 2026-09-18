---
intent: "관리자 전수 검증 Q3 — 프로덕션에서 사장님이 직접 누르는 A1 17건 체크리스트와, 남은 QA 표식 문서를 찾아 정리하는 도구(기본 목록만, --confirm 시 재확인 후 삭제). 에이전트는 프로덕션에 로그인·클릭하지 않는다"
risk: medium
owns_source: 'MUTATION_TIERS 표의 A1 17행을 근거로 만드는 신규 파일 4개이며 기존 파일은 수정하지 않는다'
owns:
  - scripts/admin-qa/prod-a1-checklist.md
  - scripts/admin-qa/prod-cleanup.mjs
  - scripts/admin-qa/prod-cleanup.test.mjs
  - _prod_batches/REPORT_Q3.md
verify: node --check scripts/admin-qa/prod-cleanup.mjs && node scripts/admin-qa/prod-cleanup.mjs --selftest && npx vitest run scripts/admin-qa/prod-cleanup.test.mjs && npm run harness && node scripts/check-artifacts.mjs Q3
attempt: 1
prior_failure:
  - none
open:
  - none
---

# Q3: 프로덕션 A1 체크리스트 + 정리 도구

**먼저 읽어라**: `_prod_batches/ADMIN_FULL_QA_20260918/PLAN_MASTER.md` §0·F22·§4-Q3, `MUTATION_TIERS.md` 의 A1 17행(계층 열이 `A1`).

## 절대 규칙
- 포그라운드만. 시작 시 하네스 금지, 마지막 1회. **프로덕션 접근 0**(이 배치는 프로덕션에 연결하지 않는다 — `--selftest`·테스트는 순수 함수만). 셸 env 프리픽스·`bash -c`·백그라운드 금지.
- `prod-cleanup.mjs` 는 **최상위 부수효과 0**(firebase 초기화·네트워크 전부 `main()` 안). vitest 가 `scripts/**/*.test.mjs` 를 하네스에서 돌리므로 테스트는 **스크립트를 spawn 하지 않고** 순수 함수만 import 해 단언한다.
- 200줄 이하, `!` 금지, 새 의존성 금지. 끝에 `git add <owns> && git commit -m "Q3: 프로덕션 A1 체크리스트 + 정리 도구"`.

## 1. `scripts/admin-qa/prod-a1-checklist.md`
- 표 5열: `# | mutation(router.procedure) | 화면 경로 → 누를 버튼(소스 파일:행 근거) | 입력값 | 기대 결과 → 되돌리기`. MUTATION_TIERS A1 17행 **전부**, 순서는 표 번호순.
- 입력값 규칙: 이름/라벨/코드는 `QA_<YYYYMMDD>_<seq>`(예 `QA_20260919_01`), `products.upsert` 는 **visible 꺼짐**, `partnerAdmin.upsertHeroSlide`/`upsertCareerCard` 는 **enabled 꺼짐**(화면에 토글이 없으면 그 행에 "토글 없음 — 생성 후 즉시 삭제" 라고 적는다). 화면 경로·버튼은 `client/src/pages/Admin*.tsx`·`components/admin/**` 를 읽어 파일:행을 적는다(추측 금지).
- `consultations.create`·resendSms 계열은 목록에 없어야 한다.
- 상단 안내 3줄: ① 사장님 계정(MFA)으로만 ② 각 행은 생성→수정→삭제까지 한 번에 ③ 끝나면 `node scripts/admin-qa/prod-cleanup.mjs --prefix QA_<YYYYMMDD>` 로 남은 문서 목록 확인, 목록이 맞으면 `--confirm` 추가.

## 2. `scripts/admin-qa/prod-cleanup.mjs`
- `export const TARGET_COLLECTIONS = [ { collection:"products", field:"name" }, { collection:"organizationUnits", field:"name" }, { collection:"catalogTags", field:"name" }, { collection:"partnerHeroSlides", field:"title" }, { collection:"partnerCareerCards", field:"title" }, { collection:"special_codes", field:"code" }, { collection:"savedFilters", field:"name" } ]` — 필드명은 각 `server/db/*.ts` 의 실제 쓰기 코드를 grep 해 확정(REPORT 에 원문). 컬렉션명도 마찬가지.
- `export function selectTargets(docs, prefix)`: `{id, data}` 배열에서 해당 field 문자열이 `prefix` 로 **시작**하는 것만. `export function resolveMode(flags)`: `prefix` 없으면 throw, `confirm` 없으면 `"list"`, 있으면 `"delete"`.
- `main()`: `--prefix` 필수(`QA_` 로 시작하지 않으면 exit 2). `.env` 서비스계정으로 named app `"qa-cleanup"` (env 에 `FIRESTORE_EMULATOR_HOST` 가 있으면 그쪽 — Q6 게이트 테스트용). `list` 모드: 컬렉션별 대상 id·필드값 출력, exit 0, 삭제 0. `delete` 모드: 각 문서를 **재조회해 prefix 재확인** 후 삭제, 삭제 건수 출력. 재확인 실패는 건너뛰고 경고.
- `--selftest`: `selectTargets`·`resolveMode` 를 고정 입력으로 assert 후 exit 0.

## 3. `scripts/admin-qa/prod-cleanup.test.mjs` (vitest, 순수 함수만)
① prefix 불일치 문서 제외 ② 필드가 없는 문서 제외 ③ `resolveMode({prefix:"QA_x"})` → `list` ④ `resolveMode({prefix:"QA_x", confirm:true})` → `delete` ⑤ prefix 없음 → throw. **`main` 호출·spawn·firebase import 없음.**

## 4. REPORT_Q3.md
- 체크리스트 17행 표 그대로 + 각 행의 소스 근거 grep 원문. TARGET_COLLECTIONS 필드명 근거 grep 원문. verify 5단계 출력·exit. 하네스 전문(마지막 1회).
