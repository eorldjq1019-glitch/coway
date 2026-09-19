import superjson from "superjson";

export async function getAuthToken(page) {
  return page.evaluate(async () => {
    return new Promise((res) => {
      const req = indexedDB.open("firebaseLocalStorageDb");
      req.onsuccess = () => {
        const tx = req.result.transaction("firebaseLocalStorage", "readonly");
        const getReq = tx.objectStore("firebaseLocalStorage").getAll();
        getReq.onsuccess = () => res(getReq.result?.[0]?.value?.stsTokenManager?.accessToken || null);
        getReq.onerror = () => res(null);
      };
      req.onerror = () => res(null);
    });
  });
}

export async function trpcCall(page, ep, body) {
  const t = await getAuthToken(page);
  const payload = body !== undefined ? superjson.serialize(body) : undefined;
  const result = await page.evaluate(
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
      try {
        json = await r.json();
      } catch (err) {
        json = { error: { message: "Invalid JSON response" } };
      }
      return { ok: r.ok, status: r.status, json };
    },
    { ep, payload, t }
  );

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

export async function trpcCallNode(page, ep, body, base) {
  const t = await getAuthToken(page);
  const payload = body !== undefined ? superjson.serialize(body) : undefined;
  const baseUrl = base || (page ? new URL(page.url()).origin : "http://localhost:3002");
  const r = await fetch(`${baseUrl}/api/trpc/${ep}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(t ? { Authorization: `Bearer ${t}` } : {}),
    },
    body: payload !== undefined ? JSON.stringify(payload) : undefined,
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
