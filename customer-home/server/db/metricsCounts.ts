import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { captureServerError } from "../_core/monitoring.js";
import { startOfDayKst } from "../../shared/kst.js";
import type { BranchScope } from "../../shared/branchScope.js";

const IN_PROGRESS_STAGES = ["consulting", "installation_review"] as const;

export async function fetchLiveMetricsCounts(
  scope: BranchScope,
  now: Date = new Date()
): Promise<{ totalToday: number | null; inProgress: number | null; countIncludesHidden: boolean }> {
  let totalToday: number | null = null;
  let inProgress: number | null = null;

  try {
    const s = Timestamp.fromDate(startOfDayKst(now));
    const e = Timestamp.fromDate(new Date(startOfDayKst(now).getTime() + 24 * 3600 * 1000 - 1));
    if (scope.kind === "only") {
      if (scope.ids.length === 0) {
        totalToday = 0;
      } else {
        const chunks: string[][] = [];
        for (let i = 0; i < scope.ids.length; i += 10) chunks.push(scope.ids.slice(i, i + 10));
        const snaps = await Promise.all(
          chunks.map((chunk) =>
            firestore.collection("consultationRequests").where("branchId", "in", chunk).where("createdAt", ">=", s).where("createdAt", "<=", e).orderBy("createdAt", "desc").count().get()
          )
        );
        totalToday = snaps.reduce((acc, snap) => acc + (snap.data().count || 0), 0);
      }
    } else {
      const snap = await firestore.collection("consultationRequests").where("createdAt", ">=", s).where("createdAt", "<=", e).orderBy("createdAt", "desc").count().get();
      totalToday = snap.data().count || 0;
    }
  } catch (err) {
    captureServerError(err, { stage: "metricsCounts", metric: "totalToday" });
  }

  try {
    if (scope.kind === "only") {
      if (scope.ids.length === 0) {
        inProgress = 0;
      } else {
        const chunks: string[][] = [];
        for (let i = 0; i < scope.ids.length; i += 10) chunks.push(scope.ids.slice(i, i + 10));
        let sum = 0;
        for (const stage of IN_PROGRESS_STAGES) {
          const snaps = await Promise.all(
            chunks.map((chunk) =>
              firestore.collection("consultationRequests").where("branchId", "in", chunk).where("leadStage", "==", stage).count().get()
            )
          );
          sum += snaps.reduce((acc, snap) => acc + (snap.data().count || 0), 0);
        }
        inProgress = sum;
      }
    } else {
      const snap = await firestore.collection("consultationRequests").where("leadStage", "in", [...IN_PROGRESS_STAGES]).count().get();
      inProgress = snap.data().count || 0;
    }
  } catch (err) {
    captureServerError(err, { stage: "metricsCounts", metric: "inProgress" });
  }

  const countIncludesHidden = totalToday !== null || inProgress !== null;
  return { totalToday, inProgress, countIncludesHidden };
}
