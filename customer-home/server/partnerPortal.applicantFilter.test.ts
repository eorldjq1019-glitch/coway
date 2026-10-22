import { describe, it, expect, vi } from "vitest";

const mockDocs: any[] = [
  { id: "lead-1", referralCode: "REFX", name: "홍길동", phone: "01011112222", status: "new", leadStage: "new", partnerApprovalStatus: null },
  { id: "lead-2", referralCode: "REFX", name: "김철수", phone: "01033334444", status: "contacted", leadStage: "won", rewardStatus: "approved", rewardTrack: "contract" },
  { id: "app-1", referralCode: "REFX", name: "이영희", phone: "01055556666", status: "new", source: "partner_application", partnerApprovalStatus: "pending", leadStage: "won" },
  { id: "app-2", referralCode: "REFX", name: "박민수", phone: "01077778888", status: "new", source: "partner_application", partnerApprovalStatus: "approved", issuedReferralCode: "CWAAAAAA" },
  { id: "app-3", referralCode: "REFX", name: "최수진", phone: "01099990000", status: "new", issuedReferralCode: "CWBBBBBB" },
];

vi.mock("firebase-admin/firestore", () => ({
  Timestamp: {
    fromDate: (d: Date) => ({ toDate: () => d, toMillis: () => d.getTime() }),
    now: () => ({ toDate: () => new Date(), toMillis: () => Date.now() }),
  },
  getFirestore: vi.fn(() => ({})),
}));

vi.mock("./_core/firestore.js", () => {
  return {
    firestore: {
      collection: vi.fn((colName: string) => {
        if (colName === "consultationRequests") {
          let filterCode: any = null;
          const q: any = {
            where: vi.fn((_f: string, _op: string, val: any) => {
              filterCode = val;
              return q;
            }),
            limit: vi.fn(() => q),
            get: vi.fn(async () => {
              const matched = mockDocs.filter((d) => d.referralCode === filterCode);
              return {
                size: matched.length,
                docs: matched.map((doc) => ({
                  id: doc.id,
                  data: () => doc,
                })),
              };
            }),
          };
          return q;
        }
        if (colName === "partnerSettlements" || colName === "settlements") {
          const q: any = {
            where: vi.fn(() => q),
            orderBy: vi.fn(() => q),
            limit: vi.fn(() => q),
            get: vi.fn(async () => ({
              docs: [],
            })),
          };
          return q;
        }
        if (colName === "referralCodes") {
          return {
            doc: vi.fn((docId?: string) => ({
              get: vi.fn(async () => ({
                exists: true,
                data: () => ({
                  code: docId || "REFX",
                  partnerId: "partner-x",
                  branchId: "main",
                  enabled: true,
                }),
              })),
            })),
          };
        }
        return {
          doc: vi.fn((docId?: string) => ({
            get: vi.fn(async () => ({
              exists: true,
              data: () => ({
                settingValue: docId === "commission_tiers"
                  ? JSON.stringify([
                      { track: "contract", minCount: 0, perUnitKrw: 180000, label: "T1" },
                      { track: "referral", minCount: 0, perUnitKrw: 50000, label: "R1" },
                    ])
                  : "",
              }),
            })),
          })),
        };
      }),
    },
  };
});

import {
  isPartnerApplicantDoc,
  getPartnerPortalInbox,
  getPartnerPortalSummary,
} from "./db/partnerPortal.js";
import { hashLeadToken } from "../shared/tokenHash.js";

describe("PH16: Partner portal applicant exclusion tests", () => {
  it("(a) getPartnerPortalInbox('REFX') -> id가 정확히 lead-1, lead-2만 반환", async () => {
    const inbox = await getPartnerPortalInbox("REFX");
    const ids = inbox.map((item) => item.id).sort();
    expect(ids).toEqual([hashLeadToken("lead-1").slice(0, 16), hashLeadToken("lead-2").slice(0, 16)].sort());
  });

  it("(b) isPartnerApplicantDoc 단위 판정 검증", () => {
    expect(isPartnerApplicantDoc(undefined)).toBe(false);
    expect(isPartnerApplicantDoc({})).toBe(false);
    expect(isPartnerApplicantDoc({ partnerApprovalStatus: null })).toBe(false);
    expect(isPartnerApplicantDoc({ leadStage: "won", status: "contacted" })).toBe(false);

    expect(isPartnerApplicantDoc({ partnerApprovalStatus: "pending" })).toBe(true);
    expect(isPartnerApplicantDoc({ issuedReferralCode: "X" })).toBe(true);
    expect(isPartnerApplicantDoc({ source: "partner_application" })).toBe(true);
    expect(isPartnerApplicantDoc({
      source: "partner_application",
      partnerApprovalStatus: "approved",
      issuedReferralCode: "CWAAAAAA",
    })).toBe(true);
  });

  it("(c) getPartnerPortalSummary 통계에서 지원자 문서 제외 및 contracts 건수 검증", async () => {
    const summary = await getPartnerPortalSummary("partner-x", "REFX");
    expect(summary.stats.leads).toBe(2);
    expect(summary.stats.visitors).toBe(2);
    expect(summary.stats.contracts).toBe(1);
  });
});
