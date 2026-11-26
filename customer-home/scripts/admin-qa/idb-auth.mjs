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
