import { FieldPath, FieldValue } from "firebase-admin/firestore";
import type { RevokeArgsOptions } from "./linkRevokePlan.js";
import { planConsultationLinkRevoke, planPartnerTokenRevoke } from "./linkRevokePlan.js";

export interface RevokeExecutionSummary {
  target: "consultations" | "partnerTokens" | "all";
  mode: "dry-run" | "apply";
  scanned: number;
  candidates: number;
  written: number;
  skipped: number;
  conflicts: number;
  errors: number;
  remainingAfter: number | null;
  stoppedByLimit: boolean;
}

export interface LinkRevokeRunnerDeps {
  FieldValue: any;
  FieldPath?: any;
  now?: () => string;
}

interface TargetCollectionSpec {
  targetName: "consultations" | "partnerTokens";
  colName: "consultationRequests" | "partnerPortalTokens";
}

export async function runLinkRevoke(
  db: any,
  opts: RevokeArgsOptions,
  deps: LinkRevokeRunnerDeps
): Promise<RevokeExecutionSummary> {
  const page = opts.page && opts.page > 0 ? opts.page : 100;
  const nowFn = deps.now ?? (() => new Date().toISOString());
  const fv = deps.FieldValue ?? FieldValue;
  const fp = deps.FieldPath ?? FieldPath;

  const collections: TargetCollectionSpec[] = [];
  if (opts.target === "consultations" || opts.target === "all") {
    collections.push({ targetName: "consultations", colName: "consultationRequests" });
  }
  if (opts.target === "partnerTokens" || opts.target === "all") {
    collections.push({ targetName: "partnerTokens", colName: "partnerPortalTokens" });
  }

  const summary: RevokeExecutionSummary = {
    target: opts.target,
    mode: opts.mode,
    scanned: 0,
    candidates: 0,
    written: 0,
    skipped: 0,
    conflicts: 0,
    errors: 0,
    remainingAfter: null,
    stoppedByLimit: false,
  };

  for (const col of collections) {
    let lastDoc: any = undefined;
    let hasMore = true;

    while (hasMore) {
      let query = db.collection(col.colName);
      if (fp && typeof fp.documentId === "function") {
        query = query.orderBy(fp.documentId());
      } else {
        query = query.orderBy("__name__");
      }
      query = query.limit(page);
      if (lastDoc) {
        query = query.startAfter(lastDoc);
      }

      const snap = await query.get();
      if (!snap || !snap.docs || snap.docs.length === 0) break;

      for (const doc of snap.docs) {
        summary.scanned++;
        const data = typeof doc.data === "function" ? doc.data() : doc.data;

        let plan: { skip: boolean; fieldsToDelete?: string[]; update?: Record<string, any> | null };
        if (col.colName === "consultationRequests") {
          plan = planConsultationLinkRevoke(data);
        } else {
          plan = planPartnerTokenRevoke(data, nowFn());
        }

        if (plan.skip) {
          summary.skipped++;
        } else {
          summary.candidates++;

          if (opts.mode === "apply") {
            try {
              const payload: Record<string, any> = {};
              if (col.colName === "consultationRequests" && plan.fieldsToDelete) {
                for (const field of plan.fieldsToDelete) {
                  payload[field] = fv.delete();
                }
              } else if (plan.update) {
                Object.assign(payload, plan.update);
              }

              const updateTime = doc.updateTime ?? data._updateTime;
              await doc.ref.update(payload, { lastUpdateTime: updateTime });
              summary.written++;
            } catch (err: any) {
              const isPrecondition =
                err?.code === 9 ||
                err?.code === "FAILED_PRECONDITION" ||
                String(err?.message || "").includes("FAILED_PRECONDITION");
              if (isPrecondition) {
                summary.conflicts++;
              } else {
                summary.errors++;
              }
            }
          }

          if (opts.limit != null && opts.limit > 0 && summary.candidates >= opts.limit) {
            summary.stoppedByLimit = true;
            hasMore = false;
            break;
          }
        }
      }

      if (!hasMore || snap.docs.length < page) break;
      lastDoc = snap.docs[snap.docs.length - 1];
    }

    if (summary.stoppedByLimit) break;
  }

  if (opts.mode === "apply") {
    let remainingCount = 0;
    for (const col of collections) {
      let lastDoc: any = undefined;
      while (true) {
        let query = db.collection(col.colName);
        if (fp && typeof fp.documentId === "function") {
          query = query.orderBy(fp.documentId());
        } else {
          query = query.orderBy("__name__");
        }
        query = query.limit(page);
        if (lastDoc) {
          query = query.startAfter(lastDoc);
        }

        const snap = await query.get();
        if (!snap || !snap.docs || snap.docs.length === 0) break;

        for (const doc of snap.docs) {
          const data = typeof doc.data === "function" ? doc.data() : doc.data;
          const plan =
            col.colName === "consultationRequests"
              ? planConsultationLinkRevoke(data)
              : planPartnerTokenRevoke(data, nowFn());
          if (!plan.skip) {
            remainingCount++;
          }
        }

        if (snap.docs.length < page) break;
        lastDoc = snap.docs[snap.docs.length - 1];
      }
    }
    summary.remainingAfter = remainingCount;
  }

  return summary;
}
