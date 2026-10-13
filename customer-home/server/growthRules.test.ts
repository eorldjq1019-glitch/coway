import { describe, it, expect, vi, beforeEach } from "vitest";

const day = 86_400_000;
const mk = (o: any) => ({ id: "p", name: "n", status: "active", priority: 1, conditionsJson: { minProductCount: 2 }, benefitJson: { message: "m" }, startsAt: null, endsAt: null, createdBy: "secret", ...o });
let promos: any[] = [];
let rules: any[] = [];
const mockUpdate = vi.fn(async (..._a: any[]) => undefined);
const mockAudit = vi.fn(async (..._a: any[]) => undefined);

vi.mock("./db.js", async (orig) => ({
  ...(await orig<any>()),
  listPromotionRules: async () => promos,
  listProductCompatibilityRules: async () => rules,
  updatePromotionRule: (...a: any[]) => mockUpdate(...a),
  updateProductCompatibilityRule: vi.fn(async () => undefined),
  createAuditLog: (...a: any[]) => mockAudit(...a),
}));

import { growthRulesRouter } from "./routers/growthRules.js";

const admin = () => growthRulesRouter.createCaller({ user: { openId: "pres-1", role: "president" } } as any);

describe("growthRules", () => {
  beforeEach(() => { mockUpdate.mockClear(); mockAudit.mockClear(); });

  it("public: active·기간 안만, createdBy 미포함", async () => {
    promos = [
      mk({ id: "ok" }),
      mk({ id: "draft", status: "draft" }),
      mk({ id: "paused", status: "paused" }),
      mk({ id: "old", endsAt: new Date(Date.now() - day) }),
      mk({ id: "future", startsAt: new Date(Date.now() + day) }),
    ];
    rules = [];
    const res = await growthRulesRouter.createCaller({} as any).public();
    expect(res.promotions.map((p) => p.id)).toEqual(["ok"]);
    expect(JSON.stringify(res)).not.toContain("secret");
  });

  it("public combos: recommended·compatible만", async () => {
    promos = [];
    rules = [
      { id: "a", name: "a", ruleType: "recommended", productIds: ["x", "y"], message: "", active: 1, createdBy: "s" },
      { id: "b", name: "b", ruleType: "excluded", productIds: ["x", "y"], message: "", active: 1, createdBy: "s" },
      { id: "c", name: "c", ruleType: "requires_review", productIds: ["x", "y"], message: "", active: 1, createdBy: "s" },
    ];
    const res = await growthRulesRouter.createCaller({} as any).public();
    expect(res.combos.map((c) => c.id)).toEqual(["a"]);
  });

  it("setPromotionStatus: 관리자 → update 1·감사 1", async () => {
    await admin().setPromotionStatus({ id: "p1", status: "active" });
    expect(mockUpdate).toHaveBeenCalledTimes(1);
    expect(mockAudit).toHaveBeenCalledTimes(1);
  });

  it("setPromotionStatus: 상담원 → FORBIDDEN·update 0", async () => {
    const agent = growthRulesRouter.createCaller({ user: { openId: "a1", role: "agent" } } as any);
    await expect(agent.setPromotionStatus({ id: "p1", status: "active" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it("setPromotionProducts: minProductCount 유지하며 병합", async () => {
    promos = [mk({ id: "p1" })];
    await admin().setPromotionProducts({ id: "p1", productIds: ["a"] });
    expect(mockUpdate.mock.calls[0][1]).toEqual({ conditionsJson: { minProductCount: 2, productIds: ["a"] } });
  });
});
