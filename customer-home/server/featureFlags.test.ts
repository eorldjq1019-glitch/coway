import { describe, it, expect, vi, beforeEach } from "vitest";
import { featureFlagsRouter } from "./routers/featureFlagsRouter.js";
import * as featureFlagsDb from "./db/featureFlags.js";
import * as adminDb from "./db/admin.js";
import { firestore } from "./_core/firestore.js";

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn(),
  },
}));

const mockFlags: featureFlagsDb.FeatureFlag[] = [
  {
    key: "online_quote",
    name: "온라인 견적",
    description: "견적서 산출",
    category: "COMMERCE",
    isEnabled: true,
    disabledMessage: "온라인 견적 점검 중",
    targetScope: "CLIENT_ONLY",
    updatedBy: "system",
    updatedAt: new Date(),
  },
  {
    key: "ai_callcenter",
    name: "AI 콜센터",
    description: "AI 보이스 콜센터",
    category: "AI_CTI",
    isEnabled: true,
    disabledMessage: "AI 콜센터 점검 중",
    targetScope: "ADMIN_ONLY",
    updatedBy: "system",
    updatedAt: new Date(),
  },
  {
    key: "emergency_killswitch",
    name: "전사 비상 셧다운",
    description: "외부 유입 차단",
    category: "SYSTEM",
    isEnabled: false,
    disabledMessage: "전사 긴급 점검",
    targetScope: "ALL",
    updatedBy: "system",
    updatedAt: new Date(),
  },
];

describe("Feature Flags & Developer Kill-Switch Guard", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("기본 상태에서는 모든 일반 기능이 정상 활성화(true)되어야 한다", async () => {
    vi.spyOn(featureFlagsDb, "listFeatureFlags").mockResolvedValue(mockFlags);
    const caller = featureFlagsRouter.createCaller({} as any);
    const res = await caller.publicFlags();

    expect(res.isEmergency).toBe(false);
    expect(res.flags.find((f) => f.key === "showroom_3d")).toBeUndefined();
    expect(res.flags.find((f) => f.key === "online_quote")?.isEnabled).toBe(true);
    expect(res.flags.find((f) => f.key === "ai_callcenter")?.isEnabled).toBe(true);
  });

  it("개발자가 특정 기능을 OFF로 토글하면 해당 기능만 비활성화(false)되어야 한다", async () => {
    const updatedFlags = mockFlags.map((f) =>
      f.key === "ai_callcenter" ? { ...f, isEnabled: false } : f
    );
    vi.spyOn(featureFlagsDb, "listFeatureFlags").mockResolvedValue(updatedFlags);

    const caller = featureFlagsRouter.createCaller({} as any);
    const res = await caller.publicFlags();

    expect(res.flags.find((f) => f.key === "ai_callcenter")?.isEnabled).toBe(false);
    expect(res.flags.find((f) => f.key === "showroom_3d")).toBeUndefined();
  });

  it("🚨 비상 셧다운 킬스위치 발동 시 모든 서비스가 일괄 차단(false)되어야 한다", async () => {
    const emergencyFlags = mockFlags.map((f) =>
      f.key === "emergency_killswitch" ? { ...f, isEnabled: true } : f
    );
    vi.spyOn(featureFlagsDb, "listFeatureFlags").mockResolvedValue(emergencyFlags);

    const caller = featureFlagsRouter.createCaller({} as any);
    const res = await caller.publicFlags();

    expect(res.isEmergency).toBe(true);
    expect(res.flags.find((f) => f.key === "showroom_3d")).toBeUndefined();
    expect(res.flags.find((f) => f.key === "online_quote")?.isEnabled).toBe(true);
    expect(res.flags.find((f) => f.key === "ai_callcenter")?.isEnabled).toBe(false);
    expect(res.flags.find((f) => f.key === "emergency_killswitch")?.isEnabled).toBe(true);
  });

  it("쓰기 실패 시 에러가 반환되고 감사로그가 기록되지 않아야 한다", async () => {
    const setMock = vi.fn().mockRejectedValue(new Error("Firestore write error: quota exceeded"));
    vi.spyOn(firestore, "collection").mockReturnValue({
      doc: vi.fn().mockReturnValue({
        set: setMock,
      }),
    } as any);

    const auditSpy = vi.spyOn(adminDb, "createAuditLog");

    const caller = featureFlagsRouter.createCaller({
      user: { openId: "super-1", role: "super_admin", email: "admin@coway.test" },
    } as any);

    await expect(
      caller.toggle({ key: "online_quote", isEnabled: false })
    ).rejects.toThrow("Firestore write error: quota exceeded");

    expect(auditSpy).not.toHaveBeenCalled();
  });

  it("읽기 폴백: Firestore 일시 조회 실패 시에도 캐시를 반환하여 서비스가 중단되지 않아야 한다", async () => {
    vi.spyOn(firestore, "collection").mockReturnValue({
      get: vi.fn().mockRejectedValue(new Error("Firestore read timeout")),
    } as any);

    const flags = await featureFlagsDb.listFeatureFlags();
    expect(Array.isArray(flags)).toBe(true);
    expect(flags.length).toBeGreaterThan(0);

    const caller = featureFlagsRouter.createCaller({} as any);
    const res = await caller.publicFlags();
    expect(res).toHaveProperty("isEmergency");
    expect(res).toHaveProperty("flags");
  });

  it("publicFlags 응답에 savingMode 가 없다", async () => {
    const caller = featureFlagsRouter.createCaller({} as any);
    const res = await caller.publicFlags();
    expect(res).not.toHaveProperty("savingMode");
    expect(Object.keys(res).sort()).toEqual(["flags", "isEmergency"]);
  });
});
