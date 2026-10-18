import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { publicProcedure, firebaseAgentProcedure, presidentProcedure, developerProcedure, router } from "../_core/trpc.js";
import { getIntakePacket, buildOrUpdateIntakePacket, submitIntakeToHq, confirmHqTransferred, updateLeadHqStage } from "../db/intakePackets.js";
import { storeSensitiveEnvelope, revealSensitiveEnvelope, getSensitiveRetentionDays } from "../db/sensitiveEnvelopes.js";
import { getConsultationRequestByPortalToken } from "../db/crm.js";
import { createAuditLog } from "../db.js";
import { firestore } from "../_core/firestore.js";
import { assertLeadAccessById } from "../leadAccessHelpers.js";
import { assertRateLimit } from "../rateLimit.js";
import { flagGuard } from "../_core/flagGuard.js";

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
    .query(async ({ input, ctx }) => {
      const ip = (ctx.req.ip || "unknown").split(",")[0].trim();
      await assertRateLimit(`intake-packet:${ip}`, { maxRequests: 30, windowMs: 15 * 60 * 1000 });
      const consultation = await getConsultationRequestByPortalToken(input.portalToken);
      if (!consultation) throw new TRPCError({ code: "NOT_FOUND", message: "상담 정보를 찾을 수 없거나 만료되었습니다." });
      const packet = await getIntakePacket(String(consultation.id));
      return packet ?? buildOrUpdateIntakePacket(String(consultation.id), {}, "individual");
    }),

  getPacketByConsultationId: firebaseAgentProcedure
    .input(z.object({ consultationId: z.string().min(1) }))
    .query(async ({ input, ctx }) => {
      await assertLeadAccessById(input.consultationId, ctx.user);
      const packet = await getIntakePacket(input.consultationId);
      return packet ?? buildOrUpdateIntakePacket(input.consultationId, {}, "individual");
    }),

  updatePacket: publicProcedure
    .input(z.object({
      portalToken: z.string().min(24).max(48),
      values: z.record(z.enum(INTAKE_FIELDS), z.string().max(2000)),
      contractorType: contractorTypeSchema.optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const keys = Object.keys(input.values);
      if (keys.length > 30) throw new TRPCError({ code: "BAD_REQUEST", message: "입력 필드 개수 상한(30개)을 초과했습니다." });
      if (input.values.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.values.email)) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "유효한 이메일 형식이 아닙니다." });
      }
      if (input.values.note && input.values.note.length > 2000) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "메모는 최대 2,000자까지 입력 가능합니다." });
      }
      for (const [k, v] of Object.entries(input.values)) {
        if (k !== "note" && v.length > 200) throw new TRPCError({ code: "BAD_REQUEST", message: `${k} 필드는 최대 200자까지 입력 가능합니다.` });
      }

      const sensitiveKeys = ["residentRegistrationNumber", "accountNumber", "rrn", "주민번호"];
      for (const [k, v] of Object.entries(input.values)) {
        if (sensitiveKeys.includes(k) && typeof v === "string" && v.trim().length > 0) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "민감정보는 보안 입력란에만 입력해 주세요." });
        }
      }
      const rrnPattern = /\d{6}[-–. ]?[1-8]?\d{6,7}/;
      for (const [k, v] of Object.entries(input.values)) {
        if (typeof v !== "string" || v.trim().length === 0) continue;
        const str = v.trim();
        if (rrnPattern.test(str) || (k === "birthOrRegNo" && /^\d{13}$/.test(str.replace(/[^0-9]/g, "")))) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "민감정보는 보안 입력란에만 입력해 주세요." });
        }
        const digitRuns = str.match(/\d{10,14}/g);
        if (digitRuns) {
          for (const run of digitRuns) {
            const isMobile = /^01[016789]\d{7,8}$/.test(run);
            const isLandline = /^0[2-6][1-5]?\d{6,8}$/.test(run);
            if ((k === "phone" || k === "emergencyPhone") && (isMobile || isLandline)) continue;
            if (run.length >= 12 || (!isMobile && !isLandline)) {
              throw new TRPCError({ code: "BAD_REQUEST", message: "민감정보는 보안 입력란에만 입력해 주세요." });
            }
          }
        }
      }

      const ip = (ctx.req.ip || "unknown").split(",")[0].trim();
      await assertRateLimit(`intake-packet:${ip}`, { maxRequests: 30, windowMs: 15 * 60 * 1000 });
      const consultation = await getConsultationRequestByPortalToken(input.portalToken);
      if (!consultation) throw new TRPCError({ code: "NOT_FOUND", message: "상담 정보를 찾을 수 없거나 만료되었습니다." });
      return buildOrUpdateIntakePacket(String(consultation.id), input.values, input.contractorType || "individual");
    }),

  storeSensitive: publicProcedure
    .use(flagGuard("rrn_collection"))
    .input(z.object({ portalToken: z.string().min(24).max(48), plainText: z.string().min(1).max(100) }))
    .mutation(async ({ input, ctx }) => {
      const ip = (ctx.req.ip || "unknown").split(",")[0].trim();
      await assertRateLimit(`intake-sensitive:${ip}`, { maxRequests: 10, windowMs: 60 * 60 * 1000 });
      const consultation = await getConsultationRequestByPortalToken(input.portalToken);
      if (!consultation) throw new TRPCError({ code: "NOT_FOUND", message: "상담 정보를 찾을 수 없거나 만료되었습니다." });
      return storeSensitiveEnvelope(String(consultation.id), input.plainText);
    }),

  revealSensitive: firebaseAgentProcedure
    .use(flagGuard("rrn_collection"))
    .input(z.object({ consultationId: z.string().min(1) }))
    .mutation(async ({ input, ctx }) => {
      const actorId = ctx.user?.openId ?? "agent", actorRole = ctx.user?.role ?? "agent", actorName = ctx.user?.name ?? "상담원";
      await assertLeadAccessById(input.consultationId, { actorRole, actorOpenId: actorId, actorBranchId: ctx.user?.branchId ?? null });
      return revealSensitiveEnvelope(input.consultationId, { id: actorId, role: actorRole, name: actorName });
    }),

  logSensitiveCopy: firebaseAgentProcedure
    .input(z.object({ consultationId: z.string().min(1) }))
    .mutation(async ({ input, ctx }) => {
      const actorId = ctx.user?.openId ?? "agent";
      await assertLeadAccessById(input.consultationId, { actorRole: ctx.user?.role ?? "", actorOpenId: actorId, actorBranchId: ctx.user?.branchId ?? null });
      await createAuditLog({ action: "intake.copy_sensitive", actorId, actorEmail: ctx.user?.email ?? null, entityType: "consultation", entityId: input.consultationId, afterJson: { copied: true } });
      return { success: true };
    }),

  submitToHq: firebaseAgentProcedure
    .input(z.object({ consultationId: z.string().min(1) }))
    .mutation(async ({ input, ctx }) => {
      const actorId = ctx.user?.openId ?? "agent", actorRole = ctx.user?.role ?? "agent", actorName = ctx.user?.name ?? "상담원";
      await assertLeadAccessById(input.consultationId, { actorRole, actorOpenId: actorId, actorBranchId: ctx.user?.branchId ?? null });
      const res = await submitIntakeToHq(input.consultationId, { id: actorId, role: actorRole, name: actorName });
      await createAuditLog({ action: "intake.submit_to_hq", actorId, actorEmail: ctx.user?.email ?? null, entityType: "consultation", entityId: input.consultationId, afterJson: { submitted: true } });
      return res;
    }),

  confirmHqTransferred: firebaseAgentProcedure
    .input(z.object({ consultationId: z.string().min(1) }))
    .mutation(async ({ input, ctx }) => {
      const actorId = ctx.user?.openId ?? "agent", actorRole = ctx.user?.role ?? "agent", actorName = ctx.user?.name ?? "상담원";
      await assertLeadAccessById(input.consultationId, { actorRole, actorOpenId: actorId, actorBranchId: ctx.user?.branchId ?? null });
      const res = await confirmHqTransferred(input.consultationId, { id: actorId, role: actorRole, name: actorName });
      await createAuditLog({ action: "intake.confirm_hq_transferred", actorId, actorEmail: ctx.user?.email ?? null, entityType: "consultation", entityId: input.consultationId, afterJson: { confirmed: true } });
      return res;
    }),

  updateHqStage: firebaseAgentProcedure
    .input(z.object({ consultationId: z.string().min(1), stage: hqStageSchema }))
    .mutation(async ({ input, ctx }) => {
      const actorId = ctx.user?.openId ?? "agent", actorName = ctx.user?.name ?? "상담원";
      await assertLeadAccessById(input.consultationId, { actorRole: ctx.user?.role ?? "", actorOpenId: actorId, actorBranchId: ctx.user?.branchId ?? null });
      await updateLeadHqStage(input.consultationId, input.stage, { id: actorId, name: actorName });
      await createAuditLog({ action: "intake.update_hq_stage", actorId, actorEmail: ctx.user?.email ?? null, entityType: "consultation", entityId: input.consultationId, afterJson: { stage: input.stage } });
      return { success: true, stage: input.stage };
    }),

  getSensitiveRetentionDays: firebaseAgentProcedure.query(async () => {
    return { days: await getSensitiveRetentionDays() };
  }),

  updateSensitiveRetentionDays: developerProcedure
    .input(z.object({ days: z.number().int().min(30).max(90) }))
    .mutation(async ({ input, ctx }) => {
      await firestore.collection("systemConfigs").doc("retention").set({ sensitiveEnvelopeDays: input.days }, { merge: true });
      const actorId = ctx.user?.openId ?? ctx.user?.id ?? "president";
      await createAuditLog({ action: "system_config.sensitive_retention_update", actorId, actorEmail: ctx.user?.email ?? null, entityType: "system_configuration", entityId: "retention", afterJson: { sensitiveEnvelopeDays: input.days } });
      return { success: true, days: input.days };
    }),
});
