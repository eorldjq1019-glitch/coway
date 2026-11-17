import { describe, expect, it, vi, beforeEach } from "vitest";

const mockUpdate = vi.fn().mockResolvedValue(undefined);
vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn(() => ({
      doc: vi.fn(() => ({
        update: mockUpdate,
      })),
    })),
  },
}));

const mockCaptureServerError = vi.fn();
vi.mock("./_core/monitoring.js", () => ({
  captureServerError: (...args: any[]) => mockCaptureServerError(...args),
}));

let mockUnits: any[] = [];
let mockUnitsError: Error | null = null;
vi.mock("./db/business.org.js", () => ({
  listOrganizationUnits: vi.fn(async () => {
    if (mockUnitsError) throw mockUnitsError;
    return mockUnits;
  }),
}));

let mockAssignResult: any = { assigned: false };
vi.mock("./db/autoAssign.js", () => ({
  autoAssignLead: vi.fn(async () => mockAssignResult),
}));

let mockUsersList: any[] = [];
vi.mock("./db.js", () => ({
  listUsers: vi.fn(async () => mockUsersList),
  queueLeadAutomations: vi.fn().mockResolvedValue(undefined),
  createOperatorNotification: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("./db/leadCrypto.js", () => ({
  decryptLeadField: vi.fn((val: string) => val),
  maskDisplayName: vi.fn((val: string) => val),
}));

vi.mock("./db/syncFailures.js", () => ({
  recordSyncFailure: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("./db/legalDocs.js", () => ({
  getEffectiveLegalDoc: vi.fn().mockResolvedValue(null),
}));

import { resolveSoleOrgUnitId } from "./db/soleOrgUnit.js";
import { runPostCreateEffects } from "./db/consultationPostCreate.js";

describe("customer-home: soleOrgUnit & runPostCreateEffects", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUnits = [];
    mockUnitsError = null;
    mockAssignResult = { assigned: false };
    mockUsersList = [];
  });

  it("S1: 조직이 active 1 로 하나면 그 id", async () => {
    mockUnits = [{ id: "U1", active: 1 }];
    expect(await resolveSoleOrgUnitId()).toBe("U1");
  });

  it("S2: active 조직이 둘이면 null", async () => {
    mockUnits = [{ id: "U1", active: 1 }, { id: "U2", active: 1 }];
    expect(await resolveSoleOrgUnitId()).toBeNull();
  });

  it("S3: 비활성은 세지 않는다", async () => {
    mockUnits = [{ id: "U1", active: 1 }, { id: "U2", active: 0 }];
    expect(await resolveSoleOrgUnitId()).toBe("U1");
  });

  it("S4: 조회 실패면 null", async () => {
    mockUnitsError = new Error("DB fail");
    expect(await resolveSoleOrgUnitId()).toBeNull();
    expect(mockCaptureServerError).toHaveBeenCalledWith(mockUnitsError, { stage: "org.resolveSoleOrgUnitId" });
  });

  it("S5: runPostCreateEffects 가 담당자 없을 때 단일 조직 id 를 넣는다", async () => {
    mockAssignResult = { assigned: false };
    mockUnits = [{ id: "U1", active: 1 }];
    await runPostCreateEffects("c-1", { name: "고객" });
    expect(mockUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ branchId: "U1", branchUnassigned: false })
    );
  });

  it("S6: 입력 branchId 가 있으면 그것을 쓴다", async () => {
    mockAssignResult = { assigned: false };
    mockUnits = [{ id: "U1", active: 1 }, { id: "U2", active: 1 }];
    await runPostCreateEffects("c-2", { name: "고객", branchId: "B9" });
    expect(mockUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ branchId: "B9", branchUnassigned: false })
    );
  });

  it("S7: 담당자 지점이 최우선", async () => {
    mockAssignResult = { assigned: true, assigneeId: "A1" };
    mockUsersList = [{ openId: "A1", branchId: "B1" }];
    mockUnits = [{ id: "U1", active: 1 }];
    await runPostCreateEffects("c-3", { name: "고객", branchId: "B9" });
    expect(mockUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ branchId: "B1", branchUnassigned: false })
    );
  });

  it("S8: 아무것도 없으면 지금처럼 null", async () => {
    mockAssignResult = { assigned: false };
    mockUnits = [{ id: "U1", active: 1 }, { id: "U2", active: 1 }];
    await runPostCreateEffects("c-4", { name: "고객" });
    expect(mockUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ branchId: null, branchUnassigned: true })
    );
  });

  it("S9: 본사 하나와 지점 하나면 본사 id", async () => {
    mockUnits = [
      { id: "H", unitType: "headquarters", active: 1 },
      { id: "B", unitType: "branch", active: 1 },
    ];
    expect(await resolveSoleOrgUnitId()).toBe("H");
  });

  it("S10: 비활성 본사는 본사로 보지 않는다", async () => {
    mockUnits = [
      { id: "H", unitType: "headquarters", active: 0 },
      { id: "B1", unitType: "branch", active: 1 },
      { id: "B2", unitType: "branch", active: 1 },
    ];
    expect(await resolveSoleOrgUnitId()).toBeNull();
  });

  it("S11: runPostCreateEffects 가 본사와 지점이 있을 때 본사 id 를 넣는다", async () => {
    mockAssignResult = { assigned: false };
    mockUnits = [
      { id: "H", unitType: "headquarters", active: 1 },
      { id: "B", unitType: "branch", active: 1 },
    ];
    await runPostCreateEffects("c-5", { name: "고객" });
    expect(mockUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ branchId: "H", branchUnassigned: false })
    );
  });
});
