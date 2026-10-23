import { describe, it, expect, beforeEach, vi } from "vitest";

const mockUsers = [
  {
    id: "user-qa-bm",
    openId: "qa-system-branch-manager",
    name: "QA 점검(지점장)",
    email: "qa.bm@coway.local",
    role: "branch_manager",
    branchId: "branch-01",
    workStatus: "on_duty",
    lastCheckInAt: "2026-10-23T09:00:00.000Z",
  },
  {
    id: "user-qa-agent",
    openId: "qa-system-agent",
    name: "QA 점검(상담원)",
    email: "qa.agent@coway.local",
    role: "agent",
    branchId: "branch-01",
    workStatus: "on_duty",
    lastCheckInAt: "2026-10-23T09:00:00.000Z",
  },
  {
    id: "user-regular-agent",
    openId: "agent-regular-01",
    name: "정규 상담원",
    email: "agent@coway.kr",
    role: "agent",
    branchId: "branch-01",
    workStatus: "active",
    lastCheckInAt: "2026-10-23T09:00:00.000Z",
  },
  {
    id: "user-regular-bm",
    openId: "bm-regular-01",
    name: "정규 지점장",
    email: "bm@coway.kr",
    role: "branch_manager",
    branchId: "branch-01",
    workStatus: "active",
    lastCheckInAt: "2026-10-23T09:00:00.000Z",
  },
];

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (colName: string) => {
      const makeQuery = (list: typeof mockUsers) => ({
        where: (field: string, op: string, val: any) => {
          if (op === "in" && Array.isArray(val)) {
            return makeQuery(list.filter((u: any) => val.includes(u[field] ?? u.role)));
          }
          if (op === "==") {
            return makeQuery(list.filter((u: any) => (u[field] ?? u.openId) === val));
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

vi.mock("./db/agentDailyStats.js", () => ({
  getTodayCallCounts: async () => new Map<string, number>(),
  getMonthlyWonRevenue: async () => new Map<string, number>(),
}));

import { listUsers, listAssignees, clearCache } from "./db/admin.users.js";
import { listStaffUsers } from "./db/partnerLeads.js";
import { listOnDutyAgents } from "./db/attendance.js";
import { pickAssignCandidates } from "./db/assignCandidates.js";

describe("PL-QA1 integration: systemUser hidden across all lists", () => {
  beforeEach(() => {
    clearCache();
  });

  it("① 직원 목록(listUsers 기본)에서 qa-system-branch-manager 제외, 일반 직원은 포함", async () => {
    const users = await listUsers(false);
    expect(users.some((u) => u.openId === "qa-system-branch-manager")).toBe(false);
    expect(users.some((u) => u.openId === "qa-system-agent")).toBe(false);
    expect(users.some((u) => u.openId === "agent-regular-01")).toBe(true);
    expect(users.some((u) => u.openId === "bm-regular-01")).toBe(true);
  });

  it("② listAssignees에서 qa-system- 계정 제외, 일반 직원은 포함", async () => {
    const assignees = await listAssignees();
    expect(assignees.some((a) => a.openId === "qa-system-branch-manager")).toBe(false);
    expect(assignees.some((a) => a.openId === "qa-system-agent")).toBe(false);
    expect(assignees.some((a) => a.openId === "agent-regular-01")).toBe(true);
  });

  it("③ 세컨드잡 staffUsers에서 qa-system- 계정 제외, 일반 직원은 포함", async () => {
    const staff = await listStaffUsers();
    expect(staff.some((s) => s.openId === "qa-system-branch-manager")).toBe(false);
    expect(staff.some((s) => s.openId === "qa-system-agent")).toBe(false);
    expect(staff.some((s) => s.openId === "agent-regular-01")).toBe(true);
  });

  it("④ 출근 현황(attendance 목록)에서 qa-system- 계정 제외, 일반 직원은 포함", async () => {
    const onDuty = await listOnDutyAgents();
    expect(onDuty.some((a) => a.openId === "qa-system-branch-manager")).toBe(false);
    expect(onDuty.some((a) => a.openId === "qa-system-agent")).toBe(false);
    expect(onDuty.some((a) => a.openId === "agent-regular-01")).toBe(true);
  });

  it("⑤ 배정 후보(assignCandidates)에서 qa-system- 계정 제외", () => {
    const candidateInput = [
      { openId: "qa-system-agent", role: "agent", status: "active" },
      { openId: "agent-regular-01", role: "agent", status: "active" },
    ];
    const { candidates } = pickAssignCandidates({
      users: candidateInput,
      todayKst: "2026-10-23",
      preferOnDuty: false,
    });
    expect(candidates.map((c) => c.openId)).toEqual(["agent-regular-01"]);
  });
});
