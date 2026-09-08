// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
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

  it('2. 배율은 최대 2.2배로 클램프된다(원본 700px 한계에 맞춘 상한)', () => {
    const scale = computePinchScale(2.0, 100, 250);
    expect(scale).toBe(2.2);
    expect(clampScale(4.5)).toBe(2.2);
    expect(clampScale(2.0)).toBe(2.0);
  });

  it('3. 배율은 최소 1배로 클램프된다', () => {
    const scale = computePinchScale(1.2, 100, 50);
    expect(scale).toBe(1);
    expect(clampScale(0.5)).toBe(1);
  });

  it('4. 팬 이동은 scale > 1일 때 경계 내로 클램프되고 scale <= 1이면 (0,0)이다', () => {
    const bounds = { width: 400, height: 300 };
    expect(clampPan({ x: 300, y: -200 }, 2, bounds)).toEqual({ x: 200, y: -150 });
    expect(clampPan({ x: 50, y: -50 }, 2, bounds)).toEqual({ x: 50, y: -50 });
    expect(clampPan({ x: 50, y: 50 }, 1, bounds)).toEqual({ x: 0, y: 0 });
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
      result.current.wrapperProps.onKeyDown({
        key: '+',
        preventDefault: () => {},
      } as any);
    });

    expect(result.current.scale).toBeGreaterThan(1);
    expect(result.current.isZoomed).toBe(true);

    rerender({ rKey: 'model_2' });

    expect(result.current.scale).toBe(1);
    expect(result.current.pan).toEqual({ x: 0, y: 0 });
    expect(result.current.isZoomed).toBe(false);
  });

  it('7. wheel 및 touchmove 리스너가 { passive: false } 옵션으로 등록된다', () => {
    const mockEl = document.createElement('div');
    const addEventSpy = vi.spyOn(mockEl, 'addEventListener');
    const removeEventSpy = vi.spyOn(mockEl, 'removeEventListener');

    const { result, unmount } = renderHook(() => useProductZoom());

    act(() => {
      result.current.wrapperProps.ref(mockEl);
    });

    expect(addEventSpy).toHaveBeenCalledWith('wheel', expect.any(Function), { passive: false });
    expect(addEventSpy).toHaveBeenCalledWith('touchmove', expect.any(Function), { passive: false });

    unmount();
    expect(removeEventSpy).toHaveBeenCalledWith('wheel', expect.any(Function));
    expect(removeEventSpy).toHaveBeenCalledWith('touchmove', expect.any(Function));
  });

  it('8. 배율 1일 때 touchmove는 preventDefault를 호출하지 않고, 배율 > 1일 때 호출한다', () => {
    const mockEl = document.createElement('div');
    let registeredTouchHandler: ((e: any) => void) | null = null;
    vi.spyOn(mockEl, 'addEventListener').mockImplementation((type, handler) => {
      if (type === 'touchmove') registeredTouchHandler = handler as any;
    });

    const { result } = renderHook(() => useProductZoom());

    act(() => {
      result.current.wrapperProps.ref(mockEl);
    });

    expect(registeredTouchHandler).toBeDefined();

    // Scale 1, single touch: preventDefault must NOT be called
    const mockEventScale1 = {
      touches: [{ clientX: 10, clientY: 10 }],
      cancelable: true,
      preventDefault: vi.fn(),
    };
    registeredTouchHandler!(mockEventScale1);
    expect(mockEventScale1.preventDefault).not.toHaveBeenCalled();

    // Zoom in (scale > 1)
    act(() => {
      result.current.wrapperProps.onKeyDown({
        key: '+',
        preventDefault: () => {},
      } as any);
    });
    expect(result.current.scale).toBeGreaterThan(1);

    // Scale > 1: preventDefault MUST be called
    const mockEventScaleZoomed = {
      touches: [{ clientX: 15, clientY: 15 }],
      cancelable: true,
      preventDefault: vi.fn(),
    };
    registeredTouchHandler!(mockEventScaleZoomed);
    expect(mockEventScaleZoomed.preventDefault).toHaveBeenCalled();
  });

  it('9. mouse pointer 드래그 dy -80 -> onSwipeUp 1회 호출된다', () => {
    const onSwipeUp = vi.fn();
    const { result } = renderHook(() => useProductZoom({ onSwipeUp }));
    act(() => {
      result.current.wrapperProps.onPointerDown({ pointerType: 'mouse', clientX: 100, clientY: 100, pointerId: 1 } as any);
      result.current.wrapperProps.onPointerUp({ pointerType: 'mouse', clientX: 100, clientY: 20, pointerId: 1 } as any);
    });
    expect(onSwipeUp).toHaveBeenCalledTimes(1);
  });

  it('10. mouse pointer 드래그 dx +80 -> onSwipeRight 1회 호출된다', () => {
    const onSwipeRight = vi.fn();
    const { result } = renderHook(() => useProductZoom({ onSwipeRight }));
    act(() => {
      result.current.wrapperProps.onPointerDown({ pointerType: 'mouse', clientX: 100, clientY: 100, pointerId: 1 } as any);
      result.current.wrapperProps.onPointerUp({ pointerType: 'mouse', clientX: 180, clientY: 100, pointerId: 1 } as any);
    });
    expect(onSwipeRight).toHaveBeenCalledTimes(1);
  });

  it('11. scale 1.5(줌 상태)에서는 mouse pointer 드래그 시 스와이프가 0회 호출된다', () => {
    const onSwipeUp = vi.fn(), onSwipeRight = vi.fn();
    const { result } = renderHook(() => useProductZoom({ onSwipeUp, onSwipeRight }));
    act(() => {
      for (let i = 0; i < 3; i++) result.current.wrapperProps.onKeyDown({ key: '+', preventDefault: () => {} } as any);
    });
    expect(result.current.scale).toBeGreaterThan(1);
    act(() => {
      result.current.wrapperProps.onPointerDown({ pointerType: 'mouse', clientX: 100, clientY: 100, pointerId: 1 } as any);
      result.current.wrapperProps.onPointerUp({ pointerType: 'mouse', clientX: 100, clientY: 20, pointerId: 1 } as any);
      result.current.wrapperProps.onPointerDown({ pointerType: 'mouse', clientX: 100, clientY: 100, pointerId: 2 } as any);
      result.current.wrapperProps.onPointerUp({ pointerType: 'mouse', clientX: 180, clientY: 100, pointerId: 2 } as any);
    });
    expect(onSwipeUp).toHaveBeenCalledTimes(0);
    expect(onSwipeRight).toHaveBeenCalledTimes(0);
  });

  it('12. committedScale 3케이스 (제스처 중 1 유지, 종료 후 확정, 리셋 시 1)', () => {
    const { result } = renderHook(() => useProductZoom());
    // 1. 제스처 중: 핀치 드래그로 scale 증가하지만 committedScale은 1 유지
    act(() => {
      result.current.wrapperProps.onPointerDown({ pointerId: 1, clientX: 100, clientY: 100 } as any);
      result.current.wrapperProps.onPointerDown({ pointerId: 2, clientX: 200, clientY: 100 } as any);
      result.current.wrapperProps.onPointerMove({ pointerId: 2, clientX: 300, clientY: 100 } as any);
    });
    expect(result.current.scale).toBeGreaterThan(1);
    expect(result.current.committedScale).toBe(1);

    // 2. 종료 후: 포인터 해제 시 확정 배율 반영
    act(() => {
      result.current.wrapperProps.onPointerUp({ pointerId: 1 } as any);
      result.current.wrapperProps.onPointerUp({ pointerId: 2 } as any);
    });
    expect(result.current.committedScale).toBe(result.current.scale);

    // 3. 리셋 시: 1로 리셋
    act(() => { result.current.resetZoom(); });
    expect(result.current.scale).toBe(1);
    expect(result.current.committedScale).toBe(1);
  });
});
