import crypto from "crypto";
import { firestore } from "./firestore.js";
import { getSupabaseClient } from "./supabase.js";

export function safeCompareTokens(a: string | undefined, b: string | undefined): boolean {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

let cachedSupabaseStatus: { status: "ok" | "unreachable"; timestamp: number } | null = null;

export async function checkSupabaseHealthCached(): Promise<"ok" | "unreachable"> {
  const now = Date.now();
  if (cachedSupabaseStatus && now - cachedSupabaseStatus.timestamp < 60_000) {
    return cachedSupabaseStatus.status;
  }

  let timer: NodeJS.Timeout | undefined;
  const timeoutPromise = new Promise<boolean>((resolve) => {
    timer = setTimeout(() => resolve(false), 2000);
  });

  let isOk = false;
  try {
    const checkPromise = (async () => {
      try {
        const client = getSupabaseClient();
        return await client.healthCheck();
      } catch {
        return false;
      }
    })();
    isOk = await Promise.race([checkPromise, timeoutPromise]);
  } finally {
    if (timer) clearTimeout(timer);
  }

  const result: "ok" | "unreachable" = isOk ? "ok" : "unreachable";
  cachedSupabaseStatus = { status: result, timestamp: now };
  return result;
}

export function resetSupabaseHealthCacheForTest(): void {
  cachedSupabaseStatus = null;
}

let cachedFirestoreStatus: { status: "ok" | "fail" | "timeout"; timestamp: number } | null = null;

export async function checkFirestoreHealthCached(): Promise<"ok" | "fail" | "timeout"> {
  const now = Date.now();
  if (cachedFirestoreStatus && now - cachedFirestoreStatus.timestamp < 60_000) {
    return cachedFirestoreStatus.status;
  }

  let firestoreStatus: "ok" | "fail" | "timeout" = "fail";
  let timer: NodeJS.Timeout | undefined;
  try {
    const timeoutPromise = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error("FIRESTORE_TIMEOUT")), 2000);
    });
    await Promise.race([
      firestore.collection("systemConfigs").limit(1).get(),
      timeoutPromise,
    ]);
    firestoreStatus = "ok";
  } catch (err: unknown) {
    firestoreStatus = (err instanceof Error && err.message === "FIRESTORE_TIMEOUT") ? "timeout" : "fail";
  } finally {
    if (timer) clearTimeout(timer);
  }

  cachedFirestoreStatus = { status: firestoreStatus, timestamp: now };
  return firestoreStatus;
}

export function resetFirestoreHealthCacheForTest(): void {
  cachedFirestoreStatus = null;
}
