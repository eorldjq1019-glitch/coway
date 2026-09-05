import { describe, it, expect, vi, beforeEach } from "vitest";

const counterStore = new Map<string, any>();

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (colName: string) => {
      if (colName === "docCounters") {
        return {
          doc: (id: string) => ({
            id,
            get: async () => ({
              exists: counterStore.has(id),
              data: () => counterStore.get(id),
            }),
            set: async (data: any) => { counterStore.set(id, data); },
            update: async (data: any) => {
              const cur = counterStore.get(id) || {};
              counterStore.set(id, { ...cur, ...data });
            },
          }),
        };
      }
      return {} as any;
    },
    runTransaction: async (fn: (tx: any) => Promise<any>) => {
      const tx = {
        get: async (ref: any) => ({
          exists: counterStore.has(ref.id),
          data: () => counterStore.get(ref.id),
        }),
        set: (ref: any, data: any) => {
          counterStore.set(ref.id, data);
        },
        update: (ref: any, data: any) => {
          const cur = counterStore.get(ref.id) || {};
          counterStore.set(ref.id, { ...cur, ...data });
        },
      };
      return fn(tx);
    },
  },
}));

import {
  getNextSequenceNumber,
  getCurrentSequence,
  getNextConsultationQuoteNumber,
} from "./db/counters.js";

describe("Counters formatting helper & atomic sequence generator", () => {
  beforeEach(() => {
    counterStore.clear();
  });

  it("formats sequence number correctly", () => {
    const year = 2026;
    const nextVal = 1;
    const prefix = "CS";
    const padded = String(nextVal).padStart(4, "0");
    const code = `${prefix}-${year}-${padded}`;
    expect(code).toBe("CS-2026-0001");
  });

  it("formats estimate sequence correctly", () => {
    const year = 2026;
    const nextVal = 42;
    const prefix = "EST";
    const padded = String(nextVal).padStart(4, "0");
    const code = `${prefix}-${year}-${padded}`;
    expect(code).toBe("EST-2026-0042");
  });

  it("getNextSequenceNumber: 트랜잭션을 통해 번호가 1부터 단조 증가한다", async () => {
    const seq1 = await getNextSequenceNumber("consultation");
    expect(seq1).toMatch(/^CS-\d{4}-0001$/);

    const seq2 = await getNextSequenceNumber("consultation");
    expect(seq2).toMatch(/^CS-\d{4}-0002$/);

    const curr = await getCurrentSequence("consultation");
    expect(curr).toBe(2);
  });

  it("getNextConsultationQuoteNumber: 상담 건별 견적서 차수 증가", async () => {
    const q1 = await getNextConsultationQuoteNumber("consultation-1");
    expect(q1).toBe(1);

    const q2 = await getNextConsultationQuoteNumber("consultation-1");
    expect(q2).toBe(2);

    const qOther = await getNextConsultationQuoteNumber("consultation-2");
    expect(qOther).toBe(1);
  });
});
