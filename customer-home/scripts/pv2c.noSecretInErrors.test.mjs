import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { loadCredentials as loadPurgeCredentials } from "./purge-related-for-purged-leads.ts";
import { loadCredentials as loadLegalCredentials } from "./legal-doc-replace.ts";

describe("PL-PV2C — 자격증명 파싱 오류 출력에서 원문 및 e.message 누출 방지", () => {
  const origEnv = { ...process.env };
  let errorSpy;
  let exitSpy;

  beforeEach(() => {
    errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    exitSpy = vi.spyOn(process, "exit").mockImplementation((code) => {
      throw new Error(`EXIT_${code}`);
    });
  });

  afterEach(() => {
    errorSpy.mockRestore();
    exitSpy.mockRestore();
    process.env = { ...origEnv };
  });

  it("purge-related-for-purged-leads loadCredentials does not leak NOT_JSON or secret token in errors", () => {
    delete process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
    process.env.FIREBASE_SERVICE_ACCOUNT_JSON = "NOT_JSON_abc123secret";

    expect(() => loadPurgeCredentials()).toThrow("EXIT_2");

    const calls = errorSpy.mock.calls.map((c) => c.join(" ")).join("\n");
    expect(calls).not.toContain("NOT_JSON");
    expect(calls).not.toContain("abc123secret");
    expect(calls).toContain("자격증명 없음: FIREBASE_SERVICE_ACCOUNT_JSON 을 JSON 으로 읽지 못했습니다(값은 출력하지 않습니다).");
  });

  it("legal-doc-replace loadCredentials does not leak NOT_JSON or secret token in errors", () => {
    delete process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
    process.env.FIREBASE_SERVICE_ACCOUNT_JSON = "NOT_JSON_abc123secret";

    expect(() => loadLegalCredentials()).toThrow("EXIT_2");

    const calls = errorSpy.mock.calls.map((c) => c.join(" ")).join("\n");
    expect(calls).not.toContain("NOT_JSON");
    expect(calls).not.toContain("abc123secret");
    expect(calls).toContain("자격증명 없음: FIREBASE_SERVICE_ACCOUNT_JSON 을 JSON 으로 읽지 못했습니다(값은 출력하지 않습니다).");
  });
});
