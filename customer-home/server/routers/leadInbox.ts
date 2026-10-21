import { z } from "zod"; import { TRPCError } from "@trpc/server";
import { Timestamp } from "firebase-admin/firestore";
import { firebaseAgentProcedure, router } from "../_core/trpc.js";
import { firestore } from "../_core/firestore.js";
import { CONSULTATIONS, consultationDoc } from "../db/collections.js";
import { markFirstContact } from "../db/firstContact.js";
import { createAuditLog } from "../db.js";
import { assertTransition } from "../../shared/leadStage.js";
import { contractedAtPatch } from "../../shared/contractedAt.js";
import { isWonStage } from "../../shared/leadOutcome.js";
import { listNotificationsForOperator, markNotificationRead, markAllNotificationsRead } from "../db/notifications.js";
import { assertLeadAccessById, leadSourceChannel, resolveBranchScope, toLeadListItem } from "../leadAccessHelpers.js";
import { decryptLeadField, maskDisplayName } from "../db/leadCrypto.js";
import { sourceMatches, isPartnerApplication, isHiddenFromCustomerLeads } from "../leadSourceMatch.js";
import { isConsultationLockEnabled } from "../db/consultationLockFlag.js";
import { listMyLeadDocs } from "../db/leadInbox.js";
import { applyPartnerSourceQuery } from "../db/leadSourceQuery.js";
import { latestChange } from "../procedures/leadInboxLatest.js";

function applyLeadFilters(q: FirebaseFirestore.Query, input: any): FirebaseFirestore.Query {
  if (input?.status === "unassigned") q = q.where("assignedToUserId", "==", null);
  else if (input?.status === "in_progress") q = q.where("leadStage", "in", ["qualified", "consulting", "quote_sent", "installation_review", "submitted-to-hq", "hq-review", "contract-sent", "install-scheduled"]);
  else if (input?.status === "agent_pending_confirmation") q = q.where("status", "==", "agent_pending_confirmation");
  if (input?.updatedAfter && !isNaN(new Date(input.updatedAfter).getTime())) q = q.where("updatedAt", ">", Timestamp.fromDate(new Date(input.updatedAfter)));
  return q;
}

export const leadInboxRouter = router({
  latestChange,
  list: firebaseAgentProcedure
    .input(z.object({
      updatedAfter: z.string().optional(), source: z.string().optional(),
      scope: z.enum(["my", "branch", "all", "unassigned"]).optional(), status: z.string().optional(),
      marketingConsent: z.boolean().optional(),
    }).optional())
    .query(async ({ input, ctx }) => {
      const scope = resolveBranchScope(ctx.user, { scope: input?.scope });
      let rawDocs: any[];
      if (scope.kind === "unassigned") {
        const [snap1, snap2] = await Promise.all([
          applyLeadFilters(firestore.collection(CONSULTATIONS).where("branchId", "==", null), input).orderBy("updatedAt", "desc").limit(300).get(),
          applyLeadFilters(firestore.collection(CONSULTATIONS).where("branchId", "==", "unassigned"), input).orderBy("updatedAt", "desc").limit(300).get(),
        ]);
        const seen = new Set<string>();
        rawDocs = [...snap1.docs, ...snap2.docs].filter((d) => (seen.has(d.id) ? false : (seen.add(d.id), true)));
        const parseT = (d: any) => d.data()?.updatedAt?.toMillis ? d.data().updatedAt.toMillis() : (d.data()?.updatedAt ? new Date(d.data().updatedAt).getTime() : 0);
        rawDocs.sort((a, b) => parseT(b) - parseT(a));
        if (rawDocs.length > 300) rawDocs = rawDocs.slice(0, 300);
      } else if (input?.scope === "my" && ctx.user?.openId) {
        rawDocs = await listMyLeadDocs(ctx.user.openId, scope.kind === "only" ? scope.branchId : undefined, input?.updatedAfter);
      } else {
        let query: FirebaseFirestore.Query = firestore.collection(CONSULTATIONS);
        if (scope.kind === "only") query = query.where("branchId", "==", scope.branchId);
        const snap = await applyPartnerSourceQuery(applyLeadFilters(query, input), input).orderBy("updatedAt", "desc").limit(300).get();
        rawDocs = snap.docs;
      }
      rawDocs = rawDocs.filter((d: any) => d.data()?.isPurged !== true);
      if (input?.status) {
        rawDocs = rawDocs.filter((d: any) => {
          const data = d.data();
          if (input.status === "agent_pending_confirmation") return data?.status === "agent_pending_confirmation";
          if (input.status === "unassigned") return !data?.assigneeId && !data?.assignedToUserId && data?.status !== "agent_pending_confirmation";
          if (input.status === "in_progress") return (data?.assigneeId || data?.assignedToUserId) && data?.status !== "agent_pending_confirmation" && data?.status !== "completed" && data?.status !== "cancelled";
          return data?.status === input.status || data?.leadStage === input.status;
        });
      }
      if (input?.source === "partner") rawDocs = rawDocs.filter((d: any) => isPartnerApplication(d) && d.data()?.isPurged !== true && d.data()?.status !== "deleted");
      else if (input?.source) rawDocs = rawDocs.filter((d: any) => !isHiddenFromCustomerLeads(d) && sourceMatches(leadSourceChannel(d.data()?.source), input.source));
      else rawDocs = rawDocs.filter((d: any) => !isHiddenFromCustomerLeads(d));
      if (input?.marketingConsent) rawDocs = rawDocs.filter((d: any) => d.data()?.marketingConsentAt != null);

      let agentPendingCount = rawDocs.filter((d: any) => d.data()?.status === "agent_pending_confirmation").length;
      if (scope.kind !== "unassigned") {
        try {
          let countQ: FirebaseFirestore.Query = firestore.collection(CONSULTATIONS).where("status", "==", "agent_pending_confirmation");
          if (scope.kind === "only") countQ = countQ.where("branchId", "==", scope.branchId);
          agentPendingCount = (await (countQ as any).count().get()).data().count;
        } catch (e) { void e; }
      }
      return { items: rawDocs.map(toLeadListItem), timestamp: new Date().toISOString(), agentPendingCount };
    }),

  agentPendingCount: firebaseAgentProcedure.query(async ({ ctx }) => {
    const scope = resolveBranchScope(ctx.user);
    let q: FirebaseFirestore.Query = firestore.collection(CONSULTATIONS).where("status", "==", "agent_pending_confirmation");
    if (scope.kind === "only") q = q.where("branchId", "==", scope.branchId);
    try { return { count: (await (q as any).count().get()).data().count }; }
    catch { return { count: (await q.get()).size }; }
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
      const result = await firestore.runTransaction(async (tx) => {
        const snap = await tx.get(docRef);
        if (!snap.exists) throw new TRPCError({ code: "NOT_FOUND", message: "상담 내역을 찾을 수 없습니다." });
        const data = snap.data();
        if (data?.status === "cancelled" || data?.status === "completed") throw new TRPCError({ code: "BAD_REQUEST", message: "이미 취소되거나 완료된 상담은 선점할 수 없습니다." });
        const existingLock = data?.lockedBy;
        if (existingLock && existingLock.openId !== actorId && lockOn) {
          const lockedTime = existingLock.lockedAt?.toMillis ? existingLock.lockedAt.toMillis() : new Date(existingLock.lockedAt).getTime();
          if ((now - lockedTime) / (1000 * 60) < 15) throw new TRPCError({ code: "CONFLICT", message: `이미 다른 상담원(${existingLock.name || "담당자"})이 선점 중입니다.` });
        }
        const lockPayload = { openId: actorId, name: actorName, lockedAt: Timestamp.fromMillis(now) };
        tx.update(docRef, { assigneeId: actorId, assignedAt: Timestamp.fromMillis(now), lockedBy: lockPayload, updatedAt: Timestamp.fromMillis(now) });
        return { id: input.id, assigneeId: actorId, lockedBy: lockPayload };
      });
      const maskedLabel = lead.name ? maskDisplayName(decryptLeadField(lead.name, false)) : undefined;
      await createAuditLog({ actorId, actorEmail: ctx.user?.email ?? null, action: "lead.claim", entityType: "consultation", entityId: input.id, entityLabel: maskedLabel, afterJson: { assigneeId: actorId } });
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
