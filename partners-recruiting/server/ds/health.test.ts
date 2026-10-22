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
    expect(res.body).toEqual({
      status: "ok",
      keys: { envelope: true, ipHash: true },
    });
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
    expect(res.body).toEqual({
      status: "not_ready",
      code: "DS_NOT_READY",
      keys: { envelope: true, ipHash: true },
    });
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
    expect(res.body).toEqual({
      status: "ok",
      keys: { envelope: true, ipHash: true },
    });
  });

  it("키를 제거한 경우 keys.envelope=false, keys.ipHash=false 를 반환한다", async () => {
    const prevEnv = process.env.SENSITIVE_ENVELOPE_KEY;
    const prevIp = process.env.IP_HASH_SECRET;
    try {
      delete process.env.SENSITIVE_ENVELOPE_KEY;
      delete process.env.IP_HASH_SECRET;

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
      expect(res.body).toEqual({
        status: "ok",
        keys: { envelope: false, ipHash: false },
      });
    } finally {
      process.env.SENSITIVE_ENVELOPE_KEY = prevEnv;
      process.env.IP_HASH_SECRET = prevIp;
    }
  });

  it("키 값을 넣은 상태에서 JSON.stringify(res.body)에 실제 키 값이 포함되지 않는다", async () => {
    const prevEnv = process.env.SENSITIVE_ENVELOPE_KEY;
    const prevIp = process.env.IP_HASH_SECRET;
    try {
      const envelopeVal = "super-secret-envelope-key-1234567890";
      const ipVal = "super-secret-ip-hash-secret-1234567890";
      process.env.SENSITIVE_ENVELOPE_KEY = envelopeVal;
      process.env.IP_HASH_SECRET = ipVal;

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
      expect(res.body).toEqual({
        status: "ok",
        keys: { envelope: true, ipHash: true },
      });
      const bodyJson = JSON.stringify(res.body);
      expect(bodyJson).not.toContain(envelopeVal);
      expect(bodyJson).not.toContain(ipVal);
    } finally {
      process.env.SENSITIVE_ENVELOPE_KEY = prevEnv;
      process.env.IP_HASH_SECRET = prevIp;
    }
  });
});
