import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import {
  ON_DEMAND_REFETCH,
  onDemandRefetch,
  CUSTOMER_STALE_TIMES,
} from "./customerRefetch";

describe("customerRefetch on-demand options", () => {
  it("ON_DEMAND_REFETCH 옵션이 시간 주기 폴링을 끄고 탭 복귀·마운트 시 재조회하도록 설정되어 있다", () => {
    expect(ON_DEMAND_REFETCH.refetchInterval).toBe(false);
    expect(ON_DEMAND_REFETCH.refetchIntervalInBackground).toBe(false);
    expect(ON_DEMAND_REFETCH.refetchOnWindowFocus).toBe(true);
    expect(ON_DEMAND_REFETCH.refetchOnMount).toBe(true);
    expect(ON_DEMAND_REFETCH.staleTime).toBe(30000);
  });

  it("CUSTOMER_STALE_TIMES 상수 및 onDemandRefetch 함수가 올바른 staleTime을 반환한다", () => {
    expect(CUSTOMER_STALE_TIMES.FEATURE_FLAGS).toBe(30 * 1000); // 30초 (사장님 11-21 스위치 반영 단축)
    expect(CUSTOMER_STALE_TIMES.PORTAL).toBe(30 * 1000); // 30초
    expect(CUSTOMER_STALE_TIMES.PORTAL_MESSAGES).toBe(30 * 1000); // 30초
    expect(CUSTOMER_STALE_TIMES.FAMILY_VOTES).toBe(30 * 1000); // 30초

    const custom = onDemandRefetch(10000);
    expect(custom.refetchInterval).toBe(false);
    expect(custom.refetchIntervalInBackground).toBe(false);
    expect(custom.refetchOnWindowFocus).toBe(true);
    expect(custom.refetchOnMount).toBe(true);
    expect(custom.staleTime).toBe(10000);
  });

  it("고객 경로 4곳 및 관련 하위 컴포넌트에 숫자 refetchInterval이 0건이다", () => {
    const srcDir = path.resolve(__dirname, "..");
    const targetFiles: string[] = [
      path.join(srcDir, "pages", "CustomerPortal.tsx"),
      path.join(srcDir, "hooks", "useFeatureFlags.ts"),
    ];

    function collectFiles(dir: string) {
      if (!fs.existsSync(dir)) return;
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          collectFiles(full);
        } else if (entry.isFile() && (entry.name.endsWith(".ts") || entry.name.endsWith(".tsx"))) {
          targetFiles.push(full);
        }
      }
    }

    collectFiles(path.join(srcDir, "components", "portal"));
    collectFiles(path.join(srcDir, "components", "home"));

    expect(targetFiles.length).toBeGreaterThan(10);

    const numericIntervalRegex = /refetchInterval\s*:\s*\d+/;
    const violations: { file: string; match: string }[] = [];

    for (const filePath of targetFiles) {
      const content = fs.readFileSync(filePath, "utf8");
      const match = content.match(numericIntervalRegex);
      if (match) {
        violations.push({
          file: path.relative(srcDir, filePath).replace(/\\/g, "/"),
          match: match[0],
        });
      }
    }

    expect(violations).toEqual([]);
  });

  it("useFeatureFlags.ts에 관리자 폴링 헬퍼(usePollInterval, ADMIN_POLL_INTERVALS)가 남아있지 않다", () => {
    const hookPath = path.resolve(__dirname, "../hooks/useFeatureFlags.ts");
    const content = fs.readFileSync(hookPath, "utf8");
    expect(content).not.toContain("usePollInterval");
    expect(content).not.toContain("ADMIN_POLL_INTERVALS");
  });
});
