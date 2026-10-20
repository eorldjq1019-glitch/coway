import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import fs from "node:fs";
import path from "node:path";

const mockClearAllServerCaches = vi.fn();
vi.mock("./qaCacheReset.js", () => ({
  clearAllServerCaches: () => mockClearAllServerCaches(),
}));

import { readCounterRoutes } from "./qaReadCounter.js";

describe("qaReadCounter import cycle & reset handler", () => {
  const origQaReadCounter = process.env.QA_READ_COUNTER;
  const origEmulatorHost = process.env.FIRESTORE_EMULATOR_HOST;

  beforeEach(() => {
    process.env.QA_READ_COUNTER = "1";
    process.env.FIRESTORE_EMULATOR_HOST = "localhost:8080";
    mockClearAllServerCaches.mockClear();
  });

  afterEach(() => {
    if (origQaReadCounter !== undefined) {
      process.env.QA_READ_COUNTER = origQaReadCounter;
    } else {
      delete process.env.QA_READ_COUNTER;
    }
    if (origEmulatorHost !== undefined) {
      process.env.FIRESTORE_EMULATOR_HOST = origEmulatorHost;
    } else {
      delete process.env.FIRESTORE_EMULATOR_HOST;
    }
  });

  it("does not statically import qaCacheReset in qaReadCounter.ts", () => {
    const filePath = path.resolve(__dirname, "qaReadCounter.ts");
    const source = fs.readFileSync(filePath, "utf-8");
    const staticImportRegex = /^import .*qaCacheReset/m;
    expect(staticImportRegex.test(source)).toBe(false);
  });

  it("calls dynamically imported clearAllServerCaches and res.json on reset", async () => {
    const recordedGets: Record<string, Function> = {};
    const recordedPosts: Record<string, Function> = {};

    const fakeApp = {
      get: vi.fn((routePath: string, handler: Function) => {
        recordedGets[routePath] = handler;
      }),
      post: vi.fn((routePath: string, handler: Function) => {
        recordedPosts[routePath] = handler;
      }),
    } as any;

    readCounterRoutes(fakeApp);

    expect(fakeApp.get).toHaveBeenCalledWith("/api/__qa/reads", expect.any(Function));
    expect(fakeApp.post).toHaveBeenCalledWith("/api/__qa/reads/reset", expect.any(Function));

    const resetHandler = recordedPosts["/api/__qa/reads/reset"];
    expect(resetHandler).toBeDefined();

    const fakeRes = {
      json: vi.fn(),
    } as any;
    const fakeReq = {} as any;

    await resetHandler(fakeReq, fakeRes);

    expect(mockClearAllServerCaches).toHaveBeenCalledTimes(1);
    expect(fakeRes.json).toHaveBeenCalledTimes(1);
    expect(fakeRes.json).toHaveBeenCalledWith({
      ok: true,
      total: 0,
      byCollection: {},
    });
  });
});
