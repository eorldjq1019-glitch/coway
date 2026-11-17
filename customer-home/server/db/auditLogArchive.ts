import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { monthKeyKst } from "../../shared/kst.js";
import { privatePut, privateGetObject } from "../storagePrivate.js";
import { acquireCronLease, releaseCronLease } from "./cronLease.js";
import { sha256Hex, sha256HexBuf, buildAuditArchiveRelKey, auditArchiveRunDocId } from "./auditArchiveKey.js";
import { captureServerError } from "../_core/monitoring.js";

async function streamToBuffer(stream: any): Promise<Buffer> {
  if (!stream) return Buffer.alloc(0);
  if (Buffer.isBuffer(stream)) return stream;
  if (typeof stream === "string") return Buffer.from(stream, "utf-8");
  if (stream instanceof Uint8Array) return Buffer.from(stream);
  if (typeof stream.transformToByteArray === "function") return Buffer.from(await stream.transformToByteArray());
  if (typeof stream.on === "function") {
    return new Promise<Buffer>((resolve, reject) => {
      const chunks: Buffer[] = [];
      stream.on("data", (c: any) => chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c)));
      stream.on("error", reject);
      stream.on("end", () => resolve(Buffer.concat(chunks)));
    });
  }
  throw new Error("unsupported stream");
}

export function serializeAuditLine(doc: any): string {
  function sortKeys(val: any): any {
    if (!val || typeof val !== "object") return val instanceof Date ? val.toISOString() : val;
    if (val instanceof Timestamp) {
      return { _ts: { nanos: Number(val.nanoseconds), seconds: Number(val.seconds) } };
    }
    if (val instanceof Date) return val.toISOString();
    if (Array.isArray(val)) return val.map(sortKeys);
    const sorted: Record<string, any> = {};
    for (const k of Object.keys(val).sort()) if (val[k] !== undefined) sorted[k] = sortKeys(val[k]);
    return sorted;
  }
  return JSON.stringify(sortKeys(doc));
}

export interface ArchiveAuditLogsResult {
  archived: number;
  deleted: number;
  skipped: number;
  objects: string[];
  lockSkipped?: boolean;
}

export async function archiveAuditLogsOlderThan(
  days = 365,
  opts?: { maxRounds?: number; batchSize?: number; triggeredBy?: string }
): Promise<ArchiveAuditLogsResult> {
  const lease = await acquireCronLease("audit-archive", 10 * 60 * 1000);
  if (!lease.ok) {
    return { archived: 0, deleted: 0, skipped: 0, objects: [], lockSkipped: true };
  }

  try {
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
    if (lastSkippedDoc) q = q.startAfter(lastSkippedDoc);
    const snap = await q.limit(batchSize).get();
    if (!snap || !snap.docs || snap.docs.length === 0) break;

    const monthGroups = new Map<string, Array<{ ref: any; id: string; data: any }>>();
    for (const doc of snap.docs) {
      const data = doc.data() || {};
      const mKey = monthKeyKst(data.createdAt ?? cutoff);
      let list = monthGroups.get(mKey);
      if (!list) monthGroups.set(mKey, (list = []));
      list.push({ ref: doc.ref, id: doc.id, data });
    }

    let roundValid = true;
    const roundUploadedKeys: string[] = [];
    const roundUploadedHashes: string[] = [];

    for (const [monthKey, groupDocs] of Array.from(monthGroups.entries())) {
      try {
        const expectedHashes = new Map<string, string>();
        const lines = groupDocs.map((item) => {
          const line = serializeAuditLine({ ...item.data, id: item.id });
          expectedHashes.set(item.id, sha256Hex(line));
          return line;
        });
        const payload = lines.join("\n") + "\n";
        const payloadBuf = Buffer.from(payload, "utf-8");
        const firstId = groupDocs[0].id;
        const lastId = groupDocs[groupDocs.length - 1].id;
        const relKey = buildAuditArchiveRelKey(monthKey, firstId, lastId);
        const putRes = await privatePut(relKey, payloadBuf, "application/x-ndjson", { exactKey: true });
        roundUploadedKeys.push(putRes.key);
        roundUploadedHashes.push(sha256Hex(payloadBuf));

        const getRes = await privateGetObject(putRes.key);
        if (!getRes?.stream) { roundValid = false; break; }
        const readBuf = await streamToBuffer(getRes.stream);
        if (sha256HexBuf(readBuf) !== sha256HexBuf(payloadBuf)) { roundValid = false; break; }
        const text = readBuf.toString("utf-8");
        const readLines = text.split("\n").map((l) => l.trim()).filter(Boolean);
        if (readLines.length !== groupDocs.length) { roundValid = false; break; }
        const readIdSet = new Set<string>();
        for (const line of readLines) {
          const parsed = JSON.parse(line);
          if (!parsed || typeof parsed.id !== "string") { roundValid = false; break; }
          const expectedHash = expectedHashes.get(parsed.id);
          if (!expectedHash || sha256Hex(serializeAuditLine(parsed)) !== expectedHash) {
            roundValid = false;
            break;
          }
          readIdSet.add(parsed.id);
        }
        if (!roundValid || readIdSet.size !== groupDocs.length) { roundValid = false; break; }
        if (groupDocs.some((item) => !readIdSet.has(item.id))) { roundValid = false; break; }
      } catch {
        roundValid = false;
        break;
      }
    }

    if (roundValid) {
      const runDocId = auditArchiveRunDocId(roundUploadedKeys[0] || `auditLogs/${days}/${round}`);
      const runRef = firestore.collection("retention_runs").doc(runDocId);
      await runRef.set({
        runAt: Timestamp.now(), type: "audit_logs_archive", status: "pending", retentionDays: days,
        cutoffDate: Timestamp.fromDate(cutoff), objectKey: roundUploadedKeys[0] ?? "", objectKeys: roundUploadedKeys,
        objectSha256: roundUploadedHashes[0] ?? "", objectSha256s: roundUploadedHashes, ids: snap.docs.length,
        planned: snap.docs.length, skipped: totalSkipped,
        objectsCount: roundUploadedKeys.length, objects: roundUploadedKeys, triggeredBy: opts?.triggeredBy ?? "cron:archive-audit-logs",
      }, { merge: true });

      const updateRun = async (status: string, extra = {}) => {
        await runRef.set({ status, ...extra }, { merge: true });
      };

      const safeUpdate = async (status: string, extra = {}) => {
        try {
          await updateRun(status, extra);
        } catch (upErr) {
          console.error("[auditLogArchive] status update error:", upErr);
        }
      };

      try {
        const batch = firestore.batch();
        snap.docs.forEach((doc: any) => batch.delete(doc.ref));
        await batch.commit();
      } catch (commitErr) {
        await safeUpdate("delete_failed", { deleted: 0 });
        throw commitErr;
      }

      try {
        await updateRun("done", {
          deleted: snap.docs.length,
          archived: snap.docs.length,
          processedCount: snap.docs.length,
        });
      } catch (e) {
        console.error("[auditLogArchive] done 기록 실패(원본은 삭제됨)", runRef.id, e);
      }

      totalDeleted += snap.docs.length;
      totalArchived += snap.docs.length;
      roundUploadedKeys.forEach((k) => allObjects.push(k));
    } else {
      totalSkipped += snap.docs.length;
      lastSkippedDoc = snap.docs[snap.docs.length - 1];
    }

    if (snap.docs.length < batchSize) break;
  }

  const summaryStatus = totalSkipped > 0
    ? (totalDeleted > 0 ? "partial" : "skipped")
    : (totalDeleted > 0 ? "done_summary" : "empty");
  await firestore.collection("retention_runs").add({ scope: "summary", runAt: Timestamp.now(), type: "audit_logs_archive", status: summaryStatus, retentionDays: days, cutoffDate: Timestamp.fromDate(cutoff), archived: totalArchived, planned: totalArchived, deleted: totalDeleted, skipped: totalSkipped, processedCount: totalDeleted, objectsCount: allObjects.length, objects: allObjects, triggeredBy: opts?.triggeredBy ?? "cron:archive-audit-logs" }).catch((e) => console.error("[auditLogArchive] 요약 기록 실패(원본은 삭제됨)", e));

  return { archived: totalArchived, deleted: totalDeleted, skipped: totalSkipped, objects: allObjects };
  } finally {
    try {
      await releaseCronLease("audit-archive", lease.owner);
    } catch (e) {
      await captureServerError(e, { stage: "auditLogArchive.releaseCronLease" });
    }
  }
}
