import { initializeApp, cert, getApps, getApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

function loadServiceAccount(): Record<string, unknown> {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (raw) {
    return JSON.parse(raw);
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("[CONFIG] FIREBASE_SERVICE_ACCOUNT_JSON is required in production.");
  }
  return { projectId: "demo-coway" };
}

const app = getApps().length
  ? getApp()
  : (() => {
      const sa = loadServiceAccount();
      if (typeof sa.client_email === "string" && typeof sa.private_key === "string") {
        return initializeApp({ credential: cert(sa) });
      }
      return initializeApp({ projectId: (sa.projectId as string) || "demo-coway" });
    })();

export const firestore = getFirestore(app);
export { getFirestore };
export function getFirestoreDb() { return firestore; }
