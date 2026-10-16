import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { isSupabaseConfigured, getSupabaseClient } from "../_core/supabase.js";
import { ENV } from "../_core/env.js";
import { decryptLeadField, maskDisplayName } from "./leadCrypto.js";
import { maskPhoneNumber, maskEmail } from "../../shared/pii.js";
import { captureServerError } from "../_core/monitoring.js";
import { toIso } from "./leadVault.js";

export interface ReconcileResult {
  checked: number;
  missing: number;
  filled: number;
  failed: number;
  skipped?: string;
  cursor?: { createdAt: string; id: string } | null;
}
export interface HeartbeatResult { ok: boolean; }
export interface PurgeResult { supabasePurged: number; firestorePurged: number; }


function chunkArray<T>(arr: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < arr.length; i += size) chunks.push(arr.slice(i, i + size));
  return chunks;
}

export async function reconcileConsultationMirror(options: { days?: number; max?: number } = {}): Promise<ReconcileResult> {
  if (!isSupabaseConfigured()) {
    return { checked: 0, missing: 0, filled: 0, failed: 0, skipped: "disabled" };
  }

  const days = options.days ?? 3;
  const max = options.max ?? 500;
  const sinceDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const sb = getSupabaseClient();

  let cursor: { createdAt: string; id: string } | null = null;
  try {
    const url = `${(ENV.supabaseUrl || "").replace(/\/+$/, "")}/rest/v1/public_snapshots?key=eq.reconcile:cursor&select=payload`;
    const res = await fetch(url, { headers: { apikey: ENV.supabaseServiceRoleKey || "", Authorization: `Bearer ${ENV.supabaseServiceRoleKey || ""}` } }).catch(() => null);
    if (res && res.ok) {
      const rows = await res.json().catch(() => []);
      if (Array.isArray(rows) && rows[0]?.payload?.id) cursor = rows[0].payload;
    }
    if (!cursor) {
      const { data } = await sb.from("public_snapshots").select("payload").catch(() => ({ data: null }));
      const row = Array.isArray(data) ? data.find((r: any) => r.key === "reconcile:cursor") : null;
      if (row?.payload?.id) cursor = row.payload;
    }
  } catch (_e) { /* Cursor read fallback */ }

  let query: any = firestore.collection("consultationRequests");
  if (cursor?.createdAt) query = query.where("createdAt", ">=", Timestamp.fromDate(new Date(cursor.createdAt)));
  else query = query.where("createdAt", ">=", Timestamp.fromDate(sinceDate));

  if (typeof query.orderBy === "function") query = query.orderBy("createdAt", "asc");
  if (cursor?.id && typeof query.startAfter === "function") query = query.startAfter(Timestamp.fromDate(new Date(cursor.createdAt)), cursor.id);
  query = query.limit(max);
  if (typeof query.select === "function") query = query.select("createdAt");

  const snap = await query.get();
  let docs = snap.docs;
  if (cursor?.id) {
    const idx = docs.findIndex((d: any) => d.id === cursor!.id);
    if (idx >= 0) docs = docs.slice(idx + 1);
  }

  const checked = docs.length;
  if (checked === 0) return { checked: 0, missing: 0, filled: 0, failed: 0 };

  const fsDocIds = docs.map((d: any) => d.id);
  const existingSbIds = new Set<string>();
  const idChunks = chunkArray(fsDocIds, 100);
  const headers = { apikey: ENV.supabaseServiceRoleKey, Authorization: `Bearer ${ENV.supabaseServiceRoleKey}`, "Content-Type": "application/json" };
  const baseUrl = `${ENV.supabaseUrl.replace(/\/+$/, "")}/rest/v1/consultation_leads`;

  for (const chunk of idChunks) {
    try {
      const url = `${baseUrl}?select=id&id=in.(${encodeURIComponent(chunk.join(","))})`;
      const res = await fetch(url, { headers });
      if (res.ok) {
        const rows = (await res.json()) as Array<{ id: string }>;
        if (Array.isArray(rows)) for (const r of rows) existingSbIds.add(String(r.id));
      }
    } catch (e) {
      captureServerError(e, { stage: "backupReconcile.querySbChunk" });
    }
  }

  const missingIds = fsDocIds.filter((id: string) => !existingSbIds.has(id));
  let filled = 0;
  let failed = 0;

  for (const missingId of missingIds) {
    try {
      const docSnap = await firestore.collection("consultationRequests").doc(missingId).get();
      if (!docSnap.exists) continue;
      const data = docSnap.data() || {};
      if (data.isPurged === true) continue;
      const rawName = data.name ? decryptLeadField(data.name, false) : "";
      const rawPhone = data.phone ? decryptLeadField(data.phone, false) : "";
      const rawEmail = typeof data.email === "string" ? decryptLeadField(data.email, false) : null;

      const mirrorPayload = {
        id: String(missingId),
        name: rawName ? maskDisplayName(rawName) : (data.name || ""),
        phone: rawPhone ? maskPhoneNumber(rawPhone) : (data.phone || ""),
        email: rawEmail ? maskEmail(rawEmail) : null,
        preferred_at: toIso(data.preferredAt),
        monthly_total: data.planJson?.monthlyTotal || 0,
        term: data.planJson?.term ?? "5년",
        product_count: data.planJson?.productIds?.length || 0,
        channel: data.preferredChannel || "phone",
        created_at: toIso(data.createdAt),
      };

      const upsertRes = await sb.from("consultation_leads").upsert(mirrorPayload);
      if (upsertRes.error) failed++; else filled++;
    } catch (e) {
      failed++;
      captureServerError(e, { stage: "backupReconcile.fillMissingLead", missingId });
    }
  }

  try {
    const nextCursor = checked >= max ? { createdAt: toIso(docs[docs.length - 1].data()?.createdAt), id: docs[docs.length - 1].id } : null;
    await sb.from("public_snapshots").upsert({ key: "reconcile:cursor", payload: nextCursor, payload_hash: nextCursor ? nextCursor.id : "none" });
  } catch {
    // Non-fatal cursor upsert
  }

  return { checked, missing: missingIds.length, filled, failed };
}

export async function purgeExpiredFailoverLeads(): Promise<PurgeResult> {
  let supabasePurged = 0;
  let firestorePurged = 0;
  const nowIso = new Date().toISOString();

  if (isSupabaseConfigured()) {
    try {
      const { ENV } = await import("../_core/env.js");
      const url = `${ENV.supabaseUrl.replace(/\/+$/, "")}/rest/v1/failover_leads?status=in.(replayed,failed)&expires_at=lt.${encodeURIComponent(nowIso)}`;
      const res = await fetch(url, {
        method: "DELETE",
        headers: { apikey: ENV.supabaseServiceRoleKey, Authorization: `Bearer ${ENV.supabaseServiceRoleKey}`, "Content-Type": "application/json", Prefer: "return=representation" },
      });
      if (res.ok) {
        const deleted = (await res.json()) as any[];
        if (Array.isArray(deleted)) supabasePurged = deleted.length;
      }
    } catch {
      // Non-fatal supabase purge error
    }
  }

  try {
    const snap = await firestore.collection("degradedLeads").where("status", "in", ["replayed", "failed"]).limit(100).get();
    const now = Date.now();
    for (const doc of snap.docs) {
      const d = doc.data() as any;
      const expMs = d.expiresAt?.toMillis ? d.expiresAt.toMillis() : (d.expiresAt ? new Date(d.expiresAt).getTime() : 0);
      if (expMs > 0 && expMs < now) {
        await doc.ref.delete();
        firestorePurged++;
      }
    }
  } catch {
    // Non-fatal firestore purge error
  }

  return { supabasePurged, firestorePurged };
}

export async function checkSupabaseCanary(): Promise<HeartbeatResult> {
  if (!isSupabaseConfigured()) return { ok: false };
  try {
    const sb = getSupabaseClient();
    const token = `canary-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const tableObj = sb.from("public_snapshots");
    const { error: writeError } = await tableObj.upsert({ key: "heartbeat", payload: { at: token }, payload_hash: token });
    if (writeError) return { ok: false };
    if (typeof tableObj.select !== "function") return { ok: true };
    const { data, error: readError } = await tableObj.select("*");
    if (readError || !Array.isArray(data)) return { ok: false };
    const row = data.find((r: any) => r.key === "heartbeat" || r.payload?.at === token);
    return { ok: Boolean(row && row.payload?.at === token) };
  } catch (e) {
    captureServerError(e, { stage: "backupReconcile.checkSupabaseCanary" });
    return { ok: false };
  }
}

export async function writeSupabaseHeartbeat(): Promise<HeartbeatResult> {
  return checkSupabaseCanary();
}
