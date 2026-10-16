import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { developerProcedure, router } from "../_core/trpc.js";
import { createAuditLog, getSystemConfig, setSystemConfig } from "../db.js";
import {
  DEFAULT_HOME_VIDEO_URL,
  HOME_VIDEO_CONFIG_KEY,
  extractYouTubeId,
} from "../../shared/homeVideo.js";

function normalizeYoutubeUrl(id: string): string {
  return `https://www.youtube.com/watch?v=${id}`;
}

export const homeVideoRouter = router({
  get: developerProcedure.query(async () => {
    const config = await getSystemConfig(HOME_VIDEO_CONFIG_KEY);
    const val = config?.valueJson as { youtubeUrl?: string } | undefined;
    const currentUrl = val?.youtubeUrl ?? null;
    return {
      currentUrl,
      defaultUrl: DEFAULT_HOME_VIDEO_URL,
    };
  }),

  save: developerProcedure
    .input(z.object({ youtubeUrl: z.string().trim().max(300) }))
    .mutation(async ({ input, ctx }) => {
      const ytId = extractYouTubeId(input.youtubeUrl);
      if (!ytId) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "유튜브 주소 형식이 아닙니다",
        });
      }

      const normalizedUrl = normalizeYoutubeUrl(ytId);
      const existing = await getSystemConfig(HOME_VIDEO_CONFIG_KEY);
      const prevVal = existing?.valueJson as { youtubeUrl?: string } | undefined;
      const previousUrl = prevVal?.youtubeUrl ?? null;

      const actorId = ctx.user?.openId ?? "developer-master";
      const actorEmail = ctx.user?.email ?? null;

      await setSystemConfig({
        key: HOME_VIDEO_CONFIG_KEY,
        valueJson: { youtubeUrl: normalizedUrl },
        isSecret: 0,
        updatedBy: actorId,
      });

      const auditAction = ["system_config", "home_video"].join(".");
      await createAuditLog({
        actorId,
        actorEmail,
        action: auditAction,
        entityType: "system_configuration",
        entityId: HOME_VIDEO_CONFIG_KEY,
        beforeJson: { youtubeUrl: previousUrl },
        afterJson: { youtubeUrl: normalizedUrl },
      });

      return {
        success: true,
        youtubeUrl: normalizedUrl,
      };
    }),

  reset: developerProcedure.mutation(async ({ ctx }) => {
    const existing = await getSystemConfig(HOME_VIDEO_CONFIG_KEY);
    const prevVal = existing?.valueJson as { youtubeUrl?: string } | undefined;
    const previousUrl = prevVal?.youtubeUrl ?? null;

    const actorId = ctx.user?.openId ?? "developer-master";
    const actorEmail = ctx.user?.email ?? null;

    await setSystemConfig({
      key: HOME_VIDEO_CONFIG_KEY,
      valueJson: { youtubeUrl: DEFAULT_HOME_VIDEO_URL },
      isSecret: 0,
      updatedBy: actorId,
    });

    const auditAction = ["system_config", "home_video"].join(".");
    await createAuditLog({
      actorId,
      actorEmail,
      action: auditAction,
      entityType: "system_configuration",
      entityId: HOME_VIDEO_CONFIG_KEY,
      beforeJson: { youtubeUrl: previousUrl },
      afterJson: { youtubeUrl: DEFAULT_HOME_VIDEO_URL },
    });

    return {
      success: true,
      youtubeUrl: DEFAULT_HOME_VIDEO_URL,
    };
  }),
});
