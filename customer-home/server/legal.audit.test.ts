import { describe, expect, it, vi, beforeEach } from "vitest";

const updateLegalDoc = vi.fn();
const createAuditLog = vi.fn();

vi.mock("./db/legalDocs.js", () => ({
  getLegalDoc: vi.fn(),
  updateLegalDoc: (...a: unknown[]) => updateLegalDoc(...a),
  listLegalDocHistory: vi.fn(),
}));
vi.mock("./db.js", () => ({ createAuditLog: (...a: unknown[]) => createAuditLog(...a) }));
vi.mock("./_core/trpc.js", async () => {
  const { initTRPC } = await import("@trpc/server");
  const t = initTRPC.context<any>().create();
  return { router: t.router, publicProcedure: t.procedure, presidentProcedure: t.procedure };
});

import { legalRouter } from "./routers/legal.js";

const ctx = { user: { openId: "pres-1", email: "p@x.com", name: "대표" } } as any;
const input = { docId: "privacy_policy" as const, contentMd: "0123456789abc", effectiveDate: "2026-10-13" };

describe("legal.update 감사 로그", () => {
  beforeEach(() => { updateLegalDoc.mockReset(); createAuditLog.mockReset(); });

  it("성공 시 legal_doc.update 1회, 본문 대신 길이만", async () => {
    updateLegalDoc.mockResolvedValue({ version: 3 });
    await legalRouter.createCaller(ctx).update(input);
    expect(createAuditLog).toHaveBeenCalledTimes(1);
    const arg = createAuditLog.mock.calls[0][0];
    expect(arg.action).toBe("legal_doc.update");
    expect(arg.entityId).toBe("privacy_policy");
    expect(arg.afterJson.length).toBe(input.contentMd.length);
    expect(JSON.stringify(arg)).not.toContain(input.contentMd);
  });

  it("updateLegalDoc 이 throw 하면 감사 로그 0회", async () => {
    updateLegalDoc.mockRejectedValue(new Error("fail"));
    await expect(legalRouter.createCaller(ctx).update(input)).rejects.toThrow("fail");
    expect(createAuditLog).not.toHaveBeenCalled();
  });
});
