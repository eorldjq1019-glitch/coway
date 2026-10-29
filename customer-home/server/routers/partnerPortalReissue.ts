import { z } from "zod";
import { router, publicProcedure } from "../_core/trpc.js";
import { assertRateLimit } from "../rateLimit.js";
import { firestore } from "../_core/firestore.js";
import { createAuditLog } from "../db/auditLogs.js";
import { computePhoneHash } from "../db/leadCrypto.js";
import { isPartnerApplicantDoc, resolvePartnerBranchId } from "../db/partnerPortal.js";
import { createPartnerAppNotification } from "../db/partnerAnalytics.js";
import { captureServerError } from "../_core/monitoring.js";

export const partnerPortalReissueRouter = router({
  request: publicProcedure
    .input(z.object({ phone: z.string().min(8).max(20) }))
    .mutation(async ({ input, ctx }) => {
      const ip = (ctx.req.ip || "unknown").split(",")[0].trim();
      const normPhone = input.phone.replace(/[^0-9]/g, "");
      const phoneHash = computePhoneHash(normPhone).slice(0, 16);
      await assertRateLimit(`reissue-partner-ip:${ip}`, { maxRequests: 3, windowMs: 60 * 60 * 1000 });
      await assertRateLimit(`reissue-partner-ph:${phoneHash}`, { maxRequests: 3, windowMs: 60 * 60 * 1000 });

      try {
        const computedHash = computePhoneHash(normPhone);
        let snap = await firestore.collection("consultationRequests").where("phoneHash", "==", computedHash).limit(20).get();
        if (snap.empty) {
          snap = await firestore.collection("consultationRequests").where("phone", "==", normPhone).limit(20).get();
        }
        if (!snap.empty) {
          const docs = snap.docs
            .map((d: any) => ({ id: d.id, ...(typeof d.data === "function" ? d.data() : d) }))
            .filter((d: any) => isPartnerApplicantDoc(d) && d.partnerApprovalStatus === "approved")
            .sort((a: any, b: any) => {
              const ta = a.createdAt?.toMillis ? a.createdAt.toMillis() : new Date(a.createdAt || 0).getTime();
              const tb = b.createdAt?.toMillis ? b.createdAt.toMillis() : new Date(b.createdAt || 0).getTime();
              return tb - ta;
            });

          if (docs.length > 0) {
            const latest = docs[0];
            const now = new Date();
            await firestore.collection("consultationRequests").doc(latest.id).set(
              { portalReissueRequestedAt: now, updatedAt: now },
              { merge: true }
            );

            const branchId = await resolvePartnerBranchId(latest.id);
            await createPartnerAppNotification({
              targetRole: "manager",
              type: "partner_portal_reissue",
              title: "세컨드잡 포털 링크 재발급 요청",
              body: null,
              actionUrl: `/partner/p/${latest.id}`,
              branchId: branchId || null,
            });
          }
        }
      } catch (e) {
        captureServerError(e, { stage: "partnerPortalReissue.request" });
      }

      return { ok: true };
    }),
});
