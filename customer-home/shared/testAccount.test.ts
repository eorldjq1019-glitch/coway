import { describe, it, expect } from "vitest";
import { isTestAccountEmail, isSystemUser } from "./testAccount";

describe("isSystemUser", () => {
  it("returns true when systemAccount is true", () => {
    expect(isSystemUser({ systemAccount: true })).toBe(true);
    expect(isSystemUser({ systemAccount: true, openId: "user123", email: "user@gmail.com" })).toBe(true);
  });

  it("returns true when email is .local domain", () => {
    expect(isSystemUser({ email: "qa@coway.local" })).toBe(true);
    expect(isSystemUser({ email: "  test@branch.local  " })).toBe(true);
    expect(isSystemUser({ email: "TEST@EXAMPLE.LOCAL" })).toBe(true);
  });

  it("returns true when openId starts with qa-system- (case-insensitive, trimmed)", () => {
    expect(isSystemUser({ openId: "qa-system-agent" })).toBe(true);
    expect(isSystemUser({ openId: "qa-system-manager" })).toBe(true);
    expect(isSystemUser({ openId: "QA-SYSTEM-BRANCH-MANAGER" })).toBe(true);
    expect(isSystemUser({ openId: "  qa-system-developer  " })).toBe(true);
  });

  it("returns false for regular staff and invalid prefixes", () => {
    expect(isSystemUser({ openId: "agent_123", email: "agent@gmail.com" })).toBe(false);
    expect(isSystemUser({ openId: "xqa-system-1" })).toBe(false);
    expect(isSystemUser({ openId: "user-qa-system-" })).toBe(false);
    expect(isSystemUser({ systemAccount: false, openId: "normal_user" })).toBe(false);
  });

  it("returns false for null or undefined or empty object", () => {
    expect(isSystemUser(null)).toBe(false);
    expect(isSystemUser(undefined)).toBe(false);
    expect(isSystemUser({})).toBe(false);
  });

  it("preserves isTestAccountEmail behavior", () => {
    expect(isTestAccountEmail("test@example.local")).toBe(true);
    expect(isTestAccountEmail("test@example.com")).toBe(false);
  });
});
