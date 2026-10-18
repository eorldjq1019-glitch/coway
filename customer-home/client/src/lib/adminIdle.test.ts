// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { renderHook, act, cleanup } from "@testing-library/react";
import {
  useAdminIdle,
  useIsAdminIdle,
  recordAdminActivity,
  setAdminIdleForTest,
  resetAdminIdleState,
  DEFAULT_ADMIN_IDLE_TIMEOUT_MS,
  ADMIN_LAST_ACTIVITY_KEY,
} from "./adminIdle";

const memoryStore = new Map<string, string>();
const mockLocalStorage = {
  getItem: (key: string) => memoryStore.get(key) ?? null,
  setItem: (key: string, val: string) => { memoryStore.set(key, val); },
  removeItem: (key: string) => { memoryStore.delete(key); },
  clear: () => { memoryStore.clear(); },
};

Object.defineProperty(globalThis, "localStorage", {
  value: mockLocalStorage,
  writable: true,
});
if (typeof window !== "undefined") {
  Object.defineProperty(window, "localStorage", {
    value: mockLocalStorage,
    writable: true,
  });
}

describe("adminIdle 자리 비움 감지", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    resetAdminIdleState();
    mockLocalStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.clearAllTimers();
    vi.useRealTimers();
    resetAdminIdleState();
  });

  it("10분(600,000ms) 동안 입력이 없으면 idle 상태로 전환된다", () => {
    const { result, unmount } = renderHook(() => useAdminIdle());
    expect(result.current.isIdle).toBe(false);

    // 9분 59초 경과 시점: 여전히 active
    act(() => {
      vi.advanceTimersByTime(DEFAULT_ADMIN_IDLE_TIMEOUT_MS - 1000);
    });
    expect(result.current.isIdle).toBe(false);

    // 10분 도달 시점: idle로 전환
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(result.current.isIdle).toBe(true);
    unmount();
  });

  it("idle 상태에서 사용자 입력(pointerdown, keydown 등)이 발생하면 즉시 active로 복귀하고 onWake가 호출된다", () => {
    const onWake = vi.fn();
    const { result, unmount } = renderHook(() => useAdminIdle({ onWake }));

    // 10분 경과로 idle 진입
    act(() => {
      vi.advanceTimersByTime(DEFAULT_ADMIN_IDLE_TIMEOUT_MS + 5000);
    });
    expect(result.current.isIdle).toBe(true);

    // pointerdown 입력 발생
    act(() => {
      window.dispatchEvent(new Event("pointerdown"));
    });
    expect(result.current.isIdle).toBe(false);
    expect(onWake).toHaveBeenCalledTimes(1);

    // 다시 idle 전환 후 keydown 입력 발생
    act(() => {
      vi.advanceTimersByTime(DEFAULT_ADMIN_IDLE_TIMEOUT_MS + 5000);
    });
    expect(result.current.isIdle).toBe(true);

    // Ensure 1s passes for wake throttle
    act(() => {
      vi.advanceTimersByTime(2000);
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
    });
    expect(result.current.isIdle).toBe(false);
    expect(onWake).toHaveBeenCalledTimes(2);
    unmount();
  });

  it("언마운트 시 모든 이벤트 리스너와 타이머가 정상 해제(cleanup)된다", () => {
    const removeEventListenerSpy = vi.spyOn(window, "removeEventListener");
    const docRemoveSpy = vi.spyOn(document, "removeEventListener");

    const { unmount } = renderHook(() => useAdminIdle());
    unmount();

    expect(removeEventListenerSpy).toHaveBeenCalledWith("pointermove", expect.any(Function));
    expect(removeEventListenerSpy).toHaveBeenCalledWith("pointerdown", expect.any(Function));
    expect(removeEventListenerSpy).toHaveBeenCalledWith("keydown", expect.any(Function));
    expect(removeEventListenerSpy).toHaveBeenCalledWith("wheel", expect.any(Function));
    expect(removeEventListenerSpy).toHaveBeenCalledWith("touchstart", expect.any(Function));
    expect(removeEventListenerSpy).toHaveBeenCalledWith("scroll", expect.any(Function));
    expect(removeEventListenerSpy).toHaveBeenCalledWith("focus", expect.any(Function));
    expect(removeEventListenerSpy).toHaveBeenCalledWith("storage", expect.any(Function));
    expect(docRemoveSpy).toHaveBeenCalledWith("visibilitychange", expect.any(Function));

    removeEventListenerSpy.mockRestore();
    docRemoveSpy.mockRestore();
  });

  it("다른 탭의 storage 이벤트 수신 시 활동 시각이 동기화되고 idle이 해제된다", () => {
    const onWake = vi.fn();
    const { result, unmount } = renderHook(() => useAdminIdle({ onWake }));

    act(() => {
      vi.advanceTimersByTime(DEFAULT_ADMIN_IDLE_TIMEOUT_MS + 5000);
    });
    expect(result.current.isIdle).toBe(true);

    // 다른 탭에서 adminLastActivity 갱신 이벤트 수신
    act(() => {
      const storageEvent = new StorageEvent("storage", {
        key: ADMIN_LAST_ACTIVITY_KEY,
        newValue: String(Date.now()),
      });
      window.dispatchEvent(storageEvent);
    });

    expect(result.current.isIdle).toBe(false);
    expect(onWake).toHaveBeenCalled();
    unmount();
  });

  it("pointermove는 1초 스로틀되어 과도한 활동 갱신을 방지한다", () => {
    const { unmount } = renderHook(() => useAdminIdle());
    const setItemSpy = vi.spyOn(mockLocalStorage, "setItem");

    act(() => {
      window.dispatchEvent(new Event("pointermove"));
      window.dispatchEvent(new Event("pointermove"));
      window.dispatchEvent(new Event("pointermove"));
    });

    expect(setItemSpy).toHaveBeenCalledTimes(1);

    setItemSpy.mockRestore();
    unmount();
  });
});
