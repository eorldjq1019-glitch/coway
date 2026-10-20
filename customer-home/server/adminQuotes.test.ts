import { describe, expect, it, vi, beforeEach } from "vitest";

// Mock firestore
const mockDocSet = vi.fn().mockResolvedValue(undefined);
const mockAuditAdd = vi.fn().mockResolvedValue({ id: "audit-1" });
const mockActivityAdd = vi.fn().mockResolvedValue({ id: "act-1" });

let dynamicLeadData: any = {
  id: "lead-1",
  customerName: "홍길동",
  branchId: "branch-1",
  status: "consulting",
};

const mockProductData = {
  id: "p-icon",
  name: "아이콘 정수기",
  priceTable: {
    version: 1,
    cells: {
      "general:60:visit": { monthlyFee: 33900 },
    },
  },
};

const txWrites: Array<{ refPath?: string; data: any }> = [];

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    runTransaction: vi.fn(async (cb: (tx: any) => Promise<any>) => {
      const tx = {
        get: vi.fn(async (ref: any) => {
          if (typeof ref?.get === "function") return ref.get();
          return { exists: true, data: () => dynamicLeadData };
        }),
        set: vi.fn((ref: any, data: any, opts?: any) => {
          txWrites.push({ data, refPath: ref?._path });
          if (typeof ref?.set === "function") ref.set(data, opts);
        }),
        update: vi.fn((ref: any, data: any) => {
          txWrites.push({ data, refPath: ref?._path });
          if (typeof ref?.update === "function") ref.update(data);
        }),
      };
      return cb(tx);
    }),
    collection: vi.fn((col: string) => {
      if (col === "systemConfigs") {
        return {
          doc: vi.fn(() => ({
            get: vi.fn().mockResolvedValue({
              exists: true,
              data: () => ({ version: 1, manualDiscountMax: 15000 }),
            }),
          })),
        };
      }
      if (col === "products") {
        return {
          doc: vi.fn(() => ({
            get: vi.fn().mockResolvedValue({
              exists: true,
              data: () => mockProductData,
            }),
          })),
        };
      }
      if (col === "consultationRequests") {
        return {
          doc: vi.fn((docId?: string) => ({
            _path: `consultationRequests/${docId || "lead-1"}`,
            get: vi.fn().mockResolvedValue({
              exists: true,
              data: () => dynamicLeadData,
            }),
            set: mockDocSet,
            collection: vi.fn((subCol?: string) => ({
              get: vi.fn().mockResolvedValue({ docs: [] }),
              doc: vi.fn((subDocId?: string) => ({
                _path: `consultationRequests/${docId || "lead-1"}/${subCol}/${subDocId}`,
                set: mockDocSet,
              })),
            })),
          })),
        };
      }
      if (col === "docCounters") {
        return {
          doc: vi.fn((docId?: string) => ({
            _path: `docCounters/${docId}`,
            get: vi.fn().mockResolvedValue({
              exists: true,
              data: () => ({ currentSeq: 0 }),
            }),
            set: mockDocSet,
            update: mockDocSet,
          })),
        };
      }
      if (col === "auditLogs") {
        return { add: mockAuditAdd };
      }
      if (col === "consultationActivities") {
        return {
          add: mockActivityAdd,
          doc: vi.fn(() => ({
            create: mockActivityAdd,
          })),
        };
      }
      return {
        doc: vi.fn(() => ({ set: mockDocSet, get: vi.fn().mockResolvedValue({ exists: false }) })),
        add: mockAuditAdd,
      };
    }),
  },
}));

import { saveAdminQuote } from "./db/adminQuotes.js";
import { recordPortalEvent } from "./db/portalEvents.js";

describe("M19: 상담원 견적 시뮬레이터 서버 검증 (adminQuotes.test.ts)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    txWrites.length = 0;
    dynamicLeadData = {
      id: "lead-1",
      customerName: "홍길동",
      branchId: "branch-1",
      status: "consulting",
    };
  });

  it("1. 수동 할인 상한: manualDiscountMax(15,000원) 초과 시 예외가 발생한다", async () => {
    await expect(
      saveAdminQuote(
        {
          consultationId: "lead-1",
          productId: "p-icon",
          term: 60,
          careType: "visit",
          manualDiscount: {
            kind: "tradeIn",
            monthlyAmount: 20000, // 초과
            months: 12,
            note: "타사보상 특별할인",
          },
        },
        "agent-1"
      )
    ).rejects.toThrow("수동 할인 금액은 최대 15,000원까지 설정 가능합니다");
  });

  it("2. 사유 필수: 수동 할인 사유(note)가 없거나 공백이면 예외가 발생한다", async () => {
    await expect(
      saveAdminQuote(
        {
          consultationId: "lead-1",
          productId: "p-icon",
          term: 60,
          careType: "visit",
          manualDiscount: {
            kind: "rerent",
            monthlyAmount: 10000,
            months: 12,
            note: "   ",
          },
        },
        "agent-1"
      )
    ).rejects.toThrow("수동 할인 적용 시 사유 입력은 필수입니다");
  });

  it("3. 감사로그: 정상 견적 저장 시 auditLogs에 WORM 규격으로 기록된다", async () => {
    const res = await saveAdminQuote(
      {
        consultationId: "lead-1",
        productId: "p-icon",
        term: 60,
        careType: "visit",
        manualDiscount: {
          kind: "tradeIn",
          monthlyAmount: 10000,
          months: 12,
          note: "타사 정수기 반납 보상",
        },
      },
      "agent-1"
    );

    expect(res.quoteNumber).toBe(1);
    expect(res.quoteRevision).toBe(1);
    expect(mockAuditAdd).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "consultation.quote_saved",
        actor: "agent-1",
        consultationId: "lead-1",
      })
    );
  });

  it("4. quote_accepted: 고객 포털 견적 수락 이벤트가 기록된다", async () => {
    await recordPortalEvent("lead-1", "quote_accepted", "127.0.0.1");

    expect(mockActivityAdd).toHaveBeenCalledWith(
      expect.objectContaining({
        consultationId: "lead-1",
        type: "portal_quote_accepted",
        channel: "customer_portal",
      })
    );
  });

  it("5. 견적 저장마다 revision +1 및 3개 문서(quote, latest estimate, lead) 동일 revision 기록", async () => {
    // 1차 저장: 기존 quoteRevision 없음 -> 1
    const res1 = await saveAdminQuote(
      {
        consultationId: "lead-1",
        productId: "p-icon",
        term: 60,
        careType: "visit",
      },
      "agent-1"
    );
    expect(res1.quoteRevision).toBe(1);

    // 상담 하위 3개 쓰기 확인 (quotesCol, estimates/latest, leadRef)
    const leadWrites1 = txWrites.filter((w) => w.refPath?.startsWith("consultationRequests/"));
    expect(leadWrites1).toHaveLength(3);
    const quoteDocWrite = leadWrites1.find((w) => w.refPath?.includes("/quotes/"));
    const latestEstWrite = leadWrites1.find((w) => w.refPath?.includes("/estimates/latest"));
    const leadWrite = leadWrites1.find((w) => w.refPath === "consultationRequests/lead-1");

    expect(quoteDocWrite?.data.quoteRevision).toBe(1);
    expect(latestEstWrite?.data.quoteRevision).toBe(1);
    expect(leadWrite?.data.quoteRevision).toBe(1);

    // 2차 저장: lead.quoteRevision이 1인 상태에서 저장 -> 2
    dynamicLeadData.quoteRevision = 1;
    txWrites.length = 0;

    const res2 = await saveAdminQuote(
      {
        consultationId: "lead-1",
        productId: "p-icon",
        term: 60,
        careType: "visit",
      },
      "agent-1"
    );
    expect(res2.quoteRevision).toBe(2);

    const leadWrites2 = txWrites.filter((w) => w.refPath?.startsWith("consultationRequests/"));
    expect(leadWrites2).toHaveLength(3);
    const quoteDocWrite2 = leadWrites2.find((w) => w.refPath?.includes("/quotes/"));
    const latestEstWrite2 = leadWrites2.find((w) => w.refPath?.includes("/estimates/latest"));
    const leadWrite2 = leadWrites2.find((w) => w.refPath === "consultationRequests/lead-1");

    expect(quoteDocWrite2?.data.quoteRevision).toBe(2);
    expect(latestEstWrite2?.data.quoteRevision).toBe(2);
    expect(leadWrite2?.data.quoteRevision).toBe(2);
  });
});
