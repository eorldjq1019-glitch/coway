---
intent: QAHANG1 — 관리자 전체 QA 가 시나리오 시작 전에 무한 대기한다(11-21 63분 시간 초과). 로그인 기록을 IndexedDB 에 넣는 페이지 함수가 저장소 없는 DB 에서 처리기 안 예외로 Promise 를 정착시키지 못해 page.evaluate 가 영원히 기다리기 때문이다. 저장소를 만들고 예외를 reject 로 돌리고 연결을 닫게 하고, 15초 시간 초과 안전망을 두며, 단위 시험·check 게이트 파일만 바뀌었을 때는 QA 재실행을 요구하지 않게 한다.
risk: medium
manual: contract-v1
owns:
  - customer-home/scripts/admin-qa/idb-auth.mjs
  - customer-home/scripts/admin-qa/idb-auth.test.mjs
  - customer-home/scripts/admin-qa/auth.mjs
  - customer-home/scripts/admin-qa/trpc-client.mjs
  - customer-home/scripts/admin-qa/scenarios/routes-all.mjs
  - customer-home/scripts/qa-commit.mjs
  - customer-home/scripts/qa-commit.test.mjs
  - PLAN.md
  - REPORT_QAHANG1.md
owns_source: git ls-files customer-home/scripts/admin-qa/auth.mjs customer-home/scripts/admin-qa/trpc-client.mjs customer-home/scripts/admin-qa/scenarios/routes-all.mjs customer-home/scripts/qa-commit.mjs customer-home/scripts/qa-commit.test.mjs
impact_source: grep -rln -e firebaseLocalStorageDb -e isCodePath -e isFactsCurrent customer-home/scripts customer-home/client/src customer-home/server customer-home/shared partners-recruiting/server partners-recruiting/client
tests_checked: grep -rln -e trpc-client.mjs -e /auth.mjs -e routes-all.mjs -e qa-commit.mjs customer-home/scripts --include=*.test.mjs
verify: cd customer-home && npx vitest run scripts/admin-qa/idb-auth.test.mjs scripts/qa-commit.test.mjs scripts/admin-qa/trpc-client.test.mjs scripts/admin-qa/ux-sweep-roles.test.mjs scripts/check-admin-live.test.mjs && node scripts/admin-qa/auth.mjs --selftest
attempt: 1
open:
  - none
---

# QAHANG1 — 관리자 QA IndexedDB 무한 대기 수정 + QA 신선도 범위 줄이기

## 할 일 (순서대로)

### 0. 먼저 한 줄로 답하라: 이 작업이 파일 편집 + CLI 만으로 가능한가 yes/no

### 1. 실패하는 시험 먼저

1-1. 새 파일 customer-home/scripts/admin-qa/idb-auth.test.mjs 를 아래 글자 그대로 만든다:
```js
import { describe, it, expect, afterEach, vi } from "vitest";
import { putAuthRecordInPage, readAuthTokenInPage, evaluateWithTimeout } from "./idb-auth.mjs";

// page.evaluate 처럼 함수 글자만으로 다시 만든다(모듈 안 다른 이름을 쓰면 여기서 ReferenceError).
const fresh = (fn) => new Function(`return (${fn.toString()})`)();
const within = (p, ms) =>
  Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error("HANG")), ms))]);

// 브라우저 IndexedDB 흉내: 처리기는 비동기로 부르고, 처리기 안 예외는 브라우저처럼 삼킨다.
function makeFakeIDB(existingStores) {
  const state = { dbs: new Map(), closed: 0 };
  if (existingStores) state.dbs.set("firebaseLocalStorageDb", { stores: existingStores });
  const fire = (fn) => {
    try {
      fn?.();
    } catch {
      /* 브라우저는 처리기 예외를 window 오류로만 보낸다 */
    }
  };
  const indexedDB = {
    open(name) {
      const req = {};
      setTimeout(() => {
        let db = state.dbs.get(name);
        const isNew = !db;
        if (isNew) {
          db = { stores: new Map() };
          state.dbs.set(name, db);
        }
        req.result = {
          objectStoreNames: { contains: (s) => db.stores.has(s) },
          createObjectStore: (s, opts) => db.stores.set(s, { keyPath: opts?.keyPath, rows: new Map() }),
          transaction: (s) => {
            const store = db.stores.get(s);
            if (!store) {
              const e = new Error(`NotFoundError: ${s}`);
              e.name = "NotFoundError";
              throw e;
            }
            const tx = {};
            tx.objectStore = () => ({
              put: (rec) => {
                store.rows.set(rec[store.keyPath], rec);
                setTimeout(() => fire(tx.oncomplete));
                return {};
              },
              getAll: () => {
                const g = {};
                setTimeout(() => {
                  g.result = [...store.rows.values()];
                  fire(g.onsuccess);
                  fire(tx.oncomplete);
                });
                return g;
              },
            });
            return tx;
          },
          close: () => {
            state.closed++;
          },
        };
        if (isNew) fire(req.onupgradeneeded);
        fire(req.onsuccess);
      });
      return req;
    },
  };
  return { indexedDB, state };
}

const record = {
  fbase_key: "firebase:authUser:TESTKEY:[DEFAULT]",
  value: { uid: "qa-uid", stsTokenManager: { accessToken: "id-token", refreshToken: "r", expirationTime: 1234567 } },
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("QAHANG1 관리자 QA IndexedDB 로그인 기록", () => {
  it("putAuthRecordInPage: DB 가 없어도 1초 안에 true 로 끝난다", async () => {
    const { indexedDB } = makeFakeIDB();
    vi.stubGlobal("indexedDB", indexedDB);
    expect(await within(fresh(putAuthRecordInPage)(record), 1000)).toBe(true);
  });

  it("putAuthRecordInPage: fbase_key 저장소에 레코드를 저장한다", async () => {
    const { indexedDB, state } = makeFakeIDB();
    vi.stubGlobal("indexedDB", indexedDB);
    await within(fresh(putAuthRecordInPage)(record), 1000);
    const store = state.dbs.get("firebaseLocalStorageDb").stores.get("firebaseLocalStorage");
    expect(store.keyPath).toBe("fbase_key");
    expect(store.rows.get(record.fbase_key)).toEqual(record);
  });

  it("putAuthRecordInPage: 끝나면 db.close() 를 부른다", async () => {
    const { indexedDB, state } = makeFakeIDB();
    vi.stubGlobal("indexedDB", indexedDB);
    await within(fresh(putAuthRecordInPage)(record), 1000);
    expect(state.closed).toBe(1);
  });

  it("readAuthTokenInPage: DB 가 없어도 1초 안에 빈 토큰으로 끝나고 닫는다", async () => {
    const { indexedDB, state } = makeFakeIDB();
    vi.stubGlobal("indexedDB", indexedDB);
    expect(await within(fresh(readAuthTokenInPage)(), 1000)).toEqual({ token: null, expirationTime: null });
    expect(state.closed).toBe(1);
  });

  it("readAuthTokenInPage: 저장된 토큰과 만료 시각을 읽는다", async () => {
    const rows = new Map([[record.fbase_key, record]]);
    const { indexedDB } = makeFakeIDB(new Map([["firebaseLocalStorage", { keyPath: "fbase_key", rows }]]));
    vi.stubGlobal("indexedDB", indexedDB);
    expect(await within(fresh(readAuthTokenInPage)(), 1000)).toEqual({ token: "id-token", expirationTime: 1234567 });
  });

  it("evaluateWithTimeout: 끝나지 않는 evaluate 는 시간 초과 오류로 끝난다", async () => {
    const page = { evaluate: () => new Promise(() => {}) };
    await expect(within(evaluateWithTimeout(page, () => 1, undefined, "probe", 50), 1000)).rejects.toThrow("probe 시간 초과");
  });

  it("evaluateWithTimeout: 정상 결과와 인자를 그대로 넘긴다", async () => {
    const page = { evaluate: vi.fn(async (fn, arg) => arg * 2) };
    expect(await evaluateWithTimeout(page, () => 1, 21, "probe", 50)).toBe(42);
  });
});
```

1-2. customer-home/scripts/qa-commit.test.mjs:6 `import { currentHead, isFactsCurrent } from "./qa-commit.mjs";` 를 아래로 바꾼다(글자 그대로):
```js
import { currentHead, isFactsCurrent, isCodePath } from "./qa-commit.mjs";
```

1-3. customer-home/scripts/qa-commit.test.mjs:83 `expect(isFactsCurrent("0000000000000000000000000000000000000000", tempDir)).toBe(false);` 다음 줄(:84, "해시 없음 false" 시험을 닫는 `  });`) 바로 아래, 파일 마지막 줄 `});`(:85) 바로 위에 아래 줄을 넣는다(글자 그대로, 들여쓰기 공백 2칸). 기존 시험 4개(:26 "같은 해시 true", :37 "문서만 바뀜 true", :57 "client 파일 바뀜 false", :74 "해시 없음 false")는 한 글자도 바꾸지 않는다:
```js

  function commitFiles(files, msg) {
    for (const [rel, body] of Object.entries(files)) {
      const full = path.join(tempDir, rel);
      fs.mkdirSync(path.dirname(full), { recursive: true });
      fs.writeFileSync(full, body, "utf8");
    }
    execSync("git add -A", { cwd: tempDir, stdio: "ignore" });
    execSync(`git commit -m "${msg}"`, { cwd: tempDir, stdio: "ignore" });
    return currentHead(tempDir);
  }

  it("QAHANG1: 시험 파일만 바뀜 true", () => {
    const first = commitFiles({ "initial.txt": "initial" }, "initial commit");
    commitFiles(
      {
        "customer-home/server/foo.test.ts": "// test",
        "customer-home/client/src/App.test.tsx": "// test",
        "customer-home/scripts/admin-qa/idb-auth.test.mjs": "// test",
      },
      "tests only"
    );
    expect(isFactsCurrent(first, tempDir)).toBe(true);
  });

  it("QAHANG1: check-*.mjs 게이트만 바뀜 true", () => {
    const first = commitFiles({ "initial.txt": "initial" }, "initial commit");
    commitFiles({ "customer-home/scripts/check-admin-qa.mjs": "// gate" }, "gate only");
    expect(isFactsCurrent(first, tempDir)).toBe(true);
  });

  it("QAHANG1: admin-qa/auth.mjs 바뀜 false", () => {
    const first = commitFiles({ "initial.txt": "initial" }, "initial commit");
    commitFiles({ "customer-home/scripts/admin-qa/auth.mjs": "// qa code" }, "qa code");
    expect(isFactsCurrent(first, tempDir)).toBe(false);
  });

  it.each([
    ["customer-home/client/src/App.tsx", true],
    ["customer-home/shared/csp.ts", true],
    ["customer-home/scripts/qa-commit.mjs", true],
    ["customer-home/scripts/admin-qa/auth.mjs", true],
    ["customer-home/scripts/admin-qa/check-integration.mjs", true],
    ["customer-home/server/adminMutations.lead.integration.test.ts", true],
    ["partners-recruiting/server/leadFlow.ts", true],
    ["customer-home/server/foo.test.ts", false],
    ["customer-home/server/foo.spec.ts", false],
    ["customer-home/client/src/App.test.tsx", false],
    ["customer-home/scripts/admin-qa/idb-auth.test.mjs", false],
    ["customer-home/scripts/check-admin-qa.mjs", false],
    ["customer-home/scripts/check-admin-qa.test.mjs", false],
    ["docs/guide.md", false],
  ])("QAHANG1: isCodePath(%s) → %s", (p, expected) => {
    expect(isCodePath(p)).toBe(expected);
  });
```

이 단계에서 idb-auth.test.mjs 는 idb-auth.mjs 가 없어 실패하고, qa-commit.test.mjs 의 "QAHANG1: 시험 파일만 바뀜 true"·"QAHANG1: check-*.mjs 게이트만 바뀜 true" 는 `expected false to be true` 로 실패해야 한다.

### 2. 새 파일 customer-home/scripts/admin-qa/idb-auth.mjs — 아래 글자 그대로 만든다
```js
// QAHANG1: 관리자 QA 가 브라우저 안에서 Firebase 로그인 기록(IndexedDB)을 다루는 함수.
// putAuthRecordInPage·readAuthTokenInPage 는 page.evaluate 로 글자가 넘어가 브라우저에서 돈다 —
// 그 안에서 이 파일의 다른 이름(상수·함수)을 쓰지 않는다.
// 저장소가 없으면 SDK 와 같은 모양(keyPath fbase_key)으로 만들고, 처리기 안 예외는 reject/빈 값으로, 끝나면 db.close().

export const EVALUATE_TIMEOUT_MS = 15000;

export function evaluateWithTimeout(page, fn, arg, label, ms = EVALUATE_TIMEOUT_MS) {
  let timer;
  const timeout = new Promise((_, rej) => {
    timer = setTimeout(() => rej(new Error(`[admin-qa] ${label} 시간 초과 ${ms}ms`)), ms);
  });
  return Promise.race([page.evaluate(fn, arg), timeout]).finally(() => clearTimeout(timer));
}

export async function putAuthRecordInPage(record) {
  return new Promise((res, rej) => {
    const req = indexedDB.open("firebaseLocalStorageDb", 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains("firebaseLocalStorage")) {
        req.result.createObjectStore("firebaseLocalStorage", { keyPath: "fbase_key" });
      }
    };
    req.onsuccess = () => {
      const db = req.result;
      try {
        const tx = db.transaction("firebaseLocalStorage", "readwrite");
        tx.objectStore("firebaseLocalStorage").put(record);
        tx.oncomplete = () => {
          db.close();
          res(true);
        };
        tx.onerror = () => {
          db.close();
          rej(tx.error);
        };
        tx.onabort = () => {
          db.close();
          rej(tx.error || new Error("IndexedDB 트랜잭션 중단"));
        };
      } catch (e) {
        db.close();
        rej(e);
      }
    };
    req.onerror = () => rej(req.error);
  });
}

export async function readAuthTokenInPage() {
  const none = { token: null, expirationTime: null };
  return new Promise((res) => {
    const req = indexedDB.open("firebaseLocalStorageDb", 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains("firebaseLocalStorage")) {
        req.result.createObjectStore("firebaseLocalStorage", { keyPath: "fbase_key" });
      }
    };
    req.onsuccess = () => {
      const db = req.result;
      try {
        const getReq = db.transaction("firebaseLocalStorage", "readonly").objectStore("firebaseLocalStorage").getAll();
        getReq.onsuccess = () => {
          const val = getReq.result?.[0]?.value?.stsTokenManager;
          db.close();
          res({
            token: val?.accessToken || null,
            expirationTime: typeof val?.expirationTime === "number" ? val.expirationTime : null,
          });
        };
        getReq.onerror = () => {
          db.close();
          res(none);
        };
      } catch {
        db.close();
        res(none);
      }
    };
    req.onerror = () => res(none);
  });
}
```

### 3. customer-home/scripts/admin-qa/auth.mjs — import 와 login 의 IndexedDB 기록

3-1. customer-home/scripts/admin-qa/auth.mjs:7 `import { RELOGIN_SETTLE_MS } from "./authRetry.mjs";` 바로 아래에 아래 한 줄을 넣는다(글자 그대로):
```js
import { evaluateWithTimeout, putAuthRecordInPage } from "./idb-auth.mjs";
```

3-2. login 함수 안 customer-home/scripts/admin-qa/auth.mjs:101 `await page.evaluate(` 줄부터 :136 `{ apiKey, uid, email, idToken: rest.idToken, refreshToken: rest.refreshToken }` 다음 줄 :137 `      );` 까지(37줄)를 지운 자리에 아래를 넣는다(글자 그대로, 들여쓰기 공백 6칸). 바로 위 :100 `await page.waitForTimeout(500);` 와 바로 아래 :138 `return { uid, email };` 는 그대로 둔다:
```js
      const now = Date.now();
      const record = {
        fbase_key: `firebase:authUser:${apiKey}:[DEFAULT]`,
        value: {
          uid,
          email,
          emailVerified: true,
          displayName: "QA 점검",
          isAnonymous: false,
          photoURL: null,
          providerData: [],
          stsTokenManager: {
            refreshToken: rest.refreshToken,
            accessToken: rest.idToken,
            expirationTime: now + 3600000,
          },
          createdAt: String(now),
          lastLoginAt: String(now),
          apiKey,
          appName: "[DEFAULT]",
        },
      };
      console.log("[auth] 로그인 기록 저장 시작");
      await evaluateWithTimeout(page, putAuthRecordInPage, record, "auth.putAuthRecord");
      console.log("[auth] 로그인 기록 저장 끝");
```

### 4. customer-home/scripts/admin-qa/trpc-client.mjs — getAuthTokenInfo

4-1. customer-home/scripts/admin-qa/trpc-client.mjs:3 `import { isUnauthed, RELOGIN_SETTLE_MS as DEFAULT_SETTLE_MS } from "./authRetry.mjs";` 바로 아래에 아래 한 줄을 넣는다(글자 그대로):
```js
import { evaluateWithTimeout, readAuthTokenInPage } from "./idb-auth.mjs";
```

4-2. getAuthTokenInfo 함수 안 customer-home/scripts/admin-qa/trpc-client.mjs:15 `const result = await page.evaluate(async () => {` 줄부터 :31 `  });` 까지(17줄) 지금의
```js
  const result = await page.evaluate(async () => {
    return new Promise((res) => {
      const req = indexedDB.open("firebaseLocalStorageDb");
      req.onsuccess = () => {
        const tx = req.result.transaction("firebaseLocalStorage", "readonly");
        const getReq = tx.objectStore("firebaseLocalStorage").getAll();
        getReq.onsuccess = () => {
          const val = getReq.result?.[0]?.value?.stsTokenManager;
          const token = val?.accessToken || null;
          const expirationTime = typeof val?.expirationTime === "number" ? val.expirationTime : null;
          res({ token, expirationTime });
        };
        getReq.onerror = () => res({ token: null, expirationTime: null });
      };
      req.onerror = () => res({ token: null, expirationTime: null });
    });
  });
```
를 아래 한 줄로 바꾼다(글자 그대로). 그 아래 :33-37 문자열 호환 분기와 `return result || { token: null, expirationTime: null };` 는 그대로 둔다:
```js
  const result = await evaluateWithTimeout(page, readAuthTokenInPage, undefined, "trpc.getAuthTokenInfo");
```

### 5. customer-home/scripts/admin-qa/scenarios/routes-all.mjs — fetchRole

5-1. customer-home/scripts/admin-qa/scenarios/routes-all.mjs:4 `import { SEL } from "../selectors.mjs";` 바로 아래에 아래 한 줄을 넣는다(글자 그대로):
```js
import { evaluateWithTimeout, readAuthTokenInPage } from "../idb-auth.mjs";
```

5-2. customer-home/scripts/admin-qa/scenarios/routes-all.mjs:45 `async function fetchRole(page) {` 부터 함수 끝 :67 `}` 까지(23줄, 바로 아래 :69 는 `export async function runRoutesAll(`) 지금의
```js
async function fetchRole(page) {
  try {
    return await page.evaluate(async () => {
      const token = await new Promise((res) => {
        const req = indexedDB.open("firebaseLocalStorageDb");
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction("firebaseLocalStorage", "readonly");
          const getReq = tx.objectStore("firebaseLocalStorage").getAll();
          getReq.onsuccess = () => res(getReq.result?.[0]?.value?.stsTokenManager?.accessToken || null);
          getReq.onerror = () => res(null);
        };
        req.onerror = () => res(null);
      });
      if (!token) return null;
      const resp = await fetch("/api/trpc/auth.me", { headers: { Authorization: `Bearer ${token}` } });
      const data = await resp.json();
      return data?.result?.data?.json?.role || data?.result?.data?.role || null;
    });
  } catch {
    return null;
  }
}
```
를 아래로 바꾼다(글자 그대로):
```js
async function fetchRole(page) {
  try {
    const { token } = await evaluateWithTimeout(page, readAuthTokenInPage, undefined, "routes-all.fetchRole");
    if (!token) return null;
    return await evaluateWithTimeout(
      page,
      async (t) => {
        const resp = await fetch("/api/trpc/auth.me", { headers: { Authorization: `Bearer ${t}` } });
        const data = await resp.json();
        return data?.result?.data?.json?.role || data?.result?.data?.role || null;
      },
      token,
      "routes-all.fetchRole.me"
    );
  } catch {
    return null;
  }
}
```

### 6. customer-home/scripts/qa-commit.mjs:21-24 isCodePath
지금의
```js
export function isCodePath(filePath) {
  const norm = filePath.replace(/\\/g, "/");
  return /(?:^|\/)(?:customer-home\/)?(client|server|shared|scripts)\//.test(norm);
}
```
를 아래로 바꾼다(글자 그대로):
```js
export function isCodePath(filePath) {
  const norm = filePath.replace(/\\/g, "/");
  if (!/(?:^|\/)(?:customer-home\/)?(client|server|shared|scripts)\//.test(norm)) return false;
  // QAHANG1: 관리자 QA 결과에 안 담기는 파일은 QA 재실행을 요구하지 않는다.
  // 단위 시험(*.test.*·*.spec.*)은 빼되, 통합 시험은 QA --integration 이 돌리므로 코드로 둔다.
  if (/\.(test|spec)\.[^/]+$/.test(norm) && !/\.integration\.test\.[^/]+$/.test(norm)) return false;
  // scripts 바로 밑 check-*.mjs 게이트는 결과를 판정만 한다(admin-qa/check-integration.mjs 는 코드로 남음).
  if (/(?:^|\/)scripts\/check-[^/]+\.mjs$/.test(norm)) return false;
  return true;
}
```

| 경로 | isCodePath 기대 |
|---|---|
| customer-home/client/src/App.tsx | true |
| customer-home/shared/csp.ts | true |
| customer-home/scripts/qa-commit.mjs | true |
| customer-home/scripts/admin-qa/auth.mjs | true |
| customer-home/scripts/admin-qa/check-integration.mjs | true |
| customer-home/server/adminMutations.lead.integration.test.ts | true |
| partners-recruiting/server/leadFlow.ts | true |
| customer-home/server/foo.test.ts · foo.spec.ts · client/src/App.test.tsx | false |
| customer-home/scripts/admin-qa/idb-auth.test.mjs | false |
| customer-home/scripts/check-admin-qa.mjs · check-admin-qa.test.mjs | false |
| docs/guide.md | false |

### 7. 줄 수 확인
고친 뒤 줄 수: auth.mjs 150줄 이하, trpc-client.mjs 190줄 이하, routes-all.mjs 175줄 이하, idb-auth.mjs·idb-auth.test.mjs 각 200줄 이하.

### 8. verify 를 포그라운드로 돌려 exit 0 확인 후 커밋
`git add customer-home/scripts/admin-qa/idb-auth.mjs customer-home/scripts/admin-qa/idb-auth.test.mjs customer-home/scripts/admin-qa/auth.mjs customer-home/scripts/admin-qa/trpc-client.mjs customer-home/scripts/admin-qa/scenarios/routes-all.mjs customer-home/scripts/qa-commit.mjs customer-home/scripts/qa-commit.test.mjs`
git commit -m "QAHANG1: 관리자 QA IndexedDB 로그인 기록 무한 대기 수정(저장소 생성·예외 reject·close·15초 안전망) + 단위 시험·check 게이트만 바뀌면 QA 재실행 요구 안 함"

## 허용
- REPORT_QAHANG1.md 에 verify 결과 마지막 15줄과 고친 파일별 줄 수를 적는 것.
- idb-auth.test.mjs 를 위 글자 그대로 만드는 것(새 파일).

## 금지
- owns 밖 파일 수정 금지. 특히 customer-home/scripts/admin-qa/live-auth.mjs(:112-130 맞는 예, 건드리지 않음), customer-home/scripts/admin-qa/README.md, customer-home/scripts/admin-qa/authRetry.mjs, 게이트 6개 customer-home/scripts/check-admin-qa.mjs:23·check-public-ux.mjs:37·check-partners-ux.mjs:40·check-role-ux.mjs:32·check-read-budget.mjs:34·check-admin-live.mjs:19, customer-home/scripts/check-admin-live.test.mjs, customer-home/scripts/admin-qa/ux-sweep-roles.test.mjs, customer-home/scripts/admin-qa/trpc-client.test.mjs, customer-home/vitest.config.ts.
- 기존 시험 삭제·완화·skip 금지: customer-home/scripts/qa-commit.test.mjs 기존 4개(:26·:37·:57·:74), customer-home/scripts/admin-qa/trpc-client.test.mjs 전체, customer-home/scripts/admin-qa/ux-sweep-roles.test.mjs 전체, customer-home/scripts/check-admin-live.test.mjs 전체 — 시험 이름·단언 개수 유지. 새 시험(idb-auth.test.mjs 7개, qa-commit.test.mjs QAHANG1 4개)도 단언을 줄이거나 기대값을 바꾸지 않는다.
- 기능 삭제 금지: login 의 재시도 반복(auth.mjs:78 `for (let attempt = 1; attempt <= 3; attempt++) {`)·admin.me 확인·:100 500ms 대기·relogin 을 지우거나 바꾸지 않는다. getAuthTokenInfo 의 문자열 호환 분기(trpc-client.mjs:33-36)를 지우지 않는다.
- putAuthRecordInPage·readAuthTokenInPage 안에서 모듈 안 다른 이름(EVALUATE_TIMEOUT_MS·evaluateWithTimeout 등) 참조 금지 — 브라우저로 글자만 넘어간다. 두 함수에 매개변수를 더하지 않는다.
- readAuthTokenInPage 가 돌려주는 모양 `{ token, expirationTime }` 바꾸기 금지(ux-sweep-roles.test.mjs 가짜 evaluate 가 이 모양을 돌려준다). getAuthTokenInfo 의 evaluate 두 번째 인자는 undefined 그대로(trpc-client.test.mjs:38 `if (!args) return "fake-token";`).
- isCodePath 에서 client|server|shared|scripts 아래 코드 파일을 더 빼거나 vercel.json 등 새 경로를 더하는 것 금지(위 표 그대로).
- 시험 감지 분기(process.env·스택 검사) 금지. 시간 초과 값을 시험용으로 바꾸는 분기 금지(시험은 ms 인자로만 넘긴다).
- BOM 없이 저장, 한글은 파일 편집 도구로(셸 echo 금지). 하네스·시험은 포그라운드로만(백그라운드로 띄우고 기다리지 마라). git push 금지.
