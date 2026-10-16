import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { captureServerError } from "../_core/monitoring.js";

export interface ScaleAlertNotificationPayload {
  recipientId: string;
  type: string;
  title: string;
  message: string;
  entityType?: string | null;
  entityId?: string | null;
}

export async function claimScaleAlert(
  monthKey: string,
  thresholdKey: string,
  notif: ScaleAlertNotificationPayload
): Promise<boolean> {
  if (!firestore?.runTransaction) {
    throw new Error("runTransaction is required to claim scale alert");
  }

  const alertRef = firestore.collection("scaleAlerts").doc(monthKey);
  const notifId = `scale_${monthKey}_${thresholdKey}`;
  const notifRef = firestore.collection("operatorNotifications").doc(notifId);

  try {
    return await firestore.runTransaction(async (tx) => {
      const snap = await tx.get(alertRef);
      const data = snap?.exists ? snap.data() : null;
      const alertsSent = data?.alertsSent;
      if (alertsSent && alertsSent[thresholdKey]) {
        return false;
      }

      const now = new Date();
      const nowIso = now.toISOString();

      tx.set(
        alertRef,
        { alertsSent: { [thresholdKey]: nowIso } },
        { merge: true }
      );

      tx.create(notifRef, {
        recipientId: notif.recipientId,
        type: notif.type,
        title: notif.title,
        message: notif.message,
        entityType: notif.entityType ?? null,
        entityId: notif.entityId ?? null,
        readAt: null,
        createdAt: Timestamp.fromDate(now),
      });

      return true;
    });
  } catch (err: any) {
    if (err?.code === 6 || err?.code === "already-exists" || String(err).includes("ALREADY_EXISTS")) {
      return false;
    }
    captureServerError(err, { stage: "claimScaleAlert", monthKey, thresholdKey });
    return false;
  }
}
