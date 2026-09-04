import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { agentProcedure, managerProcedure, router } from "../_core/trpc.js";
import { firestore } from "../_core/firestore.js";
import { normalizePhone } from "../../shared/phone.js";
import { createAuditLog } from "../db.js";
import { saveUserFilter, listUserFilters, deleteUserFilter } from "../db/savedFilters.js";
import { ENV } from "../_core/env.js";
import { captureServerError } from "../_core/monitoring.js";

export const leadSearchRouter = router({
  searchLeads: agentProcedure
    .input(
      z.object({
        q: z.string().optional(),
        status: z.array(z.string()).optional(),
        assigneeId: z.string().optional(),
        from: z.string().datetime().optional(),
        to: z.string().datetime().optional(),
        limit: z.number().int().min(1).max(200).default(50),
      })
    )
    .query(async ({ input, ctx }) => {
      const user = ctx.user!;
      const isSuper = user.role === "president" || user.role === "developer" || user.role === "super_admin";
      let query = firestore.collection("consultationRequests") as FirebaseFirestore.Query;

      // 1. 지점 스코프 격리
      if (!isSuper && user.branchId) {
        query = query.where("branchId", "==", user.branchId);
      } else if (!isSuper && user.role === "agent") {
        query = query.where("assigneeId", "==", user.openId);
      }

      if (input.assigneeId) {
        query = query.where("assigneeId", "==", input.assigneeId);
      }

      const snap = await query.limit(input.limit * 2).get();
      const normQ = input.q ? normalizePhone(input.q) || input.q.trim().toLowerCase() : "";
      const fromDate = input.from ? new Date(input.from) : null;
      const toDate = input.to ? new Date(input.to) : null;

      const results = snap.docs
        .map((d) => {
          const data = d.data();
          const createdAt = data.createdAt?.toDate ? data.createdAt.toDate() : data.createdAt ? new Date(data.createdAt) : new Date();
          return { id: d.id, ...data, createdAt };
        })
        .filter((lead: any) => {
          // 검색어 필터 (정규화 전화번호 또는 이름 prefix/includes)
          if (normQ) {
            const leadPhone = normalizePhone(lead.phone || "") || lead.phone || "";
            const leadName = (lead.name || "").toLowerCase();
            if (!leadPhone.includes(normQ) && !leadName.includes(normQ)) return false;
          }
          // 상태 다중 필터
          if (input.status && input.status.length > 0) {
            if (!input.status.includes(lead.leadStage || "new")) return false;
          }
          // 기간 필터
          if (fromDate && lead.createdAt < fromDate) return false;
          if (toDate && lead.createdAt > toDate) return false;

          return true;
        })
        .slice(0, input.limit);

      return results;
    }),

  bulkUpdate: managerProcedure
    .input(
      z.object({
        ids: z.array(z.string()).min(1).max(100),
        assigneeId: z.string().optional(),
        status: z.string().optional(),
        tags: z.array(z.string()).optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const now = new Date();
      const updateData: Record<string, unknown> = {
        updatedAt: now,
      };
      if (input.assigneeId) updateData.assigneeId = input.assigneeId;
      if (input.status) updateData.leadStage = input.status;

      let updatedCount = 0;
      for (const id of input.ids) {
        const docRef = firestore.collection("consultationRequests").doc(id);
        const docSnap = await docRef.get();
        if (!docSnap.exists) continue;

        const currentData = docSnap.data() || {};
        // 지점 스코프 검증: 관리자 지점과 일치해야 함
        if (ctx.user!.branchId && currentData.branchId && currentData.branchId !== ctx.user!.branchId) {
          continue;
        }

        const patch = { ...updateData };
        if (input.tags && input.tags.length > 0) {
          const currentTags = Array.isArray(currentData.tags) ? currentData.tags : [];
          patch.tags = Array.from(new Set([...currentTags, ...input.tags]));
        }

        await docRef.set(patch, { merge: true });
        updatedCount++;

        // 일괄 WORM 감사로그 전건 기록
        await createAuditLog({
          actorId: ctx.user!.openId,
          action: "consultation.bulk_update",
          entityType: "consultation",
          entityId: id,
          afterJson: {
            assigneeId: input.assigneeId,
            status: input.status,
            tags: input.tags,
            updatedAt: now.toISOString(),
          },
        }).catch((e) => {
          captureServerError(e, { stage: "leadSearch.bulkUpdateAudit" });
        });
      }

      return { success: true, updatedCount };
    }),

  saveFilter: agentProcedure
    .input(
      z.object({
        name: z.string().min(1).max(50),
        criteria: z.record(z.string(), z.unknown()),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const id = await saveUserFilter({
        userId: ctx.user!.openId,
        name: input.name,
        criteria: input.criteria,
      });
      return { success: true, filterId: id };
    }),

  listFilters: agentProcedure.query(async ({ ctx }) => {
    return listUserFilters(ctx.user!.openId);
  }),

  deleteFilter: agentProcedure
    .input(z.object({ filterId: z.string() }))
    .mutation(async ({ input, ctx }) => {
      await deleteUserFilter(ctx.user!.openId, input.filterId);
      return { success: true };
    }),

  systemStatus: agentProcedure.query(async () => {
    let backupData: any = null;
    let syncFailures: any[] = [];
    try {
      const [backupDoc, syncFailuresSnap] = await Promise.all([
        firestore.collection("system_meta").doc("backups").get(),
        firestore.collection("sync_failures").limit(5).get(),
      ]);
      backupData = backupDoc.exists ? backupDoc.data() : null;
      syncFailures = syncFailuresSnap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          stage: String(data?.stage ?? ""),
          reason: String(data?.reason ?? data?.errorMessage ?? ""),
          failedAt: data?.failedAt?.toDate ? data.failedAt.toDate().toISOString() : String(data?.failedAt ?? ""),
          retryCount: Number(data?.retryCount ?? 0),
        };
      });
    } catch (e) {
      captureServerError(e, { stage: "leadSearch.systemStatus" });
    }

    const hasR2 = !!(ENV.r2AccountId && ENV.r2BucketName);
    const hasRedis = !!(ENV.upstashRedisRestUrl && ENV.upstashRedisRestToken);

    return {
      lastBackupAt: backupData?.lastBackupAt
        ? (backupData.lastBackupAt.toDate?.() || new Date(backupData.lastBackupAt)).toISOString()
        : null,
      backupStatus: backupData?.status || "healthy",
      syncFailuresCount: syncFailures.length,
      recentSyncFailures: syncFailures,
      health: {
        status: "ok",
        hasR2,
        hasRedis,
      },
    };
  }),
});
