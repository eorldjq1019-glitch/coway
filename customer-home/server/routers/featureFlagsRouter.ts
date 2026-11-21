import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, publicProcedure, developerProcedure } from "../_core/trpc.js";
import { listFeatureFlags, setFeatureFlag, DEFAULT_FLAGS } from "../db/featureFlags.js";
import { createAuditLog } from "../db/admin.js";
import { isEmergencyExempt } from "../../shared/featureFlagWiring.js";

export const featureFlagsRouter = router({
  // 1. 공개 플래그 상태 조회 (고객용/상담사용 화면 분기용)
  publicFlags: publicProcedure.query(async () => {
    const all = await listFeatureFlags().catch(() => DEFAULT_FLAGS);
    const isEmergency = all.find(f => f.key === "emergency_killswitch")?.isEnabled ?? false;
    return {
      isEmergency,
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

  // 4. 개발자 전용 묶음 일괄 온오프(FLAGBULK1) — 키마다 toggle 과 같은 저장·감사 로그
  setMany: developerProcedure
    .input(z.object({ keys: z.array(z.string().min(1)).min(1).max(50), isEnabled: z.boolean() }))
    .mutation(async ({ input, ctx }) => {
      const actorId = ctx.user?.openId ?? "developer-master";
      const actorEmail = ctx.user?.email ?? "developer@coway.local";
      const keys = Array.from(new Set(input.keys));
      if (keys.includes("emergency_killswitch")) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "비상 스위치는 묶음 변경에 넣을 수 없습니다." });
      }
      const all = await listFeatureFlags();
      const unknown = keys.filter((k) => !all.some((f) => f.key === k));
      if (unknown.length > 0) {
        throw new TRPCError({ code: "BAD_REQUEST", message: `존재하지 않는 기능 키입니다: ${unknown.join(", ")}` });
      }
      const changed: string[] = [];
      const unchanged: string[] = [];
      for (const key of keys) {
        const current = all.find((f) => f.key === key);
        if (!current) {
          throw new TRPCError({ code: "BAD_REQUEST", message: `존재하지 않는 기능 키입니다: ${key}` });
        }
        if (Boolean(current.isEnabled) === input.isEnabled) {
          unchanged.push(key);
          continue;
        }
        try {
          await setFeatureFlag(key, input.isEnabled, actorEmail);
        } catch (err) {
          const reason = err instanceof Error ? err.message : String(err);
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: `일부만 바뀌었습니다(바뀐 것: ${changed.join(", ") || "없음"}). 실패: ${key} — ${reason}`,
          });
        }
        try {
          await createAuditLog({
            actorId,
            actorEmail,
            action: input.isEnabled ? "feature_flag.enable" : "feature_flag.disable",
            entityType: "system_feature_flag",
            entityId: key,
            afterJson: { key, isEnabled: input.isEnabled, bulk: true },
          });
        } catch (err) {
          const reason = err instanceof Error ? err.message : String(err);
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: `일부만 바뀌었습니다(바뀐 것: ${[...changed, key].join(", ")}). 감사 기록 실패: ${key} — ${reason}`,
          });
        }
        changed.push(key);
      }
      return { success: true, changed, unchanged };
    }),
});
