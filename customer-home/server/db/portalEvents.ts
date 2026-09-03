import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";

export type PortalEventType = "view_portal" | "view_quote" | "view_appointment" | "quote_accepted";

export interface PortalEvent {
  id: string;
  consultationId: string;
  type: PortalEventType;
  body: string;
  actorIp?: string;
  createdAt: Date;
}

export async function recordPortalEvent(
  consultationId: string,
  eventType: PortalEventType,
  actorIp?: string
): Promise<void> {
  const bodyMap: Record<PortalEventType, string> = {
    view_portal: "고객이 모바일 고객 포털을 열람했습니다.",
    view_quote: "고객이 전자 견적서를 상세 열람했습니다.",
    view_appointment: "고객이 방문/설치 일정을 확인했습니다.",
    quote_accepted: "고객이 견적을 확인하고 진행을 승인(수락)했습니다.",
  };

  try {
    await firestore.collection("consultationActivities").add({
      consultationId: String(consultationId),
      type: `portal_${eventType}`,
      channel: "customer_portal",
      actorId: "customer",
      body: bodyMap[eventType] || "포털 활동이 기록되었습니다.",
      createdAt: Timestamp.fromDate(new Date()),
      metadataJson: { actorIp: actorIp || null, eventType },
    });
  } catch {
    // best-effort logging
  }
}

export async function getPortalEvents(consultationId: string): Promise<PortalEvent[]> {
  try {
    const snap = await firestore
      .collection("consultationActivities")
      .where("consultationId", "==", String(consultationId))
      .where("channel", "==", "customer_portal")
      .orderBy("createdAt", "desc")
      .limit(50)
      .get();

    return snap.docs.map((d) => {
      const data = d.data();
      const rawDate = data.createdAt;
      const createdAt = rawDate?.toDate ? rawDate.toDate() : rawDate ? new Date(rawDate) : new Date();
      return {
        id: d.id,
        consultationId: data.consultationId,
        type: (data.metadataJson?.eventType as PortalEventType) || "view_portal",
        body: data.body || "",
        actorIp: data.metadataJson?.actorIp,
        createdAt,
      };
    });
  } catch {
    return [];
  }
}
