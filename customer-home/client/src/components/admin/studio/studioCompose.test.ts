import { describe, it, expect, vi } from "vitest";
import {
  calculateProductPlacement,
  prepareImageUpload,
  renderStudioComposition,
  type StudioTransformParams,
} from "./studioCompose";

describe("studioCompose - calculateProductPlacement", () => {
  const baseParams: StudioTransformParams = {
    canvasWidth: 800,
    canvasHeight: 500,
    productNaturalWidth: 400,
    productNaturalHeight: 400,
    posX: 50,
    posY: 50,
    scale: 0.8,
    shadowBlur: 15,
    shadowOpacity: 0.4,
    brightness: 100,
  };

  it("슬라이더 posX 변경 시 중심 좌표(centerX) 및 바운딩박스 x가 우측으로 비례 이동한다", () => {
    const p50 = calculateProductPlacement(baseParams);
    const p70 = calculateProductPlacement({ ...baseParams, posX: 70 });
    expect(p50.centerX).toBe(400);
    expect(p70.centerX).toBe(560);
    expect(p70.x - p50.x).toBe(160);
  });

  it("슬라이더 posY 변경 시 중심 좌표(centerY) 및 바운딩박스 y가 하단으로 비례 이동한다", () => {
    const p50 = calculateProductPlacement(baseParams);
    const p80 = calculateProductPlacement({ ...baseParams, posY: 80 });
    expect(p50.centerY).toBe(250);
    expect(p80.centerY).toBe(400);
    expect(p80.y - p50.y).toBeCloseTo(150, 5);
  });

  it("슬라이더 scale 변경 시 제품 너비와 높이가 선형적으로 확대/축소된다", () => {
    const p08 = calculateProductPlacement({ ...baseParams, scale: 0.8 });
    const p16 = calculateProductPlacement({ ...baseParams, scale: 1.6 });
    expect(p16.width).toBeCloseTo(p08.width * 2, 5);
    expect(p16.height).toBeCloseTo(p08.height * 2, 5);
  });

  it("슬라이더 shadowOpacity 변경 시 그림자 색상(rgba)이 변경된다", () => {
    const pLow = calculateProductPlacement({ ...baseParams, shadowOpacity: 0.2 });
    const pHigh = calculateProductPlacement({ ...baseParams, shadowOpacity: 0.9 });
    expect(pLow.shadowColor).toBe("rgba(0, 0, 0, 0.2)");
    expect(pHigh.shadowColor).toBe("rgba(0, 0, 0, 0.9)");
    expect(pLow.filter).toContain("rgba(0, 0, 0, 0.2)");
    expect(pHigh.filter).toContain("rgba(0, 0, 0, 0.9)");
  });

  it("슬라이더 brightness 변경 시 필터 밝기(brightness %)가 일치한다", () => {
    const pDark = calculateProductPlacement({ ...baseParams, brightness: 80 });
    const pBright = calculateProductPlacement({ ...baseParams, brightness: 120 });
    expect(pDark.brightnessPercent).toBe(80);
    expect(pDark.filter).toContain("brightness(80%)");
    expect(pBright.brightnessPercent).toBe(120);
    expect(pBright.filter).toContain("brightness(120%)");
  });

  it("미리보기 변환식(translate -50%, -50% 및 종횡비)과 100% 동일한 결과가 나온다", () => {
    const placement = calculateProductPlacement({
      ...baseParams,
      productNaturalWidth: 600,
      productNaturalHeight: 300,
      posX: 60,
      posY: 40,
      scale: 1.0,
    });
    expect(placement.x).toBe(placement.centerX - placement.width / 2);
    expect(placement.y).toBe(placement.centerY - placement.height / 2);
    expect(placement.width / placement.height).toBeCloseTo(600 / 300, 5);
    expect(placement.centerX).toBe((60 / 100) * 800);
    expect(placement.centerY).toBe((40 / 100) * 500);
  });
});

describe("studioCompose - renderStudioComposition", () => {
  it("캔버스 컨텍스트에서 배경과 제품을 순서대로 드로우하고 필터를 적용한다", () => {
    const drawImage = vi.fn();
    const clearRect = vi.fn();
    const save = vi.fn();
    const restore = vi.fn();
    const mockCtx = { drawImage, clearRect, save, restore, filter: "none" };
    const mockCanvas = {
      width: 0, height: 0, getContext: vi.fn(() => mockCtx),
    } as unknown as HTMLCanvasElement;
    const mockBg = {} as CanvasImageSource;
    const mockProd = {} as CanvasImageSource;
    renderStudioComposition(mockCanvas, mockBg, mockProd, {
      canvasWidth: 800, canvasHeight: 500, productNaturalWidth: 300, productNaturalHeight: 300,
      posX: 50, posY: 50, scale: 1.0, shadowOpacity: 0.5, brightness: 110,
    });
    expect(mockCanvas.width).toBe(800);
    expect(mockCanvas.height).toBe(500);
    expect(clearRect).toHaveBeenCalledWith(0, 0, 800, 500);
    expect(drawImage).toHaveBeenNthCalledWith(1, mockBg, 0, 0, 800, 500);
    expect(save).toHaveBeenCalled();
    expect(mockCtx.filter).toContain("brightness(110%)");
    expect(drawImage).toHaveBeenNthCalledWith(2, mockProd, expect.any(Number), expect.any(Number), expect.any(Number), expect.any(Number));
    expect(restore).toHaveBeenCalled();
  });
});

describe("studioCompose - cutout response validation", () => {
  it("processed가 null이고 processingError가 있을 때 실패로 판정하고 오류 메시지를 추출한다", () => {
    const res = {
      original: { url: "https://storage.test/original.jpg" },
      processed: null,
      processingError: "AI 배경 제거에 실패해 원본만 저장했습니다.",
    };
    const isSuccess = Boolean(res.processed && (res.processed as any)?.url);
    const errorMsg = !isSuccess ? res.processingError || "AI 배경 제거에 실패했습니다." : null;
    expect(isSuccess).toBe(false);
    expect(errorMsg).toBe("AI 배경 제거에 실패해 원본만 저장했습니다.");
  });

  it("processed.url이 존재할 때 누끼 성공으로 판정한다", () => {
    const res = {
      original: { url: "https://storage.test/original.jpg" },
      processed: { url: "https://storage.test/processed-no-bg.png" },
    };
    const isSuccess = Boolean(res.processed && res.processed.url);
    expect(isSuccess).toBe(true);
    expect(res.processed.url).toBe("https://storage.test/processed-no-bg.png");
  });
  it("ADMTXT1: 원본을 못 불러오면 한국어 오류", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
    await expect(prepareImageUpload("x.png")).rejects.toThrow("원본 이미지를 불러오지 못했습니다.");
    vi.unstubAllGlobals();
  });
  it("ADMTXT1: 허용하지 않는 형식이면 한국어 오류", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, blob: async () => ({ type: "image/gif" }) }));
    await expect(prepareImageUpload("x.gif")).rejects.toThrow("JPG, PNG, WEBP 파일만 올릴 수 있습니다.");
    vi.unstubAllGlobals();
  });
});
