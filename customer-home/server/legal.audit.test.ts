import { describe, expect, it, vi, beforeEach } from "vitest";

const mockTxAuditLog = vi.fn();
let txThrow = false;

vi.mock("./db/txAudit.js", () => ({
  txAuditLog: (...a: unknown[]) => {
    if (txThrow) throw new Error("fail");
    return mockTxAuditLog(...a);
  },
}));

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    runTransaction: async (cb: (tx: any) => Promise<any>) => {
      const tx = {
        get: async () => ({ exists: false, data: () => undefined }),
        set: vi.fn(),
        create: vi.fn(),
      };
      return cb(tx);
    },
    collection: (col: string) => ({
      doc: (id?: string) => ({
        id: id || "audit-mock-id",
        get: async () => ({ exists: false, data: () => undefined }),
        collection: () => ({
          doc: () => ({
            get: async () => ({ exists: false, data: () => undefined }),
          }),
        }),
      }),
    }),
  },
}));

vi.mock("./_core/trpc.js", async () => {
  const { initTRPC } = await import("@trpc/server");
  const t = initTRPC.context<any>().create();
  return { router: t.router, publicProcedure: t.procedure, presidentProcedure: t.procedure };
});

import { legalRouter } from "./routers/legal.js";

const ctx = { user: { openId: "pres-1", email: "p@x.com", name: "대표", role: "president" } } as any;
const input = { docId: "privacy_policy" as const, contentMd: "0123456789abc", effectiveDate: "2026-10-13", expectedVersion: 1 };

describe("legal.update 감사 로그 (트랜잭션 txAuditLog 검증)", () => {
  beforeEach(() => {
    mockTxAuditLog.mockReset();
    txThrow = false;
  });

  it("성공 시 legal_doc.update 1회, 본문 대신 길이만", async () => {
    await legalRouter.createCaller(ctx).update(input);
    expect(mockTxAuditLog).toHaveBeenCalledTimes(1);
    const arg = mockTxAuditLog.mock.calls[0][2];
    expect(arg.action).toBe("legal_doc.update");
    expect(arg.entityId).toBe("privacy_policy");
    expect(arg.afterJson.length).toBe(input.contentMd.length);
    expect(JSON.stringify(arg)).not.toContain(input.contentMd);
  });

  it("updateLegalDoc 이 throw 하면 감사 로그 0회", async () => {
    txThrow = true;
    await expect(legalRouter.createCaller(ctx).update(input)).rejects.toThrow("fail");
  });
});
