import { describe, expect, it, vi, beforeEach } from "vitest";
import { findDuplicateInTx, findLegacyLeadIdOutsideTx, leadKind } from "./autoAssign.dedup.js";
import { createConsultationAtomic } from "./autoAssign.js";
import { encryptLeadField, computePhoneHash } from "./leadCrypto.js";

let txCreatedDocs: Array<{ ref: any; data: any }> = [], mockColGetDocs: any[] = [];

vi.mock("../_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn((colName: string) => ({
      _col: colName,
      doc: vi.fn((docId: string) => ({ _col: colName, id: docId })),
      where: vi.fn().mockReturnThis(),
      orderBy: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      get: vi.fn(async () => ({ empty: mockColGetDocs.length === 0, docs: mockColGetDocs })),
    })),
    runTransaction: vi.fn(async (fn: any) => {
      const tx = {
        get: vi.fn(async (refOrQ: any) => (refOrQ?._col === "leadGuards" ? { exists: false } : { exists: false, docs: [] })),
        create: vi.fn((ref: any, data: any) => { txCreatedDocs.push({ ref, data }); }),
        set: vi.fn(), update: vi.fn(),
      };
      return await fn(tx);
    }),
  },
}));

vi.mock("../_core/monitoring.js", () => ({ captureServerError: vi.fn() }));
vi.mock("./rateGuard.js", () => ({ checkPhoneRateGuard: vi.fn().mockResolvedValue({ allowed: true }) }));
vi.mock("./slaConfig.js", () => ({ getSlaMinutes: vi.fn().mockResolvedValue(240) }));
vi.mock("./leadVault.js", () => ({ saveVaultInline: vi.fn(), saveVaultForConsultation: vi.fn() }));

function makeTx(docs: any[] = [], guardData?: any) {
  const updateFn = vi.fn();
  const tx = {
    get: vi.fn().mockImplementation(async (refOrQ) => {
      if (refOrQ?.id === "guard-1" || refOrQ?._col === "leadGuards") {
        return guardData ? { exists: true, data: () => guardData } : { exists: false };
      }
      if (refOrQ?.id && guardData?.consultationId === refOrQ.id) {
        return { exists: true, data: () => ({ exists: true, source: guardData.source || "partner_application" }) };
      }
      return { empty: docs.length === 0, docs };
    }),
    update: updateFn, set: vi.fn(), create: vi.fn(),
  };
  return { tx, updateFn };
}

describe("DUP1: autoAssign.dedupKind leadKind isolation tests", () => {
  const phoneNorm = "01012345678", phoneHash = computePhoneHash(phoneNorm), now = new Date("2026-10-20T10:00:00Z");
  const guardRef = { _col: "leadGuards", id: "guard-1" };

  beforeEach(() => { vi.clearAllMocks(); txCreatedDocs = []; mockColGetDocs = []; });

  it("leadKind 단위 검증: partner_application은 partner, 그 외는 모두 customer", () => {
    expect(leadKind("partner_application")).toBe("partner");
    expect(leadKind("home_tour")).toBe("customer");
    expect(leadKind("agent")).toBe("customer");
    expect(leadKind(undefined)).toBe("customer");
    expect(leadKind({ utm_source: "fb" })).toBe("customer");
  });

  it("a. 같은 전화 기존 partner_application + 새 고객 신청(객체 source) -> isDuplicate false & update 0회", async () => {
    const { tx, updateFn } = makeTx([{ id: "lead-p1", ref: { id: "lead-p1" }, data: () => ({ source: "partner_application", phone: "010-1234-5678" }) }]);
    const res = await findDuplicateInTx(tx, phoneHash, phoneNorm, now, guardRef, null, { utm_source: "x" });
    expect(res.isDuplicate).toBe(false);
    expect(updateFn).not.toHaveBeenCalled();
  });

  it("b. 같은 전화 기존 partner_application + 새 고객 신청(source undefined) -> isDuplicate false & update 0회", async () => {
    const { tx, updateFn } = makeTx([{ id: "lead-p1", ref: { id: "lead-p1" }, data: () => ({ source: "partner_application", phone: "010-1234-5678" }) }]);
    const res = await findDuplicateInTx(tx, phoneHash, phoneNorm, now, guardRef, null, undefined);
    expect(res.isDuplicate).toBe(false);
    expect(updateFn).not.toHaveBeenCalled();
  });

  it("c. 기존 고객 문서(source home_tour) + 새 고객 신청 -> isDuplicate true & 기존 id 반환", async () => {
    const { tx, updateFn } = makeTx([{ id: "lead-c1", ref: { id: "lead-c1" }, data: () => ({ source: "home_tour", phone: "010-1234-5678" }) }]);
    const res = await findDuplicateInTx(tx, phoneHash, phoneNorm, now, guardRef, null, "home_tour");
    expect(res.isDuplicate).toBe(true);
    expect(res.docId).toBe("lead-c1");
    expect(updateFn).toHaveBeenCalledTimes(1);
  });

  it("d. 기존 고객 문서(source 객체) + 새 고객 신청 -> isDuplicate true(객체 source도 고객)", async () => {
    const { tx, updateFn } = makeTx([{ id: "lead-c2", ref: { id: "lead-c2" }, data: () => ({ source: { channel: "inflow" }, phone: "010-1234-5678" }) }]);
    const res = await findDuplicateInTx(tx, phoneHash, phoneNorm, now, guardRef, null, { utm_campaign: "promo" });
    expect(res.isDuplicate).toBe(true);
    expect(res.docId).toBe("lead-c2");
    expect(updateFn).toHaveBeenCalledTimes(1);
  });

  it("e. leadGuards가 partner_application 문서를 가리킴 + 새 고객 신청 -> false & update 0회", async () => {
    const { tx, updateFn } = makeTx([], { consultationId: "lead-p1", source: "partner_application" });
    const res = await findDuplicateInTx(tx, phoneHash, phoneNorm, now, guardRef, null, undefined);
    expect(res.isDuplicate).toBe(false);
    expect(res.guardFiltered).toBe(true);
    expect(updateFn).not.toHaveBeenCalled();
  });

  it("f. 기존 고객 문서 + 새 세컨드잡 지원서(partner_application) -> false & update 0회", async () => {
    const { tx, updateFn } = makeTx([{ id: "lead-c3", ref: { id: "lead-c3" }, data: () => ({ source: "home_tour", phone: "010-1234-5678" }) }]);
    const res = await findDuplicateInTx(tx, phoneHash, phoneNorm, now, guardRef, null, "partner_application");
    expect(res.isDuplicate).toBe(false);
    expect(updateFn).not.toHaveBeenCalled();
  });

  it("g. findLegacyLeadIdOutsideTx: 스캔 결과에 partner_application 문서만 있으면 고객 신청에 대해 null", async () => {
    mockColGetDocs = [{ id: "leg-p1", data: () => ({ source: "partner_application", phone: encryptLeadField("010-1234-5678") }) }];
    const thirtyDaysAgo = new Date(Date.now() - 30 * 86400000);
    const resultForCustomer = await findLegacyLeadIdOutsideTx("01012345678", thirtyDaysAgo, true, "home_tour");
    expect(resultForCustomer).toBeNull();
    const resultForPartner = await findLegacyLeadIdOutsideTx("01012345678", thirtyDaysAgo, true, "partner_application");
    expect(resultForPartner).toBe("leg-p1");
  });

  it("h. createConsultationAtomic에 sourceToken만 있고 source 없음 -> 저장 source는 home_tour", async () => {
    txCreatedDocs = []; mockColGetDocs = [];
    const res = await createConsultationAtomic({ phone: "010-1234-5678", name: "테스트고객", sourceToken: "shared-token-abc" });
    expect(res.isDuplicate).toBe(false);
    const createdConsultation = txCreatedDocs.find((d) => d.data && d.data.name);
    expect(createdConsultation).toBeDefined();
    expect(createdConsultation?.data.source).toBe("home_tour");
    expect(createdConsultation?.data.sourceToken).toBe("shared-token-abc");
  });
});
