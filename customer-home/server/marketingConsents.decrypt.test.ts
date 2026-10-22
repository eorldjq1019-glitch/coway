import { describe, expect, it, vi } from "vitest";
import { marketingConsentsRouter } from "./routers/marketingConsents.js";
import { encryptLeadField } from "./db/leadCrypto.js";

let mockConsultations: any[] = [];

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn(() => ({
      where: vi.fn(() => {
        const q: any = {
          orderBy: vi.fn(() => q),
          limit: vi.fn(() => ({
            get: vi.fn(async () => ({
              docs: mockConsultations.map((doc) => ({ id: doc.id, data: () => doc })),
            })),
          })),
        };
        return q;
      }),
    })),
  },
}));

describe("FX-MKT1: marketingConsents list 복호화·가림", () => {
  it("암호화된 이름·번호는 복호화 후 가리고, partner_application 은 partner 로 표시한다", async () => {
    mockConsultations = [
      {
        id: "lead-enc",
        name: encryptLeadField("홍길동"),
        phone: encryptLeadField("010-1234-5678"),
        marketingConsentAt: "2026-09-01T10:00:00Z",
        source: "partner_application",
        branchId: "branch-a",
      },
    ];
    const caller = marketingConsentsRouter.createCaller({
      user: { openId: "m1", role: "president", branchId: "branch-a" },
    } as any);
    const res = await caller.list({});
    const item = res.items[0];
    expect(item.name).not.toContain("enc:");
    expect(item.name).toBe("홍**");
    expect(item.phone).toContain("****");
    expect(item.phone).not.toContain("enc:");
    expect(item.source).toBe("partner");
  });
});
