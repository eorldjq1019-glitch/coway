// @vitest-environment jsdom
import React from "react";
(globalThis as any).React = React;
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { AdminCustomerTable } from "./AdminCustomerTable";

const mockLeads = [
  {
    id: "lead-1",
    customerName: "홍길동",
    phone: "010-1111-2222",
    leadStage: "consulting",
    status: "consulting",
    assigneeName: "상담원A",
    region: "서울",
    preferredTime: "오전",
    createdAt: new Date("2026-09-01T10:00:00Z"),
  },
  {
    id: "lead-2",
    customerName: "김철수",
    phone: "010-3333-4444",
    leadStage: "lost",
    status: "lost",
    assigneeName: "상담원B",
    region: "부산",
    preferredTime: "오후",
    createdAt: new Date("2026-09-02T11:00:00Z"),
  },
  {
    id: "lead-3",
    customerName: "이영희",
    phone: "010-5555-6666",
    leadStage: "new",
    status: "new",
    assigneeName: null,
    region: "인천",
    preferredTime: "상시",
    createdAt: new Date("2026-09-03T12:00:00Z"),
  },
];

vi.mock("@/lib/trpc", () => ({
  trpc: {
    adminOps: {
      consultationRequests: {
        useQuery: () => ({
          data: mockLeads,
          isFetching: false,
          refetch: vi.fn(),
        }),
      },
    },
  },
}));

vi.mock("./AdminLeadDetailDrawer", () => ({
  AdminLeadDetailDrawer: () => null,
}));

describe("AdminCustomerTable", () => {
  afterEach(() => {
    cleanup();
  });

  it("(a) query='홍' 이면 이름에 홍 없는 행이 안 보인다", () => {
    render(
      <AdminCustomerTable
        query="홍"
        stages={[]}
        selectedIds={[]}
        onToggleSelect={vi.fn()}
      />
    );

    expect(screen.getByText("홍길동")).toBeDefined();
    expect(screen.queryByText("김철수")).toBeNull();
    expect(screen.queryByText("이영희")).toBeNull();
  });

  it("(b) stages=['lost'] 면 그 단계만", () => {
    render(
      <AdminCustomerTable
        query=""
        stages={["lost"]}
        selectedIds={[]}
        onToggleSelect={vi.fn()}
      />
    );

    expect(screen.queryByText("홍길동")).toBeNull();
    expect(screen.getByText("김철수")).toBeDefined();
    expect(screen.queryByText("이영희")).toBeNull();
  });

  it("(c) 행 체크박스 클릭 시 onToggleSelect(id,true) 호출", () => {
    const handleToggleSelect = vi.fn();
    render(
      <AdminCustomerTable
        query=""
        stages={[]}
        selectedIds={[]}
        onToggleSelect={handleToggleSelect}
      />
    );

    const checkbox = screen.getByLabelText("홍길동");
    expect(checkbox).toBeDefined();

    fireEvent.click(checkbox);
    expect(handleToggleSelect).toHaveBeenCalledWith("lead-1", true);
  });
});
