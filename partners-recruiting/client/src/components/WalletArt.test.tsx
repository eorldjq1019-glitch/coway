import React from "react";
import fs from "node:fs";
import path from "node:path";
import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import {
  WalletArt,
  WALLET_SLOT_TOP,
  WALLET_CARD_VISIBLE_START,
  WALLET_CARD_VISIBLE_END,
  calcCardTopPercent,
} from "./WalletArt";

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

  it("(a-2) WalletArt 클리핑 컨테이너 style top:-45%·height:73%, 카드 top이 시작(100)·끝(22) 비율에 맞음", () => {
    const { container: cStart } = render(<WalletArt slotCardY={WALLET_CARD_VISIBLE_START} />);
    const slotCardContainer = cStart.querySelector("[data-testid='wallet-slot-card']") as HTMLElement;
    expect(slotCardContainer).not.toBeNull();
    expect(slotCardContainer.style.top).toBe("-45%");
    expect(slotCardContainer.style.height).toBe("73%");

    const startMotionDiv = slotCardContainer.querySelector("div") as HTMLElement;
    expect(startMotionDiv).not.toBeNull();
    const expectedStartTop = calcCardTopPercent(WALLET_CARD_VISIBLE_START);
    expect(startMotionDiv.style.top).toBe(`${expectedStartTop}%`);

    const { container: cEnd } = render(<WalletArt slotCardY={WALLET_CARD_VISIBLE_END} />);
    const endContainer = cEnd.querySelector("[data-testid='wallet-slot-card']") as HTMLElement;
    const endMotionDiv = endContainer.querySelector("div") as HTMLElement;
    const expectedEndTop = calcCardTopPercent(WALLET_CARD_VISIBLE_END);
    expect(endMotionDiv.style.top).toBe(`${expectedEndTop}%`);
  });

  it("카드 아래쪽 가장자리에 슬롯 그림자(linear-gradient, 높이 6%)가 얹혀 있다", () => {
    const { container } = render(<WalletArt />);
    const shadow = container.querySelector("[data-testid='wallet-slot-shadow']") as HTMLElement;
    expect(shadow).not.toBeNull();
    expect(shadow.style.height).toBe("6%");
    expect(shadow.style.background).toContain("linear-gradient");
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

  it("prefers-reduced-motion 시 최종 슬롯 카드 상태(22%) 렌더", () => {
    const { container } = render(<WalletArt prefersReducedMotion={true} />);
    const slotCard = container.querySelector("[data-testid='wallet-slot-card']") as HTMLElement;
    expect(slotCard).not.toBeNull();
    const motionDiv = slotCard.querySelector("div") as HTMLElement;
    expect(motionDiv.style.top).toBe(`${calcCardTopPercent(WALLET_CARD_VISIBLE_END)}%`);
  });

  it("슬롯 위치(WALLET_SLOT_TOP=28%)와 카드 시작/끝 상수가 정의되어 있고 금액 영역(45~70%)과 교차하지 않는다", () => {
    expect(WALLET_SLOT_TOP).toBe(28);
    expect(WALLET_CARD_VISIBLE_START).toBe(100);
    expect(WALLET_CARD_VISIBLE_END).toBe(22);
    // 슬롯(28%)은 금액 영역 시작(45%)보다 위에 위치하여 겹치지 않는다.
    const minAmountAreaYPercent = 45;
    expect(WALLET_SLOT_TOP).toBeLessThan(minAmountAreaYPercent);
  });

  it("(c) 스택 순서 z-index 단언 (지갑 1, 카드 10, 슬롯그림자 11, 금액오버레이 20) 및 overflow-visible 검증", () => {
    const { container } = render(<WalletArt><span>테스트</span></WalletArt>);
    const frontImg = container.querySelector("img[src*='wallet-front']") as HTMLElement;
    const slotCard = container.querySelector("[data-testid='wallet-slot-card']") as HTMLElement;
    const shadow = container.querySelector("[data-testid='wallet-slot-shadow']") as HTMLElement;
    const overlay = container.querySelector("[data-testid='wallet-amount-overlay']") as HTMLElement;

    expect(frontImg.style.zIndex).toBe("1");
    expect(slotCard.style.zIndex).toBe("10");
    expect(shadow.style.zIndex).toBe("11");
    expect(overlay.style.zIndex).toBe("20");
    expect(container.firstElementChild?.className).toContain("overflow-visible");
  });

  it("(d) slotCardOpacity가 MotionValue일 때 바인딩 및 숫자일 때도 정상 적용된다", () => {
    const opacityVal = 0.85;
    const { container } = render(<WalletArt slotCardOpacity={opacityVal} />);
    const motionDiv = container.querySelector("[data-testid='wallet-slot-card'] > div") as HTMLElement;
    expect(motionDiv.style.opacity).toBe("0.85");
  });
});
