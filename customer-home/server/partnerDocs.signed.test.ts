import { describe, it, expect, vi, beforeEach } from "vitest";

const mockS3Send = vi.fn().mockResolvedValue({});
vi.mock("@aws-sdk/client-s3", () => ({
  S3Client: class {
    send = mockS3Send;
  },
  PutObjectCommand: class {},
  GetObjectCommand: class {},
  DeleteObjectCommand: class {},
  ListObjectsV2Command: class {},
}));

const mockCaptureServerError = vi.fn();
vi.mock("./_core/monitoring.js", () => ({
  captureServerError: (...args: any[]) => mockCaptureServerError(...args),
}));

vi.mock("./db/featureFlags.js", () => ({
  listFeatureFlags: vi.fn().mockResolvedValue([
    { key: "partner_doc_upload", isEnabled: true, targetScope: "ALL" },
  ]),
  listFeatureFlagsWithState: vi.fn().mockResolvedValue({
    flags: [{ key: "partner_doc_upload", isEnabled: true, targetScope: "ALL" }],
    state: "fresh",
  }),
}));

vi.mock("./db/rateGuard.js", () => ({
  checkRateGuardLimit: vi.fn().mockResolvedValue({ allowed: true }),
}));

vi.mock("./rateLimit.js", () => ({
  assertRateLimit: vi.fn().mockResolvedValue(undefined),
}));

const mockVerifyToken = vi.fn();
vi.mock("./db/partnerPortal.js", () => ({
  verifyPartnerPortalToken: (token: string) => mockVerifyToken(token),
  generatePartnerPortalToken: vi.fn(),
  recordPortalToken: vi.fn(),
  resolvePartnerBranchId: vi.fn(),
  getPartnerPortalSummary: vi.fn(),
  getPartnerPortalInbox: vi.fn(),
  referralCodeOwner: vi.fn(),
}));

const mockSavePartnerDoc = vi.fn();
const mockGetPartnerDocs = vi.fn();
vi.mock("./db/partnerDocs.js", () => ({
  savePartnerDoc: (...args: any[]) => mockSavePartnerDoc(...args),
  getPartnerDocs: (...args: any[]) => mockGetPartnerDocs(...args),
}));

const mockPrivatePut = vi.fn().mockResolvedValue({ key: "partner-docs/p1/id_card.png" });
const mockPrivateSignedUrl = vi.fn().mockResolvedValue("https://signed.r2.test/doc.jpg");
vi.mock("./storagePrivate.js", () => ({
  privatePut: (...args: any[]) => mockPrivatePut(...args),
  privateSignedUrl: (...args: any[]) => mockPrivateSignedUrl(...args),
}));

describe("PL-A10 Unit Tests (partnerDocs.signed.test.ts)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("Item 1: 공개 URL 0 (storage.ts)", () => {
    it("R2_PUBLIC_URL 설정 상태에서 partner-docs 는 url 이 빈 문자열, products 는 공개 URL", async () => {
      process.env.R2_ACCOUNT_ID = "acc-123";
      process.env.R2_ACCESS_KEY_ID = "key-123";
      process.env.R2_SECRET_ACCESS_KEY = "sec-123";
      process.env.R2_PUBLIC_URL = "https://r2-pub.test.domain";
      vi.resetModules();
      const storage = await import("./storage.js");

      const putRes = await storage.storagePut("partner-docs/p1/id.jpg", "content");
      expect(putRes.key.startsWith("partner-docs/p1/id")).toBe(true);
      expect(putRes.url).toBe("");

      const putSlashRes = await storage.storagePut("/partner-docs/p1/id.jpg", "content");
      expect(putSlashRes.key.startsWith("partner-docs/p1/id")).toBe(true);
      expect(putSlashRes.url).toBe("");

      const getRes = await storage.storageGet("partner-docs/p1/id.jpg");
      expect(getRes.url).toBe("");

      const getSlashRes = await storage.storageGet("/partner-docs/p1/id.jpg");
      expect(getSlashRes.url).toBe("");

      const prodPut = await storage.storagePut("products/purifier.jpg", "content");
      expect(prodPut.url).toBe(`https://r2-pub.test.domain/${prodPut.key}`);

      const prodGet = await storage.storageGet("products/purifier.jpg");
      expect(prodGet.url).toBe("https://r2-pub.test.domain/products/purifier.jpg");
    });

    it("R2 미설정 개발 환경에서 partner-docs 는 url 이 빈 문자열, 다른 키는 /assets/", async () => {
      delete process.env.R2_ACCOUNT_ID;
      delete process.env.R2_ACCESS_KEY_ID;
      delete process.env.R2_SECRET_ACCESS_KEY;
      delete process.env.R2_PUBLIC_URL;
      vi.resetModules();
      const storage = await import("./storage.js");

      const putRes = await storage.storagePut("partner-docs/p1/id.jpg", "content");
      expect(putRes.url).toBe("");

      const getRes = await storage.storageGet("partner-docs/p1/id.jpg");
      expect(getRes.url).toBe("");

      const otherPut = await storage.storagePut("products/test.jpg", "content");
      expect(otherPut.url.startsWith("/assets/")).toBe(true);

      const otherGet = await storage.storageGet("products/test.jpg");
      expect(otherGet.url).toBe("/assets/products/test.jpg");
    });
  });

  describe("Item 2: 업로드 저장·응답 (partnerPortal.ts)", () => {
    it("uploadDoc 응답에 URL이 노출되지 않고 저장 문서에 fileKey와 빈 fileUrl이 기록된다", async () => {
      mockVerifyToken.mockResolvedValue({ partnerId: "p1", branchId: "b1", code: "C1", exp: 9999999999 });
      mockSavePartnerDoc.mockResolvedValue("doc-123");

      const { partnerPortalRouter } = await import("./routers/partnerPortal.js");
      const caller = partnerPortalRouter.createCaller({
        req: { headers: {}, ip: "127.0.0.1", socket: { remoteAddress: "127.0.0.1" } } as any,
        res: {} as any,
        user: null,
      });

      const res = await caller.uploadDoc({
        token: "dummy-token",
        docType: "id_card",
        fileName: "id_card.png",
        base64: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
        mimeType: "image/png",
        fileUrl: "https://evil.com/attacker-url",
      } as any);

      const resStr = JSON.stringify(res);
      expect(resStr.includes("http")).toBe(false);
      expect(resStr.includes("/api/storage")).toBe(false);
      expect(resStr.includes("/assets/")).toBe(false);
      expect((res as any).fileUrl).toBeUndefined();
      expect(res).toEqual({ docId: "doc-123", success: true, fileName: "id_card.png" });

      expect(mockSavePartnerDoc).toHaveBeenCalledTimes(1);
      const savedArg = mockSavePartnerDoc.mock.calls[0][0];
      expect(savedArg.partnerId).toBe("p1");
      expect(savedArg.docType).toBe("id_card");
      expect(savedArg.fileName).toBe("id_card.png");
      expect(savedArg.fileUrl).toBe("");
      expect(savedArg.fileKey).toMatch(/^partner-docs\/p1\//);
    });
  });

  describe("Item 3: 서명 열람 (partnerDocSign.ts & docs query)", () => {
    it("fileKey 문서는 300초 서명 URL 발급, 레거시는 viewUrl: null 및 fileUrl 키 미노출", async () => {
      const { signPartnerDocs } = await import("./db/partnerDocSign.js");
      const mockSigner = vi.fn().mockResolvedValue("https://signed.r2.test/doc.jpg");

      const docs = [
        {
          id: "d1",
          partnerId: "p1",
          docType: "id_card" as const,
          fileName: "id.jpg",
          fileUrl: "https://old.url/leak",
          fileKey: "partner-docs/p1/id.jpg",
          uploadedAt: new Date(),
          retentionExpiresAt: new Date(),
          verified: false,
          status: "submitted" as const,
        },
        {
          id: "d2",
          partnerId: "p1",
          docType: "bank_book" as const,
          fileName: "bank.jpg",
          fileUrl: "https://old.url/leak2",
          uploadedAt: new Date(),
          retentionExpiresAt: new Date(),
          verified: false,
          status: "submitted" as const,
        },
      ];

      const signed = await signPartnerDocs(docs, "p1", mockSigner);
      expect(mockSigner).toHaveBeenCalledTimes(1);
      expect(mockSigner).toHaveBeenCalledWith("partner-docs/p1/id.jpg", 300);

      expect(signed[0].viewUrl).toBe("https://signed.r2.test/doc.jpg");
      expect("fileUrl" in signed[0]).toBe(false);

      expect(signed[1].viewUrl).toBeNull();
      expect("fileUrl" in signed[1]).toBe(false);
    });

    it("소유 불일치 키 및 접두사 유사 공격(p1x)은 viewUrl null (서명 0회)", async () => {
      const { signPartnerDocs } = await import("./db/partnerDocSign.js");
      const mockSigner = vi.fn().mockResolvedValue("https://signed.r2.test/attack.jpg");

      const attackDocs = [
        {
          id: "d1",
          partnerId: "p2",
          docType: "id_card" as const,
          fileName: "id.jpg",
          fileUrl: "",
          fileKey: "partner-docs/p2/id.jpg",
          uploadedAt: new Date(),
          retentionExpiresAt: new Date(),
          verified: false,
          status: "submitted" as const,
        },
        {
          id: "d2",
          partnerId: "p1",
          docType: "id_card" as const,
          fileName: "id.jpg",
          fileUrl: "",
          fileKey: "partner-docs/p1x/id.jpg",
          uploadedAt: new Date(),
          retentionExpiresAt: new Date(),
          verified: false,
          status: "submitted" as const,
        },
      ];

      const signed = await signPartnerDocs(attackDocs, "p1", mockSigner);
      expect(mockSigner).toHaveBeenCalledTimes(0);
      expect(signed[0].viewUrl).toBeNull();
      expect(signed[1].viewUrl).toBeNull();
    });

    it("서명 함수 reject 1건 시 해당 문서만 null, 나머지는 서명 정상, captureServerError 1회", async () => {
      const { signPartnerDocs } = await import("./db/partnerDocSign.js");
      const mockSigner = vi.fn().mockImplementation(async (key: string) => {
        if (key.includes("fail")) throw new Error("Sign fail");
        return `https://signed.r2.test/${key}`;
      });

      const docs = [
        {
          id: "d1",
          partnerId: "p1",
          docType: "id_card" as const,
          fileName: "fail.jpg",
          fileUrl: "",
          fileKey: "partner-docs/p1/fail.jpg",
          uploadedAt: new Date(),
          retentionExpiresAt: new Date(),
          verified: false,
          status: "submitted" as const,
        },
        {
          id: "d2",
          partnerId: "p1",
          docType: "bank_book" as const,
          fileName: "ok.jpg",
          fileUrl: "",
          fileKey: "partner-docs/p1/ok.jpg",
          uploadedAt: new Date(),
          retentionExpiresAt: new Date(),
          verified: false,
          status: "submitted" as const,
        },
      ];

      const signed = await signPartnerDocs(docs, "p1", mockSigner);
      expect(signed[0].viewUrl).toBeNull();
      expect(signed[1].viewUrl).toBe("https://signed.r2.test/partner-docs/p1/ok.jpg");
      expect(mockCaptureServerError).toHaveBeenCalledTimes(1);
    });

    it("router docs query: getPartnerDocs를 호출하고 서명된 결과를 반환한다", async () => {
      mockVerifyToken.mockResolvedValue({ partnerId: "p1", branchId: "b1", code: "C1", exp: 9999999999 });
      mockGetPartnerDocs.mockResolvedValue([
        {
          id: "d1",
          partnerId: "p1",
          docType: "id_card" as const,
          fileName: "id.jpg",
          fileUrl: "https://old.url/leak",
          fileKey: "partner-docs/p1/id.jpg",
          uploadedAt: new Date(),
          retentionExpiresAt: new Date(),
          verified: false,
          status: "submitted" as const,
        },
      ]);

      const { partnerPortalRouter } = await import("./routers/partnerPortal.js");
      const caller = partnerPortalRouter.createCaller({
        req: { headers: {}, ip: "127.0.0.1", socket: { remoteAddress: "127.0.0.1" } } as any,
        res: {} as any,
        user: null,
      });

      const res = await caller.docs({ token: "valid-token-p1" });
      expect(mockGetPartnerDocs).toHaveBeenCalledTimes(1);
      expect(mockGetPartnerDocs).toHaveBeenCalledWith("p1");
      expect(res[0].id).toBe("d1");
      expect("fileUrl" in res[0]).toBe(false);
      expect(res[0].viewUrl).toBeDefined();
    });
  });
});
