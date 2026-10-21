import { describe, it, expect, vi } from "vitest";

// Mock _core/firestore
vi.mock("../_core/firestore.js", () => ({
  firestore: {
    doc: vi.fn(() => ({
      get: vi.fn(async () => ({
        exists: true,
        data: () => ({
          n: 1,
          primary: "firestore",
          open: true,
          frozenAtUs: null,
          protocol: 1,
          rehearsal: null,
          switching: false,
        }),
      })),
    })),
  },
}));

import { buildDsHealthHandler } from "./health.js";

describe("partners ds health (단위)", () => {
  function createMockRes() {
    const res: any = {
      statusCode: 200,
      body: null,
      status(code: number) {
        res.statusCode = code;
        return res;
      },
      json(data: unknown) {
        res.body = data;
        return res;
      },
    };
    return res;
  }

  it("returns 200 { status: 'ok' } under normal conditions", async () => {
    const handler = buildDsHealthHandler({
      get: async () => ({
        record: {
          n: 1,
          primary: "firestore",
          open: true,
          frozenAtUs: null,
          protocol: 1,
          rehearsal: null,
          switching: false,
        },
        status: "ok",
        source: "fs",
      }),
    } as any);

    const req: any = {};
    const res = createMockRes();
    await handler(req, res);

    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ status: "ok" });
  });

  it("returns 503 { status: 'not_ready', code: 'DS_NOT_READY' } when supabase is primary and not ready", async () => {
    const handler = buildDsHealthHandler({
      get: async () => ({
        record: {
          n: 1,
          primary: "supabase",
          open: true,
          frozenAtUs: null,
          protocol: 1,
          rehearsal: null,
          switching: false,
        },
        status: "ok",
        source: "fs",
      }),
    } as any);

    const req: any = {};
    const res = createMockRes();
    await handler(req, res);

    expect(res.statusCode).toBe(503);
    expect(res.body).toEqual({ status: "not_ready", code: "DS_NOT_READY" });
  });

  it("returns 200 { status: 'ok' } when record is missing or read fails", async () => {
    const handler = buildDsHealthHandler({
      get: async () => ({
        record: null,
        status: "unreadable",
        source: "none",
      }),
    } as any);

    const req: any = {};
    const res = createMockRes();
    await handler(req, res);

    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ status: "ok" });
  });
});
