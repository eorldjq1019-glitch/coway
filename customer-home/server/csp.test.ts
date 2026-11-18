import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { CSP_DIRECTIVES, CSP_HEADER_VALUE } from "../shared/csp.js";
import { saveCspReport, getRecentCspViolationCount, maskIp } from "./db/cspReports.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

describe("M34f: CSP 강화 준비 및 무결성 검증 (csp.test.ts)", () => {
  it("shared/csp.ts 내 script-src에 'unsafe-inline'이 포함되지 않아야 한다", () => {
    // script-src에서 'unsafe-inline' 완전 제거 검증
    expect(CSP_DIRECTIVES.scriptSrc).not.toContain("'unsafe-inline'");
    expect(CSP_HEADER_VALUE).not.toMatch(/script-src[^;]*'unsafe-inline'/);
  });

  it("shared/csp.ts 내 정책에 'unsafe-eval'이 없어야 하고, report-uri 및 frame-ancestors가 올바르게 구성되어야 한다", () => {
    expect(CSP_HEADER_VALUE).not.toContain("'unsafe-eval'");
    expect(CSP_HEADER_VALUE).toContain("frame-ancestors 'none'");
    expect(CSP_HEADER_VALUE).toContain("report-uri /api/csp-report");
  });

  it("shared/csp.ts 내 styleSrc에 fonts.googleapis.com, fontSrc에 fonts.gstatic.com이 포함되어야 한다", () => {
    expect(CSP_DIRECTIVES.styleSrc).toContain("https://fonts.googleapis.com");
    expect(CSP_DIRECTIVES.fontSrc).toContain("https://fonts.gstatic.com");
    expect(CSP_HEADER_VALUE).toContain("https://fonts.googleapis.com");
    expect(CSP_HEADER_VALUE).toContain("https://fonts.gstatic.com");
  });

  it("shared/csp.ts 내 frame-src가 youtube-nocookie 와 reCAPTCHA 두 출처만 포함해야 한다", () => {
    expect((CSP_DIRECTIVES as any).frameSrc).toEqual([
      "https://www.youtube-nocookie.com",
      "https://www.google.com/recaptcha/",
      "https://recaptcha.google.com/recaptcha/",
    ]);
    expect(CSP_HEADER_VALUE).toContain("frame-src https://www.youtube-nocookie.com");
    expect(CSP_HEADER_VALUE).not.toMatch(/frame-src[^;]*https:\/\/www\.youtube\.com/);
  });

  it("shared/csp.ts 내 connectSrc에 reCAPTCHA 출처가 포함되고 CSP_HEADER_VALUE에 올바른 frame-src가 포함되어야 한다", () => {
    expect(CSP_DIRECTIVES.connectSrc).toContain("https://www.google.com/recaptcha/");
    expect(CSP_HEADER_VALUE).toContain(
      "frame-src https://www.youtube-nocookie.com https://www.google.com/recaptcha/ https://recaptcha.google.com/recaptcha/"
    );
  });

  it("shared/csp.ts 내 scriptSrc가 reCAPTCHA 출처를 포함하고 CSP_HEADER_VALUE의 script-src에 'unsafe-inline'이 포함되지 않아야 한다", () => {
    expect(CSP_DIRECTIVES.scriptSrc).toEqual([
      "'self'",
      "https://www.google.com/recaptcha/",
      "https://www.gstatic.com/recaptcha/",
      "https://www.googletagmanager.com",
    ]);
    expect(CSP_HEADER_VALUE).not.toMatch(/script-src[^;]*'unsafe-inline'/);
  });

  it("vercel.json 내 CSP 헤더 값이 shared/csp.ts 의 CSP_HEADER_VALUE 와 100% 일치해야 한다 (정책 드리프트 방지)", () => {
    const vercelPath = path.resolve(__dirname, "../vercel.json");
    const vercelConfig = JSON.parse(fs.readFileSync(vercelPath, "utf8"));

    const headerObj = vercelConfig.headers?.[0]?.headers?.find(
      (h: any) =>
        h.key === "Content-Security-Policy-Report-Only" ||
        h.key === "Content-Security-Policy"
    );

    expect(headerObj, "CSP 헤더가 vercel.json에 정의되어 있어야 합니다.").toBeDefined();
    expect(headerObj.value).toBe(CSP_HEADER_VALUE);
  });

  it("CSP 보고서 IP 마스킹 및 저장/카운트 로직 검증", async () => {
    expect(maskIp("123.45.67.89")).toBe("123.45.*.*");
    expect(maskIp("")).toBe("");

    const mockQuery: any = {
      where: () => mockQuery,
      orderBy: () => mockQuery,
      limit: () => mockQuery,
      get: () => Promise.resolve({ size: 3 }),
    };
    const mockDb = {
      collection: () => ({
        add: () => Promise.resolve({ id: "mock-csp-report-id" }),
        where: () => mockQuery,
        orderBy: () => mockQuery,
        limit: () => mockQuery,
      }),
    };

    const reportId = await saveCspReport(
      {
        report: { "blocked-uri": "http://evil.com/xss.js", "violated-directive": "script-src" },
        userAgent: "Mozilla/5.0 Test",
        ip: "123.45.67.89",
      },
      mockDb
    );

    expect(reportId).toBe("mock-csp-report-id");

    const count = await getRecentCspViolationCount(24, mockDb);
    expect(typeof count).toBe("number");
    expect(count).toBe(3);
  });
});
