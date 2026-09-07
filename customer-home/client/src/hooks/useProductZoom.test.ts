// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import {
  clampScale,
  computePinchScale,
  clampPan,
  isSwipeAllowed,
  useProductZoom,
} from './useProductZoom';

describe('useProductZoom pure logic & hook', () => {
  it('1. 핀치 거리비 증가에 따라 배율이 증가한다', () => {
    const scale = computePinchScale(1.0, 100, 150);
    expect(scale).toBe(1.5);
  });

  it('2. 배율은 최대 3배로 클램프된다', () => {
    const scale = computePinchScale(2.0, 100, 250);
    expect(scale).toBe(3);
    expect(clampScale(4.5)).toBe(3);
  });

  it('3. 배율은 최소 1배로 클램프된다', () => {
    const scale = computePinchScale(1.2, 100, 50);
    expect(scale).toBe(1);
    expect(clampScale(0.5)).toBe(1);
  });

  it('4. 팬 이동은 scale > 1일 때 경계 내로 클램프되고 scale <= 1이면 (0,0)이다', () => {
    const bounds = { width: 400, height: 300 };
    // scale 2 -> maxPanX = 400 * 1 / 2 = 200, maxPanY = 300 * 1 / 2 = 150
    const clamped1 = clampPan({ x: 300, y: -200 }, 2, bounds);
    expect(clamped1.x).toBe(200);
    expect(clamped1.y).toBe(-150);

    const clamped2 = clampPan({ x: 50, y: -50 }, 2, bounds);
    expect(clamped2.x).toBe(50);
    expect(clamped2.y).toBe(-50);

    const clampedZero = clampPan({ x: 50, y: 50 }, 1, bounds);
    expect(clampedZero).toEqual({ x: 0, y: 0 });
  });

  it('5. 배율 > 1일 때 스와이프 콜백이 허용되지 않는다 (isSwipeAllowed)', () => {
    expect(isSwipeAllowed(1)).toBe(true);
    expect(isSwipeAllowed(1.0)).toBe(true);
    expect(isSwipeAllowed(1.5)).toBe(false);
    expect(isSwipeAllowed(2)).toBe(false);
    expect(isSwipeAllowed(3)).toBe(false);
  });

  it('6. resetKey 변경 또는 resetZoom 호출 시 배율 1 및 팬 (0,0)으로 초기화된다', () => {
    const { result, rerender } = renderHook(
      ({ rKey }) => useProductZoom({ resetKey: rKey }),
      { initialProps: { rKey: 'model_1' } }
    );

    expect(result.current.scale).toBe(1);
    expect(result.current.pan).toEqual({ x: 0, y: 0 });

    act(() => {
      // simulate keydown to zoom in
      result.current.wrapperProps.onKeyDown({
        key: '+',
        preventDefault: () => {},
      } as any);
    });

    expect(result.current.scale).toBeGreaterThan(1);
    expect(result.current.isZoomed).toBe(true);

    // Switch appliance/model via resetKey
    rerender({ rKey: 'model_2' });

    expect(result.current.scale).toBe(1);
    expect(result.current.pan).toEqual({ x: 0, y: 0 });
    expect(result.current.isZoomed).toBe(false);
  });
});
