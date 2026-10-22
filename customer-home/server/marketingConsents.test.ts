import { describe, expect, it, vi, beforeEach } from "vitest";
import { marketingConsentsRouter } from "./routers/marketingConsents.js";

const mockAuditLogs: any[] = [];
let mockConsultations: any[] = [];

vi.mock("./_core/firestore.js", () => {
  return {
    firestore: {
      collection: vi.fn((colName: string) => {
        if (colName === "auditLogs") {
          return {
            add: vi.fn(async (data: any) => {
              mockAuditLogs.push(data);
              return { id: `audit-${mockAuditLogs.length}` };
            }),
            doc: vi.fn((id?: string) => ({ id: id ?? "audit-new" })),
          };
        }
        return {
          where: vi.fn((field: string, op: string, val: any) => {
            const q: any = {
              orderBy: vi.fn(() => q),
              limit: vi.fn(() => ({
                get: vi.fn(async () => {
                  let filtered = [...mockConsultations];
                  if (field === "marketingConsentAt" && op === "!=") {
                    filtered = filtered.filter((d) => d.marketingConsentAt != null);
                  }
                  return {
                    docs: filtered.map((doc) => ({
                      id: doc.id,
                      data: () => doc,
                    })),
                  };
                }),
              })),
            };
            return q;
          }),
          doc: vi.fn((id: string) => ({
            get: vi.fn(async () => {
              const target = mockConsultations.find((d) => d.id === id);
              return {
                exists: Boolean(target),
                id,
                data: () =>
                  target
                    ? { branchId: "branch-a", assigneeId: null, ...target }
                    : undefined,
              };
            }),
            update: vi.fn(async (updates: any) => {
              const target = mockConsultations.find((d) => d.id === id);
              if (target) {
                Object.assign(target, updates);
              }
            }),
          })),
        };
      }),
      runTransaction: vi.fn(async (fn: any) =>
        fn({
          update: (ref: any, updates: any) => ref.update(updates),
          create: (_ref: any, data: any) => { mockAuditLogs.push(data); },
        })
      ),
    },
  };
});

describe("HOTFIX19-C: marketingConsents router", () => {
  beforeEach(() => {
    mockAuditLogs.length = 0;
    mockConsultations = [
      {
        id: "lead-1",
        name: "홍길동",
        phone: "010-1234-5678",
        marketingConsentAt: "2026-09-01T10:00:00Z",
        source: "customer",
        nightConsent: true,
        branchId: "branch-a",
      },
      {
        id: "lead-2",
        customerName: "김파트너",
        phone: "010-9999-8888",
        marketingConsentAt: "2023-01-01T10:00:00Z",
        source: "partner",
        nightConsent: false,
        branchId: "branch-a",
      },
      {
        id: "lead-3",
        name: "이미옵트아웃",
        phone: "010-1111-2222",
        marketingConsentAt: "2026-08-01T10:00:00Z",
        marketingOptOutAt: "2026-08-02T10:00:00Z",
        source: "customer",
        branchId: "branch-a",
      },
      {
        id: "lead-4",
        name: "미동의자",
        phone: "010-3333-4444",
        source: "customer",
        branchId: "branch-a",
      },
    ];
  });

  it("list는 옵트아웃 및 미동의자를 제외하고 마스킹된 목록을 반환한다", async () => {
    const caller = marketingConsentsRouter.createCaller({
      user: { openId: "m1", role: "president", branchId: "branch-a" },
    } as any);

    const res = await caller.list({});
    expect(res.items.length).toBe(2);
    expect(res.items.some((i) => i.id === "lead-3")).toBe(false);
    expect(res.items.some((i) => i.id === "lead-4")).toBe(false);
    expect(res.items[0].phone).toContain("****");
    expect(res.items.find((i) => i.id === "lead-2")?.needsRenewal).toBe(true);
  });

  it("매니저가 exportCsv 호출 시 403 FORBIDDEN 에러가 발생한다", async () => {
    const mgrCaller = marketingConsentsRouter.createCaller({
      user: { openId: "m1", role: "manager", branchId: "branch-a" },
    } as any);

    await expect(
      mgrCaller.exportCsv({ reason: "권한 테스트" })
    ).rejects.toThrow(/사장님\(대표\)|FORBIDDEN/);
  });

  it("사장이 exportCsv 호출 시 UTF-8 BOM, 수식 방어 및 감사로그를 기록한다", async () => {
    mockConsultations.push({
      id: "lead-inj",
      name: "=CMD('calc')",
      phone: "010-5555-6666",
      marketingConsentAt: "2026-09-02T10:00:00Z",
      source: "customer",
      branchId: "branch-a",
    });

    const presCaller = marketingConsentsRouter.createCaller({
      user: { openId: "p1", role: "president", email: "ceo@coway.test" },
    } as any);

    const res = await presCaller.exportCsv({ reason: "마케팅 DM 발송" });
    expect(res.csv.startsWith("\uFEFF")).toBe(true);
    expect(res.csv).toContain("'=CMD('calc')");
    expect(res.csv).toContain("010-5555-6666");
    expect(mockAuditLogs.some((l) => l.action === "marketing.export")).toBe(true);
  });

  it("매니저가 optOut 호출 시 marketingOptOutAt이 기록되고 다음 list에서 제외된다", async () => {
    const caller = marketingConsentsRouter.createCaller({
      user: { openId: "m1", role: "president", branchId: "branch-a" },
    } as any);

    const optRes = await caller.optOut({
      id: "lead-1",
      reason: "고객 유선 요청으로 수신거부 처리",
    });
    expect(optRes.success).toBe(true);
    expect(mockConsultations.find((d) => d.id === "lead-1")?.marketingOptOutAt).toBeInstanceOf(Date);
    expect(mockAuditLogs.some((l) => l.action === "marketing.opt_out")).toBe(true);

    const listAfter = await caller.list({});
    expect(listAfter.items.some((i) => i.id === "lead-1")).toBe(false);
  });
});