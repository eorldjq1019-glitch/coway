import React from "react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, act } from "@testing-library/react";
import { WalletCard, calculateSequenceAmounts } from "./WalletCard";
import { computePayout } from "../../../shared/referralPayout";
import { DEFAULT_COMMISSION } from "../../../shared/commissionDefaults";
import * as framerMotion from "framer-motion";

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
    vi.restoreAllMocks();
  });

  it("4장의 누끼 카드 누적 합계는 첫 시나리오 금액과 정확히 1원 단위까지 일치한다", () => {
    const payout = computePayout([{ category: "정수기", units: 3 }], DEFAULT_COMMISSION);
    expect(payout).not.toBeNull();
    const cardAmounts = calculateSequenceAmounts(payout!.net, 4);
    expect(cardAmounts.length).toBe(4);
    const sum = cardAmounts.reduce((acc, val) => acc + val, 0);
    expect(sum).toBe(payout!.net);
  });

  it("prefers-reduced-motion 환경에서는 날아가는 시퀀스 없이 즉시 최종 금액이 표시된다", () => {
    const payout = computePayout([{ category: "정수기", units: 3 }], DEFAULT_COMMISSION);
    const { container } = render(<WalletCard prefersReducedMotion={true} />);
    const amountSpan = container.querySelector(".font-display");
    expect(amountSpan).not.toBeNull();
    expect(amountSpan?.textContent).toContain(payout!.net.toLocaleString());
  });

  it("중복 실행 방지: sequenceDone=true일 때 날아가는 누끼 애니메이션 컨테이너가 렌더링되지 않는다", () => {
    const { container } = render(<WalletCard sequenceDone={true} />);
    const flyingContainer = container.querySelector(".pointer-events-none.absolute.inset-x-0");
    expect(flyingContainer).toBeNull();
  });

  it("시뮬레이터 조작 후 금액이 반영되지만, 지갑 화살표 클릭 시 시나리오 금액이 다시 우선된다 (source 우선순위)", () => {
    const payout1 = computePayout([{ category: "정수기", units: 3 }], DEFAULT_COMMISSION);
    const { rerender, container } = render(<WalletCard sequenceDone={true} />);
    expect(container.textContent).toContain(`${payout1!.net.toLocaleString()}원`);

    // 사용자가 시뮬레이터에서 1,234,567원을 계산하여 주입
    rerender(<WalletCard sequenceDone={true} currentAmount={1234567} />);
    expect(container.textContent).toContain("1,234,567원");

    // 지갑의 다음 화살표 클릭 시 시나리오로 돌아와 시나리오2 금액이 우선 표시됨
    const nextBtn = screen.getByLabelText("다음 시나리오");
    fireEvent.click(nextBtn);

    const payout2 = computePayout(
      [
        { category: "정수기", units: 3 },
        { category: "공기청정기", units: 2 },
      ],
      DEFAULT_COMMISSION
    );
    expect(container.textContent).toContain(`${payout2!.net.toLocaleString()}원`);
  });

  it("금액 요소에 whitespace-nowrap 클래스가 적용되어 한 줄 표시된다", () => {
    const { container } = render(<WalletCard sequenceDone={true} />);
    const amountSpan = container.querySelector(".whitespace-nowrap");
    expect(amountSpan).not.toBeNull();
  });

  it("라벨, 법적 고지 캡션, asOf가 렌더링되고 '벌기' 단어가 일체 포함되지 않는다", () => {
    const { container } = render(<WalletCard sequenceDone={true} />);
    expect(screen.getByText("예시: 이렇게 추천하면")).toBeDefined();
    expect(container.textContent).toContain("관리자가 등록한 기본 수수료 단가");
    expect(container.textContent).toContain("기준: 2026-09");
    expect(container.textContent).not.toContain("벌기");
  });

  it("도착 이벤트 2회 후 표시 금액이 단가 × 2와 일치한다 (vi.useFakeTimers)", () => {
    vi.useFakeTimers();
    const { container } = render(<WalletCard sequenceDone={false} />);
    const startBtn = screen.getByTestId("arrive-start-btn");

    // 1번째 카드 도착
    fireEvent.click(startBtn);

    // 60ms 경과 -> 2번째 카드 도착 이벤트 발생
    act(() => {
      vi.advanceTimersByTime(60);
    });

    const payout = computePayout([{ category: "정수기", units: 3 }], DEFAULT_COMMISSION);
    const cardAmounts = calculateSequenceAmounts(payout!.net, 4);
    const expectedAmount = (cardAmounts[0]! + cardAmounts[1]!).toLocaleString();

    expect(container.textContent).toContain(expectedAmount);
    vi.useRealTimers();
  });
});
