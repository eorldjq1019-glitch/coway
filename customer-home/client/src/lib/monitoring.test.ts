import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  captureClientError,
  maskTextPii,
  resetClientMonitoringForTests,
} from "./monitoring";

describe("Client Monitoring (Self-Hosted Sentry Alternative)", () => {
  beforeEach(() => {
    resetClientMonitoringForTests();
    vi.restoreAllMocks();
  });

  it("1. masks phone numbers, emails, and resident numbers in error messages", () => {
    const raw = "Crash for 010-1234-5678, user@example.com and RRN 900101-1234567";
    const masked = maskTextPii(raw);
    expect(masked).not.toContain("010-1234-5678");
    expect(masked).not.toContain("user@example.com");
    expect(masked).not.toContain("900101-1234567");
    expect(masked).toContain("010-****-5678");
    expect(masked).toContain("*****@***.***");
    expect(masked).toContain("******-*******");
  });

  it("2. suppresses duplicate errors within the same session", () => {
    const sendBeacon = vi.fn().mockReturnValue(true);
    vi.stubGlobal("navigator", { sendBeacon, userAgent: "VitestBrowser" });

    const err = new Error("Sample duplicate error");
    captureClientError(err);
    captureClientError(err);
    captureClientError(err);

    expect(sendBeacon).toHaveBeenCalledTimes(1);
  });

  it("3. respects the 20-error maximum per session", () => {
    const sendBeacon = vi.fn().mockReturnValue(true);
    vi.stubGlobal("navigator", { sendBeacon, userAgent: "VitestBrowser" });

    for (let i = 0; i < 25; i++) {
      captureClientError(new Error(`Unique error #${i}`));
    }

    expect(sendBeacon).toHaveBeenCalledTimes(20);
  });

  it("4. constructs valid payload with path-only URL and 2KB stack limit", () => {
    let capturedBody = "";
    const sendBeacon = vi.fn().mockImplementation((_url: string, data: any) => {
      // FileReader / Blob parsing
      return true;
    });
    const fetchMock = vi.fn().mockResolvedValue({ status: 204 });

    vi.stubGlobal("navigator", { sendBeacon: undefined, userAgent: "CustomAgent/1.0" });
    vi.stubGlobal("fetch", fetchMock);
    vi.stubGlobal("window", {
      location: { pathname: "/showroom/living", search: "?token=secret" },
      innerWidth: 1280,
      innerHeight: 800,
    });

    const hugeStack = "at Error\n" + "x".repeat(5000);
    const err = new Error("Test payload structure");
    err.stack = hugeStack;

    captureClientError(err);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [callUrl, options] = fetchMock.mock.calls[0];
    expect(callUrl).toBe("/api/client-error");
    expect(options.method).toBe("POST");

    const payload = JSON.parse(options.body);
    expect(payload.message).toBe("Test payload structure");
    expect(payload.url).toBe("/showroom/living");
    expect(payload.url).not.toContain("?token=secret");
    expect(payload.stack.length).toBeLessThanOrEqual(2048);
    expect(payload.userAgent).toBe("CustomAgent/1.0");
    expect(payload.viewport).toBe("1280x800");
    expect(typeof payload.ts).toBe("number");
    expect(typeof payload.sessionId).toBe("string");
  });
});
