import { describe, expect, it, vi, beforeEach } from "vitest";

let mockDocs: any[] = [];
let mockGetError: Error | null = null;

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn((colName: string) => ({
      get: vi.fn(async () => {
        if (mockGetError) throw mockGetError;
        return { docs: mockDocs };
      }),
    })),
  },
}));

const mockCaptureServerError = vi.fn();
vi.mock("./_core/monitoring.js", () => ({
  captureServerError: (...args: any[]) => mockCaptureServerError(...args),
}));

import { resolveSoleOrgUnitId } from "./db/soleOrgUnit.js";

describe("partners-recruiting: resolveSoleOrgUnitId", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockDocs = [];
    mockGetError = null;
  });

  it("P1: active 1 하나면 그 id", async () => {
    mockDocs = [{ id: "U1", data: () => ({ active: 1 }) }];
    expect(await resolveSoleOrgUnitId()).toBe("U1");
  });

  it("P2: active 조직이 둘이면 null", async () => {
    mockDocs = [
      { id: "U1", data: () => ({ active: 1 }) },
      { id: "U2", data: () => ({ active: 1 }) },
    ];
    expect(await resolveSoleOrgUnitId()).toBeNull();
  });

  it("P3: active 필드 없으면 1 로 본다", async () => {
    mockDocs = [{ id: "U1", data: () => ({}) }];
    expect(await resolveSoleOrgUnitId()).toBe("U1");
  });

  it("P4: get 이 reject 면 null", async () => {
    mockGetError = new Error("DB fail");
    expect(await resolveSoleOrgUnitId()).toBeNull();
    expect(mockCaptureServerError).toHaveBeenCalledWith(mockGetError, { stage: "org.resolveSoleOrgUnitId" });
  });
});
