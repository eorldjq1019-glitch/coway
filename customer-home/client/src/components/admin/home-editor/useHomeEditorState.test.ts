// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useHomeEditorState } from "./useHomeEditorState";
import { DEFAULT_HOME_LAYOUT } from "@shared/homeLayout";

const mockUseQuery = vi.fn();
const mockMutateAsync = vi.fn();

vi.mock("@/lib/trpc", () => ({
  trpc: {
    homeLayout: {
      editorState: {
        useQuery: (...args: any[]) => mockUseQuery(...args),
      },
      saveDraft: {
        useMutation: () => ({
          mutateAsync: (...args: any[]) => mockMutateAsync(...args),
        }),
      },
    },
  },
}));

describe("useHomeEditorState", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    mockUseQuery.mockReturnValue({
      data: {
        draft: DEFAULT_HOME_LAYOUT,
        published: null,
        draftRevisionId: "rev-init-1",
        history: [],
      },
      isLoading: false,
      refetch: vi.fn(),
    });
    mockMutateAsync.mockReset();
    mockMutateAsync.mockResolvedValue({
      draftRevisionId: "rev-res-2",
      revisionId: "rev-res-2",
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("변경 후 1초 안에 saveDraft 0회, 1초 뒤 1회 호출된다", async () => {
    const { result } = renderHook(() => useHomeEditorState());

    act(() => {
      result.current.moveSection("categoryShortcuts", "down");
    });

    // 500ms: 아직 호출되지 않음
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(mockMutateAsync).toHaveBeenCalledTimes(0);

    // 총 1000ms: 1회 호출됨
    await act(async () => {
      vi.advanceTimersByTime(500);
    });
    expect(mockMutateAsync).toHaveBeenCalledTimes(1);
  });

  it("연속 변경은 디바운스되어 1회로 합쳐져 호출된다", async () => {
    const { result } = renderHook(() => useHomeEditorState());

    act(() => {
      result.current.moveSection("categoryShortcuts", "down");
    });
    act(() => {
      vi.advanceTimersByTime(400);
    });
    act(() => {
      result.current.toggleSectionVisible("review");
    });
    act(() => {
      vi.advanceTimersByTime(400);
    });
    act(() => {
      result.current.moveSection("best", "down");
    });

    // 마지막 변경 후 0ms 경과: 0회
    expect(mockMutateAsync).toHaveBeenCalledTimes(0);

    act(() => {
      vi.advanceTimersByTime(600);
    });
    // 마지막 변경 후 600ms 경과: 아직 0회
    expect(mockMutateAsync).toHaveBeenCalledTimes(0);

    await act(async () => {
      vi.advanceTimersByTime(400);
    });
    // 마지막 변경 후 1000ms 도달: 1회만 호출됨
    expect(mockMutateAsync).toHaveBeenCalledTimes(1);
  });

  it("CONFLICT 응답 시 충돌 상태로 전환된다", async () => {
    mockMutateAsync.mockRejectedValueOnce({
      data: { code: "CONFLICT" },
      message: "DRAFT_CONFLICT",
    });

    const { result } = renderHook(() => useHomeEditorState());

    act(() => {
      result.current.moveSection("categoryShortcuts", "down");
    });

    await act(async () => {
      vi.advanceTimersByTime(1000);
    });

    expect(mockMutateAsync).toHaveBeenCalledTimes(1);
    expect(result.current.saveStatus).toBe("conflict");
    expect(result.current.conflict).toBe(true);
  });

  it("saveDraft 호출 시 baseRevisionId가 직전 응답의 id로 갱신되어 전달된다", async () => {
    mockMutateAsync.mockResolvedValueOnce({
      draftRevisionId: "rev-saved-999",
      revisionId: "rev-saved-999",
    });

    const { result } = renderHook(() => useHomeEditorState());

    act(() => {
      result.current.moveSection("categoryShortcuts", "down");
    });

    await act(async () => {
      vi.advanceTimersByTime(1000);
    });

    expect(mockMutateAsync).toHaveBeenCalledTimes(1);
    expect(mockMutateAsync).toHaveBeenLastCalledWith(
      expect.objectContaining({
        baseRevisionId: "rev-init-1",
      })
    );

    mockMutateAsync.mockResolvedValueOnce({
      draftRevisionId: "rev-saved-1000",
      revisionId: "rev-saved-1000",
    });

    act(() => {
      result.current.toggleSectionVisible("review");
    });

    await act(async () => {
      vi.advanceTimersByTime(1000);
    });

    expect(mockMutateAsync).toHaveBeenCalledTimes(2);
    expect(mockMutateAsync).toHaveBeenLastCalledWith(
      expect.objectContaining({
        baseRevisionId: "rev-saved-999",
      })
    );
  });
});
