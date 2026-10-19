import { describe, expect, it, vi } from "vitest";

const mockUsers: any[] = [
  { id: "u-3", openId: "admin-1", name: "최관리자", role: "super_admin" },
  { id: "u-1", openId: "agent-1", name: "강상담", role: "agent" },
  { id: "u-2", openId: "mgr-1", name: "박지점장", role: "manager" },
  { id: "u-4", openId: "pending-1", name: "나대기", role: "pending" },
  { id: "u-5", openId: "pres-1", name: "가본사", role: "president" },
  { id: "u-6", openId: "dev-1", name: "하개발", role: "developer" },
];

const mockLeads: any[] = [
  {
    id: "lead-1",
    name: "고객1",
    phone: "01011112222",
    status: "new",
    assignedToUserId: "agent-1",
    createdAt: new Date("2026-09-01"),
    source: "partner_application",
  },
  {
    id: "lead-2",
    name: "고객2",
    phone: "01011112222",
    status: "consulting",
    assignedToUserId: "mgr-1",
    createdAt: new Date("2026-09-02"),
    source: "partner_application",
  },
  {
    id: "lead-3",
    name: "고객3",
    phone: "01033334444",
    status: "installed",
    assignedToUserId: null,
    createdAt: new Date("2026-09-03"),
    source: "partner_application",
  },
];

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (colName: string) => {
      if (colName === "users") {
        const createQuery = (roles: string[] = []) => {
          const q: any = {
            limit: () => q,
            orderBy: () => q,
            where: (_field: string, _op: string, r: string[]) => createQuery(r),
            get: async () => ({
              docs: mockUsers
                .filter((u) => roles.includes(u.role))
                .map((u) => ({ id: u.id, data: () => u })),
            }),
          };
          return q;
        };
        return {
          where: (_field: string, _op: string, roles: string[]) => createQuery(roles),
          limit: () => createQuery(),
          orderBy: () => createQuery(),
          doc: (uid: string) => ({ id: uid }),
        };
      }
      if (colName === "consultationRequests") {
        return {
          orderBy: () => ({
            limit: () => ({
              get: async () => ({
                docs: mockLeads.map((l) => ({
                  id: l.id,
                  data: () => l,
                })),
              }),
            }),
          }),
        };
      }
      const fallbackQuery: any = {
        where: () => fallbackQuery,
        limit: () => fallbackQuery,
        orderBy: () => fallbackQuery,
        get: async () => ({ docs: [] }),
      };
      return fallbackQuery as any;
    },
    getAll: async (...refs: any[]) => {
      return refs.map((r) => {
        const found = mockUsers.find((u) => u.id === r.id || u.openId === r.id);
        return {
          id: r.id,
          exists: Boolean(found),
          data: () => found,
        };
      });
    },
  },
}));

import { listStaffUsers, listOperationsLeads } from "./db/partnerLeads.js";

describe("partnerLeads 운영 리드 및 스태프 조회 검증", () => {
  it("listStaffUsers: agent·manager·president·developer 만 돌려주고 super_admin·pending 은 제외하며 이름 가나다순으로 정렬한다", async () => {
    const staff = await listStaffUsers();
    expect(staff).toHaveLength(4);
    expect(staff.map((s) => s.name)).toEqual(["가본사", "강상담", "박지점장", "하개발"]);
    expect(staff.some((s) => (s as any).role === "pending")).toBe(false);
    expect(staff.some((s) => (s as any).role === "super_admin")).toBe(false);
    expect(staff.some((s) => s.role === "president")).toBe(true);
    expect(staff.some((s) => s.role === "developer")).toBe(true);
  });

  it("listOperationsLeads: 담당자 이름 매핑 및 전화번호 중복 건수를 정확히 산출한다", async () => {
    const leads = await listOperationsLeads(50);
    expect(leads).toHaveLength(3);

    const lead1 = leads.find((l) => l.id === "lead-1");
    expect(lead1?.assigneeName).toBe("강상담");
    expect(lead1?.duplicateCount).toBe(2);

    const lead2 = leads.find((l) => l.id === "lead-2");
    expect(lead2?.assigneeName).toBe("박지점장");
    expect(lead2?.duplicateCount).toBe(2);

    const lead3 = leads.find((l) => l.id === "lead-3");
    expect(lead3?.assigneeName).toBeNull();
    expect(lead3?.duplicateCount).toBe(1);
  });

  it("고객 상담(source home_form) 1건과 파기 지원서(isPurged true) 1건을 더해도 listOperationsLeads 결과는 3건이다", async () => {
    mockLeads.push(
      {
        id: "lead-cust",
        name: "일반고객",
        phone: "01055556666",
        status: "new",
        assignedToUserId: null,
        createdAt: new Date("2026-09-04"),
        source: "home_form",
      },
      {
        id: "lead-purged",
        name: "파기지원",
        phone: "01077778888",
        status: "new",
        assignedToUserId: null,
        createdAt: new Date("2026-09-05"),
        source: "partner_application",
        isPurged: true,
      }
    );
    try {
      const leads = await listOperationsLeads(50);
      expect(leads).toHaveLength(3);
    } finally {
      mockLeads.splice(3);
    }
  });
});
