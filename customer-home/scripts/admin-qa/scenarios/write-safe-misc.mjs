import { trpcCall } from "../trpc-client.mjs";

let cLeadId = "none";
let cToken = "qa_portal_token_1122334455667788";
let cEstId = "none";
let cShareToken = "none";
let cShareDocId = "none";
let cVoteId = "none";

export default [
  {
    id: "appointments.saveEstimate",
    mode: "api",
    page: "/admin/customers",
    run: async ({ page, adminDb, base }) => {
      await page.goto(`${base}/admin/customers`, { waitUntil: "domcontentloaded", timeout: 20000 });
      let snap = await adminDb.collection("consultationRequests").limit(1).get();
      if (snap.empty) {
        const ref = await adminDb.collection("consultationRequests").add({
          name: "QA고객",
          phone: "010-3333-4444",
          branchId: "gangnam",
          status: "new",
          createdAt: new Date(),
        });
        cLeadId = ref.id;
      } else {
        cLeadId = snap.docs[0].id;
      }
      const res = await trpcCall(page, "appointments.saveEstimate", {
        consultationId: cLeadId,
        planJson: { product: "아이콘 정수기" },
        monthlyTotal: 29900,
        notes: "QA 견적서",
      });
      cEstId = res?.result?.data?.estimateId || "none";
      return { ui: "견적서 저장", doc: { collection: `consultationRequests/${cLeadId}/estimates`, id: cEstId, field: "monthlyTotal", expected: 29900 } };
    },
  },
  {
    id: "appointments.submitSatisfaction",
    mode: "api",
    page: "/admin/customers",
    run: async ({ page, adminDb }) => {
      await adminDb.collection("consultationRequests").doc(cLeadId).update({
        portalToken: cToken,
        portalExpiresAt: new Date(Date.now() + 86400000),
      });
      await trpcCall(page, "appointments.submitSatisfaction", {
        portalToken: cToken,
        rating: 5,
        comment: "QA 만족도 평가 완료",
      });
      return { ui: "만족도 제출", doc: { collection: "satisfactionSurveys", id: cLeadId, field: "rating", expected: 5 } };
    },
  },
  {
    id: "attendance.setWorkStatus",
    mode: "api",
    page: "/admin",
    run: async ({ page, adminDb }) => {
      const actorId = process.env.GO_LIVE_CHECK_UID || "fAC9aM6kIbaqdgUIDtFOPI8rdDh1";
      await adminDb.collection("users").doc(actorId).set({ branchId: "gangnam" }, { merge: true });
      const res = await trpcCall(page, "attendance.setWorkStatus", { workStatus: "on_duty" });
      const rec = res?.result?.data?.record;
      const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Seoul" });
      const recId = rec?.id || `${actorId}_${today}`;
      return { ui: "출근 상태 갱신", doc: { collection: "agentAttendances", id: recId, field: "workStatus", expected: "on_duty" } };
    },
  },
  {
    id: "consultationLocks.lockConsultation",
    mode: "api",
    page: "/admin/customers",
    run: async ({ page, adminDb }) => {
      const actorId = process.env.GO_LIVE_CHECK_UID || "fAC9aM6kIbaqdgUIDtFOPI8rdDh1";
      await adminDb.collection("consultationRequests").doc(cLeadId).update({ lockedBy: null });
      await trpcCall(page, "consultationLocks.lockConsultation", { consultationId: cLeadId });
      return { ui: "상담 선점 락 획득", doc: { collection: "consultationRequests", id: cLeadId, field: "lockedBy.openId", expected: actorId } };
    },
  },
  {
    id: "consultationLocks.heartbeatLock",
    mode: "api",
    page: "/admin/customers",
    run: async ({ page }) => {
      const actorId = process.env.GO_LIVE_CHECK_UID || "fAC9aM6kIbaqdgUIDtFOPI8rdDh1";
      await trpcCall(page, "consultationLocks.heartbeatLock", { consultationId: cLeadId });
      return { ui: "상담 락 하트비트", doc: { collection: "consultationRequests", id: cLeadId, field: "lockedBy.openId", expected: actorId } };
    },
  },
  {
    id: "consultationLocks.unlockConsultation",
    mode: "api",
    page: "/admin/customers",
    run: async ({ page }) => {
      await trpcCall(page, "consultationLocks.unlockConsultation", { consultationId: cLeadId });
      return { ui: "상담 락 해제", doc: { collection: "consultationRequests", id: cLeadId, field: "lockedBy", expected: undefined } };
    },
  },
  {
    id: "securityMfa.enroll.start",
    mode: "api",
    page: "/admin",
    run: async ({ page, adminDb }) => {
      const actorId = process.env.GO_LIVE_CHECK_UID || "fAC9aM6kIbaqdgUIDtFOPI8rdDh1";
      await trpcCall(page, "securityMfa.enroll.start", {});
      return { ui: "MFA 등록 시작", doc: { collection: "users", id: actorId, field: "mfaEnabled", expected: false } };
    },
  },
  {
    id: "sharePlan.create",
    mode: "api",
    page: "/admin/customers",
    run: async ({ page, adminDb }) => {
      const res = await trpcCall(page, "sharePlan.create", {
        productIds: ["p1"],
        term: "36",
        budget: "standard",
        monthlyTotal: 33000,
        brandMessage: "QA 플랜 메시지",
      });
      cShareToken = res?.result?.data?.token || "none";
      const snap = await adminDb.collection("sharedRentalPlans").where("token", "==", cShareToken).limit(1).get();
      cShareDocId = snap.empty ? "none" : snap.docs[0].id;
      return { ui: "공유 플랜 생성", doc: { collection: "sharedRentalPlans", id: cShareDocId, field: "brandMessage", expected: "QA 플랜 메시지" } };
    },
  },
  {
    id: "sharePlan.vote",
    mode: "api",
    page: "/admin/customers",
    run: async ({ page, adminDb }) => {
      const res = await trpcCall(page, "sharePlan.vote", {
        token: cShareToken,
        deviceId: "qa-device-01",
        productId: "p1",
        type: "like",
        comment: "QA 좋아요",
      });
      cVoteId = res?.result?.data?.id || "none";
      if (cVoteId === "none") {
        const snap = await adminDb.collection("sharedRentalPlans").doc(cShareDocId).collection("votes").limit(1).get();
        if (!snap.empty) cVoteId = snap.docs[0].id;
      }
      return { ui: "플랜 투표 완료", doc: { collection: `sharedRentalPlans/${cShareDocId}/votes`, id: cVoteId, field: "type", expected: "like" } };
    },
  },
];
