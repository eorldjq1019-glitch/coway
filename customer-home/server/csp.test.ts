import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

describe("M30: Content-Security-Policy (CSP) 보안 정책 검증 (csp.test.ts)", () => {
  it("vercel.json 내 CSP 정책이 'unsafe-eval'을 포함하지 않고, frame-ancestors 'none'을 포함해야 한다", () => {
    const vercelPath = path.resolve(__dirname, "../vercel.json");
    const vercelConfig = JSON.parse(fs.readFileSync(vercelPath, "utf8"));

    const headerObj = vercelConfig.headers?.[0]?.headers?.find(
      (h: any) =>
        h.key === "Content-Security-Policy-Report-Only" ||
        h.key === "Content-Security-Policy"
    );

    expect(headerObj, "CSP 헤더가 vercel.json에 정의되어 있어야 합니다.").toBeDefined();
    const policy = headerObj.value;

    expect(policy).not.toContain("'unsafe-eval'");
    expect(policy).toContain("frame-ancestors 'none'");
    expect(policy).toContain("default-src 'self'");
  });
});
