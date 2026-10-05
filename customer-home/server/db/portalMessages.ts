import { firestore } from "../_core/firestore.js";
import { Timestamp } from "firebase-admin/firestore";
import { createOperatorNotification } from "../db.js";
import { captureServerError } from "../_core/monitoring.js";
import { maskDisplayName } from "./leadCrypto.js";

export interface PortalMessage {
  id: string;
  consultationId: string;
  sender: "customer" | "agent";
  senderName: string;
  text: string;
  read: boolean;
  createdAt: Date;
}

function parseDate(val: any): Date {
  if (!val) return new Date();
  if (val instanceof Date) return val;
  if (typeof val.toDate === "function") return val.toDate();
  return new Date(val);
}

export async function sendPortalMessage(
  consultationId: string,
  input: {
    sender: "customer" | "agent";
    senderName: string;
    text: string;
  }
): Promise<PortalMessage> {
  const trimmed = input.text.trim();
  if (!trimmed) {
    throw new Error("메시지 내용을 입력하세요.");
  }
  if (trimmed.length > 1000) {
    throw new Error("메시지는 최대 1,000자까지 작성할 수 있습니다.");
  }

  const leadRef = firestore.collection("consultationRequests").doc(consultationId);
  const leadSnap = await leadRef.get();
  if (!leadSnap.exists) {
    throw new Error("상담 요청을 찾을 수 없습니다.");
  }

  const leadData = leadSnap.data() || {};
  const msgCollection = leadRef.collection("messages");

  const newDoc = await msgCollection.add({
    consultationId,
    sender: input.sender,
    senderName: input.senderName,
    text: trimmed,
    read: false,
    createdAt: Timestamp.now(),
  });

  // 고객이 질문을 남긴 경우 담당 상담원(또는 운영자)에게 M1 알림 발송
  if (input.sender === "customer") {
    const assigneeId = leadData.assigneeId || "admin";
    await createOperatorNotification({
      recipientId: assigneeId,
      type: "new_consultation",
      title: `[포털 질문] ${maskDisplayName(leadData.customerName || "고객")}님의 새 문의`,
      message: trimmed.slice(0, 80),
      entityType: "consultation",
      entityId: consultationId,
    }).catch((e) => {
      captureServerError(e, { stage: "portalMessages.notifyOperator" });
    });
  }

  return {
    id: newDoc.id,
    consultationId,
    sender: input.sender,
    senderName: input.senderName,
    text: trimmed,
    read: false,
    createdAt: new Date(),
  };
}

export async function listPortalMessages(consultationId: string): Promise<PortalMessage[]> {
  const msgCollection = firestore
    .collection("consultationRequests")
    .doc(consultationId)
    .collection("messages");

  const snap = await msgCollection.orderBy("createdAt", "asc").get();
  return snap.docs.map((doc) => {
    const d = doc.data();
    return {
      id: doc.id,
      consultationId,
      sender: d.sender,
      senderName: d.senderName || "",
      text: d.text || "",
      read: Boolean(d.read),
      createdAt: parseDate(d.createdAt),
    };
  });
}

export async function markPortalMessagesAsRead(
  consultationId: string,
  reader: "customer" | "agent"
): Promise<{ markedCount: number }> {
  const oppositeSender = reader === "customer" ? "agent" : "customer";
  const msgCollection = firestore
    .collection("consultationRequests")
    .doc(consultationId)
    .collection("messages");

  const snap = await msgCollection
    .where("sender", "==", oppositeSender)
    .where("read", "==", false)
    .get();

  if (snap.empty) return { markedCount: 0 };

  const batch = firestore.batch();
  snap.docs.forEach((doc) => {
    batch.update(doc.ref, { read: true, readAt: Timestamp.now() });
  });
  await batch.commit();

  return { markedCount: snap.size };
}
