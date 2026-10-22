import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const customerHomeRoot = path.resolve(__dirname, "..");
const vercelConfigPath = path.join(customerHomeRoot, "vercel.json");

function readVercelConfig(): Record<string, any> {
  const raw = fs.readFileSync(vercelConfigPath, "utf-8");
  return JSON.parse(raw);
}

describe("vercel.json configuration integrity guard", () => {
  it("functions의 모든 키는 실제 존재하는 서버리스 함수 파일과 매칭되어야 한다", () => {
    const config = readVercelConfig();
    expect(config.functions).toBeDefined();

    const functionKeys = Object.keys(config.functions || {});
    expect(functionKeys.length).toBeGreaterThan(0);

    for (const pattern of functionKeys) {
      // customer-home 디렉토리 기준으로 glob 매칭 실행
      const matches = fs.globSync(pattern, { cwd: customerHomeRoot });
      expect(
        matches.length,
        `vercel.json functions 패턴 "${pattern}"에 매칭되는 파일이 없습니다. (Vercel 배포 실패 방지)`,
      ).toBeGreaterThan(0);
    }
  });

  it("api/**/*.ts 패턴은 실제 진입점 api/index.ts와 매칭되어야 한다", () => {
    const config = readVercelConfig();
    const pattern = "api/**/*.ts";
    expect(config.functions[pattern]).toBeDefined();

    const matches = fs.globSync(pattern, { cwd: customerHomeRoot }).map((p) => p.replace(/\\/g, "/"));
    expect(matches).toContain("api/index.ts");
  });

  it("Vercel Hobby 플랜 배포 실패 방지: crons 키가 완전히 부재해야 한다", () => {
    const config = readVercelConfig();
    expect(config.crons).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(config, "crons")).toBe(false);
  });

  it("과거 배포 실패 원인: api/cron/aggregate-daily.ts 가 functions에 없어야 한다", () => {
    const config = readVercelConfig();
    expect(config.functions["api/cron/aggregate-daily.ts"]).toBeUndefined();

    // 해당 파일이 존재하지 않는 것도 재확인 (Vercel doesn't match any Serverless Functions 오류 원인)
    const deadMatches = fs.globSync("api/cron/aggregate-daily.ts", { cwd: customerHomeRoot });
    expect(deadMatches).toHaveLength(0);
  });

  it("dependabot.yml은 보안 업데이트 전용으로 open-pull-requests-limit: 0이어야 한다", () => {
    const repoRoot = path.resolve(customerHomeRoot, "..");
    const dependabotPath = path.join(repoRoot, ".github/dependabot.yml");
    expect(fs.existsSync(dependabotPath)).toBe(true);

    const content = fs.readFileSync(dependabotPath, "utf-8");
    expect(content).toContain("open-pull-requests-limit: 0");
    expect(content).toContain("security updates");

    const limitMatches = content.match(/open-pull-requests-limit:\s*(\d+)/g) || [];
    expect(limitMatches.length).toBeGreaterThanOrEqual(2);
    for (const match of limitMatches) {
      const val = Number(match.split(":")[1]?.trim());
      expect(val).toBe(0);
    }
  });

  it("firebase.json이 가리키는 모든 파일은 실제 디렉토리에 실존해야 한다", () => {
    const customerHomeFbJson = path.join(customerHomeRoot, "firebase.json");
    expect(fs.existsSync(customerHomeFbJson)).toBe(false);
    const rootFbJson = path.join(customerHomeRoot, "../firebase.json");
    expect(fs.existsSync(rootFbJson)).toBe(true);
    const fbConfig = JSON.parse(fs.readFileSync(rootFbJson, "utf-8"));
    if (fbConfig.firestore) {
      for (const [key, relPath] of Object.entries(fbConfig.firestore)) {
        if (typeof relPath === "string") {
          const targetPath = path.join(customerHomeRoot, "..", relPath);
          expect(
            fs.existsSync(targetPath),
            `firebase.json의 firestore.${key}가 가리키는 파일(${relPath})이 존재하지 않습니다.`
          ).toBe(true);
        }
      }
    }
  });

  it("CSP-RO 헤더에 fonts.googleapis.com 및 fonts.gstatic.com이 포함되어야 한다", () => {
    const config = readVercelConfig();
    const allHeaders = config.headers?.[0]?.headers || [];
    const cspHeader = allHeaders.find(
      (h: any) =>
        h.key === "Content-Security-Policy-Report-Only" ||
        h.key === "Content-Security-Policy"
    );
    expect(cspHeader).toBeDefined();
    expect(cspHeader.value).toContain("https://fonts.googleapis.com");
    expect(cspHeader.value).toContain("https://fonts.gstatic.com");
  });

  it("vercel.json CSP 헤더에 frame-src https://www.youtube-nocookie.com 이 포함되어야 한다", () => {
    const config = readVercelConfig();
    const allHeaders = config.headers?.[0]?.headers || [];
    const cspHeader = allHeaders.find(
      (h: any) =>
        h.key === "Content-Security-Policy-Report-Only" ||
        h.key === "Content-Security-Policy"
    );
    expect(cspHeader).toBeDefined();
    expect(cspHeader.value).toContain("frame-src https://www.youtube-nocookie.com");
  });
});
