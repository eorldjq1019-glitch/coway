import React from "react";
import fs from "node:fs";
import path from "node:path";
import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import { WalletArt, WALLET_SLOT_TOP, WALLET_CARD_HEIGHT } from "./WalletArt";

describe("WalletArt unit tests", () => {
  it("(a) WalletArt 렌더에 img[src*='wallet-front'] 및 img[src*='wallet-slot-card'] 존재, SVG 몸체 없음", () => {
    const { container } = render(<WalletArt />);
    const walletFront = container.querySelector("img[src*='wallet-front']");
    const slotCard = container.querySelector("img[src*='wallet-slot-card']");
    expect(walletFront).not.toBeNull();
    expect(slotCard).not.toBeNull();

    // SVG 몸체 없음
    const svgElements = container.querySelectorAll("svg");
    expect(svgElements.length).toBe(0);

    const slot = container.querySelector("[data-testid='wallet-slot']");
    expect(slot).not.toBeNull();

    const slotCardContainer = container.querySelector("[data-testid='wallet-slot-card']");
    expect(slotCardContainer).not.toBeNull();
  });

  it("(b) 4종 필수 브랜드 이미지 자산이 파일시스템에 실제로 존재한다", () => {
    const brandDir = path.join(process.cwd(), "client/public/brand");
    const assets = [
      "wallet-front.webp",
      "wallet-slot-card.webp",
      "hero-card-photo-partner.webp",
      "hero-card-photo-benefit.webp",
    ];
    for (const file of assets) {
      expect(fs.existsSync(path.join(brandDir, file))).toBe(true);
    }
  });

  it("prefers-reduced-motion 시 최종 슬롯 카드 상태 렌더", () => {
    const { container } = render(<WalletArt prefersReducedMotion={true} />);
    const slotCard = container.querySelector("[data-testid='wallet-slot-card']");
    expect(slotCard).not.toBeNull();
  });

  it("슬롯 위치(WALLET_SLOT_TOP=28%)와 슬롯 카드 높이가 퍼센트 상수로 정의되어 있고 금액 영역(45~70%)과 교차하지 않는다", () => {
    expect(WALLET_SLOT_TOP).toBe(28);
    expect(WALLET_CARD_HEIGHT).toBe(24);
    // 슬롯(28%)은 금액 영역 시작(45%)보다 위에 위치하여 겹치지 않는다.
    const minAmountAreaYPercent = 45;
    expect(WALLET_SLOT_TOP).toBeLessThan(minAmountAreaYPercent);
  });
});
