import { describe, it, expect, vi, beforeEach } from "vitest";
import { systemConfigsRouter } from "./routers/systemConfigs.js";
import { isDeveloperOnlyKey, isClosedFromPresidentList, DEVELOPER_ONLY_CONFIG_KEYS } from "./systemConfigKeys.js";

const mockConfigStore = new Map<string, any>();
const mockSetSystemConfig = vi.fn(async (payload: any) => {
  mockConfigStore.set(payload.key, payload);
  return payload;
});

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn(() => ({
      doc: vi.fn(() => ({
        get: vi.fn(async () => ({ exists: false })),
        set: vi.fn(),
      })),
      where: vi.fn(() => ({
        get: vi.fn(async () => ({ docs: [] })),
      })),
    })),
  },
}));

vi.mock("./db.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./db.js")>();
  return {
    ...actual,
    getSystemConfig: vi.fn(async (key: string) => mockConfigStore.get(key) ?? null),
    setSystemConfig: (payload: any) => mockSetSystemConfig(payload),
    createAuditLog: vi.fn(async () => {}),
    listAllSystemConfigs: vi.fn(async () =>
      Array.from(mockConfigStore.entries()).map(([id, d]) => ({ id, ...d }))
    ),
    listPublicSystemConfigs: actual.listPublicSystemConfigs,
    listAgentSafeSystemConfigs: actual.listAgentSafeSystemConfigs,
    isServerSecretKey: actual.isServerSecretKey,
  };
});

describe("systemConfigKeys & Developer Key Security Guards", () => {
  beforeEach(() => {
    mockConfigStore.clear();
    mockSetSystemConfig.mockClear();
    vi.clearAllMocks();
  });

  const presidentCtx: any = {
    user: { id: "pres-1", role: "president", name: "대표", email: "p@c.kr" },
  };
  const superAdminCtx: any = {
    user: { id: "dev-1", role: "super_admin", name: "개발자", email: "d@c.kr" },
  };
  const developerStringCtx: any = {
    user: { id: "dev-2", role: "developer", name: "개발자2", email: "d2@c.kr" },
  };

  it("isDeveloperOnlyKey detects normalized developer keys and case variants", () => {
    expect(isDeveloperOnlyKey("sla")).toBe(true);
    expect(isDeveloperOnlyKey("SLA")).toBe(true);
    expect(isDeveloperOnlyKey("  Sla ")).toBe(true);
    expect(isDeveloperOnlyKey("site_verification")).toBe(true);
    expect(isDeveloperOnlyKey("general_setting")).toBe(false);
  });

  it("president attempting to save developer keys throws FORBIDDEN and 0 writes", async () => {
    const caller = systemConfigsRouter.createCaller(presidentCtx);
    for (const key of ["site_verification", "sla", "autoAssign", "SLA", " sla", "Sla"]) {
      await expect(
        caller.save({ key, valueJson: { test: true } })
      ).rejects.toMatchObject({ code: "FORBIDDEN" });
    }
    expect(mockSetSystemConfig).toHaveBeenCalledTimes(0);
  });

  it("super_admin and developer string role can save developer keys", async () => {
    const adminCaller = systemConfigsRouter.createCaller(superAdminCtx);
    await adminCaller.save({ key: "sla", valueJson: { limit: 60 } });
    expect(mockSetSystemConfig).toHaveBeenCalledTimes(1);

    const devCaller = systemConfigsRouter.createCaller(developerStringCtx);
    await devCaller.save({ key: "autoAssign", valueJson: { enabled: true } });
    expect(mockSetSystemConfig).toHaveBeenCalledTimes(2);
  });

  it("president can save general non-developer keys", async () => {
    const caller = systemConfigsRouter.createCaller(presidentCtx);
    await caller.save({ key: "general_copy", valueJson: { text: "hello" } });
    expect(mockSetSystemConfig).toHaveBeenCalledTimes(1);
  });

  it("invalid key format throws BAD_REQUEST and 0 writes", async () => {
    const caller = systemConfigsRouter.createCaller(superAdminCtx);
    const longKey = "a".repeat(71);
    await expect(caller.save({ key: "a b", valueJson: {} })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
    await expect(caller.save({ key: longKey, valueJson: {} })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
    expect(mockSetSystemConfig).toHaveBeenCalledTimes(0);
  });

  it("list filters closed developer keys for president but returns all for super_admin", async () => {
    mockConfigStore.set("site_verification", { key: "site_verification", valueJson: { v: 1 } });
    mockConfigStore.set("sla", { key: "sla", valueJson: { v: 1 } });
    mockConfigStore.set("general_copy", { key: "general_copy", valueJson: { v: 1 } });

    const presCaller = systemConfigsRouter.createCaller(presidentCtx);
    const presList = await presCaller.list();
    const presKeys = presList.map((c: any) => c.key);
    expect(presKeys).toContain("general_copy");
    expect(presKeys).not.toContain("site_verification");
    expect(presKeys).not.toContain("sla");

    const adminCaller = systemConfigsRouter.createCaller(superAdminCtx);
    const adminList = await adminCaller.list();
    const adminKeys = adminList.map((c: any) => c.key);
    expect(adminKeys).toContain("site_verification");
    expect(adminKeys).toContain("sla");
    expect(adminKeys).toContain("general_copy");
  });

  it("저장 차단 목록의 모든 키가 president 목록 조회에서 안 보임 (목록 전체 순회 단언)", async () => {
    mockConfigStore.clear();
    for (const key of DEVELOPER_ONLY_CONFIG_KEYS) {
      mockConfigStore.set(key, { key, valueJson: { v: 1 } });
    }
    mockConfigStore.set("general_allowed_setting", { key: "general_allowed_setting", valueJson: { text: "ok" } });

    const presCaller = systemConfigsRouter.createCaller(presidentCtx);
    const presList = await presCaller.list();
    const presKeys = presList.map((c: any) => c.key);

    for (const key of DEVELOPER_ONLY_CONFIG_KEYS) {
      expect(presKeys).not.toContain(key);
      expect(isClosedFromPresidentList(key)).toBe(true);
      expect(isDeveloperOnlyKey(key)).toBe(true);
    }
    expect(presKeys).toContain("general_allowed_setting");
  });
});
