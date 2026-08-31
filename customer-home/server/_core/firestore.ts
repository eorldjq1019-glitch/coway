import { initializeApp, cert, getApps, getApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

function loadServiceAccount(): Record<string, unknown> {
  let sa: Record<string, unknown> = {};
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON || process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  if (raw) {
    try {
      sa = JSON.parse(raw);
    } catch {
      try {
        const decoded = Buffer.from(raw, "base64").toString("utf8");
        sa = JSON.parse(decoded);
      } catch (err) {
        console.warn("[Firestore] Failed to parse FIREBASE_SERVICE_ACCOUNT_JSON:", err);
      }
    }
  }

  const client_email = sa.client_email || process.env.FIREBASE_CLIENT_EMAIL || process.env.FIREBASE_ADMIN_CLIENT_EMAIL;
  let private_key = (sa.private_key as string) || process.env.FIREBASE_PRIVATE_KEY || process.env.FIREBASE_ADMIN_PRIVATE_KEY || "";
  if (typeof private_key === "string" && private_key.includes("\\n")) {
    private_key = private_key.replace(/\\n/g, "\n");
  }

  const projectId =
    (sa.project_id as string) ||
    process.env.VITE_FIREBASE_PROJECT_ID ||
    process.env.FIREBASE_PROJECT_ID ||
    process.env.GCLOUD_PROJECT ||
    "coway-8b64e";

  if (client_email && private_key) {
    return { ...sa, client_email, private_key, project_id: projectId };
  }

  return { projectId, project_id: projectId };
}

const app = getApps().length
  ? getApp()
  : (() => {
      const sa = loadServiceAccount();
      if (typeof sa.client_email === "string" && typeof sa.private_key === "string") {
        try {
          return initializeApp({ credential: cert(sa) });
        } catch (e) {
          console.warn("[Firestore] cert(sa) initialization failed, falling back to projectId:", e);
        }
      }
      return initializeApp({ projectId: (sa.projectId as string) || (sa.project_id as string) || "coway-8b64e" });
    })();

export const firestore = getFirestore(app);
export { getFirestore };
export function getFirestoreDb() { return firestore; }
