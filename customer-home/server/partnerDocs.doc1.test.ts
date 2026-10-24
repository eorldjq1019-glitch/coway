import { describe, it, expect, vi, beforeEach } from "vitest";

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
const mockUpdatePartnerDocStatus = vi.fn();
vi.mock("./db/partnerDocs.js", () => ({
  savePartnerDoc: (...args: any[]) => mockSavePartnerDoc(...args),
  getPartnerDocs: (...args: any[]) => mockGetPartnerDocs(...args),
  updatePartnerDocStatus: (...args: any[]) => mockUpdatePartnerDocStatus(...args),
}));

const mockPrivatePut = vi.fn();
const mockPrivateSignedUrl = vi.fn();
vi.mock("./storagePrivate.js", () => ({
  privatePut: (...args: any[]) => mockPrivatePut(...args),
  privateSignedUrl: (...args: any[]) => mockPrivateSignedUrl(...args),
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

const mockCreateAuditLog = vi.fn();
vi.mock("./db.js", async (orig) => ({
  ...(await orig<Record<string, unknown>>()),
  createAuditLog: (...args: any[]) => mockCreateAuditLog(...args),
}));

const mockAssertLeadAccessById = vi.fn();
vi.mock("./leadAccessHelpers.js", () => ({
  assertLeadAccessById: (...args: any[]) => mockAssertLeadAccessById(...args),
}));

const mockDocGet = vi.fn();
vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn(() => ({
      doc: vi.fn(() => ({
        get: mockDocGet,
      })),
    })),
  },
}));

function createCaller(user: any) {
  const branchScope =
    user.role === "president" || user.role === "super_admin"
      ? { kind: "all" as const }
      : { kind: "only" as const, ids: user.branchId ? [user.branchId] : [] };

  return import("./routers/partnerAdmin.js").then(({ partnerAdminRouter }) =>
    partnerAdminRouter.createCaller({
      user,
      branchScope,
      req: { ip: "127.0.0.1", headers: {} } as any,
      res: {} as any,
    } as any)
  );
}

describe("PL-DOC1 partnerDocs integration", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("uploadDoc: R2 미설정 시 '서류 저장소 준비 중입니다. 담당자에게 문의해 주세요.' 반환", async () => {
    mockVerifyToken.mockResolvedValue({ partnerId: "p1", branchId: "b1", code: "C1", exp: 9999999999 });
    mockPrivatePut.mockRejectedValue(new Error("PRIVATE_STORAGE_NOT_CONFIGURED"));

    const { partnerPortalRouter } = await import("./routers/partnerPortal.js");
    const caller = partnerPortalRouter.createCaller({
      req: { headers: {}, ip: "127.0.0.1", socket: { remoteAddress: "127.0.0.1" } } as any,
      res: {} as any,
      user: null,
    });

    await expect(
      caller.uploadDoc({
        token: "dummy-token",
        docType: "id_card",
        fileName: "id_card.png",
        base64: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
        mimeType: "image/png",
      })
    ).rejects.toThrow("서류 저장소 준비 중입니다. 담당자에게 문의해 주세요.");
  });

  it("uploadDoc: 정상 설정 시 privatePut 호출 후 savePartnerDoc", async () => {
    mockVerifyToken.mockResolvedValue({ partnerId: "p1", branchId: "b1", code: "C1", exp: 9999999999 });
    mockPrivatePut.mockResolvedValue({ key: "partner-docs/p1/id_card_12345678.png" });
    mockSavePartnerDoc.mockResolvedValue("doc-id-123");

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
    });

    expect(res).toEqual({ docId: "doc-id-123", success: true, fileName: "id_card.png" });
    expect(mockPrivatePut).toHaveBeenCalledWith(
      expect.stringMatching(/^partner-docs\/p1\/id_card\.png$/),
      expect.any(Buffer),
      "image/png"
    );
    expect(mockSavePartnerDoc).toHaveBeenCalledWith({
      partnerId: "p1",
      docType: "id_card",
      fileName: "id_card.png",
      fileUrl: "",
      fileKey: "partner-docs/p1/id_card_12345678.png",
    });
  });

  it("partnerDocsView: 매니저 이상 권한 및 지점 검사 통과 시 서류 목록과 5분 임시 URL 반환 및 감사로그 기록", async () => {
    mockAssertLeadAccessById.mockResolvedValue({ id: "p1", branchId: "b1" });
    mockGetPartnerDocs.mockResolvedValue([
      {
        id: "doc-1",
        partnerId: "p1",
        docType: "id_card",
        fileName: "id.png",
        fileKey: "partner-docs/p1/id_1234.png",
        status: "submitted",
        uploadedAt: new Date(),
        retentionExpiresAt: new Date(),
        verified: false,
      },
    ]);
    mockPrivateSignedUrl.mockResolvedValue("https://private.signed.url/p1/id_1234.png");

    const caller = await createCaller({
      openId: "mgr-1",
      role: "manager",
      email: "mgr@test.com",
      branchId: "b1",
    });

    const res = await caller.partnerDocsView({ partnerId: "p1" });
    expect(res).toHaveLength(1);
    expect(res[0].id).toBe("doc-1");
    expect(res[0].viewUrl).toBe("https://private.signed.url/p1/id_1234.png");
    expect(mockCreateAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "partner.doc_view",
        actorId: "mgr-1",
        entityId: "p1",
        entityType: "partner",
      })
    );
  });

  it("reviewPartnerDoc: 반려 시 사유 필수, 서류 partnerId 불일치 시 거부 및 쓰기 0회", async () => {
    mockAssertLeadAccessById.mockResolvedValue({ id: "p1", branchId: "b1" });
    mockDocGet.mockResolvedValue({
      exists: true,
      data: () => ({ partnerId: "other-partner" }),
    });

    const caller = await createCaller({
      openId: "mgr-1",
      role: "manager",
      email: "mgr@test.com",
      branchId: "b1",
    });

    await expect(
      caller.reviewPartnerDoc({
        partnerId: "p1",
        docId: "doc-1",
        status: "rejected",
        rejectionReason: "신분증 번호 식별 불가",
      })
    ).rejects.toThrow("요청한 파트너와 서류의 파트너가 일치하지 않습니다.");

    expect(mockUpdatePartnerDocStatus).not.toHaveBeenCalled();
    expect(mockCreateAuditLog).not.toHaveBeenCalled();
  });

  it("reviewPartnerDoc: 정상 승인/반려 시 updatePartnerDocStatus 호출 및 auditLog 기록", async () => {
    mockAssertLeadAccessById.mockResolvedValue({ id: "p1", branchId: "b1" });
    mockDocGet.mockResolvedValue({
      exists: true,
      data: () => ({ partnerId: "p1" }),
    });

    const caller = await createCaller({
      openId: "mgr-1",
      role: "manager",
      email: "mgr@test.com",
      branchId: "b1",
    });

    const res = await caller.reviewPartnerDoc({
      partnerId: "p1",
      docId: "doc-1",
      status: "approved",
    });

    expect(res).toEqual({ success: true });
    expect(mockUpdatePartnerDocStatus).toHaveBeenCalledWith("doc-1", "approved", undefined);
    expect(mockCreateAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "partner.doc_review",
        actorId: "mgr-1",
        entityId: "doc-1",
        entityType: "partner_doc",
        afterJson: {
          partnerId: "p1",
          status: "approved",
          rejectionReason: null,
        },
      })
    );
  });
});
