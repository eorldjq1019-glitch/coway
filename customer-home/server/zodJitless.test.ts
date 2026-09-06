import { describe, it, expect } from "vitest";
import { z } from "zod";

describe("zod jitless mode", () => {
  it("zod globalConfig jitless should be true", () => {
    z.config({ jitless: true });
    expect((z as any).core?.globalConfig?.jitless).toBe(true);
  });
});
