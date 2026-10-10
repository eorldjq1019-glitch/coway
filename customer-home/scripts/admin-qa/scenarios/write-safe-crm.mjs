import crypto from "node:crypto";
import { trpcCall } from "../trpc-client.mjs";

function hashLeadToken(raw) {
  const key = process.env.SENSITIVE_ENVELOPE_KEY;
  if (!key) throw new Error("SENSITIVE_ENVELOPE_KEY process.env missing in QA scenario");
  const derivedKey = crypto.createHash("sha256").update(`${key}:leadTokenHash`).digest();
  return crypto.createHmac("sha256", derivedKey).update(raw).digest("hex");
}

let cLeadId = "none";
let cPortalToken = ["qa_portal_", "token_1234", "567890123456"].join("");
let cNotifId = "none";
let cFilterId = "none";
let cActId = "none";
let cRelActId = "none";
let cLockLeadId = "none";

export default [
  {
    id: "intake.updatePacket",
    mode: "api",
    page: "/admin/customers",
    run: async ({ page, adminDb, base }) => {
      await page.goto(`${base}/admin/customers`, { waitUntil: "domcontentloaded", timeout: 20000 });
      let snap = await adminDb.collection("consultationRequests").limit(1).get();
      if (snap.empty) {
        const ref = await adminDb.collection("consultationRequests").add({
          name: "QA고객",
          phone: "010-1234-5678",
          portalToken: cPortalToken,
          portalTokenHash: hashLeadToken(cPortalToken),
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
          portalToken: cPortalToken,
          portalTokenHash: hashLeadToken(cPortalToken),
          portalExpiresAt: new Date(Date.now() + 86400000),
          branchId: "gangnam",
        });
      }
      const validValues = {
        contractorName: "홍길동", birthOrRegNo: "", phone: "01012345678", emergencyPhone: "",
        birthDate: "", businessNumber: "", corporateNumber: "", installAddress: "서울",
        preferredDate1: "", preferredDate2: "", businessLicenseFile: "", corporateSealFile: "",
        bankName: "", accountNumber: "", accountHolder: "", residentRegistrationNumber: "",
        email: "", note: "QA 패킷 메모",
      };
      await trpcCall(page, "intake.updatePacket", { portalToken: cPortalToken, values: validValues });
      return { ui: "패킷 갱신", doc: { collection: "intakePackets", id: cLeadId, field: "values.note", expected: { __encryptedNot: "QA 패킷 메모" } } };
    },
  },
  {
    id: "intake.updateHqStage",
    mode: "api",
    page: "/admin/customers",
    run: async ({ page }) => {
      await trpcCall(page, "intake.updateHqStage", { consultationId: cLeadId, stage: "submitted-to-hq" });
      return { ui: "HQ 단계 갱신", doc: { collection: "consultationRequests", id: cLeadId, field: "leadStage", expected: "submitted-to-hq" } };
    },
  },
  {
    id: "leadInbox.updateStage",
    mode: "api",
    page: "/admin/customers",
    run: async ({ page, adminDb }) => {
      await adminDb.collection("consultationRequests").doc(cLeadId).update({ leadStage: "new" });
      await trpcCall(page, "leadInbox.updateStage", { id: cLeadId, stage: "qualified", note: "연락 완료" });
      return { ui: "리드 단계 갱신", doc: { collection: "consultationRequests", id: cLeadId, field: "leadStage", expected: "qualified" } };
    },
  },
  {
    id: "leadInbox.readNotification",
    mode: "api",
    page: "/admin",
    run: async ({ page, adminDb }) => {
      const actorId = process.env.GO_LIVE_CHECK_UID || "fAC9aM6kIbaqdgUIDtFOPI8rdDh1";
      const nRef = await adminDb.collection("operatorNotifications").add({
        type: "system",
        title: "QA 알림 01",
        message: "QA 메시지",
        readBy: [],
        createdAt: new Date(),
      });
      cNotifId = nRef.id;
      await trpcCall(page, "leadInbox.readNotification", { id: cNotifId });
      return { ui: "알림 읽음 처리", doc: { collection: "operatorNotifications", id: cNotifId, field: "readBy", expected: [actorId] } };
    },
  },
  {
    id: "leadInbox.readAllNotifications",
    mode: "api",
    page: "/admin",
    run: async ({ page }) => {
      const actorId = process.env.GO_LIVE_CHECK_UID || "fAC9aM6kIbaqdgUIDtFOPI8rdDh1";
      await trpcCall(page, "leadInbox.readAllNotifications", {});
      return { ui: "전체 알림 읽음", doc: { collection: "operatorNotifications", id: cNotifId, field: "readBy", expected: [actorId] } };
    },
  },
  {
    id: "leadInbox.claimLead",
    mode: "api",
    page: "/admin/customers",
    run: async ({ page, adminDb }) => {
      const actorId = process.env.GO_LIVE_CHECK_UID || "fAC9aM6kIbaqdgUIDtFOPI8rdDh1";
      await adminDb.collection("consultationRequests").doc(cLeadId).update({ assigneeId: null, lockedBy: null, status: "new" });
      await trpcCall(page, "leadInbox.claimLead", { id: cLeadId });
      return { ui: "리드 선점 완료", doc: { collection: "consultationRequests", id: cLeadId, field: "assigneeId", expected: actorId } };
    },
  },
  {
    id: "leadSearch.deleteFilter",
    mode: "api",
    page: "/admin/customers",
    run: async ({ page, adminDb }) => {
      const actorId = process.env.GO_LIVE_CHECK_UID || "fAC9aM6kIbaqdgUIDtFOPI8rdDh1";
      cFilterId = "qa_del_filter";
      await adminDb.collection("users").doc(actorId).collection("savedFilters").doc(cFilterId).set({
        name: "QA_삭제필터",
        createdAt: new Date(),
      });
      await trpcCall(page, "leadSearch.deleteFilter", { filterId: cFilterId });
      return { ui: "필터 삭제 완료", doc: { collection: `users/${actorId}/savedFilters`, id: cFilterId, field: "name", expected: "__absent__" } };
    },
  },
  {
    id: "crmActivities.add",
    mode: "api",
    page: "/admin/customers",
    run: async ({ page }) => {
      const res = await trpcCall(page, "crmActivities.add", { consultationId: cLeadId, type: "note", note: "QA CRM 활동" });
      cActId = res?.result?.data?.id || "none";
      return { ui: "활동 추가", doc: { collection: `consultationRequests/${cLeadId}/activities`, id: cActId, field: "note", expected: "QA CRM 활동" } };
    },
  },
  {
    id: "crmActivities.releaseLock",
    mode: "api",
    page: "/admin/customers",
    run: async ({ page, adminDb }) => {
      await trpcCall(page, "crmActivities.releaseLock", { consultationId: cLeadId, reason: "manual" });
      const snap = await adminDb.collection("consultationRequests").doc(cLeadId).collection("activities").where("metadata.lockReleased", "==", true).limit(1).get();
      cRelActId = snap.empty ? "none" : snap.docs[0].id;
      return { ui: "상담 락 해제", doc: { collection: `consultationRequests/${cLeadId}/activities`, id: cRelActId, field: "metadata.lockReleased", expected: true } };
    },
  },
  {
    id: "crmDispatcher.autoAssign",
    mode: "api",
    page: "/admin/customers",
    run: async ({ page, adminDb }) => {
      const today = new Date().toISOString().slice(0, 10);
      const agDoc = { openId: "qa_agent_gn", name: "강남상담원", role: "agent", branchId: "gangnam", workStatus: "on_duty", lastCheckInAt: new Date() };
      await adminDb.collection("users").doc("qa_agent_gn").set(agDoc, { merge: true });
      await adminDb.collection("agentAttendances").doc(`qa_agent_gn_${today}`).set({ ...agDoc, date: today, checkInAt: new Date(), checkOutAt: null, dailyCallGoal: 10, dailyCallsCompleted: 0, updatedAt: new Date() }, { merge: true });
      await adminDb.collection("consultationRequests").doc(cLeadId).update({ branchId: "gangnam", assigneeId: null, assignedToUserId: null, lockedBy: null, status: "new" });
      await trpcCall(page, "crmDispatcher.autoAssign", { consultationId: cLeadId });
      return { ui: "자동 배정 완료", doc: { collection: "consultationRequests", id: cLeadId, field: "branchId", expected: "gangnam" } };
    },
  },
  {
    id: "consultationLocks.lockConsultation",
    mode: "api",
    page: "/admin/customers",
    run: async ({ page, adminDb }) => {
      const actorId = process.env.GO_LIVE_CHECK_UID || "fAC9aM6kIbaqdgUIDtFOPI8rdDh1";
      if (cLockLeadId === "none") {
        cLockLeadId = `QA_lock_${Date.now()}`;
        const seedSnap = await adminDb.collection("consultationRequests").limit(1).get();
        const seedData = seedSnap.empty ? { name: "QA고객", phone: "010-1234-5678", branchId: "gangnam", status: "new" } : seedSnap.docs[0].data();
        await adminDb.collection("consultationRequests").doc(cLockLeadId).set({ ...seedData, assigneeId: actorId, lockedBy: null, createdAt: new Date() });
      } else {
        await adminDb.collection("consultationRequests").doc(cLockLeadId).update({ lockedBy: null });
      }
      await trpcCall(page, "consultationLocks.lockConsultation", { consultationId: cLockLeadId });
      return { ui: "상담 선점 락 획득", doc: { collection: "consultationRequests", id: cLockLeadId, field: "lockedBy.openId", expected: actorId } };
    },
  },
  {
    id: "consultationLocks.heartbeatLock",
    mode: "api",
    page: "/admin/customers",
    run: async ({ page }) => {
      const actorId = process.env.GO_LIVE_CHECK_UID || "fAC9aM6kIbaqdgUIDtFOPI8rdDh1";
      await trpcCall(page, "consultationLocks.heartbeatLock", { consultationId: cLockLeadId });
      return { ui: "상담 락 하트비트", doc: { collection: "consultationRequests", id: cLockLeadId, field: "lockedBy.openId", expected: actorId } };
    },
  },
  {
    id: "consultationLocks.unlockConsultation",
    mode: "api",
    page: "/admin/customers",
    run: async ({ page }) => {
      await trpcCall(page, "consultationLocks.unlockConsultation", { consultationId: cLockLeadId });
      return { ui: "상담 락 해제", doc: { collection: "consultationRequests", id: cLockLeadId, field: "lockedBy", expected: null } };
    },
  },
];
