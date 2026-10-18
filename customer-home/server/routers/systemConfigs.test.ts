import { describe, it, expect, vi, beforeEach } from "vitest";
import { systemConfigsRouter } from "./systemConfigs.js";

const mockConfigStore = new Map<string, any>();
const mockAuditLogs: any[] = [];
const mockSetSystemConfig = vi.fn(async (payload: any) => {
  mockConfigStore.set(payload.key, payload);
  return payload;
});

vi.mock("../_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn((colName: string) => {
      if (colName === "systemConfigs" || colName === "systemConfigurations") {
        return {
          doc: vi.fn((docId: string) => ({
            get: vi.fn(async () => ({
              exists: mockConfigStore.has(docId),
              data: () => mockConfigStore.get(docId),
            })),
            set: vi.fn(async (data: any) => {
              mockConfigStore.set(docId, data);
            }),
          })),
          where: vi.fn((field: string, _op: string, val: any) => ({
            get: vi.fn(async () => {
              const entries = Array.from(mockConfigStore.entries());
              const filtered = entries.filter(([_, d]) => d[field] === val);
              return {
                docs: filtered.map(([id, d]) => ({
                  id,
                  data: () => d,
                })),
              };
            }),
          })),
        };
      }
      return {
        doc: vi.fn(() => ({ get: vi.fn(async () => ({ exists: false })), set: vi.fn() })),
      };
    }),
  },
}));

vi.mock("../db.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../db.js")>();
  return {
    ...actual,
    getSystemConfig: vi.fn(async (key: string) => {
      return mockConfigStore.get(key) ?? null;
    }),
    setSystemConfig: (payload: any) => mockSetSystemConfig(payload),
    createAuditLog: vi.fn(async (log: any) => {
      mockAuditLogs.push(log);
    }),
    listAllSystemConfigs: vi.fn(async () =>
      Array.from(mockConfigStore.entries()).map(([id, d]) => ({ id, ...d }))
    ),
    listPublicSystemConfigs: actual.listPublicSystemConfigs,
    listAgentSafeSystemConfigs: actual.listAgentSafeSystemConfigs,
    isServerSecretKey: actual.isServerSecretKey,
  };
});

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

  it("president list: llm.gemini (isSecret: 0)은 masked 처리되고 site_title은 원문 유지", async () => {
    mockConfigStore.set("llm.gemini", {
      key: "llm.gemini",
      isSecret: 0,
      valueJson: "sk-live-abc123",
      updatedAt: new Date(),
      updatedBy: "system",
    });
    mockConfigStore.set("site_title", {
      key: "site_title",
      isSecret: 0,
      valueJson: "코웨이",
      updatedAt: new Date(),
      updatedBy: "system",
    });

    const presidentCtx: any = {
      user: {
        id: "president-1",
        openId: "president-open-id",
        role: "president",
        name: "대표",
        email: "president@coway.test",
      },
    };

    // super_admin 호출: 가림 규칙 확인 (마스킹) 유지
    const adminCaller = systemConfigsRouter.createCaller(superAdminCtx);
    const adminConfigs = await adminCaller.list();
    const adminGeminiCfg = adminConfigs.find((c) => c.key === "llm.gemini");
    expect(adminGeminiCfg).toBeDefined();
    expect(JSON.stringify(adminGeminiCfg)).not.toContain("sk-live");
    expect((adminGeminiCfg?.valueJson as any)?.masked).toBe(true);

    // 대표 호출: 개발자 전용 키는 목록에 노출되지 않음
    const caller = systemConfigsRouter.createCaller(presidentCtx);
    const configs = await caller.list();
    const geminiCfg = configs.find((c) => c.key === "llm.gemini");
    expect(geminiCfg).toBeUndefined();

    const siteTitleCfg = configs.find((c) => c.key === "site_title");
    expect(siteTitleCfg).toBeDefined();
    expect(siteTitleCfg?.valueJson).toBe("코웨이");
  });

  it("president list: 문서 id 'llm.gemini' (key: 'site_title', isSecret: 0)은 masked 처리되고 site_title은 원문 유지", async () => {
    mockConfigStore.set("llm.gemini", {
      key: "site_title",
      isSecret: 0,
      valueJson: "sk-live-zzz",
      updatedAt: new Date(),
      updatedBy: "system",
    });
    mockConfigStore.set("site_title", {
      key: "site_title",
      isSecret: 0,
      valueJson: "코웨이",
      updatedAt: new Date(),
      updatedBy: "system",
    });

    const presidentCtx: any = {
      user: {
        id: "president-1",
        openId: "president-open-id",
        role: "president",
        name: "대표",
        email: "president@coway.test",
      },
    };

    const caller = systemConfigsRouter.createCaller(presidentCtx);
    const configs = await caller.list();

    const maskedCfg = configs.find((c) => c.id === "llm.gemini");
    const siteTitleCfg = configs.find((c) => c.id === "site_title");

    expect(maskedCfg).toBeDefined();
    expect(JSON.stringify(configs)).not.toContain("sk-live");
    expect((maskedCfg?.valueJson as any)?.masked).toBe(true);

    expect(siteTitleCfg).toBeDefined();
    expect(siteTitleCfg?.valueJson).toBe("코웨이");
  });

  it("7. public: listPublicSystemConfigs 실제 함수 연동 — contact만 포함되고 database_url 및 postgres:// 제외", async () => {
    mockConfigStore.set("contact", {
      key: "contact",
      isSecret: 0,
      valueJson: { phone: "02-1588-5200" },
    });
    mockConfigStore.set("database_url", {
      key: "database_url",
      isSecret: 0,
      valueJson: "postgres://u:p@h/db",
    });

    const publicCaller = systemConfigsRouter.createCaller({} as any);
    const result = await publicCaller.public();

    expect(result).toHaveLength(1);
    expect(result[0]).toEqual({
      key: "contact",
      valueJson: { phone: "02-1588-5200" },
    });
    expect(result.find((c) => c.key === "database_url")).toBeUndefined();
    expect(JSON.stringify(result)).not.toContain("postgres://");
  });

  it("상담원(agent) 권한으로 list 호출 시 FORBIDDEN (403) 에러 발생", async () => {
    const agentCtx: any = {
      user: {
        id: "agent-1",
        openId: "agent-open-id",
        role: "agent",
        name: "상담원",
        email: "agent@coway.test",
      },
    };
    const caller = systemConfigsRouter.createCaller(agentCtx);
    await expect(caller.list()).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });

  it("상담원(agent) 권한으로 listAgentSafe 호출 시 salesCopy만 포함된 배열이 반환되고 민감/비공개 키는 제외", async () => {
    mockConfigStore.set("salesCopy", {
      key: "salesCopy",
      isSecret: 0,
      valueJson: { objectionScripts: { price: { title: "가격 대응" } } },
    });
    mockConfigStore.set("contact", {
      key: "contact",
      isSecret: 0,
      valueJson: { phone: "02-1588-5200" },
    });
    mockConfigStore.set("database_url", {
      key: "database_url",
      isSecret: 0,
      valueJson: "postgres://u:p@h/db",
    });

    const agentCtx: any = {
      user: {
        id: "agent-1",
        openId: "agent-open-id",
        role: "agent",
        name: "상담원",
        email: "agent@coway.test",
      },
    };
    const caller = systemConfigsRouter.createCaller(agentCtx);
    const result = await caller.listAgentSafe();

    expect(result).toHaveLength(1);
    expect(result[0].key).toBe("salesCopy");
    expect((result[0].valueJson as any)?.objectionScripts?.price?.title).toBe("가격 대응");
    expect(result.find((c) => c.key === "contact")).toBeUndefined();
    expect(result.find((c) => c.key === "database_url")).toBeUndefined();
  });

  it("매니저(manager) 권한으로 list 호출 시 FORBIDDEN (403) 에러 발생", async () => {
    const managerCtx: any = {
      user: {
        id: "manager-1",
        openId: "manager-open-id",
        role: "manager",
        name: "매니저",
        email: "manager@coway.test",
      },
    };
    const caller = systemConfigsRouter.createCaller(managerCtx);
    await expect(caller.list()).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });

  it("대표(president) 권한으로 list 호출 시 정상 동작", async () => {
    mockConfigStore.set("salesCopy", {
      key: "salesCopy",
      isSecret: 0,
      valueJson: { title: "세일즈카피" },
      updatedAt: new Date(),
      updatedBy: "president",
    });
    const presidentCtx: any = {
      user: {
        id: "president-1",
        openId: "president-open-id",
        role: "president",
        name: "대표",
        email: "president@coway.test",
      },
    };
    const caller = systemConfigsRouter.createCaller(presidentCtx);
    const result = await caller.list();
    expect(result).toBeDefined();
    expect(result.find((c) => c.key === "salesCopy")).toBeDefined();
  });

  it("saveIntakeSchema: manager 호출 FORBIDDEN·president 통과", async () => {
    const managerCtx: any = {
      user: {
        id: "manager-1",
        openId: "manager-open-id",
        role: "manager",
        name: "매니저",
        email: "manager@coway.test",
      },
    };
    const presidentCtx: any = {
      user: {
        id: "president-1",
        openId: "president-open-id",
        role: "president",
        name: "대표",
        email: "president@coway.test",
      },
    };

    const schemaInput = {
      version: 1,
      contractorTypes: ["individual" as const],
      fields: [
        {
          key: "f1",
          label: "테스트",
          type: "text" as const,
          required: { individual: true, soleProprietor: false, corporate: false, nonProfit: false },
          hqOrder: 1,
        },
      ],
    };

    const managerCaller = systemConfigsRouter.createCaller(managerCtx);
    await expect(managerCaller.saveIntakeSchema(schemaInput)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });

    const presidentCaller = systemConfigsRouter.createCaller(presidentCtx);
    const res = await presidentCaller.saveIntakeSchema(schemaInput);
    expect(res).toBeDefined();
  });

  it("solapi_sms 목록 조회에서 optOutNumber 는 가리지 않고 apiSecret 은 가림", async () => {
    mockConfigStore.set("solapi_sms", {
      key: "solapi_sms",
      valueJson: {
        apiKey: "SECRET_API_KEY_12345",
        apiSecret: "SECRET_API_SECRET_67890",
        senderPhone: "02-1234-5678",
        kakaoPfId: "@coway",
        optOutNumber: "080-123-4567",
      },
      isSecret: 1,
      updatedAt: new Date(),
      updatedBy: "system",
    });

    const presidentCtx: any = {
      user: {
        id: "president-1",
        openId: "president-open-id",
        role: "president",
        name: "대표",
        email: "president@coway.test",
      },
    };

    // super_admin 호출: optOutNumber 원문 유지, apiSecret 마스킹 확인
    const adminCaller = systemConfigsRouter.createCaller(superAdminCtx);
    const adminConfigs = await adminCaller.list();
    const adminSmsCfg = adminConfigs.find((c) => c.key === "solapi_sms");
    expect(adminSmsCfg).toBeDefined();
    const val = adminSmsCfg?.valueJson as any;
    expect(val.optOutNumber).toBe("080-123-4567");
    expect(val.senderPhone).toBe("02-1234-5678");
    expect(val.apiSecret).toBeUndefined();
    expect(val.apiSecretMasked).toBeDefined();

    // 대표 호출: solapi_sms는 개발자 전용이므로 목록에 노출되지 않음
    const caller = systemConfigsRouter.createCaller(presidentCtx);
    const configs = await caller.list();
    const smsCfg = configs.find((c) => c.key === "solapi_sms");
    expect(smsCfg).toBeUndefined();
  });

  it("aligo_sms 목록 조회에서 userId·senderPhone 은 그대로, apiKey 는 가림", async () => {
    mockConfigStore.set("aligo_sms", {
      key: "aligo_sms",
      valueJson: {
        apiKey: "SECRET_ALIGO_KEY_12345",
        userId: "aligo_admin_user",
        senderPhone: "010-9999-8888",
        optOutNumber: "080-888-9999",
      },
      isSecret: 1,
      updatedAt: new Date(),
      updatedBy: "system",
    });

    const presidentCtx: any = {
      user: {
        id: "president-1",
        openId: "president-open-id",
        role: "president",
        name: "대표",
        email: "president@coway.test",
      },
    };

    // super_admin 호출: userId·senderPhone·optOutNumber 유지, apiKey 마스킹 확인
    const adminCaller = systemConfigsRouter.createCaller(superAdminCtx);
    const adminConfigs = await adminCaller.list();
    const adminAligoCfg = adminConfigs.find((c) => c.key === "aligo_sms");
    expect(adminAligoCfg).toBeDefined();
    const val = adminAligoCfg?.valueJson as any;
    expect(val.userId).toBe("aligo_admin_user");
    expect(val.senderPhone).toBe("010-9999-8888");
    expect(val.optOutNumber).toBe("080-888-9999");
    expect(val.apiKey).toBeUndefined();
    expect(val.apiKeyMasked).toBeDefined();

    // 대표 호출: aligo_sms는 개발자 전용이므로 목록에 노출되지 않음
    const caller = systemConfigsRouter.createCaller(presidentCtx);
    const configs = await caller.list();
    const aligoCfg = configs.find((c) => c.key === "aligo_sms");
    expect(aligoCfg).toBeUndefined();
  });

  it("aligo_sms 목록 조회에서 testMode 가 가려지지 않음", async () => {
    mockConfigStore.set("aligo_sms", {
      key: "aligo_sms",
      valueJson: {
        apiKey: "SECRET_ALIGO_KEY_12345",
        userId: "aligo_admin_user",
        senderPhone: "010-9999-8888",
        optOutNumber: "080-888-9999",
        testMode: true,
      },
      isSecret: 1,
      updatedAt: new Date(),
      updatedBy: "system",
    });

    const presidentCtx: any = {
      user: {
        id: "president-1",
        openId: "president-open-id",
        role: "president",
        name: "대표",
        email: "president@coway.test",
      },
    };

    // super_admin 호출: testMode 가 가려지지 않음 확인
    const adminCaller = systemConfigsRouter.createCaller(superAdminCtx);
    const adminConfigs = await adminCaller.list();
    const adminAligoCfg = adminConfigs.find((c) => c.key === "aligo_sms");
    expect(adminAligoCfg).toBeDefined();
    const val = adminAligoCfg?.valueJson as any;
    expect(val.testMode).toBe(true);
    expect(val.testModeMasked).toBeUndefined();

    // 대표 호출: aligo_sms는 개발자 전용이므로 목록에 노출되지 않음
    const caller = systemConfigsRouter.createCaller(presidentCtx);
    const configs = await caller.list();
    const aligoCfg = configs.find((c) => c.key === "aligo_sms");
    expect(aligoCfg).toBeUndefined();
  });
});


