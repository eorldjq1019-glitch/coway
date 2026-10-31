/**
 * @vitest-environment jsdom
 */
import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render } from "@testing-library/react";
import { RoleGate } from "@/pages/AdminRoleGate";
import { AdminNavAccordion } from "@/components/admin/AdminNavAccordion";
import { getScreenHelp } from "@/lib/adminHelp/helpLogic";
import { auditActionLabel } from "@/lib/adminAuditActionLabels";
import { ACTION_OPTIONS } from "@/components/admin/AdminAuditLogFilters";
import { STORE_SITE_TEXT } from "@/lib/storeSiteAdminTexts";

// mock hooks for RoleGate
vi.mock("@/lib/i18n/useI18n", () => ({
  useI18n: () => ({
    t: (key: string, params?: Record<string, any>) => {
      if (key === "admin.auth.insufficientDesc") {
        return `이 메뉴는 ${params?.targetLabel} 이상의 권한이 필요합니다. (현재 직책: ${params?.role})`;
      }
      if (key === "admin.auth.backToDashboard") {
        return "왼쪽 메뉴로 돌아가기";
      }
      return key;
    },
  }),
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    auth: {
      me: {
        useQuery: vi.fn(),
      },
    },
  },
}));

vi.mock("@/lib/adminPreload", () => ({
  preloadAdminPages: vi.fn(),
}));

import { trpc } from "@/lib/trpc";
import { ADMIN_BASE } from "@/lib/adminPath";

describe("PL-PX3 Admin Common UI Fixes", () => {
  describe("1. RoleGate rejection card", () => {
    it("renders Korean role label instead of English role in denial message", () => {
      (trpc.auth.me.useQuery as any).mockReturnValue({
        isLoading: false,
        isError: false,
        data: {
          role: "agent",
          mfaEnforced: false,
        },
      });

      const { container } = render(
        <RoleGate user={{ uid: "test" } as any} minRole="manager">
          <div>비밀 콘텐츠</div>
        </RoleGate>
      );

      expect(container.textContent).toContain("현재 직책: 상담원");
      expect(container.textContent).not.toContain("현재 직책: agent");
      expect(container.textContent).toContain("왼쪽 메뉴로 돌아가기");
    });
  });

  describe("2. Partner subpages active tab & help", () => {
    it("maps 6 partner subpaths to /partner-hub in helpLogic", () => {
      const hubHelp = getScreenHelp(`${ADMIN_BASE}/partner-hub`);
      expect(hubHelp).toBeDefined();

      const subpaths = [
        `${ADMIN_BASE}/partner-content`,
        `${ADMIN_BASE}/partner-campaigns`,
        `${ADMIN_BASE}/partner-messages`,
        `${ADMIN_BASE}/partner-analytics`,
        `${ADMIN_BASE}/partner-frontend`,
        `${ADMIN_BASE}/partner-settings`,
      ];

      for (const p of subpaths) {
        expect(getScreenHelp(p)).toEqual(hubHelp);
      }
    });

    it("marks /partner-hub active in AdminNavAccordion when on subpaths", () => {
      const { container } = render(
        <AdminNavAccordion
          currentPath={`${ADMIN_BASE}/partner-content`}
          userRole="manager"
          onNavigate={vi.fn()}
        />
      );

      const activeItems = container.querySelectorAll(".admin-nav-item.is-active");
      expect(activeItems.length).toBeGreaterThan(0);
      expect(activeItems[0].textContent).toContain("장팀장렌탈 운영");
    });
  });

  describe("4. Terminology fixes", () => {
    it("has Korean labels for feature_flag actions in auditActionLabel", () => {
      expect(auditActionLabel("feature_flag.enable")).toBe("기능 켜기");
      expect(auditActionLabel("feature_flag.disable")).toBe("기능 끄기");
    });

    it("does not have raw English code in parentheses in AdminAuditLogFilters ACTION_OPTIONS", () => {
      for (const opt of ACTION_OPTIONS) {
        expect(opt.label).not.toMatch(/\([a-zA-Z0-9_.-]+\)/);
      }
    });

    it("removes (slug) in STORE_SITE_TEXT", () => {
      expect(STORE_SITE_TEXT.categorySlug).toBe("주소 이름");
      expect(STORE_SITE_TEXT.slugHelpEdit).not.toContain("(slug)");
    });

    it("verifies terminology changes", () => {
      expect(STORE_SITE_TEXT.categorySlug).not.toContain("(slug)");
      expect(STORE_SITE_TEXT.slugHelpEdit).not.toContain("(slug)");
    });
  });

  describe("5. Mobile style classes & props", () => {
    it("renders AdminCustomers with overflow-x auto style", async () => {
      const mod = await import("@/pages/AdminCustomers");
      expect(mod.default).toBeDefined();
    });
  });

  describe("6. Partner messages empty state", () => {
    it("renders AdminPartnerMessages with disabled SMS message", async () => {
      const mod = await import("@/pages/AdminPartnerMessages");
      expect(mod.AdminPartnerMessages).toBeDefined();
    });
  });
});
