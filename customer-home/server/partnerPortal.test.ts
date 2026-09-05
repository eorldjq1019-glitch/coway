import { describe, expect, it, vi, beforeEach } from "vitest";

const mockConsultationDocs = [
  { id: "lead_a1", referralCode: "CODE_A", name: "홍길동", phone: "01012345678", status: "contract" },
  { id: "lead_a2", referralCode: "CODE_A", name: "김철수", phone: "01087654321", status: "new" },
  { id: "lead_b1", referralCode: "CODE_B", name: "이영희", phone: "01099998888", status: "contract" },
];

const mockPartnerSettlementDocs = [
  {
    id: "2026-08_partner_a",
    partnerId: "partner_a",
    yearMonth: "2026-08",
    contractsCount: 1,
    estimated: 180000,
    hqAmount: 174060,
    withholdingTax: 5940,
    status: "confirmed",
    confirmedAt: { toDate: () => new Date("2026-08-31T00:00:00Z") },
    paidAt: null,
  },
  {
    id: "2026-08_partner_b",
    partnerId: "partner_b",
    yearMonth: "2026-08",
    contractsCount: 5,
    estimated: 900000,
    hqAmount: 870300,
    withholdingTax: 29700,
    status: "paid",
    confirmedAt: { toDate: () => new Date("2026-08-31T00:00:00Z") },
    paidAt: { toDate: () => new Date("2026-09-05T00:00:00Z") },
  },
];

vi.mock("./_core/firestore.js", () => {
  return {
    firestore: {
      collection: vi.fn((collName: string) => {
        let docs: any[] = [];
        if (collName === "consultationRequests") {
          docs = [...mockConsultationDocs];
        } else if (collName === "partnerSettlements") {
          docs = [...mockPartnerSettlementDocs];
        }

        const buildQuery = (currentDocs: any[]) => ({
          where: vi.fn((field: string, op: string, val: any) => {
            const filtered = currentDocs.filter((d) => op === "==" && d[field] === val);
            return buildQuery(filtered);
          }),
          orderBy: vi.fn((field: string, dir: string) => {
            const sorted = [...currentDocs].sort((a, b) => {
              if (dir === "desc") return b[field] > a[field] ? 1 : -1;
              return a[field] > b[field] ? 1 : -1;
            });
            return buildQuery(sorted);
          }),
          limit: vi.fn((lim: number) => buildQuery(currentDocs.slice(0, lim))),
          get: vi.fn(async () => ({
            size: currentDocs.length,
            docs: currentDocs.map((d) => ({
              id: d.id,
              data: () => d,
            })),
          })),
        });

        return buildQuery(docs);
      }),
    },
  };
});

let mockTiers = [{ name: "Standard", rate: 0.1, minLeads: 0, perUnitKrw: 180000 }];

vi.mock("./db/partnerSettings.js", () => ({
  getCommissionTiers: vi.fn(async () => mockTiers),
}));

import { getPartnerPortalSummary, getPartnerPortalInbox } from "./db/partnerPortal.js";

describe("M54-B: Partner Portal isolation and dynamic commission", () => {
  beforeEach(() => {
    mockTiers = [{ name: "Standard", rate: 0.1, minLeads: 0, perUnitKrw: 180000 }];
  });

  it("isolates partner settlements: partner A gets only partner A data with zero leaks from partner B", async () => {
    const summary = await getPartnerPortalSummary("partner_a", "CODE_A", "branch-1");

    expect(summary.partnerId).toBe("partner_a");
    expect(summary.monthlySettlements).toHaveLength(1);
    expect(summary.monthlySettlements[0].month).toBe("2026-08");
    expect(summary.monthlySettlements[0].grossAmount).toBe(180000);
    expect(summary.monthlySettlements[0].netAmount).toBe(174060);

    const serialized = JSON.stringify(summary);
    expect(serialized).not.toContain("900000");
    expect(serialized).not.toContain("870300");
    expect(serialized).not.toContain("partner_b");

    const inbox = await getPartnerPortalInbox("CODE_A");
    expect(inbox).toHaveLength(2);
    expect(JSON.stringify(inbox)).not.toContain("이영희");
  });

  it("dynamically recalculates commission when commission tiers change", async () => {
    const defaultSummary = await getPartnerPortalSummary("partner_a", "CODE_A");
    expect(defaultSummary.stats.commissionTotal).toBe(180000);
    expect(defaultSummary.stats.pendingCommission).toBe(54000);

    mockTiers = [{ name: "ProTier", rate: 0.15, minLeads: 0, perUnitKrw: 240000 }];
    const updatedSummary = await getPartnerPortalSummary("partner_a", "CODE_A");
    expect(updatedSummary.stats.commissionTotal).toBe(240000);
    expect(updatedSummary.stats.pendingCommission).toBe(72000);
  });
});
