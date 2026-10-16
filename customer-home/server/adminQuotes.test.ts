import { describe, expect, it, vi, beforeEach } from "vitest";

// Mock firestore
const mockDocSet = vi.fn().mockResolvedValue(undefined);
const mockAuditAdd = vi.fn().mockResolvedValue({ id: "audit-1" });
const mockActivityAdd = vi.fn().mockResolvedValue({ id: "act-1" });

const mockLeadData = {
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

vi.mock("./_core/firestore.js", () => ({
  firestore: {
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
          doc: vi.fn(() => ({
            get: vi.fn().mockResolvedValue({
              exists: true,
              data: () => mockLeadData,
            }),
            set: mockDocSet,
            collection: vi.fn(() => ({
              get: vi.fn().mockResolvedValue({ docs: [] }),
              doc: vi.fn(() => ({ set: mockDocSet })),
            })),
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
});
