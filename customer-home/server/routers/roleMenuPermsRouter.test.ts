import { describe, it, expect, vi, beforeEach } from "vitest";
import { appRouter } from "../routers.js";
import { defaultGrants, MENU_IDS, PRESIDENT_ONLY_MENUS, FIELD_STAFF_MENU_ROLES } from "../../shared/roleMenuPerms.js";
import { PRESIDENT_ONLY_SAVE_ERR_MSG } from "./roleMenuPermsRouter.js";

const mockDocs = new Map<string, any>();
let simulateDegraded = false;

vi.mock("../_core/firestore.js", () => {
  return {
    firestore: {
      collection: (colName: string) => ({
        doc: (docId: string) => {
          const docPath = `${colName}/${docId}`;
          return {
            path: docPath,
            id: docId,
            get: async () => {
              if (simulateDegraded) throw new Error("Firestore down");
              const d = mockDocs.get(docPath);
              return {
                id: docId,
                exists: Boolean(d),
                data: () => d,
              };
            },
            set: async (val: any) => {
              mockDocs.set(docPath, val);
            },
          };
        },
      }),
      runTransaction: async (cb: (tx: any) => Promise<any>) => {
        const tx = {
          get: async (ref: any) => {
            if (simulateDegraded) throw new Error("Firestore down");
            const d = mockDocs.get(ref.path);
            return {
              id: ref.id,
              exists: Boolean(d),
              data: () => d,
            };
          },
          set: (ref: any, data: any) => {
            mockDocs.set(ref.path, data);
          },
          create: (ref: any, data: any) => {
            mockDocs.set(ref.path, data);
          },
        };
        return cb(tx);
      },
    },
  };
});

function createCaller(user: { openId: string; role: string; email?: string } | null) {
  return appRouter.createCaller({
    user: user as any,
    req: {
      headers: {},
      cookies: {},
    } as any,
    res: {
      cookie: () => {},
      clearCookie: () => {},
    } as any,
  });
}

describe("server/routers/roleMenuPermsRouter (PL-RP1-3)", () => {
  beforeEach(() => {
    mockDocs.clear();
    simulateDegraded = false;
  });

  it("agent·manager·branch_manager 호출 → FORBIDDEN 이고 문서·감사 쓰기 0회", async () => {
    for (const role of ["agent", "manager", "branch_manager"]) {
      const caller = createCaller({ openId: `user-${role}`, role, email: `${role}@coway.test` });

      // get 호출 차단
      await expect(caller.roleMenuPerms.get()).rejects.toThrow("사장님(대표) 이상의 권한이 필요합니다.");

      // save 호출 차단
      await expect(
        caller.roleMenuPerms.save({
          grants: defaultGrants(),
          expectedVersion: 0,
        })
      ).rejects.toThrow("사장님(대표) 이상의 권한이 필요합니다.");
    }

    expect(mockDocs.size).toBe(0);
  });

  it("president 및 super_admin 은 get 및 save 호출 성공", async () => {
    const presCaller = createCaller({ openId: "pres-1", role: "president", email: "pres@coway.test" });
    const initial = await presCaller.roleMenuPerms.get();
    expect(initial.version).toBe(0);
    expect(initial.degraded).toBe(false);
    expect(initial.grants).toEqual(defaultGrants());

    // president save
    const updatedGrants = defaultGrants();
    updatedGrants.insights.agent = true;
    const saveRes = await presCaller.roleMenuPerms.save({
      grants: updatedGrants,
      expectedVersion: 0,
    });
    expect(saveRes.version).toBe(1);

    // super_admin get & save
    const adminCaller = createCaller({ openId: "dev-1", role: "super_admin", email: "dev@coway.test" });
    const adminGet = await adminCaller.roleMenuPerms.get();
    expect(adminGet.version).toBe(1);
    expect(adminGet.grants.insights.agent).toBe(true);

    const saveRes2 = await adminCaller.roleMenuPerms.save({
      grants: updatedGrants,
      expectedVersion: 1,
    });
    expect(saveRes2.version).toBe(2);
  });

  it("입력에 메뉴 하나라도 빠지면 BAD_REQUEST 발생 및 쓰기 0회", async () => {
    const presCaller = createCaller({ openId: "pres-1", role: "president" });
    const brokenGrants = defaultGrants() as any;
    delete brokenGrants.auditLogs; // 메뉴 1개 누락

    await expect(
      presCaller.roleMenuPerms.save({
        grants: brokenGrants,
        expectedVersion: 0,
      })
    ).rejects.toThrow();

    expect(mockDocs.size).toBe(0);
  });

  it("현재 조회가 degraded 상태이면 save 호출 시 SERVICE_UNAVAILABLE 및 쓰기 0회", async () => {
    const presCaller = createCaller({ openId: "pres-1", role: "president" });
    simulateDegraded = true;

    await expect(
      presCaller.roleMenuPerms.save({
        grants: defaultGrants(),
        expectedVersion: 0,
      })
    ).rejects.toThrow("현재 저장소 상태가 저하(degraded)되어 권한표를 저장할 수 없습니다.");

    expect(mockDocs.size).toBe(0);
  });

  it("대표가 8메뉴 × 3직급 각각 그 한 칸만 true 인 grants 로 save(24회) 시 BAD_REQUEST 및 쓰기 0", async () => {
    const presCaller = createCaller({ openId: "pres-1", role: "president" });
    for (const m of PRESIDENT_ONLY_MENUS) {
      for (const r of FIELD_STAFF_MENU_ROLES) {
        const testGrants = defaultGrants();
        testGrants[m][r] = true;
        await expect(
          presCaller.roleMenuPerms.save({
            grants: testGrants,
            expectedVersion: 0,
          })
        ).rejects.toMatchObject({ code: "BAD_REQUEST", message: PRESIDENT_ONLY_SAVE_ERR_MSG });
      }
    }
    expect(mockDocs.size).toBe(0);
  });

  it("DB에 8메뉴가 true 로 저장되어 있어도 roleMenuPerms.get() 조회 시 false 로 정규화된다", async () => {
    const presCaller = createCaller({ openId: "pres-1", role: "president" });
    mockDocs.set("systemConfigs/roleMenuPermissions", {
      grants: { ...defaultGrants(), auditLogs: { agent: true, manager: true, branch_manager: true } },
      version: 3,
    });
    const res = await presCaller.roleMenuPerms.get();
    expect(res.grants.auditLogs.agent).toBe(false);
    expect(res.grants.auditLogs.manager).toBe(false);
    expect(res.grants.auditLogs.branch_manager).toBe(false);
    expect(res.version).toBe(3);
  });
});
