import { assertRateLimit } from "./rateLimit.js";

export async function assertPublicIpLimit(
  ctx: { req?: { ip?: string } },
  scope: string,
  maxRequests: number,
  windowMs: number
): Promise<void> {
  const ip = (ctx.req?.ip || "unknown").split(",")[0].trim();
  await assertRateLimit(`${scope}:${ip}`, { maxRequests, windowMs });
}
