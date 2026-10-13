import { describe, it, expect, vi, beforeEach } from "vitest";

const h = vi.hoisted(() => ({ size: 0, adds: [] as string[], queries: 0, throwQuery: false, existing: null as any, env: { ipHashSecret: "s1" } }));

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (name: string) => {
      const q: any = {
        where: () => q,
        limit: () => q,
        get: async () => { h.queries++; if (h.throwQuery) throw new Error("boom"); return { size: h.size }; },
        add: async () => { h.adds.push(name); return { id: "x" }; },
      };
      return q;
    },
  },
}));
vi.mock("./_core/monitoring.js", () => ({ captureServerError: vi.fn() }));
vi.mock("./_core/env.js", () => ({ ENV: h.env }));
vi.mock("./db/crm.js", () => ({ getConsultationRequestById: async () => h.existing }));
vi.mock("./db/leadCrypto.js", () => ({ decryptLeadField: (v: string) => v }));
const dispute = vi.fn(async () => "d1");
vi.mock("./db/partnerReferrals.js", () => ({ recordAttributionDispute: (...a: any[]) => (dispute as any)(...a) }));

import { onReferralConsultation, onDuplicateConsultation } from "./db/referralGuards.js";
import { hashIp } from "./db/partnerCompliance.js";

beforeEach(() => { h.size = 0; h.adds = []; h.queries = 0; h.throwQuery = false; h.existing = null; dispute.mockClear(); });

describe("onReferralConsultation", () => {
  it("5건 → 플래그 1회", async () => {
    h.size = 5;
    await onReferralConsultation({ code: "A", ipHash: "abc" });
    expect(h.adds.filter((n) => n === "compliance_flags")).toHaveLength(1);
  });
  it("4건 → 플래그 0회", async () => {
    h.size = 4;
    await onReferralConsultation({ code: "A", ipHash: "abc" });
    expect(h.adds.filter((n) => n === "compliance_flags")).toHaveLength(0);
  });
  it("ipHash null → 질의 0회", async () => {
    await onReferralConsultation({ code: "A", ipHash: null });
    expect(h.queries).toBe(0);
  });
  it("질의가 throw 해도 throw 하지 않음", async () => {
    h.throwQuery = true;
    await expect(onReferralConsultation({ code: "A", ipHash: "abc" })).resolves.toBeUndefined();
  });
});

describe("onDuplicateConsultation", () => {
  it("다른 코드 → 분쟁 1회, 번호는 가린 값", async () => {
    h.existing = { referralCode: "A", phone: "01012345678" };
    await onDuplicateConsultation({ existingId: "c1", newCode: "B" });
    expect(dispute).toHaveBeenCalledTimes(1);
    const arg = (dispute.mock.calls[0] as any[])[0];
    expect(arg.phone).toContain("****");
    expect(arg.phone).not.toMatch(/\d{11}/);
    expect(arg.firstCode).toBe("A");
    expect(arg.lastCode).toBe("B");
  });
  it("같은 코드 → 0회", async () => {
    h.existing = { referralCode: "A", phone: "01012345678" };
    await onDuplicateConsultation({ existingId: "c1", newCode: "A" });
    expect(dispute).not.toHaveBeenCalled();
  });
  it("새 코드 없음 → 0회", async () => {
    h.existing = { referralCode: "A", phone: "01012345678" };
    await onDuplicateConsultation({ existingId: "c1", newCode: null });
    expect(dispute).not.toHaveBeenCalled();
  });
});

describe("hashIp 비밀키", () => {
  it("같은 ip 같은 값·16자, 키가 다르면 다른 값", () => {
    h.env.ipHashSecret = "s1";
    const a = hashIp("1.2.3.4");
    expect(hashIp("1.2.3.4")).toBe(a);
    expect(a).toHaveLength(16);
    h.env.ipHashSecret = "s2";
    expect(hashIp("1.2.3.4")).not.toBe(a);
    h.env.ipHashSecret = "s1";
  });
});
