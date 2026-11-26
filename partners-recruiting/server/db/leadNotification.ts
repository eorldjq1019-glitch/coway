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
  reapplyKey?: string;
  rental?: boolean;
}): Promise<{ created: boolean }> {
  const isReapply = Boolean(input.reapplyKey);
  const id = isReapply ? `lead_reapply_${input.consultationId}_${input.reapplyKey}` : `lead_new_${input.consultationId}`;
  const now = new Date();
  try {
    await firestore.collection(OPERATOR_NOTIFICATIONS).doc(id).create(toFirestoreDoc({
      type: isReapply ? "lead_reapply" : "lead_new",
      title: input.rental ? "새 렌탈 상담" : isReapply ? "세컨드잡 재지원" : "새 세컨드잡 지원",
      message: input.rental ? `${maskDisplayName(input.name)}님이 정수기 렌탈 상담을 신청했습니다.` : isReapply ? `${maskDisplayName(input.name)}님이 다시 지원했습니다.` : `${maskDisplayName(input.name)}님이 세컨드잡에 지원했습니다.`,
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
