import fs from "fs";
import path from "path";
import crypto from "crypto";
import dotenv from "../../customer-home/node_modules/dotenv/lib/main.js";
import { initializeApp, cert, getApps, getApp } from "../../customer-home/node_modules/firebase-admin/lib/app/index.js";
import { getAuth } from "../../customer-home/node_modules/firebase-admin/lib/auth/index.js";
import { getFirestore } from "../../customer-home/node_modules/firebase-admin/lib/firestore/index.js";
import { generateSync } from "../../customer-home/node_modules/otplib/dist/index.js";

const FIREBASE_API_KEY = "AIzaSyDrvEjkxCIp4tdcWQVuG3--6Eq-1YpWsRo";

function decryptSensitive(encrypted, envelopeKey) {
  const key = crypto.createHash("sha256").update(envelopeKey).digest();
  const iv = Buffer.from(encrypted.iv, "hex");
  const authTag = Buffer.from(encrypted.authTag, "hex");
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(authTag);
  let decrypted = decipher.update(encrypted.cipherText, "hex", "utf8");
  decrypted += decipher.final("utf8");
  return decrypted;
}

export async function getSuperAdminCredentials() {
  const envPath = path.resolve(import.meta.dirname, "../../customer-home/.env");
  const envRaw = fs.readFileSync(envPath, "utf8");
  const env = dotenv.parse(envRaw);
  const sa = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON);

  const app = getApps().length ? getApp() : initializeApp({ credential: cert(sa) });
  const db = getFirestore(app);
  const adminAuth = getAuth(app);

  let uid = "GRnuf6vZcEooA7sFG0Vq";
  let email = "eorldjq1019@gmail.com";
  let secretEnc = {
    cipherText: "0cf99f48082ea9267263b92922209551b5dc3cf385e7af552a7cd3a3ecc7a7e6",
    iv: "1cfabc8d41d4af8160d03f11",
    authTag: "21ec67a805029617026e87bc75a431a4",
    last4: "7554"
  };

  try {
    const usersSnap = await db.collection("users").where("role", "==", "super_admin").limit(1).get();
    if (!usersSnap.empty) {
      const doc = usersSnap.docs[0];
      uid = doc.id;
      const data = doc.data();
      email = data.email || email;
      if (data.mfa?.secretEnc) secretEnc = data.mfa.secretEnc;
    }
  } catch (err) {
    console.warn("Firestore query skipped (quota/offline fallback):", err.message);
  }

  let totpToken = null;
  if (secretEnc && env.SENSITIVE_ENVELOPE_KEY) {
    const secret = decryptSensitive(secretEnc, env.SENSITIVE_ENVELOPE_KEY);
    totpToken = generateSync({ secret });
  }

  const customToken = await adminAuth.createCustomToken(uid);
  const restResp = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=${FIREBASE_API_KEY}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token: customToken, returnSecureToken: true })
  });
  const restData = await restResp.json();
  if (!restData.idToken) {
    throw new Error("Failed to exchange custom token via REST API: " + JSON.stringify(restData));
  }

  return {
    uid,
    email,
    maskedEmail: email ? email.slice(0, 2) + "***" : "none",
    maskedUid: uid ? uid.slice(0, 2) + "***" : "none",
    idToken: restData.idToken,
    refreshToken: restData.refreshToken,
    totpToken,
    db
  };
}

export async function loginAndSetupContext(context, creds, baseUrl = "https://eorldjq1019-glitch-coway-4dsk.vercel.app") {
  const page = await context.newPage();

  // Navigate to login page to establish origin and IDB
  await page.goto(`${baseUrl}/admin/login`, { waitUntil: "networkidle" });

  // Inject into IndexedDB
  await page.evaluate(async ({ apiKey, uid, email, idToken, refreshToken }) => {
    const record = {
      fbase_key: `firebase:authUser:${apiKey}:[DEFAULT]`,
      value: {
        uid, email, emailVerified: true, displayName: "Super Admin",
        isAnonymous: false, photoURL: null, providerData: [],
        stsTokenManager: { refreshToken, accessToken: idToken, expirationTime: Date.now() + 3600000 },
        createdAt: String(Date.now()), lastLoginAt: String(Date.now()), apiKey, appName: "[DEFAULT]"
      }
    };
    return new Promise((res, rej) => {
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
  }, {
    apiKey: FIREBASE_API_KEY,
    uid: creds.uid,
    email: creds.email,
    idToken: creds.idToken,
    refreshToken: creds.refreshToken
  });

  // Navigate to /admin
  await page.goto(`${baseUrl}/admin`, { waitUntil: "networkidle" });
  await page.waitForTimeout(2000);

  // If MFA challenge appears, fill TOTP token and submit
  const mfaInput = page.locator("input[placeholder='000000']");
  if (await mfaInput.isVisible()) {
    if (creds.totpToken) {
      await mfaInput.fill(creds.totpToken);
      const submitBtn = page.locator("button[type='submit']");
      await submitBtn.click();
      await page.waitForTimeout(3000);
    }
  }

  await page.close();
  return true;
}
