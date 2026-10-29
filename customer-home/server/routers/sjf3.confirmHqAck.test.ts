import { describe, it, expect, vi, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";

const mockReconciliations: Record<string, any> = {};
const mockSettlements: Record<string, any> = {};
let confirmMonthRewardsCalls: any[] = [];
let auditOnceCalls: any[] = [];

vi.mock("../_core/firestore.js", () => ({
  firestore: {
    collection: (name: string) => ({
      doc: (id: string) => ({
        get: vi.fn(async () => {
          if (name === "hqReconciliations") {
            const data = mockReconciliations[id];
            return { exists: Boolean(data), data: () => data };
          }
          if (name === "settlements") {
            const data = mockSettlements[id];
            return { exists: Boolean(data), data: () => data };
          }
          return { exists: false, data: () => undefined };
        }),
        set: vi.fn(async (d: any) => {
          if (name === "hqReconciliations") mockReconciliations[id] = d;
          if (name === "settlements") mockSettlements[id] = d;
        }),
      }),
    }),
  },
}));

vi.mock("../db/rewardSettlement.js", () => ({
  closeMonthRewards: vi.fn(),
  confirmPartnerRewards: vi.fn(),
  confirmMonthRewards: vi.fn(async (...args: any[]) => {
    confirmMonthRewardsCalls.push(args);
    return { success: true };
  }),
}));

vi.mock("../db/settlementAudit.js", () => ({
  auditOnce: vi.fn(async (...args: any[]) => {
    auditOnceCalls.push(args);
  }),
}));

vi.mock("../db.js", () => ({
  createAuditLog: vi.fn(),
}));

import { partnerSettlementRouter } from "./partnerSettlementRouter.js";

describe("partnerSettlement.confirmHq acknowledgment and yearMonth validation", () => {
  const presidentCtx: any = {
    user: {
      openId: "president-1",
      role: "president",
      email: "president@example.com",
    },
  };
  const caller = partnerSettlementRouter.createCaller(presidentCtx);

  beforeEach(() => {
    for (const k of Object.keys(mockReconciliations)) delete mockReconciliations[k];
    for (const k of Object.keys(mockSettlements)) delete mockSettlements[k];
    confirmMonthRewardsCalls = [];
    auditOnceCalls = [];
  });

  it("(a) 대사 문서 onlyHqCount=0·onlyOursCount=0 -> ack 없이 확정 성공", async () => {
    const ym = "2026-08";
    mockReconciliations[ym] = {
      yearMonth: ym,
      onlyHqCount: 0,
      onlyOursCount: 0,
      unmappedCount: 0,
    };

    const res = await caller.confirmHq({
      yearMonth: ym,
      idempotencyKey: "test-ack-0",
    });

    expect(res.success).toBe(true);
    expect(confirmMonthRewardsCalls.length).toBe(1);
    expect(confirmMonthRewardsCalls[0][0]).toBe(ym);
  });

  it("(b) onlyHqCount=2 -> ack 없으면 PRECONDITION_FAILED, 메시지에 '본사에만 2건' 포함, confirmMonthRewards 호출 0회", async () => {
    const ym = "2026-08";
    mockReconciliations[ym] = {
      yearMonth: ym,
      onlyHqCount: 2,
      onlyOursCount: 0,
      unmappedCount: 0,
    };

    let error: any;
    try {
      await caller.confirmHq({
        yearMonth: ym,
        idempotencyKey: "test-ack-fail",
      });
    } catch (e) {
      error = e;
    }

    expect(error).toBeInstanceOf(TRPCError);
    expect(error?.code).toBe("PRECONDITION_FAILED");
    expect(error?.message).toContain("본사에만 2건");
    expect(confirmMonthRewardsCalls.length).toBe(0);
  });

  it("(c) 같은 문서 + acknowledgeMismatch: true -> 확정 성공, 감사 afterJson 에 acknowledgedMismatch: { onlyHq: 2, onlyOurs: 0 }", async () => {
    const ym = "2026-08";
    mockReconciliations[ym] = {
      yearMonth: ym,
      onlyHqCount: 2,
      onlyOursCount: 0,
      unmappedCount: 0,
    };

    const res = await caller.confirmHq({
      yearMonth: ym,
      idempotencyKey: "test-ack-pass",
      acknowledgeMismatch: true,
    });

    expect(res.success).toBe(true);
    expect(confirmMonthRewardsCalls.length).toBe(1);
    expect(auditOnceCalls.length).toBe(1);
    const auditPayload = auditOnceCalls[0][1];
    expect(auditPayload.afterJson.acknowledgedMismatch).toEqual({
      onlyHq: 2,
      onlyOurs: 0,
    });
  });

  it("(d) yearMonth '2026-13'·'202610'·'' -> board·confirm·close 각각 BAD_REQUEST", async () => {
    const invalidYms = ["2026-13", "202610", ""];

    for (const invalidYm of invalidYms) {
      await expect(
        caller.listForMonth({ yearMonth: invalidYm })
      ).rejects.toThrow();

      await expect(
        caller.confirm({ yearMonth: invalidYm })
      ).rejects.toThrow();

      await expect(
        caller.close({ yearMonth: invalidYm })
      ).rejects.toThrow();
    }
  });
});
