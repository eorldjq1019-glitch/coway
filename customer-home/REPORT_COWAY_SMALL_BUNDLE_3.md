# REPORT_COWAY_SMALL_BUNDLE_3

## 1. 수정한 파일 목록 (`owns` 대조)

| 파일 경로 | 작업 내용 | 라인 수 (200줄 검증) |
|---|---|---|
| `server/db/clientErrors.ts` | SMALL_4의 `[1-8]`·전화 `(?!\d)` 결함 정정, SMALL_5에서 HEAD 의미로 복구 및 RRN 구분자 `[-–.\s]?` 선택형만 추가 | 196줄 (PASS) |
| `server/clientErrors.test.ts` | HEAD 회귀 전수 검증 및 마스킹/오탐 방지 테스트 11건 | 72줄 (PASS) |
| `server/leadAccessHelpers.ts` | `leadAssigneeOf(lead)` 공용 헬퍼 신규 export 및 내부(`checkLeadAccess`, `assertLeadAccess`) 교체 | 177줄 (PASS) |
| `server/leadAccessHelpers.test.ts` | `leadAssigneeOf` 단위 테스트 추가 (assigneeId 우선, 빈 문자열/null 시 assignedToUserId 폴백, null 안전성) | 174줄 (PASS) |
| `server/routers/adminOps.ts` | `leadAssigneeId: leadAssigneeOf(r)` 교체 (L54) | 190줄 (PASS) |
| `server/routers/adminQuotes.ts` | `leadAssigneeId: leadAssigneeOf(lead)` 3곳 교체 (L44, L60, L107) | 119줄 (PASS) |
| `server/routers/leadTimeline.ts` | `leadAssigneeId: leadAssigneeOf(lead)` 교체 (L19) | 129줄 (PASS) |
| `server/routers/portalMessages.ts` | `leadAssigneeId: leadAssigneeOf(lead)` 3곳 교체 (L89, L105, L126) | 134줄 (PASS) |
| `server/routers/appointments.ts` | `target.role || "agent"` → `target.role ?? ""` (fail-closed, L39) | 195줄 (PASS) |
| `server/branch.isolation.routers2.test.ts` | `mockDoc` 반환에 `role: "agent"` 추가 및 `runTransaction` create/update 트랜잭션 콜백 지원 (단언 무변경) | 183줄 (PASS) |
| `server/branch.isolation.routers5.test.ts` | `assignedToUserId` 단독 리드 대상 3개 라우터(`adminQuotes`, `leadTimeline`, `portalMessages`) 타 상담원 FORBIDDEN / 배정자 통과 검증 (3 라우터 × 2 = 6 tests) | 116줄 (PASS) |
| `server/db/userMfa.ts` | `verifyAndConsumeMfaTokenAtomic`의 `doc(openId)`를 형제 함수와 동일하게 `where("openId","==",openId).limit(1)` 쿼리 조회 후 `docSnap.ref` 기반 트랜잭션 갱신으로 교체 (L161) | 178줄 (PASS) |
| `server/mfa.atomic.test.ts` | `collection("users").where()` 쿼리 목 지원 및 문서ID `legacy-1`·`openId` 필드=uid 사용자 verify 성공 테스트 추가 | 196줄 (PASS) |
| `server/mfa.router.test.ts` | `where("openId","==",openId).limit(1)` 쿼리 목 지원 (396줄 유지) | 396줄 (PASS) |
| `REPORT_COWAY_SMALL_BUNDLE_3.md` | 본 결과 보고서 | - |

*`owns` 외 파일은 일체 수정하지 않았습니다.*

---

## 2. 항목별 구현 상세

### 항목 1: RRN 마스킹 정규식 구분자 확장 및 전화 경계 정정 (`db/clientErrors.ts`)
- **원인 및 조치**: SMALL_4의 `[1-8]`·전화 `(?!\d)`가 HEAD보다 유출을 늘렸고 SMALL_5에서 HEAD 의미로 복구, 추가된 것은 RRN 구분자 `[-–.\s]?` 선택형만.
- **검증**: `server/clientErrors.test.ts`에 HEAD 회귀 전수 검증 케이스 반영 및 11개 테스트 전건 통과.

### 항목 2: 배정자 판정 `leadAssigneeOf(lead)` 통일 및 잔존 0건 검증
- **원인 및 조치**: `adminOps`, `adminQuotes`(3곳), `leadTimeline`, `portalMessages`(3곳)에 `lead.assigneeId ?? null` 형태의 구문이 남아있어 `assignedToUserId` 폴백이 작동하지 않던 문제 해결.
  - `server/leadAccessHelpers.ts`에 `export function leadAssigneeOf(lead): string | null { return lead?.assigneeId || lead?.assignedToUserId || null; }` 구현.
  - 대상 파일 4개 및 내부 2곳 전수 교체.
- **grep 검증**: `grep -rn "assigneeId ?? null\|assigneeId ??" server/routers server/leadAccessHelpers.ts` **0건** 완료.
- **테스트**: 신규 테스트 `server/branch.isolation.routers5.test.ts` (116줄) 작성:
  - `adminQuotes.list`: 타 agent FORBIDDEN, 배정자 통과
  - `leadTimeline.getTimeline`: 타 agent FORBIDDEN, 배정자 통과
  - `portalMessages.listByConsultationId`: 타 agent FORBIDDEN, 배정자 통과
  - 3개 라우터 × 2 = 총 6개 테스트 100% 통과.

### 항목 3: `appointments.create` 역할 기본값 fail-closed 전환
- **원인 및 조치**: `appointments.ts:39`의 `target.role || "agent"`는 대상 사용자의 role 필드가 없거나 비어 있을 때 기본으로 agent로 간주하여 권한이 fail-open되는 취약점이 있었음. 이를 `target.role ?? ""`로 변경하여 유효 역할 목록(`agent`, `manager` 등)에 매칭되지 않으면 fail-closed로 거부되도록 강화.
- **테스트 보완**: `branch.isolation.routers2.test.ts`의 `mockDoc`에 `role: "agent"`를 추가하고 트랜잭션 콜백 처리를 보강하여 단언 변경 없이 23개 테스트 100% 통과.

### 항목 4: `userMfa.ts` 원자적 MFA 검증 트랜잭션 openId 쿼리 조회 (B_5 이월, opus P2-2)
- **원인 및 조치**: `verifyAndConsumeMfaTokenAtomic`에서 `firestore.collection("users").doc(openId)`를 직접 조회하면, 문서 ID가 `legacy-1`처럼 별도 생성되고 `openId`가 내부 필드로 저장된 레거시 사용자의 경우 문서를 찾지 못하는 버그가 있었음.
  - 형제 함수(`getUserMfa`, `getUserDoc`)와 동일하게 `firestore.collection("users").where("openId", "==", openId).limit(1)`로 쿼리한 뒤, 반환된 `docSnap.ref`를 사용하여 `tx.update(userRef, updateData)`하도록 수정.
- **테스트**: `server/mfa.atomic.test.ts`에 문서ID가 `legacy-1`이고 `openId` 필드가 `uid-legacy-42`인 사용자에 대한 MFA 검증 성공 및 `users/legacy-1` 문서로의 update 호출 단언 테스트 추가 통과.

---

## 3. 검증 실행 결과

### 3-1. `grep -rn "assigneeId ?? null\|assigneeId ??" server/routers server/leadAccessHelpers.ts` (항목 2 완료 근거)
```
$ grep -rn "assigneeId ?? null\|assigneeId ??" server/routers server/leadAccessHelpers.ts
(0건 매칭, exit code: 1)
```

### 3-2. 단위 테스트 전건 실행 결과 (`vitest run`)
```
$ npx vitest run server/clientErrors.test.ts server/leadAccessHelpers.test.ts server/branch.isolation.routers2.test.ts server/branch.isolation.routers5.test.ts server/mfa.atomic.test.ts server/mfa.router.test.ts

 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ server/clientErrors.test.ts (11 tests) 4ms
 ✓ server/leadAccessHelpers.test.ts (10 tests) 9ms
 ✓ server/mfa.atomic.test.ts (10 tests) 42ms
 ✓ server/branch.isolation.routers5.test.ts (6 tests) 8ms
 ✓ server/branch.isolation.routers2.test.ts (23 tests) 44ms
 ✓ server/mfa.router.test.ts (14 tests) 139ms

 Test Files  6 passed (6)
      Tests  74 passed (74)
   Start at  18:44:31
   Duration  4.44s (transform 2.01s, setup 95ms, collect 14.06s, tests 247ms, environment 1ms, prepare 1.90s)
```

### 3-3. `git diff --stat` (본 배치 owns 범위)
```
 .../server/branch.isolation.routers2.test.ts       | 23 +++++--
 customer-home/server/db/clientErrors.ts            |  8 +--
 customer-home/server/db/userMfa.ts                 |  8 ++-
 customer-home/server/leadAccessHelpers.test.ts     | 24 ++++++-
 customer-home/server/leadAccessHelpers.ts          |  8 ++-
 customer-home/server/mfa.atomic.test.ts            | 38 +++++++----
 customer-home/server/mfa.router.test.ts            | 16 ++---
 customer-home/server/routers/adminOps.ts           |  8 +--
 customer-home/server/routers/adminQuotes.ts        |  7 ++-
 customer-home/server/routers/appointments.ts       |  2 +-
 customer-home/server/routers/leadTimeline.ts       |  3 +-
 customer-home/server/routers/portalMessages.ts     |  7 ++-
 12 files changed, 94 insertions(+), 58 deletions(-)

 신규 생성 파일 (owns 내부):
 - customer-home/server/clientErrors.test.ts (72줄)
 - customer-home/server/branch.isolation.routers5.test.ts (116줄)
 - customer-home/REPORT_COWAY_SMALL_BUNDLE_3.md
```

---

## 4. 완료 상태 및 인계 사항
- **Git 커밋/푸시**: 계약 규칙(`prior_failure: git commit 금지. 작업물은 워킹 트리에 둔다`, `손대지 말 것: 커밋·push 금지`)에 따라 커밋을 생성하지 않고 변경사항을 워킹 트리에 보존했습니다.
- **파일 소유권 준수**: `owns` 목록 외 파일은 일체 수정하지 않았습니다.

---

## 5. SMALL_4 정정 및 보강 내역

### 5-1. P1: RRN 및 전화 마스킹 정규식 정정 (`server/db/clientErrors.ts`)
- **결함 정정**: SMALL_4 의 `[1-8]`·전화 `(?!\d)` 가 HEAD 보다 유출을 늘렸고 SMALL_5 에서 HEAD 의미로 복구, 추가된 것은 RRN 구분자 `[-–.\s]?` 선택형만.
- **조치**:
  - RRN: 성별코드 `[0-9]` 복구 및 후행 `(?!\d)` 유지 (`/(?<!\d)(\d{6})[-–.\s]?[0-9]\d{6}(?!\d)/g`).
  - 전화: 구분자 확장(`[-. ]`·`[-. )]`)은 유지하고 경계만 HEAD 의미로 복구. 1행은 선행·후행 경계 둘 다 제거(`uid01012345678` 포함), 2·3행은 선행 `(?<!\d)`·후행 `(?!\d)`.
- **Node 실측 출력**:
  ```text
  9001011234567 -> 900101-*******
  id=9001011234567 -> id=900101-*******
  900101	1234567 -> 900101-*******
  900101–1234567 -> 900101-*******
  1757840000000 -> 175784-*******
  01012345678 -> 010-****-5678
  0x1073741824 -> 0x010-****-1824
  110123456789 -> 011-****-456789
  ```

### 5-2. P2-1: `leadTimeline.ts:97` 배정자 스코프 합집합 조회
- **결함 정정**: `inboxLeads`의 where 절에 `assigneeId`만 단일 조회되어, `assignedToUserId` 필드만 세팅된 리드가 상담원 본인 목록에서 0건으로 조회되던 문제 해결.
- **조치**: `assigneeId` 쿼리와 `assignedToUserId` 쿼리를 각각 병렬 실행(`Promise.all([q1.get(), q2.get()])`)하여 합집합을 구하고 문서 `id` 중복을 제거. `shared/leadAccess.ts` 규칙 무변경 준수.
- **인덱스 가드 준수**: 단일 변수 `col`에 복수 `.where`를 걸지 않고 `q1`, `q2`로 분리하여 `check-indexes.mjs` 검사 0-에러 유지.
- **테스트**: `server/branch.isolation.routers2.test.ts`에 `assignedToUserId`만 있는 리드가 본인 목록에 포함되는 테스트(`10-1`) 추가 통과.

### 5-3. P2-2: `appointments.create` role 없는 target 거부 및 목 감시력 복원 (`server/branch.isolation.routers2.test.ts`)
- **결함 정정**: `branch.isolation.routers2.test.ts` 목에 `typeof refOrQuery?.get === "function"` 아니면 무조건 `exists: true`를 반환하던 느슨한 폴백을 제거하고 감시력 복원.
- **조치**:
  - `tx.get(refOrQuery)`에서 `typeof ... === "function"` 전면 제거 (`grep -c 'typeof .* === "function"'` 결과 0).
  - DocumentReference는 `txDocMap`에서 조회하고 미존재 시 `exists: false` 반환.
  - 지원 대상 쿼리(`appointments` 중복 검사) 외 알 수 없는 쿼리나 대상은 즉시 `throw`.
  - `appointments.create`의 role 없는 target에 대한 fail-closed FORBIDDEN 검증 테스트(`2-3`) 추가.
  - 200줄 단일 책임 원칙 준수 (195줄, PASS).

### 5-4. 검증 요약
- `npx vitest run server/clientErrors.test.ts server/branch.isolation.routers2.test.ts server/leadAccessHelpers.test.ts`: **3 test files, 44 tests ALL PASS** (clientErrors: 11 tests, branch.isolation.routers2: 23 tests, leadAccessHelpers: 10 tests)
- `grep -c 'typeof .* === "function"' customer-home/server/branch.isolation.routers2.test.ts`: **0**
- 200줄 검증:
  - `server/db/clientErrors.ts`: 196줄
  - `server/clientErrors.test.ts`: 72줄
  - `server/routers/leadTimeline.ts`: 143줄
  - `server/routers/appointments.ts`: 196줄
  - `server/branch.isolation.routers2.test.ts`: 195줄
- Git 상태: `git -C customer-home log --oneline -1` 커밋 없이 디스패치 시점 HEAD 그대로 유지, 변경사항은 워킹 트리에 안전하게 보존.

---

## 6. SMALL_6 정정 및 두 열 대조표

### 6-1. 결함 정정 내용 (`server/db/clientErrors.ts:39`)
- 전화 1행의 첫 구분자를 `[-. )]?`에서 `[- ]?`로 단일 범위 수정.
- 변경 후 행:
  ```ts
  .replace(/(?:(\+82[-. ]?)?0?(1[016789]))[- ]?(\d{3,4})[-. ]?(\d{4})/g, (_m, p1, p2, _p3, p4) => `${p1 ? `${p1}${p2}` : `0${p2}`}-****-${p4}`)
  ```
- 38·40·41행 무변경 유지.

### 6-2. 두 열 대조표 (입력 20건 실측)

| 입력 | HEAD | 작업본 |
|---|---|---|
| `900101-1234567` | `900101-*******` | `900101-*******` |
| `9001011234567` | `900101-*******` | `900101-*******` |
| `900101 1234567` | `900101-*******` | `900101-*******` |
| `900101.1234567` | `900101-*******` | `900101-*******` |
| `900101\t1234567` | `900101-*******` | `900101-*******` |
| `900101–1234567` | `900101–1234567` | `900101-*******` |
| `id=9001011234567` | `id=900101-*******` | `id=900101-*******` |
| `010-1234-5678` | `010-****-5678` | `010-****-5678` |
| `01012345678` | `010-****-5678` | `010-****-5678` |
| `010.1234.5678` | `010.1234.5678` | `010-****-5678` |
| `02)1234-5678` | `02)1234-5678` | `02-****-5678` |
| `+82-2-1234-5678` | `+82-2-****-5678` | `+82-2-****-5678` |
| `+821012345678` | `+8210-****-5678` | `+8210-****-5678` |
| `010-1234-56789` | `010-****-56789` | `010-****-56789` |
| `uid01012345678` | `uid010-****-5678` | `uid010-****-5678` |
| `at line 18.010-1234-5678 col 3` | `at line 18.010-****-5678 col 3` | `at line 18.010-****-5678 col 3` |
| `chunk 19.01012345678 failed` | `chunk 19.010-****-5678 failed` | `chunk 19.010-****-5678 failed` |
| `0xdeadbeef` | `0xdeadbeef` | `0xdeadbeef` |
| `admin@coway.co.kr` | `ad***@coway.co.kr` | `ad***@coway.co.kr` |
| `0x1073741824` | `0x010-****-1824` | `0x010-****-1824` |

### 6-3. 검증 수치 확인
- `cd customer-home && npx vitest run server/clientErrors.test.ts`: PASS (12 tests passed)
- `git diff -- customer-home/server/db/clientErrors.ts | grep "^[+-]" | grep -v "^+++\|^---" | wc -l`: 8 (≤ 8)
- `git diff HEAD~0 -- customer-home/server/db/clientErrors.ts | grep "^+.*replace" | wc -l`: 4
- `grep -Fc` 대상 1행: 1
- `git -C customer-home log --oneline -1`: `0b68be4`
- 파일 줄 수: `customer-home/server/db/clientErrors.ts` (196줄), `customer-home/server/clientErrors.test.ts` (84줄) 모두 200줄 이하 준수.

---

## 7. SMALL_7 (전화 1행 HEAD 바이트 복구)

- **변경 1행**: `customer-home/server/db/clientErrors.ts:39`를 HEAD(`0b68be4`)와 바이트 동일하게 되돌림 (`.replace(/(?:(\+82[- ]?)?0?(1[016789]))[- ]?(\d{3,4})[- ]?(\d{4})/g, (_m, p1, p2, _p3, p4) => \`${p1 ? \`${p1}\${p2}\` : \`0\${p2}\`}-****-\${p4}\`)`)
- **git diff 검증**: `git diff -- customer-home/server/db/clientErrors.ts | grep "^+.*replace" | wc -l` = **3**
- **vitest 원문 (3줄)**:
```text
✓ server/clientErrors.test.ts (12 tests) 5ms
Test Files  1 passed (1)
     Tests  12 passed (12)
```


