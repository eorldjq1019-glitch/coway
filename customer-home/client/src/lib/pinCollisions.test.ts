import { describe, it, expect } from "vitest";
import { resolvePinCollisions, clamp, estimatePillWidth } from "./pinCollisions";

describe("M28b: 도면 핀 겹침 해소 및 클램프 알고리즘 검증 (pinCollisions.test.ts)", () => {
  it("1. 멀리 떨어진 핀은 오프셋 0 유지", () => {
    const pins = [
      { id: "purifier", x: 20, y: 30 },
      { id: "mattress", x: 80, y: 70 },
    ];
    const resolved = resolvePinCollisions(pins);
    expect(resolved[0].resolvedOffsetY).toBe(0);
    expect(resolved[1].resolvedOffsetY).toBe(0);
  });

  it("2. x, y가 겹치는 두 핀은 두 번째 핀에 24px 오프셋 적용", () => {
    const pins = [
      { id: "purifier", x: 45, y: 50 },
      { id: "induction", x: 47, y: 52 },
    ];
    const resolved = resolvePinCollisions(pins);
    expect(resolved[0].resolvedOffsetY).toBe(0);
    expect(resolved[1].resolvedOffsetY).toBe(24);
  });

  it("3. 세 핀이 연달아 겹칠 때 순차적으로 24px, 48px 적용", () => {
    const pins = [
      { id: "p1", x: 50, y: 50 },
      { id: "p2", x: 51, y: 51 },
      { id: "p3", x: 52, y: 52 },
    ];
    const resolved = resolvePinCollisions(pins);
    expect(resolved[0].resolvedOffsetY).toBe(0);
    expect(resolved[1].resolvedOffsetY).toBe(24);
    expect(resolved[2].resolvedOffsetY).toBe(48);
  });

  it("4. 핀 위치가 영역(0~100) 밖으로 나가지 않도록 clamp 동작 검증", () => {
    expect(clamp(-5, 0, 100)).toBe(0);
    expect(clamp(105, 0, 100)).toBe(100);
    expect(clamp(50, 0, 100)).toBe(50);

    const outPins = [
      { id: "out-left", x: -10, y: 50 },
      { id: "out-right", x: 120, y: 50 },
    ];
    const resolved = resolvePinCollisions(outPins, 8, 24, { minX: 5, maxX: 95 });
    expect(resolved[0].resolvedX).toBe(5);
    expect(resolved[1].resolvedX).toBe(95);
  });

  it("5. 핀 이름 길이에 따른 실제 pill 폭 추정 검증", () => {
    expect(estimatePillWidth("정수기")).toBe(3 * 7 + 28); // 49px
    expect(estimatePillWidth("공기청정기")).toBe(5 * 7 + 28); // 63px
    expect(estimatePillWidth("")).toBe(4 * 7 + 28); // 56px (기본값)
  });

  it("6. 빈 배열 안전 처리", () => {
    expect(resolvePinCollisions([])).toEqual([]);
  });

  it("7. M33c: 375px 모바일 실측(stage 343x214, studio 핀 7개) px 단위 충돌 해소 및 경계 검증", async () => {
    const { FLOORPLAN_PINS } = await import("../components/home/1an/ShowroomFloorplanView");
    const studioPins = FLOORPLAN_PINS.studio;
    expect(studioPins.length).toBe(7);

    const stageWidth = 343;
    const stageHeight = 214;
    const pillHeightPx = 30;

    const resolved = resolvePinCollisions(studioPins, 8, 28, undefined, {
      stageWidth,
      stageHeight,
      pillHeightPx,
    });

    expect(resolved.length).toBe(7);

    for (const pin of resolved) {
      const yCenterPx = (pin.resolvedY / 100) * stageHeight + pin.resolvedOffsetY;
      expect(yCenterPx).toBeGreaterThanOrEqual(pillHeightPx / 2 - 1);
      expect(yCenterPx).toBeLessThanOrEqual(stageHeight - pillHeightPx / 2 + 1);
    }

    for (let i = 0; i < resolved.length; i++) {
      for (let j = i + 1; j < resolved.length; j++) {
        const pinA = resolved[i];
        const pinB = resolved[j];

        const xA = (pinA.resolvedX / 100) * stageWidth;
        const yA = (pinA.resolvedY / 100) * stageHeight + pinA.resolvedOffsetY;
        const xB = (pinB.resolvedX / 100) * stageWidth;
        const yB = (pinB.resolvedY / 100) * stageHeight + pinB.resolvedOffsetY;

        const dx = Math.abs(xA - xB);
        const dy = Math.abs(yA - yB);
        const avgWidth = (estimatePillWidth(pinA.name) + estimatePillWidth(pinB.name)) / 2;

        const noOverlap = dx >= avgWidth || dy >= pillHeightPx;
        expect(noOverlap, `핀 겹침 발생: ${pinA.name}(${xA.toFixed(1)}, ${yA.toFixed(1)}) vs ${pinB.name}(${xB.toFixed(1)}, ${yB.toFixed(1)}), dx=${dx.toFixed(1)} (필요 ${avgWidth}), dy=${dy.toFixed(1)} (필요 ${pillHeightPx})`).toBe(true);
      }
    }
  });

  it("8. M39: 포인트 모드(24px 원형)에서 8개 핀(apt84)이 375px 스테이지(343x214)에서 겹침 0개임을 검증", async () => {
    const { FLOORPLAN_PINS } = await import("../../../shared/floorplanPins");
    const apt84Pins = FLOORPLAN_PINS.apt84;
    expect(apt84Pins.length).toBe(8);

    const stageWidth = 343;
    const stageHeight = 214;
    const pinSize = 24;

    const resolved = resolvePinCollisions(apt84Pins, 8, 24, undefined, {
      stageWidth,
      stageHeight,
      pillHeightPx: pinSize,
      isPointMode: true,
    });

    expect(resolved.length).toBe(8);

    for (const pin of resolved) {
      const yCenterPx = (pin.resolvedY / 100) * stageHeight + pin.resolvedOffsetY;
      expect(yCenterPx).toBeGreaterThanOrEqual(pinSize / 2 - 1);
      expect(yCenterPx).toBeLessThanOrEqual(stageHeight - pinSize / 2 + 1);
    }

    for (let i = 0; i < resolved.length; i++) {
      for (let j = i + 1; j < resolved.length; j++) {
        const pinA = resolved[i];
        const pinB = resolved[j];

        const xA = (pinA.resolvedX / 100) * stageWidth;
        const yA = (pinA.resolvedY / 100) * stageHeight + pinA.resolvedOffsetY;
        const xB = (pinB.resolvedX / 100) * stageWidth;
        const yB = (pinB.resolvedY / 100) * stageHeight + pinB.resolvedOffsetY;

        const dx = Math.abs(xA - xB);
        const dy = Math.abs(yA - yB);

        const noOverlap = dx >= pinSize || dy >= pinSize;
        expect(noOverlap, `포인트 핀 겹침 발생: ${pinA.name} vs ${pinB.name}, dx=${dx.toFixed(1)}, dy=${dy.toFixed(1)} (필요 ${pinSize})`).toBe(true);
      }
    }
  });
});

