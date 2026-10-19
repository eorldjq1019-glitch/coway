import "dotenv/config";
import { initializeApp, cert, getApps, getApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { ENV, isTest } from "./env.js";
import { installReadCounter } from "./qaReadCounter.js";

function isProd(): boolean {
  return ENV.isProduction;
}

function loadServiceAccount(): Record<string, unknown> {
  let sa: Record<string, unknown> = {};
  const raw = ENV.firebaseServiceAccountJson || ENV.firebaseServiceAccountKey;
  if (raw) {
    try {
      sa = JSON.parse(raw);
    } catch {
      try {
        const decoded = Buffer.from(raw, "base64").toString("utf8");
        sa = JSON.parse(decoded);
      } catch (err) {
        if (isProd()) {
          throw new Error(`[Firestore] Failed to parse FIREBASE_SERVICE_ACCOUNT_JSON: ${err instanceof Error ? err.message : String(err)}`);
        }
        console.warn("[Firestore] Failed to parse FIREBASE_SERVICE_ACCOUNT_JSON:", err);
      }
    }
  }

  const client_email = sa.client_email || ENV.firebaseClientEmail;
  let private_key = (sa.private_key as string) || ENV.firebasePrivateKey;
  if (typeof private_key === "string" && private_key.includes("\\n")) {
    private_key = private_key.replace(/\\n/g, "\n");
  }

  const projectId = (
    ENV.firebaseProjectId ||
    (typeof sa.project_id === "string" ? sa.project_id : "") ||
    (isTest() ? "test-coway-project" : "") ||
    ""
  ).trim();

  if (!projectId) {
    throw new Error("[Firestore] Firebase Project ID missing: set VITE_FIREBASE_PROJECT_ID or sa.project_id");
  }

  if (client_email && private_key) {
    return { ...sa, client_email, private_key, project_id: projectId };
  }

  return { projectId, project_id: projectId };
}

const app = getApps().length
  ? getApp()
  : (() => {
      const sa = loadServiceAccount();
      const hasCreds =
        typeof sa.client_email === "string" &&
        Boolean(sa.client_email) &&
        typeof sa.private_key === "string" &&
        Boolean(sa.private_key);

      if (isProd()) {
        if (!hasCreds) {
          throw new Error("[Firestore] Service account credentials (client_email, private_key) missing in production");
        }
        return initializeApp({ credential: cert(sa) });
      }

      if (hasCreds) {
        try {
          return initializeApp({ credential: cert(sa) });
        } catch (e) {
          console.warn("[Firestore] cert(sa) initialization failed, falling back to projectId:", e);
        }
      } else {
        console.warn("[Firestore] Service account credentials missing, falling back to projectId in development");
      }

      const projId = (
        ENV.firebaseProjectId ||
        (typeof sa.project_id === "string" ? sa.project_id : "") ||
        (typeof sa.projectId === "string" ? sa.projectId : "") ||
        (isTest() ? "test-coway-project" : "") ||
        ""
      ).trim();

      if (!projId) {
        throw new Error("[Firestore] Firebase Project ID is missing");
      }
      return initializeApp({ projectId: projId });
    })();

export const firestoreEmulatorHost: string | null = ENV.firestoreEmulatorHost || null;
export const firestore = getFirestore(app);
installReadCounter(firestore);
export { getFirestore };
export function getFirestoreDb() { return firestore; }
