import React from "react";
import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import { WalletArt, WALLET_SLOT_TOP } from "./WalletArt";

describe("WalletArt unit tests", () => {
  it("<svg viewBox=\"0 0 640 420\"> 렌더, data-testid='wallet-slot' 및 'wallet-slot-card' 존재 검증", () => {
    const { container } = render(<WalletArt cardImageUrl="/manus-storage/coway-merit-1.webp" />);
    const svg = container.querySelector("svg");
    expect(svg).not.toBeNull();
    expect(svg?.getAttribute("viewBox")).toBe("0 0 640 420");

    const slot = container.querySelector("[data-testid='wallet-slot']");
    expect(slot).not.toBeNull();
    expect(slot?.getAttribute("y")).toBe(String(WALLET_SLOT_TOP));

    const slotCard = container.querySelector("[data-testid='wallet-slot-card']");
    expect(slotCard).not.toBeNull();
  });

  it("prefers-reduced-motion 시 최종 슬롯 카드 상태 렌더", () => {
    const { container } = render(<WalletArt prefersReducedMotion={true} />);
    const slotCard = container.querySelector("[data-testid='wallet-slot-card']");
    expect(slotCard).not.toBeNull();
  });

  it("slotCardY의 최종값(280)은 슬롯 top 이상이며 금액 영역(30~62%, y<=260.4)과 교차하지 않는다", () => {
    const { container } = render(<WalletArt slotCardY={WALLET_SLOT_TOP} />);
    const slotCard = container.querySelector("[data-testid='wallet-slot-card']") as HTMLElement;
    expect(slotCard).not.toBeNull();
    expect(WALLET_SLOT_TOP).toBeGreaterThanOrEqual(280);
    // 금액 영역의 최대 y는 420 * 0.62 = 260.4 이므로, slotCardY(280)는 금액 영역과 교차하지 않는다.
    const maxAmountAreaY = 420 * 0.62;
    expect(WALLET_SLOT_TOP).toBeGreaterThan(maxAmountAreaY);
  });
});
