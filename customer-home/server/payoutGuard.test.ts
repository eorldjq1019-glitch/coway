import { describe, it, expect, vi, beforeEach } from "vitest";

const m = vi.hoisted(() => ({
  closeMonth: vi.fn(),
  confirmSettlement: vi.fn(),
  markPaid: vi.fn(),
  closeMonthRewards: vi.fn(),
  confirmMonthRewards: vi.fn(),
  confirmPartnerRewards: vi.fn(),
  payAllRemaining: vi.fn(),
  exportCsv: vi.fn(),
}));

vi.mock("./db/partnerSettlements.js", async (orig) => ({
  ...(await orig<any>()),
  closeMonth: m.closeMonth,
  confirmSettlement: m.confirmSettlement,
  markPaid: m.markPaid,
}));
vi.mock("./db/rewardSettlement.js", () => ({
  closeMonthRewards: m.closeMonthRewards,
  confirmMonthRewards: m.confirmMonthRewards,
  confirmPartnerRewards: m.confirmPartnerRewards,
}));
vi.mock("./db/rewardPayout.js", () => ({
  payAllRemaining: m.payAllRemaining,
}));
vi.mock("./db/partnerSettlementExport.js", async (orig) => ({
  ...(await orig<any>()),
  exportPartnerSettlementCsv: m.exportCsv,
}));
vi.mock("./db.js", async (orig) => ({ ...(await orig<any>()), createAuditLog: vi.fn() }));
vi.mock("./db/settlementAudit.js", () => ({ auditOnce: vi.fn() }));

import { partnerSettlementRouter } from "./routers/partnerSettlementRouter.js";
import { partnerAdminRouter } from "./routers/partnerAdmin.js";

const presCtx = { user: { id: "p-1", openId: "p-1", role: "president", email: "p@coway.test" } } as any;
const agentCtx = { user: { id: "a-1", openId: "a-1", role: "agent", email: "a@coway.test" } } as any;

const calls = {
  close: (ctx: any) => partnerSettlementRouter.createCaller(ctx).close({ yearMonth: "2026-09" }),
  confirm: (ctx: any) => partnerSettlementRouter.createCaller(ctx).confirm({ yearMonth: "2026-09" }),
  markPaid: (ctx: any) => partnerSettlementRouter.createCaller(ctx).markPaid({ yearMonth: "2026-09" }),
  exportSettlementCsv: (ctx: any) => partnerAdminRouter.createCaller(ctx).exportSettlementCsv({ year: 2026, month: 9 }),
};
const spies = { close: m.closeMonthRewards, confirm: m.confirmMonthRewards, markPaid: m.payAllRemaining, exportSettlementCsv: m.exportCsv };

describe("payout_settlement 삭제 후: 플래그 없이 권한대로 동작", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    m.closeMonth.mockResolvedValue({});
    m.confirmSettlement.mockResolvedValue({ isIdempotent: true });
    m.markPaid.mockResolvedValue(undefined);
    m.closeMonthRewards.mockResolvedValue({});
    m.confirmMonthRewards.mockResolvedValue({ isIdempotent: true });
    m.confirmPartnerRewards.mockResolvedValue({ isIdempotent: true });
    m.payAllRemaining.mockResolvedValue({ paidCount: 0, failed: [] });
    m.exportCsv.mockResolvedValue({ csv: "" });
  });

  for (const name of Object.keys(calls) as (keyof typeof calls)[]) {
    it(`${name}: 플래그 없이 권한대로 동작 (president 호출 1회)`, async () => {
      await calls[name](presCtx);
      expect(spies[name]).toHaveBeenCalledTimes(1);
    });

    it(`${name}: 권한 없는 역할(agent)은 여전히 FORBIDDEN`, async () => {
      await expect(calls[name](agentCtx)).rejects.toMatchObject({ code: "FORBIDDEN" });
      expect(spies[name]).not.toHaveBeenCalled();
    });
  }
});
