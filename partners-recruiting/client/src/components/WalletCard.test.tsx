import React from "react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, act } from "@testing-library/react";
import { WalletCard, calculateSequenceAmounts } from "./WalletCard";
import { computePayout } from "../../../shared/referralPayout";
import { DEFAULT_COMMISSION } from "../../../shared/commissionDefaults";
import * as framerMotion from "framer-motion";

const mockScrollYProgress = framerMotion.motionValue(0);

vi.mock("framer-motion", async (importOriginal) => {
  const actual = await importOriginal<typeof import("framer-motion")>();
  return {
    ...actual,
    useScroll: () => ({
      scrollYProgress: mockScrollYProgress,
    }),
  };
});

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

  it("prefers-reduced-motion 환경에서는 날아가는 시퀀스 없이 즉시 최종 금액이 표시되고 화살표가 즉시 활성화된다", () => {
    const payout = computePayout([{ category: "정수기", units: 3 }], DEFAULT_COMMISSION);
    const { container } = render(<WalletCard prefersReducedMotion={true} />);
    const amountSpan = container.querySelector(".font-display");
    expect(amountSpan).not.toBeNull();
    expect(amountSpan?.textContent).toContain(payout!.net.toLocaleString());

    const nextBtn = screen.getByLabelText("다음 시나리오");
    expect(nextBtn.hasAttribute("disabled")).toBe(false);
  });

  it("중복 실행 방지: sequenceDone=true일 때 날아가는 누끼 애니메이션 컨테이너가 렌더링되지 않는다", () => {
    const { container } = render(<WalletCard sequenceDone={true} />);
    const flyingContainer = container.querySelector(".pointer-events-none.absolute.inset-x-0");
    expect(flyingContainer).toBeNull();
  });

  it("시뮬레이터 조작 후 금액이 반영되지만, 지갑 화살표 클릭 시 시나리오 금액이 다시 우선된다 (source 우선순위)", () => {
    const payout1 = computePayout([{ category: "정수기", units: 3 }], DEFAULT_COMMISSION);
    const { rerender, container } = render(<WalletCard sequenceDone={true} />);
    expect(container.textContent).toContain(`${payout1?.net.toLocaleString()}원`);

    // 사용자가 시뮬레이터에서 1,234,567원을 계산하여 주입
    rerender(<WalletCard sequenceDone={true} currentAmount={1234567} />);
    expect(container.textContent).toContain("1,234,567원");
    expect(container.textContent).toContain("시뮬레이터 입력 기준");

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

    // 다음 화살표 클릭 -> 시나리오 2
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

    // 이전 화살표 클릭 -> 시나리오 1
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

  it("useScroll 진행도에 따라 카드가 도착하고 누적 금액이 단가 × 도착 수로 증가하며 완료 시 화살표가 활성화된다", () => {
    mockScrollYProgress.set(0);
    const { container } = render(<WalletCard sequenceDone={false} />);
    const nextBtn = screen.getByLabelText("다음 시나리오");
    expect(nextBtn.hasAttribute("disabled")).toBe(true);

    const payout = computePayout([{ category: "정수기", units: 3 }], DEFAULT_COMMISSION);
    const cardAmounts = calculateSequenceAmounts(payout!.net, 4);

    // 스크롤 진행도 0.25 (1번째 카드 도착)
    act(() => {
      mockScrollYProgress.set(0.25);
    });
    expect(container.textContent).toContain(cardAmounts[0]!.toLocaleString());

    // 스크롤 진행도 0.40 (2번째 카드 도착)
    act(() => {
      mockScrollYProgress.set(0.40);
    });
    const expected2 = (cardAmounts[0]! + cardAmounts[1]!).toLocaleString();
    expect(container.textContent).toContain(expected2);

    // 스크롤 진행도 0.65 (전체 카드 도착 완료)
    act(() => {
      mockScrollYProgress.set(0.65);
    });
    expect(container.textContent).toContain(payout!.net.toLocaleString());
    expect(nextBtn.hasAttribute("disabled")).toBe(false);
  });
});
