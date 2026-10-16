import { Timestamp, FieldValue } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";

export interface LeadStateItem {
  id: string;
  inSupabase: boolean;
  inFirestore: boolean;
  docRef?: any;
  attempts?: number;
  createdAt?: string;
}

export function sanitizeError(err: unknown): { code: string; masked: string } {
  const code = String((err as any)?.code || (err as any)?.name || "REPLAY_ERROR").slice(0, 64);
  const rawMsg = err instanceof Error ? err.message : String(err || "");
  const masked = rawMsg.slice(0, 200).replace(/[0-9]{3}-?[0-9]{3,4}-?[0-9]{4}/g, "[PHONE_MASKED]");
  return { code: code.replace(/[0-9]{3}-?[0-9]{3,4}-?[0-9]{4}/g, "[PHONE_MASKED]"), masked };
}

export function isValidationFailure(err: unknown): boolean {
  const name = (err as any)?.name;
  const code = (err as any)?.code;
  const msg = (err as any)?.message || "";
  return (
    name === "ZodError" ||
    code === "BAD_REQUEST" ||
    (err as any)?.status === 400 ||
    msg.includes("ZodError") ||
    msg.includes("BAD_REQUEST") ||
    msg.includes("중복") ||
    msg.includes("유효하지") ||
    msg.includes("검증")
  );
}

export function computeBackoffMs(attempts: number): number {
  return Math.min(10 * 60 * 1000 * Math.pow(2, attempts), 6 * 60 * 60 * 1000);
}

export async function reapDeadTasks(): Promise<void> {
  const { isSupabaseConfigured } = await import("../_core/supabase.js");
  const nowIso = new Date().toISOString();

  if (isSupabaseConfigured()) {
    try {
      const { ENV } = await import("../_core/env.js");
      const url = `${ENV.supabaseUrl.replace(/\/+$/, "")}/rest/v1/failover_leads?status=eq.processing&lease_until=lt.${encodeURIComponent(nowIso)}`;
      await fetch(url, {
        method: "PATCH",
        headers: { apikey: ENV.supabaseServiceRoleKey, Authorization: `Bearer ${ENV.supabaseServiceRoleKey}`, "Content-Type": "application/json", Prefer: "return=minimal" },
        body: JSON.stringify({ status: "pending", lease_until: null }),
      });
    } catch {
      // Ignore reap errors
    }
  } else {
    try {
      const snap = await firestore.collection("degradedLeads").where("status", "==", "processing").limit(50).get();
      const now = Date.now();
      for (const doc of snap.docs) {
        const d = doc.data() as any;
        const leaseMs = d.leaseUntil?.toMillis ? d.leaseUntil.toMillis() : (d.leaseUntil ? new Date(d.leaseUntil).getTime() : 0);
        if (leaseMs > 0 && leaseMs < now) {
          await doc.ref.update({ status: "pending", leaseUntil: null });
        }
      }
    } catch {
      // Ignore firestore reap errors
    }
  }
}

export async function acquireLeadLock(item: LeadStateItem): Promise<{ ok: boolean; schemaMissing?: boolean }> {
  const { isSupabaseConfigured, getSupabaseClient } = await import("../_core/supabase.js");
  const leaseUntilIso = new Date(Date.now() + 10 * 60 * 1000).toISOString();

  if (isSupabaseConfigured() && item.inSupabase) {
    const { ENV } = await import("../_core/env.js");
    const sb = getSupabaseClient();
    try {
      const url = `${ENV.supabaseUrl.replace(/\/+$/, "")}/rest/v1/failover_leads?id=eq.${encodeURIComponent(item.id)}&status=eq.pending`;
      const res = await fetch(url, {
        method: "PATCH",
        headers: { apikey: ENV.supabaseServiceRoleKey, Authorization: `Bearer ${ENV.supabaseServiceRoleKey}`, "Content-Type": "application/json", Prefer: "return=representation" },
        body: JSON.stringify({ status: "processing", lease_until: leaseUntilIso }),
      });
      if (res.status === 400) return { ok: false, schemaMissing: true };
      if (!res.ok) return { ok: false };
      const data = (await res.json()) as any[];
      return { ok: Array.isArray(data) && data.length > 0 };
    } catch (err: any) {
      if (err?.message?.includes("schema_missing") || err?.status === 400) return { ok: false, schemaMissing: true };
      if (sb && typeof (sb as any).from === "function") {
        const updateRes = await sb.from("failover_leads").update({ status: "processing", lease_until: leaseUntilIso }, { column: "id", value: item.id });
        return { ok: Boolean(updateRes?.data && Array.isArray(updateRes.data) && updateRes.data.length > 0) };
      }
      return { ok: false };
    }
  }

  if (item.docRef) {
    if (typeof firestore.runTransaction === "function") {
      try {
        return await firestore.runTransaction(async (tx) => {
          const snap = (await tx.get(item.docRef)) as any;
          if (!snap.exists || snap.data()?.status !== "pending") return { ok: false };
          if (typeof tx.update === "function") {
            tx.update(item.docRef, { status: "processing", leaseUntil: Timestamp.fromDate(new Date(Date.now() + 10 * 60 * 1000)) });
          }
          return { ok: true };
        });
      } catch {
        return { ok: false };
      }
    }
    return { ok: true };
  }
  return { ok: false };
}

export async function releaseLeadSuccess(item: LeadStateItem, consultationId: string): Promise<void> {
  const { isSupabaseConfigured, getSupabaseClient } = await import("../_core/supabase.js");
  const { captureServerError } = await import("../_core/monitoring.js");
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  if (isSupabaseConfigured() && item.inSupabase) {
    try {
      const sb = getSupabaseClient();
      await sb.from("failover_leads").update(
        { status: "replayed", replayed_at: now.toISOString(), consultation_id: consultationId, expires_at: expiresAt.toISOString(), lease_until: null },
        { column: "id", value: item.id }
      );
    } catch (e) {
      await captureServerError(e, { stage: "failoverReplayState.sbReplayed", id: item.id });
    }
  }

  if (item.docRef) {
    await item.docRef.update({
      status: "replayed",
      replayedAt: FieldValue.serverTimestamp(),
      consultationId,
      expiresAt: Timestamp.fromDate(expiresAt),
      leaseUntil: null,
    }).catch((e: unknown) => captureServerError(e, { stage: "failoverReplayState.fsReplayed", id: item.id }));
  }
}

export async function releaseLeadFailure(item: LeadStateItem, err: unknown): Promise<{ status: "pending" | "failed" }> {
  const { isSupabaseConfigured, getSupabaseClient } = await import("../_core/supabase.js");
  const { captureServerError } = await import("../_core/monitoring.js");
  const currentAttempts = (item.attempts || 0) + 1;
  const finalFailed = isValidationFailure(err) || currentAttempts >= 6;
  const newStatus = finalFailed ? "failed" : "pending";
  const { code, masked } = sanitizeError(err);
  const now = Date.now();
  const expiresAtIso = new Date(now + 30 * 24 * 60 * 60 * 1000).toISOString();
  const nextAttemptAtIso = !finalFailed ? new Date(now + computeBackoffMs(item.attempts || 0)).toISOString() : null;

  if (isSupabaseConfigured() && item.inSupabase) {
    try {
      const sb = getSupabaseClient();
      const patchData: Record<string, any> = { status: newStatus, attempts: currentAttempts, last_error_code: code, error: masked, lease_until: null };
      if (finalFailed) patchData.expires_at = expiresAtIso;
      if (nextAttemptAtIso) patchData.next_attempt_at = nextAttemptAtIso;
      await sb.from("failover_leads").update(patchData, { column: "id", value: item.id });
    } catch (e) {
      await captureServerError(e, { stage: "failoverReplayState.sbFailed", id: item.id });
    }
  }

  if (item.docRef) {
    const fsData: Record<string, any> = { status: newStatus, attempts: currentAttempts, lastErrorCode: code, error: masked, leaseUntil: null };
    if (finalFailed) fsData.expiresAt = Timestamp.fromDate(new Date(expiresAtIso));
    if (nextAttemptAtIso) fsData.nextAttemptAt = Timestamp.fromDate(new Date(nextAttemptAtIso));
    await item.docRef.update(fsData).catch((e: unknown) => captureServerError(e, { stage: "failoverReplayState.fsFailed", id: item.id }));
  }
  return { status: newStatus };
}
