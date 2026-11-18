import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ADMIN_NAV_ITEMS, getRoutesForRole } from "./live-routes.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const navSrc = fs.readFileSync(path.resolve(__dirname, "../../client/src/lib/adminNavGroups.ts"), "utf8");
const appMinRole = Object.fromEntries(
  [...navSrc.matchAll(/href: adminPath\("([^"]*)"\)[^}]*?minRole: "([a-z_]+)"/g)].map((m) => [m[1], m[2]]),
);

describe("실주행 점검 목록 ↔ 앱 메뉴 권한", () => {
  it("NS1: 앱 메뉴에서 minRole 을 20개 이상 읽는다(정규식이 깨지면 시험이 헛돌지 않게)", () => {
    expect(Object.keys(appMinRole).length).toBeGreaterThanOrEqual(20);
  });
  it("NS2: 두 목록에 모두 있는 주소는 minRole 이 같다", () => {
    const mismatches = ADMIN_NAV_ITEMS.filter((it) => it.href in appMinRole && appMinRole[it.href] !== it.minRole)
      .map((it) => `${it.href}: 앱=${appMinRole[it.href]} 점검=${it.minRole}`);
    expect(mismatches).toEqual([]);
  });
  it("NS3: 상담원 방문 목록에 /partner-referrals 가 없다", () => {
    expect(getRoutesForRole("agent")).not.toContain("/partner-referrals");
  });
  it("NS4: 팀장 방문 목록에는 /partner-referrals 가 있다", () => {
    expect(getRoutesForRole("manager")).toContain("/partner-referrals");
  });
});
