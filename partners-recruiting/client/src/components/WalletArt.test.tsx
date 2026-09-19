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
} from "./WalletArt";

describe("WalletArt unit tests", () => {
  it("(a) WalletArt 렌더에 img[src*='wallet-front'] 존재, SVG 몸체 없음, 내부 slot-card 없음", () => {
    const { container } = render(<WalletArt />);
    const walletFrontImages = container.querySelectorAll("img[src*='wallet-front']");
    expect(walletFrontImages.length).toBeGreaterThanOrEqual(1);

    // 내부 slot-card 없음 (HeroSlotCard로 시퀀스 레벨 이관)
    const slotCard = container.querySelector("img[src*='wallet-slot-card']");
    expect(slotCard).toBeNull();
    const slotCardContainer = container.querySelector("[data-testid='wallet-slot-card']");
    expect(slotCardContainer).toBeNull();

    // SVG 몸체 없음
    const svgElements = container.querySelectorAll("svg");
    expect(svgElements.length).toBe(0);

    const slot = container.querySelector("[data-testid='wallet-slot']");
    expect(slot).not.toBeNull();
  });

  it("(a-2) WalletArt는 2겹 구조(하단 플랩 z-30 및 clip-path inset(28% 0 0 0))를 가진다", () => {
    const { container } = render(<WalletArt />);
    const images = Array.from(container.querySelectorAll("img[src*='wallet-front']")) as HTMLElement[];
    expect(images.length).toBe(2);

    const baseImg = images[0];
    const flapImg = images[1];
    expect(baseImg?.style.zIndex).toBe("1");
    expect(flapImg?.style.zIndex).toBe("30");
    expect(flapImg?.style.clipPath).toBe("inset(28% 0 0 0)");
  });

  it("카드 아래쪽 가장자리에 슬롯 그림자(linear-gradient, 높이 6%)가 얹혀 있다", () => {
    const { container } = render(<WalletArt />);
    const shadow = container.querySelector("[data-testid='wallet-slot-shadow']") as HTMLElement;
    expect(shadow).not.toBeNull();
    expect(shadow.style.height).toBe("6%");
    expect(shadow.style.background).toContain("linear-gradient");
  });

  it("(b) 6종 필수 브랜드 이미지 자산이 파일시스템에 실제로 존재한다", () => {
    const brandDir = path.join(process.cwd(), "client/public/brand");
    const assets = [
      "wallet-front.webp",
      "wallet-slot-card.webp",
      "hero-card-photo-partner.webp",
      "hero-card-photo-benefit.webp",
      "wallet-front-720.webp",
      "wallet-front-960.webp",
    ];
    for (const file of assets) {
      expect(fs.existsSync(path.join(brandDir, file))).toBe(true);
    }
  });

  it("슬롯 위치(WALLET_SLOT_TOP=28%)와 카드 시작/끝 상수가 정의되어 있고 금액 영역(50~68%)과 교차하지 않는다", () => {
    expect(WALLET_SLOT_TOP).toBe(28);
    expect(WALLET_CARD_VISIBLE_START).toBe(100);
    expect(WALLET_CARD_VISIBLE_END).toBe(22);
    // 슬롯(28%)은 금액 영역 시작(50%)보다 위에 위치하여 겹치지 않는다.
    const minAmountAreaYPercent = 50;
    expect(WALLET_SLOT_TOP).toBeLessThan(minAmountAreaYPercent);
  });

  it("(c) 스택 순서 z-index 단언 (지갑베이스 1, 플랩 30, 슬롯그림자 31, 금액오버레이 40) 및 overflow-visible", () => {
    const { container } = render(<WalletArt><span>테스트</span></WalletArt>);
    const images = Array.from(container.querySelectorAll("img[src*='wallet-front']")) as HTMLElement[];
    const shadow = container.querySelector("[data-testid='wallet-slot-shadow']") as HTMLElement;
    const overlay = container.querySelector("[data-testid='wallet-amount-overlay']") as HTMLElement;

    expect(images[0]?.style.zIndex).toBe("1");
    expect(images[1]?.style.zIndex).toBe("30");
    expect(shadow.style.zIndex).toBe("31");
    expect(overlay.style.zIndex).toBe("40");
    expect(container.firstElementChild?.className).toContain("overflow-visible");
  });

  it("(d) 지갑 이미지 2개 모두 720w/960w 포함 4개 후보 srcSet 및 sizes 속성을 가진다", () => {
    const { container } = render(<WalletArt />);
    const images = Array.from(container.querySelectorAll("img[src*='wallet-front']")) as HTMLImageElement[];
    expect(images.length).toBe(2);

    for (const img of images) {
      const srcSet = img.getAttribute("srcset") || img.getAttribute("srcSet") || "";
      expect(srcSet).toContain("/brand/wallet-front-720.webp 720w");
      expect(srcSet).toContain("/brand/wallet-front-960.webp 960w");
      expect(srcSet).toContain("/brand/wallet-front-1x.webp 640w");
      expect(srcSet).toContain("/brand/wallet-front.webp 1280w");

      const sizes = img.getAttribute("sizes") || "";
      expect(sizes).toBe("(max-width: 640px) 92vw, 640px");
    }
  });

  it("(e) 모바일 배치 분기: 금액 오버레이 z-40 유지 및 렌더 구조 확인", () => {
    const { container } = render(
      <WalletArt className="w-full">
        <div data-testid="wallet-amount-text" className="relative z-40">
          <span className="font-extrabold text-3xl">평균 580,200원</span>
        </div>
      </WalletArt>
    );
    const overlay = container.querySelector("[data-testid='wallet-amount-overlay']") as HTMLElement;
    expect(overlay.style.zIndex).toBe("40");
    expect(overlay.className).toContain("z-40");
    const amountText = container.querySelector("[data-testid='wallet-amount-text']");
    expect(amountText).not.toBeNull();
    expect(amountText?.textContent).toContain("평균 580,200원");
  });
});
