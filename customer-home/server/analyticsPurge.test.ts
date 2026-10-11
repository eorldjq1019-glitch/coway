import { describe, it, expect, vi, beforeEach } from "vitest";
import { Timestamp } from "firebase-admin/firestore";

const mockWhere = vi.fn();
const mockLimit = vi.fn();
const mockGet = vi.fn();
const mockBatchDelete = vi.fn();
const mockBatchCommit = vi.fn();

const mockCollection = vi.fn(() => ({
  where: mockWhere,
}));

mockWhere.mockImplementation(() => ({
  limit: mockLimit,
}));

mockLimit.mockImplementation(() => ({
  get: mockGet,
}));

const mockBatch = vi.fn(() => ({
  delete: mockBatchDelete,
  commit: mockBatchCommit,
}));

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (name: string) => mockCollection(name),
    batch: () => mockBatch(),
  },
}));

import { purgeExpiredAnalyticsEvents } from "./db/analyticsEvents.js";

describe("purgeExpiredAnalyticsEvents", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockBatchCommit.mockResolvedValue(undefined);
  });

  it("(a) expireAt 이 지난 문서 3건 -> 3 반환, delete 3회, where 인자가 ('expireAt', '<', now)", async () => {
    const fakeDocs = [
      { id: "doc1", ref: { id: "doc1" } },
      { id: "doc2", ref: { id: "doc2" } },
      { id: "doc3", ref: { id: "doc3" } },
    ];
    mockGet.mockResolvedValueOnce({ docs: fakeDocs });

    const testNow = new Date("2026-10-11T12:00:00Z");
    const result = await purgeExpiredAnalyticsEvents(testNow);

    expect(result).toBe(3);
    expect(mockCollection).toHaveBeenCalledWith("analytics_events");
    expect(mockWhere).toHaveBeenCalledWith("expireAt", "<", Timestamp.fromDate(testNow));
    expect(mockLimit).toHaveBeenCalledWith(500);
    expect(mockBatchDelete).toHaveBeenCalledTimes(3);
    expect(mockBatchDelete).toHaveBeenNthCalledWith(1, fakeDocs[0].ref);
    expect(mockBatchDelete).toHaveBeenNthCalledWith(2, fakeDocs[1].ref);
    expect(mockBatchDelete).toHaveBeenNthCalledWith(3, fakeDocs[2].ref);
    expect(mockBatchCommit).toHaveBeenCalledTimes(1);
  });

  it("(b) 대상 0건 -> 0 반환, delete 0회, batch.commit 0회", async () => {
    mockGet.mockResolvedValueOnce({ docs: [] });

    const result = await purgeExpiredAnalyticsEvents();

    expect(result).toBe(0);
    expect(mockBatchDelete).toHaveBeenCalledTimes(0);
    expect(mockBatchCommit).toHaveBeenCalledTimes(0);
  });

  it("(c) 첫 라운드 500건, 둘째 120건 -> 620 반환, get 2회", async () => {
    const round1Docs = Array.from({ length: 500 }, (_, i) => ({ id: `doc_${i}`, ref: { id: `doc_${i}` } }));
    const round2Docs = Array.from({ length: 120 }, (_, i) => ({ id: `doc_r2_${i}`, ref: { id: `doc_r2_${i}` } }));

    mockGet.mockResolvedValueOnce({ docs: round1Docs }).mockResolvedValueOnce({ docs: round2Docs });

    const result = await purgeExpiredAnalyticsEvents();

    expect(result).toBe(620);
    expect(mockGet).toHaveBeenCalledTimes(2);
    expect(mockBatchDelete).toHaveBeenCalledTimes(620);
    expect(mockBatchCommit).toHaveBeenCalledTimes(2);
  });

  it("(d) 라운드 상한 20 에서 멈춤 (매 라운드 500건이면 get 20회)", async () => {
    const fullRoundDocs = Array.from({ length: 500 }, (_, i) => ({ id: `doc_${i}`, ref: { id: `doc_${i}` } }));
    mockGet.mockResolvedValue({ docs: fullRoundDocs });

    const result = await purgeExpiredAnalyticsEvents();

    expect(result).toBe(10000);
    expect(mockGet).toHaveBeenCalledTimes(20);
    expect(mockBatchCommit).toHaveBeenCalledTimes(20);
  });
});
