import { describe, expect, it, vi, beforeEach } from "vitest";

const mockUpdate = vi.fn();
const mockTokenSet = vi.fn();
const mockCaptureServerError = vi.fn();

vi.mock("../_core/monitoring.js", () => ({
  captureServerError: (...args: any[]) => mockCaptureServerError(...args),
}));

vi.mock("../_core/firestore.js", () => ({
  firestore: {
    collection: (colName: string) => {
      if (colName === "partnerPortalTokens") {
        return {
          doc: () => ({
            set: (...args: any[]) => mockTokenSet(...args),
          }),
        };
      }
      if (colName === "consultationRequests") {
        return {
          doc: () => ({
            update: (...args: any[]) => mockUpdate(...args),
          }),
        };
      }
      return {
        doc: () => ({
          set: async () => {},
          update: async () => {},
        }),
      };
    },
  },
}));

import { recordPortalToken } from "../db/partnerPortal.js";

describe("recordPortalToken - clearReissueRequest", () => {
  beforeEach(() => {
    mockUpdate.mockReset();
    mockTokenSet.mockReset();
    mockCaptureServerError.mockReset();
  });

  it("recordPortalToken이 지원서 문서에 update({ portalReissueRequestedAt: null })를 호출한다", async () => {
    mockTokenSet.mockResolvedValueOnce(undefined);
    mockUpdate.mockResolvedValueOnce(undefined);

    await expect(
      recordPortalToken("test-jti-1", {
        partnerId: "partner-123",
        branchId: "b-1",
        code: "CODE1",
        exp: Math.floor(Date.now() / 1000) + 3600,
      })
    ).resolves.toBeUndefined();

    expect(mockTokenSet).toHaveBeenCalledTimes(1);
    expect(mockUpdate).toHaveBeenCalledWith({ portalReissueRequestedAt: null });
    expect(mockCaptureServerError).not.toHaveBeenCalled();
  });

  it("update가 code 5 (NOT_FOUND)로 던져도 recordPortalToken은 성공한다", async () => {
    mockTokenSet.mockResolvedValueOnce(undefined);
    const notFoundError = new Error("Document not found");
    (notFoundError as any).code = 5;
    mockUpdate.mockRejectedValueOnce(notFoundError);

    await expect(
      recordPortalToken("test-jti-2", {
        partnerId: "partner-nonexistent",
        branchId: "b-1",
        code: "CODE2",
        exp: Math.floor(Date.now() / 1000) + 3600,
      })
    ).resolves.toBeUndefined();

    expect(mockTokenSet).toHaveBeenCalledTimes(1);
    expect(mockUpdate).toHaveBeenCalledWith({ portalReissueRequestedAt: null });
    // code 5는 정상 무시되므로 captureServerError 호출 안 됨
    expect(mockCaptureServerError).not.toHaveBeenCalled();
  });

  it("update가 code 5가 아닌 다른 에러로 실패하면 captureServerError를 호출하지만 성공한다", async () => {
    mockTokenSet.mockResolvedValueOnce(undefined);
    const otherError = new Error("Internal error");
    (otherError as any).code = 13;
    mockUpdate.mockRejectedValueOnce(otherError);

    await expect(
      recordPortalToken("test-jti-3", {
        partnerId: "partner-err",
        branchId: "b-1",
        code: "CODE3",
        exp: Math.floor(Date.now() / 1000) + 3600,
      })
    ).resolves.toBeUndefined();

    expect(mockCaptureServerError).toHaveBeenCalledWith(
      otherError,
      expect.objectContaining({ stage: "partnerPortal.clearReissueRequest" })
    );
  });
});
