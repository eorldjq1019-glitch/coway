import { describe, it, expect, vi, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";
import { homeVideoRouter } from "./routers/homeVideo.js";
import { DEFAULT_HOME_VIDEO_URL, HOME_VIDEO_CONFIG_KEY } from "../shared/homeVideo.js";

const mockConfigStore = new Map<string, any>();
const mockAuditLogs: any[] = [];
const mockSetSystemConfig = vi.fn(async (payload: any) => {
  mockConfigStore.set(payload.key, payload);
  return payload;
});

vi.mock("./db.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./db.js")>();
  return {
    ...actual,
    getSystemConfig: vi.fn(async (key: string) => {
      return mockConfigStore.get(key) ?? null;
    }),
    setSystemConfig: (payload: any) => mockSetSystemConfig(payload),
    createAuditLog: vi.fn(async (log: any) => {
      mockAuditLogs.push(log);
    }),
  };
});

describe("server/routers/homeVideo", () => {
  beforeEach(() => {
    mockConfigStore.clear();
    mockAuditLogs.length = 0;
    mockSetSystemConfig.mockClear();
    vi.clearAllMocks();
  });

  const superAdminCtx: any = {
    user: {
      id: "admin-1",
      openId: "super-admin-open-id",
      role: "super_admin",
      email: "developer@coway.test",
    },
  };

  const presidentCtx: any = {
    user: {
      id: "pres-1",
      openId: "president-open-id",
      role: "president",
      email: "president@coway.test",
    },
  };

  const managerCtx: any = {
    user: {
      id: "mgr-1",
      openId: "mgr-open-id",
      role: "manager",
      email: "manager@coway.test",
    },
  };

  it("super_admin은 영상 URL을 저장하고 정규화된 주소로 저장된다", async () => {
    const caller = homeVideoRouter.createCaller(superAdminCtx);
    const res = await caller.save({
      youtubeUrl: "https://youtu.be/EXvOqdNpL7o",
    });

    expect(res.success).toBe(true);
    expect(res.youtubeUrl).toBe("https://www.youtube.com/watch?v=EXvOqdNpL7o");

    expect(mockSetSystemConfig).toHaveBeenCalledTimes(1);
    expect(mockSetSystemConfig).toHaveBeenCalledWith({
      key: HOME_VIDEO_CONFIG_KEY,
      valueJson: { youtubeUrl: "https://www.youtube.com/watch?v=EXvOqdNpL7o" },
      isSecret: 0,
      updatedBy: "super-admin-open-id",
    });

    expect(mockAuditLogs).toHaveLength(1);
    expect(mockAuditLogs[0].action).toBe("system_config.home_video");
    expect(mockAuditLogs[0].afterJson).toEqual({
      youtubeUrl: "https://www.youtube.com/watch?v=EXvOqdNpL7o",
    });
  });

  it("president와 manager는 FORBIDDEN 에러가 발생하며 저장이 0회 호출된다", async () => {
    const presidentCaller = homeVideoRouter.createCaller(presidentCtx);
    await expect(
      presidentCaller.save({ youtubeUrl: "https://youtu.be/EXvOqdNpL7o" }),
    ).rejects.toThrowError(TRPCError);

    const managerCaller = homeVideoRouter.createCaller(managerCtx);
    await expect(
      managerCaller.save({ youtubeUrl: "https://youtu.be/EXvOqdNpL7o" }),
    ).rejects.toThrowError(TRPCError);

    expect(mockSetSystemConfig).toHaveBeenCalledTimes(0);
    expect(mockAuditLogs).toHaveLength(0);
  });

  it("잘못된 유튜브 주소는 BAD_REQUEST 에러가 발생하며 저장이 0회 호출된다", async () => {
    const caller = homeVideoRouter.createCaller(superAdminCtx);

    await expect(
      caller.save({ youtubeUrl: "https://vimeo.com/123456789" }),
    ).rejects.toThrowError(TRPCError);

    expect(mockSetSystemConfig).toHaveBeenCalledTimes(0);
    expect(mockAuditLogs).toHaveLength(0);
  });

  it("reset 호출 시 기본값(DEFAULT_HOME_VIDEO_URL)으로 복구 저장된다", async () => {
    mockConfigStore.set(HOME_VIDEO_CONFIG_KEY, {
      key: HOME_VIDEO_CONFIG_KEY,
      valueJson: { youtubeUrl: "https://www.youtube.com/watch?v=custom_12345" },
    });

    const caller = homeVideoRouter.createCaller(superAdminCtx);
    const res = await caller.reset();

    expect(res.success).toBe(true);
    expect(res.youtubeUrl).toBe(DEFAULT_HOME_VIDEO_URL);

    expect(mockSetSystemConfig).toHaveBeenCalledTimes(1);
    expect(mockSetSystemConfig).toHaveBeenCalledWith({
      key: HOME_VIDEO_CONFIG_KEY,
      valueJson: { youtubeUrl: DEFAULT_HOME_VIDEO_URL },
      isSecret: 0,
      updatedBy: "super-admin-open-id",
    });

    expect(mockAuditLogs).toHaveLength(1);
    expect(mockAuditLogs[0].beforeJson).toEqual({
      youtubeUrl: "https://www.youtube.com/watch?v=custom_12345",
    });
    expect(mockAuditLogs[0].afterJson).toEqual({
      youtubeUrl: DEFAULT_HOME_VIDEO_URL,
    });
  });

  it("get 호출 시 현재 저장값과 기본값을 반환한다", async () => {
    const caller = homeVideoRouter.createCaller(superAdminCtx);
    const emptyRes = await caller.get();
    expect(emptyRes.currentUrl).toBeNull();
    expect(emptyRes.defaultUrl).toBe(DEFAULT_HOME_VIDEO_URL);

    mockConfigStore.set(HOME_VIDEO_CONFIG_KEY, {
      key: HOME_VIDEO_CONFIG_KEY,
      valueJson: { youtubeUrl: "https://www.youtube.com/watch?v=custom_12345" },
    });

    const populatedRes = await caller.get();
    expect(populatedRes.currentUrl).toBe("https://www.youtube.com/watch?v=custom_12345");
  });
});
