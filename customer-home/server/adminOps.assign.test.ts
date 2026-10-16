import { describe, it, expect, vi, beforeEach } from "vitest";

const mockUpdate = vi.fn(async (..._a: any[]) => undefined);
vi.mock("./db.js", async (orig) => ({
  ...(await orig<any>()),
  updateConsultationRequest: (...a: any[]) => mockUpdate(...a),
  createConsultationActivity: vi.fn(async () => undefined),
  createAuditLog: vi.fn(async () => undefined),
}));
vi.mock("./leadAccessHelpers.js", async (orig) => ({ ...(await orig<any>()), assertLeadAccessById: vi.fn(async () => undefined) }));
vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (name: string) => ({
      doc: (id: string) => ({
        id,
        path: `${name}/${id}`,
        get: vi.fn(async () => ({ exists: true, id, data: () => ({ id }) })),
      }),
    }),
    runTransaction: async (cb: (tx: any) => Promise<any>) => {
      const tx = {
        get: vi.fn(async (ref: any) => ({ exists: true, id: ref.id, data: () => ({ id: ref.id }) })),
        update: vi.fn((ref: any, patch: any) => {
          mockUpdate(ref.id, patch);
        }),
        set: vi.fn(),
        create: vi.fn(),
      };
      return cb(tx);
    },
  },
}));

import { adminOpsRouter } from "./routers/adminOps.js";

const call = (input: any) =>
  adminOpsRouter.createCaller({ user: { openId: "pres-1", role: "president" } } as any).updateConsultationRequest(input);

describe("updateConsultationRequest: 담당 두 필드 동기화", () => {
  beforeEach(() => mockUpdate.mockClear());

  it("assigneeId 지정 → assigneeId·assignedToUserId 동일", async () => {
    await call({ id: "c1", assigneeId: "u1", assigneeName: "홍" });
    const patch = mockUpdate.mock.calls[0][1];
    expect(patch.assigneeId).toBe("u1");
    expect(patch.assignedToUserId).toBe("u1");
  });

  it("assigneeId null → 둘 다 null", async () => {
    await call({ id: "c1", assigneeId: null, assigneeName: null });
    const patch = mockUpdate.mock.calls[0][1];
    expect(patch.assigneeId).toBeNull();
    expect(patch.assignedToUserId).toBeNull();
  });

  it("assigneeId 미전달 → 두 키 모두 없음", async () => {
    await call({ id: "c1", priority: "high" });
    const patch = mockUpdate.mock.calls[0][1];
    expect("assigneeId" in patch).toBe(false);
    expect("assignedToUserId" in patch).toBe(false);
  });
});
