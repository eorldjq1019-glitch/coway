---
intent: "관리자 전수 검증 Q4 — C 계층(비가역·파괴·민감정보) 40건과 D 계층(외부 시스템 경유) 18건 중 화면이 있는 mutation 을 에뮬레이터 레인에서 실제 클릭해 사후 상태·부수효과 0회·폴백 경로를 단언하는 시나리오. 에뮬레이터라 눌러도 된다"
risk: medium
owns_source: 'ls scripts/admin-qa/drive.mjs scripts/admin-qa/selectors.mjs scripts/admin-qa/scenarios/routes-all.mjs'
owns:
  - scripts/admin-qa/scenarios/destructive-*.mjs
  - scripts/admin-qa/scenarios/external-*.mjs
  - scripts/admin-qa/selectors.mjs
  - scripts/admin-qa/assert.mjs
  - _prod_batches/ADMIN_FULL_QA_20260918/facts-q4.json
  - _prod_batches/REPORT_Q4.md
verify: node scripts/admin-qa/lane.mjs --emulator 127.0.0.1:8080 --seed scripts/admin-qa/seed/export --scenarios destructive,external --out _prod_batches/ADMIN_FULL_QA_20260918/facts-q4.json && npm run harness && node scripts/check-artifacts.mjs Q4
attempt: 1
prior_failure:
  - Q2a 1차: `networkidle` 대기가 끝나지 않았다. 시나리오에서 networkidle 금지
open:
  - none
---

# Q4: destructive 40 + external 18

**먼저 읽어라**: `PLAN_MASTER.md` §0·F2·F3·F16·F18·§4-Q4, `expected.json`(`groups.destructive` 40 / `groups.external` 18 — 수정 금지, `excluded.mfa` 4건은 **절대 시나리오에 넣지 않는다**), `MUTATION_TIERS.md`, Q2a 의 `drive.mjs`·`assert.mjs`·`selectors.mjs`, Q2b 의 `scenarios/write-safe-*.mjs`(작성 예시·selectors 사용법).

## 절대 규칙
- 포그라운드만. 레인은 lane.mjs 만. 시작 시 하네스 금지, 마지막 1회. 셸 env 프리픽스·`bash -c`·백그라운드·`networkidle` 금지.
- 프로덕션 쓰기 0. **TOTP 계산·MFA 화면 통과·MFA 시크릿 복호화 금지**(expected 가 MFA 4건을 제외했다. 목록에 나타나면 계약 오류 → `open`). Auth 쓰기 금지.
- `data-testid` 소스 추가·소스 수정 금지. UI 로 못 일으키면 skip 이 아니라 `open` 보고(REPORT 미달성 표).
- 시나리오는 **자기 대상 문서를 먼저 만들고** 파괴한다. Q1 시드 문서(consultationRequests 10 등)를 지우거나 purge 하지 않는다 — 다음 시나리오가 쓴다.
- 파일 200줄 이하(라우터별 분할), 새 의존성 금지. 끝에 `git add <owns> && git commit -m "Q4: destructive 40 + external 18 시나리오"`.

## 0. 혼합 모드 (사장님 결정 2026-09-19, Q2b 와 동일)
- 모든 시나리오에 `mode: "ui" | "api"` 필수. `expected.json.uiRequiredDestructive` **14건은 반드시 UI 실클릭**(확인 다이얼로그 포함, `page.evaluate` 로 tRPC 호출 금지, `page.waitForResponse` 로 해당 프로시저 응답을 잡는다). 나머지 destructive 26 + external 18 은 API 모드 허용(1차 Q2b 방식: 페이지 컨텍스트에서 Bearer 토큰으로 tRPC 호출) — facts 에 `mode:"api"` 로 정직하게 기록.
- judge 는 `uiRequiredDestructive` 의 `mode === "ui"` 를 강제한다(Q2b attempt 2 가 assert.mjs 에 `uiRequired` 강제를 넣었다 — 같은 방식으로 `uiRequiredDestructive` 도 읽도록 **assert.mjs 를 owns 에 추가**해 확장. 다른 로직 수정 금지).
- 거부 경로(부수효과 0회) 10건 이상은 UI 모드 중에서 고른다(낮은 권한 계정으로 버튼이 안 보이거나 눌러도 거부되는지).

## 1. destructive (40)
- 각 id: 대상 생성 → 화면에서 실제 버튼(확인 다이얼로그 포함) → **사후 상태 단언**: 삭제·purge 는 `doc.expected: "__absent__"`, 권한 변경은 role 값, flag 는 flag 값, 정산은 status 값, 언마스킹·reveal 은 응답에 원문 필드가 있고 `auditLogs` 에 해당 action 문서가 생겼는지(감사로그 단언은 `doc` 로 `auditLogs` 의 새 문서 필드 확인).
- **거부 경로 최소 10건**(권한 낮은 계정 또는 잘못된 입력으로 같은 버튼): `TRPC` 오류 토스트/메시지 확인 + **부수효과 0회** — 실행 전후 대상 컬렉션 문서 수와 대상 문서 `updatedAt` 동일을 `doc` 단언 2개로. 거부 경로를 건 id 목록을 REPORT 에.
- 로그인은 시드 QA 계정(president). super_admin 전용 화면(developer-console 의 `featureFlags.toggle` 등)의 mutation 은 시드 super_admin 계정(있으면)으로 `relogin` — 없으면 `open`.
- F18 세션 3건 중 destructive 에 있는 것은 drive 가 마지막으로 정렬(sessionLast) — 시나리오 안에서 재로그인 금지.

## 2. external (18)
- 자격증명이 비어 있다(run-inside 가 R2·Supabase·Upstash 를 빈 문자열로). 각 id: 화면에서 실행 → 서버가 **던지지 않고 폴백**하는지 단언: 업로드 → 응답 URL 이 `/assets/` 로 시작(가짜 URL), Supabase 동기화 → `sync_failures` 문서 생성 또는 skip 로그, CSV export → 응답 본문 첫 줄이 헤더, 본사 전송 → 상태 필드 전이. facts 의 각 항목에 `unverified: "external"` 을 붙인다(assert.mjs 가 필드를 그대로 보존하는지 확인, 없으면 `ui` 문자열에 포함).
- 실제 외부 도달은 검증 대상이 아니다. REPORT 에 "외부 도달 미검증" 표.

## 3. F16 any 캐스트 4곳
- destructive/external 에 해당 id 가 있으면 `page.waitForResponse` 로 tRPC 응답 200 + 문서 변화 둘 다. 응답이 없으면 FAIL.

## 4. 완료 조건
- facts-q4 `summary.scenarios` = `{ total: 58, pass: 58, fail: 0, skipped: 0 }`, id 집합 == expected destructive ∪ external. 미달성이 있으면 exit 1 인 채로 REPORT 미달성 표 + 부분 커밋.

## 5. REPORT_Q4.md
- verify 3단계 출력·exit. facts summary 원문. 58건 표(id | 누른 것 | 사후 단언 expected/actual | pass). 거부 경로 id 목록(≥10). 외부 도달 미검증 표. 미달성 표. 하네스 전문.
