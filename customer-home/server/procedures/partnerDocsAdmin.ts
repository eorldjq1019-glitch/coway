import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { branchScopedProcedure } from "../_core/trpc.js";
import { NOT_ADMIN_ERR_MSG } from "../../shared/const.js";
import { assertLeadAccessById } from "../leadAccessHelpers.js";
import { getPartnerDocs, updatePartnerDocStatus } from "../db/partnerDocs.js";
import { signPartnerDocs } from "../db/partnerDocSign.js";
import { createAuditLog } from "../db.js";
import { firestore } from "../_core/firestore.js";
import { flagGuard } from "../_core/flagGuard.js";

const MANAGER_PLUS = ["manager", "branch_manager", "president", "super_admin"];

export const partnerDocsAdminProcedures = {
  partnerDocsView: branchScopedProcedure
    .use(flagGuard("partner_doc_upload"))
    .input(z.object({ partnerId: z.string().min(1) }))
    .query(async ({ input, ctx }) => {
      if (!MANAGER_PLUS.includes(ctx.user?.role ?? "")) {
        throw new TRPCError({ code: "FORBIDDEN", message: NOT_ADMIN_ERR_MSG });
      }
      const lead = await assertLeadAccessById(input.partnerId, ctx.user);
      const bId = (lead as any)?.branchId;
      if (ctx.branchScope.kind === "only" && (!bId || !ctx.branchScope.ids.includes(bId))) {
        throw new TRPCError({ code: "FORBIDDEN", message: "해당 지점의 권한이 없습니다." });
      }

      const docs = await getPartnerDocs(input.partnerId);
      const signedDocs = await signPartnerDocs(docs, input.partnerId);

      await createAuditLog({
        actorId: ctx.user?.openId ?? ctx.user?.id ?? "admin",
        actorEmail: ctx.user?.email ?? null,
        action: "partner.doc_view",
        entityType: "partner",
        entityId: input.partnerId,
        afterJson: { count: signedDocs.length },
      });

      return signedDocs;
    }),

  reviewPartnerDoc: branchScopedProcedure
    .use(flagGuard("partner_doc_upload"))
    .input(
      z.object({
        partnerId: z.string().min(1),
        docId: z.string().min(1),
        status: z.enum(["approved", "rejected"]),
        rejectionReason: z.string().min(1).max(200).optional(),
      }).refine((data) => (data.status === "rejected" ? Boolean(data.rejectionReason && data.rejectionReason.trim().length > 0) : true), {
        message: "반려 시 사유는 필수입니다.",
        path: ["rejectionReason"],
      })
    )
    .mutation(async ({ input, ctx }) => {
      if (!MANAGER_PLUS.includes(ctx.user?.role ?? "")) {
        throw new TRPCError({ code: "FORBIDDEN", message: NOT_ADMIN_ERR_MSG });
      }
      const lead = await assertLeadAccessById(input.partnerId, ctx.user);
      const bId = (lead as any)?.branchId;
      if (ctx.branchScope.kind === "only" && (!bId || !ctx.branchScope.ids.includes(bId))) {
        throw new TRPCError({ code: "FORBIDDEN", message: "해당 지점의 권한이 없습니다." });
      }

      const docSnap = await firestore.collection("partner_documents").doc(input.docId).get();
      if (!docSnap.exists) {
        throw new TRPCError({ code: "NOT_FOUND", message: "서류를 찾을 수 없습니다." });
      }
      const docData = docSnap.data();
      if (docData?.partnerId !== input.partnerId) {
        throw new TRPCError({ code: "FORBIDDEN", message: "요청한 파트너와 서류의 파트너가 일치하지 않습니다." });
      }

      await updatePartnerDocStatus(input.docId, input.status, input.rejectionReason);

      await createAuditLog({
        actorId: ctx.user?.openId ?? ctx.user?.id ?? "admin",
        actorEmail: ctx.user?.email ?? null,
        action: "partner.doc_review",
        entityType: "partner_doc",
        entityId: input.docId,
        afterJson: {
          partnerId: input.partnerId,
          status: input.status,
          rejectionReason: input.rejectionReason ? "[REDACTED]" : null,
        },
      });

      return { success: true };
    }),
};
