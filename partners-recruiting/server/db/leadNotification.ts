import { firestore } from "../_core/firestore.js";
import { toFirestoreDoc } from "./core.js";
import { OPERATOR_NOTIFICATIONS, ADMIN_PARTNER_LEADS_PATH } from "../../shared/collections.js";

export const LEAD_NOTIFICATION_ROLES = ["agent", "manager", "branch_manager", "president", "super_admin"] as const;

export function maskDisplayName(name: string): string {
  if (!name) return name;
  return name.length <= 1 ? name : `${name[0]}${"*".repeat(name.length - 1)}`;
}

export async function createLeadNewNotification(input: {
  consultationId: string;
  name: string;
  branchId?: string | null;
}): Promise<{ created: boolean }> {
  const id = `lead_new_${input.consultationId}`;
  const now = new Date();
  try {
    await firestore.collection(OPERATOR_NOTIFICATIONS).doc(id).create(toFirestoreDoc({
      type: "lead_new",
      title: "새 공식대리점 상담 신청",
      message: `${maskDisplayName(input.name)}님이 상담을 신청했습니다.`,
      recipientId: null,
      targetRoles: [...LEAD_NOTIFICATION_ROLES],
      branchId: input.branchId ?? null,
      readBy: [],
      consultationId: input.consultationId,
      actionUrl: ADMIN_PARTNER_LEADS_PATH,
      createdAt: now,
      updatedAt: now,
    }));
    return { created: true };
  } catch (err: any) {
    const alreadyExists = err?.code === 6 || (typeof err?.message === "string" && /already exists|ALREADY_EXISTS/i.test(err.message));
    if (!alreadyExists) throw err;
    return { created: false };
  }
}
