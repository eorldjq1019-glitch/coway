import { describe, it, expect, vi, beforeEach } from "vitest";

const mockGet = vi.fn();
const mockUpdate = vi.fn();
const mockDoc = vi.fn();
const mockCreateAuditLog = vi.fn().mockResolvedValue(undefined);

vi.mock("./_core/firestore.js", () => {
  return {
    firestore: {
      collection: () => ({
        doc: (id: string) => mockDoc(id),
      }),
      runTransaction: async (cb: any) => {
        const tx = {
          get: (ref: any) => ref.get(),
          update: (ref: any, data: any) => ref.update(data),
        };
        return cb(tx);
      },
    },
  };
});

vi.mock("./db/collections.js", () => {
  return {
    CONSULTATIONS: "consultationRequests",
    consultationDoc: (id: string) => mockDoc(id),
  };
});

vi.mock("./db/auditLogs.js", () => {
  return {
    createAuditLog: (...args: any[]) => mockCreateAuditLog(...args),
  };
});

import { getPartnerContract, setPartnerContractByAdmin } from "./db/partnerContract.js";

describe("partnerContract server db tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("getPartnerContract: returns default when no contract field", async () => {
    mockDoc.mockReturnValue({
      get: vi.fn().mockResolvedValue({
        exists: true,
        data: () => ({ partnerApprovalStatus: "approved" }),
      }),
    });

    const res = await getPartnerContract("test-1");
    expect(res).not.toBeNull();
    expect(res?.status).toBe("none");
    expect(res?.url).toBeNull();
  });

  it("setPartnerContractByAdmin: rejects unapproved applicant with 0 writes", async () => {
    mockDoc.mockReturnValue({
      get: vi.fn().mockResolvedValue({
        exists: true,
        data: () => ({ partnerApprovalStatus: "pending" }),
      }),
      update: mockUpdate,
    });

    await expect(
      setPartnerContractByAdmin(
        { id: "test-1", status: "sent", url: "https://example.com/contract" },
        { actorId: "admin-1" }
      )
    ).rejects.toThrow("Only approved partners can have contracts updated");

    expect(mockUpdate).not.toHaveBeenCalled();
    expect(mockCreateAuditLog).not.toHaveBeenCalled();
  });

  it("setPartnerContractByAdmin: rejects non-https url", async () => {
    await expect(
      setPartnerContractByAdmin(
        { id: "test-1", status: "sent", url: "http://example.com/contract" },
        { actorId: "admin-1" }
      )
    ).rejects.toThrow("url must be a valid https URL");
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it("setPartnerContractByAdmin: updates contract and audit log without documentUrl", async () => {
    mockDoc.mockReturnValue({
      get: vi.fn().mockResolvedValue({
        exists: true,
        data: () => ({ partnerApprovalStatus: "approved" }),
      }),
      update: mockUpdate,
    });

    const res = await setPartnerContractByAdmin(
      {
        id: "test-1",
        status: "sent",
        url: "https://example.com/sign",
        documentUrl: "https://example.com/doc.pdf",
      },
      { actorId: "admin-1", actorEmail: "admin@test.com" }
    );

    expect(res.status).toBe("sent");
    expect(res.url).toBe("https://example.com/sign");
    expect(res.sentAt).not.toBeNull();
    expect(mockUpdate).toHaveBeenCalledTimes(1);

    expect(mockCreateAuditLog).toHaveBeenCalledTimes(1);
    const auditArg = mockCreateAuditLog.mock.calls[0][0];
    expect(auditArg.action).toBe("partner.contract_update");
    expect(auditArg.afterJson).toContain("https://example.com/sign");
    expect(auditArg.afterJson).not.toContain("https://example.com/doc.pdf");
  });
});
