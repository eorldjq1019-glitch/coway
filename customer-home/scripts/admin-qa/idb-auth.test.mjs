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
