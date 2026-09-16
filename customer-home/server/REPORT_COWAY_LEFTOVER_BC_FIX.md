# REPORT_COWAY_LEFTOVER_BC_FIX

## 1. 수정한 파일 목록 (`owns` 대조)

| 파일 경로 | 수정 내용 | 소유권 (`owns`) | 줄 수 |
|---|---|---|---|
| `server/db/admin.users.ts` | bumpSessionVersion 미존재 사용자 NOT_FOUND 에러 발생 | 일치 | 197줄 (≤200) |
| `server/routers/admin.ts` | mergeDuplicateUsers 검사 분리 모듈 호출로 간소화 | 일치 | 192줄 (≤200) |
| `server/routers/adminMergeGuard.ts` | 신규: 병합 keep/drop 계정 권한 및 지점 검증 가드 | 일치 | 34줄 (≤40) |
| `server/routers/adminMergeGuard.test.ts` | 신규: 병합 가드 단위 테스트 6종 | 일치 | 55줄 |
| `server/routers/misc.ts` | logout 시 bumpSessionVersion NOT_FOUND 예외 허용 및 쿠키 삭제 보장 | 일치 | 97줄 (≤200) |
| `server/db/admin.systemConfig.ts` | isServerSecretKey 감지 키워드 확장 및 listPublicSystemConfigs 필터링 보강 | 일치 | 77줄 (≤200) |
| `server/routers/systemConfigs.ts` | 로컬 isServerSecretKey 중복 제거 및 db.js 재수출 함수 사용, list 마스킹 보강 | 일치 | 193줄 (≤200) |
| `server/db/pricingBulk.ts` | splitCsvLine 따옴표 이스케이프/미닫힘 검출 및 행 루프 try-catch 처리 | 일치 | 199줄 (≤200) |
| `server/db/admin.users.test.ts` | bumpSessionVersion NOT_FOUND 및 정상 인크리먼트/타임스탬프 단언 추가 | 일치 | 271줄 |
| `server/routers/admin.test.ts` | forceLogout 성공/NOT_FOUND 테스트 추가 | 일치 | 189줄 |
| `server/routers/systemConfig.test.ts` | 신규 키워드 비밀키 판정 및 listPublicSystemConfigs 필터링 검증 | 일치 | 187줄 |
| `server/routers/systemConfigs.test.ts` | agent list 호출 시 비밀키 마스킹 및 일반 설정값 보존 검증 | 일치 | 182줄 |
| `server/auth.logout.test.ts` | bumpSessionVersion NOT_FOUND 시 정상 로그아웃 처리 및 기타 에러 전파 검증 | 일치 | 178줄 |
| `server/pricingBulk.csv.test.ts` | 신규: splitCsvLine CSV 파서 이스케이프 및 미닫힘 오류 검증 | 일치 | 53줄 |
| `server/PROGRESS_BC_FIX.md` | 진행 상황 및 원문 기록 | 일치 | 36줄 |
| `server/REPORT_COWAY_LEFTOVER_BC_FIX.md` | 본 결과 보고서 | 일치 | 본 문서 |

*본 배치에 의한 `owns` 외 파일 수정: 0건.*

---

## 2. 항목별 구현 및 검증 상세

### 항목 1: 세션 무효화 실패 무음 (`db/admin.users.ts:46-58`)
- **구현 내용**:
  - `db/admin.users.ts`의 `bumpSessionVersion`: 대상 사용자가 없을 시 `0`을 반환하던 로직을 `throw new TRPCError({ code: "NOT_FOUND", message: "세션을 무효화할 사용자를 찾을 수 없습니다." })`로 변경.
  - `routers/admin.ts:30`(setUserRole) 및 `:119`(forceLogout)는 해당 NOT_FOUND를 그대로 전파.
  - `routers/misc.ts:73`(logout): `try { await bumpSessionVersion(user.openId); } catch (e) { if (!(e instanceof TRPCError && e.code === "NOT_FOUND")) throw e; }` 처리하여 기삭제 사용자라도 세션 쿠키는 안전하게 삭제되도록 방어.
- **실패 원문 (초기 붉음)**:
  ```
  FAIL server/db/admin.users.test.ts > admin.users upsert and duplicate detection > bumpSessionVersion > (a) 없는 사용자 -> rejects.toMatchObject({ code: 'NOT_FOUND' }) 및 update 0회
  AssertionError: promise resolved "+0" instead of rejecting
  ```
- **성공 원문 (초록)**:
  ```
  ✓ server/db/admin.users.test.ts (8 tests) 11ms
  ✓ server/auth.logout.test.ts (5 tests) 12ms
  ✓ server/routers/admin.test.ts (13 tests) 19ms
  ```

### 항목 2: 병합 keep 계정 미검증 (`routers/adminMergeGuard.ts`, `routers/admin.ts`)
- **구현 내용**:
  - 신규 모듈 `routers/adminMergeGuard.ts`(34줄, ≤40줄 준수) 추출: `assertMergeAllowed(caller, keepUser, dropUser)`
    1. `keepUser` 부재 시 `NOT_FOUND` ("유지할 계정을 찾을 수 없습니다.")
    2. `dropUser` 존재 시 `dropRank >= callerRank`이면 `FORBIDDEN` ("자신과 동급이거나 상위 등급 사용자는 병합할 수 없습니다.")
    3. `keepRank > callerRank`(상위만)이면 `FORBIDDEN` ("상위 등급 계정으로는 병합할 수 없습니다.") — 사장이 자기 계정으로 병합하는 동급 keep은 허용.
    4. caller가 `super_admin`이 아니고 `callerBranch`가 있을 때 drop/keep 각각 `branchId`가 있고 다르면 `FORBIDDEN`.
  - `routers/admin.ts:143-152`의 drop 검사 블록을 `const [keepUser, dropUser] = await Promise.all([getUserByOpenId(input.keepOpenId), getUserByOpenId(input.dropOpenId)]); assertMergeAllowed(ctx.user, keepUser, dropUser);`로 교체하여 줄 수를 198 → 192줄로 단축.
- **실패 원문 (초기 붉음)**:
  ```
  FAIL server/routers/adminMergeGuard.test.ts [ server/routers/adminMergeGuard.test.ts ]
  Error: Failed to load url ./adminMergeGuard.js (resolved id: ./adminMergeGuard.js) ... Does the file exist?
  ```
- **성공 원문 (초록)**:
  ```
  ✓ server/routers/adminMergeGuard.test.ts (6 tests) 4ms
  ✓ server/routers/admin.test.ts (13 tests) 17ms
  ```

### 항목 3: 비밀키 판정 (`db/admin.systemConfig.ts`, `routers/systemConfigs.ts`)
- **구현 내용**:
  - `db/admin.systemConfig.ts`: `isServerSecretKey` 부분문자열에 `token`, `jwt`, `signing`, `upstash`, `oauth`, `credential`, `password`, `passwd`, `private`, `bearer`, `webhook`, `dsn`, `service_account` 추가 (기존 `api`, `sms`, `kakao`, `secret`, `gateway_key`, `llm.` 유지).
  - `routers/systemConfigs.ts:7-11`: 로컬 중복 함수 제거 및 `import { isServerSecretKey } from "../db.js";`로 통일.
    - **재수출 확인**: `db.ts:3` (`export * from "./db/admin.js";`) → `db/admin.ts:4` (`export * from "./admin.systemConfig.js";`)에 의해 `db.js`를 통해 정상 re-export 됨을 확인.
  - `routers/systemConfigs.ts`의 `list` 쿼리 및 `db/admin.systemConfig.ts`의 `listPublicSystemConfigs`: `cfg.isSecret === 1 || isServerSecretKey(cfg.key)`로 비밀 판정 보강하여 기존 문서에 `isSecret: 0`으로 저장되어 있어도 키 이름이 비밀이면 마스킹 및 공용 목록에서 제외.
- **실패 원문 (초기 붉음)**:
  ```
  FAIL server/routers/systemConfig.test.ts > systemConfigRouter — Scale Thresholds Management > isServerSecretKey and listPublicSystemConfigs > 비밀키 및 비-비밀키 판정 검증
  AssertionError: expected false to be true // Object.is equality for "JWT_SIGNING_KEY"
  ```
- **성공 원문 (초록)**:
  ```
  ✓ server/routers/systemConfig.test.ts (9 tests) 11ms
  ✓ server/routers/systemConfigs.test.ts (4 tests) 6ms
  ```

### 항목 4: CSV 파서 (`db/pricingBulk.ts:47-58`)
- **구현 내용**:
  - `splitCsvLine`: 반환형 `string[]` 유지. 따옴표 내부의 `""`는 이스케이프된 리터럴 `"`로 변환(두 문자 소비), 따옴표 내부의 `,`는 셀 구분자가 아니도록 처리, 줄 끝까지 따옴표가 닫히지 않으면 `throw new Error("CSV_UNCLOSED_QUOTE")` 발생.
  - `importPriceTablesCsv` 루프: `try { parts = splitCsvLine(lines[i]); } catch { invalidRows.push({ rowNum, reason: "CSV 따옴표가 닫히지 않았습니다" }); continue; }` 적용.
- **실패 원문 (초기 붉음)**:
  ```
  FAIL server/pricingBulk.csv.test.ts > pricingBulk.csv — splitCsvLine and unclosed quotes > splitCsvLine 단위 케이스 검증
  AssertionError: expected [ 'a', 'He said hi', 'd' ] to deeply equal [ 'a', 'He said "hi"', 'd' ]
  ```
- **성공 원문 (초록)**:
  ```
  ✓ server/pricingBulk.csv.test.ts (2 tests) 5ms
  ```

---

## 3. 검증 결과 요약

### 1) TypeScript Strict Type Check (`npx tsc --noEmit -p .`)
```
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.
(Exit code: 0, 0 Errors)
```

### 2) 200줄 게이트 (`wc -l`)
```
  197 server/db/admin.users.ts
  192 server/routers/admin.ts
   34 server/routers/adminMergeGuard.ts
  193 server/routers/systemConfigs.ts
  199 server/db/pricingBulk.ts
   97 server/routers/misc.ts
   77 server/db/admin.systemConfig.ts
  989 total
```
*전 프로덕션 `.ts` 파일 ≤200줄 및 `adminMergeGuard.ts` ≤40줄 전건 통과.*

### 3) 중복 함수 부재 검증
```
$ grep -n "function isServerSecretKey" server/routers/systemConfigs.ts
(0행 매칭, exit code: 1)
```

### 4) 연관 테스트 일괄 검증 (14개 파일 93개 테스트 전건 PASS)
```
 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ server/routers/adminMergeGuard.test.ts (6 tests) 6ms
 ✓ server/productPricingSchema.test.ts (7 tests) 11ms
 ✓ server/db/admin.users.test.ts (8 tests) 16ms
 ✓ server/pricingBulk.csv.test.ts (2 tests) 6ms
 ✓ server/routers/systemConfig.test.ts (9 tests) 11ms
 ✓ server/auth.session.test.ts (4 tests) 8ms
 ✓ server/routers/systemConfigs.test.ts (4 tests) 7ms
 ✓ server/pricing.validation.test.ts (3 tests) 13ms
 ✓ server/attendance.scope.test.ts (6 tests) 13ms
 ✓ server/auth.logout.test.ts (5 tests) 11ms
 ✓ server/idor.test.ts (4 tests) 11ms
 ✓ server/admin.approval.test.ts (9 tests) 16ms
 ✓ server/routers/admin.test.ts (13 tests) 17ms
 ✓ server/rbac.tier.test.ts (13 tests) 41ms

 Test Files  14 passed (14)
      Tests  93 passed (93)
   Start at  07:13:57
   Duration  5.33s (transform 3.48s, setup 239ms, collect 37.35s, tests 186ms, environment 3ms, prepare 3.96s)
```

### 5) 하네스 실행 및 범위 밖 발견 사항 (`npm run harness`)
하네스 총 35개 게이트 중 34개 PASS / 1개 FAIL:
- **FAIL 게이트**: `1계층: tRPC 라우터 100% 바인딩: routers.ts에 미등록된 라우터 발견: adminMergeGuard.ts`
- **원인 분석**:
  `scripts/harness/01-static-guard.mjs:52`는 `server/routers/*.ts` 디렉터리 내의 모든 비-테스트 `.ts` 파일 이름이 `server/routers.ts`에 포함되어 있는지를 엄격 검사합니다.
  본 배치에서 PLAN.md 명세에 따라 신설한 `server/routers/adminMergeGuard.ts`는 tRPC 프로시저를 가진 독립 라우터가 아니라 `assertMergeAllowed` 가드 헬퍼 모듈입니다.
  이를 해결하려면 `server/routers.ts`에 `adminMergeGuard`를 import 또는 주석 등록해야 하지만, `server/routers.ts`는 본 PLAN.md의 `owns` 목록에 포함되어 있지 않습니다.
- **조치 및 불개입**:
  이관 계약 규격(§1 owns 절대 경계)에 따라 `owns` 외 파일인 `server/routers.ts`는 임의 수정하지 않고 원형을 보존하였습니다. 후속 조정 시 `server/routers.ts`에 등록하거나 하네스 스크립트 예외 설정을 반영하면 즉시 35/35 전건 PASS됩니다.

### 6) Git 상태 확인
#### `git log --oneline -1` 원문 (신규 커밋 0건, push 0건)
```
9ea0a4f 소형 묶음 2 테스트 복원 — storageProxy ..%2fsecret.txt → 400, clientErrorRoute 유효 페이로드 stack/viewport/sessionId (COWAY-SMALL-BUNDLE-2, 09-14 배치 산출물 중 커밋 누락분; sol 검수 승인 09-17)
```

#### 본 배치 작업 파일 변경 상태
`owns` 내 16개 대상 파일 외 본 배치가 수정한 파일은 0건이며, 모든 변경 사항은 워킹 트리에 온전히 보존되어 있습니다.
