/**
 * captureServerError 테스트
 * - Firestore는 vitest mock으로 격리
 * - 원래 흐름을 막지 않는지(throw 없음) 확인
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

// Firestore admin mock
const mockSet = vi.fn().mockResolvedValue(undefined);
const mockUpdate = vi.fn().mockResolvedValue(undefined);
const mockGet = vi.fn().mockResolvedValue({ exists: false });
const mockDoc = vi.fn(() => ({
  get: mockGet,
  set: mockSet,
  update: mockUpdate,
}));
const mockCollection = vi.fn(() => ({ doc: mockDoc }));

vi.mock("./firestore.js", () => ({
  firestore: { collection: mockCollection },
}));
vi.mock("firebase-admin/firestore", () => ({
  Timestamp: { fromDate: (d: Date) => d },
  FieldValue: { increment: (n: number) => n },
}));

// pii mock
vi.mock("../../shared/pii.js", () => ({
  maskPii: (d: unknown) => d,
}));

describe("captureServerError", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // 기본: 문서 없음 (신규 저장)
    mockGet.mockResolvedValue({ exists: false });
  });

  it("원래 흐름을 막지 않는다 (throw 없음)", async () => {
    const { captureServerError } = await import("./monitoring.js");
    expect(() => captureServerError(new Error("test"))).not.toThrow();
  });

  it("Error 객체를 Firestore serverErrors에 저장 시도한다", async () => {
    const { captureServerError } = await import("./monitoring.js");
    captureServerError(new Error("boom"), { stage: "test" });
    // 비동기 저장이므로 flush
    await new Promise((r) => setTimeout(r, 50));
    expect(mockCollection).toHaveBeenCalledWith("serverErrors");
    expect(mockSet).toHaveBeenCalled();
  });

  it("Firestore 저장 실패 시에도 throw 없음", async () => {
    mockGet.mockRejectedValueOnce(new Error("Firestore unavailable"));
    const { captureServerError } = await import("./monitoring.js");
    expect(() =>
      captureServerError(new Error("storage fail"))
    ).not.toThrow();
    await new Promise((r) => setTimeout(r, 50));
  });

  it("기존 문서 존재 시 update를 호출한다", async () => {
    mockGet.mockResolvedValueOnce({ exists: true });
    const { captureServerError } = await import("./monitoring.js");
    captureServerError(new Error("dup error"));
    await new Promise((r) => setTimeout(r, 50));
    expect(mockUpdate).toHaveBeenCalled();
  });
});
