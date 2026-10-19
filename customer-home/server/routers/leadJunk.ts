import { z } from "zod";
import { router, developerProcedure } from "../_core/trpc.js";
import { consultationDoc } from "../db/collections.js";
import { isContractLead, purgeLeadImmediately } from "../db/retention.js";
import { ensureAuditOnce } from "../db/consultationGuards.js";
import { firestore } from "../_core/firestore.js";

const removeJunkInputSchema = z.object({
  ids: z.array(z.string().min(1)).min(1).max(50),
  reason: z.enum(["test", "spam", "duplicate"]),
  memo: z.string().max(200).optional(),
});

export type LeadJunkRemoveResult = {
  id: string;
  result: "not_found" | "contract_kept" | "already" | "removed" | "error";
};

const ACTION_LEAD_REMOVE_JUNK = "lead.remove_junk" as const;

export const leadJunkRouter = router({
  remove: developerProcedure
    .input(removeJunkInputSchema)
    .mutation(async ({ input, ctx }) => {
      const actorId = ctx.user?.openId ?? "developer";
      const actorEmail = ctx.user?.email ?? null;
      const uniqueIds = Array.from(new Set(input.ids));

      const results: LeadJunkRemoveResult[] = [];

      for (const id of uniqueIds) {
        try {
          const docRef = consultationDoc(id);
          const snap = await docRef.get();
          if (!snap.exists) {
            results.push({ id, result: "not_found" });
            continue;
          }
          const data = snap.data();
          if (isContractLead(data)) {
            results.push({ id, result: "contract_kept" });
            continue;
          }
          if (data?.isPurged === true) {
            const isJunkPurged = typeof data?.purgedReason === "string" && data.purgedReason.includes("junk_");
            if (isJunkPurged) {
              const auditDocRef = firestore.collection("auditLogs").doc(`${id}_junk_remove`);
              const auditSnap = await auditDocRef.get();
              const hasAudit = auditSnap.exists;
              const hasJunkReason = Boolean(data.junkReason);

              if (!hasJunkReason || !hasAudit) {
                if (!hasJunkReason) {
                  await docRef.update({ junkReason: input.reason });
                }
                if (!hasAudit) {
                  await ensureAuditOnce(`${id}_junk_remove`, {
                    actorId,
                    actorEmail,
                    action: ACTION_LEAD_REMOVE_JUNK,
                    entityType: "consultation",
                    entityId: id,
                    afterJson: {
                      reason: input.reason,
                      memo: input.memo ?? null,
                    },
                    createdAt: new Date(),
                  });
                }
                results.push({ id, result: "removed" });
                continue;
              }
            }
            results.push({ id, result: "already" });
            continue;
          }

          await purgeLeadImmediately(id, {
            reason: `junk_${input.reason}`,
            actorId,
          });
          await docRef.update({ junkReason: input.reason });
          await ensureAuditOnce(`${id}_junk_remove`, {
            actorId,
            actorEmail,
            action: ACTION_LEAD_REMOVE_JUNK,
            entityType: "consultation",
            entityId: id,
            afterJson: {
              reason: input.reason,
              memo: input.memo ?? null,
            },
            createdAt: new Date(),
          });
          results.push({ id, result: "removed" });
        } catch (err) {
          console.error(`[leadJunk.remove] failed for id=${id}`, err);
          results.push({ id, result: "error" });
        }
      }

      const removed = results.filter((r) => r.result === "removed").length;
      const kept = results.filter((r) => r.result === "contract_kept").length;
      const failed = results.filter((r) => r.result === "error").length;

      return { results, removed, kept, failed };
    }),
});
