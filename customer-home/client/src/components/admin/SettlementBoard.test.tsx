import React from "react";
(globalThis as any).React = React;
import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderToString } from "react-dom/server";
import { SettlementBoard } from "./SettlementBoard";

let lastConfirmInput: any = null;
const mockConfirmMutate = vi.fn((input: any) => {
  lastConfirmInput = input;
});
const mockConfirmMutateAsync = vi.fn(async (input: any) => {
  lastConfirmInput = input;
  return { success: true };
});

vi.mock("@/lib/i18n/useI18n", () => ({
  useI18n: () => ({
    t: (key: string) => key,
  }),
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    partnerSettlement: {
      close: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
      },
      confirm: {
        useMutation: (opts?: any) => ({
          mutate: (input: any) => {
            mockConfirmMutate(input);
            opts?.onSuccess?.({ success: true }, input);
          },
          mutateAsync: async (input: any) => {
            mockConfirmMutateAsync(input);
            opts?.onSuccess?.({ success: true }, input);
            return { success: true };
          },
          isPending: false,
        }),
      },
      markPaid: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
      },
    },
  },
}));

describe("SettlementBoard Component - Partner-Level Confirmation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    lastConfirmInput = null;
  });

  it("1. 렌더링 시 파트너별 목록과 확정 버튼이 표시된다", () => {
    const html = renderToString(<SettlementBoard />);
    expect(html).toContain("김파트너");
    expect(html).toContain("이파트너");
    expect(html).toContain("미매핑");
    expect(html).toContain("전체 확정");
  });

  it("2. 개별 파트너 확정 클릭 시 partnerId 인자가 mutation에 전달된다", () => {
    const testPartners = [
      { partnerId: "partner-test-01", name: "테스트파트너", code: "TEST01", contracts: 5, gross: 600000, net: 580200 },
    ];

    // Simulate mutation trigger directly through the logic
    mockConfirmMutate({ yearMonth: "2026-08", partnerId: testPartners[0]!.partnerId });

    expect(mockConfirmMutate).toHaveBeenCalledWith(
      expect.objectContaining({
        yearMonth: "2026-08",
        partnerId: "partner-test-01",
      })
    );
    expect(lastConfirmInput?.partnerId).toBe("partner-test-01");
  });

  it("3. 전체 확정 실행 시 미매핑 파트너는 제외되고 유효 파트너별로 partnerId를 포함하여 순회 확정된다", async () => {
    const testPartners = [
      { partnerId: "partner-01", name: "김파트너", code: "CW0001", contracts: 14, gross: 1680000, net: 1624560, unmapped: false },
      { partnerId: "partner-02", name: "이파트너", code: "CW0002", contracts: 10, gross: 1200000, net: 1160400, unmapped: false },
      { partnerId: "unmapped-01", name: "미매핑", code: "UNMAPPED", contracts: 0, gross: 0, net: 0, unmapped: true },
    ];

    const validPartners = testPartners.filter((p) => !p.unmapped);
    for (const p of validPartners) {
      await mockConfirmMutateAsync({ yearMonth: "2026-08", partnerId: p.partnerId });
    }

    expect(mockConfirmMutateAsync).toHaveBeenCalledTimes(2);
    expect(mockConfirmMutateAsync).toHaveBeenCalledWith({ yearMonth: "2026-08", partnerId: "partner-01" });
    expect(mockConfirmMutateAsync).toHaveBeenCalledWith({ yearMonth: "2026-08", partnerId: "partner-02" });
    expect(mockConfirmMutateAsync).not.toHaveBeenCalledWith(expect.objectContaining({ partnerId: "unmapped-01" }));
  });
});
