import { describe, it, expect } from "vitest";
import {
  getHeroCardSlots,
  getEstimatedHeadlineRect,
  getCardRect,
  isIntersecting,
  expandRect,
  getBoardCardSlots,
  getHeroSlotCardLayout,
  boardBottomAt,
  slotCardTopAt,
  computeScrollProgress,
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

  it("slotCardTopAt: 375/757/1280 세 뷰포트에서 연속성(1)·단조성(2)·경계조건(3) 만족", () => {
    const viewports = [{ vw: 375, vh: 812 }, { vw: 757, vh: 1024 }, { vw: 1280, vh: 800 }];
    for (const { vw, vh } of viewports) {
      const layout = getHeroSlotCardLayout(vw, vh);
      const attach045 = layout.boardBottom - 0.08 * layout.cardH;
      const rawPDetach = 0.45 + (0.17 * (attach045 - (layout.finalTop - 0.5 * layout.cardH))) / (0.75 * vh);
      const pDetach = Math.max(0.46, Math.min(0.60, rawPDetach));

      // (1) 연속성: p in [0.40, 1.0] 0.01 간격으로 |top(p+0.01) - top(p)| <= 0.06 * vh
      for (let p = 0.40; p < 0.995; p += 0.01) {
        const diff = Math.abs(slotCardTopAt(p + 0.01, layout, vh) - slotCardTopAt(p, layout, vh));
        expect(diff).toBeLessThanOrEqual(0.06 * vh);
      }

      // (2) 단조성: p <= pDetach 구간 단조 감소, pDetach <= p <= 0.78 단조 증가
      let prev = slotCardTopAt(0.40, layout, vh);
      for (let p = 0.41; p <= pDetach + 0.001; p += 0.01) {
        const cur = slotCardTopAt(Math.min(p, pDetach), layout, vh);
        expect(cur).toBeLessThanOrEqual(prev);
        prev = cur;
      }
      prev = slotCardTopAt(pDetach, layout, vh);
      for (let p = pDetach + 0.01; p <= 0.781; p += 0.01) {
        const cur = slotCardTopAt(Math.min(p, 0.78), layout, vh);
        expect(cur).toBeGreaterThanOrEqual(prev);
        prev = cur;
      }

      // (3) 경계조건: top(0.40) = boardBottom - 0.08*cardH +- 1, top(0.78..1) = finalTop
      expect(Math.abs(slotCardTopAt(0.40, layout, vh) - (layout.boardBottom - 0.08 * layout.cardH))).toBeLessThanOrEqual(1);
      expect(slotCardTopAt(0.78, layout, vh)).toBe(layout.finalTop);
      expect(slotCardTopAt(1.00, layout, vh)).toBe(layout.finalTop);
    }
  });

  it("slotCardTopAt: 375×812 기준 고정 숫자 리터럴 회귀 방지 검증", () => {
    const layout375 = getHeroSlotCardLayout(375, 812);
    expect(slotCardTopAt(0.40, layout375, 812)).toBe(531);
    expect(slotCardTopAt(0.46, layout375, 812)).toBe(495);
    expect(slotCardTopAt(0.62, layout375, 812)).toBe(231);
    expect(slotCardTopAt(0.78, layout375, 812)).toBe(278);
    expect(slotCardTopAt(1.00, layout375, 812)).toBe(278);
  });

  it("computeScrollProgress 6케이스(위/시작/중간/끝/아래/퇴화) 정상 계산", () => {
    const trackTop = 100, trackHeight = 1000, vh = 500;
    expect(computeScrollProgress(50, trackTop, trackHeight, vh)).toBe(0);
    expect(computeScrollProgress(100, trackTop, trackHeight, vh)).toBe(0);
    expect(computeScrollProgress(350, trackTop, trackHeight, vh)).toBe(0.5);
    expect(computeScrollProgress(600, trackTop, trackHeight, vh)).toBe(1.0);
    expect(computeScrollProgress(750, trackTop, trackHeight, vh)).toBe(1.0);
    expect(computeScrollProgress(300, trackTop, 500, 500)).toBe(0);
    expect(computeScrollProgress(300, trackTop, 400, 500)).toBe(0);
  });
});

