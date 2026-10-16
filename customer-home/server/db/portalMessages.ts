import { firestore } from "../_core/firestore.js";
import { Timestamp } from "firebase-admin/firestore";
import { TRPCError } from "@trpc/server";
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
  return val instanceof Date ? val : typeof val.toDate === "function" ? val.toDate() : new Date(val);
}

function isAlreadyExists(err: any): boolean {
  return err?.code === 6 || err?.code === "ALREADY_EXISTS" || err?.code === "already-exists" || String(err?.message || "").toLowerCase().includes("already exists");
}

export async function sendPortalMessage(
  consultationId: string,
  input: {
    sender: "customer" | "agent";
    senderName: string;
    text: string;
  },
  clientMessageId?: string
): Promise<PortalMessage> {
  const trimmed = input.text.trim();
  if (!trimmed) throw new Error("메시지 내용을 입력하세요.");
  if (trimmed.length > 1000) throw new Error("메시지는 최대 1,000자까지 작성할 수 있습니다.");

  const leadRef = firestore.collection("consultationRequests").doc(consultationId);
  const leadSnap = await leadRef.get();
  if (!leadSnap.exists) throw new Error("상담 요청을 찾을 수 없습니다.");

  const leadData = leadSnap.data() || {};
  const msgCollection = leadRef.collection("messages");

  const notifyCustomerQuestion = async (docRefToUpdate?: any) => {
    if (input.sender !== "customer") return;
    const assigneeId = leadData.assigneeId || "admin";
    let notificationOk = false;
    try {
      if (clientMessageId) {
        const notifDocId = `msg_${consultationId}_${clientMessageId}`;
        try {
          await firestore.collection("operatorNotifications").doc(notifDocId).create({
            recipientId: assigneeId,
            type: "new_consultation",
            title: `[포털 질문] ${maskDisplayName(leadData.customerName || "고객")}님의 새 문의`,
            message: trimmed.slice(0, 80),
            entityType: "consultation",
            entityId: consultationId,
            readAt: null,
            createdAt: Timestamp.now(),
          });
          notificationOk = true;
        } catch (err: any) {
          if (isAlreadyExists(err)) notificationOk = true;
          else captureServerError(err, { stage: "portalMessages.notifyOperator" });
        }
      } else {
        await createOperatorNotification({
          recipientId: assigneeId,
          type: "new_consultation",
          title: `[포털 질문] ${maskDisplayName(leadData.customerName || "고객")}님의 새 문의`,
          message: trimmed.slice(0, 80),
          entityType: "consultation",
          entityId: consultationId,
        });
        notificationOk = true;
      }
      if (notificationOk && docRefToUpdate?.update) {
        try {
          await docRefToUpdate.update({ notifiedAt: Timestamp.now() });
        } catch (updateErr) {
          captureServerError(updateErr, { stage: "portalMessages.updateNotifiedAt" });
        }
      }
    } catch (e) {
      captureServerError(e, { stage: "portalMessages.notifyOperator" });
    }
  };

  if (clientMessageId) {
    const docRef = msgCollection.doc(clientMessageId);
    try {
      await docRef.create({
        consultationId,
        sender: input.sender,
        senderName: input.senderName,
        text: trimmed,
        read: false,
        createdAt: Timestamp.now(),
        notifiedAt: null,
      });
      await notifyCustomerQuestion(docRef);
      return { id: clientMessageId, consultationId, sender: input.sender, senderName: input.senderName, text: trimmed, read: false, createdAt: new Date() };
    } catch (err: any) {
      if (!isAlreadyExists(err)) throw err;

      const existingSnap = await docRef.get();
      const existingData = (existingSnap.exists ? existingSnap.data() : null) || {};
      const isMatch = existingData.consultationId === consultationId && existingData.sender === input.sender && existingData.senderName === input.senderName && existingData.text === trimmed;

      if (!isMatch) {
        throw new TRPCError({ code: "CONFLICT", message: "동일한 메시지 ID로 다른 내용의 메시지가 이미 전송되었습니다." });
      }

      if (input.sender === "customer" && !existingData.notifiedAt) {
        await notifyCustomerQuestion(docRef);
      }

      return {
        id: clientMessageId,
        consultationId,
        sender: existingData.sender,
        senderName: existingData.senderName || "",
        text: existingData.text || "",
        read: Boolean(existingData.read),
        createdAt: parseDate(existingData.createdAt),
      };
    }
  }

  const newDoc = await msgCollection.add({
    consultationId,
    sender: input.sender,
    senderName: input.senderName,
    text: trimmed,
    read: false,
    createdAt: Timestamp.now(),
  });

  await notifyCustomerQuestion();

  return { id: newDoc.id, consultationId, sender: input.sender, senderName: input.senderName, text: trimmed, read: false, createdAt: new Date() };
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
