import { describe, it, expect, vi, beforeEach } from "vitest";
import { loadSmsProviderConfig } from "./smsProvider.js";

const mockGetSystemConfig = vi.fn();

vi.mock("../db/admin.systemConfig.js", () => ({
  getSystemConfig: (...args: any[]) => mockGetSystemConfig(...args),
}));

describe("smsProvider loadSmsProviderConfig", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("defaults to solapi when sms_provider does not exist", async () => {
    mockGetSystemConfig.mockImplementation(async (key: string) => {
      if (key === "solapi_sms") {
        return {
          valueJson: {
            apiKey: "k_".concat("a".repeat(32)),
            apiSecret: "s_".concat("b".repeat(32)),
            senderPhone: "010-1111-2222",
            optOutNumber: "080-000-0000",
          },
        };
      }
      return null;
    });

    const cfg = await loadSmsProviderConfig();
    expect(cfg.provider).toBe("solapi");
    expect(cfg.ready).toBe(true);
    expect(cfg.senderPhone).toBe("010-1111-2222");
    expect(cfg.optOutNumber).toBe("080-000-0000");
  });

  it("returns aligo provider with aligo_sms config when provider is 'aligo'", async () => {
    mockGetSystemConfig.mockImplementation(async (key: string) => {
      if (key === "sms_provider") {
        return { valueJson: { provider: "aligo" } };
      }
      if (key === "aligo_sms") {
        return {
          valueJson: {
            apiKey: "k_".concat("a".repeat(32)),
            userId: "aligo_user",
            senderPhone: "010-3333-4444",
            optOutNumber: "080-111-2222",
          },
        };
      }
      return null;
    });

    const cfg = await loadSmsProviderConfig();
    expect(cfg.provider).toBe("aligo");
    expect(cfg.ready).toBe(true);
    expect(cfg.senderPhone).toBe("010-3333-4444");
    expect(cfg.optOutNumber).toBe("080-111-2222");
    expect(cfg.creds.userId).toBe("aligo_user");
  });

  it("returns ready: false when aligo required credentials are missing", async () => {
    mockGetSystemConfig.mockImplementation(async (key: string) => {
      if (key === "sms_provider") {
        return { valueJson: { provider: "aligo" } };
      }
      if (key === "aligo_sms") {
        return {
          valueJson: {
            apiKey: "k_".concat("a".repeat(32)),
            // missing userId
            senderPhone: "010-3333-4444",
          },
        };
      }
      return null;
    });

    const cfg = await loadSmsProviderConfig();
    expect(cfg.provider).toBe("aligo");
    expect(cfg.ready).toBe(false);
  });

  it("defaults to solapi when getSystemConfig throws an error", async () => {
    mockGetSystemConfig.mockRejectedValue(new Error("DB error"));

    const cfg = await loadSmsProviderConfig();
    expect(cfg.provider).toBe("solapi");
    expect(cfg.ready).toBe(false);
    expect(cfg.testMode).toBe(false);
  });

  it("sets testMode: true when aligo_sms has testMode: true", async () => {
    mockGetSystemConfig.mockImplementation(async (key: string) => {
      if (key === "sms_provider") return { valueJson: { provider: "aligo" } };
      if (key === "aligo_sms") {
        return {
          valueJson: {
            apiKey: "k_".concat("a".repeat(32)),
            userId: "aligo_user",
            senderPhone: "010-3333-4444",
            optOutNumber: "080-111-2222",
            testMode: true,
          },
        };
      }
      return null;
    });

    const cfg = await loadSmsProviderConfig();
    expect(cfg.provider).toBe("aligo");
    expect(cfg.testMode).toBe(true);
  });

  it("sets testMode: false when aligo_sms lacks testMode", async () => {
    mockGetSystemConfig.mockImplementation(async (key: string) => {
      if (key === "sms_provider") return { valueJson: { provider: "aligo" } };
      if (key === "aligo_sms") {
        return {
          valueJson: {
            apiKey: "k_".concat("a".repeat(32)),
            userId: "aligo_user",
            senderPhone: "010-3333-4444",
          },
        };
      }
      return null;
    });

    const cfg = await loadSmsProviderConfig();
    expect(cfg.provider).toBe("aligo");
    expect(cfg.testMode).toBe(false);
  });

  it("sets testMode: false for solapi even if solapi_sms has testMode true", async () => {
    mockGetSystemConfig.mockImplementation(async (key: string) => {
      if (key === "solapi_sms") {
        return {
          valueJson: {
            apiKey: "k_".concat("a".repeat(32)),
            apiSecret: "s_".concat("b".repeat(32)),
            senderPhone: "010-1111-2222",
            testMode: true,
          },
        };
      }
      return null;
    });

    const cfg = await loadSmsProviderConfig();
    expect(cfg.provider).toBe("solapi");
    expect(cfg.testMode).toBe(false);
  });
});
