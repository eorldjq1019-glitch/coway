import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { resolve } from "path";

describe("zod jitless mode source inspection", () => {
  it("client/src/main.tsx has zod jitless in the first two lines", () => {
    const filePath = resolve(__dirname, "../client/src/main.tsx");
    const content = readFileSync(filePath, "utf-8");
    const lines = content.split(/\r?\n/).map((l) => l.trim());
    expect(lines[0]).toBe('import { z } from "zod";');
    expect(lines[1]).toContain("z.config");
    expect(lines[1]).toContain("jitless: true");
  });

  it("server/_core/index.ts has zod jitless in the first two lines", () => {
    const filePath = resolve(__dirname, "./_core/index.ts");
    const content = readFileSync(filePath, "utf-8");
    const lines = content.split(/\r?\n/).map((l) => l.trim());
    expect(lines[0]).toBe('import { z } from "zod";');
    expect(lines[1]).toContain("z.config");
    expect(lines[1]).toContain("jitless: true");
  });
});
