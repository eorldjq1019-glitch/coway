import type { CreateExpressContextOptions } from "@trpc/server/adapters/express";
import type { User } from "../db.js";
import { sdk } from "./sdk.js";

import { normalizeRole } from "./roles.js";

export type TrpcContext = {
  req: CreateExpressContextOptions["req"];
  res: CreateExpressContextOptions["res"];
  user: User | null;
};

export async function createContext(
  opts: CreateExpressContextOptions
): Promise<TrpcContext> {
  let user: User | null = null;

  try {
    user = await sdk.authenticateRequest(opts.req);
    if (user && user.role) {
      user.role = normalizeRole(user.role);
    }
  } catch (error) {
    // Authentication is optional for public procedures.
    user = null;
  }

  return {
    req: opts.req,
    res: opts.res,
    user,
  };
}
