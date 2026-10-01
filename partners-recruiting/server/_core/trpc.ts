import { initTRPC } from "@trpc/server";
import superjson from "superjson";
import type { TrpcContext } from "./context.js";
import { formatTrpcError } from "./errorFormat.js";

const t = initTRPC.context<TrpcContext>().create({
  transformer: superjson,
  errorFormatter: ({ shape, error }) => formatTrpcError(shape, error),
});

export const router = t.router;
export const publicProcedure = t.procedure;

