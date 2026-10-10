import { describe, it, expect } from "vitest";
import { canEditUserName, canSetUserBranch } from "./adminUserPerms";

describe("adminUserPerms", () => {
  it("allows president to edit agent name", () => {
    expect(canEditUserName("president", "user_caller", "agent", "user_target")).toBe(true);
  });

  it("disallows president to edit president name", () => {
    expect(canEditUserName("president", "user_caller", "president", "user_target")).toBe(false);
  });

  it("disallows president to edit super_admin name", () => {
    expect(canEditUserName("president", "user_caller", "super_admin", "user_target")).toBe(false);
  });

  it("allows editing own name regardless of role", () => {
    expect(canEditUserName("agent", "user_self", "super_admin", "user_self")).toBe(true);
  });

  it("disallows agent to edit pending user name", () => {
    expect(canEditUserName("agent", "user_caller", "pending", "user_target")).toBe(false);
  });

  it("allows president to set manager branch", () => {
    expect(canSetUserBranch("president", "manager")).toBe(true);
  });

  it("disallows president to set president branch", () => {
    expect(canSetUserBranch("president", "president")).toBe(false);
  });

  it("allows super_admin to set president branch", () => {
    expect(canSetUserBranch("super_admin", "president")).toBe(true);
  });

  it("disallows manager to set agent branch", () => {
    expect(canSetUserBranch("manager", "agent")).toBe(false);
  });
});
