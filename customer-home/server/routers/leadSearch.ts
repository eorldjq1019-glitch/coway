import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { agentProcedure, managerProcedure, developerProcedure, router } from "../_core/trpc.js";
import { firestore } from "../_core/firestore.js";
import { normalizePhone } from "../../shared/phone.js";
import { createAuditLog, getUserByOpenId } from "../db.js";
import { assertAssignableUser } from "../db/assignableGuard.js";
import { saveUserFilter, listUserFilters, deleteUserFilter } from "../db/savedFilters.js";
import { ENV } from "../_core/env.js";
import { captureServerError } from "../_core/monitoring.js";
import { assertLeadAccessById, checkLeadAccess, resolveBranchScope, toLeadListItem } from "../leadAccessHelpers.js";
import { canStatusTransition } from "../../shared/consultationTransitions.js";
import { assertTransition, LEAD_STAGES } from "../../shared/leadStage.js";
import { contractedAtPatch } from "../../shared/contractedAt.js";
import { decryptLeadContact, computePhoneHash } from "../db/leadCrypto.js";
import { isHiddenFromCustomerLeads } from "../leadSourceMatch.js";

export const leadSearchRouter = router({
  searchLeads: agentProcedure
    .input(z.object({ q: z.string().optional(), status: z.array(z.string()).optional(), assigneeId: z.string().optional(), from: z.string().datetime().optional(), to: z.string().datetime().optional(), limit: z.number().int().min(1).max(200).default(50) }))
    .query(async ({ input, ctx }) => {
      const branchScope = resolveBranchScope(ctx.user);
      let query = firestore.collection("consultationRequests") as FirebaseFirestore.Query;
      if (branchScope.kind === "only") query = query.where("branchId", "==", branchScope.branchId);
      const rawQ = input.q ? input.q.trim() : "", cleanQ = rawQ.replace(/[^0-9]/g, "");
      const isExactPhone = (cleanQ.length === 10 || cleanQ.length === 11) && /^\d+$/.test(cleanQ);
      let docs: FirebaseFirestore.QueryDocumentSnapshot[] = [], truncated = false;
      if (isExactPhone) {
        docs = (await query.where("phoneHash", "==", computePhoneHash(cleanQ)).get()).docs;
      } else {
        if (typeof (query as any).orderBy === "function") query = query.orderBy("createdAt", "desc");
        const snap = await query.limit(600).get();
        docs = snap.docs; truncated = docs.length >= 600;
      }
      const normQ = rawQ ? normalizePhone(rawQ) || rawQ.toLowerCase() : "";
      const fromDate = input.from ? new Date(input.from) : null, toDate = input.to ? new Date(input.to) : null;
      const filtered = docs
        .map((d) => {
          const data = d.data();
          const createdAt = data.createdAt?.toDate ? data.createdAt.toDate() : data.createdAt ? new Date(data.createdAt) : new Date();
          return decryptLeadContact({ id: d.id, ...data, createdAt }, false);
        })
        .filter((lead: any) => {
          if (isHiddenFromCustomerLeads(lead) || !checkLeadAccess(ctx.user, lead)) return false;
          if (input.assigneeId && (lead.assigneeId || lead.assignedToUserId) !== input.assigneeId) return false;
          if (normQ) {
            const leadPhone = normalizePhone(lead.phone || "") || lead.phone || "", leadName = (lead.name || "").toLowerCase();
            if (!leadPhone.includes(normQ) && !leadName.includes(normQ)) return false;
          }
          if (input.status && input.status.length > 0 && !input.status.includes(lead.leadStage || lead.status || "new")) return false;
          if (fromDate && lead.createdAt < fromDate) return false;
          if (toDate && lead.createdAt > toDate) return false;
          return true;
        }).slice(0, input.limit);
      return { items: filtered.map((l: any) => ({ ...toLeadListItem(l), customerName: toLeadListItem(l).name ?? l.name ?? "" })), truncated };
    }),

  bulkUpdate: managerProcedure
    .input(z.object({ ids: z.array(z.string()).min(1).max(100), assigneeId: z.string().optional(), status: z.string().optional(), tags: z.array(z.string()).optional() }))
    .mutation(async ({ input, ctx }) => {
      if (input.ids.length > 500) throw new TRPCError({ code: "BAD_REQUEST", message: "한 번에 최대 500건까지 일괄 수정할 수 있습니다." });
      const now = new Date(), updateData: Record<string, unknown> = { updatedAt: now };
      if (input.assigneeId) {
        await assertAssignableUser(input.assigneeId);
        const assignee = await getUserByOpenId(input.assigneeId);
        if (!assignee) throw new TRPCError({ code: "BAD_REQUEST", message: "담당자를 찾을 수 없습니다" });
        updateData.assigneeId = input.assigneeId; updateData.assigneeName = assignee.name ?? null; updateData.assignedToUserId = input.assigneeId;
      }
      const isStage = (LEAD_STAGES as readonly string[]).includes(input.status ?? "");
      if (input.status && !isStage) updateData.status = input.status;
      await Promise.all(input.ids.map((id) => assertLeadAccessById(id, ctx.user)));
      const actorId = ctx.user?.openId ?? "manager";
      const actorEmail = ctx.user?.email ?? null;
      const { validIds, stageChanges } = await firestore.runTransaction(async (tx) => {
        const docRefs = input.ids.map((id) => firestore.collection("consultationRequests").doc(id));
        const snapshots = await tx.getAll(...docRefs);
        if (input.status) {
          for (const snap of snapshots) {
            if (!snap.exists) continue;
            if (isStage) {
              const currentStage = snap.data()?.leadStage || "new";
              try {
                assertTransition(currentStage, input.status);
              } catch {
                throw new TRPCError({ code: "CONFLICT", message: `'${currentStage}'에서 '${input.status}'(으)로 바꿀 수 없는 상담이 있습니다` });
              }
            } else {
              const currentStatus = snap.data()?.status || "new";
              if (currentStatus === "agent_pending_confirmation" && input.status === "confirmed") {
                throw new TRPCError({ code: "CONFLICT", message: "고객 확인 대기 건은 고객 본인 확인을 통해서만 확정할 수 있습니다." });
              }
              if (!canStatusTransition(currentStatus, input.status)) throw new TRPCError({ code: "CONFLICT", message: `상태를 '${currentStatus}'에서 '${input.status}'(으)로 변경할 수 없습니다.` });
            }
          }
        }
        const validIds: string[] = [];
        const stageChanges: Array<{ id: string; prevStage: string }> = [];
        for (let i = 0; i < snapshots.length; i++) {
          const snap = snapshots[i];
          if (!snap.exists) continue;
          const patch: Record<string, unknown> = { ...updateData };
          if (input.status && isStage) {
            patch.leadStage = input.status;
            patch.lastActivityAt = now;
            if (input.status === "won") patch.wonAt = now;
            Object.assign(patch, contractedAtPatch(snap.data()?.leadStage || "new", input.status, snap.data()?.contractedAt, now));
          }
          if (input.tags && input.tags.length > 0) {
            const currentTags = Array.isArray(snap.data()?.tags) ? snap.data()!.tags : [];
            patch.tags = Array.from(new Set([...currentTags, ...input.tags]));
          }
          const docId = snap.id || input.ids[i];
          tx.update(docRefs[i], patch);
          validIds.push(docId);
          if (input.status && isStage) stageChanges.push({ id: docId, prevStage: snap.data()?.leadStage || "new" });
        }
        return { validIds, stageChanges };
      });
      await Promise.all(validIds.map((id) => createAuditLog({ actorId, action: "consultation.bulk_update", entityType: "consultation", entityId: id, afterJson: { assigneeId: input.assigneeId, status: input.status, tags: input.tags, updatedAt: now.toISOString() } }).catch((e) => captureServerError(e, { stage: "leadSearch.bulkUpdateAudit" }))));
      if (input.status && isStage) {
        await Promise.all(stageChanges.map(({ id, prevStage }) => createAuditLog({ action: "lead.stage_change", entityType: "consultation", entityId: id, beforeJson: { stage: prevStage }, afterJson: { stage: input.status, bulk: true }, actorId, actorEmail }).catch((e) => captureServerError(e, { stage: "leadSearch.bulkUpdateStageAudit" }))));
      }
      return { success: true, updatedCount: validIds.length };
    }),

  saveFilter: agentProcedure
    .input(z.object({ name: z.string().min(1).max(50), criteria: z.record(z.string(), z.unknown()) }))
    .mutation(async ({ input, ctx }) => ({ success: true, filterId: await saveUserFilter({ userId: ctx.user?.openId ?? "", name: input.name, criteria: input.criteria }) })),

  listFilters: agentProcedure.query(async ({ ctx }) => listUserFilters(ctx.user?.openId ?? "")),

  deleteFilter: agentProcedure
    .input(z.object({ filterId: z.string() }))
    .mutation(async ({ input, ctx }) => {
      await deleteUserFilter(ctx.user?.openId ?? "", input.filterId);
      try { await createAuditLog({ actorId: ctx.user?.openId ?? "agent", actorEmail: (ctx.user as any)?.email ?? null, action: "lead_filter.delete", entityType: "saved_filter", entityId: input.filterId, afterJson: { filterId: input.filterId } }); } catch (e) { captureServerError(e, { stage: "leadSearch.deleteFilterAudit" }); }
      return { success: true };
    }),

  systemStatus: developerProcedure.query(async () => {
    let backupData: any = null, syncFailures: any[] = [], syncCount: number | null = 0, statusError = false;
    try {
      const [backupDoc, syncFailuresSnap, countSnap] = await Promise.all([firestore.collection("system_meta").doc("backups").get(), firestore.collection("sync_failures").orderBy("createdAt", "desc").limit(5).get(), firestore.collection("sync_failures").count().get()]);
      backupData = backupDoc.exists ? backupDoc.data() : null;
      syncCount = countSnap.data().count;
      syncFailures = syncFailuresSnap.docs.map((d) => { const data = d.data(); const at = data?.createdAt ?? data?.failedAt; return { id: d.id, stage: String(data?.stage ?? ""), reason: String(data?.message ?? data?.reason ?? data?.errorMessage ?? ""), failedAt: at?.toDate ? at.toDate().toISOString() : String(at ?? ""), retryCount: Number(data?.attempts ?? data?.retryCount ?? 0) }; });
    } catch (e) { captureServerError(e, { stage: "leadSearch.systemStatus" }); statusError = true; syncCount = null; }
    return { ...(statusError ? { statusError: true } : {}), lastBackupAt: backupData?.lastBackupAt ? (backupData.lastBackupAt.toDate?.() || new Date(backupData.lastBackupAt)).toISOString() : null, backupStatus: backupData?.status || null, syncFailuresCount: syncCount, recentSyncFailures: syncFailures, health: { status: "ok", hasR2: !!(ENV.r2AccountId && ENV.r2BucketName), hasRedis: !!(ENV.upstashRedisRestUrl && ENV.upstashRedisRestToken) } };
  }),
});
