import { z } from "zod";
import { publicProcedure, router } from "../_core/trpc.js";
import { assertRateLimit } from "../rateLimit.js";
import {
  sendPortalMessage,
  listPortalMessages,
  markPortalMessagesAsRead,
} from "../db/portalMessages.js";

export const portalMessagesRouter = router({
  send: publicProcedure
    .input(
      z.object({
        consultationId: z.string().min(1),
        sender: z.enum(["customer", "agent"]),
        senderName: z.string().min(1).max(64).default("고객"),
        text: z.string().trim().min(1).max(1000),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const ip = (ctx.req?.ip || "unknown").split(",")[0].trim();
      await assertRateLimit(`portal_msg:${ip}`, { maxRequests: 20, windowMs: 15 * 60 * 1000 });
      return await sendPortalMessage(input.consultationId, input);
    }),

  list: publicProcedure
    .input(z.object({ consultationId: z.string().min(1) }))
    .query(async ({ input }) => {
      return await listPortalMessages(input.consultationId);
    }),

  markRead: publicProcedure
    .input(
      z.object({
        consultationId: z.string().min(1),
        reader: z.enum(["customer", "agent"]),
      })
    )
    .mutation(async ({ input }) => {
      return await markPortalMessagesAsRead(input.consultationId, input.reader);
    }),
});

export default portalMessagesRouter;
