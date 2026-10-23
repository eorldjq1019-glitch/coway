import { describe, it, expect } from "vitest";
import {
  MENU_IDS,
  MENU_DEFAULT_MIN_ROLE,
  FIELD_STAFF_MENU_ROLES,
  defaultGrants,
  normalizeGrants,
  canAccessMenu,
  PRESIDENT_ONLY_MENUS,
  type RoleMenuGrants,
  type MenuId,
} from "./roleMenuPerms";

describe("shared/roleMenuPerms (PL-RP1-1)", () => {
  it("MENU_IDS는 정확히 18개이고 고정 목록과 일치해야 한다", () => {
    expect(MENU_IDS).toHaveLength(18);
    expect(MENU_IDS).toEqual([
      "dashboard",
      "inbox",
      "customers",
      "insights",
      "storeSite",
      "products",
      "growth",
      "partnerLeads",
      "partnerReferrals",
      "partnerHub",
      "overview",
      "branches",
      "approvals",
      "system",
      "pricingRules",
      "legal",
      "marketingConsents",
      "auditLogs",
    ]);
  });

  it("기본값이 지금 minRole과 18개 모두 일치한다", () => {
    const dflt = defaultGrants();

    // agent minRole 4개: agent, manager, branch_manager 모두 true
    const agentMenus: MenuId[] = ["dashboard", "inbox", "customers", "partnerLeads"];
    for (const m of agentMenus) {
      expect(MENU_DEFAULT_MIN_ROLE[m]).toBe("agent");
      expect(dflt[m]).toEqual({ agent: true, manager: true, branch_manager: true });
    }

    // manager minRole 6개: manager, branch_manager true, agent false
    const managerMenus: MenuId[] = ["insights", "storeSite", "products", "growth", "partnerHub", "partnerReferrals"];
    for (const m of managerMenus) {
      expect(MENU_DEFAULT_MIN_ROLE[m]).toBe("manager");
      expect(dflt[m]).toEqual({ agent: false, manager: true, branch_manager: true });
    }

    // president minRole 8개: 현장 3직급 모두 false
    const presidentMenus: MenuId[] = [
      "overview", "branches", "approvals", "system",
      "pricingRules", "legal", "marketingConsents", "auditLogs",
    ];
    for (const m of presidentMenus) {
      expect(MENU_DEFAULT_MIN_ROLE[m]).toBe("president");
      expect(dflt[m]).toEqual({ agent: false, manager: false, branch_manager: false });
    }
  });

  it("president·super_admin·developer는 grants가 전부 false여도 true를 반환한다", () => {
    const allFalse = normalizeGrants(null);
    for (const id of MENU_IDS) {
      expect(canAccessMenu("president", id, allFalse)).toBe(true);
      expect(canAccessMenu("super_admin", id, allFalse)).toBe(true);
      expect(canAccessMenu("developer", id, allFalse)).toBe(true);
    }
  });

  it("pending·rejected·revoked·resigned 등은 grants가 true여도 false를 반환한다", () => {
    const allTrueGrants: any = {};
    for (const id of MENU_IDS) {
      allTrueGrants[id] = { agent: true, manager: true, branch_manager: true };
    }
    for (const badRole of ["pending", "rejected", "revoked", "resigned", "unknown", null, undefined]) {
      expect(canAccessMenu(badRole, "inbox", allTrueGrants)).toBe(false);
      expect(canAccessMenu(badRole, "dashboard", allTrueGrants)).toBe(false);
    }
  });

  it("깨진 입력(null·문자열·배열) → 18×3 전부 false", () => {
    for (const bad of [null, undefined, "broken", 123, [], [1, 2, 3]]) {
      const g = normalizeGrants(bad);
      for (const id of MENU_IDS) {
        for (const role of FIELD_STAFF_MENU_ROLES) {
          expect(g[id][role]).toBe(false);
        }
      }
    }
  });

  it('{inbox:{agent:"yes"}} → inbox.agent를 포함해 18×3 전부 false (누락 칸이 기본값으로 되살아나면 안 됨)', () => {
    const g = normalizeGrants({ inbox: { agent: "yes" } });
    for (const id of MENU_IDS) {
      for (const role of FIELD_STAFF_MENU_ROLES) {
        expect(g[id][role]).toBe(false);
      }
    }
  });

  it("{inbox:{agent:true}} → inbox.agent만 true", () => {
    const g = normalizeGrants({ inbox: { agent: true } });
    expect(g.inbox.agent).toBe(true);
    expect(g.inbox.manager).toBe(false);
    expect(g.inbox.branch_manager).toBe(false);
    for (const id of MENU_IDS) {
      if (id === "inbox") continue;
      for (const role of FIELD_STAFF_MENU_ROLES) {
        expect(g[id][role]).toBe(false);
      }
    }
  });

  it("알 수 없는 menuId → false (대표라도 거부)", () => {
    const dflt = defaultGrants();
    expect(canAccessMenu("president", "unknownMenu", dflt)).toBe(false);
    expect(canAccessMenu("super_admin", "unknownMenu", dflt)).toBe(false);
    expect(canAccessMenu("developer", "unknownMenu", dflt)).toBe(false);
    expect(canAccessMenu("agent", "unknownMenu", dflt)).toBe(false);
  });

  it("canAccessMenu: 현장 3직급 정상 판정", () => {
    const dflt = defaultGrants();
    // agent
    expect(canAccessMenu("agent", "inbox", dflt)).toBe(true);
    expect(canAccessMenu("agent", "insights", dflt)).toBe(false);
    expect(canAccessMenu("agent", "auditLogs", dflt)).toBe(false);

    // manager
    expect(canAccessMenu("manager", "inbox", dflt)).toBe(true);
    expect(canAccessMenu("manager", "insights", dflt)).toBe(true);
    expect(canAccessMenu("manager", "auditLogs", dflt)).toBe(false);

    // branch_manager
    expect(canAccessMenu("branch_manager", "inbox", dflt)).toBe(true);
    expect(canAccessMenu("branch_manager", "insights", dflt)).toBe(true);
    expect(canAccessMenu("branch_manager", "auditLogs", dflt)).toBe(false);
  });

  describe("PL-RP2 대표 전용 8메뉴", () => {
    it("PRESIDENT_ONLY_MENUS 가 지정된 8개 목록과 같다", () => {
      expect(PRESIDENT_ONLY_MENUS).toEqual([
        "overview", "branches", "approvals", "system",
        "pricingRules", "legal", "marketingConsents", "auditLogs",
      ]);
    });

    it("normalizeGrants({ auditLogs: { agent: true, manager: true, branch_manager: true }, inbox: { agent: true } }) → auditLogs 세 칸 false, inbox.agent true", () => {
      const g = normalizeGrants({
        auditLogs: { agent: true, manager: true, branch_manager: true } as any,
        inbox: { agent: true } as any,
      });
      expect(g.auditLogs.agent).toBe(false);
      expect(g.auditLogs.manager).toBe(false);
      expect(g.auditLogs.branch_manager).toBe(false);
      expect(g.inbox.agent).toBe(true);
    });

    it("8메뉴 세 칸이 전부 true 인 객체로 canAccessMenu(현장 3직급, 8메뉴) 24칸 전부 false, president/super_admin/developer 는 8메뉴 전부 true", () => {
      const allTrue = {} as RoleMenuGrants;
      for (const id of MENU_IDS) {
        allTrue[id] = { agent: true, manager: true, branch_manager: true };
      }
      for (const m of PRESIDENT_ONLY_MENUS) {
        for (const r of FIELD_STAFF_MENU_ROLES) {
          expect(canAccessMenu(r, m, allTrue)).toBe(false);
        }
        expect(canAccessMenu("president", m, allTrue)).toBe(true);
        expect(canAccessMenu("super_admin", m, allTrue)).toBe(true);
        expect(canAccessMenu("developer", m, allTrue)).toBe(true);
      }
    });

    it("defaultGrants() 의 8메뉴 24칸 false", () => {
      const d = defaultGrants();
      for (const m of PRESIDENT_ONLY_MENUS) {
        for (const r of FIELD_STAFF_MENU_ROLES) {
          expect(d[m][r]).toBe(false);
        }
      }
    });
  });
});
