import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, managerProcedure, agentProcedure } from "../_core/trpc.js";
import { getPartnerReview, submitPartnerReview } from "../db/partnerOnboarding.js";
import { resolveComplianceFlag } from "../db/partnerCompliance.js";
import { resolveBranchScope } from "../leadAccessHelpers.js";
import { resolvePartnerBranchId } from "../db/partnerPortal.js";
import { firestore } from "../_core/firestore.js";

async function assertPartnerBranchAccess(partnerId: string, scope: { kind: "all" } | { kind: "only"; branchId: string }) {
  if (scope.kind === "all") return;
  const bId = await resolvePartnerBranchId(partnerId);
  if (!bId) throw new TRPCError({ code: "NOT_FOUND", message: "존재하지 않는 파트너입니다." });
  if (bId !== scope.branchId) throw new TRPCError({ code: "FORBIDDEN", message: "해당 지점의 파트너가 아닙니다." });
}

export const partnerReviewRouter = router({
  getReview: agentProcedure
    .input(z.object({ partnerId: z.string() }))
    .query(async ({ ctx, input }) => {
      const scope = resolveBranchScope(ctx.user);
      await assertPartnerBranchAccess(input.partnerId, scope);
      return getPartnerReview(input.partnerId);
    }),

  submitReview: managerProcedure
    .input(
      z.object({
        partnerId: z.string(),
        idVerified: z.boolean(),
        bankAccountVerified: z.boolean(),
        trainingCompleted: z.boolean(),
        reviewStatus: z.enum(["approved", "rejected"]),
        reviewNotes: z.string().min(1, "심사 사유는 필수 입력입니다."),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const scope = resolveBranchScope(ctx.user);
      await assertPartnerBranchAccess(input.partnerId, scope);
      await submitPartnerReview(input.partnerId, {
        ...input,
        reviewerId: ctx.user.openId,
      });
      return { success: true };
    }),

  complianceFlags: managerProcedure.query(async ({ ctx }) => {
    const scope = resolveBranchScope(ctx.user);
    let query: any = firestore.collection("compliance_flags");
    if (scope.kind === "only") {
      query = query.where("branchId", "==", scope.branchId);
    }
    const snap = await query.orderBy("createdAt", "desc").limit(30).get();
    return (snap.docs || []).map((doc: any) => {
      const d = doc.data();
      return {
        id: doc.id,
        targetCode: d.targetCode || "",
        ipHash: d.ipHash || "",
        reason: d.reason || "",
        occurrences: d.occurrences || 0,
        status: d.status || "flagged",
        createdAt: d.createdAt?.toDate ? d.createdAt.toDate() : new Date(),
        branchId: d.branchId,
      };
    });
  }),

  resolveFlag: managerProcedure
    .input(
      z.object({
        flagId: z.string(),
        status: z.enum(["held", "cleared"]),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const scope = resolveBranchScope(ctx.user);
      if (scope.kind === "only") {
        const flagDoc = await firestore.collection("compliance_flags").doc(input.flagId).get();
        if (!flagDoc.exists) throw new TRPCError({ code: "NOT_FOUND", message: "존재하지 않는 플래그입니다." });
        const fData = flagDoc.data();
        if (fData?.branchId && fData.branchId !== scope.branchId) {
          throw new TRPCError({ code: "FORBIDDEN", message: "해당 지점의 플래그가 아닙니다." });
        }
        if (fData?.targetCode) {
          const cSnap = await firestore.collection("referralCodes").doc(fData.targetCode).get();
          if (cSnap.exists && cSnap.data()?.branchId && cSnap.data()?.branchId !== scope.branchId) {
            throw new TRPCError({ code: "FORBIDDEN", message: "해당 지점의 플래그가 아닙니다." });
          }
        }
      }
      await resolveComplianceFlag(input.flagId, input.status);
      return { success: true };
    }),
});
