import { describe, expect, it } from "vitest";
import { ROLE_RANK, normalizeRole } from "./roles.js";

describe("CL-C2: 지점장 등급 신설 — server/_core/roles 검증", () => {
  it("등급 순서: agent < manager < branch_manager < president < super_admin", () => {
    expect(ROLE_RANK.agent).toBeLessThan(ROLE_RANK.manager);
    expect(ROLE_RANK.manager).toBeLessThan(ROLE_RANK.branch_manager);
    expect(ROLE_RANK.branch_manager).toBeLessThan(ROLE_RANK.president);
    expect(ROLE_RANK.president).toBeLessThan(ROLE_RANK.super_admin);
  });

  it("president 가 branch_manager 보다 높다", () => {
    expect((ROLE_RANK.president ?? 0) > (ROLE_RANK.branch_manager ?? 0)).toBe(true);
  });

  it("branch_manager 가 manager 보다 높다", () => {
    expect((ROLE_RANK.branch_manager ?? 0) > (ROLE_RANK.manager ?? 0)).toBe(true);
  });

  it("정지 상태(rejected/revoked/resigned)는 모두 0", () => {
    expect(ROLE_RANK.rejected).toBe(0);
    expect(ROLE_RANK["revoked"]).toBe(0);
    expect(ROLE_RANK["resigned"]).toBe(0);
  });

  it("normalizeRole 이 branch_manager 를 그대로 통과시킨다", () => {
    expect(normalizeRole("branch_manager")).toBe("branch_manager");
  });
});
