import React from "react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { WalletCard } from "./WalletCard";
import { computePayout } from "../../../shared/referralPayout";
import { DEFAULT_COMMISSION } from "../../../shared/commissionDefaults";

vi.mock("@/lib/trpc", () => ({
  trpc: {
    public: {
      config: {
        useQuery: () => ({
          data: {
            commission: null,
          },
        }),
      },
    },
  },
}));

describe("WalletCard (Orange Leather Wallet Section)", () => {
  afterEach(() => {
    cleanup();
  });

  it("commission 설정 부재 시 DEFAULT_COMMISSION으로 계산하여 렌더링한다", () => {
    render(<WalletCard />);
    const payout = computePayout([{ category: "정수기", units: 3 }], DEFAULT_COMMISSION);
    expect(payout).not.toBeNull();
    const expectedStr = `${payout!.net.toLocaleString()}원`;
    expect(screen.getByText(expectedStr)).toBeDefined();
  });

  it("금액 요소에 whitespace-nowrap 클래스가 적용되어 한 줄 표시된다", () => {
    const { container } = render(<WalletCard />);
    const amountSpan = container.querySelector(".whitespace-nowrap");
    expect(amountSpan).toBeDefined();
    expect(amountSpan).not.toBeNull();
  });

  it("화살표 클릭 시 시나리오가 순환되고 computePayout 금액과 일치한다", () => {
    render(<WalletCard />);
    const nextBtn = screen.getByLabelText("다음 시나리오");
    fireEvent.click(nextBtn);

    // Scenario 2: 정수기 3 + 공기청정기 2
    const scenario2Payout = computePayout(
      [
        { category: "정수기", units: 3 },
        { category: "공기청정기", units: 2 },
      ],
      DEFAULT_COMMISSION
    );
    expect(screen.getByText("정수기 3대 + 공기청정기 2대 추천 시")).toBeDefined();
    expect(screen.getByText(`${scenario2Payout!.net.toLocaleString()}원`)).toBeDefined();
  });

  it("라벨, 법적 고지 캡션, asOf가 렌더링되고 '벌기' 단어가 일체 포함되지 않는다", () => {
    const { container } = render(<WalletCard />);
    expect(screen.getByText("예시: 이렇게 추천하면")).toBeDefined();
    expect(container.textContent).toContain("관리자가 등록한 기본 수수료 단가");
    expect(container.textContent).toContain("기준: 2026-09");
    expect(container.textContent).not.toContain("벌기");
  });
});
