import React from "react";
import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import { WalletArt } from "./WalletArt";

describe("WalletArt unit tests", () => {
  it("<svg viewBox=\"0 0 640 420\"> 렌더, data-testid='wallet-slot' 및 'wallet-slot-card' 존재 검증", () => {
    const { container } = render(<WalletArt cardImageUrl="/manus-storage/coway-merit-1.webp" />);
    const svg = container.querySelector("svg");
    expect(svg).not.toBeNull();
    expect(svg?.getAttribute("viewBox")).toBe("0 0 640 420");

    const slot = container.querySelector("[data-testid='wallet-slot']");
    expect(slot).not.toBeNull();

    const slotCard = container.querySelector("[data-testid='wallet-slot-card']");
    expect(slotCard).not.toBeNull();
  });

  it("prefers-reduced-motion 시 최종 슬롯 카드 상태 렌더", () => {
    const { container } = render(<WalletArt prefersReducedMotion={true} />);
    const slotCard = container.querySelector("[data-testid='wallet-slot-card']");
    expect(slotCard).not.toBeNull();
  });
});
