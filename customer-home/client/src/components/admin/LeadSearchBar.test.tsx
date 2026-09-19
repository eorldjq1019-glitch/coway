/** @vitest-environment jsdom */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import React from "react";
(globalThis as any).React = React;
import { LeadSearchBar } from "./LeadSearchBar";

const mockDeleteMutateAsync = vi.fn().mockResolvedValue({ success: true });
const mockRefetch = vi.fn();

vi.mock("../../lib/trpc", () => ({
  trpc: {
    leadSearch: {
      listFilters: {
        useQuery: vi.fn(() => ({
          data: [
            { id: "filter-1", name: "서울 신규 리드", criteria: { query: "서울", status: ["new"] } },
          ],
          refetch: mockRefetch,
        })),
      },
      saveFilter: {
        useMutation: vi.fn(() => ({
          mutateAsync: vi.fn(),
          isPending: false,
        })),
      },
      deleteFilter: {
        useMutation: vi.fn(() => ({
          mutateAsync: mockDeleteMutateAsync,
          isPending: false,
        })),
      },
    },
  },
}));

vi.mock("@/lib/i18n/useI18n", () => ({
  useI18n: () => ({
    t: (key: string) => {
      if (key === "leadSearch.deleteFilter") return "필터 삭제";
      if (key === "leadSearch.savedFilters") return "저장된 필터";
      return key;
    },
  }),
}));

describe("LeadSearchBar Component", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(window, "confirm").mockReturnValue(true);
  });

  afterEach(() => {
    cleanup();
  });

  it("저장된 필터의 삭제 버튼 클릭 시 deleteFilterMut.mutateAsync가 해당 id로 호출된다", async () => {
    render(
      <LeadSearchBar
        query=""
        onQueryChange={vi.fn()}
        status={[]}
        onStatusChange={vi.fn()}
      />
    );

    // Filter name should be displayed
    expect(screen.getByText("서울 신규 리드")).toBeTruthy();

    // Find delete button by aria-label
    const deleteBtn = screen.getByLabelText("필터 삭제");
    expect(deleteBtn).toBeTruthy();

    // Click delete
    fireEvent.click(deleteBtn);

    expect(mockDeleteMutateAsync).toHaveBeenCalledWith({ filterId: "filter-1" });
  });
});
