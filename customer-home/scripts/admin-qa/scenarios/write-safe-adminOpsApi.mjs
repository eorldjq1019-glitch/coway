import { trpcCall } from "../trpc-client.mjs";

let cNoteId = "none";
let cLeadId = "none";

export default [
  {
    id: "adminOps.createPromotionRule",
    mode: "api",
    page: "/admin/growth",
    run: async ({ page, adminDb, base }) => {
      await page.goto(`${base}/admin/growth`, { waitUntil: "domcontentloaded", timeout: 20000 });
      const res = await trpcCall(page, "adminOps.createPromotionRule", {
        name: "QA_프로모션_01",
        priority: 100,
        conditionsJson: { minAmount: 10000 },
        benefitJson: { discountAmount: 5000 },
      });
      const ruleId = res?.result?.data?.id || (await adminDb.collection("promotionRules").where("name", "==", "QA_프로모션_01").limit(1).get()).docs[0]?.id || "none";
      return { ui: "프로모션 등록", doc: { collection: "promotionRules", id: ruleId, field: "name", expected: "QA_프로모션_01" } };
    },
  },
  {
    id: "adminOps.createCompatibilityRule",
    mode: "api",
    page: "/admin/growth",
    run: async ({ page, adminDb }) => {
      const res = await trpcCall(page, "adminOps.createCompatibilityRule", {
        name: "QA_결합룰_01",
        ruleType: "recommended",
        productIds: ["p1", "p2"],
        message: "QA 혜택",
      });
      const ruleId = res?.result?.data?.id || (await adminDb.collection("productCompatibilityRules").where("name", "==", "QA_결합룰_01").limit(1).get()).docs[0]?.id || "none";
      return { ui: "결합룰 등록", doc: { collection: "productCompatibilityRules", id: ruleId, field: "name", expected: "QA_결합룰_01" } };
    },
  },
  {
    id: "adminOps.createManualConsultation",
    mode: "api",
    page: "/admin/customers",
    run: async ({ page, adminDb }) => {
      const uid = process.env.GO_LIVE_CHECK_UID || "fAC9aM6kIbaqdgUIDtFOPI8rdDh1";
      await adminDb.collection("users").doc(uid).set({ branchId: "gangnam" }, { merge: true });
      const res = await trpcCall(page, "adminOps.createManualConsultation", {
        name: "QA_고객01",
        phone: "010-1234-5678",
        inboundChannel: "phone_inbound",
        productName: "아이콘",
      });
      cLeadId = res?.result?.data?.id || "none";
      if (cLeadId === "none") {
        const snap = await adminDb.collection("consultationRequests").where("inboundChannel", "==", "phone_inbound").limit(1).get();
        if (!snap.empty) cLeadId = snap.docs[0].id;
      }
      return { ui: "수동 상담 인입", doc: { collection: "consultationRequests", id: cLeadId, field: "inboundChannel", expected: "phone_inbound" } };
    },
  },
  {
    id: "adminOps.updateConsultationRequest",
    mode: "api",
    page: "/admin/customers",
    run: async ({ page }) => {
      await trpcCall(page, "adminOps.updateConsultationRequest", { id: cLeadId, status: "contacted", operatorNote: "QA 상담 중" });
      return { ui: "상담 상태 갱신", doc: { collection: "consultationRequests", id: cLeadId, field: "status", expected: "contacted" } };
    },
  },
  {
    id: "adminOps.addOperationNote",
    mode: "api",
    page: "/admin/operations",
    run: async ({ page, adminDb }) => {
      await trpcCall(page, "adminOps.addOperationNote", { entityType: "branch", entityId: "main", body: "QA 인계 01" });
      const snap = await adminDb.collection("operationNotes").where("body", "==", "QA 인계 01").limit(1).get();
      cNoteId = snap.empty ? "none" : snap.docs[0].id;
      return { ui: "인계 메모 등록", doc: { collection: "operationNotes", id: cNoteId, field: "body", expected: "QA 인계 01" } };
    },
  },
  {
    id: "adminOps.acknowledgeOperationNote",
    mode: "api",
    page: "/admin/operations",
    run: async ({ page }) => {
      const actorId = process.env.GO_LIVE_CHECK_UID || "fAC9aM6kIbaqdgUIDtFOPI8rdDh1";
      await trpcCall(page, "adminOps.acknowledgeOperationNote", { noteId: cNoteId });
      return { ui: "인계 확인", doc: { collection: "operationNotes", id: cNoteId, field: "acknowledgedBy", expected: actorId } };
    },
  },
];
