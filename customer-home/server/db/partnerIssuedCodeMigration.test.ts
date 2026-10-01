import { describe, it, expect, vi, beforeEach } from "vitest";

const mockWhere = vi.fn();
const mockLimit = vi.fn();
const mockGet = vi.fn();

vi.mock("../_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn(() => ({
      where: (...args: any[]) => {
        mockWhere(...args);
        return {
          limit: (...lArgs: any[]) => {
            mockLimit(...lArgs);
            return {
              get: mockGet,
            };
          },
        };
      },
    })),
  },
}));

import { migrateIssuedReferralCode } from "./partnerIssuedCodeMigration.js";

describe("partnerIssuedCodeMigration tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("(a) updates all matching docs and returns count when documents exist", async () => {
    const doc1Ref = { id: "doc-1" };
    const doc2Ref = { id: "doc-2" };
    mockGet.mockResolvedValueOnce({
      size: 2,
      docs: [{ ref: doc1Ref }, { ref: doc2Ref }],
    });

    const batch = { update: vi.fn() } as unknown as FirebaseFirestore.WriteBatch;
    const count = await migrateIssuedReferralCode(batch, "CWOLD1", "CWNEW1");

    expect(count).toBe(2);
    expect(batch.update).toHaveBeenCalledTimes(2);
    expect(batch.update).toHaveBeenNthCalledWith(1, doc1Ref, { issuedReferralCode: "CWNEW1" });
    expect(batch.update).toHaveBeenNthCalledWith(2, doc2Ref, { issuedReferralCode: "CWNEW1" });
  });

  it("(b) returns 0 and does not call batch.update when no documents match", async () => {
    mockGet.mockResolvedValueOnce({
      size: 0,
      docs: [],
    });

    const batch = { update: vi.fn() } as unknown as FirebaseFirestore.WriteBatch;
    const count = await migrateIssuedReferralCode(batch, "CWOLD_NONE", "CWNEW1");

    expect(count).toBe(0);
    expect(batch.update).toHaveBeenCalledTimes(0);
  });

  it("(c) queries with issuedReferralCode field, == operator, and oldCode", async () => {
    mockGet.mockResolvedValueOnce({
      size: 0,
      docs: [],
    });

    const batch = { update: vi.fn() } as unknown as FirebaseFirestore.WriteBatch;
    await migrateIssuedReferralCode(batch, "CWOLD1", "CWNEW1");

    expect(mockWhere).toHaveBeenCalledWith("issuedReferralCode", "==", "CWOLD1");
    expect(mockLimit).toHaveBeenCalledWith(100);
  });
});
