import { FieldPath, type Firestore, type DocumentSnapshot } from "firebase-admin/firestore";
import { toConsentDate } from "./consentTime.js";
import { CONSULTATIONS } from "./collections.js";

export const CONSENT_TIME_FIELDS = [
  "marketingConsentAt",
  "marketingOptOutAt",
  "updatedAt",
] as const;

export type ConsentTimeField = (typeof CONSENT_TIME_FIELDS)[number];
export type SkipReason = "date-only" | "no-offset" | "unparseable";

export interface PlanFixResult {
  updates: Record<string, Date>;
  skipped: { field: string; reason: SkipReason }[];
}

export function planConsentTimeFix(data: Record<string, unknown>): PlanFixResult {
  const updates: Record<string, Date> = {};
  const skipped: { field: string; reason: SkipReason }[] = [];

  for (const field of CONSENT_TIME_FIELDS) {
    const raw = data[field];
    if (typeof raw !== "string") continue;
    const trimmed = raw.trim();
    if (!trimmed) {
      skipped.push({ field, reason: "unparseable" });
      continue;
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      skipped.push({ field, reason: "date-only" });
      continue;
    }
    if (!/(?:Z|[+-]\d{2}:\d{2})$/.test(trimmed)) {
      skipped.push({ field, reason: "no-offset" });
      continue;
    }
    const d = toConsentDate(trimmed);
    if (!d) {
      skipped.push({ field, reason: "unparseable" });
    } else {
      updates[field] = d;
    }
  }

  return { updates, skipped };
}

export interface RunBackfillOptions {
  apply: boolean;
  confirm?: number;
  limit?: number;
  page: number;
  log: (s: string) => void;
}

export interface RunBackfillResult {
  scanned: number;
  planned: number;
  skipped: {
    "date-only": number;
    "no-offset": number;
    unparseable: number;
  };
  skippedIds: string[];
  written: number;
  conflicts: number;
}

export async function runConsentTimeBackfill(
  firestore: Firestore,
  opts: RunBackfillOptions,
): Promise<RunBackfillResult> {
  const result: RunBackfillResult = {
    scanned: 0,
    planned: 0,
    skipped: { "date-only": 0, "no-offset": 0, unparseable: 0 },
    skippedIds: [],
    written: 0,
    conflicts: 0,
  };

  const plannedItems: {
    ref: FirebaseFirestore.DocumentReference;
    updateTime?: FirebaseFirestore.Timestamp;
    updates: Record<string, Date>;
  }[] = [];

  let lastDoc: DocumentSnapshot | undefined;
  let hasMore = true;

  while (hasMore) {
    let query = firestore.collection(CONSULTATIONS).orderBy(FieldPath.documentId()).limit(opts.page);
    if (lastDoc) query = query.startAfter(lastDoc);
    const snap = await query.get();
    if (snap.empty) break;

    for (const doc of snap.docs) {
      result.scanned++;
      const data = (doc.data() as Record<string, unknown> | undefined) ?? {};
      const fix = planConsentTimeFix(data);

      if (fix.skipped.length > 0) {
        for (const s of fix.skipped) {
          result.skipped[s.reason]++;
        }
        if (result.skippedIds.length < 50 && !result.skippedIds.includes(doc.id)) {
          result.skippedIds.push(doc.id);
        }
      }

      if (Object.keys(fix.updates).length > 0) {
        plannedItems.push({ ref: doc.ref, updateTime: doc.updateTime, updates: fix.updates });
      }

      if (opts.limit !== undefined && result.scanned >= opts.limit) {
        hasMore = false;
        break;
      }
    }

    if (snap.docs.length < opts.page) break;
    const nextLast = snap.docs[snap.docs.length - 1];
    if (!nextLast) break;
    lastDoc = nextLast;
  }

  result.planned = plannedItems.length;
  opts.log(`[계획] scanned: ${result.scanned}, planned: ${result.planned}`);

  if (!opts.apply) {
    return result;
  }

  if (opts.confirm !== result.planned) {
    throw new Error(`확인 건수 불일치: 예정 ${result.planned}건, --confirm ${opts.confirm ?? ""}`.trim());
  }

  for (const item of plannedItems) {
    try {
      await item.ref.update(item.updates, { lastUpdateTime: item.updateTime });
      result.written++;
    } catch (err: unknown) {
      const errObj = typeof err === "object" && err !== null ? (err as Record<string, unknown>) : {};
      const code = errObj.code;
      const message = typeof errObj.message === "string" ? errObj.message : String(err);
      const isPrecondition =
        code === 9 ||
        code === "9" ||
        code === "FAILED_PRECONDITION" ||
        message.includes("FAILED_PRECONDITION");
      if (isPrecondition) {
        result.conflicts++;
      } else {
        throw err;
      }
    }
  }

  return result;
}
