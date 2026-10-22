import { describe, it, expect, vi, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";
import { partnerPortalRouter } from "./routers/partnerPortal.js";
import * as featureFlagsDb from "./db/featureFlags.js";

const mockStoragePut = vi.fn();
const mockSavePartnerDoc = vi.fn();
const mockGetPartnerDocs = vi.fn();

vi.mock("./storage.js", () => ({
  storagePut: (...args: any[]) => mockStoragePut(...args),
  storageDelete: vi.fn(async () => true),
  storageGetObject: vi.fn(async () => null),
}));

vi.mock("./db/partnerDocs.js", () => ({
  savePartnerDoc: (...args: any[]) => mockSavePartnerDoc(...args),
  getPartnerDocs: (...args: any[]) => mockGetPartnerDocs(...args),
}));

function makeFlags(partnerDocEnabled: boolean) {
  return [
    {
      key: "emergency_killswitch",
      name: "비상 셧다운",
      description: "",
      category: "SYSTEM" as const,
      isEnabled: false,
      disabledMessage: "",
      targetScope: "ALL" as const,
      updatedBy: "system",
      updatedAt: new Date(),
    },
    {
      key: "partner_doc_upload",
      name: "파트너 서류 업로드",
      description: "",
      category: "PARTNERS" as const,
      isEnabled: partnerDocEnabled,
      disabledMessage: "서류 제출 기능은 아직 준비 중입니다.",
      targetScope: "ADMIN_ONLY" as const,
      updatedBy: "system",
      updatedAt: new Date(),
    },
  ];
}

describe("partnerDocLock - partner_doc_upload switch & fail-closed guard", () => {
  const sampleUploadInput = {
    token: ["test", "portal", "token"].join("."),
    docType: "id_card" as const,
    fileName: "id_card.png",
    base64: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
    mimeType: "image/png" as const,
  };

  const createCaller = () =>
    partnerPortalRouter.createCaller({
      req: {
        headers: {},
        ip: "127.0.0.1",
        socket: { remoteAddress: "127.0.0.1" },
      } as any,
      res: {} as any,
      user: null,
    });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("(a) partner_doc_upload 꺼짐이면 uploadDoc·docs 가 FORBIDDEN 이고 부수효과 0회", async () => {
    vi.spyOn(featureFlagsDb, "listFeatureFlags").mockResolvedValue(makeFlags(false));
    vi.spyOn(featureFlagsDb, "listFeatureFlagsWithState").mockResolvedValue({ flags: makeFlags(false), state: "fresh" });
    const caller = createCaller();

    // uploadDoc 차단
    await expect(caller.uploadDoc(sampleUploadInput)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });

    // docs 조회 차단
    await expect(caller.docs({ token: ["test", "portal", "token"].join(".") })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });

    // 부수효과 0회 단언
    expect(mockStoragePut).toHaveBeenCalledTimes(0);
    expect(mockSavePartnerDoc).toHaveBeenCalledTimes(0);
    expect(mockGetPartnerDocs).toHaveBeenCalledTimes(0);
  });

  it("(b) 캐시 없음 + 플래그 조회 실패(listFeatureFlags throw) 시 FORBIDDEN (Fail-Closed)", async () => {
    vi.spyOn(featureFlagsDb, "listFeatureFlags").mockRejectedValue(
      new Error("Firestore lookup network timeout")
    );
    vi.spyOn(featureFlagsDb, "listFeatureFlagsWithState").mockRejectedValue(
      new Error("Firestore lookup network timeout")
    );
    const caller = createCaller();

    await expect(caller.uploadDoc(sampleUploadInput)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });

    await expect(caller.docs({ token: ["test", "portal", "token"].join(".") })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });

    // 부수효과 0회 단언
    expect(mockStoragePut).toHaveBeenCalledTimes(0);
    expect(mockSavePartnerDoc).toHaveBeenCalledTimes(0);
    expect(mockGetPartnerDocs).toHaveBeenCalledTimes(0);
  });

  it("(c) 켜짐이면 기존 흐름으로 진입(토큰 검증까지 도달)", async () => {
    vi.spyOn(featureFlagsDb, "listFeatureFlags").mockResolvedValue(makeFlags(true));
    vi.spyOn(featureFlagsDb, "listFeatureFlagsWithState").mockResolvedValue({ flags: makeFlags(true), state: "fresh" });
    const caller = createCaller();

    // 유효하지 않은 토큰 전달 시 flagGuard 통과 후 verifyPartnerPortalToken 에서 UNAUTHORIZED 발생
    await expect(
      caller.uploadDoc({ ...sampleUploadInput, token: ["invalid", "dummy", "token"].join(".") })
    ).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });

    await expect(
      caller.docs({ token: ["invalid", "dummy", "token"].join(".") })
    ).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });

    // 실패 흐름이므로 업로드/저장 부수효과는 여전히 0회
    expect(mockStoragePut).toHaveBeenCalledTimes(0);
    expect(mockSavePartnerDoc).toHaveBeenCalledTimes(0);
  });
});
