import { beforeEach, describe, expect, it, vi } from "vitest";

const { createSharedRentalPlan, getActiveSharedRentalPlan } = vi.hoisted(() => ({
  createSharedRentalPlan: vi.fn(),
  getActiveSharedRentalPlan: vi.fn(),
}));

vi.mock("./db", () => ({
  createSharedRentalPlan,
  getActiveSharedRentalPlan,
}));

import { appRouter } from "./routers";

function createContext() {
  return {
    user: null,
    req: { protocol: "https", headers: {} },
    res: { clearCookie: vi.fn() },
  } as any;
}

describe("shared rental plan router", () => {
  beforeEach(() => vi.clearAllMocks());

  it("creates an opaque, expiring link record from a selected plan", async () => {
    const caller = appRouter.createCaller(createContext());
    const result = await caller.sharePlan.create({
      productIds: ["air-purifier", "water-purifier"],
      term: "5년",
      budget: "2만원대",
      monthlyTotal: 43800,
      brandMessage: "문턱 너머의 하루",
      expiresInDays: 7,
    });

    expect(result.token).toHaveLength(10);
    expect(result.expiresAt.getTime()).toBeGreaterThan(Date.now());
    expect(createSharedRentalPlan).toHaveBeenCalledWith(expect.objectContaining({
      productIds: ["air-purifier", "water-purifier"],
      term: "5년",
      monthlyTotal: 43800,
    }));
  });

  it("returns only active shared plan data to a recipient", async () => {
    getActiveSharedRentalPlan.mockResolvedValue({
      token: "sharedPlan1",
      productIds: ["air-purifier"],
      term: "5년",
      budget: "2만원대",
      monthlyTotal: 18900,
      brandMessage: "문턱 너머의 하루",
      expiresAt: new Date("2026-08-21T00:00:00.000Z"),
    });
    const caller = appRouter.createCaller(createContext());

    await expect(caller.sharePlan.resolve({ token: "sharedPlan1" })).resolves.toMatchObject({
      productIds: ["air-purifier"],
      monthlyTotal: 18900,
      brandMessage: "문턱 너머의 하루",
    });
  });

  it("returns null when the link is expired or unknown", async () => {
    getActiveSharedRentalPlan.mockResolvedValue(null);
    const caller = appRouter.createCaller(createContext());
    await expect(caller.sharePlan.resolve({ token: "expired01" })).resolves.toBeNull();
  });
});
