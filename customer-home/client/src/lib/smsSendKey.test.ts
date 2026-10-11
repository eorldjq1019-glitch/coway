import { describe, it, expect } from "vitest";
import { nextKeyAfter } from "./smsSendKey";

describe("nextKeyAfter — SMS Send Idempotency Key Management", () => {
  it("result status 'sending' returns 'keep'", () => {
    expect(nextKeyAfter({ kind: "result", status: "sending" })).toBe("keep");
  });

  it("result status 'sent' returns 'clear'", () => {
    expect(nextKeyAfter({ kind: "result", status: "sent" })).toBe("clear");
  });

  it("result status 'failed' returns 'clear'", () => {
    expect(nextKeyAfter({ kind: "result", status: "failed" })).toBe("clear");
  });

  it("result status 'unknown' returns 'clear'", () => {
    expect(nextKeyAfter({ kind: "result", status: "unknown" })).toBe("clear");
  });

  it("error code FORBIDDEN returns 'clear'", () => {
    expect(nextKeyAfter({ kind: "error", code: "FORBIDDEN" })).toBe("clear");
  });

  it("error code PRECONDITION_FAILED returns 'clear'", () => {
    expect(nextKeyAfter({ kind: "error", code: "PRECONDITION_FAILED" })).toBe("clear");
  });

  it("error code BAD_REQUEST returns 'clear'", () => {
    expect(nextKeyAfter({ kind: "error", code: "BAD_REQUEST" })).toBe("clear");
  });

  it("error code NOT_FOUND returns 'clear'", () => {
    expect(nextKeyAfter({ kind: "error", code: "NOT_FOUND" })).toBe("clear");
  });

  it("error code TIMEOUT returns 'keep'", () => {
    expect(nextKeyAfter({ kind: "error", code: "TIMEOUT" })).toBe("keep");
  });

  it("error code INTERNAL_SERVER_ERROR returns 'keep'", () => {
    expect(nextKeyAfter({ kind: "error", code: "INTERNAL_SERVER_ERROR" })).toBe("keep");
  });

  it("error with no code (network error) returns 'keep'", () => {
    expect(nextKeyAfter({ kind: "error" })).toBe("keep");
  });
});
