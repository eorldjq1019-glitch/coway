import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const vercelConfigPath = path.join(path.resolve(__dirname, ".."), "vercel.json");

describe("COOPHDR1 vercel.json COOP 헤더", () => {
  it("전 경로 헤더에 Cross-Origin-Opener-Policy same-origin 이 정확히 1개 있다", () => {
    const config = JSON.parse(fs.readFileSync(vercelConfigPath, "utf-8"));
    const allPaths = config.headers.find((h: { source: string }) => h.source === "/(.*)");
    const coop = allPaths.headers.filter((h: { key: string }) => h.key === "Cross-Origin-Opener-Policy");
    expect(coop).toHaveLength(1);
    expect(coop[0].value).toBe("same-origin");
  });
});
