import { describe, expect, it } from "vitest";
import { filterByRole, normalizeAdminPath, seenKey } from "./helpLogic";
import type { HelpLine } from "./types";

describe("helpLogic", () => {
  describe("normalizeAdminPath", () => {
    it("handles query params, hash and trailing slashes", () => {
      expect(normalizeAdminPath("/ops-f4zbc3ay/customers?x=1#a")).toBe(
        "/customers"
      );
      expect(normalizeAdminPath("/ops-f4zbc3ay")).toBe("/");
      expect(normalizeAdminPath("/ops-f4zbc3ay/")).toBe("/");
      expect(normalizeAdminPath("/ops-f4zbc3ay/products/")).toBe("/products");
      expect(normalizeAdminPath("/admin/customers")).toBe(null);
      expect(normalizeAdminPath("")).toBe(null);
      expect(normalizeAdminPath(null)).toBe(null);
    });
  });

  describe("filterByRole", () => {
    const sampleLines: HelpLine[] = [
      { text: "기본 안내" },
      { text: "팀장 전용 안내", minRole: "manager" },
      { text: "사장님 전용 안내", minRole: "president" },
    ];

    it("filters according to role ranks", () => {
      // agent can see default, but not manager or president
      const agentLines = filterByRole(sampleLines, "agent");
      expect(agentLines).toEqual([{ text: "기본 안내" }]);

      // manager can see default and manager
      const managerLines = filterByRole(sampleLines, "manager");
      expect(managerLines).toEqual([
        { text: "기본 안내" },
        { text: "팀장 전용 안내", minRole: "manager" },
      ]);

      // president can see all
      const presidentLines = filterByRole(sampleLines, "president");
      expect(presidentLines).toEqual(sampleLines);

      // unknown role hides lines with minRole
      const unknownLines = filterByRole(sampleLines, "unknown");
      expect(unknownLines).toEqual([{ text: "기본 안내" }]);

      // undefined/null role hides lines with minRole
      const nullLines = filterByRole(sampleLines, null);
      expect(nullLines).toEqual([{ text: "기본 안내" }]);
    });
  });

  describe("seenKey", () => {
    it("formats the local storage key correctly", () => {
      expect(seenKey("/admin/products", "abc123def456")).toBe(
        "admin-help-seen:/admin/products:abc123def456"
      );
    });
  });

  describe("getScreenHelp partner subpaths mapping", () => {
    it("maps 6 partner subpaths to /partner-hub help", async () => {
      const { getScreenHelp } = await import("./helpLogic");
      const { ADMIN_BASE } = await import("../adminPath");
      const hub = getScreenHelp(`${ADMIN_BASE}/partner-hub`);
      expect(hub).toBeDefined();
      expect(getScreenHelp(`${ADMIN_BASE}/partner-content`)).toEqual(hub);
      expect(getScreenHelp(`${ADMIN_BASE}/partner-campaigns`)).toEqual(hub);
      expect(getScreenHelp(`${ADMIN_BASE}/partner-messages`)).toEqual(hub);
      expect(getScreenHelp(`${ADMIN_BASE}/partner-analytics`)).toEqual(hub);
      expect(getScreenHelp(`${ADMIN_BASE}/partner-frontend`)).toEqual(hub);
      expect(getScreenHelp(`${ADMIN_BASE}/partner-settings`)).toEqual(hub);
    });
  });
});
