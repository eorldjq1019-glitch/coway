import { describe, expect, it } from "vitest";
import { createContext } from "./_core/context.js";
import * as trpcModule from "./_core/trpc.js";
import { appRouter } from "./routers.js";

describe("admin/OAuth removal regression test", () => {
  it("always sets user to null in createContext", async () => {
    const ctx = await createContext({ req: {} as any, res: {} as any });
    expect(ctx.user).toBeNull();
  });

  it("does not export adminProcedure or staffProcedure from trpc", () => {
    expect(trpcModule).not.toHaveProperty("adminProcedure");
    expect(trpcModule).not.toHaveProperty("staffProcedure");
  });

  it("does not have admin router in appRouter", () => {
    expect(appRouter._def.procedures).not.toHaveProperty("admin");
    expect((appRouter as any).admin).toBeUndefined();
  });
});
