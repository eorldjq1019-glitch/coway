import { getAnalytics, isSupported as analyticsSupported } from "firebase/analytics";
import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";
import { initAdminAppCheck } from "./appCheck";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
};

export const firebaseApp = getApps().length ? getApp() : initializeApp(firebaseConfig);
initAdminAppCheck(firebaseApp, { MODE: import.meta.env.MODE, DEV: import.meta.env.DEV, VITE_APPCHECK_DEBUG_TOKEN: import.meta.env.VITE_APPCHECK_DEBUG_TOKEN });

let auth: Auth | null = null;
try {
  auth = getAuth(firebaseApp);
} catch {
  // VITE_FIREBASE_* env vars not configured yet — public pages must still render.
  // Admin login (the only firebaseAuth consumer) will fail until Firebase is set up.
}
export const firebaseAuth = auth as Auth;

export async function getFirebase() {
  return { firebaseApp, auth: firebaseAuth };
}

export async function initializeFirebaseAnalytics() {
  if (typeof window === "undefined" || !firebaseConfig.measurementId) return null;
  if (!(await analyticsSupported())) return null;
  return getAnalytics(firebaseApp);
}
