// @vitest-environment jsdom
import React from "react";
(globalThis as any).React = React;

import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { AdminHandoverNotes } from "../AdminHandoverNotes";
import { HANDOVER_TEXTS } from "./handoverTexts";
import { ymdKst } from "@shared/kst";

const mockNotesQuery = vi.fn();
const mockUser = {
  openId: "agent-gangnam",
  role: "manager",
  branchId: "branch-gangnam",
};

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({
      adminOps: {
        operationNotes: { invalidate: vi.fn(), fetch: vi.fn() },
      },
    }),
    admin: {
      me: { useQuery: () => ({ data: mockUser }) },
    },
    adminOps: {
      organizationUnits: { useQuery: () => ({ data: [{ id: "branch-gangnam", name: "강남점", active: 1 }] }) },
      operationNotes: { useQuery: (...args: any[]) => mockNotesQuery(...args) },
      addOperationNote: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
      acknowledgeOperationNote: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
      updateOperationNote: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
      deleteOperationNote: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
    },
  },
}));

describe("AdminHandoverNotes UI 시험", () => {
  const today = ymdKst();

  beforeEach(() => {
    mockUser.openId = "agent-gangnam";
    mockUser.role = "manager";
    mockUser.branchId = "branch-gangnam";

    mockNotesQuery.mockImplementation((input: any) => ({
      data: {
        items: [
          {
            id: "note-mine",
            authorId: "agent-gangnam",
            body: "내가 작성한 인계 메모",
            priority: "normal",
            createdAt: new Date().toISOString(),
          },
          {
            id: "note-other",
            authorId: "agent-other",
            body: "동료가 작성한 인계 메모",
            priority: "urgent",
            createdAt: new Date().toISOString(),
          },
        ],
        nextCursor: null,
      },
      isLoading: false,
    }));
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("1. 날짜 바꾸면 그 날짜로 조회한다", () => {
    render(<AdminHandoverNotes branchId="branch-gangnam" />);
    expect(mockNotesQuery).toHaveBeenCalledWith(
      expect.objectContaining({ entityId: "branch-gangnam", dateKst: today }),
      expect.anything()
    );

    // 전날 버튼 클릭
    const prevBtn = screen.getByRole("button", { name: HANDOVER_TEXTS.prevDay });
    fireEvent.click(prevBtn);

    const prevDateCall = mockNotesQuery.mock.calls[mockNotesQuery.mock.calls.length - 1][0];
    expect(prevDateCall.dateKst).not.toBe(today);
    expect(prevDateCall.dateKst < today).toBe(true);
  });

  it("2. 과거 날짜면 등록 입력창이 없고 '오늘로 돌아가기' 버튼이 노출된다", () => {
    render(<AdminHandoverNotes branchId="branch-gangnam" />);
    // 오늘 날짜 상태에서는 입력창 노출
    expect(screen.getByPlaceholderText(HANDOVER_TEXTS.inputPlaceholder)).toBeDefined();

    // 전날 버튼 클릭 (과거 날짜 이동)
    const prevBtn = screen.getByRole("button", { name: HANDOVER_TEXTS.prevDay });
    fireEvent.click(prevBtn);

    // 과거 날짜에서는 입력창이 숨겨지고 안내 문구 및 '오늘로 돌아가기' 버튼 표시
    expect(screen.queryByPlaceholderText(HANDOVER_TEXTS.inputPlaceholder)).toBeNull();
    const backBtn = screen.getByRole("button", { name: HANDOVER_TEXTS.backToToday });
    expect(backBtn).toBeDefined();

    // '오늘로 돌아가기' 클릭 시 다시 오늘로 복귀하여 입력창 노출
    fireEvent.click(backBtn);
    expect(screen.getByPlaceholderText(HANDOVER_TEXTS.inputPlaceholder)).toBeDefined();
  });

  it("3. 일반 팀장은 남의 메모에 수정·삭제 버튼이 없고, 본인 메모에만 노출된다", () => {
    render(<AdminHandoverNotes branchId="branch-gangnam" />);

    // 수정 버튼(aria-label="수정")과 삭제 버튼(aria-label="삭제")을 찾음
    const editButtons = screen.queryAllByRole("button", { name: HANDOVER_TEXTS.editBtn });
    const deleteButtons = screen.queryAllByRole("button", { name: HANDOVER_TEXTS.deleteBtn });

    // 본인 메모(note-mine) 1건에만 노출되어야 하므로 각각 정확히 1개여야 함
    expect(editButtons.length).toBe(1);
    expect(deleteButtons.length).toBe(1);
  });

  it("4. 대표(president) 역할은 남의 메모에도 수정·삭제 버튼이 노출된다", () => {
    mockUser.role = "president";
    render(<AdminHandoverNotes branchId="branch-gangnam" />);

    const editButtons = screen.queryAllByRole("button", { name: HANDOVER_TEXTS.editBtn });
    const deleteButtons = screen.queryAllByRole("button", { name: HANDOVER_TEXTS.deleteBtn });

    // 2건(본인 + 남의 것) 모두에 수정·삭제 노출
    expect(editButtons.length).toBe(2);
    expect(deleteButtons.length).toBe(2);
  });
});
