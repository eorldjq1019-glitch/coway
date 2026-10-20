import { describe, it, expect, vi } from "vitest";
import {
  TARGET_ROLES,
  VIEWPORTS,
  THEMES,
  canSee,
  runRoleUxSweep,
  setEmulatorUserRole,
  getEmulatorUserRole,
  judgeDenyPage,
  roleMismatch,
} from "./ux-sweep-roles.mjs";
import { ROUTES } from "./scenarios/routes-all.mjs";

describe("ux-sweep-roles pure logic & tests", () => {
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
    // 2 roles * 2 viewports * 25 page routes = 100 keys
    expect(keys).toHaveLength(104);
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
        evaluate: vi.fn(async (fn, args) => {
          if (typeof args === "string") {
            return db._getCurrentRole();
          }
          if (!args) {
            return { token: "mock-token", expirationTime: Date.now() + 3600000 };
          }
          if (args && args.ep === "auth.me") {
            return { ok: true, status: 200, json: { result: { data: { role: db._getCurrentRole() } } } };
          }
          if (args && args.ep === "admin.me") {
            return { ok: true, status: 200, json: { result: { data: { role: db._getCurrentRole() } } } };
          }
          return { clip: [], timeOnly: [], eng: [] };
        }),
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

    it("qaUid 빈 문자열 → setEmulatorUserRole throw", async () => {
      const { db } = createMockDb("president");
      await expect(setEmulatorUserRole(db, "", "manager")).rejects.toThrow("점검 계정 ID 없음");
    });

    it("문서 0개 → setEmulatorUserRole throw", async () => {
      const emptyDb = {
        collection: vi.fn(() => ({
          doc: vi.fn(() => ({
            get: vi.fn(async () => ({ exists: false })),
            update: vi.fn(async () => {}),
          })),
          where: vi.fn(() => ({
            get: vi.fn(async () => ({ docs: [] })),
            limit: vi.fn(() => ({
              get: vi.fn(async () => ({ empty: true, docs: [] })),
            })),
          })),
        })),
      };
      await expect(setEmulatorUserRole(emptyDb, "mock-uid", "manager")).rejects.toThrow("점검 계정 users 문서 없음");
    });

    it("바꾼 뒤 읽은 값이 다르면 throw", async () => {
      let roleInDb = "president";
      const mismatchedDb = {
        collection: vi.fn(() => ({
          doc: vi.fn(() => ({
            get: vi.fn(async () => ({
              exists: true,
              data: () => ({ role: roleInDb }),
            })),
            update: vi.fn(async ({ role }) => {
              // 업데이트를 시도해도 실제 DB 값은 바뀌지 않았거나 다른 값
              roleInDb = "agent";
            }),
          })),
          where: vi.fn(() => ({
            get: vi.fn(async () => ({ docs: [] })),
            limit: vi.fn(() => ({
              get: vi.fn(async () => ({
                empty: false,
                docs: [{ id: "mock-uid", data: () => ({ role: roleInDb }) }],
              })),
            })),
          })),
        })),
      };
      await expect(setEmulatorUserRole(mismatchedDb, "mock-uid", "manager")).rejects.toThrow("역할 설정 검증 실패");
    });

    it("정상 → 문서 2개(doc ID 문서 + openId 쿼리 문서) 모두 update", async () => {
      let docRole = "president";
      let openIdDocRole = "president";
      const updatedDocs = [];

      const docRefMock = {
        get: vi.fn(async () => ({
          exists: true,
          data: () => ({ role: docRole }),
        })),
        update: vi.fn(async ({ role }) => {
          docRole = role;
          updatedDocs.push("docId:" + role);
        }),
      };

      const openIdDocRefMock = {
        update: vi.fn(async ({ role }) => {
          openIdDocRole = role;
          updatedDocs.push("openId:" + role);
        }),
      };

      const twoDocsDb = {
        collection: vi.fn(() => ({
          doc: vi.fn(() => docRefMock),
          where: vi.fn(() => ({
            get: vi.fn(async () => ({
              docs: [
                { id: "mock-uid", ref: docRefMock },
                { id: "other-doc-id", ref: openIdDocRefMock },
              ],
            })),
            limit: vi.fn(() => ({
              get: vi.fn(async () => ({
                empty: false,
                docs: [{ id: "mock-uid", data: () => ({ role: docRole }) }],
              })),
            })),
          })),
        })),
      };

      await setEmulatorUserRole(twoDocsDb, "mock-uid", "manager");
      expect(updatedDocs).toEqual(["docId:manager", "openId:manager"]);
      expect(docRole).toBe("manager");
      expect(openIdDocRole).toBe("manager");
    });
  });

  describe("judgeDenyPage (거부 화면 판정 순수 함수)", () => {
    it('"접근 권한이 없습니다" + 오류 0 → ok', () => {
      const res = judgeDenyPage("상위 관리자 전용 메뉴입니다. 접근 권한이 없습니다.", []);
      expect(res.ok).toBe(true);
      expect(res.reason).toBeUndefined();
    });

    it('글자 없음 → not ok·reason 에 글자 앞부분', () => {
      const res = judgeDenyPage("환영합니다. 대시보드 화면 내용입니다.", []);
      expect(res.ok).toBe(false);
      expect(res.reason).toBeDefined();
      expect(res.reason).toContain("거부 화면 없음");
      expect(res.reason).toContain("환영합니다. 대시보드 화면 내용입니다.");
    });

    it('오류 1 → not ok', () => {
      const res = judgeDenyPage("접근 권한이 없습니다.", ["TypeError: Cannot read properties of undefined"]);
      expect(res.ok).toBe(false);
      expect(res.reason).toBeDefined();
      expect(res.reason).toContain("거부 화면 없음");
      expect(res.reason).toContain("TypeError: Cannot read properties of undefined");
    });

    it("카드 있음+문구 → ok", () => {
      const res = judgeDenyPage({
        hasCard: true,
        cardText: "상위 관리자 전용 메뉴입니다. 접근 권한이 없습니다.",
        fallbackText: "상위 관리자 전용 메뉴입니다.",
      }, []);
      expect(res.ok).toBe(true);
      expect(res.reason).toBeUndefined();
    });

    it("카드 없음(본문에 '권한 회수' 글자만) → not ok", () => {
      const res = judgeDenyPage({
        hasCard: false,
        cardText: "",
        fallbackText: "사용자 목록 권한 회수 처리 완료 대시보드",
      }, []);
      expect(res.ok).toBe(false);
      expect(res.reason).toBeDefined();
      expect(res.reason).toContain("거부 화면 없음");
      expect(res.reason).toContain("권한 회수");
    });

    it("카드 있음+오류 1 → not ok", () => {
      const res = judgeDenyPage({
        hasCard: true,
        cardText: "접근 권한이 없습니다.",
        fallbackText: "접근 권한이 없습니다.",
      }, ["500 Internal Server Error"]);
      expect(res.ok).toBe(false);
      expect(res.reason).toBeDefined();
      expect(res.reason).toContain("거부 화면 없음");
      expect(res.reason).toContain("500 Internal Server Error");
    });
  });

  describe("roleMismatch (서버 역할 불일치 판정 순수 함수 3경우)", () => {
    it("둘 다 일치 → false (불일치 없음)", () => {
      expect(roleMismatch("manager", "manager", "manager")).toBe(false);
      expect(roleMismatch("agent", "agent", "agent")).toBe(false);
    });

    it("authMe 불일치 → true", () => {
      expect(roleMismatch("manager", "president", "manager")).toBe(true);
      expect(roleMismatch("agent", null, "agent")).toBe(true);
    });

    it("adminMe 불일치 또는 둘 다 불일치 → true", () => {
      expect(roleMismatch("manager", "manager", "president")).toBe(true);
      expect(roleMismatch("agent", "manager", "president")).toBe(true);
    });
  });

  describe("FX-UXG14 — ux-sweep-roles 겹침 저장 검증", () => {
    it("ux-sweep-roles.mjs 파일이 toMeasureRecord( 를 호출함", async () => {
      const fs = await import("node:fs");
      const path = await import("node:path");
      const { fileURLToPath } = await import("node:url");
      const dirname = path.dirname(fileURLToPath(import.meta.url));
      const rolesCode = fs.readFileSync(path.resolve(dirname, "ux-sweep-roles.mjs"), "utf8");
      expect(rolesCode).toContain("toMeasureRecord(");
      expect(rolesCode).toContain("overlap: []");
    });
  });

  describe("QAF4 — 세션 가드 (ensureAdminSession 연동)", () => {
    it("허용 경로에서 계속 로그인 화면이면 재로그인 1회 시도 후 sessionLost 기록·measure 0회·영어 문구 0건", async () => {
      const { db } = createMockDb("president");
      let loginCalls = 0;
      const addStyleTagMock = vi.fn(async () => {});

      const mockPage = {
        on: vi.fn(),
        goto: vi.fn(async () => {}),
        evaluate: vi.fn(async (fn, args) => {
          if (typeof fn === "function") {
            const src = fn.toString();
            if (src.includes("hasShell") || src.includes("admin-shell")) {
              return { hasShell: false, bodyText: "RENTAL OPERATIONS 관리자 로그인" };
            }
            if (src.includes("firebaseLocalStorage")) {
              return { token: "mock-token", expirationTime: Date.now() + 3600000 };
            }
          }
          if (typeof args === "string") {
            return db._getCurrentRole();
          }
          if (args && (args.ep === "auth.me" || args.ep === "admin.me")) {
            return { ok: true, status: 200, json: { result: { data: { role: db._getCurrentRole() } } } };
          }
          if (!args) {
            return { token: "mock-token", expirationTime: Date.now() + 3600000 };
          }
          return { clip: [], timeOnly: [], eng: ["RENTAL OPERATIONS"], overlap: [] };
        }),
        addStyleTag: addStyleTagMock,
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

      const login = vi.fn(async () => {
        loginCalls++;
      });

      const testRoutes = [
        { path: "/admin", kind: "page", minRole: "agent" },
      ];

      const res = await runRoleUxSweep({
        browser: mockBrowser,
        base: "http://localhost:3002",
        login,
        routes: testRoutes,
        db,
        qaUid: "mock-uid",
      });

      // 4회 순회 (2 roles * 2 viewports)
      // 각 순회마다 초기 접속 login 1회 + ensureAdminSession 재로그인 1회 = 총 2회씩 호출됨
      expect(loginCalls).toBe(8);
      // measure는 한 번도 호출되지 않아야 함 (0회)
      expect(addStyleTagMock).not.toHaveBeenCalled();
      // sessionLost로 4건 모두 집계됨
      expect(res.sessionLost).toBe(4);
      // measure가 불리지 않았으므로 영어 문구도 0건
      expect(res.english).toBe(0);
      expect(res.items.some((it) => it.sessionLost || it.kind === "session_lost")).toBe(true);
    });

    it("허용 경로에서 재로그인으로 회복하면 measure 1회 정상 측정", async () => {
      const { db } = createMockDb("president");
      let loginCalls = 0;
      let sessionState = "login";
      const addStyleTagMock = vi.fn(async () => {});

      const mockPage = {
        on: vi.fn(),
        goto: vi.fn(async () => {}),
        evaluate: vi.fn(async (fn, args) => {
          if (typeof fn === "function") {
            const src = fn.toString();
            if (src.includes("hasShell") || src.includes("admin-shell")) {
              if (sessionState === "admin") {
                return { hasShell: true, bodyText: "관리자 대시보드" };
              }
              return { hasShell: false, bodyText: "RENTAL OPERATIONS 관리자 로그인" };
            }
            if (src.includes("firebaseLocalStorage")) {
              return { token: "mock-token", expirationTime: Date.now() + 3600000 };
            }
          }
          if (typeof args === "string") {
            return db._getCurrentRole();
          }
          if (args && (args.ep === "auth.me" || args.ep === "admin.me")) {
            return { ok: true, status: 200, json: { result: { data: { role: db._getCurrentRole() } } } };
          }
          if (!args) {
            return { token: "mock-token", expirationTime: Date.now() + 3600000 };
          }
          return { clip: [], timeOnly: [], eng: [], overlap: [] };
        }),
        addStyleTag: addStyleTagMock,
        waitForTimeout: vi.fn(async () => {}),
        screenshot: vi.fn(async () => {}),
      };

      const mockCtx = {
        newPage: vi.fn(async () => {
          sessionState = "login";
          return mockPage;
        }),
        close: vi.fn(async () => {}),
      };

      const mockBrowser = {
        newContext: vi.fn(async () => mockCtx),
      };

      const login = vi.fn(async () => {
        loginCalls++;
        // ensureAdminSession에서 재로그인 시도 시 세션 회복
        if (loginCalls % 2 === 0) {
          sessionState = "admin";
        }
      });

      const testRoutes = [
        { path: "/admin", kind: "page", minRole: "agent" },
      ];

      const res = await runRoleUxSweep({
        browser: mockBrowser,
        base: "http://localhost:3002",
        login,
        routes: testRoutes,
        db,
        qaUid: "mock-uid",
      });

      // 회복 후 각 viewport마다 measure 정상 수행 (총 4회)
      expect(addStyleTagMock).toHaveBeenCalledTimes(4);
      expect(res.sessionLost).toBe(0);
      expect(res.total).toBe(4);
    });

    it("권한 없는 경로는 가드를 부르지 않고 기존 거부 판정 그대로 유지", async () => {
      const { db } = createMockDb("president");
      let ensureAdminSessionCalled = false;
      const addStyleTagMock = vi.fn(async () => {});

      const mockPage = {
        on: vi.fn(),
        goto: vi.fn(async () => {}),
        evaluate: vi.fn(async (fn, args) => {
          if (typeof fn === "function") {
            const src = fn.toString();
            if (src.includes("hasShell") || src.includes("admin-shell")) {
              ensureAdminSessionCalled = true;
              return { hasShell: false, bodyText: "RENTAL OPERATIONS 관리자 로그인" };
            }
            if (src.includes("admin-auth-card")) {
              return {
                hasCard: true,
                cardText: "상위 관리자 전용 메뉴입니다. 접근 권한이 없습니다.",
                fallbackText: "",
              };
            }
            if (src.includes("firebaseLocalStorage")) {
              return { token: "mock-token", expirationTime: Date.now() + 3600000 };
            }
          }
          if (typeof args === "string") {
            return db._getCurrentRole();
          }
          if (args && (args.ep === "auth.me" || args.ep === "admin.me")) {
            return { ok: true, status: 200, json: { result: { data: { role: db._getCurrentRole() } } } };
          }
          if (!args) {
            return { token: "mock-token", expirationTime: Date.now() + 3600000 };
          }
          return { clip: [], timeOnly: [], eng: [], overlap: [] };
        }),
        addStyleTag: addStyleTagMock,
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
        { path: "/admin/approvals", kind: "page", minRole: "president" },
      ];

      const res = await runRoleUxSweep({
        browser: mockBrowser,
        base: "http://localhost:3002",
        login: vi.fn(async () => {}),
        routes: testRoutes,
        db,
        qaUid: "mock-uid",
      });

      // 권한 없는 경로이므로 세션 가드(hasShell evaluate)는 호출되지 않아야 함
      expect(ensureAdminSessionCalled).toBe(false);
      // 기존 거부 판정 그대로 통과 후 거부 화면 measure 수행 (총 4회)
      expect(addStyleTagMock).toHaveBeenCalledTimes(4);
      // 세션 끊김 없음, 이동 실패 없음
      expect(res.sessionLost).toBe(0);
      expect(res.navFail).toBe(0);
      expect(res.total).toBe(4);
    });
  });
});
