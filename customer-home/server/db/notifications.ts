import { Timestamp, FieldValue } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { normalizeRole } from "../_core/roles.js";
import { maskDisplayName } from "./leadCrypto.js";
import { OPERATOR_NOTIFICATIONS } from "../../shared/collections.js";

export interface OperatorNotificationDoc {
  id: string;
  type: "lead_new" | "sla_alert" | "lead_claim" | "system";
  title: string;
  message: string;
  recipientId?: string | null;
  targetRoles?: string[];
  branchId?: string | null;
  readBy: string[];
  consultationId?: string | null;
  createdAt: Date;
  updatedAt?: Date;
}

export async function createNotification(input: {
  type: "lead_new" | "sla_alert" | "lead_claim" | "system";
  title: string;
  message: string;
  recipientId?: string | null;
  targetRoles?: string[];
  branchId?: string | null;
  consultationId?: string | null;
}): Promise<string> {
  const ref = firestore.collection(OPERATOR_NOTIFICATIONS).doc();
  const now = new Date();
  await ref.set({
    type: input.type,
    title: input.title,
    message: input.message,
    recipientId: input.recipientId ?? null,
    targetRoles: input.targetRoles ?? ["agent", "manager", "branch_manager", "president", "super_admin"],
    branchId: input.branchId ?? null,
    readBy: [],
    consultationId: input.consultationId ?? null,
    createdAt: Timestamp.fromDate(now),
    updatedAt: Timestamp.fromDate(now),
  });
  return ref.id;
}

function toNotificationDoc(doc: any): OperatorNotificationDoc {
  const data = typeof doc.data === "function" ? doc.data() : doc;
  return {
    id: doc.id,
    type: data.type || "system",
    title: data.title || "",
    message: data.message || "",
    recipientId: data.recipientId ?? null,
    targetRoles: data.targetRoles || [],
    branchId: data.branchId ?? null,
    readBy: Array.isArray(data.readBy) ? data.readBy : [],
    consultationId: data.consultationId ?? null,
    createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : (data.createdAt instanceof Date ? data.createdAt : new Date(data.createdAt || Date.now())),
    updatedAt: data.updatedAt?.toDate ? data.updatedAt.toDate() : (data.updatedAt instanceof Date ? data.updatedAt : undefined),
  };
}

export const NOTIFICATION_LIMITS = {
  SUPER: 50,
  PERSONAL: 30,
  BROADCAST: 30,
} as const;

export async function listNotificationsForOperator(actor: {
  openId: string;
  role: string;
  branchId?: string | null;
}): Promise<OperatorNotificationDoc[]> {
  const normalizedActorRole = normalizeRole(actor.role);
  const isSuper = ["president", "super_admin"].includes(normalizedActorRole);

  if (isSuper) {
    const snap = await firestore
      .collection("operatorNotifications")
      .orderBy("createdAt", "desc")
      .limit(NOTIFICATION_LIMITS.SUPER)
      .get();
    return snap.docs.map(toNotificationDoc);
  }

  // ponytail: 개인 30 + 방송 30
  const [personalSnap, broadcastSnap] = await Promise.all([
    firestore
      .collection("operatorNotifications")
      .where("recipientId", "==", actor.openId)
      .orderBy("createdAt", "desc")
      .limit(NOTIFICATION_LIMITS.PERSONAL)
      .get(),
    firestore
      .collection("operatorNotifications")
      .where("recipientId", "==", null)
      .orderBy("createdAt", "desc")
      .limit(NOTIFICATION_LIMITS.BROADCAST)
      .get(),
  ]);

  const personalDocs = personalSnap.docs.map(toNotificationDoc);
  const broadcastDocs: OperatorNotificationDoc[] = [];

  for (const doc of broadcastSnap.docs) {
    const data = doc.data();
    if (data.recipientId != null) {
      continue;
    }
    if (data.branchId && (!actor.branchId || data.branchId !== actor.branchId)) {
      continue;
    }
    const isTargetRole =
      Array.isArray(data.targetRoles) &&
      data.targetRoles.some((r: string) => normalizeRole(r) === normalizedActorRole);
    const isUnassignedBroadcast = !data.targetRoles || data.targetRoles.length === 0;
    if (isTargetRole || isUnassignedBroadcast) {
      broadcastDocs.push(toNotificationDoc(doc));
    }
  }

  const combined = [...personalDocs, ...broadcastDocs];
  combined.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  return combined.slice(0, 30);
}

export async function markNotificationRead(id: string, operatorId: string): Promise<void> {
  const ref = firestore.collection(OPERATOR_NOTIFICATIONS).doc(id);
  await ref.update({
    readBy: FieldValue.arrayUnion(operatorId),
    updatedAt: Timestamp.fromDate(new Date()),
  });
}

export async function markAllNotificationsRead(actor: {
  openId: string;
  role: string;
  branchId?: string | null;
}): Promise<number> {
  const notifications = await listNotificationsForOperator(actor);
  const unread = notifications.filter((n) => !n.readBy.includes(actor.openId));
  const batch = firestore.batch();

  for (const item of unread) {
    const ref = firestore.collection(OPERATOR_NOTIFICATIONS).doc(item.id);
    batch.update(ref, {
      readBy: FieldValue.arrayUnion(actor.openId),
      updatedAt: Timestamp.fromDate(new Date()),
    });
  }

  await batch.commit();
  return unread.length;
}

export async function createSlaAlertNotification(
  consultationId: string,
  customerName: string,
  branchId?: string | null
): Promise<string> {
  return createNotification({
    type: "sla_alert",
    title: "SLA 긴급 경보 (4시간 초과)",
    message: `${maskDisplayName(customerName)} 고객님의 상담 요청이 4시간 동안 응대되지 않았습니다. 즉시 확인 바랍니다.`,
    targetRoles: ["manager", "branch_manager", "president", "super_admin"],
    branchId: branchId ?? null,
    consultationId,
  });
}
