import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const vercel = JSON.parse(fs.readFileSync(path.resolve(here, "../vercel.json"), "utf-8"));
const csp: string = vercel.headers?.[0]?.headers?.find((h: { key: string }) => h.key === "Content-Security-Policy")?.value ?? "";
const connectSrc = (csp.match(/connect-src\s+([^;]+)/)?.[1] ?? "").split(/\s+/);

describe("CSPGA1 파트너스 GA4 수집 주소", () => {
  it("CSPGA1: connect-src 에 analytics.google.com·stats.g.doubleclick.net 이 있다", () => {
    expect(connectSrc).toContain("https://analytics.google.com");
    expect(connectSrc).toContain("https://stats.g.doubleclick.net");
  });
});
