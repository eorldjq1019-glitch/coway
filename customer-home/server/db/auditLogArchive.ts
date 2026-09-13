import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { monthKeyKst } from "../../shared/kst.js";
import { storagePut, storageGetObject } from "../storage.js";

function formatTimestampForFilename(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  const yyyy = d.getUTCFullYear();
  const mm = pad(d.getUTCMonth() + 1);
  const dd = pad(d.getUTCDate());
  const hh = pad(d.getUTCHours());
  const min = pad(d.getUTCMinutes());
  const ss = pad(d.getUTCSeconds());
  return `${yyyy}-${mm}-${dd}T${hh}${min}${ss}Z`;
}

async function streamToString(stream: any): Promise<string> {
  if (!stream) return "";
  if (typeof stream === "string") return stream;
  if (Buffer.isBuffer(stream)) return stream.toString("utf-8");
  if (typeof stream.transformToString === "function") {
    return await stream.transformToString("utf-8");
  }
  return new Promise<string>((resolve, reject) => {
    const chunks: Buffer[] = [];
    stream.on("data", (chunk: any) => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)));
    stream.on("error", reject);
    stream.on("end", () => resolve(Buffer.concat(chunks).toString("utf-8")));
  });
}

export interface ArchiveAuditLogsResult {
  archived: number;
  deleted: number;
  skipped: number;
  objects: string[];
}

export async function archiveAuditLogsOlderThan(
  days = 365,
  opts?: { maxRounds?: number; batchSize?: number; triggeredBy?: string }
): Promise<ArchiveAuditLogsResult> {
  const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const maxRounds = opts?.maxRounds ?? 20;
  const batchSize = opts?.batchSize ?? 500;
  let totalArchived = 0;
  let totalDeleted = 0;
  let totalSkipped = 0;
  const allObjects: string[] = [];
  let lastSkippedDoc: any = null;

  for (let round = 0; round < maxRounds; round++) {
    let q: any = firestore.collection("auditLogs").where("createdAt", "<", Timestamp.fromDate(cutoff));
    if (lastSkippedDoc) {
      q = q.startAfter(lastSkippedDoc);
    }
    const snap = await q.limit(batchSize).get();
    if (!snap || !snap.docs || snap.docs.length === 0) break;

    const monthGroups = new Map<string, Array<{ ref: any; id: string; data: any }>>();
    for (const doc of snap.docs) {
      const data = doc.data() || {};
      const mKey = monthKeyKst(data.createdAt ?? cutoff);
      let list = monthGroups.get(mKey);
      if (!list) {
        list = [];
        monthGroups.set(mKey, list);
      }
      list.push({ ref: doc.ref, id: doc.id, data });
    }

    let roundValid = true;
    const roundUploadedKeys: string[] = [];
    const now = new Date();
    const tsStr = formatTimestampForFilename(now);

    for (const [monthKey, groupDocs] of Array.from(monthGroups.entries())) {
      try {
        const lines = groupDocs.map((item: { ref: any; id: string; data: any }) => {
          const { id, data } = item;
          const createdAtIso = data.createdAt?.toDate
            ? data.createdAt.toDate().toISOString()
            : data.createdAt instanceof Date
            ? data.createdAt.toISOString()
            : data.createdAt;
          return JSON.stringify({ ...data, id, createdAt: createdAtIso });
        });
        const payload = lines.join("\n") + "\n";
        const relKey = `auditLogs/${monthKey}/${tsStr}-${round}.ndjson`;
        const putRes = await storagePut(relKey, Buffer.from(payload, "utf-8"), "application/x-ndjson");
        roundUploadedKeys.push(putRes.key);

        const getRes = await storageGetObject(putRes.key);
        if (!getRes?.stream) {
          roundValid = false;
          break;
        }
        const text = await streamToString(getRes.stream);
        const readLines = text.split("\n").map((l) => l.trim()).filter(Boolean);
        if (readLines.length !== groupDocs.length) {
          roundValid = false;
          break;
        }
        const readIdSet = new Set<string>();
        for (const line of readLines) {
          const parsed = JSON.parse(line);
          if (typeof parsed?.id === "string") {
            readIdSet.add(parsed.id);
          }
        }
        for (const item of groupDocs) {
          if (!readIdSet.has(item.id)) {
            roundValid = false;
            break;
          }
        }
        if (!roundValid) break;
      } catch {
        roundValid = false;
        break;
      }
    }

    if (roundValid) {
      const batch = firestore.batch();
      snap.docs.forEach((doc: any) => batch.delete(doc.ref));
      await batch.commit();
      totalDeleted += snap.docs.length;
      totalArchived += snap.docs.length;
      roundUploadedKeys.forEach((k) => allObjects.push(k));
    } else {
      totalSkipped += snap.docs.length;
      lastSkippedDoc = snap.docs[snap.docs.length - 1];
    }

    if (snap.docs.length < batchSize) break;
  }

  await firestore.collection("retention_runs").add({
    runAt: Timestamp.now(),
    type: "audit_logs_archive",
    retentionDays: days,
    cutoffDate: Timestamp.fromDate(cutoff),
    archived: totalArchived,
    deleted: totalDeleted,
    skipped: totalSkipped,
    processedCount: totalDeleted,
    objectsCount: allObjects.length,
    objects: allObjects,
    triggeredBy: opts?.triggeredBy ?? "cron:archive-audit-logs",
  });

  return {
    archived: totalArchived,
    deleted: totalDeleted,
    skipped: totalSkipped,
    objects: allObjects,
  };
}
