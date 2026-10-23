import { describe, expect, it, beforeEach, vi } from "vitest";

const mockUsers = [
  {
    id: "user-qa-sys",
    openId: "qa-sys-open",
    name: "QA 점검 계정",
    email: "qa@coway.local",
    role: "president",
    systemAccount: true,
    workStatus: "active",
  },
  {
    id: "user-pres-normal",
    openId: "pres-normal-open",
    name: "일반 대표",
    email: "pres@coway.test",
    role: "president",
    workStatus: "active",
  },
  {
    id: "user-agent-normal",
    openId: "agent-normal-open",
    name: "일반 상담원",
    email: "agent@coway.test",
    role: "agent",
    workStatus: "active",
  },
  {
    id: "user-dev-super",
    openId: "dev-super-open",
    name: "개발자",
    email: "dev@coway.test",
    role: "super_admin",
    workStatus: "active",
  },
];

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (colName: string) => {
      const makeQuery = (list: typeof mockUsers) => ({
        where: (_field: string, op: string, val: any) => {
          if (op === "in" && Array.isArray(val)) {
            return makeQuery(list.filter((u) => val.includes(u.role)));
          }
          return makeQuery(list);
        },
        limit: () => makeQuery(list),
        get: async () => ({
          empty: list.length === 0,
          docs: list.map((u) => ({
            id: u.id,
            data: () => ({ ...u }),
          })),
        }),
      });
      return makeQuery(mockUsers);
    },
  },
}));

import { listUsers, listAssignees, clearCache } from "./db/admin.users.js";
import { listStaffUsers } from "./db/partnerLeads.js";

describe("SYS1: systemAccount 점검 계정 숨김 검증", () => {
  beforeEach(() => {
    clearCache();
  });

  it("① listUsers(false)에 systemAccount 대표 문서 없고, listUsers(true)에도 시스템 계정은 제외(일반 super_admin은 보임)", async () => {
    const publicUsers = await listUsers(false);
    expect(publicUsers.some((u) => u.openId === "qa-sys-open")).toBe(false);
    expect(publicUsers.some((u) => u.systemAccount === true)).toBe(false);

    const devUsers = await listUsers(true);
    expect(devUsers.some((u) => u.openId === "qa-sys-open")).toBe(false);
    expect(devUsers.some((u) => u.systemAccount === true)).toBe(false);
    expect(devUsers.some((u) => u.openId === "dev-super-open")).toBe(true);
    const devSuper = devUsers.find((u) => u.openId === "dev-super-open");
    expect(devSuper?.role).toBe("super_admin");
  });

  it("② listAssignees에 systemAccount 계정 없음", async () => {
    const assignees = await listAssignees();
    expect(assignees.some((a) => a.openId === "qa-sys-open")).toBe(false);
    expect(assignees.some((a) => a.id === "user-qa-sys")).toBe(false);
    expect(assignees.some((a) => a.openId === "pres-normal-open")).toBe(true);
  });

  it("③ listStaffUsers에 systemAccount 계정 없음", async () => {
    const staff = await listStaffUsers();
    expect(staff.some((s) => s.openId === "qa-sys-open")).toBe(false);
    expect(staff.some((s) => s.id === "user-qa-sys")).toBe(false);
    expect(staff.some((s) => s.openId === "pres-normal-open")).toBe(true);
  });

  it("④ systemAccount 없는 일반 대표는 listUsers(false)에 그대로 있음", async () => {
    const users = await listUsers(false);
    const normalPres = users.find((u) => u.openId === "pres-normal-open");
    expect(normalPres).toBeDefined();
    expect(normalPres?.role).toBe("president");
    expect(normalPres?.systemAccount).toBeUndefined();
  });

  it("⑤ 캐시 적중 경로에서도 같은 결과 (listUsers false/true 및 listAssignees)", async () => {
    await listUsers(true);

    const cachedPublic = await listUsers(false);
    expect(cachedPublic.some((u) => u.openId === "qa-sys-open")).toBe(false);
    expect(cachedPublic.some((u) => u.openId === "pres-normal-open")).toBe(true);
    expect(cachedPublic.some((u) => u.openId === "dev-super-open")).toBe(false);

    const cachedDev = await listUsers(true);
    expect(cachedDev.some((u) => u.openId === "qa-sys-open")).toBe(false);
    expect(cachedDev.some((u) => u.openId === "dev-super-open")).toBe(true);

    const cachedAssignees = await listAssignees();
    expect(cachedAssignees.some((a) => a.openId === "qa-sys-open")).toBe(false);
    expect(cachedAssignees.some((a) => a.openId === "pres-normal-open")).toBe(true);
  });
});
