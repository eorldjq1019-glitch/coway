import { describe, it, expect, vi, beforeEach } from "vitest";
import { saveAdminQuote } from "./adminQuotes.js";

const mockSetLead = vi.fn();
const mockSetQuote = vi.fn();
const mockSetEstimate = vi.fn();
const mockAddAudit = vi.fn();

vi.mock("./counters.js", () => ({
  getNextConsultationQuoteNumber: vi.fn().mockResolvedValue(1),
}));

vi.mock("../_core/monitoring.js", () => ({
  captureServerError: vi.fn(),
}));

vi.mock("../_core/firestore.js", () => ({
  firestore: {
    runTransaction: vi.fn(async (cb: (tx: any) => Promise<any>) => {
      const tx = {
        get: vi.fn(async (ref: any) => (ref?.get ? ref.get() : { exists: false, data: () => ({}) })),
        set: vi.fn((ref: any, data: any, opts?: any) => {
          if (ref?.set) return ref.set(data, opts);
        }),
      };
      return await cb(tx);
    }),
    collection: vi.fn((colName: string) => {
      if (colName === "systemConfigs") {
        return {
          doc: vi.fn(() => ({
            get: vi.fn().mockResolvedValue({
              exists: true,
              data: () => ({ version: 1, manualDiscountMax: 20000 }),
            }),
          })),
        };
      }
      if (colName === "products") {
        const prodData = {
          id: "prod-test-1",
          name: "테스트 정수기",
          priceTable: {
            version: 1,
            cells: {
              "general:60:visit": { monthlyFee: 31900 },
            },
          },
        };
        return {
          doc: vi.fn(() => ({
            get: vi.fn().mockResolvedValue({
              exists: true,
              data: () => prodData,
            }),
          })),
        };
      }
      if (colName === "auditLogs") {
        return {
          add: mockAddAudit,
        };
      }
      if (colName === "consultationRequests") {
        return {
          doc: vi.fn(() => ({
            get: vi.fn().mockResolvedValue({ exists: true, data: () => ({ quoteRevision: 0 }) }),
            set: mockSetLead,
            collection: vi.fn((subCol: string) => {
              if (subCol === "quotes") {
                return {
                  doc: vi.fn(() => ({ set: mockSetQuote })),
                };
              }
              if (subCol === "estimates") {
                return {
                  doc: vi.fn(() => ({ set: mockSetEstimate })),
                };
              }
              return { doc: vi.fn(() => ({ set: vi.fn() })) };
            }),
          })),
        };
      }
      return { doc: vi.fn() };
    }),
  },
}));

describe("adminQuotes.save", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("저장 시 Firestore set에 전달된 객체에 함수 키가 없고 JSON.stringify 시 throw하지 않는다", async () => {
    const res = await saveAdminQuote(
      {
        consultationId: "consult-100",
        productId: "prod-test-1",
        term: 60,
        careType: "visit",
      },
      "test-actor"
    );

    expect(res.quoteId).toBe("1");
    expect(res.quoteNumber).toBe(1);
    expect(res.monthlyFee).toBe(31900);

    expect(mockSetQuote).toHaveBeenCalledTimes(1);
    const savedQuoteData = mockSetQuote.mock.calls[0][0];

    // JSON.stringify 확인
    expect(() => JSON.stringify(savedQuoteData)).not.toThrow();

    // penaltyAt 같은 함수 키가 result 객체에 없어야 함
    expect(typeof savedQuoteData.result.penaltyAt).toBe("undefined");
    expect("penaltyAt" in savedQuoteData.result).toBe(false);

    // leadRef.set quoteSnapshot에도 함수 키가 없어야 함
    expect(mockSetLead).toHaveBeenCalledTimes(1);
    const savedLeadData = mockSetLead.mock.calls[0][0];
    expect(() => JSON.stringify(savedLeadData)).not.toThrow();
    expect(typeof savedLeadData.quoteSnapshot.penaltyAt).toBe("undefined");
    expect("penaltyAt" in savedLeadData.quoteSnapshot).toBe(false);
  });
});
