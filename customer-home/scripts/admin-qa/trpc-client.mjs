import superjson from "superjson";
import * as authModule from "./auth.mjs";
import { isUnauthed, RELOGIN_SETTLE_MS as DEFAULT_SETTLE_MS } from "./authRetry.mjs";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function isTokenExpiring(expirationTime, now = Date.now(), marginMs = 5 * 60 * 1000) {
  if (typeof expirationTime !== "number" || isNaN(expirationTime)) {
    return true;
  }
  return expirationTime - now < marginMs;
}

export async function getAuthTokenInfo(page) {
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

  if (typeof result === "string") {
    // Compatibility if page.evaluate returns a raw token string (e.g. In unit tests)
    return { token: result, expirationTime: Date.now() + 3600 * 1000 };
  }
  return result || { token: null, expirationTime: null };
}

export async function getAuthToken(page) {
  const info = await getAuthTokenInfo(page);
  return info?.token || null;
}

async function ensureValidToken(page) {
  let info = await getAuthTokenInfo(page);
  if (isTokenExpiring(info?.expirationTime)) {
    let base = "http://localhost:3002";
    try {
      if (page && page.url && page.url() && page.url() !== "about:blank") {
        base = new URL(page.url()).origin;
      }
    } catch {}
    const reloginFn = authModule.relogin;
    const settleMs = authModule.RELOGIN_SETTLE_MS ?? DEFAULT_SETTLE_MS ?? 2000;
    await reloginFn(page, base);
    if (settleMs > 0) {
      await sleep(settleMs);
    }
    info = await getAuthTokenInfo(page);
  }
  return info?.token || null;
}

async function fetchFromPage(page, ep, payload) {
  const t = await ensureValidToken(page);
  return page.evaluate(
    async ({ ep, payload, t }) => {
      const r = await fetch(`/api/trpc/${ep}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(t ? { Authorization: `Bearer ${t}` } : {}),
        },
        body: payload !== undefined ? JSON.stringify(payload) : undefined,
      });
      let json;
      let text = "";
      try {
        text = await r.text();
        json = JSON.parse(text);
      } catch (err) {
        json = { error: { message: text || "Invalid JSON response" } };
      }
      return { ok: r.ok, status: r.status, json, text };
    },
    { ep, payload, t }
  );
}

export async function trpcCall(page, ep, body) {
  const payload = body !== undefined ? superjson.serialize(body) : undefined;
  let result = await fetchFromPage(page, ep, payload);

  let bodyText = JSON.stringify(result.json || "") + " " + (result.text || "");
  let retryCount = 0;
  while (isUnauthed(result.status, bodyText) && retryCount < 2) {
    retryCount++;
    let base = "http://localhost:3002";
    try {
      if (page && page.url && page.url() && page.url() !== "about:blank") {
        base = new URL(page.url()).origin;
      }
    } catch {}
    const reloginFn = authModule.relogin;
    const settleMs = authModule.RELOGIN_SETTLE_MS ?? DEFAULT_SETTLE_MS ?? 2000;
    await reloginFn(page, base);
    if (settleMs > 0) {
      await sleep(settleMs);
    }
    result = await fetchFromPage(page, ep, payload);
    bodyText = JSON.stringify(result.json || "") + " " + (result.text || "");
  }

  if (!result.ok || result.json?.error) {
    const errorObj = result.json?.error;
    const message =
      errorObj?.json?.message ||
      errorObj?.message ||
      errorObj?.data?.message ||
      (typeof errorObj === "string" ? errorObj : JSON.stringify(errorObj)) ||
      `HTTP status ${result.status}`;
    throw new Error(`${ep} ${result.status}: ${message}`);
  }

  let data = result.json?.result?.data;
  if (data && typeof data === "object" && "json" in data) {
    try {
      data = superjson.deserialize(data);
    } catch {}
  }

  return {
    ...result.json,
    result: {
      ...result.json?.result,
      data,
    },
  };
}

// FLAGQA1B: tRPC query 절차는 GET 만 받는다(POST 면 405). opts.query 면 GET 에 input 을 주소로 싣는다.
export async function trpcCallNode(page, ep, body, base, opts = {}) {
  const t = await ensureValidToken(page);
  const payload = body !== undefined ? superjson.serialize(body) : undefined;
  const baseUrl = base || (page ? new URL(page.url()).origin : "http://localhost:3002");
  const isQuery = opts.query === true;
  const qs = isQuery && payload !== undefined ? `?input=${encodeURIComponent(JSON.stringify(payload))}` : "";
  const r = await fetch(`${baseUrl}/api/trpc/${ep}${qs}`, {
    method: isQuery ? "GET" : "POST",
    headers: {
      "Content-Type": "application/json",
      ...(t ? { Authorization: `Bearer ${t}` } : {}),
    },
    body: !isQuery && payload !== undefined ? JSON.stringify(payload) : undefined,
  });
  let json;
  try {
    json = await r.json();
  } catch (err) {
    json = { error: { message: "Invalid JSON response" } };
  }

  if (!r.ok || json?.error) {
    const errorObj = json?.error;
    const message =
      errorObj?.json?.message ||
      errorObj?.message ||
      errorObj?.data?.message ||
      (typeof errorObj === "string" ? errorObj : JSON.stringify(errorObj)) ||
      `HTTP status ${r.status}`;
    const err = new Error(`${ep} ${r.status}: ${message}`);
    err.status = r.status;
    err.json = json;
    throw err;
  }

  let data = json?.result?.data;
  if (data && typeof data === "object" && "json" in data) {
    try {
      data = superjson.deserialize(data);
    } catch {}
  }

  return {
    ...json,
    result: {
      ...json?.result,
      data,
    },
  };
}

export async function findDoc(adminDb, collection, field, value) {
  if (!adminDb) throw new Error("[trpc-client] adminDb is required");
  const snap = await adminDb.collection(collection).where(field, "==", value).limit(1).get();
  if (snap.empty) return null;
  const doc = snap.docs[0];
  return { id: doc.id, ...doc.data() };
}
