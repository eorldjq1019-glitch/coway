import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { runDuePublications } from "../_core/scheduledTick.js";
import { firebaseAdminProcedure, firebaseAgentProcedure, presidentProcedure, router } from "../_core/trpc.js";
import { canAccessLead } from "../../shared/leadAccess.js";
import { assertLeadAccessById, leadAssigneeOf } from "../leadAccessHelpers.js";
import {
  createAuditLog, createCatalogTag, createScheduledPublication, createConsultationActivity,
  createOperationNote, createOrganizationUnit, createProductCompatibilityRule, createPromotionRule,
  deleteOrganizationUnit, getConversionFunnelStats, getScheduledPublicationByTaskUid,
  listCatalogTags, listConsultationRequests, listOperationNotes,
  listOrganizationUnits, listProductCompatibilityRules, listPromotionRules,
  listScheduledPublications, updateCatalogTag, updateConsultationRequest,
  updateOrganizationUnit, updateScheduledPublicationStatus,
} from "../db.js";
import { isValidParent, toBranch } from "../../shared/branchTypes.js";
import { createManualConsultation } from "../procedures/manualConsultation.js";
import { decryptLeadField, maskDisplayName } from "../db/leadCrypto.js";
import { maskPhoneNumber, maskEmail } from "../../shared/pii.js";
import { adminOpsLeadProcedures } from "../procedures/adminOpsLead.js";

export const adminOpsRouter = router({
  createManualConsultation,
  ...adminOpsLeadProcedures,
  consultationRequests: firebaseAgentProcedure
    .input(z.object({ stage: z.enum(["new", "qualified", "consulting", "quote_sent", "installation_review", "won", "lost", "on_hold"]).optional(), assigneeId: z.string().max(128).optional(), overdueOnly: z.boolean().optional(), branchId: z.string().max(64).optional() }).optional())
    .query(async ({ input, ctx }) => {
      const list = await listConsultationRequests(input);
      const actor = ctx.user;
      const actorRole = actor?.role ?? "";
      const actorOpenId = actor?.openId ?? "";
      const actorBranchId = actor?.branchId ?? null;
      const isMaster = actorRole === "president" || actorRole === "super_admin";
      let filtered = list;
      if (isMaster && input?.branchId) filtered = list.filter((r: any) => r.branchId === input.branchId);
      else if (!isMaster) {
        filtered = list.filter((r: any) =>
          canAccessLead({
            actorRole,
            actorOpenId,
            actorBranchId,
            leadBranchId: r.branchId ?? null,
            leadAssigneeId: leadAssigneeOf(r),
          }).allowed
        );
      }
      return filtered.map((r: any) => {
        let rawName = r.name ?? "";
        if (!rawName && r.customerName) {
          rawName = decryptLeadField(r.customerName, false);
        }
        const rawPhone = r.phone ?? "";
        const rawEmail = r.email ?? "";
        const sanitized = { ...r };
        for (const key of Object.keys(sanitized)) {
          if (
            key === "portalUrl" ||
            key === "phoneHash" ||
            key.endsWith("Token") ||
            key.endsWith("TokenHash")
          ) {
            delete sanitized[key];
          }
        }
        return {
          ...sanitized,
          name: rawName,
          customerName: rawName,
          phone: maskPhoneNumber(rawPhone),
          email: maskEmail(rawEmail),
        };
      });
    }),
  unmaskConsultationPhone: firebaseAgentProcedure
    .input(z.object({ consultationId: z.string().min(1), reason: z.string().max(255).default("상담 및 안내 전화 발신") }))
    .mutation(async ({ input, ctx }) => {
      const lead = await assertLeadAccessById(input.consultationId, ctx.user);
      const rawPhone = lead.phone || "연락처 없음";
      const phone = decryptLeadField(rawPhone, true);
      const actorId = ctx.user?.openId ?? "firebase-admin";
      const maskedLabel = lead.name ? maskDisplayName(decryptLeadField(lead.name, false)) : undefined;
      await createAuditLog({
        actorId,
        actorEmail: ctx.user?.email ?? null,
        action: "consultation.unmask_phone",
        entityType: "consultation",
        entityId: input.consultationId,
        entityLabel: maskedLabel,
        afterJson: { reason: input.reason, unmaskedAt: new Date().toISOString() },
      });
      return { phone };
    }),
  updateConsultationRequest: firebaseAgentProcedure.input(z.object({ id: z.string().min(1), status: z.enum(["new", "contacted", "scheduled", "completed", "cancelled"]).optional(), leadStage: z.enum(["new", "qualified", "consulting", "quote_sent", "installation_review", "won", "lost", "on_hold"]).optional(), priority: z.enum(["low", "normal", "high", "urgent"]).optional(), assigneeId: z.string().max(128).nullable().optional(), assigneeName: z.string().max(160).nullable().optional(), nextActionAt: z.string().datetime().nullable().optional(), slaDueAt: z.string().datetime().nullable().optional(), preferredChannel: z.enum(["kakao", "sms", "email", "phone"]).optional(), operatorNote: z.string().max(4000).nullable().optional() })).mutation(async ({ input, ctx }) => { await assertLeadAccessById(input.id, ctx.user); const { id, nextActionAt, slaDueAt, leadStage, assigneeId, assigneeName, ...patch } = input; const update = { ...patch, ...(leadStage ? { leadStage } : {}), ...(assigneeId !== undefined ? { assigneeId, assignedToUserId: assigneeId } : {}), ...(assigneeName !== undefined ? { assigneeName } : {}), ...(nextActionAt !== undefined ? { nextActionAt: nextActionAt ? new Date(nextActionAt) : null } : {}), ...(slaDueAt !== undefined ? { slaDueAt: slaDueAt ? new Date(slaDueAt) : null } : {}) }; await updateConsultationRequest(id, update); const actorId = ctx.user?.openId ?? "firebase-admin"; if (leadStage) await createConsultationActivity({ consultationId: id, type: "stage_changed", channel: "internal", actorId, body: `리드 단계를 ${leadStage}(으)로 변경했습니다.`, metadataJson: { leadStage } }); if (assigneeId !== undefined) await createConsultationActivity({ consultationId: id, type: "assigned", channel: "internal", actorId, body: assigneeName ? `${assigneeName}에게 담당 배정했습니다.` : "담당 배정을 변경했습니다.", metadataJson: { assigneeId, assigneeName } }); await createAuditLog({ actorId, actorEmail: ctx.user?.email ?? null, action: "consultation.update", entityType: "consultation_request", entityId: String(id), afterJson: update }); return { success: true }; }),
  promotionRules: firebaseAdminProcedure.query(() => listPromotionRules()),
  createPromotionRule: firebaseAdminProcedure.input(z.object({ name: z.string().min(1).max(160), description: z.string().max(2000).optional(), priority: z.number().int().min(1).max(999).default(100), conditionsJson: z.record(z.string(), z.unknown()), benefitJson: z.record(z.string(), z.unknown()), startsAt: z.string().datetime().optional(), endsAt: z.string().datetime().optional() })).mutation(async ({ input, ctx }) => { const id = await createPromotionRule({ ...input, description: input.description ?? null, status: "draft", startsAt: input.startsAt ? new Date(input.startsAt) : null, endsAt: input.endsAt ? new Date(input.endsAt) : null, createdBy: ctx.user?.openId ?? "firebase-admin" }); return { id }; }),
  adminCompatibilityRules: firebaseAdminProcedure.query(() => listProductCompatibilityRules(false)),
  createCompatibilityRule: firebaseAdminProcedure.input(z.object({ name: z.string().min(1).max(160), ruleType: z.enum(["compatible", "recommended", "requires_review", "excluded"]), productIds: z.array(z.string().min(1).max(96)).min(2).max(12), message: z.string().min(1).max(1000) })).mutation(async ({ input, ctx }) => { const id = await createProductCompatibilityRule({ ...input, active: 1, createdBy: ctx.user?.openId ?? "firebase-admin" }); return { id }; }),
  conversionFunnel: firebaseAdminProcedure.input(z.object({ period: z.enum(["week", "month"]).default("week") })).query(({ input }) => getConversionFunnelStats(input.period)),
  organizationUnits: firebaseAdminProcedure.query(() => listOrganizationUnits()),
  createOrganizationUnit: presidentProcedure.input(z.object({ name: z.string().min(1).max(160), unitType: z.enum(["headquarters", "branch", "partner", "dealer"]), code: z.string().min(2).max(48), parentId: z.string().nullable().optional() })).mutation(async ({ input }) => ({ id: await createOrganizationUnit({ ...input, parentId: input.parentId ?? null, active: 1 }) })),
  updateOrganizationUnit: presidentProcedure.input(z.object({ id: z.string().min(1), name: z.string().trim().min(1).max(160).optional(), code: z.string().trim().min(2).max(24).optional(), parentId: z.string().nullable().optional(), active: z.union([z.boolean(), z.number().int().min(0).max(1)]).optional() })).mutation(async ({ input, ctx }) => {
    if (input.parentId !== undefined && input.parentId !== null) {
      const allUnits = await listOrganizationUnits();
      const branches = allUnits.map((u) => toBranch(u));
      if (!isValidParent(branches, input.id, input.parentId)) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "상위 조직을 순환 참조할 수 없습니다." });
      }
    }
    const { firestore } = await import("../_core/firestore.js");
    const existingSnap = await firestore.collection("organizationUnits").doc(input.id).get();
    const prevCode = existingSnap.exists ? (existingSnap.data()?.code as string | undefined) : undefined;
    const patch: { name?: string; parentId?: string | null; active?: number; code?: string } = {};
    if (input.name !== undefined) patch.name = input.name;
    if (input.parentId !== undefined) patch.parentId = input.parentId;
    if (input.code !== undefined) patch.code = input.code;
    if (input.active !== undefined) patch.active = typeof input.active === "boolean" ? (input.active ? 1 : 0) : input.active;
    try {
      await updateOrganizationUnit(input.id, patch);
    } catch (err: any) {
      if (err?.message === "이미 사용 중인 고유 코드입니다.") {
        throw new TRPCError({ code: "BAD_REQUEST", message: err.message });
      }
      throw err;
    }
    const actorId = ctx.user?.openId ?? "firebase-admin";
    await createAuditLog({
      actorId,
      actorEmail: ctx.user?.email ?? null,
      action: "organization.update",
      entityType: "organization_unit",
      entityId: input.id,
      afterJson: {
        ...patch,
        beforeCode: prevCode ?? null,
        afterCode: patch.code ?? prevCode ?? null,
      },
    });
    return { success: true };
  }),
  deleteOrganizationUnit: presidentProcedure.input(z.object({ id: z.string().min(1) })).mutation(async ({ input, ctx }) => {
    await deleteOrganizationUnit(input.id);
    await createAuditLog({
      actorId: ctx.user?.openId ?? "firebase-admin",
      actorEmail: ctx.user?.email ?? null,
      action: "organization.delete",
      entityType: "organization_unit",
      entityId: input.id,
    });
    return { success: true };
  }),
  runDuePublications: firebaseAdminProcedure.mutation(async () => runDuePublications()),
  scheduledPublications: firebaseAdminProcedure.query(({ ctx }) => listScheduledPublications(ctx.user?.openId)),
  cancelScheduledPublication: firebaseAdminProcedure.input(z.object({ taskUid: z.string().max(65) })).mutation(async ({ input, ctx }) => { const publication = await getScheduledPublicationByTaskUid(input.taskUid); if (!publication || publication.status !== "scheduled") throw new Error("취소할 수 없는 예약 작업입니다."); await updateScheduledPublicationStatus(input.taskUid, "cancelled"); await createAuditLog({ actorId: ctx.user?.openId ?? "firebase-admin", actorEmail: ctx.user?.email ?? null, action: "publication.cancel", entityType: "scene", entityId: publication.sceneId, beforeJson: publication, afterJson: { status: "cancelled" } }); return { success: true }; }),
  createScheduledPublication: firebaseAdminProcedure
    .input(z.object({ sceneId: z.string().min(1).max(96), productIds: z.array(z.string().min(1).max(96)).min(1).max(60), publishAt: z.string().datetime() }))
    .mutation(async ({ input, ctx }) => {
      const publishAt = new Date(input.publishAt);
      if (publishAt.getTime() <= Date.now()) throw new TRPCError({ code: "BAD_REQUEST", message: "공개 시각은 현재보다 미래여야 합니다." });
      const taskUid = crypto.randomUUID();
      const actorId = ctx.user?.openId ?? "firebase-admin";
      await createScheduledPublication({ taskUid, sceneId: input.sceneId, productIds: input.productIds, publishAt, timezone: "Asia/Seoul", status: "scheduled", createdBy: actorId });
      await createAuditLog({ actorId, actorEmail: ctx.user?.email ?? null, action: "scene_publication.schedule", entityType: "scene_publication", entityId: taskUid, afterJson: { sceneId: input.sceneId, productIds: input.productIds, publishAt: input.publishAt } });
      return { taskUid };
    }),
  operationNotes: firebaseAdminProcedure.input(z.object({ entityType: z.string().max(64), entityId: z.string().max(128) })).query(({ input, ctx }) => {
    const isMaster = ctx.user?.role === "president" || ctx.user?.role === "super_admin";
    if (input.entityType === "branch" && !isMaster && (!ctx.user?.branchId || input.entityId !== ctx.user.branchId)) {
      throw new TRPCError({ code: "FORBIDDEN", message: "타 지점 인수인계 메모는 조회할 수 없습니다." });
    }
    return listOperationNotes(input.entityType, input.entityId);
  }),
  addOperationNote: firebaseAdminProcedure.input(z.object({ entityType: z.string().max(64), entityId: z.string().max(128), body: z.string().min(1).max(2000) })).mutation(async ({ input, ctx }) => {
    const isMaster = ctx.user?.role === "president" || ctx.user?.role === "super_admin";
    if (input.entityType === "branch" && !isMaster && (!ctx.user?.branchId || input.entityId !== ctx.user.branchId)) {
      throw new TRPCError({ code: "FORBIDDEN", message: "타 지점 인수인계 메모는 작성할 수 없습니다." });
    }
    const authorId = ctx.user?.openId ?? "firebase-admin";
    await createOperationNote({ ...input, authorId });
    await createAuditLog({ actorId: authorId, actorEmail: ctx.user?.email ?? null, action: "operation_note.create", entityType: input.entityType, entityId: input.entityId, afterJson: { bodyLength: input.body.length } });
    return { success: true };
  }),
  acknowledgeOperationNote: firebaseAdminProcedure.input(z.object({ noteId: z.string().min(1) })).mutation(async ({ input, ctx }) => {
    const actorId = ctx.user?.openId ?? "firebase-admin";
    const { firestore } = await import("../_core/firestore.js");
    const isMaster = ctx.user?.role === "president" || ctx.user?.role === "super_admin";
    if (!isMaster) {
      const snap = await firestore.collection("operationNotes").doc(input.noteId).get();
      if (!snap.exists) throw new TRPCError({ code: "NOT_FOUND", message: "메모를 찾을 수 없습니다." });
      const data = snap.data();
      if (data?.entityType === "branch" && (!ctx.user?.branchId || data.entityId !== ctx.user.branchId)) {
        throw new TRPCError({ code: "FORBIDDEN", message: "타 지점 인수인계 메모는 확인할 수 없습니다." });
      }
    }
    await firestore.collection("operationNotes").doc(input.noteId).set({ acknowledgedBy: actorId, acknowledgedAt: new Date() }, { merge: true });
    return { success: true };
  }),
  tags: firebaseAdminProcedure.query(() => listCatalogTags()),
  createTag: firebaseAdminProcedure.input(z.object({ slug: z.string().min(1).max(96), label: z.string().min(1).max(96) })).mutation(async ({ input, ctx }) => { const actorId = ctx.user?.openId ?? "firebase-admin"; const tag = await createCatalogTag({ ...input, createdBy: actorId, active: 1 }); await createAuditLog({ actorId, actorEmail: ctx.user?.email ?? null, action: "tag.create", entityType: "tag", entityId: input.slug, afterJson: input }); return tag; }),
  updateTag: firebaseAdminProcedure.input(z.object({ id: z.string().min(1), label: z.string().min(1).max(96).optional(), active: z.number().int().min(0).max(1).optional() })).mutation(async ({ input, ctx }) => { const actorId = ctx.user?.openId ?? "firebase-admin"; const { id, ...patch } = input; await updateCatalogTag(id, patch); await createAuditLog({ actorId, actorEmail: ctx.user?.email ?? null, action: "tag.update", entityType: "tag", entityId: String(id), afterJson: patch }); return { success: true }; }),
});
