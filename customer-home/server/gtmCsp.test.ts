import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { CSP_DIRECTIVES, CSP_HEADER_VALUE } from "../shared/csp";

const html = fs.readFileSync(path.resolve(__dirname, "../client/index.html"), "utf8");
const directive = (name: string) => (CSP_HEADER_VALUE.split("; ").find((d) => d.startsWith(name + " ")) ?? "");

describe("GTM 만 보안 정책에서 허용", () => {
  it("GTM1: 고객 index.html 에 src 없는 인라인 script 가 없다", () => {
    const inline = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>/g)].map((m) => m[0]);
    expect(inline).toEqual([]);
  });
  it("GTM2: gtm-init.js 가 gtm.js 보다 먼저 온다", () => {
    const init = html.indexOf('<script src="/gtm-init.js"></script>');
    const gtm = html.indexOf("https://www.googletagmanager.com/gtm.js?id=GTM-WD772LDG");
    expect(init).toBeGreaterThan(-1);
    expect(gtm).toBeGreaterThan(init);
  });
  it("GTM3: gtm-init.js 가 dataLayer 에 gtm.start 를 넣는다", () => {
    const js = fs.readFileSync(path.resolve(__dirname, "../client/public/gtm-init.js"), "utf8");
    expect(js).toContain("window.dataLayer = window.dataLayer || [];");
    expect(js).toContain('"gtm.start"');
    expect(js).toContain('event: "gtm.js"');
  });
  it("GTM4: script-src 에 googletagmanager 는 있고 unsafe-inline·unsafe-eval 은 없다", () => {
    expect(CSP_DIRECTIVES.scriptSrc).toContain("https://www.googletagmanager.com");
    expect(directive("script-src")).toContain("https://www.googletagmanager.com");
    expect(directive("script-src")).not.toContain("'unsafe-inline'");
    expect(CSP_HEADER_VALUE).not.toContain("'unsafe-eval'");
  });
  it("GTM6: connect-src 에 GA4 수집 주소 analytics.google.com·stats.g.doubleclick.net 이 있다 (CSPGA1)", () => {
    for (const src of ["https://analytics.google.com", "https://stats.g.doubleclick.net"]) {
      expect(CSP_DIRECTIVES.connectSrc).toContain(src);
      expect(directive("connect-src").split(" ")).toContain(src);
    }
  });
  it("GTM5: connect-src 에 GTM·GA4 수집 출처가 있다", () => {
    for (const src of ["https://www.googletagmanager.com", "https://*.google-analytics.com", "https://*.analytics.google.com"]) {
      expect(CSP_DIRECTIVES.connectSrc).toContain(src);
      expect(directive("connect-src")).toContain(src);
    }
  });
});
