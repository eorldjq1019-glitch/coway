import { z } from "zod"; import { TRPCError } from "@trpc/server";
import { FieldPath, Timestamp } from "firebase-admin/firestore";
import { firebaseAgentProcedure, router } from "../_core/trpc.js";
import { firestore } from "../_core/firestore.js";
import { CONSULTATIONS, consultationDoc } from "../db/collections.js";
import { markFirstContact } from "../db/firstContact.js";
import { createAuditLog } from "../db.js";
import { txAuditLog } from "../db/txAudit.js";
import { canChangeAssignee } from "../db/assignPermission.js";
import { assertTransition } from "../../shared/leadStage.js";
import { contractedAtPatch } from "../../shared/contractedAt.js";
import { isWonStage } from "../../shared/leadOutcome.js";
import { listNotificationsForOperator, markNotificationRead, markAllNotificationsRead } from "../db/notifications.js";
import { assertLeadAccess, assertLeadAccessById, resolveBranchScope, toLeadListItem } from "../leadAccessHelpers.js";
import { decryptLeadField, maskDisplayName } from "../db/leadCrypto.js";
import { isHiddenFromCustomerLeads } from "../leadSourceMatch.js";
import { isConsultationLockEnabled } from "../db/consultationLockFlag.js";
import { applyPartnerSourceQuery } from "../db/leadSourceQuery.js";
import { latestChange } from "../procedures/leadInboxLatest.js";
import {
  fetchLeadInboxPage,
  applyLeadFilters,
  buildLeadMemoryFilter,
  getAgentPendingCount,
  queryUnassignedLeads,
  queryMyLeads,
} from "../db/leadInboxPage.js";

export const leadInboxRouter = router({
  latestChange,
  list: firebaseAgentProcedure
    .input(z.object({
      updatedAfter: z.string().optional(), source: z.string().optional(),
      scope: z.enum(["my", "branch", "all", "unassigned"]).optional(), status: z.string().optional(),
      marketingConsent: z.boolean().optional(),
      cursor: z.object({
        updatedAt: z.string().datetime(),
        id: z.string().trim().min(1).max(200),
      }).optional(),
      pageSize: z.number().int().min(1).max(100).optional(),
    }).optional())
    .query(async ({ input, ctx }) => {
      const scope = resolveBranchScope(ctx.user, { scope: input?.scope });
      const keep = buildLeadMemoryFilter(input, ctx.user, ctx.user?.role === "agent");

      if (scope.kind === "unassigned") {
        return queryUnassignedLeads(firestore, input, buildLeadMemoryFilter(input), getAgentPendingCount(firestore, scope, ctx.user));
      } else if (input?.scope === "my" && ctx.user?.openId) {
        return queryMyLeads(ctx.user.openId, scope, input, buildLeadMemoryFilter(input), getAgentPendingCount(firestore, scope, ctx.user));
      } else {
        let query: FirebaseFirestore.Query = firestore.collection(CONSULTATIONS);
        if (scope.kind === "only") query = query.where("branchId", "==", scope.branchId);
        const baseQuery = applyPartnerSourceQuery(applyLeadFilters(query, input), input)
          .orderBy("updatedAt", "desc")
          .orderBy(FieldPath.documentId(), "desc");
        const pageRes = await fetchLeadInboxPage({
          baseQuery,
          cursor: input?.cursor,
          pageSize: input?.pageSize,
          keep,
        });
        const agentPendingCount = await getAgentPendingCount(firestore, scope, ctx.user);
        return {
          items: pageRes.docs.map(toLeadListItem),
          timestamp: new Date().toISOString(),
          agentPendingCount,
          nextCursor: pageRes.nextCursor,
          hasMore: pageRes.hasMore,
          truncated: false,
          scanCapped: pageRes.scanCapped,
        };
      }
    }),

  agentPendingCount: firebaseAgentProcedure.query(async ({ ctx }) => {
    const scope = resolveBranchScope(ctx.user);
    const count = await getAgentPendingCount(firestore, scope, ctx.user);
    return { count: count ?? 0 };
  }),

  updateStage: firebaseAgentProcedure
    .input(z.object({ id: z.string().min(1), stage: z.string().min(1), note: z.string().optional() }))
    .mutation(async ({ input, ctx }) => {
      const lead = await assertLeadAccessById(input.id, ctx.user), prevStage = lead.leadStage || "new";
      assertTransition(prevStage, input.stage);
      const isWonCancel = isWonStage(prevStage) && input.stage === "lost", trimmedNote = input.note?.trim() ?? "";
      if (isWonCancel && trimmedNote.length < 2) throw new TRPCError({ code: "BAD_REQUEST", message: "계약 취소 사유를 2자 이상 입력해야 합니다." });
      if (isWonCancel && (lead as any).rewardStatus) {
        const actorId = ctx.user?.openId ?? "agent", rStatus = (lead as any).rewardStatus;
        if (rStatus === "confirmed" || rStatus === "paid") {
          const { cancelConfirmedReward } = await import("../db/rewardPayout.js");
          await cancelConfirmedReward({ consultationId: input.id, actorId, reason: trimmedNote });
        } else if (rStatus === "requested" || rStatus === "approved") {
          const { voidReward } = await import("../db/rewardLedger.js");
          await voidReward({ consultationId: input.id, actorId, reason: trimmedNote, allowed: ["requested", "approved"] });
        }
      }
      const now = new Date();
      await consultationDoc(input.id).update({
        leadStage: input.stage, updatedAt: Timestamp.fromDate(now), lastActivityAt: Timestamp.fromDate(now),
        ...(input.stage === "won" ? { wonAt: Timestamp.fromDate(now) } : {}),
        ...contractedAtPatch(prevStage, input.stage, (lead as any).contractedAt, Timestamp.fromDate(now)),
      });
      try { await markFirstContact(input.id, now); } catch (e) { console.error("leadInbox.markFirstContact", e); }
      if (isWonCancel) {
        try {
          const { addCrmActivity } = await import("../db/crmActivities.js");
          await addCrmActivity({
            consultationId: input.id, type: "status_change", actorId: ctx.user?.openId ?? "agent",
            actorName: ctx.user?.name ?? ctx.user?.email ?? "상담원", note: `계약 취소: ${trimmedNote}`,
            metadata: { prevStage, nextStage: "lost", cancelReason: trimmedNote }, createdAt: now,
          });
        } catch (e) { console.error("leadInbox.addCrmActivity", e); }
      }
      try {
        await createAuditLog({
          actorId: ctx.user?.openId ?? "agent", actorEmail: ctx.user?.email ?? null,
          action: "lead.stage_change", entityType: "consultation", entityId: input.id,
          beforeJson: { stage: prevStage }, afterJson: { stage: input.stage, ...(isWonCancel ? { cancelReason: trimmedNote } : {}) },
        });
      } catch { /* 감사 실패가 본 작업을 막지 않는다 */ }
      return { success: true };
    }),

  consultationRequestsSince: firebaseAgentProcedure
    .input(z.object({ updatedAfter: z.string().optional() }))
    .query(async ({ input, ctx }) => {
      const scope = resolveBranchScope(ctx.user);
      let query: FirebaseFirestore.Query = firestore.collection(CONSULTATIONS);
      if (scope.kind === "only") query = query.where("branchId", "==", scope.branchId);
      if (input.updatedAfter && !isNaN(new Date(input.updatedAfter).getTime())) query = query.where("updatedAt", ">", Timestamp.fromDate(new Date(input.updatedAfter)));
      const snap = await query.orderBy("updatedAt", "desc").limit(100).get();
      return { items: snap.docs.filter((d: any) => !isHiddenFromCustomerLeads(d)).map(toLeadListItem), timestamp: new Date().toISOString() };
    }),

  notifications: firebaseAgentProcedure.query(async ({ ctx }) => {
    const actor = { openId: ctx.user?.openId ?? "anonymous", role: ctx.user?.role ?? "agent", branchId: ctx.user?.branchId ?? null };
    const list = await listNotificationsForOperator(actor);
    return list.map((item) => ({ ...item, isRead: item.readBy.includes(actor.openId) }));
  }),

  readNotification: firebaseAgentProcedure.input(z.object({ id: z.string().min(1) })).mutation(async ({ input, ctx }) => {
    await markNotificationRead(input.id, ctx.user?.openId ?? "anonymous");
    return { success: true };
  }),
  readAllNotifications: firebaseAgentProcedure.mutation(async ({ ctx }) => {
    const actor = { openId: ctx.user?.openId ?? "anonymous", role: ctx.user?.role ?? "agent", branchId: ctx.user?.branchId ?? null };
    return { success: true, markedCount: await markAllNotificationsRead(actor) };
  }),

  claimLead: firebaseAgentProcedure
    .input(z.object({ id: z.string().min(1) }))
    .mutation(async ({ input, ctx }) => {
      const actorId = ctx.user?.openId ?? "agent", actorName = ctx.user?.name ?? ctx.user?.email ?? "상담원";
      const lead = await assertLeadAccessById(input.id, ctx.user);
      if (lead.status === "cancelled" || lead.status === "completed") throw new TRPCError({ code: "BAD_REQUEST", message: "이미 취소되거나 완료된 상담은 선점할 수 없습니다." });
      const docRef = consultationDoc(input.id), now = Date.now(), lockOn = await isConsultationLockEnabled();
      const auditId = firestore.collection("auditLogs").doc().id;
      const maskedLabel = lead.name ? maskDisplayName(decryptLeadField(lead.name, false)) : undefined;
      const result = await firestore.runTransaction(async (tx) => {
        const snap = await tx.get(docRef);
        if (!snap.exists) throw new TRPCError({ code: "NOT_FOUND", message: "상담 내역을 찾을 수 없습니다." });
        const data = (snap.data() as Record<string, any>) || {};
        if (data.status === "cancelled" || data.status === "completed") throw new TRPCError({ code: "BAD_REQUEST", message: "이미 취소되거나 완료된 상담은 선점할 수 없습니다." });
        const curAssignee = [data.assigneeId, data.assignedToUserId].map((v) => (v != null ? String(v).trim() : "")).find((v) => v.length > 0) ?? null;
        if (curAssignee && curAssignee !== actorId) {
          if (!canChangeAssignee({ actorRole: ctx.user?.role, actorId, currentAssigneeId: curAssignee, nextAssigneeId: actorId })) {
            throw new TRPCError({ code: "FORBIDDEN", message: "다른 담당자에게 배정된 상담입니다. 팀장에게 재배정을 요청하세요." });
          }
        }
        assertLeadAccess(ctx.user, { ...data, id: input.id });
        const existingLock = data.lockedBy;
        if (existingLock && existingLock.openId !== actorId && lockOn) {
          const lockedTime = existingLock.lockedAt?.toMillis ? existingLock.lockedAt.toMillis() : new Date(existingLock.lockedAt).getTime();
          if ((now - lockedTime) / (1000 * 60) < 15) throw new TRPCError({ code: "CONFLICT", message: `이미 다른 상담원(${existingLock.name || "담당자"})이 선점 중입니다.` });
        }
        const lockPayload = { openId: actorId, name: actorName, lockedAt: Timestamp.fromMillis(now) };
        tx.update(docRef, { assigneeId: actorId, assignedToUserId: actorId, assignedAt: Timestamp.fromMillis(now), lockedBy: lockPayload, updatedAt: Timestamp.fromMillis(now) });
        txAuditLog(tx, auditId, {
          actorId, actorEmail: ctx.user?.email ?? null, action: "lead.claim", entityType: "consultation", entityId: input.id, entityLabel: maskedLabel,
          afterJson: { assigneeId: actorId, ...(curAssignee ? { previousAssigneeId: curAssignee } : {}) },
        });
        return { id: input.id, assigneeId: actorId, lockedBy: lockPayload };
      });
      return { success: true, ...result };
    }),

  processCancel: firebaseAgentProcedure.input(z.object({ id: z.string().min(1) })).mutation(async ({ input, ctx }) => {
    await assertLeadAccessById(input.id, ctx.user);
    return (await import("../db/consultations.js")).processConsultationCancel(input.id, ctx.user?.openId ?? "agent", ctx.user?.email);
  }),
  processDeletion: firebaseAgentProcedure.input(z.object({ id: z.string().min(1) })).mutation(async ({ input, ctx }) => {
    await assertLeadAccessById(input.id, ctx.user);
    return (await import("../db/consultations.js")).processConsultationDeletion(input.id, ctx.user?.openId ?? "agent", ctx.user?.email);
  }),
});
