import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { publicProcedure, firebaseAgentProcedure, presidentProcedure, router } from "../_core/trpc.js";
import { getIntakePacket, buildOrUpdateIntakePacket, submitIntakeToHq, confirmHqTransferred, updateLeadHqStage } from "../db/intakePackets.js";
import { storeSensitiveEnvelope, revealSensitiveEnvelope, getSensitiveRetentionDays } from "../db/sensitiveEnvelopes.js";
import { getConsultationRequestByPortalToken } from "../db/crm.js";
import { createAuditLog } from "../db.js";
import { firestore } from "../_core/firestore.js";

const contractorTypeSchema = z.enum(["individual", "soleProprietor", "corporate", "nonProfit"]);
const hqStageSchema = z.enum(["submitted-to-hq", "hq-review", "contract-sent", "install-scheduled", "installed"]);

export const INTAKE_FIELDS = [
  "contractorName", "birthOrRegNo", "phone", "emergencyPhone", "birthDate", "businessNumber",
  "corporateNumber", "installAddress", "preferredDate1", "preferredDate2", "businessLicenseFile",
  "corporateSealFile", "bankName", "accountNumber", "accountHolder", "residentRegistrationNumber", "email", "note",
] as const;

export const intakeRouter = router({
  getPacket: publicProcedure
    .input(z.object({ portalToken: z.string().min(24).max(48) }))
    .query(async ({ input }) => {
      const consultation = await getConsultationRequestByPortalToken(input.portalToken);
      if (!consultation) {
        throw new TRPCError({ code: "NOT_FOUND", message: "상담 정보를 찾을 수 없거나 만료되었습니다." });
      }
      const packet = await getIntakePacket(String(consultation.id));
      if (!packet) {
        return buildOrUpdateIntakePacket(String(consultation.id), {}, "individual");
      }
      return packet;
    }),

  getPacketByConsultationId: firebaseAgentProcedure
    .input(z.object({ consultationId: z.string().min(1) }))
    .query(async ({ input }) => {
      const packet = await getIntakePacket(input.consultationId);
      if (!packet) {
        return buildOrUpdateIntakePacket(input.consultationId, {}, "individual");
      }
      return packet;
    }),

  updatePacket: publicProcedure
    .input(
      z.object({
        portalToken: z.string().min(24).max(48),
        values: z.record(z.enum(INTAKE_FIELDS), z.string().max(200)),
        contractorType: contractorTypeSchema.optional(),
      })
    )
    .mutation(async ({ input }) => {
      const consultation = await getConsultationRequestByPortalToken(input.portalToken);
      if (!consultation) {
        throw new TRPCError({ code: "NOT_FOUND", message: "상담 정보를 찾을 수 없거나 만료되었습니다." });
      }
      return buildOrUpdateIntakePacket(
        String(consultation.id),
        input.values,
        input.contractorType || "individual"
      );
    }),

  storeSensitive: publicProcedure
    .input(
      z.object({
        portalToken: z.string().min(24).max(48),
        plainText: z.string().min(1).max(100),
      })
    )
    .mutation(async ({ input }) => {
      const consultation = await getConsultationRequestByPortalToken(input.portalToken);
      if (!consultation) {
        throw new TRPCError({ code: "NOT_FOUND", message: "상담 정보를 찾을 수 없거나 만료되었습니다." });
      }
      return storeSensitiveEnvelope(String(consultation.id), input.plainText);
    }),

  revealSensitive: firebaseAgentProcedure
    .input(z.object({ consultationId: z.string().min(1) }))
    .mutation(async ({ input, ctx }) => {
      const actorId = ctx.user?.openId ?? "agent";
      const actorRole = ctx.user?.role ?? "agent";
      const actorName = ctx.user?.name ?? "상담원";
      return revealSensitiveEnvelope(input.consultationId, {
        id: actorId,
        role: actorRole,
        name: actorName,
      });
    }),

  logSensitiveCopy: firebaseAgentProcedure
    .input(z.object({ consultationId: z.string().min(1) }))
    .mutation(async ({ input, ctx }) => {
      const actorId = ctx.user?.openId ?? "agent";
      await createAuditLog({
        action: "intake.copy_sensitive",
        actorId,
        actorEmail: ctx.user?.email ?? null,
        entityType: "consultation",
        entityId: input.consultationId,
        afterJson: { copied: true },
      });
      return { success: true };
    }),

  submitToHq: firebaseAgentProcedure
    .input(z.object({ consultationId: z.string().min(1) }))
    .mutation(async ({ input, ctx }) => {
      const actorId = ctx.user?.openId ?? "agent";
      const actorRole = ctx.user?.role ?? "agent";
      const actorName = ctx.user?.name ?? "상담원";
      const res = await submitIntakeToHq(input.consultationId, {
        id: actorId, role: actorRole, name: actorName,
      });
      await createAuditLog({
        action: "intake.submit_to_hq",
        actorId,
        actorEmail: ctx.user?.email ?? null,
        entityType: "consultation",
        entityId: input.consultationId,
        afterJson: { submitted: true },
      });
      return res;
    }),

  confirmHqTransferred: firebaseAgentProcedure
    .input(z.object({ consultationId: z.string().min(1) }))
    .mutation(async ({ input, ctx }) => {
      const actorId = ctx.user?.openId ?? "agent";
      const actorRole = ctx.user?.role ?? "agent";
      const actorName = ctx.user?.name ?? "상담원";
      const res = await confirmHqTransferred(input.consultationId, {
        id: actorId, role: actorRole, name: actorName,
      });
      await createAuditLog({
        action: "intake.confirm_hq_transferred",
        actorId,
        actorEmail: ctx.user?.email ?? null,
        entityType: "consultation",
        entityId: input.consultationId,
        afterJson: { confirmed: true },
      });
      return res;
    }),

  updateHqStage: firebaseAgentProcedure
    .input(
      z.object({
        consultationId: z.string().min(1),
        stage: hqStageSchema,
      })
    )
    .mutation(async ({ input, ctx }) => {
      const actorId = ctx.user?.openId ?? "agent";
      const actorName = ctx.user?.name ?? "상담원";
      await updateLeadHqStage(input.consultationId, input.stage, {
        id: actorId,
        name: actorName,
      });
      await createAuditLog({
        action: "intake.update_hq_stage",
        actorId,
        actorEmail: ctx.user?.email ?? null,
        entityType: "consultation",
        entityId: input.consultationId,
        afterJson: { stage: input.stage },
      });
      return { success: true, stage: input.stage };
    }),

  getSensitiveRetentionDays: firebaseAgentProcedure.query(async () => {
    return { days: await getSensitiveRetentionDays() };
  }),

  updateSensitiveRetentionDays: presidentProcedure
    .input(z.object({ days: z.number().int().min(30).max(90) }))
    .mutation(async ({ input, ctx }) => {
      await firestore.collection("systemConfigs").doc("retention").set({
        sensitiveEnvelopeDays: input.days,
      }, { merge: true });
      const actorId = ctx.user?.openId ?? ctx.user?.id ?? "president";
      await createAuditLog({
        action: "system_config.sensitive_retention_update",
        actorId,
        actorEmail: ctx.user?.email ?? null,
        entityType: "system_configuration",
        entityId: "retention",
        afterJson: { sensitiveEnvelopeDays: input.days },
      });
      return { success: true, days: input.days };
    }),
});
