import { describe, it, expect } from "vitest";
import { isSystemUser, isTestAccountEmail } from "./db/systemUser.js";

describe("partners-recruiting isSystemUser", () => {
  it("systemAccount === true", () => {
    expect(isSystemUser({ systemAccount: true })).toBe(true);
  });

  it(".local email", () => {
    expect(isSystemUser({ email: "test@branch.local" })).toBe(true);
  });

  it("openId starts with qa-system- (case-insensitive, trimmed)", () => {
    expect(isSystemUser({ openId: "qa-system-agent" })).toBe(true);
    expect(isSystemUser({ openId: "  QA-SYSTEM-MANAGER  " })).toBe(true);
  });

  it("regular user is false", () => {
    expect(isSystemUser({ openId: "user-123", email: "user@gmail.com" })).toBe(false);
    expect(isSystemUser({ openId: "xqa-system-1" })).toBe(false);
  });

  it("null / undefined / empty", () => {
    expect(isSystemUser(null)).toBe(false);
    expect(isSystemUser(undefined)).toBe(false);
    expect(isSystemUser({})).toBe(false);
  });

  it("isTestAccountEmail works", () => {
    expect(isTestAccountEmail("test@branch.local")).toBe(true);
    expect(isTestAccountEmail("test@branch.com")).toBe(false);
  });
});
