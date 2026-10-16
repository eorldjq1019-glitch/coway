import { developerProcedure, router } from "../_core/trpc.js";
import { createAuditLog } from "../db.js";
import { getIndexNowStatus, pingIndexNow } from "../seo/indexNow.js";

export const seoAdminRouter = router({
  status: developerProcedure.query(async () => {
    return await getIndexNowStatus();
  }),

  pingNow: developerProcedure.mutation(async ({ ctx }) => {
    const res = await pingIndexNow({ manual: true });
    const actorId = ctx.user?.openId ?? "developer";
    const actorEmail = ctx.user?.email ?? null;

    try {
      await createAuditLog({
        actorId,
        actorEmail,
        action: ["seo", "indexnow", "ping"].join("."),
        entityType: "seo",
        entityId: "indexnow",
        afterJson: {
          status: res.status ?? (res.skipped ? `skipped:${res.skipped}` : (res.ok ? 200 : "unknown")),
          sent: res.sent ?? 0,
        },
      });
    } catch (_err) {
      // audit log non-blocking
    }

    return res;
  }),
});
