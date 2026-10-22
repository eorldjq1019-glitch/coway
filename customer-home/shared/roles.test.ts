import { describe, expect, it } from "vitest";
import { ROLE_RANK, normalizeRole, USER_ROLES } from "./roles.js";
import { ROLE_RANK as SERVER_ROLE_RANK } from "../server/_core/roles.js";

describe("A2: 역할 서열 및 단일 정본 검증 (roles.test.ts)", () => {
  it("서열 상수 정본 일치: pending 0, rejected 0, agent 1, manager 2, branch_manager 3, president 4, super_admin 5", () => {
    expect(ROLE_RANK.pending).toBe(0);
    expect(ROLE_RANK.rejected).toBe(0);
    expect(ROLE_RANK.agent).toBe(1);
    expect(ROLE_RANK.manager).toBe(2);
    expect(ROLE_RANK.branch_manager).toBe(3);
    expect(ROLE_RANK.president).toBe(4);
    expect(ROLE_RANK.super_admin).toBe(5);
  });

  it("rejected 역할 랭크가 0이어야 함 (상담원 메뉴 노출 방지)", () => {
    expect(ROLE_RANK["rejected"]).toBe(0);
    expect((ROLE_RANK["rejected"] ?? 0) < (ROLE_RANK["agent"] ?? 0)).toBe(true);
  });

  it("서버 _core/roles.ts와 shared/roles.ts의 ROLE_RANK가 동일 참조/정본이어야 함", () => {
    expect(SERVER_ROLE_RANK).toEqual(ROLE_RANK);
    expect(SERVER_ROLE_RANK.rejected).toBe(0);
    expect(SERVER_ROLE_RANK.super_admin).toBe(5);
  });

  it("normalizeRole이 developer를 super_admin으로 매핑하고 기본값을 pending으로 설정", () => {
    expect(normalizeRole("developer")).toBe("super_admin");
    expect(normalizeRole(null)).toBe("pending");
    expect(normalizeRole(undefined)).toBe("pending");
    expect(normalizeRole("agent")).toBe("agent");
  });

  it("USER_ROLES 배열에 7개 역할 포함", () => {
    expect(USER_ROLES).toEqual(["pending", "rejected", "agent", "manager", "branch_manager", "president", "super_admin"]);
  });

  it("FIELD_STAFF_ROLES 및 CONSULTATION_ROLES 정확한 배열 단언", async () => {
    const rolesModule = await import("./roles.js");
    expect((rolesModule as any).FIELD_STAFF_ROLES).toEqual(["agent", "manager", "branch_manager"]);
    expect(rolesModule.CONSULTATION_ROLES).toEqual([
      "agent",
      "manager",
      "branch_manager",
      "president",
      "super_admin",
    ]);
  });
});
