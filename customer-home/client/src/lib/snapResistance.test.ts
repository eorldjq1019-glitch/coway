import { describe, it, expect, vi } from "vitest";
import {
  createOverscrollAccumulator,
  isFooterGestureZone,
  SNAP_RESISTANCE_THRESHOLD,
  SNAP_RESISTANCE_TIMEOUT_MS,
} from "./snapResistance";

describe("M39b: 쇼룸 푸터 스냅 저항 검증 (snapResistance.test.ts)", () => {
  it("누적 150(임계값 200 미만)일 때는 트리거되지 않는다", () => {
    const onTrigger = vi.fn();
    const acc = createOverscrollAccumulator({ onTrigger });

    const now = 1000;
    const res1 = acc.add(100, now);
    expect(res1.triggered).toBe(false);
    expect(res1.accumulated).toBe(100);

    const res2 = acc.add(50, now + 50);
    expect(res2.triggered).toBe(false);
    expect(res2.accumulated).toBe(150);
    expect(onTrigger).not.toHaveBeenCalled();
  });

  it("누적 220(임계값 200 이상)일 때 스냅 이동이 트리거된다", () => {
    const onTrigger = vi.fn();
    const acc = createOverscrollAccumulator({ onTrigger });

    const now = 1000;
    acc.add(150, now);
    const res = acc.add(70, now + 100); // 총 220

    expect(res.triggered).toBe(true);
    expect(res.direction).toBe("down");
    expect(onTrigger).toHaveBeenCalledWith("down");
    expect(acc.getAccumulated()).toBe(0); // 트리거 후 리셋
  });

  it("400ms 이내에 반대 방향 입력이 오면 누적이 초기화된다", () => {
    const onTrigger = vi.fn();
    const acc = createOverscrollAccumulator({ onTrigger });

    const now = 1000;
    acc.add(150, now); // 아래로 150
    expect(acc.getAccumulated()).toBe(150);

    const res = acc.add(-30, now + 100); // 위로 30 (반대 방향)
    expect(res.triggered).toBe(false);
    expect(res.accumulated).toBe(30); // 반대 방향으로 리셋 후 30 누적
    expect(onTrigger).not.toHaveBeenCalled();
  });

  it("400ms 초과 후 새 입력이 오면 이전 누적이 만료되어 초기화된다", () => {
    const onTrigger = vi.fn();
    const acc = createOverscrollAccumulator({ onTrigger });

    const now = 1000;
    acc.add(150, now);
    expect(acc.getAccumulated()).toBe(150);

    // 401ms 뒤 입력
    const res = acc.add(80, now + SNAP_RESISTANCE_TIMEOUT_MS + 10);
    expect(res.triggered).toBe(false);
    expect(res.accumulated).toBe(80); // 150은 폐기되고 80부터 새로 시작
    expect(onTrigger).not.toHaveBeenCalled();
  });

  it("캔버스 영역 입력은 누적이 0이어야 하고 이동이 발동되지 않는다", () => {
    const onTrigger = vi.fn();
    const acc = createOverscrollAccumulator({
      isGestureZone: isFooterGestureZone,
      onTrigger,
    });

    // Mock DOM elements
    const canvasEl = {
      closest: (selector: string) => {
        if (selector.includes("canvas") || selector.includes("hybrid-1an-main-stage")) {
          return {};
        }
        return null;
      },
    } as any;

    const res = acc.add(250, 1000, canvasEl);
    expect(res.triggered).toBe(false);
    expect(res.accumulated).toBe(0);
    expect(onTrigger).not.toHaveBeenCalled();
    expect(isFooterGestureZone(canvasEl)).toBe(false);
  });

  it("가전 바 및 손잡이 띠 영역은 올바른 제스처 영역으로 판정된다", () => {
    const handleEl = {
      closest: (selector: string) =>
        selector.includes("showroom-footer-handle") ? {} : null,
    } as any;
    const barEl = {
      closest: (selector: string) =>
        selector.includes("showroom-bottom-dock-nav") ? {} : null,
    } as any;

    expect(isFooterGestureZone(handleEl)).toBe(true);
    expect(isFooterGestureZone(barEl)).toBe(true);
  });

  it("도면 컨테이너의 빈 공간은 제스처 영역이고, 도면 무대/핀은 제외된다", () => {
    const emptySpaceEl = {
      closest: (selector: string) => {
        if (selector.includes("floorplan-stage") || selector.includes("scene-placed-product-wrapper")) return null;
        if (selector.includes("floorplan-view-container")) return {};
        return null;
      },
    } as any;

    const stageEl = {
      closest: (selector: string) => {
        if (selector.includes("floorplan-stage")) return {};
        if (selector.includes("floorplan-view-container")) return {};
        return null;
      },
    } as any;

    expect(isFooterGestureZone(emptySpaceEl)).toBe(true);
    expect(isFooterGestureZone(stageEl)).toBe(false);
  });
});
