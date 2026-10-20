import { z } from "zod";
import { router, publicProcedure, developerProcedure } from "../_core/trpc.js";
import { listFeatureFlags, setFeatureFlag, DEFAULT_FLAGS } from "../db/featureFlags.js";
import { createAuditLog } from "../db/admin.js";
import { isEmergencyExempt } from "../../shared/featureFlagWiring.js";
import { getSavingModeState } from "../capacity/savingMode.js";

export const featureFlagsRouter = router({
  // 1. 공개 플래그 상태 조회 (고객용/상담사용 화면 분기용)
  publicFlags: publicProcedure.query(async () => {
    const all = await listFeatureFlags().catch(() => DEFAULT_FLAGS);
    const isEmergency = all.find(f => f.key === "emergency_killswitch")?.isEnabled ?? false;
    let savingMode = false;
    try {
      const state = await getSavingModeState(undefined, false);
      savingMode = Boolean(state?.on);
    } catch (err) {
      void err;
      savingMode = false;
    }
    return {
      isEmergency,
      savingMode,
      flags: all
        .filter((f) => !f.hiddenFromPublic)
        .map(f => ({
          key: f.key,
          isEnabled: isEmergency && !isEmergencyExempt(f.key) ? false : f.isEnabled,
          disabledMessage: f.disabledMessage,
        })),
    };
  }),

  // 2. 개발자 전용 전체 기능 목록 및 세부 정보 조회
  listAll: developerProcedure.query(async () => {
    return listFeatureFlags();
  }),

  // 3. 개발자 전용 기능 실시간 온오프 토글 및 WORM 감사로그 기록
  toggle: developerProcedure
    .input(
      z.object({
        key: z.string().min(1),
        isEnabled: z.boolean(),
        disabledMessage: z.string().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const actorId = ctx.user?.openId ?? "developer-master";
      const actorEmail = ctx.user?.email ?? "developer@coway.local";

      const updated = await setFeatureFlag(
        input.key,
        input.isEnabled,
        actorEmail,
        input.disabledMessage
      );

      // WORM 불변 감사로그 적재
      await createAuditLog({
        actorId,
        actorEmail,
        action: input.isEnabled ? "feature_flag.enable" : "feature_flag.disable",
        entityType: "system_feature_flag",
        entityId: input.key,
        afterJson: {
          key: input.key,
          isEnabled: input.isEnabled,
          disabledMessage: input.disabledMessage,
        },
      });

      return { success: true, flag: updated };
    }),
});
