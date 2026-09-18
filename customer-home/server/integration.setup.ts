import { beforeAll, vi } from "vitest";
import { getApps, initializeApp } from "firebase-admin/app";
import { getFirestore, Firestore } from "firebase-admin/firestore";
import type { TrpcContext } from "./_core/context.js";
import { appRouter } from "./routers.js";

vi.mock("./firebaseToken.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./firebaseToken.js")>();
  return {
    ...actual,
    verifyFirebaseIdToken: vi.fn(async (token: string) => ({
      user_id: token,
      email: `${token}@coway.test`,
      auth_time: Math.floor(Date.now() / 1000),
    })),
  };
});

const DUMMY_KEYS: Record<string, string> = {
  SENSITIVE_ENVELOPE_KEY: "test-only-sensitive-envelope-key-32chars-min",
  JWT_SECRET: "test-only-jwt-secret-key-for-vitest-runner-32chars",
  CRON_SECRET: "test-only-cron-secret-key-for-vitest-runner-32chars",
  PARTNER_PORTAL_SECRET: "test-only-partner-portal-secret-key-32chars-min",
  IP_HASH_SECRET: "test-only-ip-hash-secret-key-for-vitest-runner-32chars",
  CALENDAR_FEED_SECRET: "test-only-calendar-feed-secret-key-32chars-min",
  BUILT_IN_FORGE_API_URL: "http://127.0.0.1:9999",
  BUILT_IN_FORGE_API_KEY: "test-forge-api-key",
};

for (const [key, fallbackValue] of Object.entries(DUMMY_KEYS)) {
  if (!process.env[key]) {
    process.env[key] = fallbackValue;
  }
}

process.env.FIREBASE_PROJECT_ID = "coway-2026";
process.env.GCLOUD_PROJECT = "coway-2026";
process.env.MFA_ENFORCE = "false";
process.env.UPSTASH_REDIS_REST_URL = "";
process.env.UPSTASH_REDIS_REST_TOKEN = "";
process.env.SUPABASE_URL = "";
process.env.SUPABASE_SERVICE_ROLE_KEY = "";
process.env.R2_ACCOUNT_ID = "";
process.env.R2_ACCESS_KEY_ID = "";
process.env.R2_SECRET_ACCESS_KEY = "";
process.env.R2_PUBLIC_URL = "";

const APP_NAME = "qa-integ";

export function getTestDb(): Firestore {
  const existingApp = getApps().find((a) => a.name === APP_NAME);
  const app = existingApp ?? initializeApp({ projectId: "coway-2026" }, APP_NAME);
  return getFirestore(app);
}

export function makeContext(token?: string): TrpcContext {
  return {
    user: null,
    req: {
      headers: token ? { authorization: `Bearer ${token}` } : {},
    } as unknown as TrpcContext["req"],
    res: { clearCookie: () => {} } as unknown as TrpcContext["res"],
  };
}

export const TEST_USERS = {
  superAdmin: {
    id: "u-integ-super",
    openId: "open-integ-super",
    email: "super@coway.test",
    role: "super_admin",
    name: "SuperAdmin",
    branchId: "gangnam",
  },
  president: {
    id: "u-integ-pres",
    openId: "fAC9aM6kIbaqdgUIDtFOPI8rdDh1",
    email: "pres@coway.test",
    role: "president",
    name: "President",
    branchId: "gangnam",
  },
  manager: {
    id: "u-integ-mgr",
    openId: "open-integ-mgr",
    email: "mgr@coway.test",
    role: "manager",
    name: "Manager",
    branchId: "gangnam",
  },
  agent: {
    id: "u-integ-agent",
    openId: "open-integ-agent",
    email: "agent@coway.test",
    role: "agent",
    name: "Agent",
    branchId: "gangnam",
  },
  pending: {
    id: "u-integ-pending",
    openId: "open-integ-pending",
    email: "pending@coway.test",
    role: "pending",
    name: "Pending",
    branchId: "gangnam",
  },
};

export async function seedTestUsers(db: Firestore): Promise<void> {
  const now = new Date();
  for (const u of Object.values(TEST_USERS)) {
    await db.collection("users").doc(u.id).set(
      {
        ...u,
        status: "active",
        createdAt: now,
        updatedAt: now,
        lastSignedIn: now,
        sessionVersion: 1,
      },
      { merge: true }
    );
  }
}

export function callerAs(openId?: string) {
  return appRouter.createCaller(makeContext(openId));
}

beforeAll(async () => {
  const host = process.env.FIRESTORE_EMULATOR_HOST ?? "";
  if (!host.startsWith("127.0.0.1:") && !host.startsWith("localhost:")) {
    throw new Error(`FIRESTORE_EMULATOR_HOST must start with 127.0.0.1: or localhost: (got: ${host})`);
  }

  const db = getTestDb();
  const probeId = `probe-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const probeRef = db.collection("_qa_lane").doc(probeId);
  const nonce = probeId;

  const probePromise = (async () => {
    await probeRef.set({ nonce, at: new Date() });
    const snap = await probeRef.get();
    if (!snap.exists || snap.data()?.nonce !== nonce) {
      throw new Error("Probe verification failed");
    }
    await probeRef.delete();
  })();

  const timeoutPromise = new Promise<never>((_, reject) => {
    setTimeout(() => reject(new Error("Probe roundtrip timed out (>5s)")), 5000);
  });

  await Promise.race([probePromise, timeoutPromise]);

  // systemConfigs is empty in prod Q1 seed; verify users > 0 && siteSettings > 0
  const usersSnap = await db.collection("users").limit(1).get();
  const siteSettingsSnap = await db.collection("siteSettings").limit(1).get();
  if (usersSnap.empty || siteSettingsSnap.empty) {
    throw new Error("시드 없음: users count <= 0 || siteSettings count <= 0 (systemConfigs is empty in seed)");
  }

  await seedTestUsers(db);
});
