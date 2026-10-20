import { describe, it, expect, vi, beforeEach } from "vitest";

const consultationStore = new Map<string, any>();
const getAllSpy = vi.fn();
let txSetCall: any = null;

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    getAll: vi.fn(async (...refs: any[]) => {
      getAllSpy(...refs);
      return refs.map((ref) => ({
        id: ref.id,
        exists: consultationStore.has(ref.id),
        data: () => consultationStore.get(ref.id),
      }));
    }),
    runTransaction: vi.fn(async (cb: (tx: any) => Promise<any>) => {
      const tx = {
        get: async (ref: any) => ref.get(),
        set: vi.fn((_ref: any, data: any) => { txSetCall = data; }),
        update: vi.fn((ref: any, data: any) => {
          if (consultationStore.has(ref.id)) {
            consultationStore.set(ref.id, { ...consultationStore.get(ref.id), ...data });
          }
        }),
      };
      return cb(tx);
    }),
    collection: vi.fn((colName: string) => {
      if (colName === "referralCodes") {
        return {
          where: vi.fn(() => ({ limit: vi.fn(() => ({ get: vi.fn(async () => ({ empty: true })) })) })),
          doc: vi.fn((code: string) => ({
            id: code,
            get: vi.fn(async () => ({ exists: false })),
            set: vi.fn(async (d: any) => { txSetCall = d; }),
          })),
        };
      }
      if (colName === "consultationEvents") return { add: vi.fn(async () => ({ id: "event-1" })) };
      return {
        doc: vi.fn((id: string) => ({
          id,
          get: vi.fn(async () => ({
            exists: consultationStore.has(id),
            data: () => consultationStore.get(id),
          })),
        })),
      };
    }),
  },
}));

vi.mock("./db/collections.js", () => ({
  CONSULTATIONS: "consultationRequests",
  consultationDoc: vi.fn((id: string) => ({
    id,
    get: vi.fn(async () => ({ exists: consultationStore.has(id), data: () => consultationStore.get(id) })),
    update: vi.fn(async (data: any) => {
      if (consultationStore.has(id)) consultationStore.set(id, { ...consultationStore.get(id), ...data });
    }),
  })),
}));

vi.mock("./db/partnerSettings.js", () => ({
  getCommissionTiers: vi.fn().mockResolvedValue([{ perUnitKrw: 50000, rate: 0.1 }]),
}));

vi.mock("./db/leadCrypto.js", () => ({
  decryptLeadField: vi.fn((val: unknown, throwOnFail = true) => {
    if (typeof val !== "string") return "";
    if (val === "FAIL_CORRUPTED") {
      if (throwOnFail) throw new Error("복호화 실패: 잘못된 형식");
      return "[복호화 오류]";
    }
    return val.startsWith("ENC:") ? val.slice(4) : val;
  }),
  maskDisplayName: vi.fn((name: string) => (
    !name ? name : name.length <= 1 ? name : `${name[0]}${"*".repeat(name.length - 1)}`
  )),
}));

import { resolveOwnerNames } from "./db/referralOwnerName.js";
import { approveConsultationAsPartner } from "./db/partnerReferrals.js";
import { clearAllReadCache } from "./db/readCache.js";

describe("QF1 — 세컨드잡 파트너 이름 복호화 및 원문 저장 테스트", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearAllReadCache();
    consultationStore.clear();
    txSetCall = null;
  });

  it("1. 가린 저장값 + 지원서 있음 → 실제 이름으로 복원", async () => {
    consultationStore.set("consult-1", {
      name: "ENC:정우성",
      customerName: "ENC:정우성",
      branchId: "b1",
    });

    const codes = [{
      code: "CWQMN7C3",
      label: "정**",
      ownerName: "정**",
      ownerConsultationId: "consult-1",
      enabled: true,
    }];

    const resolved = await resolveOwnerNames(codes);
    expect(resolved).toHaveLength(1);
    expect(resolved[0].ownerName).toBe("정우성");
    expect(resolved[0].label).toBe("정우성");
    expect(codes[0].ownerName).toBe("정**");
  });

  it("2. 지원서 없음 → 가린 값 그대로 유지", async () => {
    const codes = [{
      code: "CWQMN7C4",
      label: "이**",
      ownerName: "이**",
      ownerConsultationId: "non-existent-id",
      enabled: true,
    }];

    const resolved = await resolveOwnerNames(codes);
    expect(resolved).toHaveLength(1);
    expect(resolved[0].ownerName).toBe("이**");
    expect(resolved[0].label).toBe("이**");
  });

  it("3. 복호화 실패 → 그대로 유지 및 오류 기록에 이름 노출 없음", async () => {
    consultationStore.set("consult-corrupt", {
      name: "FAIL_CORRUPTED",
      branchId: "b1",
    });

    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const codes = [{
      code: "CWQMN7C5",
      label: "박**",
      ownerName: "박**",
      ownerConsultationId: "consult-corrupt",
      enabled: true,
    }];

    const resolved = await resolveOwnerNames(codes);
    expect(resolved).toHaveLength(1);
    expect(resolved[0].ownerName).toBe("박**");
    expect(resolved[0].label).toBe("박**");

    expect(consoleSpy).not.toHaveBeenCalled();
    consoleSpy.mockRestore();
  });

  it("4. 새 승인 → 원문 저장 (maskDisplayName 미적용)", async () => {
    consultationStore.set("consult-new", {
      name: "ENC:강동원",
      branchId: "gangnam",
      partnerApprovalStatus: "pending",
      source: "partner_application",
    });

    const res = await approveConsultationAsPartner("consult-new");
    expect(res.success).toBe(true);
    expect(res.partnerName).toBe("강동원");

    expect(txSetCall).toBeDefined();
    expect(txSetCall.ownerName).toBe("강동원");
    expect(txSetCall.label).toBe("강동원");
    expect(txSetCall.partnerName).toBe("강동원");
  });

  it("5. 같은 목록 60초 안 2번 → 지원서 읽기 1회 (cachedRead 검증)", async () => {
    consultationStore.set("consult-cache", {
      name: "ENC:조인성",
      branchId: "b1",
    });

    const codes = [{
      code: "CWQMN7C6",
      label: "조**",
      ownerName: "조**",
      ownerConsultationId: "consult-cache",
      enabled: true,
    }];

    const run1 = await resolveOwnerNames(codes);
    expect(run1[0].ownerName).toBe("조인성");
    expect(getAllSpy).toHaveBeenCalledTimes(1);

    const run2 = await resolveOwnerNames(codes);
    expect(run2[0].ownerName).toBe("조인성");
    expect(getAllSpy).toHaveBeenCalledTimes(1);
  });
});
