import { describe, it, expect, vi, beforeEach } from "vitest";

const { mockGetAll, consultationStore, referralCodesStore, partnerSettlementsStore, settlementsStore } =
  vi.hoisted(() => ({
    mockGetAll: vi.fn(), consultationStore: new Map<string, any>(), referralCodesStore: new Map<string, any>(),
    partnerSettlementsStore: new Map<string, any>(), settlementsStore: new Map<string, any>(),
  }));

vi.mock("../_core/firestore.js", () => ({
  firestore: {
    getAll: (...args: any[]) => mockGetAll(...args),
    runTransaction: vi.fn(async (cb: (tx: any) => Promise<any>) => {
      const tx = {
        get: async (ref: any) => ref.get(),
        set: vi.fn((ref: any, data: any) => {
          const store = ref.path?.startsWith("partnerSettlements/") ? partnerSettlementsStore : settlementsStore;
          store.set(ref.id, { ...(store.get(ref.id) || {}), ...data });
        }),
        update: vi.fn((ref: any, data: any) => {
          if (ref.path?.startsWith("partnerSettlements/")) partnerSettlementsStore.set(ref.id, { ...(partnerSettlementsStore.get(ref.id) || {}), ...data });
        }),
      };
      return cb(tx);
    }),
    collection: (name: string) => {
      const makeQuery = () => {
        const store = name === "referralCodes" ? referralCodesStore : name === "partnerSettlements" ? partnerSettlementsStore : name === "settlements" ? settlementsStore : new Map();
        const q: any = {
          where: vi.fn(() => q), limit: vi.fn(() => q), orderBy: vi.fn(() => q), startAfter: vi.fn(() => q),
          get: vi.fn(async () => ({ docs: Array.from(store.entries()).map(([id, d]) => ({ id, data: () => d, exists: true })), empty: store.size === 0 })),
        };
        return q;
      };
      return {
        doc: (id: string) => ({
          id, path: `${name}/${id}`,
          get: vi.fn(async () => {
            const store = name === "referralCodes" ? referralCodesStore : name === "settlements" ? settlementsStore : name === "partnerSettlements" ? partnerSettlementsStore : new Map();
            return { exists: store.has(id), data: () => store.get(id) };
          }),
          set: vi.fn(async (d: any) => {
            const store = name === "referralCodes" ? referralCodesStore : name === "settlements" ? settlementsStore : name === "partnerSettlements" ? partnerSettlementsStore : new Map();
            store.set(id, { ...(store.get(id) || {}), ...d });
          }),
        }),
        where: vi.fn(() => makeQuery()), limit: vi.fn(() => makeQuery()), orderBy: vi.fn(() => makeQuery()), get: vi.fn(async () => makeQuery().get()),
      };
    },
  },
}));

vi.mock("./collections.js", () => ({ consultationDoc: (id: string) => ({ id, path: `consultationRequests/${id}` }) }));
vi.mock("./leadCrypto.js", () => ({
  decryptLeadField: vi.fn((val: unknown) => (typeof val === "string" && val.startsWith("ENC:") ? val.slice(4) : String(val ?? ""))),
  encryptLeadField: vi.fn((val: string) => val),
}));
vi.mock("./rewardSettlement.js", () => ({ collectRewardItems: vi.fn().mockResolvedValue([]) }));
vi.mock("./partnerSettings.js", () => ({
  getCommissionTable: vi.fn().mockResolvedValue([]),
  getCommissionTiers: vi.fn().mockResolvedValue([]),
  computeCommission: vi.fn().mockReturnValue({ grossAmount: 0, contractPerUnit: 0 }),
}));
vi.mock("./partnerBankAccounts.js", () => ({ getDecryptedBankAccountForExport: vi.fn().mockResolvedValue({ bankName: "국민", accountNumber: "1234" }) }));
vi.mock("./partnerOwner.js", () => ({ resolvePartnerOwnerByCode: vi.fn().mockResolvedValue("consult-1") }));
vi.mock("./partnerReferrals.js", () => ({ listReferralUsages: vi.fn().mockResolvedValue([]) }));

import { resolveOwnerNames } from "./referralOwnerName.js";
import { listBoardRows } from "./rewardHistory.js";
import { listPartnerSettlementsForMonth, confirmSettlement } from "./partnerSettlements.js";
import { clearAllReadCache } from "./readCache.js";

beforeEach(() => {
  vi.clearAllMocks(); clearAllReadCache();
  consultationStore.clear(); referralCodesStore.clear(); partnerSettlementsStore.clear(); settlementsStore.clear();
  mockGetAll.mockImplementation(async (...refs: any[]) => refs.map((ref) => ({ id: ref.id, exists: consultationStore.has(ref.id), data: () => consultationStore.get(ref.id) })));
});

describe("partnerNameResolve - QF4 복호화 및 실명 통일 검증", () => {
  it("(a) ownerName '장**' + ownerConsultationId → 복호화된 실명", async () => {
    consultationStore.set("consult-1", { name: "ENC:장동건" });
    const codes = [{ code: "PARTNER-1", label: "강남지점 장**", ownerName: "장**", ownerConsultationId: "consult-1" }];
    const resolved = await resolveOwnerNames(codes);
    expect(resolved).toHaveLength(1);
    expect(resolved[0].ownerName).toBe("장동건");
    expect(resolved[0].label).toBe("강남지점 장동건");
  });

  it("(b) ownerName '홍길동'(안 가림) → getAll 0회", async () => {
    const codes = [{ code: "PARTNER-2", label: "홍길동", ownerName: "홍길동", ownerConsultationId: "consult-2" }];
    const resolved = await resolveOwnerNames(codes);
    expect(resolved).toHaveLength(1);
    expect(resolved[0].ownerName).toBe("홍길동");
    expect(mockGetAll).not.toHaveBeenCalled();
  });

  it("(c) 지원서 문서 없음 → 가린 값 그대로(빈칸 아님)", async () => {
    const codes = [{ code: "PARTNER-3", label: "장**", ownerName: "장**", ownerConsultationId: "consult-missing" }];
    const resolved = await resolveOwnerNames(codes);
    expect(resolved).toHaveLength(1);
    expect(resolved[0].ownerName).toBe("장**");
    expect(resolved[0].ownerName).not.toBe("");
  });

  it("(d) 정산 월 목록·rewardHistory 목록 name 이 실명 + 마감 스냅샷 실명", async () => {
    consultationStore.set("consult-1", { name: "ENC:장동건" });
    referralCodesStore.set("PARTNER-1", {
      code: "PARTNER-1", label: "강남 장**", ownerName: "장**", ownerConsultationId: "consult-1",
    });
    settlementsStore.set("2026-10", { status: "open" });

    // 1. rewardHistory 목록
    const board = await listBoardRows("2026-10");
    expect(board.items).toHaveLength(1);
    expect(board.items[0].partnerId).toBe("PARTNER-1");
    expect(board.items[0].name).toBe("장동건");
    expect(board.items[0].name).not.toContain("*");

    // 2. 정산 월 목록
    partnerSettlementsStore.set("2026-10_PARTNER-1", {
      partnerId: "PARTNER-1", yearMonth: "2026-10", contracts: 3, grossAmount: 150000, snapshot: { partnerName: "장**" },
    });
    const monthItems = await listPartnerSettlementsForMonth("2026-10");
    const item = monthItems.find((i) => i.partnerId === "PARTNER-1");
    expect(item).toBeDefined();
    expect(item?.name).toBe("장동건");
    expect(item?.name).not.toContain("*");

    // 3. 정산 마감 스냅샷
    partnerSettlementsStore.delete("2026-10_PARTNER-1");
    const { snapshot } = await confirmSettlement("2026-10", "manager-1", undefined, { partnerId: "PARTNER-1" });
    expect(snapshot).toBeDefined();
    expect(snapshot.partnerName).toBe("장동건");
    expect(snapshot.partnerName).not.toContain("*");
  });
});
