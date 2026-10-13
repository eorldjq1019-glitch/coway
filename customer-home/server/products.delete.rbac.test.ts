import { describe, it, expect, vi, beforeEach } from "vitest";
import { productsRouter } from "./routers/products.js";

const mockDelete = vi.fn(async (_id: string) => undefined);

vi.mock("./_core/firestore.js", () => ({
  firestore: { collection: vi.fn(() => ({ doc: vi.fn(() => ({ get: vi.fn(async () => ({ exists: false })), set: vi.fn() })) })) },
}));

vi.mock("./db.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./db.js")>();
  return {
    ...actual,
    deleteProductCatalogItem: (id: string) => mockDelete(id),
    createAuditLog: vi.fn(async () => undefined),
  };
});

const ctxOf = (role: string): any => ({
  user: { id: `${role}-1`, openId: `${role}-open`, role, name: role, email: `${role}@coway.test` },
});

describe("products.delete RBAC (FX-PROD1)", () => {
  beforeEach(() => mockDelete.mockClear());

  it("manager → FORBIDDEN, 삭제 호출 0회", async () => {
    const caller = productsRouter.createCaller(ctxOf("manager"));
    await expect(caller.delete({ id: "p1" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(mockDelete).toHaveBeenCalledTimes(0);
  });

  it("president → 성공, 삭제 호출 1회", async () => {
    const caller = productsRouter.createCaller(ctxOf("president"));
    await expect(caller.delete({ id: "p1" })).resolves.toEqual({ success: true });
    expect(mockDelete).toHaveBeenCalledTimes(1);
  });
});
