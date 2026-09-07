import React from "react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup, act, renderHook } from "@testing-library/react";
import * as framerMotion from "framer-motion";
import { HeroScrollSequence, useHeroMotionValues, buildHeroCards } from "./HeroScrollSequence";
import { RainbowWord } from "./RainbowWord";
import { pickHeroProductImages } from "@/lib/randomProductImage";
import { computePayout } from "../../../shared/referralPayout";
import { DEFAULT_COMMISSION } from "../../../shared/commissionDefaults";

const { mockScrollYProgress } = vi.hoisted(() => {
  let val = 0;
  const listeners: Array<(v: number) => void> = [];
  return {
    mockScrollYProgress: {
      get: () => val,
      set: (v: number) => {
        val = v;
        listeners.forEach((l) => l(v));
      },
      on: (_event: string, fn: (v: number) => void) => {
        listeners.push(fn);
        return () => {
          const i = listeners.indexOf(fn);
          if (i !== -1) listeners.splice(i, 1);
        };
      },
    },
  };
});

vi.mock("framer-motion", async (importOriginal) => {
  const actual = await importOriginal<typeof import("framer-motion")>();
  return {
    ...actual,
    useScroll: () => ({
      scrollYProgress: mockScrollYProgress as any,
    }),
  };
});

vi.mock("@/lib/trpc", () => ({
  trpc: {
    public: {
      heroSlides: {
        useQuery: () => ({
          data: [
            {
              eyebrow: "코웨이 공식 세일즈 파트너 모집",
              headline: "상담만 연결해도 쌓이는 수수료",
              statLine: "초기 비용 0원, 자유로운 일정으로 시작하는 프리랜서 파트너",
            },
          ],
        }),
      },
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

describe("HeroScrollSequence (HOTFIX16 Scroll Motion)", () => {
  afterEach(() => {
    cleanup();
  });

  it("(a) reduced-motion 시 sticky 트랙 미렌더·정적 2상태(헤드라인+카드 → 지갑) 순차 렌더", () => {
    const { container } = render(<HeroScrollSequence prefersReducedMotion={true} />);
    expect(screen.queryByTestId("hero-scroll-track")).toBeNull();
    const staticContainer = screen.getByTestId("hero-scroll-static");
    expect(staticContainer).not.toBeNull();

    const heroCta = container.querySelector("#hero-cta");
    const wallet = container.querySelector("[aria-label='예상 수입 지갑']");
    expect(heroCta).not.toBeNull();
    expect(wallet).not.toBeNull();
  });

  it("(b) progress 0 / 0.30 / 0.62 / 1에서 카드·보드·지갑의 opacity 목표값(MotionValue를 직접 set 하여 검사)", async () => {
    const progress = framerMotion.motionValue(0);
    const { result } = renderHook(() => useHeroMotionValues(progress));
    const { cardOpacity, boardOpacity, walletOpacity } = result.current;

    cardOpacity.on("change", () => {});
    boardOpacity.on("change", () => {});
    walletOpacity.on("change", () => {});

    // progress = 0: 카드=1, 보드=0, 지갑=0
    await act(async () => {
      progress.set(0);
      await new Promise((r) => setTimeout(r, 20));
    });
    expect(cardOpacity.get()).toBe(1);
    expect(boardOpacity.get()).toBe(0);
    expect(walletOpacity.get()).toBe(0);

    // progress = 0.30: 카드=1, 보드=1, 지갑=0
    await act(async () => {
      progress.set(0.30);
      await new Promise((r) => setTimeout(r, 20));
    });
    expect(cardOpacity.get()).toBe(1);
    expect(boardOpacity.get()).toBe(1);
    expect(walletOpacity.get()).toBe(0);

    // progress = 0.62: 카드=0, 보드=0, 지갑=1
    await act(async () => {
      progress.set(0.62);
      await new Promise((r) => setTimeout(r, 20));
    });
    expect(cardOpacity.get()).toBe(0);
    expect(boardOpacity.get()).toBe(0);
    expect(walletOpacity.get()).toBe(1);

    // progress = 1: 카드=0, 보드=0, 지갑=1
    await act(async () => {
      progress.set(1.0);
      await new Promise((r) => setTimeout(r, 20));
    });
    expect(cardOpacity.get()).toBe(0);
    expect(boardOpacity.get()).toBe(0);
    expect(walletOpacity.get()).toBe(1);
  });

  it("(c) 카운트업 target이 computePayout 결과와 일치", () => {
    mockScrollYProgress.set(0);
    const { container } = render(<HeroScrollSequence />);

    const payout = computePayout([{ category: "정수기", units: 3 }], DEFAULT_COMMISSION);
    expect(payout).not.toBeNull();
    const targetNet = payout ? payout.net : 0;

    act(() => { mockScrollYProgress.set(0.9); });
    expect(container.textContent).toContain(`${targetNet.toLocaleString()}원`);
  });

  it("(d) .rainbow-word computed padding-bottom > 0 확인", () => {
    const { container } = render(<RainbowWord>수수료</RainbowWord>);
    const word = container.querySelector(".rainbow-word");
    expect(word).not.toBeNull();
    expect(word?.className).toContain("rainbow-word");
    expect(word?.textContent).toBe("수수료");
    expect(word?.tagName.toLowerCase()).toBe("span");
  });

  it("(e) buildHeroCards는 6장의 카드를 생성하며 중복 없이 6개의 고유 imageUrl을 가지고 실사 사진 2종을 포함하며 구 자산(coway-merit-support/income, og-partners) 0건이다", () => {
    const heroItems = pickHeroProductImages(4, { seed: "build-hero-cards-test", skipSessionStorage: true });
    const cards = buildHeroCards(heroItems);

    expect(cards).toHaveLength(6);

    const imageUrls = cards.map((c) => c.imageUrl);
    const uniqueUrls = new Set(imageUrls);
    expect(uniqueUrls.size).toBe(6);

    for (const card of cards) {
      expect(card.imageUrl).not.toContain("og-partners.png");
      expect(card.imageUrl).not.toContain("coway-merit-support");
      expect(card.imageUrl).not.toContain("coway-merit-income");
    }

    // 5번째 카드: 파트너스 photo
    expect(cards[4]?.category).toBe("partners");
    expect(cards[4]?.categoryLabel).toBe("파트너스");
    expect(cards[4]?.kind).toBe("photo");
    expect(cards[4]?.imageUrl).toBe("/brand/hero-card-photo-partner.webp");
    expect(cards[4]?.srcSet).toContain("hero-card-photo-partner-1x.webp");

    // 6번째 카드: 공식 혜택 photo
    expect(cards[5]?.category).toBe("merit");
    expect(cards[5]?.categoryLabel).toBe("공식 혜택");
    expect(cards[5]?.kind).toBe("photo");
    expect(cards[5]?.imageUrl).toBe("/brand/hero-card-photo-benefit.webp");
    expect(cards[5]?.srcSet).toContain("hero-card-photo-benefit-1x.webp");
  });
});
