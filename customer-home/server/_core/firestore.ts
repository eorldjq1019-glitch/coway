import { initializeApp, cert, getApps, getApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

function loadServiceAccount(): Record<string, unknown> {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON || process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  if (raw) {
    try {
      return JSON.parse(raw);
    } catch {
      try {
        const decoded = Buffer.from(raw, "base64").toString("utf8");
        return JSON.parse(decoded);
      } catch (err) {
        console.warn("[Firestore] Failed to parse FIREBASE_SERVICE_ACCOUNT_JSON:", err);
      }
    }
  }

  const client_email = process.env.FIREBASE_CLIENT_EMAIL || process.env.FIREBASE_ADMIN_CLIENT_EMAIL;
  const private_key = (process.env.FIREBASE_PRIVATE_KEY || process.env.FIREBASE_ADMIN_PRIVATE_KEY || "").replace(/\\n/g, "\n");
  const projectId =
    process.env.VITE_FIREBASE_PROJECT_ID ||
    process.env.FIREBASE_PROJECT_ID ||
    process.env.GCLOUD_PROJECT ||
    "coway-8b64e";

  if (client_email && private_key) {
    return { client_email, private_key, project_id: projectId };
  }

  return { projectId, project_id: projectId };
}

const app = getApps().length
  ? getApp()
  : (() => {
      const sa = loadServiceAccount();
      if (typeof sa.client_email === "string" && typeof sa.private_key === "string") {
        return initializeApp({ credential: cert(sa) });
      }
      return initializeApp({ projectId: (sa.projectId as string) || (sa.project_id as string) || "coway-8b64e" });
    })();

export const firestore = getFirestore(app);
export { getFirestore };
export function getFirestoreDb() { return firestore; }
