import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { rewriteRobotsSitemaps } from "./robotsSitemap.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const realRobotsPath = path.resolve(__dirname, "../client/public/robots.txt");

describe("rewriteRobotsSitemaps", () => {
  it("상대 두 줄 있는 실제 client/public/robots.txt -> 절대 두 줄만, 상대 줄 0", () => {
    const raw = fs.readFileSync(realRobotsPath, "utf8");
    const result = rewriteRobotsSitemaps(raw, "https://coway.cowaygoodlife.kr");
    expect(result).toContain("Sitemap: https://coway.cowaygoodlife.kr/sitemap.xml");
    expect(result).toContain("Sitemap: https://coway.cowaygoodlife.kr/sitemap-store.xml");
    expect(result).not.toContain("Sitemap: /sitemap.xml");
    expect(result).not.toContain("Sitemap: /sitemap-store.xml");
    const sitemapLines = result
      .split(/\r?\n/)
      .filter((line) => line.trim().toLowerCase().startsWith("sitemap:"));
    expect(sitemapLines.length).toBe(2);
  });

  it("siteUrl 끝 슬래시 https://a.kr/ -> https://a.kr/sitemap.xml", () => {
    const sample = "User-agent: *\nDisallow: /api";
    const result = rewriteRobotsSitemaps(sample, "https://a.kr/");
    expect(result).toContain("Sitemap: https://a.kr/sitemap.xml");
    expect(result).toContain("Sitemap: https://a.kr/sitemap-store.xml");
    expect(result).not.toContain("https://a.kr//");
  });

  it("siteUrl 빈 값 -> Sitemap 줄 0", () => {
    const sample = "User-agent: *\nDisallow: /api\nSitemap: /sitemap.xml\nSitemap: /sitemap-store.xml";
    const result = rewriteRobotsSitemaps(sample, "");
    const sitemapLines = result
      .split(/\r?\n/)
      .filter((line) => line.trim().toLowerCase().startsWith("sitemap:"));
    expect(sitemapLines.length).toBe(0);
    expect(result).toContain("User-agent: *");
    expect(result).toContain("Disallow: /api");
  });

  it("두 번 적용해도 결과 같음(멱등)", () => {
    const raw = fs.readFileSync(realRobotsPath, "utf8");
    const once = rewriteRobotsSitemaps(raw, "https://coway.cowaygoodlife.kr");
    const twice = rewriteRobotsSitemaps(once, "https://coway.cowaygoodlife.kr");
    expect(twice).toBe(once);
  });

  it("SITEMAP: 대문자 줄도 제거", () => {
    const sample = "User-agent: *\nSITEMAP: /old.xml\nDisallow: /api";
    const result = rewriteRobotsSitemaps(sample, "https://coway.cowaygoodlife.kr");
    expect(result).not.toContain("/old.xml");
    expect(result).toContain("Sitemap: https://coway.cowaygoodlife.kr/sitemap.xml");
    expect(result).toContain("Sitemap: https://coway.cowaygoodlife.kr/sitemap-store.xml");
    const sitemapLines = result
      .split(/\r?\n/)
      .filter((line) => line.trim().toLowerCase().startsWith("sitemap:"));
    expect(sitemapLines.length).toBe(2);
  });

  it("검색봇·학습봇 각각 명시 블록 존재 및 관리자/API/상담 경로 Disallow 유지", () => {
    const raw = fs.readFileSync(realRobotsPath, "utf8");
    const expectedAgents = [
      "Googlebot",
      "Yeti",
      "Bingbot",
      "OAI-SearchBot",
      "PerplexityBot",
      "Claude-SearchBot",
      "GPTBot",
      "ClaudeBot",
      "Google-Extended",
      "*",
    ];

    for (const agent of expectedAgents) {
      expect(raw).toContain(`User-agent: ${agent}`);
    }

    const blocks = raw.split(/(?=User-agent:)/g);
    for (const block of blocks) {
      if (!block.trim()) continue;
      expect(block).toContain("Disallow: /api");
      expect(block).toContain("Disallow: /my-consultation/");
      expect(block).toContain("Disallow: /partner/p/");
      expect(block).toContain("Disallow: /plan/");
      expect(block).toContain("Disallow: /confirm/");
    }
  });
});

