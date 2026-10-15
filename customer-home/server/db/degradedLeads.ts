import { FieldValue } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { captureServerError } from "../_core/monitoring.js";
import { encryptLeadField, computePhoneHash } from "./leadCrypto.js";
import { normalizePhoneKr } from "../../shared/phoneNormalize.js";

export function isFirestoreQuotaError(e: unknown): boolean {
  if (!e || typeof e !== "object") return false;
  const err = e as { code?: unknown; message?: unknown };
  if (err.code === 8) return true;
  if (typeof err.message === "string") {
    return err.message.includes("RESOURCE_EXHAUSTED") || err.message.includes("Quota exceeded");
  }
  return false;
}

export async function saveDegradedLead(
  input: any,
  meta: { ipHash?: string | null }
): Promise<void> {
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

  await firestore.collection("degradedLeads").doc(idempotencyKey).set({
    status: "pending",
    payloadEnc,
    phoneHash,
    source: input.source ?? null,
    ipHash: meta?.ipHash ?? null,
    createdAt: FieldValue.serverTimestamp(),
  });
}

export async function withDegradedIntake<T>(
  input: any,
  meta: { ipHash?: string | null },
  run: () => Promise<T>
): Promise<T | { id: string; degraded: true }> {
  try {
    return await run();
  } catch (e) {
    if (!isFirestoreQuotaError(e)) {
      throw e;
    }
    captureServerError(e, { stage: "consultations.degradedIntake" });
    try {
      await saveDegradedLead(input, meta);
    } catch {
      throw e;
    }
    return { id: input.idempotencyKey, degraded: true };
  }
}
