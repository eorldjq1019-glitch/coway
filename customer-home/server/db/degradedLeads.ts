import { FieldValue } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { captureServerError } from "../_core/monitoring.js";
import { encryptLeadField, computePhoneHash } from "./leadCrypto.js";
import { normalizePhoneKr } from "../../shared/phoneNormalize.js";
import { isSupabaseConfigured, getSupabaseClient } from "../_core/supabase.js";

export function isFirestoreQuotaError(e: unknown): boolean {
  if (!e || typeof e !== "object") return false;
  const err = e as { code?: unknown; message?: unknown };
  if (err.code === 8) return true;
  if (typeof err.message === "string") {
    return err.message.includes("RESOURCE_EXHAUSTED") || err.message.includes("Quota exceeded");
  }
  return false;
}

export function isFirestoreOutageError(e: unknown): boolean {
  if (isFirestoreQuotaError(e)) return true;
  if (!e || typeof e !== "object") return false;
  const err = e as { code?: unknown; message?: unknown };
  if (err.code === 14 || err.code === 4) return true;
  if (typeof err.message === "string") {
    return err.message.includes("UNAVAILABLE") || err.message.includes("DEADLINE_EXCEEDED");
  }
  return false;
}

export async function saveFailoverLeadToSupabase(row: {
  id: string;
  payload_enc: string;
  phone_hash: string | null;
  source: string | null;
  ip_hash: string | null;
  status: string;
  created_at: string;
}): Promise<{ ok: boolean; reason?: string }> {
  if (!isSupabaseConfigured()) {
    return { ok: false, reason: "disabled" };
  }

  let timer: NodeJS.Timeout | undefined;
  const timeoutPromise = new Promise<{ ok: false; reason: string }>((resolve) => {
    timer = setTimeout(() => resolve({ ok: false, reason: "timeout" }), 5000);
  });

  try {
    const upsertPromise = (async (): Promise<{ ok: boolean; reason?: string }> => {
      try {
        const client = getSupabaseClient();
        const res = await client.from("failover_leads").upsert(row);
        if (res.error) {
          const rawMsg = res.error instanceof Error ? res.error.message : String(res.error);
          return { ok: false, reason: rawMsg.slice(0, 120) };
        }
        return { ok: true };
      } catch (err: unknown) {
        const rawMsg = err instanceof Error ? err.message : String(err);
        return { ok: false, reason: rawMsg.slice(0, 120) };
      }
    })();

    return await Promise.race([upsertPromise, timeoutPromise]);
  } finally {
    if (timer) clearTimeout(timer);
  }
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
    if (val instanceof Date) {
      payloadToStore[key] = val.toISOString();
    } else {
      payloadToStore[key] = val;
    }
  }

  let phoneHash: string | null = null;
  try {
    const rawPhone = typeof input?.phone === "string" ? input.phone : "";
    const norm = normalizePhoneKr(rawPhone);
    if (norm) phoneHash = computePhoneHash(norm);
  } catch {
    phoneHash = null;
  }

  const payloadEnc = encryptLeadField(JSON.stringify(payloadToStore));

  const row = {
    id: idempotencyKey,
    payload_enc: payloadEnc,
    phone_hash: phoneHash,
    source: input.source ?? null,
    ip_hash: meta?.ipHash ?? null,
    status: "pending",
    created_at: new Date().toISOString(),
  };

  const sbResult = await saveFailoverLeadToSupabase(row);
  const supabaseSuccess = sbResult.ok;

  let firestoreSuccess = false;
  try {
    await firestore.collection("degradedLeads").doc(idempotencyKey).set({
      status: "pending",
      payloadEnc,
      phoneHash,
      source: input.source ?? null,
      ipHash: meta?.ipHash ?? null,
      createdAt: FieldValue.serverTimestamp(),
    });
    firestoreSuccess = true;
  } catch (err: unknown) {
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
  try {
    return await run();
  } catch (e) {
    if (!isFirestoreOutageError(e)) {
      throw e;
    }
    let saveResult: { supabase: boolean; firestore: boolean } | null = null;
    try {
      saveResult = await saveDegradedLead(input, meta);
    } catch {
      captureServerError(e, { stage: "consultations.degradedIntake", failoverFailed: true });
      throw e;
    }
    captureServerError(e, {
      stage: "consultations.degradedIntake",
      supabaseSaved: saveResult.supabase,
      firestoreSaved: saveResult.firestore,
    });
    return { id: input.idempotencyKey, degraded: true };
  }
}
