import { describe, it, expect, vi, beforeEach } from "vitest";
import { systemConfigsRouter } from "./systemConfigs.js";

const mockConfigStore = new Map<string, any>();
const mockAuditLogs: any[] = [];
const mockSetSystemConfig = vi.fn(async (payload: any) => {
  mockConfigStore.set(payload.key, payload);
  return payload;
});

vi.mock("../db.js", () => ({
  getSystemConfig: vi.fn(async (key: string) => {
    return mockConfigStore.get(key) ?? null;
  }),
  setSystemConfig: (payload: any) => mockSetSystemConfig(payload),
  createAuditLog: vi.fn(async (log: any) => {
    mockAuditLogs.push(log);
  }),
  listAllSystemConfigs: vi.fn(async () => Array.from(mockConfigStore.values())),
  listPublicSystemConfigs: vi.fn(async () => []),
}));

vi.mock("../db/intakePackets.js", () => ({
  getIntakeSchema: vi.fn(async () => null),
  saveIntakeSchema: vi.fn(async () => ({})),
}));

describe("systemConfigsRouter — solapi_sms and Secret Restoration Guard", () => {
  beforeEach(() => {
    mockConfigStore.clear();
    mockAuditLogs.length = 0;
    mockSetSystemConfig.mockClear();
    vi.clearAllMocks();
  });

  const superAdminCtx: any = {
    user: {
      id: "admin-1",
      openId: "admin-open-id",
      role: "super_admin",
      name: "슈퍼관리자",
      email: "admin@coway.test",
    },
  };

  it("5. senderPhone: '' 로 저장하면 빈 값이 저장됨 (복원되지 않음)", async () => {
    // DB에 기존 발신번호와 API 키가 존재하는 상황
    mockConfigStore.set("solapi_sms", {
      key: "solapi_sms",
      valueJson: {
        apiKey: "LIVE_API_KEY_12345",
        apiSecret: "LIVE_SECRET_KEY_67890",
        senderPhone: "02-1234-5678",
        kakaoPfId: "@coway_channel",
      },
      isSecret: 1,
    });

    const caller = systemConfigsRouter.createCaller(superAdminCtx);

    await caller.save({
      key: "solapi_sms",
      valueJson: {
        apiKey: "LIVE_API_KEY_12345",
        apiSecret: "LIVE_SECRET_KEY_67890",
        senderPhone: "", // 사용자가 의도적으로 비운 경우
        kakaoPfId: "@coway_channel",
      },
      isSecret: 1,
    });

    expect(mockSetSystemConfig).toHaveBeenCalledTimes(1);
    const savedArg = mockSetSystemConfig.mock.calls[0][0];
    expect(savedArg.valueJson.senderPhone).toBe("");
    expect(savedArg.valueJson.senderPhone).not.toBe("02-1234-5678");
  });

  it("6. apiKey: '' 로 저장하면 기존 키가 유지됨 (시크릿 복원 동작 유지)", async () => {
    // DB에 기존 API 키와 시크릿이 존재하는 상황
    mockConfigStore.set("solapi_sms", {
      key: "solapi_sms",
      valueJson: {
        apiKey: "LIVE_API_KEY_12345",
        apiSecret: "LIVE_SECRET_KEY_67890",
        senderPhone: "02-1234-5678",
        kakaoPfId: "@coway_channel",
      },
      isSecret: 1,
    });

    const caller = systemConfigsRouter.createCaller(superAdminCtx);

    await caller.save({
      key: "solapi_sms",
      valueJson: {
        apiKey: "", // 시크릿 미변경 빈 문자열 전송
        apiSecret: "  ", // 공백만 입력된 경우도 포함
        senderPhone: "010-9999-8888",
        kakaoPfId: "@coway_new",
      },
      isSecret: 1,
    });

    expect(mockSetSystemConfig).toHaveBeenCalledTimes(1);
    const savedArg = mockSetSystemConfig.mock.calls[0][0];
    expect(savedArg.valueJson.apiKey).toBe("LIVE_API_KEY_12345");
    expect(savedArg.valueJson.apiSecret).toBe("LIVE_SECRET_KEY_67890");
    expect(savedArg.valueJson.senderPhone).toBe("010-9999-8888");
  });

  it("5+6 통합 검증: apiKey는 복원되고 senderPhone은 빈값으로 저장됨", async () => {
    mockConfigStore.set("solapi_sms", {
      key: "solapi_sms",
      valueJson: {
        apiKey: "PRESERVE_ME_SECRET",
        senderPhone: "02-OLD-PHONE",
      },
      isSecret: 1,
    });

    const caller = systemConfigsRouter.createCaller(superAdminCtx);

    await caller.save({
      key: "solapi_sms",
      valueJson: {
        apiKey: "",
        senderPhone: "",
      },
      isSecret: 1,
    });

    const savedArg = mockSetSystemConfig.mock.calls[0][0];
    expect(savedArg.valueJson.apiKey).toBe("PRESERVE_ME_SECRET");
    expect(savedArg.valueJson.senderPhone).toBe("");
  });
});
