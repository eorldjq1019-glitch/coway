import { Timestamp, FieldPath } from "firebase-admin/firestore";
import { encryptLeadField, decryptLeadField, computePhoneHash } from "./leadCrypto.js";
import { normalizePhoneKr } from "../../shared/phoneNormalize.js";

export interface VaultRow {
  id: string; payload_enc: string; phone_hash: string | null;
  source_path: "inline" | "backfill" | "tombstone" | "too_large";
  created_at?: string | null; deleted_at?: string | null;
}
export const toIso = (v: any): string => (v?.toDate ? v.toDate().toISOString() : v ? new Date(v).toISOString() : new Date().toISOString());
export async function isVaultConfigured(): Promise<boolean> {
  try { const { ENV } = await import("../_core/env.js"); return Boolean(ENV?.supabaseUrl && ENV?.supabaseServiceRoleKey); } catch (_e) { /* ignore */ return false; }
}

async function getVaultConfig() {
  try {
    const { ENV } = await import("../_core/env.js");
    if (ENV?.supabaseUrl && ENV?.supabaseServiceRoleKey) return { url: ENV.supabaseUrl.replace(/\/$/, ""), key: ENV.supabaseServiceRoleKey };
  } catch (_e) { /* ignore */ }
  return null;
}

function serializeForJson(v: any): any {
  if (v === null || v === undefined) return v;
  if (typeof v?.toDate === "function") return v.toDate().toISOString();
  if (v instanceof Date) return v.toISOString();
  if (Array.isArray(v)) return v.map(serializeForJson);
  if (typeof v === "object") {
    const o: Record<string, any> = {};
    for (const k of Object.keys(v)) o[k] = serializeForJson(v[k]);
    return o;
  }
  return v;
}

export async function buildVaultRow(id: string, data: any, sourcePath: "inline" | "backfill"): Promise<VaultRow> {
  let phoneHash: string | null = null;
  if (typeof data.phoneHash === "string" && data.phoneHash) phoneHash = data.phoneHash;
  else if (data.phone) {
    try {
      const raw = decryptLeadField(data.phone, false), norm = normalizePhoneKr(raw);
      if (norm) phoneHash = computePhoneHash(norm);
    } catch (_e) { /* ignore */ }
  }
  const createdAt = data.createdAt ? toIso(data.createdAt) : null;
  const json = JSON.stringify(serializeForJson(data) ?? {});
  if (Buffer.byteLength(json, "utf8") > 512 * 1024) {
    try {
      const { captureServerError } = await import("../_core/monitoring.js");
      await captureServerError(new Error("lead_vault row too large"), { stage: "leadVault.tooLarge", id });
    } catch (_e) { /* ignore */ }
    return { id, payload_enc: "", phone_hash: phoneHash, source_path: "too_large", created_at: createdAt };
  }
  return { id, payload_enc: encryptLeadField(json), phone_hash: phoneHash, source_path: sourcePath, created_at: createdAt };
}

export async function upsertVaultRows(rows: VaultRow[], timeoutMs = 2000): Promise<{ ok: boolean; reason?: string }> {
  try {
    if (!rows || rows.length === 0) return { ok: true };
    const cfg = await getVaultConfig();
    if (!cfg) return { ok: false, reason: "disabled" };
    const ac = new AbortController(), timer = setTimeout(() => ac.abort(), timeoutMs);
    try {
      const res = await fetch(`${cfg.url}/rest/v1/lead_vault`, {
        method: "POST", headers: { apikey: cfg.key, Authorization: `Bearer ${cfg.key}`, "Content-Type": "application/json", Prefer: "resolution=merge-duplicates,return=minimal" },
        body: JSON.stringify(rows), signal: ac.signal,
      });
      clearTimeout(timer);
      return res.ok ? { ok: true } : { ok: false, reason: `http_${res.status}` };
    } catch (err: any) {
      clearTimeout(timer);
      return { ok: false, reason: ac.signal.aborted || err?.name === "AbortError" ? "timeout" : "network_error" };
    }
  } catch (_e) { return { ok: false, reason: "unknown" }; }
}

export async function saveVaultForConsultation(id: string): Promise<{ ok: boolean; reason?: string }> {
  try {
    if (!(await isVaultConfigured())) return { ok: false, reason: "disabled" };
    const { firestore } = await import("../_core/firestore.js");
    const snap = await firestore.collection("consultationRequests").doc(id).get();
    if (!snap.exists) return { ok: false, reason: "not_found" };
    const row = await buildVaultRow(id, snap.data() || {}, "inline"), res = await upsertVaultRows([row], 2000);
    if (!res.ok) {
      try {
        const { captureServerError } = await import("../_core/monitoring.js");
        await captureServerError(new Error("vault_inline_failed"), { stage: "leadVault.inline", id, reason: res.reason });
      } catch (_e) { /* ignore */ }
    }
    return res;
  } catch (_e) { return { ok: false, reason: "exception" }; }
}

export async function backfillLeadVault(opts: { max?: number; sinceMs?: number } = {}): Promise<{
  scanned: number; upserted: number; failed: number; cursor: { createdAt: string; id: string } | null;
}> {
  const max = opts.max ?? 50, sinceMs = opts.sinceMs;
  let scanned = 0, upserted = 0, failed = 0, cursor: { createdAt: string; id: string } | null = null;
  try {
    const cfg = await getVaultConfig();
    if (!cfg) return { scanned, upserted, failed, cursor };
    const { firestore } = await import("../_core/firestore.js");
    const toRows = async (docs: any[]): Promise<VaultRow[]> => {
      const rows: VaultRow[] = [];
      for (const d of docs) {
        const data = d.data() || {};
        if (data.isPurged === true) rows.push({ id: d.id, payload_enc: "", phone_hash: null, source_path: "tombstone", deleted_at: new Date().toISOString() });
        else rows.push(await buildVaultRow(d.id, data, "backfill"));
      }
      return rows;
    };
    if (!sinceMs) {
      try {
        const cRes = await fetch(`${cfg.url}/rest/v1/public_snapshots?key=eq.vault:cursor&select=payload`, { headers: { apikey: cfg.key, Authorization: `Bearer ${cfg.key}` } });
        if (cRes.ok) {
          const list = await cRes.json();
          if (Array.isArray(list) && list[0]?.payload?.id && list[0]?.payload?.createdAt) cursor = list[0].payload;
        }
      } catch (_e) { /* ignore */ }
      let q: any = firestore.collection("consultationRequests");
      if (cursor) q = q.orderBy("createdAt", "asc").orderBy(FieldPath.documentId(), "asc").startAfter(Timestamp.fromDate(new Date(cursor.createdAt)), cursor.id);
      else q = q.where("createdAt", ">=", Timestamp.fromDate(new Date(Date.now() - 3 * 86400000))).orderBy("createdAt", "asc").orderBy(FieldPath.documentId(), "asc");
      const snap = await q.limit(max).get();
      if (!snap.empty) {
        scanned += snap.docs.length;
        const rows = await toRows(snap.docs), uRes = await upsertVaultRows(rows, 5000);
        if (uRes.ok) {
          upserted += rows.length;
          const lastDoc = snap.docs[snap.docs.length - 1], nextCursor = { createdAt: toIso(lastDoc.data()?.createdAt), id: lastDoc.id };
          try {
            await fetch(`${cfg.url}/rest/v1/public_snapshots`, {
              method: "POST", headers: { apikey: cfg.key, Authorization: `Bearer ${cfg.key}`, "Content-Type": "application/json", Prefer: "resolution=merge-duplicates" },
              body: JSON.stringify({ key: "vault:cursor", payload: nextCursor, payload_hash: nextCursor.id }),
            });
            cursor = nextCursor;
          } catch (_e) { /* ignore */ }
        } else { failed += rows.length; }
      }
      return { scanned, upserted, failed, cursor };
    }
    const start = new Date(Date.now() - sinceMs);
    let lastDoc: any = null;
    for (let page = 0; page < 20; page++) {
      let q: any = firestore.collection("consultationRequests").where("createdAt", ">=", Timestamp.fromDate(start)).orderBy("createdAt", "asc").orderBy(FieldPath.documentId(), "asc");
      if (lastDoc) q = q.startAfter(lastDoc.data()?.createdAt, lastDoc.id);
      const snap = await q.limit(max).get();
      if (snap.empty) break;
      scanned += snap.docs.length;
      const rows = await toRows(snap.docs), uRes = await upsertVaultRows(rows, 5000);
      if (uRes.ok) upserted += rows.length; else failed += rows.length;
      lastDoc = snap.docs[snap.docs.length - 1];
      if (snap.docs.length < max) break;
    }
  } catch (_e) { /* ignore */ }
  return { scanned, upserted, failed, cursor };
}

export async function purgeLeadBackupCopies(cId: string): Promise<string[]> {
  const failed: string[] = [], encId = encodeURIComponent(cId), nowIso = new Date().toISOString(), cfg = await getVaultConfig();
  if (cfg) {
    const authHeaders = { apikey: cfg.key, Authorization: `Bearer ${cfg.key}` };
    try {
      const pRes = await fetch(`${cfg.url}/rest/v1/lead_vault?id=eq.${encId}`, {
        method: "PATCH", headers: { ...authHeaders, "Content-Type": "application/json", Prefer: "return=representation" },
        body: JSON.stringify({ payload_enc: "", phone_hash: null, source_path: "tombstone", deleted_at: nowIso }),
      });
      if (!pRes.ok) failed.push("lead_vault");
      else {
        const list = await pRes.json().catch(() => []);
        if (Array.isArray(list) && list.length === 0) {
          const postRes = await fetch(`${cfg.url}/rest/v1/lead_vault`, {
            method: "POST", headers: { ...authHeaders, "Content-Type": "application/json", Prefer: "resolution=merge-duplicates" },
            body: JSON.stringify({ id: cId, payload_enc: "", phone_hash: null, source_path: "tombstone", deleted_at: nowIso }),
          });
          if (!postRes.ok) failed.push("lead_vault");
        }
      }
    } catch (_e) { failed.push("lead_vault"); }
    for (const [tbl, q] of [["consultation_leads", `id=eq.${encId}`], ["failover_leads", `or=(id.eq.${encId},consultation_id.eq.${encId})`]] as const) {
      try {
        const dRes = await fetch(`${cfg.url}/rest/v1/${tbl}?${q}`, { method: "DELETE", headers: authHeaders });
        if (!dRes.ok) failed.push(tbl);
      } catch (_e) { failed.push(tbl); }
    }
  }
  try {
    const { firestore } = await import("../_core/firestore.js");
    await firestore.collection("degradedLeads").doc(cId).delete();
    const snap = await firestore.collection("degradedLeads").where("consultationId", "==", cId).limit(20).get();
    if (!snap.empty) {
      const batch = firestore.batch();
      for (const d of snap.docs) batch.delete(d.ref);
      await batch.commit();
    }
  } catch (_e) { failed.push("degradedLeads"); }
  return failed;
}
