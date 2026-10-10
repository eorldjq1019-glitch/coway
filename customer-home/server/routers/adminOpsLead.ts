import { z } from "zod";
import { firebaseAgentProcedure } from "../_core/trpc.js";
import { assertLeadAccessById, leadAssigneeOf } from "../leadAccessHelpers.js";
import { createAuditLog } from "../db.js";
import { decryptLeadField, maskDisplayName, computePhoneHash } from "../db/leadCrypto.js";
import { maskPhoneNumber, maskEmail, maskName } from "../../shared/pii.js";
import { canAccessLead } from "../../shared/leadAccess.js";
import { firestore } from "../_core/firestore.js";

export const adminOpsLeadProcedures = {
  leadDetail: firebaseAgentProcedure
    .input(z.object({ consultationId: z.string().min(1) }))
    .query(async ({ input, ctx }) => {
      const lead = await assertLeadAccessById(input.consultationId, ctx.user);
      const rawName = decryptLeadField(lead.name, false);
      const rawPhone = decryptLeadField(lead.phone, true);
      const rawEmail = decryptLeadField(lead.email, false);
      const maskedLabel = rawName ? maskDisplayName(rawName) : undefined;
      const actorId = ctx.user?.openId ?? "firebase-admin";

      await createAuditLog({
        actorId,
        actorEmail: ctx.user?.email ?? null,
        action: "consultation.view_detail",
        entityType: "consultation",
        entityId: input.consultationId,
        entityLabel: maskedLabel,
      });

      const sanitized = { ...lead };
      for (const key of Object.keys(sanitized)) {
        if (
          key === "portalUrl" ||
          key === "phoneHash" ||
          key.endsWith("Token") ||
          key.endsWith("TokenHash")
        ) {
          delete (sanitized as any)[key];
        }
      }

      const maskedPhone = maskPhoneNumber(rawPhone);
      const maskedEmail = maskEmail(rawEmail);

      return {
        ...sanitized,
        name: rawName,
        customerName: rawName,
        phone: maskedPhone,
        email: maskedEmail,
      };
    }),

  findByPhone: firebaseAgentProcedure
    .input(z.object({ phone: z.string() }))
    .query(async ({ input, ctx }) => {
      const cleanPhone = input.phone.replace(/[^0-9]/g, "");
      if (cleanPhone.length < 10 || cleanPhone.length > 11) return null;

      const hash = computePhoneHash(cleanPhone);
      const snap = await firestore
        .collection("consultationRequests")
        .where("phoneHash", "==", hash)
        .limit(5)
        .get();

      if (snap.empty) return null;

      const actor = ctx.user;
      const actorRole = actor?.role ?? "";
      const actorOpenId = actor?.openId ?? "";
      const actorBranchId = actor?.branchId ?? null;

      const matchedDocs: any[] = snap.docs.map((d) => ({ id: d.id, ...d.data() }));

      const accessible = matchedDocs.filter((r: any) =>
        canAccessLead({
          actorRole,
          actorOpenId,
          actorBranchId,
          leadBranchId: r.branchId ?? null,
          leadAssigneeId: leadAssigneeOf(r),
        }).allowed
      );

      if (accessible.length === 0) {
        return { exists: true };
      }

      accessible.sort((a: any, b: any) => {
        const tA = a.createdAt?.toDate ? a.createdAt.toDate().getTime() : new Date(a.createdAt ?? 0).getTime();
        const tB = b.createdAt?.toDate ? b.createdAt.toDate().getTime() : new Date(b.createdAt ?? 0).getTime();
        return tB - tA;
      });

      const latest = accessible[0];
      const rawName = decryptLeadField(latest.name, false);
      return {
        id: latest.id,
        name: rawName ? maskName(rawName) : "",
        assigneeName: latest.assigneeName || null,
        leadStage: latest.leadStage || latest.status || "new",
      };
    }),
};
