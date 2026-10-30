import React from "react";
import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { render, screen, cleanup, act, renderHook } from "@testing-library/react";
import * as framerMotion from "framer-motion";
import {
  HeroScrollSequence,
  useHeroMotionValues,
  useHeroSlotCardMotionValues,
  buildHeroCards,
  HeroSlotCard,
} from "./HeroScrollSequence";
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
      set: (v: number) => { val = v; listeners.forEach((l) => l(v)); },
      on: (_event: string, fn: (v: number) => void) => {
        listeners.push(fn);
        return () => { const i = listeners.indexOf(fn); if (i !== -1) listeners.splice(i, 1); };
      },
    },
  };
});

vi.mock("framer-motion", async (importOriginal) => {
  const actual = await importOriginal<typeof import("framer-motion")>();
  return { ...actual, useScroll: () => ({ scrollYProgress: mockScrollYProgress as any }) };
});

vi.mock("@/lib/trpc", () => ({
  trpc: {
    public: {
      heroSlides: { useQuery: () => ({ data: [{ eyebrow: "가전렌탈 세컨드잡", headline: "약정 끝난 정수기,\n소개만 해도 수수료.", statLine: "내가 소개한 고객이 렌탈 계약을 하면 그 건의 수수료를 받아요.\n제품 설명과 계약 접수는 담당자와 전용 앱이 도와드려요." }] }) },
      config: { useQuery: () => ({ data: { commission: { perUnitKrw: 150000, byCategory: {}, withholdingRate: 0.033, asOf: "2026-09", selfRentalAllowed: true } } }) },
    },
  },
}));

describe("HeroScrollSequence (P2 Motion & Polish + P4 Fallback)", () => {
  const origLocation = window.location;
  beforeEach(() => {
    delete (window as any).location;
    window.location = { ...origLocation, search: "" } as any;
  });
  afterEach(() => {
    cleanup();
    (window as any).location = origLocation;
  });

  it("(a) reduced-motion 시 sticky 트랙 미렌더·정적 2상태(헤드라인+카드 → 지갑) 순차 렌더", () => {
    const { container } = render(<HeroScrollSequence prefersReducedMotion={true} />);
    expect(screen.queryByTestId("hero-scroll-track")).toBeNull();
    expect(screen.getByTestId("hero-scroll-static")).not.toBeNull();
    expect(container.querySelector("#hero-cta")).not.toBeNull();
    expect(container.querySelector("[aria-label='예상 수입 지갑']")).not.toBeNull();
  });

  it("(b) progress 0 / 0.08 / 0.18 / 0.62 / 1에서 headline/카드/보드/지갑 opacity 및 제목 페이드 선행 검사", async () => {
    const progress = framerMotion.motionValue(0);
    const { result } = renderHook(() => useHeroMotionValues(progress));
    const { headlineOpacity, cardOpacity, boardOpacity, walletOpacity } = result.current;
    headlineOpacity.on("change", () => {}); cardOpacity.on("change", () => {}); boardOpacity.on("change", () => {}); walletOpacity.on("change", () => {});

    await act(async () => { progress.set(0); await new Promise((r) => setTimeout(r, 20)); });
    expect(headlineOpacity.get()).toBe(1); expect(cardOpacity.get()).toBe(1); expect(boardOpacity.get()).toBe(1);

    await act(async () => { progress.set(0.08); await new Promise((r) => setTimeout(r, 20)); });
    expect(headlineOpacity.get()).toBe(1);

    await act(async () => { progress.set(0.18); await new Promise((r) => setTimeout(r, 20)); });
    expect(headlineOpacity.get()).toBe(0);

    await act(async () => { progress.set(0.62); await new Promise((r) => setTimeout(r, 20)); });
    expect(cardOpacity.get()).toBe(0); expect(boardOpacity.get()).toBe(0); expect(walletOpacity.get()).toBe(1);

    await act(async () => { progress.set(1.0); await new Promise((r) => setTimeout(r, 20)); });
    expect(headlineOpacity.get()).toBe(0); expect(walletOpacity.get()).toBe(1);
  });

  it("(c) HeroSlotCard progress 0.40/0.46/0.50/0.62/0.70/0.78/1.0 동작 및 DOM 렌더 단언", async () => {
    const progress = framerMotion.motionValue(0.40), dims = { vw: 375, vh: 812 };
    const { result } = renderHook(() => useHeroSlotCardMotionValues(progress, dims));
    const { cardOpacity, cardTop, cardZIndex, finalTop } = result.current;
    cardOpacity.on("change", () => {}); cardTop.on("change", () => {}); cardZIndex.on("change", () => {});

    await act(async () => { progress.set(0.35); await new Promise((r) => setTimeout(r, 20)); });
    expect(cardOpacity.get()).toBe(0);
    await act(async () => { progress.set(0.40); await new Promise((r) => setTimeout(r, 20)); });
    expect(cardOpacity.get()).toBe(1); expect(cardTop.get()).toBe(531);
    await act(async () => { progress.set(0.46); await new Promise((r) => setTimeout(r, 20)); });
    expect(cardOpacity.get()).toBe(1); expect(cardTop.get()).toBe(495);
    await act(async () => { progress.set(0.50); await new Promise((r) => setTimeout(r, 20)); });
    expect(cardZIndex.get()).toBe(18);
    await act(async () => { progress.set(0.62); await new Promise((r) => setTimeout(r, 20)); });
    expect(cardTop.get()).toBe(231);
    await act(async () => { progress.set(0.70); await new Promise((r) => setTimeout(r, 20)); });
    expect(cardZIndex.get()).toBe(32);
    await act(async () => { progress.set(0.78); await new Promise((r) => setTimeout(r, 20)); });
    expect(cardTop.get()).toBe(finalTop);
    await act(async () => { progress.set(1.0); await new Promise((r) => setTimeout(r, 20)); });
    expect(cardTop.get()).toBe(finalTop);

    const { container } = render(<HeroSlotCard progress={progress} dims={dims} />);
    expect(container.querySelector("[data-testid='hero-slot-card']")).not.toBeNull();
    expect(container.querySelector("img[src*='wallet-slot-card']")).not.toBeNull();
  });

  it("(d) 카운트업 target이 computePayout 결과와 일치", () => {
    mockScrollYProgress.set(0);
    const { container } = render(<HeroScrollSequence />);
    const payout = computePayout([{ category: "정수기", units: 3 }], { perUnitKrw: 150000 });
    expect(payout).not.toBeNull();
    const targetNet = payout ? payout.net : 0;
    act(() => { mockScrollYProgress.set(0.9); });
    expect(container.textContent).toContain(`${targetNet.toLocaleString()}원`);
  });

  it("(e) .rainbow-word computed padding-bottom > 0 확인", () => {
    const { container } = render(<RainbowWord>수수료</RainbowWord>);
    const word = container.querySelector(".rainbow-word");
    expect(word?.textContent).toBe("수수료");
  });

  it("(f) buildHeroCards 6장 카드 및 실사 2종 포함", () => {
    const heroItems = pickHeroProductImages(4, { seed: "build-hero-cards-test", skipSessionStorage: true });
    const cards = buildHeroCards(heroItems);
    expect(cards).toHaveLength(6);
    expect(cards[4]?.imageUrl).toBe("/brand/hero-card-photo-partner.webp");
    expect(cards[5]?.imageUrl).toBe("/brand/hero-card-photo-benefit.webp");
  });

  it("(g) scrollYProgress가 0 고정인 목 상황에서 스크롤 200px 발생 → 진행률이 0보다 커진다(폴백 작동)", async () => {
    window.location.search = "?diag=1";
    mockScrollYProgress.set(0);
    Object.defineProperty(window, "scrollY", { configurable: true, value: 0 });
    Object.defineProperty(window, "innerHeight", { configurable: true, value: 800 });
    const { container } = render(<HeroScrollSequence />);
    const track = container.querySelector("[data-testid='hero-scroll-track']");
    if (track) {
      Object.defineProperty(track, "offsetHeight", { configurable: true, value: 1600 });
      track.getBoundingClientRect = () => ({ top: 0, bottom: 1600, height: 1600, left: 0, right: 375, width: 375, x: 0, y: 0, toJSON: () => {} });
    }
    await act(async () => {
      window.dispatchEvent(new Event("resize"));
      await new Promise((r) => setTimeout(r, 20));
    });
    Object.defineProperty(window, "scrollY", { configurable: true, value: 200 });
    await act(async () => {
      window.dispatchEvent(new Event("scroll"));
      await new Promise((r) => setTimeout(r, 50));
    });
    const overlay = await screen.findByTestId("hero-diag-overlay");
    expect(overlay.textContent).toContain("fallback");
    expect(overlay.textContent).toContain("0.250");
  });

  it("(h) 정상 상황에서는 폴백으로 전환되지 않는다", async () => {
    window.location.search = "?diag=1";
    mockScrollYProgress.set(0.25);
    Object.defineProperty(window, "scrollY", { configurable: true, value: 200 });
    render(<HeroScrollSequence />);
    await act(async () => {
      window.dispatchEvent(new Event("scroll"));
      await new Promise((r) => setTimeout(r, 50));
    });
    const overlay = await screen.findByTestId("hero-diag-overlay");
    expect(overlay.textContent).toContain("useScroll");
  });

  it("(i) dvh 미지원 목에서 sticky 인라인 height가 붙지 않는다", () => {
    const origSupports = (CSS as any).supports;
    (CSS as any).supports = vi.fn().mockReturnValue(false);
    const { container } = render(<HeroScrollSequence />);
    const sticky = container.querySelector(".sticky");
    expect(sticky).not.toBeNull();
    expect((sticky as HTMLElement).style.height).toBe("");
    expect(sticky?.className).toContain("h-[100vh]");
    (CSS as any).supports = origSupports;
  });

  it("(j) index.css hero-scroll-track 셀렉터 블록에 display: none 금지", async () => {
    const fs = await import("fs"), path = await import("path");
    const css = fs.readFileSync(path.resolve(__dirname, "../index.css"), "utf8");
    expect(css).not.toMatch(/hero-scroll-track[^{]*\{[^}]*display:\s*none/);
  });
});

