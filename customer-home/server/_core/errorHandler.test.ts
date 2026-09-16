import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("./monitoring.js", () => ({
  captureServerError: vi.fn(),
}));

vi.mock("./firestore.js", () => ({
  firestore: {
    collection: vi.fn(() => ({
      limit: vi.fn(() => ({
        get: vi.fn().mockResolvedValue({ docs: [] }),
      })),
    })),
  },
  getFirestore: vi.fn(),
  getFirestoreDb: vi.fn(),
}));

import { jsonErrorHandler } from "./errorHandler.js";
import { createApp } from "./app.js";
import { captureServerError } from "./monitoring.js";

function createFakeRes(headersSent = false) {
  const res: any = {
    headersSent,
    status: vi.fn(function (this: any) { return this; }),
    json: vi.fn(),
  };
  return res;
}

describe("Express jsonErrorHandler (COWAY-FIX-A2-10)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("(p) 가짜 res + new Error('boom') -> status(500), json({ error: 'INTERNAL_ERROR', ... }), next 0회, captureServerError 1회", () => {
    const res = createFakeRes(false);
    const next = vi.fn();
    const err = new Error("boom");
    jsonErrorHandler(err, { originalUrl: "/api/test" }, res, next);

    expect(captureServerError).toHaveBeenCalledTimes(1);
    expect(captureServerError).toHaveBeenCalledWith(err, { stage: "express.unhandled", path: "/api/test" });
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      error: "INTERNAL_ERROR",
      message: "요청 처리 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.",
    });
    expect(next).not.toHaveBeenCalled();
  });

  it("(q) headersSent:true -> next(err) 1회, json 0회", () => {
    const res = createFakeRes(true);
    const next = vi.fn();
    const err = new Error("already sent");
    jsonErrorHandler(err, { originalUrl: "/api/test" }, res, next);

    expect(captureServerError).toHaveBeenCalledTimes(1);
    expect(next).toHaveBeenCalledTimes(1);
    expect(next).toHaveBeenCalledWith(err);
    expect(res.json).not.toHaveBeenCalled();
  });

  it("(r) { status: 413, message: 'big' } -> status(413), message 'big'", () => {
    const res = createFakeRes(false);
    const next = vi.fn();
    const err: any = { status: 413, message: "big" };
    jsonErrorHandler(err, { originalUrl: "/api/upload" }, res, next);

    expect(captureServerError).toHaveBeenCalledTimes(1);
    expect(res.status).toHaveBeenCalledWith(413);
    expect(res.json).toHaveBeenCalledWith({
      error: "ERROR",
      message: "big",
    });
    expect(next).not.toHaveBeenCalled();
  });

  it("(s) 순서·동작 증명: last.handle.name === 'jsonErrorHandler' 및 직접 호출해 status(500)·json 확인", () => {
    const { app } = createApp();
    const stack = (app as any)._router.stack;
    const last = stack[stack.length - 1];
    expect(last.handle.name).toBe("jsonErrorHandler");

    const res = createFakeRes(false);
    const next = vi.fn();
    last.handle(new Error("x"), { originalUrl: "/t" }, res, next);
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      error: "INTERNAL_ERROR",
      message: "요청 처리 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.",
    });
  });
});
