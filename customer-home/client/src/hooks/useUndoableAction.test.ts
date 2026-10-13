// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";

let onClick: (() => void) | undefined;
vi.mock("sonner", () => ({ toast: vi.fn((_m: string, o: any) => { onClick = o.action.onClick; }) }));
import { useUndoableAction } from "./useUndoableAction";

const opts = { message: "m", undoLabel: "u" };
beforeEach(() => { vi.useFakeTimers(); onClick = undefined; });
afterEach(() => vi.useRealTimers());

describe("useUndoableAction", () => {
  it("5초 경과 → run 1회", () => {
    const run = vi.fn();
    const { result } = renderHook(() => useUndoableAction());
    act(() => result.current.schedule(run, opts));
    act(() => { vi.advanceTimersByTime(5000); });
    expect(run).toHaveBeenCalledTimes(1);
  });
  it("4초에 되돌리기 → run 0회·onUndo 1회", () => {
    const run = vi.fn(), onUndo = vi.fn();
    const { result } = renderHook(() => useUndoableAction());
    act(() => result.current.schedule(run, { ...opts, onUndo }));
    act(() => { vi.advanceTimersByTime(4000); onClick?.(); });
    act(() => { vi.advanceTimersByTime(5000); });
    expect(run).not.toHaveBeenCalled();
    expect(onUndo).toHaveBeenCalledTimes(1);
  });
  it("2초에 unmount → run 1회", () => {
    const run = vi.fn();
    const { result, unmount } = renderHook(() => useUndoableAction());
    act(() => result.current.schedule(run, opts));
    act(() => { vi.advanceTimersByTime(2000); });
    unmount();
    expect(run).toHaveBeenCalledTimes(1);
    act(() => { vi.advanceTimersByTime(5000); });
    expect(run).toHaveBeenCalledTimes(1);
  });
});
