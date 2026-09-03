import { describe, it, expect } from "vitest";
import { containRect, calculateContainRect, mapPinToContainerPercent } from "./containRect";

describe("M28b: containRect - object-fit: contain 이미지 실제 사각형 계산 검증", () => {
  it("1. 가로 이미지 (1600x900, 16:9) / 세로 상자 (400x800) -> 상하 레터박스(Pillarbox) 발생", () => {
    // 400x800 컨테이너에 16:9 가로 이미지를 contain하면:
    // 가로 폭 400px에 맞추면 세로 높이는 400 / (16/9) = 225px
    // 상하 여백 offsetY = (800 - 225) / 2 = 287.5px
    const rect = containRect(400, 800, 1600, 900);

    expect(rect.drawWidth).toBe(400);
    expect(rect.drawHeight).toBe(225);
    expect(rect.offsetX).toBe(0);
    expect(rect.offsetY).toBe(287.5);

    // 이미지 정중앙(50%, 50%) 핀은 컨테이너 중앙(200px, 400px)에 정확히 매핑
    const mapped = mapPinToContainerPercent(50, 50, rect, { width: 400, height: 800 });
    expect(mapped.xPx).toBe(200);
    expect(mapped.yPx).toBe(400);
    expect(mapped.xPercent).toBe(50);
    expect(mapped.yPercent).toBe(50);
  });

  it("2. 세로 이미지 (900x1600, 9:16) / 가로 상자 (800x400) -> 좌우 레터박스 발생", () => {
    // 800x400 컨테이너에 9:16 세로 이미지를 contain하면:
    // 세로 높이 400px에 맞추면 가로 폭은 400 * (9/16) = 225px
    // 좌우 여백 offsetX = (800 - 225) / 2 = 287.5px
    const rect = calculateContainRect(
      { width: 800, height: 400 },
      { naturalWidth: 900, naturalHeight: 1600 }
    );

    expect(rect.drawHeight).toBe(400);
    expect(rect.drawWidth).toBe(225);
    expect(rect.offsetY).toBe(0);
    expect(rect.offsetX).toBe(287.5);
  });

  it("3. 동일 비율 (1000x500, 2:1) / 동일 비율 상자 (600x300, 2:1) -> 여백 없이 가득 참", () => {
    const rect = containRect(600, 300, 1000, 500);

    expect(rect.drawWidth).toBe(600);
    expect(rect.drawHeight).toBe(300);
    expect(rect.offsetX).toBe(0);
    expect(rect.offsetY).toBe(0);
  });

  it("4. 비정상 크기(0 이하) 입력 시 안전 기본값 반환", () => {
    const rect = containRect(0, 0, 100, 100);
    expect(rect.drawWidth).toBe(0);
    expect(rect.drawHeight).toBe(0);
  });
});
