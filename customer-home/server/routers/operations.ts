import { developerProcedure, router } from "../_core/trpc.js";
import { firestore } from "../_core/firestore.js";
import { monthKeyKst } from "../../shared/kst.js";
import { TRPCError } from "@trpc/server";

export interface ScaleAlertHistoryItem {
  id: string;
  month: string;
  key: string;
  sentAt: string;
  count: number;
}

export async function listRecentScaleAlerts(limitMonths: number = 6): Promise<ScaleAlertHistoryItem[]> {
  const snap = await firestore.collection("scaleAlerts").limit(50).get();
  if (!snap || snap.empty) return [];

  const now = new Date();
  const allowedMonths = new Set<string>();
  for (let i = 0; i < limitMonths; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    allowedMonths.add(monthKeyKst(d));
  }

  const items: ScaleAlertHistoryItem[] = [];
  for (const doc of snap.docs) {
    const data = doc.data();
    const month = String(data.month || doc.id);
    if (!allowedMonths.has(month)) continue;

    const errorCount = typeof data.errorCount === "number" ? data.errorCount : 0;
    const visitorCount = typeof data.visitorCount === "number" ? data.visitorCount : 0;
    const alertsSent = (data.alertsSent && typeof data.alertsSent === "object") ? data.alertsSent : {};

    for (const [key, sentAtVal] of Object.entries(alertsSent)) {
      let sentAtStr = "";
      if (typeof sentAtVal === "string") {
        sentAtStr = sentAtVal;
      } else if (sentAtVal && typeof (sentAtVal as any).toDate === "function") {
        sentAtStr = (sentAtVal as any).toDate().toISOString();
      }
      const isVisitor = key.includes("visitor");
      items.push({
        id: `${month}-${key}`,
        month,
        key,
        sentAt: sentAtStr,
        count: isVisitor ? visitorCount : errorCount,
      });
    }
  }

  items.sort((a, b) => new Date(b.sentAt || b.month).getTime() - new Date(a.sentAt || a.month).getTime());
  return items;
}

export const operationsRouter = router({
  scaleAlerts: router({
    list: developerProcedure.query(async (): Promise<ScaleAlertHistoryItem[]> => {
      try {
        return await listRecentScaleAlerts(6);
      } catch (err: any) {
        if (err instanceof TRPCError) throw err;
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to fetch scale alerts",
          cause: err,
        });
      }
    }),
  }),
});
