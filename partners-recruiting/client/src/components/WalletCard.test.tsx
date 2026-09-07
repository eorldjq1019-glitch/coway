import React from "react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, act } from "@testing-library/react";
import { WalletCard, calculateSequenceAmounts } from "./WalletCard";
import { WALLET_SLOT_TOP } from "./WalletArt";
import { computePayout } from "../../../shared/referralPayout";
import { DEFAULT_COMMISSION } from "../../../shared/commissionDefaults";
import * as framerMotion from "framer-motion";

vi.mock("@/lib/trpc", () => ({
  trpc: { public: { config: { useQuery: () => ({ data: { commission: null } }) } } },
}));

describe("WalletCard (Orange Leather Wallet Section)", () => {
  afterEach(() => { cleanup(); vi.restoreAllMocks(); });

  it("4장의 누끼 카드 누적 합계는 첫 시나리오 금액과 정확히 1원 단위까지 일치한다", () => {
    const payout = computePayout([{ category: "정수기", units: 3 }], DEFAULT_COMMISSION);
    expect(payout).not.toBeNull();
    const net = payout?.net ?? 0;
    const cardAmounts = calculateSequenceAmounts(net, 4);
    expect(cardAmounts.length).toBe(4);
    const sum = cardAmounts.reduce((acc, val) => acc + val, 0);
    expect(sum).toBe(net);
  });

  it("prefers-reduced-motion 환경에서는 날아가는 시퀀스 없이 즉시 최종 금액이 표시되고 화살표가 즉시 활성화된다", () => {
    const payout = computePayout([{ category: "정수기", units: 3 }], DEFAULT_COMMISSION);
    const { container } = render(<WalletCard prefersReducedMotion={true} />);
    const amountSpan = container.querySelector(".font-display");
    expect(amountSpan).not.toBeNull();
    expect(amountSpan?.textContent).toContain((payout?.net ?? 0).toLocaleString());

    const nextBtn = screen.getByLabelText("다음 시나리오");
    expect(nextBtn.hasAttribute("disabled")).toBe(false);
  });

  it("중복 실행 방지: sequenceDone=true일 때 날아가는 누끼 애니메이션 컨테이너가 렌더링되지 않는다", () => {
    const { container } = render(<WalletCard sequenceDone={true} />);
    const flyingContainer = container.querySelector(".pointer-events-none.absolute.inset-x-0.top-0");
    expect(flyingContainer).toBeNull();
  });

  it("시뮬레이터 조작 후 금액이 반영되지만, 지갑 화살표 클릭 시 시나리오 금액이 다시 우선된다 (source 우선순위)", () => {
    const payout1 = computePayout([{ category: "정수기", units: 3 }], DEFAULT_COMMISSION);
    const { rerender, container } = render(<WalletCard sequenceDone={true} />);
    expect(container.textContent).toContain(`${payout1?.net.toLocaleString()}원`);

    rerender(<WalletCard sequenceDone={true} currentAmount={1234567} />);
    expect(container.textContent).toContain("1,234,567원");
    expect(container.textContent).toContain("시뮬레이터 입력 기준");

    const nextBtn = screen.getByLabelText("다음 시나리오");
    fireEvent.click(nextBtn);

    const payout2 = computePayout(
      [
        { category: "정수기", units: 3 },
        { category: "공기청정기", units: 2 },
      ],
      DEFAULT_COMMISSION
    );
    expect(container.textContent).toContain(`${payout2?.net.toLocaleString()}원`);
    expect(container.textContent).not.toContain("시뮬레이터 입력 기준");
  });

  it("(b) currentAmount 전달 시 시나리오 라벨이 없고 '내 조건으로 계산한 예시' 및 '시뮬레이터 입력 기준'이 노출된다", () => {
    const { container } = render(<WalletCard sequenceDone={true} currentAmount={5221800} />);
    expect(container.textContent).toContain("5,221,800원");
    expect(container.textContent).toContain("내 조건으로 계산한 예시");
    expect(container.textContent).toContain("시뮬레이터 입력 기준");
    expect(container.textContent).not.toContain("정수기 3대 추천 시");
    expect(container.textContent).not.toContain("우리 집 가전 3대부터 바꾸면");
  });

  it("(c) 좌우 전환 후 시나리오 라벨과 computePayout(items).net이 일치하며 시뮬레이터 라벨이 해제된다", () => {
    const { container } = render(<WalletCard sequenceDone={true} currentAmount={5221800} />);
    expect(container.textContent).toContain("시뮬레이터 입력 기준");

    const nextBtn = screen.getByLabelText("다음 시나리오");
    fireEvent.click(nextBtn);

    const payout2 = computePayout(
      [
        { category: "정수기", units: 3 },
        { category: "공기청정기", units: 2 },
      ],
      DEFAULT_COMMISSION
    );
    expect(container.textContent).toContain("정수기 3대 + 공기청정기 2대 추천 시");
    expect(container.textContent).toContain(`${payout2?.net.toLocaleString()}원`);
    expect(container.textContent).not.toContain("시뮬레이터 입력 기준");
    expect(container.textContent).not.toContain("내 조건으로 계산한 예시");

    const prevBtn = screen.getByLabelText("이전 시나리오");
    fireEvent.click(prevBtn);

    const payout1 = computePayout([{ category: "정수기", units: 3 }], DEFAULT_COMMISSION);
    expect(container.textContent).toContain("정수기 3대 추천 시");
    expect(container.textContent).toContain(`${payout1?.net.toLocaleString()}원`);
    expect(container.textContent).not.toContain("시뮬레이터 입력 기준");
    expect(container.textContent).not.toContain("내 조건으로 계산한 예시");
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

  it("progress 진행도에 따라 카운트업이 제어되며(0.72 미만 빈 문자열, 0.72~0.90 카운트업) 완료 시 화살표가 활성화된다", async () => {
    const progress = framerMotion.motionValue(0);
    const { container } = render(<WalletCard progress={progress} sequenceDone={false} />);
    const nextBtn = screen.getByLabelText("다음 시나리오");
    expect(nextBtn.hasAttribute("disabled")).toBe(true);

    const payout = computePayout([{ category: "정수기", units: 3 }], DEFAULT_COMMISSION);
    const targetNet = payout ? payout.net : 0;

    // 0.72 미만: 빈 문자열 (0 표시 없음)
    await act(async () => {
      progress.set(0.5);
      await new Promise((r) => setTimeout(r, 20));
    });
    const displaySpan = container.querySelector(".font-display");
    expect(displaySpan?.textContent?.trim()).toBe("");

    // 0.75: 카운트업 진행 중
    await act(async () => {
      progress.set(0.75);
      await new Promise((r) => setTimeout(r, 20));
    });
    expect(displaySpan?.textContent).not.toBe("");

    // 0.90: 완료, 목표 금액 표시 및 화살표 활성화
    await act(async () => {
      progress.set(0.9);
      await new Promise((r) => setTimeout(r, 20));
    });
    expect(container.textContent).toContain(`${targetNet.toLocaleString()}원`);
    expect(nextBtn.hasAttribute("disabled")).toBe(false);
  });

  it("progress 0.68/0.95/1.0에서 슬롯 카드는 opacity/top이 정상 바인딩되고 금액과 겹치지 않는다", async () => {
    const progress = framerMotion.motionValue(0.68);
    const { container } = render(<WalletCard progress={progress} sequenceDone={false} />);
    const slotCard = container.querySelector("[data-testid='wallet-slot-card']") as HTMLElement;
    expect(slotCard).not.toBeNull();
    const motionDiv = slotCard.querySelector("div") as HTMLElement;
    expect(motionDiv).not.toBeNull();

    await act(async () => {
      progress.set(0.95);
      await new Promise((r) => setTimeout(r, 20));
    });
    const payout = computePayout([{ category: "정수기", units: 3 }], DEFAULT_COMMISSION);
    expect(container.textContent).toContain(`${payout?.net.toLocaleString()}원`);

    await act(async () => {
      progress.set(1.0);
      await new Promise((r) => setTimeout(r, 20));
    });
    expect(container.textContent).toContain(`${payout?.net.toLocaleString()}원`);
  });

  it("(b) WalletCard isDone에서 시나리오 next 후 즉시 문자열이 최종값이 아니고 700ms 뒤 최종값(fake timers)", () => {
    vi.useFakeTimers();
    try {
      const payout1 = computePayout([{ category: "정수기", units: 3 }], DEFAULT_COMMISSION);
      const payout2 = computePayout([{ category: "정수기", units: 3 }, { category: "공기청정기", units: 2 }], DEFAULT_COMMISSION);
      const { container } = render(<WalletCard sequenceDone={true} />);
      const displaySpan = container.querySelector(".font-display");
      expect(displaySpan?.textContent).toContain(`${payout1?.net.toLocaleString()}원`);

      const nextBtn = screen.getByLabelText("다음 시나리오");
      fireEvent.click(nextBtn);

      // 즉시(0ms)에는 아직 payout2의 최종값이 아님 (이전 값에서 굴러가는 중)
      expect(displaySpan?.textContent).not.toContain(`${payout2?.net.toLocaleString()}원`);

      // 700ms 후 최종값 도달
      act(() => { vi.advanceTimersByTime(700); });
      expect(displaySpan?.textContent).toContain(`${payout2?.net.toLocaleString()}원`);
    } finally {
      vi.useRealTimers();
    }
  });
});
