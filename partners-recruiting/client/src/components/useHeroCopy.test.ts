/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useHeroCopy, STORAGE_KEY } from "./useHeroCopy";
import {
  DEFAULT_HERO_EYEBROW,
  DEFAULT_HERO_HEADLINE,
  DEFAULT_HERO_STAT_LINE,
} from "./heroCopy";

let mockConfigQuery: any = () => ({ data: null, isLoading: true });
let mockSlidesQuery: any = () => ({ data: null, isLoading: true });

vi.mock("@/lib/trpc", () => ({
  trpc: {
    public: {
      config: { useQuery: () => mockConfigQuery() },
      heroSlides: { useQuery: () => mockSlidesQuery() },
    },
  },
}));

const mockStorage: Record<string, string> = {};
const memoryLocalStorage = {
  getItem: (key: string) => mockStorage[key] ?? null,
  setItem: (key: string, value: string) => { mockStorage[key] = String(value); },
  removeItem: (key: string) => { delete mockStorage[key]; },
  clear: () => { for (const k of Object.keys(mockStorage)) delete mockStorage[k]; },
};

describe("useHeroCopy", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    memoryLocalStorage.clear();
    Object.defineProperty(window, "localStorage", {
      value: memoryLocalStorage,
      writable: true,
      configurable: true,
    });
  });

  afterEach(() => {
    vi.runOnlyPendingTimers();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("(a) config·heroSlides 둘 다 isLoading true, 저장값 없음 → ready === false, 반환 문구는 기본값", () => {
    mockConfigQuery = () => ({ data: null, isLoading: true });
    mockSlidesQuery = () => ({ data: null, isLoading: true });
    const { result } = renderHook(() => useHeroCopy());
    expect(result.current.ready).toBe(false);
    expect(result.current.eyebrow).toBe(DEFAULT_HERO_EYEBROW);
    expect(result.current.headline).toBe(DEFAULT_HERO_HEADLINE);
    expect(result.current.statLine).toBe(DEFAULT_HERO_STAT_LINE);
  });

  it("(b) 둘 다 받음(isLoading false, data 에 heroCopy) → ready true, 문구 = 설정값, localStorage 키 저장", () => {
    mockConfigQuery = () => ({
      isLoading: false,
      data: { heroCopy: { eyebrow: "서버 설정 윗줄", headline: "서버 설정 큰 제목", statLine: "서버 설정 아랫줄" } },
    });
    mockSlidesQuery = () => ({ isLoading: false, data: [] });
    const { result } = renderHook(() => useHeroCopy());
    expect(result.current.ready).toBe(true);
    expect(result.current.eyebrow).toBe("서버 설정 윗줄");
    expect(result.current.headline).toBe("서버 설정 큰 제목");
    expect(result.current.statLine).toBe("서버 설정 아랫줄");
    const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "{}");
    expect(saved).toEqual({ eyebrow: "서버 설정 윗줄", headline: "서버 설정 큰 제목", statLine: "서버 설정 아랫줄" });
  });

  it("(c) 로딩 중 + 저장값 있음 → ready true, 문구 = 저장값(깜빡임 없이 바로)", () => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ eyebrow: "캐시된 윗줄", headline: "캐시된 큰 제목", statLine: "캐시된 아랫줄" }));
    mockConfigQuery = () => ({ data: null, isLoading: true });
    mockSlidesQuery = () => ({ data: null, isLoading: true });
    const { result } = renderHook(() => useHeroCopy());
    expect(result.current.ready).toBe(true);
    expect(result.current.eyebrow).toBe("캐시된 윗줄");
    expect(result.current.headline).toBe("캐시된 큰 제목");
    expect(result.current.statLine).toBe("캐시된 아랫줄");
  });

  it("(d) 로딩 중 2000ms 경과 → ready true, 기본값", () => {
    mockConfigQuery = () => ({ data: null, isLoading: true });
    mockSlidesQuery = () => ({ data: null, isLoading: true });
    const { result } = renderHook(() => useHeroCopy());
    expect(result.current.ready).toBe(false);
    act(() => { vi.advanceTimersByTime(1999); });
    expect(result.current.ready).toBe(false);
    act(() => { vi.advanceTimersByTime(1); });
    expect(result.current.ready).toBe(true);
    expect(result.current.eyebrow).toBe(DEFAULT_HERO_EYEBROW);
  });

  it("(e) isError → ready true, 기본값", () => {
    mockConfigQuery = () => ({ data: null, isLoading: false, isError: true });
    mockSlidesQuery = () => ({ data: null, isLoading: false, isError: false });
    const { result } = renderHook(() => useHeroCopy());
    expect(result.current.ready).toBe(true);
    expect(result.current.eyebrow).toBe(DEFAULT_HERO_EYEBROW);
  });

  it("(f) 목이 isLoading 을 주지 않음(undefined) → ready true(기존 시험 호환)", () => {
    mockConfigQuery = () => ({ data: null });
    mockSlidesQuery = () => ({ data: [{ eyebrow: "슬라이드 윗줄", headline: "슬라이드 큰 제목", statLine: "슬라이드 아랫줄" }] });
    const { result } = renderHook(() => useHeroCopy());
    expect(result.current.ready).toBe(true);
    expect(result.current.eyebrow).toBe("슬라이드 윗줄");
  });

  it("(g) localStorage 접근이 던져도 오류 없이 (a)~(f) 동작", () => {
    Object.defineProperty(window, "localStorage", {
      value: { getItem: () => { throw new Error("err"); }, setItem: () => { throw new Error("err"); } },
      writable: true, configurable: true,
    });
    mockConfigQuery = () => ({ data: null, isLoading: true });
    mockSlidesQuery = () => ({ data: null, isLoading: true });
    const { result } = renderHook(() => useHeroCopy());
    expect(result.current.ready).toBe(false);
    act(() => { vi.advanceTimersByTime(2000); });
    expect(result.current.ready).toBe(true);
  });

  it("(h) 받은 설정이 저장값과 다르면 받은 설정이 이긴다", () => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ eyebrow: "이전 캐시 윗줄", headline: "이전 캐시 큰 제목", statLine: "이전 캐시 아랫줄" }));
    mockConfigQuery = () => ({ isLoading: false, data: { heroCopy: { eyebrow: "새로운 설정 윗줄", headline: "새로운 설정 큰 제목", statLine: "새로운 설정 아랫줄" } } });
    mockSlidesQuery = () => ({ isLoading: false, data: [] });
    const { result } = renderHook(() => useHeroCopy());
    expect(result.current.ready).toBe(true);
    expect(result.current.eyebrow).toBe("새로운 설정 윗줄");
  });

  it("(i) defaults 지정 시 기본값 대체 및 캐시 키 분리 (:lp)", () => {
    mockConfigQuery = () => ({
      isLoading: false,
      data: { heroCopy: { eyebrow: "LP 윗줄", headline: "LP 큰 제목", statLine: "LP 아랫줄" } },
    });
    mockSlidesQuery = () => ({ isLoading: false, data: [] });
    const { result } = renderHook(() =>
      useHeroCopy({
        defaults: {
          eyebrow: "기본 LP 윗줄",
          headline: "기본 LP 큰 제목",
          statLine: "기본 LP 아랫줄",
        },
      })
    );
    expect(result.current.ready).toBe(true);
    expect(result.current.eyebrow).toBe("LP 윗줄");
    const lpSaved = JSON.parse(window.localStorage.getItem(`${STORAGE_KEY}:lp`) || "{}");
    expect(lpSaved).toEqual({ eyebrow: "LP 윗줄", headline: "LP 큰 제목", statLine: "LP 아랫줄" });
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });
});
