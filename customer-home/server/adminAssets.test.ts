import { describe, it, expect, vi, beforeEach } from "vitest";
import { adminAssetsRouter } from "./routers/adminAssets.js";
import type { MediaAsset } from "./db/catalogTypes.js";

const mockGenerateImage = vi.fn();
const mockStoragePut = vi.fn();
const mockStorageGetSignedUrl = vi.fn();
const mockFindMediaAssetByHash = vi.fn();
const mockCreateMediaAsset = vi.fn();
const mockCreateAuditLog = vi.fn();

vi.mock("./_core/imageGeneration.js", () => ({
  generateImage: (args: any) => mockGenerateImage(args),
}));

vi.mock("./storage.js", () => ({
  storagePut: (key: string, data: any, mime: string) => mockStoragePut(key, data, mime),
  storageGetSignedUrl: (key: string) => mockStorageGetSignedUrl(key),
}));

vi.mock("./db/aiJobClaim.js", () => ({
  claimAiJob: vi.fn(async () => ({ claimed: true, owner: "test-owner" })),
  finishAiJob: vi.fn(async () => {}),
  failAiJob: vi.fn(async () => {}),
}));

vi.mock("./db.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./db.js")>();
  return {
    ...actual,
    findMediaAssetByHash: (hash: string) => mockFindMediaAssetByHash(hash),
    createMediaAsset: (input: any) => mockCreateMediaAsset(input),
    createAuditLog: (log: any) => mockCreateAuditLog(log),
    listMediaAssets: vi.fn(async () => []),
  };
});

describe("adminAssetsRouter AI background removal caching (COST1)", () => {
  const adminCtx: any = {
    user: {
      id: "admin-1",
      openId: "admin-1",
      role: "manager",
      name: "관리자",
      email: "admin@coway.test",
    },
  };

  const samplePngBuffer = Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  ]);
  const sampleBase64 = samplePngBuffer.toString("base64");

  beforeEach(() => {
    vi.clearAllMocks();
    mockStoragePut.mockImplementation(async (key: string) => ({
      key,
      url: `https://storage.mock/${key}`,
    }));
    mockStorageGetSignedUrl.mockResolvedValue("https://storage.mock/signed-source-url");
    mockCreateMediaAsset.mockImplementation(async (input: any) => ({
      id: "asset-id-123",
      ...input,
      createdAt: new Date(),
    }));
    mockCreateAuditLog.mockResolvedValue({});
  });

  it("1. 동일 해시의 배경 제거 자산이 이미 존재하면 generateImage를 호출하지 않고 캐시를 재사용한다", async () => {
    const cachedAsset: MediaAsset = {
      id: "cached-asset-456",
      assetType: "product",
      entityId: "prod-100",
      fileKey: "admin-assets/processed/prod-100/sample-no-bg.png",
      url: "https://storage.mock/cached-no-bg.png",
      fileName: "sample-no-bg.png",
      mimeType: "image/png",
      byteSize: 1024,
      createdBy: "admin-prev",
      createdAt: new Date("2026-09-01T00:00:00Z"),
      sourceHash: "some-hash",
    };
    mockFindMediaAssetByHash.mockResolvedValueOnce(cachedAsset);

    const caller = adminAssetsRouter.createCaller(adminCtx);
    const result = await caller.upload({
      assetType: "product",
      entityId: "prod-100",
      fileName: "sample.png",
      mimeType: "image/png",
      byteSize: samplePngBuffer.byteLength,
      base64: sampleBase64,
      removeBackground: true,
    });

    expect(mockFindMediaAssetByHash).toHaveBeenCalledTimes(1);
    expect(mockGenerateImage).not.toHaveBeenCalled();
    expect(result.original).toBeDefined();
    expect(result.processed).toEqual({
      ...cachedAsset,
      reusedCache: true,
    });
  });

  it("2. 신규 해시인 경우 generateImage를 호출하고 sourceHash를 포함하여 저장한다", async () => {
    mockFindMediaAssetByHash.mockResolvedValueOnce(null);
    mockGenerateImage.mockResolvedValueOnce({
      url: "https://ai.service/output.png",
    });

    const aiOutputBuffer = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
      0x00, 0x00, 0x00, 0x01,
    ]);

    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      arrayBuffer: async () => aiOutputBuffer.buffer.slice(
        aiOutputBuffer.byteOffset,
        aiOutputBuffer.byteOffset + aiOutputBuffer.byteLength
      ),
    });
    vi.stubGlobal("fetch", mockFetch);

    const caller = adminAssetsRouter.createCaller(adminCtx);
    const result = await caller.upload({
      assetType: "product",
      entityId: "prod-200",
      fileName: "sample.png",
      mimeType: "image/png",
      byteSize: samplePngBuffer.byteLength,
      base64: sampleBase64,
      removeBackground: true,
    });

    expect(mockFindMediaAssetByHash).toHaveBeenCalledTimes(1);
    expect(mockGenerateImage).toHaveBeenCalledTimes(1);

    const processedCalls = mockCreateMediaAsset.mock.calls.filter(
      (call: any[]) => call[0].sourceHash !== undefined
    );
    expect(processedCalls.length).toBe(1);
    expect(processedCalls[0][0].sourceHash).toHaveLength(64);
    expect(result.processed).toBeDefined();

    vi.unstubAllGlobals();
  });

  it("3. store 업로드 → 경로 admin-assets/store/<entityId>/…, removeBackground true 여도 배경 제거 호출 0회", async () => {
    const caller = adminAssetsRouter.createCaller(adminCtx);
    const result = await caller.upload({
      assetType: "store",
      entityId: "banner-100",
      fileName: "banner.png",
      mimeType: "image/png",
      byteSize: samplePngBuffer.byteLength,
      base64: sampleBase64,
      removeBackground: true,
    });

    expect(mockStoragePut).toHaveBeenCalledTimes(1);
    expect(mockStoragePut).toHaveBeenCalledWith(
      expect.stringMatching(/^admin-assets\/store\/banner-100\/banner\.png$/),
      expect.any(Buffer),
      "image/png"
    );
    expect(mockGenerateImage).not.toHaveBeenCalled();
    expect(mockFindMediaAssetByHash).not.toHaveBeenCalled();
    expect(result.original).toBeDefined();
    expect(result.processed).toBeNull();
  });
});
