import { describe, it, expect, vi, beforeEach } from "vitest";
import { initAdminAppCheck } from "./appCheck";

const { mockInitializeAppCheck, mockCaptureClientError } = vi.hoisted(() => ({
  mockInitializeAppCheck: vi.fn(() => ({ __appCheck: true })),
  mockCaptureClientError: vi.fn(),
}));

vi.mock("firebase/app-check", () => {
  return {
    initializeAppCheck: mockInitializeAppCheck,
    ReCaptchaEnterpriseProvider: class MockReCaptchaEnterpriseProvider {
      siteKey: string;
      constructor(siteKey: string) {
        this.siteKey = siteKey;
      }
    },
  };
});

vi.mock("./monitoring", () => ({
  captureClientError: mockCaptureClientError,
}));

describe("initAdminAppCheck (client/src/lib/appCheck.test.ts)", () => {
  const app = { name: "[DEFAULT]" } as any;

  beforeEach(() => {
    vi.clearAllMocks();
    delete (globalThis as any).FIREBASE_APPCHECK_DEBUG_TOKEN;
  });

  it("A1. initAdminAppCheck(app, { MODE: 'production', DEV: false }) → initializeAppCheck 1회, provider.siteKey, isTokenAutoRefreshEnabled, 반환값", () => {
    const res = initAdminAppCheck(app, { MODE: "production", DEV: false });
    expect(mockInitializeAppCheck).toHaveBeenCalledTimes(1);
    expect(res).toEqual({ __appCheck: true });

    const callArgs = mockInitializeAppCheck.mock.calls[0];
    expect(callArgs[0]).toBe(app);
    expect(callArgs[1].provider.siteKey).toBe("6LeWMSUuAAAAAF11AIiERebIzDjiwIohpV-yQqiC");
    expect(callArgs[1].isTokenAutoRefreshEnabled).toBe(true);
  });

  it("A2. { MODE: 'test', DEV: true } → initializeAppCheck 0회, 반환 null", () => {
    const res = initAdminAppCheck(app, { MODE: "test", DEV: true });
    expect(mockInitializeAppCheck).toHaveBeenCalledTimes(0);
    expect(res).toBeNull();
  });

  it("A3. { MODE: 'development', DEV: true }(디버그 토큰 없음) → initializeAppCheck 0회, 반환 null", () => {
    const res = initAdminAppCheck(app, { MODE: "development", DEV: true });
    expect(mockInitializeAppCheck).toHaveBeenCalledTimes(0);
    expect(res).toBeNull();
  });

  it("A4. { MODE: 'development', DEV: true, VITE_APPCHECK_DEBUG_TOKEN: 'dbg-123' } → FIREBASE_APPCHECK_DEBUG_TOKEN 설정 및 initializeAppCheck 1회", () => {
    const res = initAdminAppCheck(app, {
      MODE: "development",
      DEV: true,
      VITE_APPCHECK_DEBUG_TOKEN: "dbg-123",
    });
    expect((globalThis as any).FIREBASE_APPCHECK_DEBUG_TOKEN).toBe("dbg-123");
    expect(mockInitializeAppCheck).toHaveBeenCalledTimes(1);
    expect(res).toEqual({ __appCheck: true });
  });

  it("A5. initializeAppCheck throw 시 null 반환 및 captureClientError 1회", () => {
    const testError = new Error("boom");
    mockInitializeAppCheck.mockImplementationOnce(() => {
      throw testError;
    });

    const res = initAdminAppCheck(app, { MODE: "production", DEV: false });
    expect(res).toBeNull();
    expect(mockCaptureClientError).toHaveBeenCalledTimes(1);
    expect(mockCaptureClientError).toHaveBeenCalledWith(testError);
  });
});
