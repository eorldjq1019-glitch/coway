import { TRPCError } from "@trpc/server";
import { partnerSiteSettingsInputSchema } from "./partnerSchemas.js";

const FALLBACK = "설정 값 형식을 확인해 주세요.";

export function assertSiteSettingsInput(input: Record<string, unknown>): void {
  const { shape } = partnerSiteSettingsInputSchema;
  const checks = [
    input.kakaoChannelUrl !== undefined && shape.kakaoChannelUrl.safeParse(input.kakaoChannelUrl),
    input.messagingProvider !== undefined && shape.messagingProvider.safeParse(input.messagingProvider),
  ];
  for (const r of checks) {
    if (r && !r.success) throw new TRPCError({ code: "BAD_REQUEST", message: r.error.issues[0]?.message ?? FALLBACK });
  }
}
