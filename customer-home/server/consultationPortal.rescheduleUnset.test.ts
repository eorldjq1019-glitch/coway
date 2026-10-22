import { describe, expect, it, vi, beforeEach } from "vitest";
import { FieldValue } from "firebase-admin/firestore";
import { TRPCError } from "@trpc/server";

const mockTxGet = vi.fn();
const mockTxUpdate = vi.fn();
const mockGetByToken = vi.fn();

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn(() => ({
      doc: vi.fn((id: string) => ({ id, path: `consultationRequests/${id}` })),
    })),
    runTransaction: vi.fn(async (cb: (tx: any) => Promise<any>) => {
      const tx = {
        get: mockTxGet,
        update: mockTxUpdate,
      };
      return cb(tx);
    }),
  },
}));

vi.mock("./db.js", () => ({
  getConsultationRequestByPortalToken: (...args: any[]) => mockGetByToken(...args),
  createConsultationActivity: vi.fn().mockResolvedValue(undefined),
  touchConsultationPortal: vi.fn().mockResolvedValue(undefined),
  updateConsultationRequest: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("./rateLimit.js", () => ({
  assertRateLimit: vi.fn().mockResolvedValue(undefined),
}));

import { consultationPortalRouter } from "./routers/consultationPortal.js";

describe("consultationPortal.reschedule preferredTimeUnset deletion", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const validToken = "valid-token-32-chars-long-abcde";

  it("reschedule 성공 시 tx.update 인자에 planJson.preferredTimeUnset FieldValue.delete() 삭제 표식이 포함된다", async () => {
    mockGetByToken.mockResolvedValue({
      id: "req-1",
      status: "new",
      leadStage: "new",
    });

    mockTxGet.mockResolvedValue({
      exists: true,
      data: () => ({
        status: "new",
        leadStage: "new",
        planJson: { productIds: ["p1"], preferredTimeUnset: true },
      }),
    });

    const caller = consultationPortalRouter.createCaller({ req: { ip: "127.0.0.1" } } as any);
    const res = await caller.reschedule({
      token: validToken,
      preferredAt: new Date(Date.now() + 86400000).toISOString(),
    });

    expect(res).toEqual({ success: true });
    expect(mockTxUpdate).toHaveBeenCalledTimes(1);
    const updatePayload = mockTxUpdate.mock.calls[0][1];
    expect(updatePayload).toBeDefined();
    expect(updatePayload["planJson.preferredTimeUnset"]).toEqual(FieldValue.delete());
  });

  it("상태 거부 (CONFLICT, e.g. cancelled) 시 tx.update 는 0회 호출된다", async () => {
    mockGetByToken.mockResolvedValue({
      id: "req-2",
      status: "cancelled",
      leadStage: "lost",
    });

    mockTxGet.mockResolvedValue({
      exists: true,
      data: () => ({
        status: "cancelled",
        leadStage: "lost",
      }),
    });

    const caller = consultationPortalRouter.createCaller({ req: { ip: "127.0.0.1" } } as any);
    await expect(
      caller.reschedule({
        token: validToken,
        preferredAt: new Date(Date.now() + 86400000).toISOString(),
      })
    ).rejects.toThrowError(TRPCError);

    expect(mockTxUpdate).toHaveBeenCalledTimes(0);
  });
});
