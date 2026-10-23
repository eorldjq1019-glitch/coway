import { describe, expect, it, vi, beforeEach } from "vitest";
import { exportPartnerSettlementCsv, getMonthlySettlementSummary } from "./db/partnerSettlementExport.js";
import { clearProjectionCache } from "./db/settlementProjection.js";
import * as partnerReferralsDb from "./db/partnerReferrals.js";
import * as partnerBankAccountsDb from "./db/partnerBankAccounts.js";
import * as adminDb from "./db/admin.js";
import * as partnerSettingsDb from "./db/partnerSettings.js";
import { DEFAULT_COMMISSION } from "../shared/commissionDefaults.js";

const partnerSettlementsStore: Record<string, any> = {};

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn((colName: string) => {
      if (colName === "partnerSettlements") {
        const createQuery = () => {
          const filters: Array<{ field: string; val: any }> = [];
          let limitNum = 500;
          let afterId: string | null = null;
          let orderField: any = null;
          const query: any = {
            where: vi.fn((f: string, op: string, v: any) => { filters.push({ field: f, val: v }); return query; }),
            limit: vi.fn((num: number) => { limitNum = num; return query; }),
            orderBy: vi.fn((f?: any) => { orderField = f; return query; }),
            startAfter: vi.fn((lastDocOrId: any) => {
              afterId = typeof lastDocOrId === "string" ? lastDocOrId : (lastDocOrId?.id ?? null);
              return query;
            }),
            get: vi.fn().mockImplementation(async () => {
              let entries = Object.entries(partnerSettlementsStore).filter(([_, d]) => {
                return filters.every((f) => d && d[f.field] === f.val);
              });
              const isDocId = !orderField || (typeof orderField === "object" && typeof (orderField as any)?.isEqual === "function") || String(orderField).includes("documentId") || orderField === "__name__";
              if (isDocId) {
                entries.sort((a, b) => a[0].localeCompare(b[0]));
              } else {
                entries = entries.filter(([_, d]) => d && d[orderField] !== undefined).sort((a, b) => {
                  const valA = a[1]?.[orderField];
                  const valB = b[1]?.[orderField];
                  return String(valA).localeCompare(String(valB));
                });
              }
              if (afterId) {
                const idx = entries.findIndex(([id]) => id === afterId);
                if (idx >= 0) entries = entries.slice(idx + 1);
              }
              const paged = entries.slice(0, limitNum);
              const docs = paged.map(([id, d]) => ({
                id,
                data: () => d,
                ref: { id },
              }));
              return { docs, empty: docs.length === 0 };
            }),
          };
          return query;
        };
        return {
          where: vi.fn((field: string, op: string, val: any) => createQuery().where(field, op, val)),
          limit: vi.fn((num: number) => createQuery().limit(num)),
          orderBy: vi.fn((field?: any) => createQuery().orderBy(field)),
          get: vi.fn(async () => createQuery().get()),
        };
      }
      return {
        doc: vi.fn(() => ({ get: vi.fn(async () => ({ exists: false })), set: vi.fn() })),
        where: vi.fn(() => ({ get: vi.fn(async () => ({ docs: [], empty: true })), limit: vi.fn(() => ({ get: vi.fn(async () => ({ docs: [], empty: true })) })) })),
        limit: vi.fn(() => ({ get: vi.fn(async () => ({ docs: [], empty: true })) })),
        get: vi.fn(async () => ({ docs: [], empty: true })),
      };
    }),
  },
}));

describe("M35b: partnerSettlementExport CSV 정직화 검증", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    clearProjectionCache();
    for (const k of Object.keys(partnerSettlementsStore)) delete partnerSettlementsStore[k];
    vi.spyOn(adminDb, "createAuditLog").mockResolvedValue({} as any);
    vi.spyOn(partnerSettingsDb, "getCommissionTable").mockImplementation(async () => partnerSettingsDb.getCommissionTiers() as any);
    vi.spyOn(partnerSettingsDb, "getCommissionTiers").mockResolvedValue([
      { track: "contract", minCount: 0, perUnitKrw: DEFAULT_COMMISSION.perUnitKrw, label: "T1" },
      { track: "referral", minCount: 0, perUnitKrw: 50000, label: "R1" },
    ] as any);
  });

  it("excludes usages from other months based on KST month boundaries", async () => {
    const mockCodes = [
      { id: "c1", code: "PARTNER_01", ownerId: "partner1", ownerName: "김철수", enabled: true, createdAt: new Date() },
      { id: "c2", code: "PARTNER_02", ownerId: "partner2", ownerName: "이영희", enabled: true, createdAt: new Date() },
    ];

    const mockUsages = [
      { id: "u1", referralCode: "PARTNER_01", createdAt: new Date("2026-08-31T14:59:00Z") },
      { id: "u2", referralCode: "PARTNER_01", createdAt: new Date("2026-08-31T15:30:00Z") },
      { id: "u3", referralCode: "PARTNER_02", createdAt: new Date("2026-09-10T09:00:00Z") },
      { id: "u4", referralCode: "PARTNER_02", createdAt: new Date("2026-10-01T00:00:00Z") },
    ];

    vi.spyOn(partnerReferralsDb, "listReferralCodes").mockResolvedValue(mockCodes as any);
    vi.spyOn(partnerReferralsDb, "listReferralUsages").mockResolvedValue(mockUsages as any);
    vi.spyOn(partnerBankAccountsDb, "getDecryptedBankAccountForExport").mockResolvedValue(null);

    partnerSettlementsStore["p1"] = {
      yearMonth: "2026-09", partnerId: "partner1", code: "PARTNER_01", status: "confirmed",
      snapshot: { partnerId: "partner1", code: "PARTNER_01", partnerName: "김철수", bankName: "계좌 미등록", accountNumber: "계좌 미등록", usageCount: 1, grossAmount: DEFAULT_COMMISSION.perUnitKrw, netPayout: 174060 },
    };
    partnerSettlementsStore["p2"] = {
      yearMonth: "2026-09", partnerId: "partner2", code: "PARTNER_02", status: "confirmed",
      snapshot: { partnerId: "partner2", code: "PARTNER_02", partnerName: "이영희", bankName: "계좌 미등록", accountNumber: "계좌 미등록", usageCount: 1, grossAmount: DEFAULT_COMMISSION.perUnitKrw, netPayout: 174060 },
    };

    const result = await exportPartnerSettlementCsv({
      year: 2026,
      month: 9,
      actorId: "test-admin",
    });

    expect(result.fileName).toBe("2026-09_코웨이_파트너스_원천징수명세서.csv");
    expect(result.csvContent).toContain("지방소득세(소득세의 10%),실지급액");
    expect(result.csvContent).not.toContain("지방소득세(0.3%)");
    expect(result.csvContent).not.toContain("실수령액(96.7%)");
    expect(result.csvContent).toContain("PARTNER_01");
    expect(result.csvContent).toContain("PARTNER_02");

    const lines = result.csvContent.trim().split("\n");
    expect(lines.length).toBe(3);

    expect(lines[1]).toContain(`"PARTNER_01","김철수","계좌 미등록 계좌 미등록","",1,${DEFAULT_COMMISSION.perUnitKrw}`);
    expect(lines[2]).toContain(`"PARTNER_02","이영희","계좌 미등록 계좌 미등록","",1,${DEFAULT_COMMISSION.perUnitKrw}`);

    const headerColCount = lines[0].split(",").length;
    for (const line of lines) {
      expect(line.split(",").length).toBe(headerColCount);
    }
  });

  it("marks unregistered accounts as '계좌 미등록', returns summary, and decrypts registered accounts", async () => {
    const mockCodes = [
      { id: "c1", code: "CODE_WITH_BANK", ownerId: "user_registered", ownerName: "등록자", enabled: true },
      { id: "c2", code: "CODE_NO_BANK", ownerId: "user_unregistered", ownerName: "미등록자", enabled: true },
    ];

    const mockUsages = [
      { id: "u1", referralCode: "CODE_WITH_BANK", createdAt: new Date("2026-09-05T00:00:00Z") },
      { id: "u2", referralCode: "CODE_NO_BANK", createdAt: new Date("2026-09-06T00:00:00Z") },
    ];

    vi.spyOn(partnerReferralsDb, "listReferralCodes").mockResolvedValue(mockCodes as any);
    vi.spyOn(partnerReferralsDb, "listReferralUsages").mockResolvedValue(mockUsages as any);

    vi.spyOn(partnerBankAccountsDb, "getDecryptedBankAccountForExport").mockImplementation(async (partnerId) => {
      if (partnerId === "user_registered") {
        return { bankName: "신한은행", accountNumber: "110-123-456789" };
      }
      return null;
    });

    partnerSettlementsStore["p1"] = {
      yearMonth: "2026-09", partnerId: "user_registered", code: "CODE_WITH_BANK", status: "confirmed",
      snapshot: { partnerId: "user_registered", code: "CODE_WITH_BANK", partnerName: "등록자", bankName: "계좌 미등록", accountNumber: "계좌 미등록", usageCount: 1, grossAmount: DEFAULT_COMMISSION.perUnitKrw, netPayout: 174060 },
    };
    partnerSettlementsStore["p2"] = {
      yearMonth: "2026-09", partnerId: "user_unregistered", code: "CODE_NO_BANK", status: "confirmed",
      snapshot: { partnerId: "user_unregistered", code: "CODE_NO_BANK", partnerName: "미등록자", bankName: "계좌 미등록", accountNumber: "계좌 미등록", usageCount: 1, grossAmount: DEFAULT_COMMISSION.perUnitKrw, netPayout: 174060 },
    };

    const result = await exportPartnerSettlementCsv({
      year: 2026,
      month: 9,
      actorId: "test-admin",
    });

    expect(result.unregisterCount).toBe(1);
    expect(result.summary).toBe("미등록 1명");
    expect(result.csvContent).toContain("신한은행 110-123-456789");
    expect(result.csvContent).toContain("계좌 미등록 계좌 미등록");
  });

  it("preserves stored withholding and net in monthly CSV when confirmed month stored withholding differs from recomputed", async () => {
    const mockCodes = [
      { id: "c1", code: "PARTNER_STORED", ownerId: "partner_s", ownerName: "저장파트너", enabled: true, createdAt: new Date() },
    ];
    vi.spyOn(partnerReferralsDb, "listReferralCodes").mockResolvedValue(mockCodes as any);
    vi.spyOn(partnerBankAccountsDb, "getDecryptedBankAccountForExport").mockResolvedValue(null);

    partnerSettlementsStore["p_stored"] = {
      yearMonth: "2026-09", partnerId: "partner_s", code: "PARTNER_STORED", status: "confirmed",
      snapshot: { partnerId: "partner_s", code: "PARTNER_STORED", partnerName: "저장파트너", bankName: "계좌 미등록", accountNumber: "계좌 미등록", usageCount: 1, grossAmount: 100000, withholding: 3500, netPayout: 96500 },
    };

    const result = await exportPartnerSettlementCsv({
      year: 2026,
      month: 9,
      actorId: "test-admin",
    });

    expect(result.csvContent).toContain("PARTNER_STORED");
    expect(result.csvContent).toContain(",100000,3000,500,96500,");
  });

  it("never contains the old hardcoded '123-****-5678' string", async () => {
    const mockCodes = [
      { id: "c1", code: "CW9999", ownerId: "p9", ownerName: "테스트", enabled: true },
    ];
    const mockUsages = [
      { id: "u1", referralCode: "CW9999", createdAt: new Date("2026-09-01T12:00:00Z") },
    ];

    vi.spyOn(partnerReferralsDb, "listReferralCodes").mockResolvedValue(mockCodes as any);
    vi.spyOn(partnerReferralsDb, "listReferralUsages").mockResolvedValue(mockUsages as any);
    vi.spyOn(partnerBankAccountsDb, "getDecryptedBankAccountForExport").mockResolvedValue(null);

    partnerSettlementsStore["p1"] = {
      yearMonth: "2026-09", partnerId: "p9", code: "CW9999", status: "confirmed",
      snapshot: { partnerId: "p9", code: "CW9999", partnerName: "테스트", bankName: "계좌 미등록", accountNumber: "계좌 미등록", usageCount: 1, grossAmount: DEFAULT_COMMISSION.perUnitKrw, netPayout: 174060 },
    };

    const result = await exportPartnerSettlementCsv({
      year: 2026,
      month: 9,
      actorId: "test-admin",
    });

    expect(result.csvContent).not.toContain("123-****-5678");
    expect(result.csvContent).not.toContain("국민은행 123-****-5678");
  });

  it("dynamically adjusts unit commission when commission tiers change", async () => {
    const mockCodes = [
      { id: "c1", code: "CW_PRO", ownerId: "p_pro", ownerName: "프로파트너", enabled: true },
    ];
    const mockUsages = [
      { id: "u1", referralCode: "CW_PRO", createdAt: new Date("2026-09-02T10:00:00Z") },
    ];
    vi.spyOn(partnerReferralsDb, "listReferralCodes").mockResolvedValue(mockCodes as any);
    vi.spyOn(partnerReferralsDb, "listReferralUsages").mockResolvedValue(mockUsages as any);
    vi.spyOn(partnerBankAccountsDb, "getDecryptedBankAccountForExport").mockResolvedValue(null);
    vi.spyOn(partnerSettingsDb, "getCommissionTiers").mockResolvedValue([
      { name: "CustomTier", rate: 0.20, minLeads: 0, perUnitKrw: 250000, track: "contract" } as any,
      { track: "referral", minCount: 0, perUnitKrw: 50000, label: "R1" } as any,
    ]);

    partnerSettlementsStore["p1"] = {
      yearMonth: "2026-09", partnerId: "p_pro", code: "CW_PRO", status: "confirmed",
      snapshot: { partnerId: "p_pro", code: "CW_PRO", partnerName: "프로파트너", bankName: "계좌 미등록", accountNumber: "계좌 미등록", usageCount: 1, grossAmount: 250000, netPayout: 241750 },
    };

    const result = await exportPartnerSettlementCsv({
      year: 2026,
      month: 9,
      actorId: "test-admin",
    });
    expect(result.csvContent).toContain("250000");
  });

  it("returns configured: false without throwing when commission tiers are unconfigured", async () => {
    vi.spyOn(partnerReferralsDb, "listReferralCodes").mockResolvedValue([]);
    vi.spyOn(partnerReferralsDb, "listReferralUsages").mockResolvedValue([]);
    vi.spyOn(partnerSettingsDb, "getCommissionTiers").mockRejectedValue(
      new partnerSettingsDb.CommissionNotConfiguredError("수수료 CMS 미설정")
    );

    const summary = await getMonthlySettlementSummary("2026-09");
    expect(summary).toEqual({ configured: false });
  });

  it("returns configured: false when commission tiers are unconfigured even with referral usages", async () => {
    const mockCodes = [
      { id: "c1", code: "CW_TEST", ownerId: "p_test", ownerName: "테스트파트너", enabled: true },
    ];
    const mockUsages = [
      { id: "u1", referralCode: "CW_TEST", consultationId: "cid1", createdAt: new Date("2026-09-02T10:00:00Z") },
    ];
    vi.spyOn(partnerReferralsDb, "listReferralCodes").mockResolvedValue(mockCodes as any);
    vi.spyOn(partnerReferralsDb, "listReferralUsages").mockResolvedValue(mockUsages as any);
    vi.spyOn(partnerSettingsDb, "getCommissionTiers").mockResolvedValue([] as any);

    const summary = await getMonthlySettlementSummary("2026-09");
    expect(summary).toEqual({ configured: false });
  });

  it("returns summary data when commission tiers are configured", async () => {
    const mockCodes = [
      { id: "c1", code: "CW_TEST", ownerId: "p_test", ownerName: "테스트파트너", enabled: true },
    ];
    vi.spyOn(partnerReferralsDb, "listReferralCodes").mockResolvedValue(mockCodes as any);
    vi.spyOn(partnerReferralsDb, "listReferralUsages").mockResolvedValue([]);
    vi.spyOn(partnerSettingsDb, "getCommissionTiers").mockResolvedValue([
      { name: "DefaultTier", rate: 0.1, minLeads: 0, perUnitKrw: 100000, track: "contract" } as any,
      { track: "referral", minCount: 0, perUnitKrw: 30000, label: "R1" } as any,
    ]);

    const summary = await getMonthlySettlementSummary("2026-09");
    expect(summary).toHaveProperty("totalDeals", 0);
    expect(summary).toHaveProperty("records");
  });

  it("escapes formula injection characters and quotes in partnerName for monthly CSV", async () => {
    const formulaNames = [
      { name: "=SUM(1+1)", expected: `"'=SUM(1+1)"` },
      { name: "+1", expected: `"'+1"` },
      { name: "-1", expected: `"'-1"` },
      { name: "@x", expected: `"'@x"` },
      { name: "\tx", expected: `"'\tx"` },
      { name: "\rx", expected: `"'\rx"` },
      { name: 'a"b', expected: '"a""b"' },
      { name: "일반이름", expected: '"일반이름"' },
    ];
    for (let i = 0; i < formulaNames.length; i++) {
      const item = formulaNames[i];
      partnerSettlementsStore[`p_${i}`] = {
        yearMonth: "2026-09",
        partnerId: `p_${i}`,
        code: `CODE_${i}`,
        status: "confirmed",
        snapshot: {
          partnerId: `p_${i}`,
          code: `CODE_${i}`,
          partnerName: item.name,
          bankName: "국민은행",
          accountNumber: "123-456",
          usageCount: 1,
          grossAmount: 50000,
          netPayout: 48350,
        },
      };
    }
    const result = await exportPartnerSettlementCsv({
      year: 2026,
      month: 9,
      actorId: "test-admin",
    });
    for (const item of formulaNames) {
      expect(result.csvContent).toContain(item.expected);
    }
    expect(result.csvContent).toContain(",1,50000,");
  });

  describe("PL-B3b-2: monthly export audit log partnerCodes", () => {
    it("2명 역순 입력 -> ['A1', 'B2'] 정렬", async () => {
      partnerSettlementsStore["p_b"] = {
        yearMonth: "2026-09",
        partnerId: "p_b",
        code: "B2",
        status: "confirmed",
        snapshot: { partnerId: "p_b", code: "B2", partnerName: "파트너B", usageCount: 1, grossAmount: 10000, netPayout: 9670 },
      };
      partnerSettlementsStore["p_a"] = {
        yearMonth: "2026-09",
        partnerId: "p_a",
        code: "A1",
        status: "confirmed",
        snapshot: { partnerId: "p_a", code: "A1", partnerName: "파트너A", usageCount: 1, grossAmount: 10000, netPayout: 9670 },
      };
      await exportPartnerSettlementCsv({ year: 2026, month: 9, actorId: "test-admin" });
      const lastCall = vi.mocked(adminDb.createAuditLog).mock.calls.at(-1)?.[0];
      expect(lastCall?.afterJson?.partnerCodes).toEqual(["A1", "B2"]);
    });

    it("중복 코드 입력 시 중복 제거", async () => {
      partnerSettlementsStore["p_1"] = {
        yearMonth: "2026-09",
        partnerId: "p_1",
        code: "DUP1",
        status: "confirmed",
        snapshot: { partnerId: "p_1", code: "DUP1", partnerName: "파트너1", usageCount: 1, grossAmount: 10000, netPayout: 9670 },
      };
      partnerSettlementsStore["p_2"] = {
        yearMonth: "2026-09",
        partnerId: "p_2",
        code: "DUP1",
        status: "confirmed",
        snapshot: { partnerId: "p_2", code: "DUP1", partnerName: "파트너2", usageCount: 1, grossAmount: 10000, netPayout: 9670 },
      };
      await exportPartnerSettlementCsv({ year: 2026, month: 9, actorId: "test-admin" });
      const lastCall = vi.mocked(adminDb.createAuditLog).mock.calls.at(-1)?.[0];
      expect(lastCall?.afterJson?.partnerCodes).toEqual(["DUP1"]);
    });

    it("정확히 500명 -> 500개·partnerCodesTruncated 키 없음", async () => {
      for (let i = 0; i < 500; i++) {
        const code = `CODE_${String(i).padStart(4, "0")}`;
        partnerSettlementsStore[`p_${i}`] = {
          yearMonth: "2026-09",
          partnerId: `p_${i}`,
          code,
          status: "confirmed",
          snapshot: { partnerId: `p_${i}`, code, partnerName: `P${i}`, usageCount: 1, grossAmount: 10000, netPayout: 9670 },
        };
      }
      await exportPartnerSettlementCsv({ year: 2026, month: 9, actorId: "test-admin" });
      const lastCall = vi.mocked(adminDb.createAuditLog).mock.calls.at(-1)?.[0];
      expect(lastCall?.afterJson?.partnerCodes?.length).toBe(500);
      expect("partnerCodesTruncated" in (lastCall?.afterJson || {})).toBe(false);
    });

    it("501명 -> 앞 500개(정렬 기준)·partnerCodesTruncated: true", async () => {
      for (let i = 0; i < 501; i++) {
        const code = `CODE_${String(i).padStart(4, "0")}`;
        partnerSettlementsStore[`p_${i}`] = {
          yearMonth: "2026-09",
          partnerId: `p_${i}`,
          code,
          status: "confirmed",
          snapshot: { partnerId: `p_${i}`, code, partnerName: `P${i}`, usageCount: 1, grossAmount: 10000, netPayout: 9670 },
        };
      }
      await exportPartnerSettlementCsv({ year: 2026, month: 9, actorId: "test-admin" });
      const lastCall = vi.mocked(adminDb.createAuditLog).mock.calls.at(-1)?.[0];
      expect(lastCall?.afterJson?.partnerCodes?.length).toBe(500);
      expect(lastCall?.afterJson?.partnerCodes[0]).toBe("CODE_0000");
      expect(lastCall?.afterJson?.partnerCodes[499]).toBe("CODE_0499");
      expect(lastCall?.afterJson?.partnerCodesTruncated).toBe(true);
    });
  });
});
