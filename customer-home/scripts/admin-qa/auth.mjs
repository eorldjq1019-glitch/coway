import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

import { RELOGIN_SETTLE_MS } from "./authRetry.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const APP_DIR = path.resolve(__dirname, "../..");

function getAppEnv() {
  const envPath = path.join(APP_DIR, ".env");
  if (!fs.existsSync(envPath)) throw new Error(".env file not found");
  const raw = fs.readFileSync(envPath, "utf8");
  return Object.fromEntries(
    raw
      .split(/\r?\n/)
      .filter((l) => /^[A-Z_]+=/.test(l))
      .map((l) => {
        const i = l.indexOf("=");
        let v = l.slice(i + 1).trim();
        if ((v.startsWith("'") && v.endsWith("'")) || (v.startsWith('"') && v.endsWith('"'))) {
          v = v.slice(1, -1);
        }
        return [l.slice(0, i), v];
      })
  );
}

function getApiKey(base) {
  let apiKey = null;
  const localEnvPath = path.join(APP_DIR, ".env.local");
  if (fs.existsSync(localEnvPath)) {
    try {
      const local = fs.readFileSync(localEnvPath, "utf8");
      const match = local.match(/^VITE_FIREBASE_API_KEY=(.+)$/m);
      if (match && match[1]) apiKey = match[1].trim();
    } catch {}
  }
  return apiKey;
}

export async function login(page, base = "http://localhost:3002") {
  const env = getAppEnv();
  const uid = env.GO_LIVE_CHECK_UID;
  const email = env.GO_LIVE_CHECK_EMAIL || "qa@coway.local";
  if (!uid) {
    throw new Error("[auth] GO_LIVE_CHECK_UID missing in .env");
  }

  let apiKey = getApiKey(base);
  if (!apiKey) {
    try {
      const html = await (await fetch(`${base}/`)).text();
      const jsMatch = html.match(/src="([^"]*assets\/index-[^"]+\.js)"/);
      const js = jsMatch ? jsMatch[1] : null;
      if (js) {
        const bundle = await (await fetch(`${base}${js}`)).text();
        const apiMatch = bundle.match(/apiKey:"(AIza[^"]+)"/);
        if (apiMatch && apiMatch[1]) apiKey = apiMatch[1];
      }
    } catch {}
  }
  if (!apiKey) {
    throw new Error("[auth] Unable to read VITE_FIREBASE_API_KEY from .env.local or bundle");
  }

  const saJson = env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!saJson) {
    throw new Error("[auth] FIREBASE_SERVICE_ACCOUNT_JSON missing in .env");
  }

  const existingApps = getApps();
  const authApp = existingApps.find((a) => a.name === "qa-auth") ||
    initializeApp({ credential: cert(JSON.parse(saJson)) }, "qa-auth");

  for (let attempt = 1; attempt <= 3; attempt++) {
    await new Promise((r) => setTimeout(r, RELOGIN_SETTLE_MS));
    const customToken = await getAuth(authApp).createCustomToken(uid);
    const restRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: customToken, returnSecureToken: true }),
      }
    );
    const rest = await restRes.json();
    if (!rest.idToken) {
      throw new Error(`[auth] Custom token sign-in failed: ${rest.error?.message || "unknown"}`);
    }

    const meRes = await fetch(`${base}/api/trpc/admin.me`, {
      headers: { Authorization: `Bearer ${rest.idToken}` },
    });

    if (meRes.status === 200) {
      await page.goto(`${base}/admin/login`, { waitUntil: "domcontentloaded", timeout: 30000 });
      await page.waitForTimeout(500);
      await page.evaluate(
        async ({ apiKey, uid, email, idToken, refreshToken }) => {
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
                refreshToken,
                accessToken: idToken,
                expirationTime: Date.now() + 3600000,
              },
              createdAt: String(Date.now()),
              lastLoginAt: String(Date.now()),
              apiKey,
              appName: "[DEFAULT]",
            },
          };
          await new Promise((res, rej) => {
            const req = indexedDB.open("firebaseLocalStorageDb");
            req.onsuccess = () => {
              const db = req.result;
              const tx = db.transaction("firebaseLocalStorage", "readwrite");
              tx.objectStore("firebaseLocalStorage").put(record);
              tx.oncomplete = () => res(true);
              tx.onerror = () => rej(tx.error);
            };
            req.onerror = () => rej(req.error);
          });
        },
        { apiKey, uid, email, idToken: rest.idToken, refreshToken: rest.refreshToken }
      );
      return { uid, email };
    }
  }

  throw new Error("[auth] 재로그인 후에도 401 — PC 시계와 구글 시계 차이 의심");
}

export async function relogin(page, base = "http://localhost:3002") {
  return login(page, base);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  if (process.argv.includes("--selftest")) {
    if (typeof login !== "function" || typeof relogin !== "function") {
      console.error("❌ [auth] selftest failed: login or relogin is not a function");
      process.exit(1);
    }
    console.log("✅ [auth] selftest passed");
    process.exit(0);
  }
}
