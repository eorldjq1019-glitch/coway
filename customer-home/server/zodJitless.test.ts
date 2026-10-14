import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { resolve } from "path";

describe("zod jitless mode source inspection", () => {
  it("client/src/zodJitless.ts has zod jitless config and main.tsx imports it first", () => {
    const zodJitlessPath = resolve(__dirname, "../client/src/zodJitless.ts");
    const zodJitlessContent = readFileSync(zodJitlessPath, "utf-8");
    const zodJitlessLines = zodJitlessContent.split(/\r?\n/).map((l) => l.trim());
    expect(zodJitlessLines[0]).toBe('import { z } from "zod";');
    expect(zodJitlessLines[1]).toContain("z.config");
    expect(zodJitlessLines[1]).toContain("jitless: true");

    const mainPath = resolve(__dirname, "../client/src/main.tsx");
    const mainContent = readFileSync(mainPath, "utf-8");
    const mainLines = mainContent.split(/\r?\n/).map((l) => l.trim());
    expect(mainLines[0]).toBe('import "./zodJitless";');
  });

  it("server/_core/index.ts has zod jitless in the first two lines", () => {
    const filePath = resolve(__dirname, "./_core/index.ts");
    const content = readFileSync(filePath, "utf-8");
    const lines = content.split(/\r?\n/).map((l) => l.trim());
    expect(lines[0]).toBe('import { z } from "zod";');
    expect(lines[1]).toContain("z.config");
    expect(lines[1]).toContain("jitless: true");
  });

  it("client/src/admin-main.tsx imports zodJitless first", () => {
    const adminMainPath = resolve(__dirname, "../client/src/admin-main.tsx");
    const adminMainContent = readFileSync(adminMainPath, "utf-8");
    const adminMainLines = adminMainContent.split(/\r?\n/).map((l) => l.trim());
    expect(adminMainLines[0]).toBe('import "./zodJitless";');
  });
});
