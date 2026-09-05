import { describe, it, expect } from "vitest";
import { canResetMfa, normalizeRole, MFA_RESET_ROLES } from "./_core/roles.js";

describe("canResetMfa permission rules (M53-A)", () => {
  it("MFA_RESET_ROLES contains super_admin, president, developer", () => {
    expect(MFA_RESET_ROLES).toContain("super_admin");
    expect(MFA_RESET_ROLES).toContain("president");
    expect(MFA_RESET_ROLES).toContain("developer");
  });

  it("normalizeRole maps developer to super_admin", () => {
    expect(normalizeRole("developer")).toBe("super_admin");
    expect(normalizeRole("super_admin")).toBe("super_admin");
    expect(normalizeRole("president")).toBe("president");
    expect(normalizeRole("manager")).toBe("manager");
    expect(normalizeRole("agent")).toBe("agent");
  });

  // 표 테스트: president -> manager O
  it("president -> manager O (성공)", () => {
    expect(
      canResetMfa(
        { openId: "pres_1", role: "president" },
        { openId: "mgr_1", role: "manager" }
      )
    ).toBe(true);
    expect(canResetMfa("president", "manager")).toBe(true);
  });

  // 표 테스트: president -> super_admin X (실패)
  it("president -> super_admin X (거부)", () => {
    expect(
      canResetMfa(
        { openId: "pres_1", role: "president" },
        { openId: "super_1", role: "super_admin" }
      )
    ).toBe(false);
    expect(canResetMfa("president", "super_admin")).toBe(false);
  });

  // 표 테스트: president -> 본인 X (실패)
  it("president -> 본인 X (거부)", () => {
    expect(
      canResetMfa(
        { openId: "pres_1", role: "president" },
        { openId: "pres_1", role: "president" }
      )
    ).toBe(false);
  });

  // 표 테스트: super_admin -> president O (성공)
  it("super_admin -> president O (성공)", () => {
    expect(
      canResetMfa(
        { openId: "super_1", role: "super_admin" },
        { openId: "pres_1", role: "president" }
      )
    ).toBe(true);
    expect(canResetMfa("super_admin", "president")).toBe(true);
  });

  // 표 테스트: 기존 developer 문서 -> super_admin으로 취급
  it("기존 developer 문서 -> super_admin으로 취급되어 president가 리셋 불가, developer는 president 리셋 가능", () => {
    // president -> developer (developer is treated as super_admin -> forbidden)
    expect(
      canResetMfa(
        { openId: "pres_1", role: "president" },
        { openId: "dev_1", role: "developer" }
      )
    ).toBe(false);

    // developer (actor) -> president (developer is super_admin -> allowed)
    expect(
      canResetMfa(
        { openId: "dev_1", role: "developer" },
        { openId: "pres_1", role: "president" }
      )
    ).toBe(true);

    // developer -> self X
    expect(
      canResetMfa(
        { openId: "dev_1", role: "developer" },
        { openId: "dev_1", role: "developer" }
      )
    ).toBe(false);
  });

  it("사장은 다른 사장 및 상담원도 리셋 가능", () => {
    expect(
      canResetMfa(
        { openId: "pres_1", role: "president" },
        { openId: "pres_2", role: "president" }
      )
    ).toBe(true);
    expect(
      canResetMfa(
        { openId: "pres_1", role: "president" },
        { openId: "agent_1", role: "agent" }
      )
    ).toBe(true);
  });

  it("팀장(manager) 및 상담원(agent)은 어떤 경우에도 리셋 불가", () => {
    expect(canResetMfa("manager", "agent")).toBe(false);
    expect(canResetMfa("agent", "agent")).toBe(false);
  });
});
