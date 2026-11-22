---
intent: TCACHE2 — 읽기 예산 게이트가 서버 메모리 캐시 읽기(authLocks 60초 캐시, systemConfigs)를 화면별 예산에 넣어, 캐시 만료가 어느 화면 방문과 겹치느냐에 따라 실행마다 다른 화면이 실패한다(같은 커밋 두 실행: branches 18>15, partner-referrals 60>59, 레인 전체 2075 대 2074). 두 컬렉션을 시간 캐시로 분류해 화면별 판정에서 빼고, 시간 캐시 상한을 컬렉션별로 본다
risk: low
bundle: "배포 직전 QA 를 반복 실패시키는 읽기 예산 게이트 판정 한 곳과 그 시험이라 단독 처리"
owns:
  - "customer-home/scripts/check-read-budget.mjs"
  - "customer-home/scripts/check-read-budget.test.mjs"
tests_checked: "클로드가 11-22 레인 HEAD 9211e82 에서 확인: 같은 커밋 관리자 QA 두 번에서 authLocks 는 branches 2 / partner-referrals 2·overview 2, systemConfigs 는 합계 10·12 로 붙는 화면만 바뀌었다(이전 189def0 결과는 authLocks 0·systemConfigs 10, system_feature_flags 는 21·7·14). authLocks 읽기는 server/authLock.ts 172줄 getActivePwLockStart 가 요청마다 부르고 158줄 PW_LOCK_CACHE_MS 60초 캐시라 만료 시점에 따라 귀속이 바뀐다. TIME_CACHED_TOTAL_CAP 과 TIME_CACHED_COLLECTIONS 를 쓰는 곳은 check-read-budget.mjs 와 그 시험뿐(저장소 grep)."
owns_source: "클로드가 직접 읽음 — check-read-budget.mjs 15-18줄(16줄 시간 캐시 컬렉션 목록, 18줄 상한 21), 19-26줄 getEffectiveReadCount, 45-58줄 화면별 판정 반복문(45줄 합계 변수, 48줄 합계 더하기), 60-62줄 상한 판정. check-read-budget.test.mjs 6줄 import, 117-126줄 cap+1 시험, 128-136줄 FLAGREAD1 시험, 138줄 legacy numeric 시험 시작."
verify: cd customer-home && npx vitest run scripts/check-read-budget.test.mjs
attempt: 1
prior_failure:
  - none
open:
  - none
---

# TCACHE2 — 시간 캐시 컬렉션 추가와 컬렉션별 상한

작업 폴더: 레인 루트 `A:/lanes/coway-pdtrend1`, 경로는 `customer-home/` 기준. BOM 없는 UTF-8. 이 두 파일 말고는 고치지 마라.

## 할 일 (순서대로)

### 1. 시험 먼저 — `scripts/check-read-budget.test.mjs`

(가) 6줄 import 를 아래로 바꾼다.

```js
import { judgeReadBudget, initBudget, updateBaseline, TIME_CACHED_TOTAL_CAP, TIME_CACHED_CAPS } from "./check-read-budget.mjs";
```

(나) 기준 줄 `  it("handles legacy numeric data format without deduction", () => {` 바로 위에 아래 시험을 넣는다(뒤에 빈 줄 하나).

```js
  it("TCACHE2: authLocks·systemConfigs 는 화면 예산에서 빠지고 컬렉션별 상한(6·14)으로만 본다", () => {
    expect(TIME_CACHED_CAPS).toEqual({ system_feature_flags: 21, authLocks: 6, systemConfigs: 14 });
    const facts = (a, s) => ({
      lane: { commit: headCommit },
      ux: { reads: { "/admin/x": { total: 10 + a + s, byCollection: { users: 10, authLocks: a, systemConfigs: s } } } },
    });
    expect(judgeReadBudget(facts(6, 14), { "/admin/x": 10 }, baseDir).pass).toBe(true);
    const overA = judgeReadBudget(facts(7, 0), { "/admin/x": 10 }, baseDir);
    expect(overA.pass).toBe(false);
    expect(overA.errors.some((e) => e.includes("authLocks 7건 > 상한 6"))).toBe(true);
    const overS = judgeReadBudget(facts(0, 15), { "/admin/x": 10 }, baseDir);
    expect(overS.pass).toBe(false);
    expect(overS.errors.some((e) => e.includes("systemConfigs 15건 > 상한 14"))).toBe(true);
  });
```

기존 시험(117줄 cap+1, 128줄 FLAGREAD1 포함)은 한 글자도 바꾸지 마라.

### 2. `scripts/check-read-budget.mjs`

(가) 16줄을 아래로 바꾼다.

```js
export const TIME_CACHED_COLLECTIONS = ["system_feature_flags", "authLocks", "systemConfigs"];
```

(나) 18줄 `export const TIME_CACHED_TOTAL_CAP = 21;` 바로 아래에 두 줄을 넣는다.

```js
// TCACHE2: authLocks 는 로그인 잠금 확인 60초 캐시(server/authLock.ts PW_LOCK_CACHE_MS), systemConfigs 는 실행마다 붙는 화면이 바뀐다(같은 커밋 두 실행 실측 authLocks 2·4, systemConfigs 10·12). 화면 예산에서 빼고 레인 전체를 컬렉션별로 본다
export const TIME_CACHED_CAPS = { system_feature_flags: TIME_CACHED_TOTAL_CAP, authLocks: 6, systemConfigs: 14 };
```

(다) judgeReadBudget 안 45줄 `  let totalTimeCached = 0;` 을 `  const timeCachedTotals = {};` 로 바꾸고, 48줄 `      for (const col of TIME_CACHED_COLLECTIONS) totalTimeCached += data.byCollection[col] ?? 0;` 를 아래로 바꾼다.

```js
      for (const col of TIME_CACHED_COLLECTIONS) timeCachedTotals[col] = (timeCachedTotals[col] ?? 0) + (data.byCollection[col] ?? 0);
```

(라) 60-62줄 `  if (totalTimeCached > TIME_CACHED_TOTAL_CAP) {` 부터 그 닫는 `  }` 까지 3줄을 아래로 바꾼다.

```js
  for (const col of TIME_CACHED_COLLECTIONS) {
    const n = timeCachedTotals[col] ?? 0;
    if (n > TIME_CACHED_CAPS[col]) errors.push(`시간 캐시 컬렉션 합계 ${col} ${n}건 > 상한 ${TIME_CACHED_CAPS[col]}`);
  }
```

getEffectiveReadCount(19-26줄)는 TIME_CACHED_COLLECTIONS 를 그대로 쓰므로 고치지 않는다.

### 3. verify 를 돌려 시험 전부 통과를 확인한다.

## 허용

- 위 두 파일의 지정한 줄만 고친다.
- 끝나면 커밋한다:

git commit -m "fix(qa): TCACHE2 읽기 예산 — authLocks·systemConfigs 시간 캐시 분류, 컬렉션별 상한"

## 금지

- 상한 값(21·6·14)을 바꾸지 마라. BUDGET_TOLERANCE(check-read-budget.mjs:11)와 화면별 판정 식을 바꾸지 마라.
- 기존 시험을 지우거나 이름·단언을 바꾸지 마라.
- `_prod_batches/` 의 facts·reads-budget.json 을 고치지 마라.
