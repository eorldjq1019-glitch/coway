import { describe, it, expect, vi, beforeEach } from "vitest";

const mockListReferralCodes = vi.fn().mockResolvedValue([]);
const mockGetMonthlySettlement = vi.fn();
const mockGetMonthProjection = vi.fn();
const mockGetCommissionTiers = vi.fn();

vi.mock("./partnerReferrals.js", () => ({
  listReferralCodes: () => mockListReferralCodes(),
}));

vi.mock("./partnerSettlements.js", () => ({
  getMonthlySettlement: (ym: string) => mockGetMonthlySettlement(ym),
}));

vi.mock("./settlementProjection.js", () => ({
  getMonthProjection: (ym: string, opts?: any) => mockGetMonthProjection(ym, opts),
}));

vi.mock("./partnerSettings.js", () => ({
  getCommissionTiers: () => mockGetCommissionTiers(),
  CommissionNotConfiguredError: class CommissionNotConfiguredError extends Error {},
}));

vi.mock("./partnerBankAccounts.js", () => ({
  getDecryptedBankAccountForExport: vi.fn().mockResolvedValue(null),
}));

vi.mock("./leadCrypto.js", () => ({
  decryptLeadField: (val: any) => val || "계좌 미등록",
}));

vi.mock("./partnerExportName.js", () => ({
  getPartnerRealName: vi.fn().mockResolvedValue(null),
}));

import { buildMonthSettlementRows } from "./partnerSettlementRows.js";
import { getDecryptedBankAccountForExport } from "./partnerBankAccounts.js";

describe("partnerSettlementRows", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetCommissionTiers.mockResolvedValue([{ id: "tier1" }]);
  });

  it("1. 미확정 달 빈 자료는 에러 없이 빈 rows 반환", async () => {
    mockGetMonthlySettlement.mockResolvedValue(null);
    mockGetMonthProjection.mockResolvedValue([]);

    const res = await buildMonthSettlementRows({ ym: "2026-08" });
    expect(res.rows).toEqual([]);
    expect(res.isConfirmedMonth).toBe(false);
  });

  it("2. 확정 달 빈 자료는 스냅샷 에러 throw (해당 월 포함)", async () => {
    mockGetMonthlySettlement.mockResolvedValue({ status: "confirmed" });
    mockGetMonthProjection.mockResolvedValue([]);

    await expect(buildMonthSettlementRows({ ym: "2026-08" })).rejects.toThrow("2026-08 스냅샷이 존재하지 않아");
  });

  it("3. 확정 달 저장 withholding이 재계산 값과 다를 때 저장값 유지 및 지방세 조정", async () => {
    mockGetMonthlySettlement.mockResolvedValue({ status: "confirmed" });
    mockGetMonthProjection.mockResolvedValue([
      {
        partnerCode: "P1",
        name: "홍길동",
        gross: 100000,
        withholding: 3500,
        net: 96500,
        status: "confirmed",
      },
    ]);

    const res = await buildMonthSettlementRows({ ym: "2026-08" });
    expect(res.rows.length).toBe(1);
    const r = res.rows[0];
    expect(r.grossAmount).toBe(100000);
    expect(r.incomeTax).toBe(3000);
    expect(r.localIncomeTax).toBe(500);
    expect(r.withholdingTotal).toBe(3500);
    expect(r.netPayout).toBe(96500);
  });

  it("4. 확정 달 분리된 incomeTax/localIncomeTax 저장값이 있으면 그대로 사용", async () => {
    mockGetMonthlySettlement.mockResolvedValue({ status: "confirmed" });
    mockGetMonthProjection.mockResolvedValue([
      {
        partnerCode: "P1",
        name: "홍길동",
        gross: 100000,
        incomeTax: 3200,
        localIncomeTax: 400,
        withholding: 3600,
        net: 96400,
        status: "confirmed",
      },
    ]);

    const res = await buildMonthSettlementRows({ ym: "2026-08" });
    const r = res.rows[0];
    expect(r.incomeTax).toBe(3200);
    expect(r.localIncomeTax).toBe(400);
    expect(r.withholdingTotal).toBe(3600);
    expect(r.netPayout).toBe(96400);
  });

  it("5. 미확정 달은 computeWithholding으로 세금 계산", async () => {
    mockGetMonthlySettlement.mockResolvedValue(null);
    mockGetMonthProjection.mockResolvedValue([
      {
        partnerCode: "P1",
        name: "홍길동",
        gross: 100000,
        status: "draft",
      },
    ]);

    const res = await buildMonthSettlementRows({ ym: "2026-08" });
    const r = res.rows[0];
    expect(r.incomeTax).toBe(3000);
    expect(r.localIncomeTax).toBe(300);
    expect(r.withholdingTotal).toBe(3300);
    expect(r.netPayout).toBe(96700);
  });

  it("6. 스냅샷 계좌번호와 라이브 계좌번호가 일치하면 예금주 채움, 불일치하면 빈칸", async () => {
    mockGetMonthlySettlement.mockResolvedValue(null);
    mockListReferralCodes.mockResolvedValue([
      { code: "P1", ownerConsultationId: "lead-1" },
      { code: "P2", ownerConsultationId: "lead-2" },
    ]);
    mockGetMonthProjection.mockResolvedValue([
      {
        partnerCode: "P1",
        name: "홍길동",
        gross: 100000,
        bankName: "국민은행",
        accountNumber: "123-456",
      },
      {
        partnerCode: "P2",
        name: "이순신",
        gross: 100000,
        bankName: "신한은행",
        accountNumber: "123-456",
      },
    ]);

    vi.mocked(getDecryptedBankAccountForExport).mockImplementation(async (id: string) => {
      if (id === "lead-1") {
        return { bankName: "국민은행", accountNumber: "123-456", accountHolder: "홍길동" };
      }
      if (id === "lead-2") {
        return { bankName: "신한은행", accountNumber: "999-999", accountHolder: "김철수" };
      }
      return null;
    });

    const res = await buildMonthSettlementRows({ ym: "2026-08" });
    expect(res.rows).toHaveLength(2);
    expect(res.rows[0].accountHolder).toBe("홍길동");
    expect(res.rows[1].accountHolder).toBe("");
  });
});
