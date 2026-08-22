import { z } from "zod";
import { ENV } from "../_core/env.js";
import { firebaseAdminProcedure, publicProcedure, router } from "../_core/trpc.js";
import { createAuditLog, listAllSystemConfigs, listPublicSystemConfigs, setSystemConfig } from "../db.js";

export const systemConfigsRouter = router({
  public: publicProcedure.query(async () => {
    return listPublicSystemConfigs();
  }),
  list: firebaseAdminProcedure.query(async ({ ctx }) => {
    const allConfigs = await listAllSystemConfigs();
    const isSuperAdmin = ctx.user?.role === "super_admin" || ctx.user?.openId === ENV.ownerOpenId;
    return allConfigs.map((cfg) => {
      if (cfg.isSecret === 1 && !isSuperAdmin) {
        return { ...cfg, valueJson: { masked: true, message: "최고 관리자만 열람할 수 있습니다." } };
      }
      return cfg;
    });
  }),
  save: firebaseAdminProcedure
    .input(
      z.object({
        key: z.string().min(1).max(64),
        valueJson: z.unknown(),
        isSecret: z.number().int().default(0),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const isSuperAdmin = ctx.user?.role === "super_admin" || ctx.user?.openId === ENV.ownerOpenId;
      const isSecretConfig =
        input.isSecret === 1 ||
        input.key.includes("api") ||
        input.key.includes("sms") ||
        input.key.includes("kakao");
      if (isSecretConfig && !isSuperAdmin) {
        throw new Error("[보안 차단] API 키 및 외부 서비스 연동 설정은 최고 관리자만 수정할 수 있습니다.");
      }
      const actorId = ctx.user?.openId ?? "firebase-admin";
      await setSystemConfig({
        key: input.key,
        valueJson: input.valueJson,
        isSecret: input.isSecret,
        updatedBy: actorId,
      });
      await createAuditLog({
        actorId,
        actorEmail: ctx.user?.email ?? null,
        action: "system_config.save",
        entityType: "system_configuration",
        entityId: input.key,
        afterJson: { isSecret: input.isSecret, key: input.key },
      });
      return { success: true };
    }),
});
