import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_APP_DIR = path.resolve(__dirname, "../..");

const req = createRequire(path.join(DEFAULT_APP_DIR, "package.json"));

export const QA_ROLE_ACCOUNTS = {
  agent: { uid: "qa-system-agent", role: "agent", name: "QA 점검(상담원)" },
  manager: { uid: "qa-system-manager", role: "manager", name: "QA 점검(팀장)" },
  branch_manager: { uid: "qa-system-branch-manager", role: "branch_manager", name: "QA 점검(지점장)" },
  developer: { uid: "qa-system-developer", role: "super_admin", name: "QA 점검(개발자)" },
  president: { envUidKey: "GO_LIVE_CHECK_UID", envEmailKey: "GO_LIVE_CHECK_EMAIL", role: "president", name: "QA 점검(대표)" },
};

export const QA_ROLES = ["agent", "manager", "branch_manager", "developer", "president"];

export function readEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return {};
  return Object.fromEntries(
    fs
      .readFileSync(filePath, "utf8")
      .split(/\r?\n/)
      .filter((l) => /^[A-Z0-9_]+=/.test(l))
      .map((l) => {
        const i = l.indexOf("=");
        let v = l.slice(i + 1).trim();
        if (/^(['"]).*\1$/.test(v)) v = v.slice(1, -1);
        return [l.slice(0, i), v];
      })
  );
}

export function initFirebaseAdmin(serviceAccountJson) {
  const { initializeApp, getApps, cert } = req("firebase-admin/app");
  if (!getApps().length) {
    const cred = typeof serviceAccountJson === "string" ? JSON.parse(serviceAccountJson) : serviceAccountJson;
    initializeApp({ credential: cert(cred) });
  }
}

export async function exchangeCustomToken(customToken, apiKey) {
  const res = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: customToken, returnSecureToken: true }),
    }
  );
  const data = await res.json();
  if (!data.idToken) {
    throw new Error(`토큰 교환 실패: ${data.error?.message || "idToken 누락"}`);
  }
  return { idToken: data.idToken, refreshToken: data.refreshToken };
}

export async function getAuthTokensForRole(role, { appDir = DEFAULT_APP_DIR } = {}) {
  const acct = QA_ROLE_ACCOUNTS[role];
  if (!acct) throw new Error(`미지원 QA 역할: ${role}`);

  const env = readEnvFile(path.join(appDir, ".env"));
  const envLocal = readEnvFile(path.join(appDir, ".env.local"));
  const apiKey = envLocal.VITE_FIREBASE_API_KEY || env.VITE_FIREBASE_API_KEY;
  if (!apiKey) throw new Error("VITE_FIREBASE_API_KEY 누락");

  const saJson = env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!saJson) throw new Error("FIREBASE_SERVICE_ACCOUNT_JSON 누락");

  initFirebaseAdmin(saJson);
  const { getAuth } = req("firebase-admin/auth");

  const uid = acct.envUidKey ? env[acct.envUidKey] : acct.uid;
  const email = acct.envEmailKey ? env[acct.envEmailKey] : null;
  if (!uid) throw new Error(`${role} 점검 계정 UID 미설정`);

  const customToken = await getAuth().createCustomToken(uid);
  const { idToken, refreshToken } = await exchangeCustomToken(customToken, apiKey);

  return { apiKey, uid, email, idToken, refreshToken };
}

export async function injectAuthIntoBrowser(page, loginUrl, authData) {
  await page.goto(loginUrl, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForTimeout(10000);
  await page.evaluate(async ({ apiKey, uid, email, idToken, refreshToken }) => {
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
      const r = indexedDB.open("firebaseLocalStorageDb");
      r.onupgradeneeded = () => {
        if (!r.result.objectStoreNames.contains("firebaseLocalStorage")) {
          r.result.createObjectStore("firebaseLocalStorage", { keyPath: "fbase_key" });
        }
      };
      r.onsuccess = () => {
        try {
          const tx = r.result.transaction("firebaseLocalStorage", "readwrite");
          tx.objectStore("firebaseLocalStorage").put(record);
          tx.oncomplete = () => res(true);
          tx.onerror = () => rej(tx.error);
        } catch (e) {
          rej(e);
        }
      };
      r.onerror = () => rej(r.error);
    });
  }, authData);
}
