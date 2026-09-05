import { describe, expect, it, vi, beforeEach } from "vitest";
import { exportPartnerSettlementCsv } from "./db/partnerSettlementExport.js";
import * as partnerReferralsDb from "./db/partnerReferrals.js";
import * as partnerBankAccountsDb from "./db/partnerBankAccounts.js";
import * as adminDb from "./db/admin.js";
import * as partnerSettingsDb from "./db/partnerSettings.js";
import { DEFAULT_COMMISSION } from "../shared/commissionDefaults.js";

describe("M35b: partnerSettlementExport CSV 정직화 검증", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(adminDb, "createAuditLog").mockResolvedValue({} as any);
    vi.spyOn(partnerSettingsDb, "getCommissionTiers").mockResolvedValue([
      { name: "Standard", rate: 0.10, minLeads: 0, perUnitKrw: DEFAULT_COMMISSION.perUnitKrw } as any,
    ]);
  });

  it("excludes usages from other months based on KST month boundaries", async () => {
    const mockCodes = [
      { id: "c1", code: "PARTNER_01", ownerId: "partner1", ownerName: "김철수", enabled: true, createdAt: new Date() },
      { id: "c2", code: "PARTNER_02", ownerId: "partner2", ownerName: "이영희", enabled: true, createdAt: new Date() },
    ];

    // 2026-08-31 14:59 UTC = 2026-08-31 23:59 KST (August)
    // 2026-08-31 15:30 UTC = 2026-09-01 00:30 KST (September)
    const mockUsages = [
      { id: "u1", referralCode: "PARTNER_01", createdAt: new Date("2026-08-31T14:59:00Z") },
      { id: "u2", referralCode: "PARTNER_01", createdAt: new Date("2026-08-31T15:30:00Z") },
      { id: "u3", referralCode: "PARTNER_02", createdAt: new Date("2026-09-10T09:00:00Z") },
      { id: "u4", referralCode: "PARTNER_02", createdAt: new Date("2026-10-01T00:00:00Z") },
    ];

    vi.spyOn(partnerReferralsDb, "listReferralCodes").mockResolvedValue(mockCodes as any);
    vi.spyOn(partnerReferralsDb, "listReferralUsages").mockResolvedValue(mockUsages as any);
    vi.spyOn(partnerBankAccountsDb, "getDecryptedBankAccountForExport").mockResolvedValue(null);

    const result = await exportPartnerSettlementCsv({
      year: 2026,
      month: 9,
      actorId: "test-admin",
    });

    expect(result.fileName).toBe("2026-09_코웨이_파트너스_원천징수명세서.csv");
    // u2 (September KST) and u3 (September KST) should be included; u1 (August) and u4 (October) excluded
    expect(result.csvContent).toContain("PARTNER_01");
    expect(result.csvContent).toContain("PARTNER_02");

    // CSV lines check
    const lines = result.csvContent.trim().split("\n");
    // header + 2 rows
    expect(lines.length).toBe(3);

    // PARTNER_01 should have exactly 1 usage in Sep
    expect(lines[1]).toContain(`"PARTNER_01","김철수","계좌 미등록 계좌 미등록",1,${DEFAULT_COMMISSION.perUnitKrw}`);
    // PARTNER_02 should have exactly 1 usage in Sep
    expect(lines[2]).toContain(`"PARTNER_02","이영희","계좌 미등록 계좌 미등록",1,${DEFAULT_COMMISSION.perUnitKrw}`);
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
      { name: "CustomTier", rate: 0.20, minLeads: 0, perUnitKrw: 250000 } as any,
    ]);

    const result = await exportPartnerSettlementCsv({
      year: 2026,
      month: 9,
      actorId: "test-admin",
    });
    expect(result.csvContent).toContain("250000");
  });
});
