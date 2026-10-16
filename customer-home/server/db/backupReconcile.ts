import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { isSupabaseConfigured, getSupabaseClient } from "../_core/supabase.js";
import { ENV } from "../_core/env.js";
import { decryptLeadField, maskDisplayName } from "./leadCrypto.js";
import { maskPhoneNumber, maskEmail } from "../../shared/pii.js";
import { captureServerError } from "../_core/monitoring.js";

export interface ReconcileResult {
  checked: number;
  missing: number;
  filled: number;
  failed: number;
  skipped?: string;
}

export interface HeartbeatResult {
  ok: boolean;
}

function chunkArray<T>(arr: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < arr.length; i += size) {
    chunks.push(arr.slice(i, i + size));
  }
  return chunks;
}

export async function reconcileConsultationMirror(options: { days?: number; max?: number } = {}): Promise<ReconcileResult> {
  if (!isSupabaseConfigured()) {
    return { checked: 0, missing: 0, filled: 0, failed: 0, skipped: "disabled" };
  }

  const days = options.days ?? 3;
  const max = options.max ?? 500;
  const sinceDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

  // Firestore consultationRequests 를 createdAt >= now-days 로 최대 max 건 id 만 읽고(select 필드 최소화)
  const snap = await firestore
    .collection("consultationRequests")
    .where("createdAt", ">=", Timestamp.fromDate(sinceDate))
    .limit(max)
    .select("createdAt")
    .get();

  const fsDocIds = snap.docs.map((d) => d.id);
  const checked = fsDocIds.length;
  if (checked === 0) {
    return { checked: 0, missing: 0, filled: 0, failed: 0 };
  }

  const existingSbIds = new Set<string>();
  const idChunks = chunkArray(fsDocIds, 100);
  const headers = {
    apikey: ENV.supabaseServiceRoleKey,
    Authorization: `Bearer ${ENV.supabaseServiceRoleKey}`,
    "Content-Type": "application/json",
  };
  const baseUrl = `${ENV.supabaseUrl.replace(/\/+$/, "")}/rest/v1/consultation_leads`;

  for (const chunk of idChunks) {
    try {
      const inClause = `(${chunk.join(",")})`;
      const url = `${baseUrl}?select=id&id=in.${encodeURIComponent(inClause)}`;
      const res = await fetch(url, { headers });
      if (res.ok) {
        const rows = (await res.json()) as Array<{ id: string }>;
        if (Array.isArray(rows)) {
          for (const r of rows) existingSbIds.add(String(r.id));
        }
      }
    } catch (e) {
      captureServerError(e, { stage: "backupReconcile.querySbChunk" });
    }
  }

  const missingIds = fsDocIds.filter((id) => !existingSbIds.has(id));
  const missing = missingIds.length;
  let filled = 0;
  let failed = 0;

  const sb = getSupabaseClient();

  for (const missingId of missingIds) {
    try {
      const docSnap = await firestore.collection("consultationRequests").doc(missingId).get();
      if (!docSnap.exists) continue;
      const data = docSnap.data() || {};

      const rawName = data.name ? decryptLeadField(data.name, false) : "";
      const rawPhone = data.phone ? decryptLeadField(data.phone, false) : "";
      const rawEmail = typeof data.email === "string" ? decryptLeadField(data.email, false) : null;

      const maskedName = rawName ? maskDisplayName(rawName) : (data.name || "");
      const maskedPhone = rawPhone ? maskPhoneNumber(rawPhone) : (data.phone || "");
      const maskedEmailVal = rawEmail ? maskEmail(rawEmail) : null;

      const preferredAtIso = data.preferredAt?.toDate
        ? data.preferredAt.toDate().toISOString()
        : (data.preferredAt ? new Date(data.preferredAt).toISOString() : new Date().toISOString());

      const createdAtIso = data.createdAt?.toDate
        ? data.createdAt.toDate().toISOString()
        : (data.createdAt ? new Date(data.createdAt).toISOString() : new Date().toISOString());

      const mirrorPayload = {
        id: String(missingId),
        name: maskedName,
        phone: maskedPhone,
        email: maskedEmailVal,
        preferred_at: preferredAtIso,
        monthly_total: data.planJson?.monthlyTotal || 0,
        term: data.planJson?.term ?? "5년",
        product_count: data.planJson?.productIds?.length || 0,
        channel: data.preferredChannel || "phone",
        created_at: createdAtIso,
      };

      const upsertRes = await sb.from("consultation_leads").upsert(mirrorPayload);
      if (upsertRes.error) {
        failed++;
      } else {
        filled++;
      }
    } catch (e) {
      failed++;
      captureServerError(e, { stage: "backupReconcile.fillMissingLead", missingId });
    }
  }

  return { checked, missing, filled, failed };
}

export async function writeSupabaseHeartbeat(): Promise<HeartbeatResult> {
  if (!isSupabaseConfigured()) {
    return { ok: false };
  }

  try {
    const sb = getSupabaseClient();
    const nowIso = new Date().toISOString();
    const { error } = await sb.from("public_snapshots").upsert({
      key: "heartbeat",
      payload: { at: nowIso },
      payload_hash: nowIso,
    });
    if (error) {
      return { ok: false };
    }
    return { ok: true };
  } catch (e) {
    captureServerError(e, { stage: "backupReconcile.writeSupabaseHeartbeat" });
    return { ok: false };
  }
}
