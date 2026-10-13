import { FieldValue } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { captureServerError } from "../_core/monitoring.js";
import { hhmmKst } from "../../shared/kst.js";
import { getAutoAssignConfig, autoAssignLead } from "./autoAssign.js";
import { isWithinWorkHours } from "./workHours.js";

export async function assignPendingOffHours(): Promise<{ checked: number; assigned: number; skipped?: string }> {
  try {
    const config = await getAutoAssignConfig();
    if (!isWithinWorkHours(hhmmKst(), config.workStart, config.workEnd)) {
      return { checked: 0, assigned: 0, skipped: "outside_work_hours" };
    }

    const snap = await firestore.collection("consultationRequests").where("pendingAutoAssign", "==", true).limit(50).get();
    const docs = snap?.docs || [];
    let checked = 0;
    let assigned = 0;

    for (const doc of docs) {
      checked++;
      try {
        const data = doc.data() || {};
        const hasAssignee = Boolean(data.assignedToUserId || data.assigneeId);
        if (hasAssignee) {
          if (doc.ref && typeof doc.ref.update === "function") {
            await doc.ref.update({ pendingAutoAssign: FieldValue.delete() });
          } else {
            await firestore.collection("consultationRequests").doc(doc.id).update({ pendingAutoAssign: FieldValue.delete() });
          }
        } else {
          const assignParams = {
            consultationId: doc.id,
            customerName: "",
            branchId: data.branchId ?? null,
          };
          Object.defineProperty(assignParams, "notifyWhenNoAgent", { value: false, enumerable: false });
          const res = await autoAssignLead(assignParams);
          if (res?.assigned) {
            assigned++;
            if (doc.ref && typeof doc.ref.update === "function") {
              await doc.ref.update({ pendingAutoAssign: FieldValue.delete() });
            } else {
              await firestore.collection("consultationRequests").doc(doc.id).update({ pendingAutoAssign: FieldValue.delete() });
            }
          }
        }
      } catch (e) {
        captureServerError(e, { stage: "offHoursAssign.item", docId: doc.id });
      }
    }

    return { checked, assigned };
  } catch (e) {
    captureServerError(e, { stage: "offHoursAssign.main" });
    return { checked: 0, assigned: 0 };
  }
}
