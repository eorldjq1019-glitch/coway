import { describe, it, expect, vi, beforeEach } from "vitest";

const m = vi.hoisted(() => ({
  flags: vi.fn(),
  closeMonth: vi.fn(),
  confirmSettlement: vi.fn(),
  markPaid: vi.fn(),
  closeMonthRewards: vi.fn(),
  confirmMonthRewards: vi.fn(),
  confirmPartnerRewards: vi.fn(),
  payAllRemaining: vi.fn(),
  exportCsv: vi.fn(),
}));

vi.mock("./db/featureFlags.js", () => ({ listFeatureFlags: m.flags }));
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

const ctx = { user: { id: "p-1", openId: "p-1", role: "president", email: "p@coway.test" } } as any;
const flag = (isEnabled: boolean) => [{ key: "payout_settlement", isEnabled, disabledMessage: "off" }];

const calls = {
  close: () => partnerSettlementRouter.createCaller(ctx).close({ yearMonth: "2026-09" }),
  confirm: () => partnerSettlementRouter.createCaller(ctx).confirm({ yearMonth: "2026-09" }),
  markPaid: () => partnerSettlementRouter.createCaller(ctx).markPaid({ yearMonth: "2026-09" }),
  exportSettlementCsv: () => partnerAdminRouter.createCaller(ctx).exportSettlementCsv({ year: 2026, month: 9 }),
};
const spies = { close: m.closeMonthRewards, confirm: m.confirmMonthRewards, markPaid: m.payAllRemaining, exportSettlementCsv: m.exportCsv };

describe("payout_settlement 스위치 서버 차단", () => {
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
    it(`${name}: 꺼짐 → FORBIDDEN, 호출 0회`, async () => {
      m.flags.mockResolvedValue(flag(false));
      await expect(calls[name]()).rejects.toMatchObject({ code: "FORBIDDEN" });
      expect(spies[name]).not.toHaveBeenCalled();
    });
    it(`${name}: 켜짐 → 호출 1회`, async () => {
      m.flags.mockResolvedValue(flag(true));
      await calls[name]();
      expect(spies[name]).toHaveBeenCalledTimes(1);
    });
    it(`${name}: 스위치 조회 throw → 차단(FAIL_CLOSED)`, async () => {
      m.flags.mockRejectedValue(new Error("down"));
      await expect(calls[name]()).rejects.toMatchObject({ code: "FORBIDDEN" });
      expect(spies[name]).not.toHaveBeenCalled();
    });
  }
});
