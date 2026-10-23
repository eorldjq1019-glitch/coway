import { describe, it, expect, vi, beforeEach } from "vitest";

const mockCreateAuditLog = vi.fn();
const mockListReferralCodes = vi.fn();
const mockGetMonthlySettlement = vi.fn();
const mockGetMonthProjection = vi.fn();
const mockGetCommissionTiers = vi.fn();

vi.mock("./admin.js", () => ({
  createAuditLog: (...args: any[]) => mockCreateAuditLog(...args),
}));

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
}));

vi.mock("./partnerBankAccounts.js", () => ({
  getDecryptedBankAccountForExport: vi.fn().mockResolvedValue(null),
}));

vi.mock("./leadCrypto.js", () => ({
  decryptLeadField: (val: any) => val || "계좌 미등록",
}));

vi.mock("./partnerExportName.js", async () => ({
  ...(await vi.importActual<typeof import("./partnerExportName.js")>("./partnerExportName.js")),
  getPartnerRealName: vi.fn().mockResolvedValue(null),
}));

import { exportPartnerSettlementRangeCsv } from "./partnerSettlementRangeExport.js";
import { settlementExportRouter } from "../routers/settlementExportRouter.js";

describe("partnerSettlementRangeExport", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetCommissionTiers.mockResolvedValue([{ id: "tier1" }]);
  });

  it("1. 2개월 정산 내역 내보내기 시 소계 줄과 전체 합계 줄이 정확히 포함되고 파일명·감사로그 1건 생성", async () => {
    mockGetMonthlySettlement.mockImplementation(async (ym: string) => ({
      status: "confirmed",
    }));

    mockListReferralCodes.mockResolvedValue([
      { code: "PARTNER_A", partnerName: "홍길동" },
    ]);

    mockGetMonthProjection.mockImplementation(async (ym: string) => {
      if (ym === "2026-08") {
        return [
          {
            partnerCode: "PARTNER_A",
            name: "홍길동",
            bankName: "국민은행",
            accountNumber: "123-456",
            usageCount: 2,
            contracts: 2,
            referrals: 0,
            gross: 1000000,
            status: "confirmed",
          },
        ];
      }
      if (ym === "2026-09") {
        return [
          {
            partnerCode: "PARTNER_A",
            name: "홍길동",
            bankName: "국민은행",
            accountNumber: "123-456",
            usageCount: 1,
            contracts: 1,
            referrals: 0,
            gross: 500000,
            status: "paid",
          },
        ];
      }
      return [];
    });

    const result = await exportPartnerSettlementRangeCsv({
      fromYm: "2026-08",
      toYm: "2026-09",
      actorId: "president-1",
      actorEmail: "pres@coway.test",
    });

    expect(result.fileName).toBe("2026-08~2026-09_코웨이_세컨드잡_정산내역.csv");
    expect(result.recordCount).toBe(2);

    const lines = result.csvContent.trim().split("\n");
    // Header + Aug data + Aug subtotal + Sep data + Sep subtotal + Grand total = 6 lines
    expect(lines.length).toBe(6);

    // Verify subtotal lines
    expect(result.csvContent).toContain('"8월 소계"');
    expect(result.csvContent).toContain('"9월 소계"');
    expect(result.csvContent).toContain('"전체 합계"');

    // Audit log should be written exactly 1 time
    expect(mockCreateAuditLog).toHaveBeenCalledTimes(1);
    expect(mockCreateAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({
        actorId: "president-1",
        action: "partner.tax_csv_export",
        entityId: "2026-08~2026-09",
      })
    );
  });

  it("2. 12개월 초과 조회 시 BAD_REQUEST 발생 및 감사 로그 쓰기 0회", async () => {
    await expect(
      exportPartnerSettlementRangeCsv({
        fromYm: "2025-01",
        toYm: "2026-02", // 14 months
        actorId: "president-1",
      })
    ).rejects.toThrow("최대 12개월");

    expect(mockCreateAuditLog).toHaveBeenCalledTimes(0);
  });

  it("3. 시작월 > 종료월일 경우 BAD_REQUEST 발생 및 감사 로그 쓰기 0회", async () => {
    await expect(
      exportPartnerSettlementRangeCsv({
        fromYm: "2026-10",
        toYm: "2026-08",
        actorId: "president-1",
      })
    ).rejects.toThrow("시작월이 종료월보다 클 수 없습니다");

    expect(mockCreateAuditLog).toHaveBeenCalledTimes(0);
  });

  it("4. 한 달이라도 실패하면 전체 실패 및 해당 월 메시지 표기, 감사 로그 0회", async () => {
    mockGetMonthlySettlement.mockResolvedValue({ status: "confirmed" });
    mockGetMonthProjection.mockImplementation(async (ym: string) => {
      if (ym === "2026-08") {
        return [{ partnerCode: "P1", gross: 100000, usageCount: 1, status: "confirmed" }];
      }
      if (ym === "2026-09") {
        return []; // 스냅샷 없음
      }
      return [];
    });

    await expect(
      exportPartnerSettlementRangeCsv({
        fromYm: "2026-08",
        toYm: "2026-09",
        actorId: "president-1",
      })
    ).rejects.toThrow("2026-09");

    expect(mockCreateAuditLog).toHaveBeenCalledTimes(0);
  });

  it("5. 권한 없는 역할(manager, agent) 호출 시 FORBIDDEN 발생 및 감사 로그 0회", async () => {
    const managerCaller = settlementExportRouter.createCaller({
      user: { openId: "mgr-1", role: "manager" },
    } as any);

    await expect(
      managerCaller.exportRange({
        fromYm: "2026-08",
        toYm: "2026-09",
      })
    ).rejects.toThrow("사장님(대표) 이상의 권한이 필요합니다.");

    expect(mockCreateAuditLog).toHaveBeenCalledTimes(0);
  });

  it("6. 기간 3개월 중 가운데 달 자료 없음(미확정) 시 성공 및 그 달 소계 0 포함", async () => {
    mockGetMonthlySettlement.mockImplementation(async (ym: string) => {
      if (ym === "2026-07" || ym === "2026-09") return { status: "confirmed" };
      return null;
    });

    mockListReferralCodes.mockResolvedValue([
      { code: "PARTNER_A", partnerName: "홍길동" },
    ]);

    mockGetMonthProjection.mockImplementation(async (ym: string) => {
      if (ym === "2026-07") {
        return [{ partnerCode: "PARTNER_A", gross: 100000, usageCount: 1, status: "confirmed" }];
      }
      if (ym === "2026-08") {
        return [];
      }
      if (ym === "2026-09") {
        return [{ partnerCode: "PARTNER_A", gross: 200000, usageCount: 1, status: "confirmed" }];
      }
      return [];
    });

    const result = await exportPartnerSettlementRangeCsv({
      fromYm: "2026-07",
      toYm: "2026-09",
      actorId: "president-1",
    });

    expect(result.recordCount).toBe(2);
    expect(result.csvContent).toContain('"7월 소계"');
    expect(result.csvContent).toContain('"8월 소계",,,,,0,0,0,0,0,0,');
    expect(result.csvContent).toContain('"9월 소계"');
    expect(result.csvContent).toContain('"전체 합계"');
    expect(mockCreateAuditLog).toHaveBeenCalledTimes(1);

    const lines = result.csvContent.trim().split("\n");
    const headerColCount = lines[0].split(",").length;
    for (const line of lines) {
      expect(line.split(",").length).toBe(headerColCount);
    }
  });

  it("7. 확정 달 저장 withholding이 재계산 값과 다를 때 저장값이 CSV에 반영", async () => {
    mockGetMonthlySettlement.mockResolvedValue({ status: "confirmed" });
    mockListReferralCodes.mockResolvedValue([{ code: "PARTNER_A" }]);
    mockGetMonthProjection.mockResolvedValue([
      {
        partnerCode: "PARTNER_A",
        name: "홍길동",
        gross: 100000,
        withholding: 3500,
        net: 96500,
        status: "confirmed",
      },
    ]);

    const result = await exportPartnerSettlementRangeCsv({
      fromYm: "2026-08",
      toYm: "2026-08",
      actorId: "president-1",
    });

    expect(result.csvContent).toContain(",100000,3000,500,3500,96500,");
    expect(mockCreateAuditLog).toHaveBeenCalledTimes(1);
  });

  describe("PL-B3b-2: range export audit log partnerCodes", () => {
    it("2명 역순 입력 -> ['A1', 'B2'] 정렬", async () => {
      mockGetMonthlySettlement.mockResolvedValue({ status: "confirmed" });
      mockListReferralCodes.mockResolvedValue([
        { code: "B2", partnerName: "파트너B" },
        { code: "A1", partnerName: "파트너A" },
      ]);
      mockGetMonthProjection.mockResolvedValue([
        { partnerCode: "B2", name: "파트너B", gross: 10000, usageCount: 1, status: "confirmed" },
        { partnerCode: "A1", name: "파트너A", gross: 10000, usageCount: 1, status: "confirmed" },
      ]);

      await exportPartnerSettlementRangeCsv({
        fromYm: "2026-08",
        toYm: "2026-08",
        actorId: "president-1",
      });

      const lastCall = mockCreateAuditLog.mock.calls.at(-1)?.[0];
      expect(lastCall?.afterJson?.partnerCodes).toEqual(["A1", "B2"]);
    });

    it("기간 3개월에 같은 코드 반복 -> 중복 제거", async () => {
      mockGetMonthlySettlement.mockResolvedValue({ status: "confirmed" });
      mockListReferralCodes.mockResolvedValue([
        { code: "COMMON_1", partnerName: "공통" },
      ]);
      mockGetMonthProjection.mockImplementation(async (ym: string) => [
        { partnerCode: "COMMON_1", name: "공통", gross: 10000, usageCount: 1, status: "confirmed" },
      ]);

      await exportPartnerSettlementRangeCsv({
        fromYm: "2026-07",
        toYm: "2026-09",
        actorId: "president-1",
      });

      const lastCall = mockCreateAuditLog.mock.calls.at(-1)?.[0];
      expect(lastCall?.afterJson?.partnerCodes).toEqual(["COMMON_1"]);
    });

    it("정확히 500명 -> 500개·partnerCodesTruncated 키 없음", async () => {
      mockGetMonthlySettlement.mockResolvedValue({ status: "confirmed" });
      const codes = Array.from({ length: 500 }, (_, i) => ({
        code: `CODE_${String(i).padStart(4, "0")}`,
        partnerName: `P${i}`,
      }));
      mockListReferralCodes.mockResolvedValue(codes);
      mockGetMonthProjection.mockResolvedValue(
        codes.map((c) => ({
          partnerCode: c.code,
          name: c.partnerName,
          gross: 10000,
          usageCount: 1,
          status: "confirmed",
        }))
      );

      await exportPartnerSettlementRangeCsv({
        fromYm: "2026-08",
        toYm: "2026-08",
        actorId: "president-1",
      });

      const lastCall = mockCreateAuditLog.mock.calls.at(-1)?.[0];
      expect(lastCall?.afterJson?.partnerCodes?.length).toBe(500);
      expect("partnerCodesTruncated" in (lastCall?.afterJson || {})).toBe(false);
    });

    it("501명 -> 앞 500개(정렬 기준)·partnerCodesTruncated: true", async () => {
      mockGetMonthlySettlement.mockResolvedValue({ status: "confirmed" });
      const codes = Array.from({ length: 501 }, (_, i) => ({
        code: `CODE_${String(i).padStart(4, "0")}`,
        partnerName: `P${i}`,
      }));
      mockListReferralCodes.mockResolvedValue(codes);
      mockGetMonthProjection.mockResolvedValue(
        codes.map((c) => ({
          partnerCode: c.code,
          name: c.partnerName,
          gross: 10000,
          usageCount: 1,
          status: "confirmed",
        }))
      );

      await exportPartnerSettlementRangeCsv({
        fromYm: "2026-08",
        toYm: "2026-08",
        actorId: "president-1",
      });

      const lastCall = mockCreateAuditLog.mock.calls.at(-1)?.[0];
      expect(lastCall?.afterJson?.partnerCodes?.length).toBe(500);
      expect(lastCall?.afterJson?.partnerCodes[0]).toBe("CODE_0000");
      expect(lastCall?.afterJson?.partnerCodes[499]).toBe("CODE_0499");
      expect(lastCall?.afterJson?.partnerCodesTruncated).toBe(true);
    });
  });

  it("8. escapes formula injection characters and quotes in partnerName for range CSV", async () => {
    mockGetMonthlySettlement.mockResolvedValue({ status: "confirmed" });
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
    mockListReferralCodes.mockResolvedValue(
      formulaNames.map((item, idx) => ({
        code: `P_${idx}`,
        partnerName: item.name,
      }))
    );
    mockGetMonthProjection.mockResolvedValue(
      formulaNames.map((item, idx) => ({
        partnerCode: `P_${idx}`,
        name: item.name,
        bankName: "국민은행",
        accountNumber: "123-456",
        gross: 100000,
        usageCount: 2,
        status: "confirmed",
      }))
    );

    const result = await exportPartnerSettlementRangeCsv({
      fromYm: "2026-08",
      toYm: "2026-08",
      actorId: "president-1",
    });

    for (const item of formulaNames) {
      expect(result.csvContent).toContain(item.expected);
    }
    expect(result.csvContent).toContain(",2,100000,");
    expect(mockCreateAuditLog).toHaveBeenCalledTimes(1);
  });
});
