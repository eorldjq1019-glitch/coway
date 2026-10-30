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
              eyebrow: "가전렌탈 세컨드잡",
              headline: "약정 끝난 정수기,\n소개만 해도 수수료.",
              statLine:
                "내가 소개한 고객이 렌탈 계약을 하면 그 건의 수수료를 받아요.\n제품 설명과 계약 접수는 담당자와 전용 앱이 도와드려요.",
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
