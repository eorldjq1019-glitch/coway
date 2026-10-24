import { describe, it, expect, vi, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";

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

import { setPartnerContractByAdmin } from "./db/partnerContract.js";
import { WebhookPayloadSchema } from "../shared/partnerContract.js";

describe("PL-EC1b partnerContract error handling and validation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("setPartnerContractByAdmin TRPCError mapping", () => {
    it("throws TRPCError BAD_REQUEST when url is not https (0 writes, 0 audits)", async () => {
      let err: any;
      try {
        await setPartnerContractByAdmin(
          { id: "test-1", status: "sent", url: "http://example.com/contract" },
          { actorId: "admin-1" }
        );
      } catch (e) {
        err = e;
      }
      expect(err).toBeInstanceOf(TRPCError);
      expect(err?.code).toBe("BAD_REQUEST");
      expect(err?.message).toBe("계약 주소는 https:// 로 시작해야 합니다.");
      expect(mockUpdate).not.toHaveBeenCalled();
      expect(mockCreateAuditLog).not.toHaveBeenCalled();
    });

    it("throws TRPCError BAD_REQUEST when documentUrl is not https (0 writes, 0 audits)", async () => {
      let err: any;
      try {
        await setPartnerContractByAdmin(
          { id: "test-1", documentUrl: "http://example.com/doc.pdf" },
          { actorId: "admin-1" }
        );
      } catch (e) {
        err = e;
      }
      expect(err).toBeInstanceOf(TRPCError);
      expect(err?.code).toBe("BAD_REQUEST");
      expect(err?.message).toBe("서명본 주소는 https:// 로 시작해야 합니다.");
      expect(mockUpdate).not.toHaveBeenCalled();
      expect(mockCreateAuditLog).not.toHaveBeenCalled();
    });

    it("throws TRPCError NOT_FOUND when consultation does not exist (0 writes, 0 audits)", async () => {
      mockDoc.mockReturnValue({
        get: vi.fn().mockResolvedValue({
          exists: false,
          data: () => null,
        }),
        update: mockUpdate,
      });

      let err: any;
      try {
        await setPartnerContractByAdmin(
          { id: "non-existent", status: "none" },
          { actorId: "admin-1" }
        );
      } catch (e) {
        err = e;
      }
      expect(err).toBeInstanceOf(TRPCError);
      expect(err?.code).toBe("NOT_FOUND");
      expect(err?.message).toBe("존재하지 않는 회원입니다.");
      expect(mockUpdate).not.toHaveBeenCalled();
      expect(mockCreateAuditLog).not.toHaveBeenCalled();
    });

    it("throws TRPCError BAD_REQUEST when partner is not approved (0 writes, 0 audits)", async () => {
      mockDoc.mockReturnValue({
        get: vi.fn().mockResolvedValue({
          exists: true,
          data: () => ({ partnerApprovalStatus: "pending" }),
        }),
        update: mockUpdate,
      });

      let err: any;
      try {
        await setPartnerContractByAdmin(
          { id: "test-1", status: "sent", url: "https://example.com/contract" },
          { actorId: "admin-1" }
        );
      } catch (e) {
        err = e;
      }
      expect(err).toBeInstanceOf(TRPCError);
      expect(err?.code).toBe("BAD_REQUEST");
      expect(err?.message).toBe("승인된 회원만 계약을 등록할 수 있습니다.");
      expect(mockUpdate).not.toHaveBeenCalled();
      expect(mockCreateAuditLog).not.toHaveBeenCalled();
    });

    it("throws TRPCError BAD_REQUEST when status is sent but no valid https url exists (0 writes, 0 audits)", async () => {
      mockDoc.mockReturnValue({
        get: vi.fn().mockResolvedValue({
          exists: true,
          data: () => ({ partnerApprovalStatus: "approved", contract: { status: "none", url: null } }),
        }),
        update: mockUpdate,
      });

      let err: any;
      try {
        await setPartnerContractByAdmin(
          { id: "test-1", status: "sent" },
          { actorId: "admin-1" }
        );
      } catch (e) {
        err = e;
      }
      expect(err).toBeInstanceOf(TRPCError);
      expect(err?.code).toBe("BAD_REQUEST");
      expect(err?.message).toBe("서명 대기로 바꾸려면 계약 주소가 필요합니다.");
      expect(mockUpdate).not.toHaveBeenCalled();
      expect(mockCreateAuditLog).not.toHaveBeenCalled();
    });
  });

  describe("WebhookPayloadSchema validation for partnerId", () => {
    it("rejects empty string partnerId", () => {
      const res = WebhookPayloadSchema.safeParse({
        eventId: "e1",
        type: "contract.signed",
        partnerId: "",
        occurredAt: new Date().toISOString(),
      });
      expect(res.success).toBe(false);
    });

    it("accepts valid partnerId", () => {
      const res = WebhookPayloadSchema.safeParse({
        eventId: "e1",
        type: "contract.signed",
        partnerId: "partner-123",
        occurredAt: new Date().toISOString(),
      });
      expect(res.success).toBe(true);
    });
  });
});
