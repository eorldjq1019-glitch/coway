import { describe, it, expect } from "vitest";
import {
  getHeroCardSlots,
  getEstimatedHeadlineRect,
  getCardRect,
  isIntersecting,
  expandRect,
  getBoardCardSlots,
  getHeroSlotCardLayout,
} from "./heroLayout";

describe("heroLayout unit tests", () => {
  it("375×812: 6장 슬롯 사각형과 H(8px 여유) 비교차, 상하 뷰포트 내부, 좌우 35% 이내 클리핑", () => {
    const vw = 375;
    const vh = 812;
    const slots = getHeroCardSlots(vw, vh);
    expect(slots).toHaveLength(6);

    const H = getEstimatedHeadlineRect(vw, vh);
    const H8 = expandRect(H, 8);

    slots.forEach((slot, idx) => {
      const cardRect = getCardRect(slot, vw, vh);
      expect(isIntersecting(cardRect, H8)).toBe(false);

      if (idx === 0 || idx === 1 || idx === 4 || idx === 5) {
        expect(cardRect.top).toBeGreaterThanOrEqual(0);
        expect(cardRect.bottom).toBeLessThanOrEqual(vh);
        expect(cardRect.left).toBeGreaterThanOrEqual(0);
        expect(cardRect.right).toBeLessThanOrEqual(vw);
      }

      if (idx === 2) {
        const outLeft = Math.max(0, -cardRect.left);
        expect(outLeft / slot.w).toBeLessThanOrEqual(0.35);
      }
      if (idx === 3) {
        const outRight = Math.max(0, cardRect.right - vw);
        expect(outRight / slot.w).toBeLessThanOrEqual(0.35);
      }
    });
  });

  it("768×1024: 6장 슬롯 사각형과 H(8px 여유) 비교차, 상하 뷰포트 내부, 좌우 35% 이내 클리핑", () => {
    const vw = 768;
    const vh = 1024;
    const slots = getHeroCardSlots(vw, vh);
    expect(slots).toHaveLength(6);

    const H = getEstimatedHeadlineRect(vw, vh);
    const H8 = expandRect(H, 8);

    slots.forEach((slot, idx) => {
      const cardRect = getCardRect(slot, vw, vh);
      expect(isIntersecting(cardRect, H8)).toBe(false);

      if (idx === 0 || idx === 1 || idx === 4 || idx === 5) {
        expect(cardRect.top).toBeGreaterThanOrEqual(0);
        expect(cardRect.bottom).toBeLessThanOrEqual(vh);
      }
      if (idx === 2) {
        const outLeft = Math.max(0, -cardRect.left);
        expect(outLeft / slot.w).toBeLessThanOrEqual(0.35);
      }
      if (idx === 3) {
        const outRight = Math.max(0, cardRect.right - vw);
        expect(outRight / slot.w).toBeLessThanOrEqual(0.35);
      }
    });
  });

  it("1280×800: 좌 3장·우 3장 세로 열, H(8px 여유) 비교차, 뷰포트 내부", () => {
    const vw = 1280;
    const vh = 800;
    const slots = getHeroCardSlots(vw, vh);
    expect(slots).toHaveLength(6);

    const H = getEstimatedHeadlineRect(vw, vh);
    const H8 = expandRect(H, 8);

    slots.forEach((slot, idx) => {
      const cardRect = getCardRect(slot, vw, vh);
      expect(isIntersecting(cardRect, H8)).toBe(false);

      if (idx < 3) {
        expect(cardRect.right).toBeLessThan(H.left);
      } else {
        expect(cardRect.left).toBeGreaterThan(H.right);
      }

      expect(cardRect.top).toBeGreaterThanOrEqual(0);
      expect(cardRect.bottom).toBeLessThanOrEqual(vh);
      expect(cardRect.left).toBeGreaterThanOrEqual(0);
      expect(cardRect.right).toBeLessThanOrEqual(vw);
    });
  });

  it("보드 슬롯 6장은 3열 2행 그리드로 정상 배치된다", () => {
    const boardSlots = getBoardCardSlots(375, 812);
    expect(boardSlots).toHaveLength(6);
    expect(boardSlots[0]?.y).toBe(boardSlots[1]?.y);
    expect(boardSlots[1]?.y).toBe(boardSlots[2]?.y);
    expect(boardSlots[3]?.y).toBe(boardSlots[4]?.y);
    expect(boardSlots[4]?.y).toBe(boardSlots[5]?.y);
  });

  it("getHeroSlotCardLayout: 375/757/1280 뷰포트에서 카드 폭/높이 및 슬롯 좌표 계산 정상", () => {
    [{ vw: 375, vh: 812 }, { vw: 757, vh: 900 }, { vw: 1280, vh: 800 }].forEach(({ vw, vh }) => {
      const layout = getHeroSlotCardLayout(vw, vh);
      expect(layout.cardW).toBeGreaterThan(0);
      expect(layout.cardH).toBeGreaterThan(0);
      expect(layout.walletW).toBeGreaterThan(0);
      expect(layout.walletH).toBeGreaterThan(0);
      expect(layout.slotY).toBeGreaterThan(0);
      expect(layout.finalTop).toBeLessThan(layout.slotY);
    });
  });
});

