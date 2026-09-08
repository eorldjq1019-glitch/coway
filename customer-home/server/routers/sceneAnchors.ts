import { router, publicProcedure, managerProcedure } from "../_core/trpc.js";
import { sceneAnchorSaveSchema } from "../../shared/sceneAnchorTypes.js";
import { listSceneAnchors, saveSceneAnchor } from "../db/sceneAnchors.js";
import { createAuditLog } from "../db.js";

export const sceneAnchorsRouter = router({
  /**
   * 고객 실사 화면이 읽는다. 값이 없으면 화면이 코드 상수를 쓰므로 공개로 둔다.
   * 개인정보가 아니라 화면 배치 좌표다.
   */
  list: publicProcedure.query(async () => {
    return listSceneAnchors();
  }),

  save: managerProcedure.input(sceneAnchorSaveSchema).mutation(async ({ input, ctx }) => {
    await saveSceneAnchor(input.key, input.anchor, ctx.user?.openId ?? null);
    await createAuditLog({
      actorId: ctx.user?.openId ?? "admin-system",
      actorEmail: ctx.user?.email ?? null,
      action: "scene_anchor.save",
      entityType: "sceneAnchor",
      entityId: input.key,
      beforeJson: null,
      afterJson: input.anchor,
    });
    return { success: true };
  }),
});
