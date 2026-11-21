import { describe, it, expect, vi, beforeEach } from "vitest";
import { featureFlagsRouter } from "./routers/featureFlagsRouter.js";
import * as featureFlagsDb from "./db/featureFlags.js";
import * as adminDb from "./db/admin.js";

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn(),
  },
}));

const FLAGS: featureFlagsDb.FeatureFlag[] = [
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
    isEnabled: false,
    disabledMessage: "AI 콜센터 점검 중",
    targetScope: "ADMIN_ONLY",
    updatedBy: "system",
    updatedAt: new Date(),
  },
  {
    key: "rrn_collection",
    name: "주민번호 수집",
    description: "주민번호 수집 기능",
    category: "SYSTEM",
    isEnabled: false,
    disabledMessage: "주민번호 수집 점검 중",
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

const flagOf = (key: string): featureFlagsDb.FeatureFlag => {
  const found = FLAGS.find((f) => f.key === key);
  if (!found) throw new Error(`시험 픽스처에 없는 키: ${key}`);
  return found;
};

describe("FLAGBULK1 featureFlags.setMany", () => {
  let setSpy: ReturnType<typeof vi.spyOn>;
  let auditSpy: ReturnType<typeof vi.spyOn>;

  const superCaller = () =>
    featureFlagsRouter.createCaller({
      user: { openId: "super-1", role: "super_admin", email: "admin@coway.test" },
    } as any);

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(featureFlagsDb, "listFeatureFlags").mockResolvedValue(FLAGS);
    setSpy = vi
      .spyOn(featureFlagsDb, "setFeatureFlag")
      .mockImplementation(async (key, isEnabled) => ({
        ...flagOf(key),
        isEnabled,
      }));
    auditSpy = vi.spyOn(adminDb, "createAuditLog").mockResolvedValue(undefined as any);
  });

  it("setMany 는 상태가 다른 키만 바꾸고 키마다 감사 로그를 남긴다", async () => {
    const res = await superCaller().setMany({
      keys: ["online_quote", "ai_callcenter", "rrn_collection"],
      isEnabled: true,
    });
    expect(res.changed).toEqual(["ai_callcenter", "rrn_collection"]);
    expect(res.unchanged).toEqual(["online_quote"]);
    expect(setSpy).toHaveBeenCalledTimes(2);
    expect(setSpy).toHaveBeenNthCalledWith(1, "ai_callcenter", true, "admin@coway.test");
    expect(setSpy).toHaveBeenNthCalledWith(2, "rrn_collection", true, "admin@coway.test");
    expect(auditSpy).toHaveBeenCalledTimes(2);
    expect(auditSpy).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        action: "feature_flag.enable",
        entityType: "system_feature_flag",
        entityId: "ai_callcenter",
        afterJson: { key: "ai_callcenter", isEnabled: true, bulk: true },
      })
    );
    expect(auditSpy).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        action: "feature_flag.enable",
        entityType: "system_feature_flag",
        entityId: "rrn_collection",
        afterJson: { key: "rrn_collection", isEnabled: true, bulk: true },
      })
    );
  });

  it("setMany 끄기는 feature_flag.disable 로 기록한다", async () => {
    await superCaller().setMany({ keys: ["online_quote"], isEnabled: false });
    expect(setSpy).toHaveBeenCalledTimes(1);
    expect(auditSpy).toHaveBeenCalledTimes(1);
    expect(auditSpy).toHaveBeenCalledWith(
      expect.objectContaining({ action: "feature_flag.disable" })
    );
  });

  it("없는 키가 하나라도 있으면 아무것도 쓰지 않고 거부한다", async () => {
    await expect(
      superCaller().setMany({ keys: ["ai_callcenter", "no_such_key"], isEnabled: true })
    ).rejects.toThrow(/no_such_key/);
    expect(setSpy).not.toHaveBeenCalled();
    expect(auditSpy).not.toHaveBeenCalled();
  });

  it("비상 스위치는 묶음 변경에서 거부한다", async () => {
    await expect(
      superCaller().setMany({ keys: ["ai_callcenter", "emergency_killswitch"], isEnabled: true })
    ).rejects.toThrow();
    expect(setSpy).not.toHaveBeenCalled();
    expect(auditSpy).not.toHaveBeenCalled();
  });

  it("중복 키는 한 번만 바꾼다", async () => {
    await superCaller().setMany({ keys: ["ai_callcenter", "ai_callcenter"], isEnabled: true });
    expect(setSpy).toHaveBeenCalledTimes(1);
    expect(auditSpy).toHaveBeenCalledTimes(1);
  });

  it("중간에 저장이 실패하면 바뀐 키와 실패 키를 알려 준다", async () => {
    setSpy
      .mockImplementationOnce(async (key, isEnabled) => ({
        ...flagOf(key),
        isEnabled,
      }))
      .mockRejectedValueOnce(new Error("quota exceeded"));

    await expect(
      superCaller().setMany({ keys: ["ai_callcenter", "rrn_collection"], isEnabled: true })
    ).rejects.toThrow(/ai_callcenter[\s\S]*rrn_collection[\s\S]*quota exceeded/);
    expect(auditSpy).toHaveBeenCalledTimes(1);
  });

  it("super_admin 이 아니면 거부한다", async () => {
    const caller = featureFlagsRouter.createCaller({
      user: { openId: "p-1", role: "president", email: "p@coway.test" },
    } as any);
    await expect(
      caller.setMany({ keys: ["ai_callcenter"], isEnabled: true })
    ).rejects.toThrow();
    expect(setSpy).not.toHaveBeenCalled();
    expect(auditSpy).not.toHaveBeenCalled();
  });

  it("감사 기록이 실패하면 이미 바뀐 키를 바뀐 것에 넣어 알려 주고 멈춘다", async () => {
    auditSpy.mockRejectedValueOnce(new Error("audit down"));
    await expect(
      superCaller().setMany({ keys: ["ai_callcenter", "rrn_collection"], isEnabled: true })
    ).rejects.toThrow("일부만 바뀌었습니다(바뀐 것: ai_callcenter). 감사 기록 실패: ai_callcenter — audit down");
    expect(setSpy).toHaveBeenCalledTimes(1);
    expect(auditSpy).toHaveBeenCalledTimes(1);
  });

  it("빈 배열은 입력 검증에서 거부한다", async () => {
    await expect(superCaller().setMany({ keys: [], isEnabled: true })).rejects.toThrow();
    expect(setSpy).not.toHaveBeenCalled();
  });
});
