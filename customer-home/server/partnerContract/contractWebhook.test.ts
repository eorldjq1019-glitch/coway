import { describe, it, expect, vi, beforeEach } from "vitest";
import crypto from "node:crypto";
import type { Request, Response } from "express";

const mockUpdate = vi.fn();
const mockDocData: Record<string, any> = {};

vi.mock("../_core/firestore.js", () => {
  return {
    firestore: {
      collection: () => ({
        doc: (id: string) => ({
          get: async () => ({
            exists: Boolean(mockDocData[id]),
            data: () => mockDocData[id],
          }),
          update: mockUpdate,
        }),
      }),
      runTransaction: async (cb: any) => {
        const tx = {
          get: async (ref: any) => ref.get(),
          update: (ref: any, data: any) => {
            mockUpdate(data);
            if (ref.id && mockDocData[ref.id]) {
              mockDocData[ref.id] = { ...mockDocData[ref.id], ...data };
            }
          },
        };
        return cb(tx);
      },
    },
  };
});

vi.mock("../db/collections.js", () => ({
  CONSULTATIONS: "consultationRequests",
  consultationDoc: (id: string) => ({
    id,
    get: async () => ({
      exists: Boolean(mockDocData[id]),
      data: () => mockDocData[id],
    }),
    update: mockUpdate,
  }),
}));

vi.mock("../db/auditLogs.js", () => ({
  createAuditLog: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("../rateLimit.js", () => ({
  assertRateLimit: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("../_core/monitoring.js", () => ({
  captureServerError: vi.fn().mockResolvedValue(undefined),
}));

import { handlePartnerContractWebhook } from "./contractWebhook.js";
import { ENV } from "../_core/env.js";
import { createApp } from "../_core/app.js";
import { captureServerError } from "../_core/monitoring.js";

function makeReqRes(body: any, secret: string, sigHeader?: string): { req: any; res: any } {
  const rawBodyBuf = Buffer.from(JSON.stringify(body), "utf8");
  const signature =
    sigHeader !== undefined
      ? sigHeader
      : `sha256=${crypto.createHmac("sha256", secret).update(rawBodyBuf).digest("hex")}`;

  const req: any = {
    url: "/api/webhooks/partner-contract",
    headers: {
      "x-cobil-signature": signature,
    },
    rawBody: rawBodyBuf,
    body,
    ip: "127.0.0.1",
  };

  const res: any = {
    statusCode: 200,
    body: null,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(data: any) {
      this.body = data;
      return this;
    },
  };

  return { req, res };
}

describe("handlePartnerContractWebhook", () => {
  const secret = "test-secret-12345678901234567890";

  beforeEach(() => {
    vi.clearAllMocks();
    for (const key of Object.keys(mockDocData)) {
      delete mockDocData[key];
    }
    (ENV as any).partnerContractWebhookSecret = secret;
  });

  it("returns 503 if secret not configured", async () => {
    (ENV as any).partnerContractWebhookSecret = "";
    const { req, res } = makeReqRes({}, secret);
    await handlePartnerContractWebhook(req, res);
    expect(res.statusCode).toBe(503);
  });

  it("returns 401 if signature missing or invalid header", async () => {
    const { req, res } = makeReqRes({}, secret, "");
    await handlePartnerContractWebhook(req, res);
    expect(res.statusCode).toBe(401);
  });

  it("returns 401 if signature wrong (0 writes)", async () => {
    const { req, res } = makeReqRes({ eventId: "e1" }, secret, "sha256=abcdef123456");
    await handlePartnerContractWebhook(req, res);
    expect(res.statusCode).toBe(401);
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it("returns 400 if payload invalid schema", async () => {
    const payload = { eventId: "e1" }; // missing type, partnerId, etc.
    const { req, res } = makeReqRes(payload, secret);
    await handlePartnerContractWebhook(req, res);
    expect(res.statusCode).toBe(400);
  });

  it("returns 400 if partnerId is empty string (0 transactions/writes)", async () => {
    const payload = {
      eventId: "e-empty-partner",
      type: "contract.signed",
      partnerId: "",
      occurredAt: new Date().toISOString(),
    };
    const { req, res } = makeReqRes(payload, secret);
    await handlePartnerContractWebhook(req, res);
    expect(res.statusCode).toBe(400);
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it("returns 400 if documentUrl is http (not https)", async () => {
    const payload = {
      eventId: "e1",
      type: "contract.signed",
      partnerId: "p1",
      occurredAt: new Date().toISOString(),
      documentUrl: "http://example.com/doc.pdf",
    };
    const { req, res } = makeReqRes(payload, secret);
    await handlePartnerContractWebhook(req, res);
    expect(res.statusCode).toBe(400);
  });

  it("returns 404 with 0 writes if partner unapproved or missing", async () => {
    mockDocData["p1"] = { partnerApprovalStatus: "pending" };
    const payload = {
      eventId: "e1",
      type: "contract.signed",
      partnerId: "p1",
      occurredAt: new Date().toISOString(),
    };
    const { req, res } = makeReqRes(payload, secret);
    await handlePartnerContractWebhook(req, res);
    expect(res.statusCode).toBe(404);
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it("normal signed: updates contract to signed, signedAt, eventIds", async () => {
    mockDocData["p1"] = {
      partnerApprovalStatus: "approved",
      contract: {
        status: "sent",
        eventIds: [],
      },
    };
    const payload = {
      eventId: "e1",
      type: "contract.signed",
      partnerId: "p1",
      occurredAt: "2026-10-24T00:00:00.000Z",
      documentUrl: "https://example.com/doc.pdf",
    };
    const { req, res } = makeReqRes(payload, secret);
    await handlePartnerContractWebhook(req, res);
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ ok: true });
    expect(mockUpdate).toHaveBeenCalledTimes(1);
    const updated = mockUpdate.mock.calls[0][0];
    expect(updated.contract.status).toBe("signed");
    expect(updated.contract.signedAt).toBe("2026-10-24T00:00:00.000Z");
    expect(updated.contract.documentUrl).toBe("https://example.com/doc.pdf");
    expect(updated.contract.eventIds).toEqual(["e1"]);
  });

  it("duplicate eventId: returns duplicate: true and 0 writes", async () => {
    mockDocData["p1"] = {
      partnerApprovalStatus: "approved",
      contract: {
        status: "signed",
        eventIds: ["e1"],
      },
    };
    const payload = {
      eventId: "e1",
      type: "contract.signed",
      partnerId: "p1",
      occurredAt: "2026-10-24T00:00:00.000Z",
    };
    const { req, res } = makeReqRes(payload, secret);
    await handlePartnerContractWebhook(req, res);
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ ok: true, duplicate: true });
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it("signed 상태에 late contract.sent 도착 -> status signed 유지", async () => {
    mockDocData["p1"] = {
      partnerApprovalStatus: "approved",
      contract: {
        status: "signed",
        sentAt: "2026-10-23T10:00:00.000Z",
        signedAt: "2026-10-23T12:00:00.000Z",
        eventIds: ["e0"],
      },
    };
    const payload = {
      eventId: "e1-late-sent",
      type: "contract.sent",
      partnerId: "p1",
      occurredAt: "2026-10-23T09:00:00.000Z",
      url: "https://example.com/sign",
    };
    const { req, res } = makeReqRes(payload, secret);
    await handlePartnerContractWebhook(req, res);
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ ok: true });
    expect(mockUpdate).toHaveBeenCalledTimes(1);
    const updated = mockUpdate.mock.calls[0][0];
    expect(updated.contract.status).toBe("signed");
    expect(updated.contract.sentAt).toBe("2026-10-23T10:00:00.000Z");
    expect(updated.contract.signedAt).toBe("2026-10-23T12:00:00.000Z");
    expect(updated.contract.eventIds).toContain("e1-late-sent");
  });

  it("signed 상태에 late expired, declined 도착 -> status signed 유지, eventIds 추가", async () => {
    for (const lateType of ["contract.expired", "contract.declined"] as const) {
      mockDocData["p1"] = {
        partnerApprovalStatus: "approved",
        contract: {
          status: "signed",
          sentAt: "2026-10-23T10:00:00.000Z",
          signedAt: "2026-10-23T12:00:00.000Z",
          eventIds: ["e0"],
        },
      };
      const eventId = `late-${lateType}`;
      const payload = {
        eventId,
        type: lateType,
        partnerId: "p1",
        occurredAt: "2026-10-24T09:00:00.000Z",
      };
      const { req, res } = makeReqRes(payload, secret);
      await handlePartnerContractWebhook(req, res);
      expect(res.statusCode).toBe(200);
      expect(res.body).toEqual({ ok: true });
      const updated = mockUpdate.mock.calls[mockUpdate.mock.calls.length - 1][0];
      expect(updated.contract.status).toBe("signed");
      expect(updated.contract.sentAt).toBe("2026-10-23T10:00:00.000Z");
      expect(updated.contract.signedAt).toBe("2026-10-23T12:00:00.000Z");
      expect(updated.contract.eventIds).toContain(eventId);
    }
  });

  it("signed 상태에 signed(새 eventId) 도착 -> signedAt 최초값 유지", async () => {
    mockDocData["p1"] = {
      partnerApprovalStatus: "approved",
      contract: {
        status: "signed",
        sentAt: "2026-10-23T10:00:00.000Z",
        signedAt: "2026-10-23T12:00:00.000Z",
        eventIds: ["e0"],
      },
    };
    const payload = {
      eventId: "e-signed-new",
      type: "contract.signed",
      partnerId: "p1",
      occurredAt: "2026-10-24T15:00:00.000Z",
    };
    const { req, res } = makeReqRes(payload, secret);
    await handlePartnerContractWebhook(req, res);
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ ok: true });
    const updated = mockUpdate.mock.calls[mockUpdate.mock.calls.length - 1][0];
    expect(updated.contract.status).toBe("signed");
    expect(updated.contract.signedAt).toBe("2026-10-23T12:00:00.000Z");
    expect(updated.contract.eventIds).toContain("e-signed-new");
  });

  it("sent 상태에 expired 도착 -> 정상적으로 expired 상태로 전환", async () => {
    mockDocData["p1"] = {
      partnerApprovalStatus: "approved",
      contract: {
        status: "sent",
        sentAt: "2026-10-23T10:00:00.000Z",
        signedAt: null,
        eventIds: ["e0"],
      },
    };
    const payload = {
      eventId: "e-expired",
      type: "contract.expired",
      partnerId: "p1",
      occurredAt: "2026-10-24T10:00:00.000Z",
    };
    const { req, res } = makeReqRes(payload, secret);
    await handlePartnerContractWebhook(req, res);
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ ok: true });
    const updated = mockUpdate.mock.calls[mockUpdate.mock.calls.length - 1][0];
    expect(updated.contract.status).toBe("expired");
    expect(updated.contract.eventIds).toContain("e-expired");
  });

  it("runTransaction 이 throw -> captureServerError 후 500 { error: 'INTERNAL' }", async () => {
    mockDocData["p1"] = {
      partnerApprovalStatus: "approved",
      contract: { status: "sent", eventIds: [] },
    };
    const { firestore } = await import("../_core/firestore.js");
    const origRunTx = firestore.runTransaction;
    vi.spyOn(firestore, "runTransaction").mockRejectedValueOnce(new Error("Firestore connection lost"));

    const payload = {
      eventId: "e_err",
      type: "contract.signed",
      partnerId: "p1",
      occurredAt: "2026-10-24T00:00:00.000Z",
    };
    const { req, res } = makeReqRes(payload, secret);
    await handlePartnerContractWebhook(req, res);

    expect(res.statusCode).toBe(500);
    expect(res.body).toEqual({ error: "INTERNAL" });
    expect(captureServerError).toHaveBeenCalled();
  });

  it("wiring check: createApp registers /api/webhooks/partner-contract", async () => {
    const { app } = createApp();
    const routeLayers = (app as any)._router?.stack?.filter((l: any) => l.route) ?? [];
    const paths = routeLayers.map((l: any) => l.route.path);
    expect(paths).toContain("/api/webhooks/partner-contract");
  });
});
