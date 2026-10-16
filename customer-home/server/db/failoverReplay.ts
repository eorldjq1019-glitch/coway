import { FieldValue } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { isSupabaseConfigured, getSupabaseClient } from "../_core/supabase.js";
import { decryptLeadField } from "./leadCrypto.js";
import { isFirestoreOutageError } from "./degradedLeads.js";
import { captureServerError } from "../_core/monitoring.js";

export interface ReplayItem {
  id: string;
  payloadEnc?: string;
  ipHash?: string | null;
  source?: string | null;
  inFirestore: boolean;
  inSupabase: boolean;
  docRef?: any;
}

export interface ReplayResult {
  supabasePending: number;
  firestorePending: number;
  replayed: number;
  failed: number;
  skipped: number;
}

export async function replayPendingLeads(options: { limit?: number } = {}): Promise<ReplayResult> {
  const limit = options.limit ?? 50;
  let supabasePending = 0;
  let firestorePending = 0;
  const itemsMap = new Map<string, ReplayItem>();

  if (isSupabaseConfigured()) {
    try {
      const sb = getSupabaseClient();
      const { data, error } = await sb.from("failover_leads").select("*");
      if (!error && Array.isArray(data)) {
        const pendingRows = data.filter((r: any) => r.status === "pending").slice(0, limit);
        supabasePending = pendingRows.length;
        for (const row of pendingRows) {
          const rowId = String(row.id);
          itemsMap.set(rowId, {
            id: rowId,
            payloadEnc: row.payload_enc,
            ipHash: row.ip_hash,
            source: row.source,
            inFirestore: false,
            inSupabase: true,
          });
        }
      }
    } catch (sbErr) {
      captureServerError(sbErr, { stage: "failoverReplay.querySupabase" });
    }
  }

  // 10분 작업은 대기 건이 있을 때만 Firestore를 건드린다
  // Supabase가 없거나 대기 건이 0이어도 degradedLeads pending은 1회 확인
  try {
    const snap = await firestore.collection("degradedLeads").where("status", "==", "pending").limit(limit).get();
    firestorePending = snap.size;
    for (const doc of snap.docs) {
      const d = doc.data() as any;
      const existing = itemsMap.get(doc.id);
      if (existing) {
        existing.inFirestore = true;
        existing.docRef = doc.ref;
        if (!existing.payloadEnc && d.payloadEnc) existing.payloadEnc = d.payloadEnc;
        if (!existing.ipHash && d.ipHash) existing.ipHash = d.ipHash;
      } else {
        itemsMap.set(doc.id, {
          id: doc.id,
          payloadEnc: d.payloadEnc,
          ipHash: d.ipHash,
          source: d.source,
          inFirestore: true,
          inSupabase: false,
          docRef: doc.ref,
        });
      }
    }
  } catch (err) {
    if (isFirestoreOutageError(err)) {
      return { supabasePending, firestorePending: 0, replayed: 0, failed: 0, skipped: itemsMap.size };
    }
  }

  const items = Array.from(itemsMap.values()).slice(0, limit);
  let replayed = 0;
  let failed = 0;
  let skipped = 0;

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const docId = item.id;
    try {
      if (!item.payloadEnc) throw new Error("Missing payloadEnc");
      const decryptedJson = decryptLeadField(item.payloadEnc, true);
      const payload = JSON.parse(decryptedJson);
      const replayInput = {
        ...payload,
        idempotencyKey: docId,
        ipHash: item.ipHash ?? payload.ipHash ?? null,
      };

      const { createConsultationCore } = await import("../routers/consultations.js");
      const result = await createConsultationCore(replayInput);
      const consultationId = String(result?.id || docId);

      if (item.docRef) {
        await item.docRef.update({
          status: "replayed",
          replayedAt: FieldValue.serverTimestamp(),
          consultationId,
        });
      }
      if (item.inSupabase && isSupabaseConfigured()) {
        try {
          const sb = getSupabaseClient();
          await sb.from("failover_leads").update(
            { status: "replayed", replayed_at: new Date().toISOString(), consultation_id: consultationId },
            { column: "id", value: docId }
          );
        } catch (e) {
          captureServerError(e, { stage: "failoverReplay.sbReplayedUpdate", docId });
        }
      }
      replayed++;
    } catch (err: any) {
      if (isFirestoreOutageError(err)) {
        // Firestore가 여전히 한도 초과면 그 건은 pending 그대로 두고 즉시 중단
        skipped += items.length - i;
        break;
      }
      failed++;
      const rawMsg = err instanceof Error ? err.message : String(err);
      const safeError = rawMsg.slice(0, 200).replace(/[0-9]{3}-?[0-9]{3,4}-?[0-9]{4}/g, "[PHONE_MASKED]");

      if (item.docRef) {
        await item.docRef.update({
          status: "failed",
          failedAt: FieldValue.serverTimestamp(),
          error: safeError,
        }).catch((e: unknown) => {
          captureServerError(e, { stage: "failoverReplay.fsFailedUpdate", docId });
        });
      }
      if (item.inSupabase && isSupabaseConfigured()) {
        try {
          const sb = getSupabaseClient();
          await sb.from("failover_leads").update(
            { status: "failed", error: safeError },
            { column: "id", value: docId }
          );
        } catch (e) {
          captureServerError(e, { stage: "failoverReplay.sbFailedUpdate", docId });
        }
      }
    }
  }

  return { supabasePending, firestorePending, replayed, failed, skipped };
}
