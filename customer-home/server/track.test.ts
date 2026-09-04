import { describe, it, expect, vi } from "vitest";
import type { Request, Response } from "express";
import { hashIp, handleTrackRequest, ymdKst } from "./_core/track.js";

describe("server/_core/track: IP Anonymization & Security Guard", () => {
  it("ymdKst generates valid KST date string YYYY-MM-DD", () => {
    const kst = ymdKst(new Date("2026-09-04T00:00:00Z"));
    expect(kst).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(kst).toBe("2026-09-04");
  });

  it("hashIp generates different HMAC hashes on different days for same IP", () => {
    const ip = "211.234.56.78";
    const day1 = new Date("2026-09-04T12:00:00Z");
    const day2 = new Date("2026-09-05T12:00:00Z");

    const hash1 = hashIp(ip, day1);
    const hash2 = hashIp(ip, day2);

    expect(hash1).not.toBe(hash2);
    expect(hash1.length).toBe(64); // SHA-256 hex length
    expect(hash2.length).toBe(64);

    // Same day produces identical hash (deterministic)
    const hash1Again = hashIp(ip, day1);
    expect(hash1).toBe(hash1Again);
  });

  it("handleTrackRequest returns sanitized error BAD_REQUEST on invalid zod payload", async () => {
    const mockJson = vi.fn();
    const mockStatus = vi.fn().mockReturnValue({ json: mockJson });

    const req = {
      body: { invalid: "malformed payload without events array" },
      headers: {},
      socket: { remoteAddress: "127.0.0.1" },
    } as unknown as Request;

    const res = {
      status: mockStatus,
      json: mockJson,
    } as unknown as Response;

    await handleTrackRequest(req, res);

    expect(mockStatus).toHaveBeenCalledWith(400);
    expect(mockJson).toHaveBeenCalledWith({ error: "BAD_REQUEST" });

    // Ensure NO zod error structure or internal details leaked
    const sentResponse = mockJson.mock.calls[0][0];
    expect(sentResponse).not.toHaveProperty("details");
    expect(sentResponse).not.toHaveProperty("issues");
    expect(sentResponse).not.toHaveProperty("_errors");
    expect(sentResponse).toEqual({ error: "BAD_REQUEST" });
  });

  it("handleTrackRequest returns sanitized error BAD_REQUEST on payload containing PII", async () => {
    const mockJson = vi.fn();
    const mockStatus = vi.fn().mockReturnValue({ json: mockJson });

    const req = {
      body: {
        events: [
          {
            name: "lead_form_view",
            props: { phone: "010-1234-5678" }, // forbidden PII
            timestamp: Date.now(),
          },
        ],
      },
      headers: {},
      socket: { remoteAddress: "127.0.0.1" },
    } as unknown as Request;

    const res = {
      status: mockStatus,
      json: mockJson,
    } as unknown as Response;

    await handleTrackRequest(req, res);

    expect(mockStatus).toHaveBeenCalledWith(400);
    expect(mockJson).toHaveBeenCalledWith({ error: "BAD_REQUEST" });
    expect(mockJson.mock.calls[0][0]).toEqual({ error: "BAD_REQUEST" });
  });
});
