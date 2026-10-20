import { FieldValue } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { encryptLeadField, computePhoneHash } from "./leadCrypto.js";
import { normalizePhoneKr } from "../../shared/phoneNormalize.js";
import { isFirestoreBreakerOpen, tripFirestoreBreaker, isFirestoreQuotaError, isFirestoreOutageError, isFirestoreIndexError } from "./firestoreBreaker.js";

export { isFirestoreQuotaError, isFirestoreOutageError, isFirestoreIndexError };

export async function saveFailoverLeadToSupabase(row: {
  id: string; payload_enc: string; phone_hash: string | null; source: string | null; ip_hash: string | null; status: string; created_at: string;
}): Promise<{ ok: boolean; reason?: string }> {
  try {
    const { isSupabaseConfigured, getSupabaseClient } = await import("../_core/supabase.js");
    if (!isSupabaseConfigured()) return { ok: false, reason: "disabled" };
    let timer: NodeJS.Timeout | undefined;
    const timeoutPromise = new Promise<{ ok: false; reason: string }>((resolve) => {
      timer = setTimeout(() => resolve({ ok: false, reason: "timeout" }), 5000);
    });
    try {
      const upsertPromise = (async (): Promise<{ ok: boolean; reason?: string }> => {
        try {
          const client = getSupabaseClient();
          const res = await client.from("failover_leads").upsert(row);
          if (res.error) return { ok: false, reason: (res.error instanceof Error ? res.error.message : String(res.error)).slice(0, 120) };
          return { ok: true };
        } catch (err: unknown) {
          return { ok: false, reason: (err instanceof Error ? err.message : String(err)).slice(0, 120) };
        }
      })();
      return await Promise.race([upsertPromise, timeoutPromise]);
    } finally {
      if (timer) clearTimeout(timer);
    }
  } catch {
    return { ok: false, reason: "import_failed" };
  }
}

function formatSource(source: unknown): string | null {
  if (!source) return null;
  if (typeof source === "string") return source.slice(0, 500);
  if (typeof source === "object") {
    try {
      return JSON.stringify(source).slice(0, 500);
    } catch {
      return String(source).slice(0, 500);
    }
  }
  return String(source).slice(0, 500);
}

export async function saveDegradedLead(
  input: any,
  meta: { ipHash?: string | null }
): Promise<{ supabase: boolean; firestore: boolean }> {
  const idempotencyKey = input?.idempotencyKey;
  if (typeof idempotencyKey !== "string" || idempotencyKey.trim().length === 0) {
    throw new Error("Invalid or missing idempotencyKey for degraded intake");
  }

  const { website: _drop, ...sanitizedInput } = input;
  const payloadToStore: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(sanitizedInput)) {
    payloadToStore[key] = val instanceof Date ? val.toISOString() : val;
  }

  const payloadStr = JSON.stringify(payloadToStore);
  if (Buffer.byteLength(payloadStr, "utf8") > 64 * 1024) {
    throw new Error("PAYLOAD_TOO_LARGE: degraded payload exceeds 64KiB");
  }

  let phoneHash: string | null = null;
  try {
    const rawPhone = typeof input?.phone === "string" ? input.phone : "";
    const norm = normalizePhoneKr(rawPhone);
    if (norm) phoneHash = computePhoneHash(norm);
  } catch {
    phoneHash = null;
  }

  const payloadEnc = encryptLeadField(payloadStr);
  const formattedSource = formatSource(input.source);

  const row = {
    id: idempotencyKey, payload_enc: payloadEnc, phone_hash: phoneHash,
    source: formattedSource, ip_hash: meta?.ipHash ?? null, status: "pending", created_at: new Date().toISOString(),
  };

  const sbResult = await saveFailoverLeadToSupabase(row);
  const supabaseSuccess = sbResult.ok;

  let firestoreSuccess = false;
  try {
    const docRef = firestore.collection("degradedLeads").doc(idempotencyKey);
    const docData = {
      status: "pending", payloadEnc, phoneHash,
      source: formattedSource, ipHash: meta?.ipHash ?? null, createdAt: FieldValue.serverTimestamp(),
    };
    if (typeof (docRef as any).create === "function") {
      try {
        await (docRef as any).create(docData);
        firestoreSuccess = true;
      } catch (err: any) {
        if (err?.code === 6 || err?.code === "ALREADY_EXISTS" || String(err?.message).includes("ALREADY_EXISTS")) {
          try {
            const snap = await docRef.get();
            const existing = snap?.data?.();
            firestoreSuccess = Boolean(existing && existing.phoneHash === phoneHash);
          } catch {
            firestoreSuccess = false;
          }
        } else {
          firestoreSuccess = false;
        }
      }
    } else {
      await docRef.set(docData);
      firestoreSuccess = true;
    }
  } catch {
    firestoreSuccess = false;
  }

  if (!supabaseSuccess && !firestoreSuccess) {
    throw new Error("All failover storage attempts failed");
  }

  return { supabase: supabaseSuccess, firestore: firestoreSuccess };
}

export async function withDegradedIntake<T>(
  input: any,
  meta: { ipHash?: string | null },
  run: () => Promise<T>
): Promise<T | { id: string; degraded: true }> {
  const breakerOpen = await isFirestoreBreakerOpen();
  if (breakerOpen) {
    let saveResult: { supabase: boolean; firestore: boolean } | null = null;
    try {
      saveResult = await saveDegradedLead(input, meta);
    } catch (e) {
      try {
        const { captureServerError } = await import("../_core/monitoring.js");
        captureServerError(e, { stage: "consultations.degradedIntake", failoverFailed: true });
      } catch { /* ignore */ }
      throw e;
    }
    try {
      const { captureServerError } = await import("../_core/monitoring.js");
      captureServerError(new Error("FIRESTORE_BREAKER_OPEN"), {
        stage: "consultations.degradedIntake",
        supabaseSaved: saveResult.supabase,
        firestoreSaved: saveResult.firestore,
      });
    } catch { /* ignore */ }
    return { id: input.idempotencyKey, degraded: true };
  }

  try {
    return await run();
  } catch (e) {
    const isIndex = isFirestoreIndexError(e);
    if (!isFirestoreOutageError(e) && !isIndex) throw e;
    if (isIndex) {
      try {
        const { captureServerError } = await import("../_core/monitoring.js");
        captureServerError(e, { stage: "consultations.missingIndex", message: e instanceof Error ? e.message : String(e) });
      } catch { /* ignore */ }
    } else {
      try {
        const { ENV } = await import("../_core/env.js");
        if (ENV?.upstashRedisRestUrl) await tripFirestoreBreaker(e instanceof Error ? e.message : String(e));
      } catch { /* ignore */ }
    }
    let saveResult: { supabase: boolean; firestore: boolean } | null = null;
    try {
      saveResult = await saveDegradedLead(input, meta);
    } catch {
      try {
        const { captureServerError } = await import("../_core/monitoring.js");
        captureServerError(e, { stage: isIndex ? "consultations.missingIndex" : "consultations.degradedIntake", failoverFailed: true });
      } catch { /* ignore */ }
      throw e;
    }
    try {
      const { captureServerError } = await import("../_core/monitoring.js");
      captureServerError(e, {
        stage: isIndex ? "consultations.missingIndex" : "consultations.degradedIntake",
        message: e instanceof Error ? e.message : String(e),
        supabaseSaved: saveResult.supabase,
        firestoreSaved: saveResult.firestore,
      });
    } catch { /* ignore */ }
    return { id: input.idempotencyKey, degraded: true };
  }
}
