import { describe, it, expect, vi } from "vitest";
import { authRouter } from "./misc.js";

describe("misc.ts (authRouter)", () => {
  it("authRouter는 me와 logout 프로시저를 정상 정의하고 있다", () => {
    expect(authRouter._def.procedures.me).toBeDefined();
    expect(authRouter._def.procedures.logout).toBeDefined();
  });

  it("misc.ts는 analyticsRouter를 더 이상 export하지 않는다", async () => {
    const miscModule = await import("./misc.js");
    expect((miscModule as any).analyticsRouter).toBeUndefined();
  });
});
