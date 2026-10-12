import { describe, it, expect, vi } from "vitest";
import {
  TARGET_ROLES,
  VIEWPORTS,
  THEMES,
  canSee,
  runRoleUxSweep,
  setEmulatorUserRole,
  getEmulatorUserRole,
} from "./ux-sweep-roles.mjs";
import { ROUTES } from "./scenarios/routes-all.mjs";

describe("ux-sweep-roles pure logic & tests", () => {
  it("TARGET_ROLES 확인 (manager, agent)", () => {
    expect(TARGET_ROLES).toEqual(["manager", "agent"]);
    expect(TARGET_ROLES).toHaveLength(2);
  });

  it("VIEWPORTS 확인 (pc, m375)", () => {
    expect(VIEWPORTS.map(([name]) => name)).toEqual(["pc", "m375"]);
  });

  it("THEMES light 확인", () => {
    expect(THEMES).toEqual(["light"]);
  });

  it("키 형식 확인 (role:${역할}:${vp}:${path})", () => {
    const pageRoutes = ROUTES.filter((r) => r.kind === "page");
    const keys = [];
    for (const role of TARGET_ROLES) {
      for (const [vp] of VIEWPORTS) {
        for (const r of pageRoutes) {
          keys.push(`role:${role}:${vp}:${r.path}`);
        }
      }
    }
    // 2 roles * 2 viewports * 29 page routes = 116 keys
    expect(keys).toHaveLength(116);
    expect(keys).toContain("role:manager:pc:/admin/products");
    expect(keys).toContain("role:agent:m375:/admin");
    expect(keys).toContain("role:agent:pc:/admin/approvals");
  });

  describe("canSee (권한 판정 순수 함수)", () => {
    it("manager → /admin/products(minRole: manager) => true", () => {
      expect(canSee("manager", "manager")).toBe(true);
    });

    it("agent → /admin/products(minRole: manager) => false", () => {
      expect(canSee("agent", "manager")).toBe(false);
    });

    it("agent → /admin(minRole: agent) => true", () => {
      expect(canSee("agent", "agent")).toBe(true);
    });

    it("agent → /admin/approvals(minRole: president) => false", () => {
      expect(canSee("agent", "president")).toBe(false);
    });

    it("manager → /admin/approvals(minRole: president) => false", () => {
      expect(canSee("manager", "president")).toBe(false);
    });
  });

  describe("역할 복원 (가짜 db 목: update 2회 및 에러 시 복원 확인)", () => {
    function createMockDb(initialRole = "president") {
      let currentRole = initialRole;
      const updateCalls = [];

      const docMock = {
        get: vi.fn(async () => ({
          exists: true,
          data: () => ({ role: currentRole }),
        })),
        update: vi.fn(async ({ role }) => {
          updateCalls.push(role);
          currentRole = role;
        }),
      };

      const collectionMock = {
        doc: vi.fn(() => docMock),
        where: vi.fn(() => ({
          get: vi.fn(async () => ({ docs: [] })),
          limit: vi.fn(() => ({
            get: vi.fn(async () => ({
              empty: false,
              docs: [{ id: "mock-uid", data: () => ({ role: currentRole }) }],
            })),
          })),
        })),
      };

      const db = {
        collection: vi.fn(() => collectionMock),
        _getUpdateCalls: () => updateCalls,
        _getCurrentRole: () => currentRole,
      };

      return { db, docMock, updateCalls: () => updateCalls };
    }

    it("setEmulatorUserRole 및 getEmulatorUserRole 정상 동작", async () => {
      const { db, updateCalls } = createMockDb("president");
      await setEmulatorUserRole(db, "mock-uid", "manager");
      expect(updateCalls()).toEqual(["manager"]);
      const role = await getEmulatorUserRole(db, "mock-uid");
      expect(role).toBe("manager");
    });

    it("runRoleUxSweep 완료 시 원래 role(president)로 복원 확인", async () => {
      const { db, updateCalls } = createMockDb("president");

      const mockPage = {
        on: vi.fn(),
        goto: vi.fn(async () => {}),
        evaluate: vi.fn(async () => ({ clip: [], timeOnly: [], eng: [] })),
        addStyleTag: vi.fn(async () => {}),
        waitForTimeout: vi.fn(async () => {}),
        screenshot: vi.fn(async () => {}),
      };

      const mockCtx = {
        newPage: vi.fn(async () => mockPage),
        close: vi.fn(async () => {}),
      };

      const mockBrowser = {
        newContext: vi.fn(async () => mockCtx),
      };

      const testRoutes = [
        { path: "/admin", kind: "page", minRole: "agent" },
      ];

      const res = await runRoleUxSweep({
        browser: mockBrowser,
        base: "http://localhost:3002",
        login: vi.fn(async () => {}),
        routes: testRoutes,
        db,
        qaUid: "mock-uid",
      });

      expect(res.total).toBe(4); // 2 roles * 2 viewports * 1 route = 4
      const calls = updateCalls();
      // manager -> agent -> president (restore)
      expect(calls[0]).toBe("manager");
      expect(calls[1]).toBe("agent");
      expect(calls[calls.length - 1]).toBe("president");
    });

    it("측정 중 throw 해도 finally 에서 원래 role 로 되돌리기 호출", async () => {
      const { db, updateCalls } = createMockDb("president");

      const mockBrowser = {
        newContext: vi.fn(async () => {
          throw new Error("브라우저 고장 테스트");
        }),
      };

      await expect(
        runRoleUxSweep({
          browser: mockBrowser,
          base: "http://localhost:3002",
          login: vi.fn(async () => {}),
          routes: [{ path: "/admin", kind: "page", minRole: "agent" }],
          db,
          qaUid: "mock-uid",
        })
      ).rejects.toThrow("브라우저 고장 테스트");

      const calls = updateCalls();
      // manager 로 바꾼 직후 에러 발생 -> finally 에서 president 복원 호출
      expect(calls).toContain("president");
      expect(calls[calls.length - 1]).toBe("president");
    });
  });
});
