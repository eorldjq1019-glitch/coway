import { describe, expect, it } from "vitest";
import { shouldCaptureTrpcError } from "./trpcErrorPolicy.js";

describe("shouldCaptureTrpcError (partners-recruiting)", () => {
  it.each([
    "PARSE_ERROR",
    "BAD_REQUEST",
    "UNAUTHORIZED",
    "FORBIDDEN",
    "NOT_FOUND",
    "METHOD_NOT_SUPPORTED",
    "TIMEOUT",
    "CONFLICT",
    "PRECONDITION_FAILED",
    "PAYLOAD_TOO_LARGE",
    "UNSUPPORTED_MEDIA_TYPE",
    "UNPROCESSABLE_CONTENT",
    "TOO_MANY_REQUESTS",
    "CLIENT_CLOSED_REQUEST",
  ])("(a) returns false for 4xx client error code: %s", (code) => {
    expect(shouldCaptureTrpcError({ code })).toBe(false);
  });

  it.each([
    "INTERNAL_SERVER_ERROR",
    "NOT_IMPLEMENTED",
    "BAD_GATEWAY",
    "SERVICE_UNAVAILABLE",
    "GATEWAY_TIMEOUT",
  ])("(b) returns true for 5xx server error code: %s", (code) => {
    expect(shouldCaptureTrpcError({ code })).toBe(true);
  });

  it.each([
    "SOMETHING_NEW",
    "UNKNOWN_ERROR",
    "",
  ])("(c) returns true for unknown error code: %s", (code) => {
    expect(shouldCaptureTrpcError({ code })).toBe(true);
  });
});
