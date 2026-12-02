// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";
import { AdminLandingTextsEditor } from "./AdminLandingTextsEditor";
import { trpc } from "@/lib/trpc";

let mockLandingTextsData: Record<string, string> = {};
const mockMutateAsync = vi.fn();
const mockRefetch = vi.fn();

vi.mock("@/lib/trpc", () => ({
  trpc: {
    partnerAdmin: {
      landingTexts: {
        useQuery: () => ({
          data: mockLandingTextsData,
          isLoading: false,
          refetch: mockRefetch,
        }),
      },
      updateLandingTexts: {
        useMutation: () => ({
          mutateAsync: mockMutateAsync,
          isPending: false,
        }),
      },
    },
  },
}));

describe("AdminLandingTextsEditor", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockLandingTextsData = {
      "hero.badge1": "기존 뱃지1",
      "hero.badge2": "기존 뱃지2",
    };
  });

  afterEach(() => {
    cleanup();
  });

  it("1. 섹션 제목들이 보인다", () => {
    render(<AdminLandingTextsEditor />);
    expect(screen.getAllByText(/히어로/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/하는 일/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/소개 제품/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/수입 계산기/).length).toBeGreaterThan(0);
  });

  it("2. '비우면 기본 문구' 표시가 존재한다", () => {
    render(<AdminLandingTextsEditor />);
    const defaultNotices = screen.getAllByText(/비우면 기본 문구:/);
    expect(defaultNotices.length).toBeGreaterThan(0);
    const badges = screen.getAllByText(/가입비·교육비/);
    expect(badges.length).toBeGreaterThan(0);
  });

  it("3. 한 칸만 바꾸고 저장 -> mutate 1회·patch 에 그 키 하나", async () => {
    mockMutateAsync.mockResolvedValueOnce({ success: true });
    render(<AdminLandingTextsEditor />);

    const badge1Input = screen.getByDisplayValue("기존 뱃지1");
    fireEvent.change(badge1Input, { target: { value: "새로운 뱃지1" } });

    const saveBtn = screen.getByRole("button", { name: "변경사항 저장" });
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(mockMutateAsync).toHaveBeenCalledTimes(1);
    });

    expect(mockMutateAsync).toHaveBeenCalledWith({
      patch: {
        "hero.badge1": "새로운 뱃지1",
      },
    });
  });

  it("4. 칸을 지우고 저장 -> 그 키 null", async () => {
    mockMutateAsync.mockResolvedValueOnce({ success: true });
    render(<AdminLandingTextsEditor />);

    const badge1Input = screen.getByDisplayValue("기존 뱃지1");
    fireEvent.change(badge1Input, { target: { value: "" } });

    const saveBtn = screen.getByRole("button", { name: "변경사항 저장" });
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(mockMutateAsync).toHaveBeenCalledTimes(1);
    });

    expect(mockMutateAsync).toHaveBeenCalledWith({
      patch: {
        "hero.badge1": null,
      },
    });
  });

  it("5. max 초과 입력 불가 (maxLength 확인)", () => {
    render(<AdminLandingTextsEditor />);
    const badge1Input = screen.getByDisplayValue("기존 뱃지1");
    // hero.badge1 has max: 30
    expect(badge1Input.getAttribute("maxLength")).toBe("30");
  });

  it("6. 처음엔 첫 섹션 입력칸만 있고 둘째 섹션 입력칸은 없다, 둘째 섹션을 열면 생기고 닫았다 열어도 값 유지", () => {
    const { container } = render(<AdminLandingTextsEditor />);

    // 첫 섹션(히어로)의 입력칸은 DOM에 존재
    expect(screen.queryByDisplayValue("기존 뱃지1")).not.toBeNull();

    // 둘째 섹션(하는 일)의 placeholder "렌탈 소개 프리랜서란?" 는 처음엔 DOM에 없음
    expect(screen.queryByPlaceholderText("렌탈 소개 프리랜서란?")).toBeNull();

    // 둘째 섹션 summary 클릭하여 열기
    const summaries = container.querySelectorAll("summary");
    fireEvent.click(summaries[1]);

    // 이제 둘째 섹션의 input이 DOM에 생성됨
    const whatDescInput = screen.getByPlaceholderText("렌탈 소개 프리랜서란?");
    expect(whatDescInput).not.toBeNull();

    // 입력값 변경
    fireEvent.change(whatDescInput, { target: { value: "새로운 하는 일 설명" } });
    expect(screen.getByDisplayValue("새로운 하는 일 설명")).not.toBeNull();

    // 둘째 섹션 다시 닫기
    fireEvent.click(summaries[1]);
    expect(screen.queryByDisplayValue("새로운 하는 일 설명")).toBeNull();

    // 다시 열기 -> 입력한 값이 그대로 남아 있는지 확인
    fireEvent.click(summaries[1]);
    expect(screen.getByDisplayValue("새로운 하는 일 설명")).not.toBeNull();
  });
});
