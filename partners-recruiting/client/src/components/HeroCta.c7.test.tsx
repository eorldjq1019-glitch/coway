import React from "react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, cleanup } from "@testing-library/react";
import { HeroCollage } from "./HeroCollage";
import { HeroScrollSequence } from "./HeroScrollSequence";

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
    useScroll: () => ({ scrollYProgress: mockScrollYProgress as any }),
  };
});

vi.mock("@/lib/trpc", () => ({
  trpc: {
    public: {
      heroSlides: {
        useQuery: () => ({
          data: [
            {
              eyebrow: "코웨이 공식 세컨드잡 모집",
              headline: "상담만 연결해도 쌓이는 수수료",
              statLine: "초기 비용 0원, 자유로운 일정으로 시작하는 프리랜서 세컨드잡 회원",
            },
          ],
        }),
      },
      config: {
        useQuery: () => ({
          data: {
            commission: {
              perUnitKrw: 150000,
              byCategory: {},
              withholdingRate: 0.033,
              asOf: "2026-09",
              selfRentalAllowed: true,
            },
          },
        }),
      },
    },
  },
}));

describe("PL-C7: Hero CTA 기본 글자 및 스타일 검증", () => {
  afterEach(() => {
    cleanup();
  });

  it("HeroCollage의 #hero-cta 기본 글자가 '내가 신청하고 수수료 받아가자'이고 min-h-[44px] 및 whitespace-nowrap 클래스를 갖는다", () => {
    const { container } = render(<HeroCollage />);
    const cta = container.querySelector("#hero-cta");
    expect(cta).not.toBeNull();
    expect(cta?.textContent?.trim()).toBe("내가 신청하고 수수료 받아가자");
    expect(cta?.className).toContain("min-h-[44px]");
    expect(cta?.className).toContain("whitespace-nowrap");
  });

  it("HeroScrollSequence의 #hero-cta 기본 글자가 '내가 신청하고 수수료 받아가자'이고 min-h-[44px] 및 whitespace-nowrap 클래스를 갖는다", () => {
    const { container } = render(<HeroScrollSequence />);
    const cta = container.querySelector("#hero-cta");
    expect(cta).not.toBeNull();
    expect(cta?.textContent?.trim()).toBe("내가 신청하고 수수료 받아가자");
    expect(cta?.className).toContain("min-h-[44px]");
    expect(cta?.className).toContain("whitespace-nowrap");
  });
});
