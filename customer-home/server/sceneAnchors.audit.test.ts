import { describe, it, expect, vi, beforeEach } from "vitest";
import { sceneAnchorsRouter } from "./routers/sceneAnchors.js";

const mocks = vi.hoisted(() => ({
  prevDoc: { exists: true, data: () => ({ sizeScale: 1.2 }) } as { exists: boolean; data: () => unknown },
  audit: vi.fn(async (_a: unknown) => undefined),
  invalidate: vi.fn(async () => undefined),
  anchors: [] as unknown[],
  saveAnchor: vi.fn(async () => undefined),
}));

vi.mock("./_core/firestore.js", () => ({
  firestore: { collection: () => ({ doc: () => ({ get: async () => mocks.prevDoc, set: vi.fn(async () => undefined) }) }) },
}));
vi.mock("./db.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./db.js")>()),
  createAuditLog: (a: unknown) => mocks.audit(a),
}));
vi.mock("./db/catalog.js", () => ({ invalidateCatalogCache: () => mocks.invalidate() }));
vi.mock("./db/sceneAnchors.js", () => ({
  listSceneAnchors: async () => mocks.anchors,
  saveSceneAnchor: () => mocks.saveAnchor(),
}));

const ctx: any = { user: { id: "m1", openId: "m-open", role: "president", name: "m", email: "m@coway.test" } };
const auditArg = () => mocks.audit.mock.calls[0]?.[0] as { beforeJson: any; afterJson: any };

describe("sceneAnchors 감사 이전 값 (FX-N1B)", () => {
  beforeEach(() => {
    mocks.audit.mockClear();
    mocks.invalidate.mockClear();
    mocks.prevDoc = { exists: true, data: () => ({ sizeScale: 1.2 }) };
    mocks.anchors = [];
  });

  it("saveProductScale 이전 1.2 → beforeJson 1.2, afterJson 새 값, 캐시 비우기 1회", async () => {
    await sceneAnchorsRouter.createCaller(ctx).saveProductScale({ productId: "p1", sizeScale: 1.5 });
    expect(auditArg().beforeJson.sizeScale).toBe(1.2);
    expect(auditArg().afterJson.sizeScale).toBe(1.5);
    expect(mocks.invalidate).toHaveBeenCalledTimes(1);
  });

  it("saveProductScale 이전 문서 없음 → beforeJson.sizeScale null", async () => {
    mocks.prevDoc = { exists: false, data: () => undefined };
    await sceneAnchorsRouter.createCaller(ctx).saveProductScale({ productId: "p1", sizeScale: 1.5 });
    expect(auditArg().beforeJson.sizeScale).toBeNull();
  });

  it("save 이전 앵커 있음 → beforeJson 이 그 값", async () => {
    mocks.anchors = [{ key: "studio-living", bottomY: 80, centerX: 40, widthPct: 20, updatedBy: null, updatedAt: null }];
    await sceneAnchorsRouter.createCaller(ctx).save({ key: "studio-living", anchor: { bottomY: 70, centerX: 50, widthPct: 25 } });
    expect(auditArg().beforeJson).toEqual({ bottomY: 80, centerX: 40, widthPct: 20 });
    expect(auditArg().afterJson).toEqual({ bottomY: 70, centerX: 50, widthPct: 25 });
  });
});
