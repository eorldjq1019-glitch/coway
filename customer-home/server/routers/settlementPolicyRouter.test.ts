import { describe, it, expect, vi } from "vitest";
import { TRPCError } from "@trpc/server";

vi.mock("../db/settlementPolicy.js", () => ({
  PRODUCT_CATEGORY_START_ENABLED: false,
  getSettlementPolicyState: vi.fn().mockResolvedValue({ state: "not_started" }),
  getSettlementPolicyHistory: vi.fn().mockResolvedValue([]),
  appendSettlementPolicyVersion: vi.fn().mockResolvedValue({ success: true, version: 1, mode: "tier" }),
}));

import { settlementPolicyRouter } from "./settlementPolicyRouter.js";

function createCaller(role: string, openId = "u-test") {
  return settlementPolicyRouter.createCaller({
    user: { openId, role, name: "테스터", email: "test@example.com" } as any,
    claims: { role },
    role,
  } as any);
}

describe("settlementPolicyRouter RBAC", () => {
  it("1. 팀장(manager)은 state 조회를 거부당함 (FORBIDDEN)", async () => {
    const caller = createCaller("manager");
    await expect(caller.state()).rejects.toThrow(TRPCError);
    await expect(caller.state()).rejects.toThrow("사장님(대표) 이상의 권한이 필요합니다.");
  });

  it("2. 대표(president)는 state 조회 성공하지만 setMode는 거부당함 (FORBIDDEN)", async () => {
    const caller = createCaller("president");
    const state = await caller.state();
    expect(state).toEqual({ state: "not_started", productCategoryEnabled: false });

    await expect(
      caller.setMode({
        mode: "tier",
        reason: "정산 정책 변경 시도",
      })
    ).rejects.toThrow(TRPCError);
    await expect(
      caller.setMode({
        mode: "tier",
        reason: "정산 정책 변경 시도",
      })
    ).rejects.toThrow("개발자(시스템 총괄) 권한이 필요합니다.");
  });

  it("3. 개발자(super_admin)는 setMode 성공", async () => {
    const caller = createCaller("super_admin");
    const res = await caller.setMode({
      mode: "tier",
      reason: "개발자 직접 전환 테스트",
    });
    expect(res).toEqual({ success: true, version: 1, mode: "tier" });
  });
});
