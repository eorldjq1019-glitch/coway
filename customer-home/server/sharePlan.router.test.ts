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

  it("공개 페이지에 노출되는 brandMessage 에 전화·이메일이 있으면 거절하고 저장 0회", async () => {
    const caller = appRouter.createCaller(createContext());
    for (const brandMessage of ["연락주세요 010-1234-5678", "a.b@example.com 으로"]) {
      await expect(caller.sharePlan.create({
        productIds: ["air-purifier"], term: "5년", budget: "2만원대", monthlyTotal: 18900, brandMessage,
      })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    }
    expect(createSharedRentalPlan).not.toHaveBeenCalled();
  });

  it("만료된 공유의 투표 목록은 비어 있다", async () => {
    getActiveSharedRentalPlan.mockResolvedValue(null);
    const caller = appRouter.createCaller(createContext());
    await expect(caller.sharePlan.getVotes({ token: "expired01" })).resolves.toEqual([]);
  });

  it("vote 의 deviceId·productId 는 64자까지", async () => {
    const caller = appRouter.createCaller(createContext());
    await expect(caller.sharePlan.vote({
      token: "sharedPlan1", deviceId: "d".repeat(65), productId: "p1", type: "like",
    })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });
});
