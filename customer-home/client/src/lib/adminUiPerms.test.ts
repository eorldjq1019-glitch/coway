import { describe, it, expect } from "vitest";
import {
  canResetUserMfa,
  canChangeUserRole,
  canBulkUpdate,
  canIssueCalendarToken,
  canSeeComplianceFlags,
  canForceUnlock,
  canOpenDeveloperConsole,
  canPickLeadBranch,
  canForceLogout,
} from "./adminUiPerms";

describe("adminUiPerms", () => {
  describe("canResetUserMfa", () => {
    it("allows super_admin to reset agent mfa", () => {
      expect(canResetUserMfa("super_admin", "u_super", "agent", "u_target")).toBe(true);
    });

    it("allows president to reset manager mfa", () => {
      expect(canResetUserMfa("president", "u_pres", "manager", "u_target")).toBe(true);
    });

    it("disallows president to reset branch_manager mfa", () => {
      expect(canResetUserMfa("president", "u_pres", "branch_manager", "u_target")).toBe(false);
    });

    it("disallows super_admin to reset super_admin mfa", () => {
      expect(canResetUserMfa("super_admin", "u_super1", "super_admin", "u_super2")).toBe(false);
    });

    it("disallows self mfa reset", () => {
      expect(canResetUserMfa("super_admin", "u_same", "agent", "u_same")).toBe(false);
      expect(canResetUserMfa("president", "u_same", "agent", "u_same")).toBe(false);
    });

    it("disallows manager or agent caller", () => {
      expect(canResetUserMfa("manager", "u_mgr", "agent", "u_target")).toBe(false);
      expect(canResetUserMfa("agent", "u_agent", "agent", "u_target")).toBe(false);
    });
  });

  describe("canChangeUserRole", () => {
    it("allows president to change manager role in same branch", () => {
      expect(
        canChangeUserRole("president", "u_pres", "b1", "manager", "u_target", "b1"),
      ).toBe(true);
    });

    it("allows super_admin to change president role across different branches", () => {
      expect(
        canChangeUserRole("super_admin", "u_super", "b1", "president", "u_pres", "b2"),
      ).toBe(true);
    });

    it("disallows president to change president role", () => {
      expect(
        canChangeUserRole("president", "u_pres1", "b1", "president", "u_pres2", "b1"),
      ).toBe(false);
    });

    it("disallows self role change", () => {
      expect(
        canChangeUserRole("super_admin", "u_self", "b1", "manager", "u_self", "b1"),
      ).toBe(false);
    });

    it("disallows target super_admin role change", () => {
      expect(
        canChangeUserRole("super_admin", "u_super1", "b1", "super_admin", "u_super2", "b1"),
      ).toBe(false);
    });

    it("disallows president to change user in different branch if both have branchId", () => {
      expect(
        canChangeUserRole("president", "u_pres", "b1", "agent", "u_target", "b2"),
      ).toBe(false);
    });

    it("disallows caller with rank below president", () => {
      expect(
        canChangeUserRole("branch_manager", "u_bm", "b1", "agent", "u_target", "b1"),
      ).toBe(false);
      expect(
        canChangeUserRole("manager", "u_mgr", "b1", "agent", "u_target", "b1"),
      ).toBe(false);
    });
  });

  describe("canBulkUpdate", () => {
    it("allows manager and above", () => {
      expect(canBulkUpdate("manager")).toBe(true);
      expect(canBulkUpdate("branch_manager")).toBe(true);
      expect(canBulkUpdate("president")).toBe(true);
      expect(canBulkUpdate("super_admin")).toBe(true);
    });

    it("disallows agent or below", () => {
      expect(canBulkUpdate("agent")).toBe(false);
      expect(canBulkUpdate("pending")).toBe(false);
      expect(canBulkUpdate(null)).toBe(false);
    });
  });

  describe("canIssueCalendarToken", () => {
    it("allows manager and above", () => {
      expect(canIssueCalendarToken("manager")).toBe(true);
      expect(canIssueCalendarToken("super_admin")).toBe(true);
    });

    it("disallows agent or below", () => {
      expect(canIssueCalendarToken("agent")).toBe(false);
      expect(canIssueCalendarToken("pending")).toBe(false);
      expect(canIssueCalendarToken(undefined)).toBe(false);
    });
  });

  describe("canSeeComplianceFlags", () => {
    it("allows manager and above", () => {
      expect(canSeeComplianceFlags("manager")).toBe(true);
      expect(canSeeComplianceFlags("branch_manager")).toBe(true);
    });

    it("disallows agent or below", () => {
      expect(canSeeComplianceFlags("agent")).toBe(false);
      expect(canSeeComplianceFlags("rejected")).toBe(false);
    });
  });

  describe("canForceUnlock", () => {
    it("allows branch_manager, manager, president, super_admin", () => {
      expect(canForceUnlock("branch_manager")).toBe(true);
      expect(canForceUnlock("manager")).toBe(true);
    });

    it("disallows agent or below", () => {
      expect(canForceUnlock("agent")).toBe(false);
      expect(canForceUnlock("pending")).toBe(false);
    });
  });

  describe("canOpenDeveloperConsole", () => {
    it("allows super_admin (or developer alias)", () => {
      expect(canOpenDeveloperConsole("super_admin")).toBe(true);
      expect(canOpenDeveloperConsole("developer")).toBe(true);
    });

    it("disallows president and other roles", () => {
      expect(canOpenDeveloperConsole("president")).toBe(false);
      expect(canOpenDeveloperConsole("manager")).toBe(false);
      expect(canOpenDeveloperConsole("agent")).toBe(false);
    });
  });

  describe("canPickLeadBranch", () => {
    it("allows president and super_admin", () => {
      expect(canPickLeadBranch("president")).toBe(true);
      expect(canPickLeadBranch("super_admin")).toBe(true);
    });

    it("disallows branch_manager, manager, agent", () => {
      expect(canPickLeadBranch("branch_manager")).toBe(false);
      expect(canPickLeadBranch("manager")).toBe(false);
      expect(canPickLeadBranch("agent")).toBe(false);
    });
  });

  describe("canForceLogout", () => {
    it("handles role permissions correctly", () => {
      expect(canForceLogout("president", "agent")).toBe(true);
      expect(canForceLogout("president", "super_admin")).toBe(false);
      expect(canForceLogout("manager", "agent")).toBe(false);
      expect(canForceLogout("super_admin", "president")).toBe(true);
    });
  });
});

