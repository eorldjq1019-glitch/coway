// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { AdminProductTagPicker } from "./AdminProductTagPicker";

let mockTagsData: any = [{ id: "t1", slug: "living", label: "거실", active: 1 }];
let mockTagsError: any = null;

vi.mock("@/lib/trpc", () => ({
  trpc: {
    adminOps: {
      tags: {
        useQuery: () => ({
          data: mockTagsData,
          error: mockTagsError,
          isLoading: false,
        }),
      },
    },
  },
}));

describe("AdminProductTagPicker", () => {
  beforeEach(() => {
    mockTagsData = [{ id: "t1", slug: "living", label: "거실", active: 1 }];
    mockTagsError = null;
  });

  afterEach(() => {
    cleanup();
  });

  it("사전 [slug living, label 거실] + value 거실, 원룸 -> 거실 칩 선택 상태, 원룸 칩은 안 보임", () => {
    const onChange = vi.fn();
    render(<AdminProductTagPicker value="거실, 원룸" onChange={onChange} />);

    const livingChip = screen.getByRole("button", { name: "거실" });
    expect(livingChip).toBeTruthy();
    expect(livingChip.getAttribute("aria-pressed")).toBe("true");

    expect(screen.queryByText("원룸")).toBeNull();
  });

  it("거실 칩 해제 -> onChange(원룸)", () => {
    const onChange = vi.fn();
    render(<AdminProductTagPicker value="거실, 원룸" onChange={onChange} />);

    const livingChip = screen.getByRole("button", { name: "거실" });
    fireEvent.click(livingChip);

    expect(onChange).toHaveBeenCalledWith("원룸");
  });

  it("value '' 에서 거실 칩 선택 -> onChange(원룸, 투룸, 다가구, living)", () => {
    const onChange = vi.fn();
    render(<AdminProductTagPicker value="" onChange={onChange} />);

    const livingChip = screen.getByRole("button", { name: "거실" });
    expect(livingChip.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(livingChip);

    expect(onChange).toHaveBeenCalledWith("원룸, 투룸, 다가구, living");
  });

  it("value '옛태그' -> '사전에 없는 태그' 칩 1개, ✕ -> onChange('')", () => {
    const onChange = vi.fn();
    render(<AdminProductTagPicker value="옛태그" onChange={onChange} />);

    expect(screen.getByText("옛태그")).toBeTruthy();
    expect(screen.getByText(/사전에 없는 태그/)).toBeTruthy();

    const deleteBtn = screen.getByRole("button", { name: "옛태그 삭제" });
    fireEvent.click(deleteBtn);

    expect(onChange).toHaveBeenCalledWith("");
  });

  it("사전 조회 오류 -> 쉼표 입력칸 표시", () => {
    mockTagsError = new Error("Failed to load tag dictionary");
    const onChange = vi.fn();
    render(<AdminProductTagPicker value="초고온수, 슬림" onChange={onChange} />);

    const input = screen.getByPlaceholderText("예: 슬림, 초고온수, 패밀리, 신혼");
    expect(input).toBeTruthy();
    expect((input as HTMLInputElement).value).toBe("초고온수, 슬림");

    fireEvent.change(input, { target: { value: "새태그" } });
    expect(onChange).toHaveBeenCalledWith("새태그");
  });
});
