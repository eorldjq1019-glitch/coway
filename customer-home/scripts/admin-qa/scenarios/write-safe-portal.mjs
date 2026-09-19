import { trpcCall } from "../trpc-client.mjs";

let cLeadId = "none";
let cToken = "qa_portal_token_9876543210987654";
let cNewToken = "qa_new_token_9876543210987654321";
let cMsgId = "none";
let cAgentMsgId = "none";

export default [
  {
    id: "consultationPortal.recordEvent",
    mode: "api",
    page: "/admin/customers",
    run: async ({ page, adminDb, base }) => {
      await page.goto(`${base}/admin/customers`, { waitUntil: "domcontentloaded", timeout: 20000 });
      let snap = await adminDb.collection("consultationRequests").limit(1).get();
      if (snap.empty) {
        const ref = await adminDb.collection("consultationRequests").add({
          name: "QA포털고객",
          phone: "010-1111-2222",
          portalToken: cToken,
          portalExpiresAt: new Date(Date.now() + 86400000),
          status: "new",
          leadStage: "new",
          branchId: "gangnam",
          createdAt: new Date(),
        });
        cLeadId = ref.id;
      } else {
        cLeadId = snap.docs[0].id;
        await adminDb.collection("consultationRequests").doc(cLeadId).update({
          portalToken: cToken,
          portalExpiresAt: new Date(Date.now() + 86400000),
          status: "new",
          branchId: "gangnam",
        });
      }
      await trpcCall(page, "consultationPortal.recordEvent", { token: cToken, eventType: "view_portal" });
      const aSnap = await adminDb.collection("consultationActivities").where("consultationId", "==", cLeadId).where("type", "==", "portal_view_portal").limit(1).get();
      const docId = aSnap.empty ? "none" : aSnap.docs[0].id;
      return { ui: "포털 이벤트 기록", doc: { collection: "consultationActivities", id: docId, field: "type", expected: "portal_view_portal" } };
    },
  },
  {
    id: "consultationPortal.reschedule",
    mode: "api",
    page: "/admin/customers",
    run: async ({ page, adminDb }) => {
      await adminDb.collection("consultationRequests").doc(cLeadId).update({
        status: "new",
        portalToken: cToken,
        portalExpiresAt: new Date(Date.now() + 86400000),
      });
      const preferredAt = new Date(Date.now() + 86400000).toISOString();
      await trpcCall(page, "consultationPortal.reschedule", { token: cToken, preferredAt, timezone: "Asia/Seoul" });
      return { ui: "일정 변경 완료", doc: { collection: "consultationRequests", id: cLeadId, field: "status", expected: "scheduled" } };
    },
  },
  {
    id: "consultationPortal.requestCancel",
    mode: "api",
    page: "/admin/customers",
    run: async ({ page, adminDb }) => {
      await adminDb.collection("consultationRequests").doc(cLeadId).update({
        status: "scheduled",
        portalToken: cToken,
        portalExpiresAt: new Date(Date.now() + 86400000),
      });
      await trpcCall(page, "consultationPortal.requestCancel", { token: cToken, reason: "simple_change_of_mind" });
      return { ui: "취소 요청 완료", doc: { collection: "consultationRequests", id: cLeadId, field: "status", expected: "cancel_requested" } };
    },
  },
  {
    id: "consultationPortal.confirmReissue",
    mode: "api",
    page: "/admin/customers",
    run: async ({ page, adminDb }) => {
      await adminDb.collection("consultationRequests").doc(cLeadId).update({ newPortalToken: cNewToken, reissueRequestedAt: new Date() });
      await trpcCall(page, "consultationPortal.confirmReissue", { consultationId: cLeadId });
      return { ui: "재발급 확정", doc: { collection: "consultationRequests", id: cLeadId, field: "portalToken", expected: cNewToken } };
    },
  },
  {
    id: "portalMessages.send",
    mode: "api",
    page: "/admin/customers",
    run: async ({ page, adminDb }) => {
      await adminDb.collection("consultationRequests").doc(cLeadId).update({
        portalToken: cToken,
        portalExpiresAt: new Date(Date.now() + 86400000),
      });
      const res = await trpcCall(page, "portalMessages.send", { portalToken: cToken, text: "QA 고객 메시지" });
      cMsgId = res?.result?.data?.id || "none";
      return { ui: "메시지 발송", doc: { collection: `consultationRequests/${cLeadId}/messages`, id: cMsgId, field: "text", expected: "QA 고객 메시지" } };
    },
  },
  {
    id: "portalMessages.markRead",
    mode: "api",
    page: "/admin/customers",
    run: async ({ page, adminDb }) => {
      const agentMsgRef = await adminDb.collection("consultationRequests").doc(cLeadId).collection("messages").add({
        consultationId: cLeadId,
        sender: "agent",
        senderName: "상담원",
        text: "QA 상담원 안내",
        read: false,
        createdAt: new Date(),
      });
      await trpcCall(page, "portalMessages.markRead", { portalToken: cToken, reader: "customer" });
      return { ui: "메시지 읽음 처리", doc: { collection: `consultationRequests/${cLeadId}/messages`, id: agentMsgRef.id, field: "read", expected: true } };
    },
  },
  {
    id: "portalMessages.sendByConsultationId",
    mode: "api",
    page: "/admin/customers",
    run: async ({ page }) => {
      const res = await trpcCall(page, "portalMessages.sendByConsultationId", { consultationId: cLeadId, sender: "agent", text: "QA 상담원 메시지" });
      cAgentMsgId = res?.result?.data?.id || "none";
      return { ui: "상담원 메시지 발송", doc: { collection: `consultationRequests/${cLeadId}/messages`, id: cAgentMsgId, field: "text", expected: "QA 상담원 메시지" } };
    },
  },
  {
    id: "portalMessages.markReadByConsultationId",
    mode: "api",
    page: "/admin/customers",
    run: async ({ page }) => {
      await trpcCall(page, "portalMessages.markReadByConsultationId", { consultationId: cLeadId, reader: "agent" });
      return { ui: "상담원 메시지 읽음", doc: { collection: `consultationRequests/${cLeadId}/messages`, id: cMsgId, field: "read", expected: true } };
    },
  },
];
