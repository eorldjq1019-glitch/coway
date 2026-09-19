import { trpcCall } from "../trpc-client.mjs";

let cPartnerId = "none";
let cFlagId = "none";
let cCode = "QA_REF_SELLER_01";

export default [
  {
    id: "partnerReview.submitReview",
    mode: "api",
    page: "/admin/partner-leads",
    run: async ({ page, adminDb, base }) => {
      await page.goto(`${base}/admin/partner-leads`, { waitUntil: "domcontentloaded", timeout: 20000 });
      let snap = await adminDb.collection("consultationRequests").limit(1).get();
      if (snap.empty) {
        const ref = await adminDb.collection("consultationRequests").add({
          name: "QA파트너",
          phone: "010-9999-7777",
          branchId: "gangnam",
          createdAt: new Date(),
        });
        cPartnerId = ref.id;
      } else {
        cPartnerId = snap.docs[0].id;
        await adminDb.collection("consultationRequests").doc(cPartnerId).update({ branchId: "gangnam" });
      }
      await trpcCall(page, "partnerReview.submitReview", {
        partnerId: cPartnerId,
        idVerified: true,
        bankAccountVerified: true,
        trainingCompleted: true,
        reviewStatus: "approved",
        reviewNotes: "QA 심사 승인 완료",
      });
      return { ui: "파트너 심사 승인", doc: { collection: "partnerReviews", id: cPartnerId, field: "reviewStatus", expected: "approved" } };
    },
  },
  {
    id: "partnerReview.resolveFlag",
    mode: "api",
    page: "/admin/partner-leads",
    run: async ({ page, adminDb }) => {
      const flagRef = await adminDb.collection("compliance_flags").add({
        targetCode: "QA_CODE",
        ipHash: "hash123",
        reason: "QA 점검",
        status: "flagged",
        occurrences: 1,
        branchId: "gangnam",
        createdAt: new Date(),
      });
      cFlagId = flagRef.id;
      await trpcCall(page, "partnerReview.resolveFlag", { flagId: cFlagId, status: "cleared" });
      return { ui: "플래그 해소 완료", doc: { collection: "compliance_flags", id: cFlagId, field: "status", expected: "cleared" } };
    },
  },
  {
    id: "partnerSettlement.updatePartnerCowaySellerCode",
    mode: "api",
    page: "/admin/partner-referrals",
    run: async ({ page, adminDb }) => {
      await adminDb.collection("referralCodes").doc(cCode).set({ code: cCode, ownerName: "QA셀러", branchId: "gangnam", createdAt: new Date() }, { merge: true });
      await trpcCall(page, "partnerSettlement.updatePartnerCowaySellerCode", { code: cCode, cowaySellerCode: "COWAY_S999" });
      return { ui: "코웨이 판매인 코드 등록", doc: { collection: "referralCodes", id: cCode, field: "cowaySellerCode", expected: "COWAY_S999" } };
    },
  },
];
