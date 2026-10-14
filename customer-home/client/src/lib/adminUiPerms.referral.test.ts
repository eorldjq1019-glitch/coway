import { describe, it, expect } from "vitest";
import { canPickReferralPartner } from "./adminUiPerms";

describe("canPickReferralPartner", () => {
  it("returns false for agent, undefined, empty string", () => {
    expect(canPickReferralPartner("agent")).toBe(false);
    expect(canPickReferralPartner(undefined)).toBe(false);
    expect(canPickReferralPartner("")).toBe(false);
  });

  it("returns true for manager, branch_manager, president, super_admin", () => {
    expect(canPickReferralPartner("manager")).toBe(true);
    expect(canPickReferralPartner("branch_manager")).toBe(true);
    expect(canPickReferralPartner("president")).toBe(true);
    expect(canPickReferralPartner("super_admin")).toBe(true);
  });
});
