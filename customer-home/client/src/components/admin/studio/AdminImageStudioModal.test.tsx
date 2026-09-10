/** @vitest-environment jsdom */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent, waitFor } from "@testing-library/react";
import React from "react";
import { AdminImageStudioModal } from "./AdminImageStudioModal";

const { mockToast, mockMutateAsync } = vi.hoisted(() => ({
  mockToast: { success: vi.fn(), error: vi.fn() },
  mockMutateAsync: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: mockToast,
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    adminAssets: {
      upload: {
        useMutation: () => ({
          mutateAsync: mockMutateAsync,
          isPending: false,
        }),
      },
    },
  },
}));

describe("AdminImageStudioModal Component", () => {
  const origFetch = global.fetch;
  const origGetContext = HTMLCanvasElement.prototype.getContext;

  beforeEach(() => {
    vi.clearAllMocks();
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      blob: async () => new Blob(["test-bytes"], { type: "image/png" }),
    }) as any;

    HTMLCanvasElement.prototype.getContext = vi.fn().mockReturnValue({
      clearRect: vi.fn(),
      drawImage: vi.fn(),
      save: vi.fn(),
      restore: vi.fn(),
      filter: "none",
    }) as any;
  });

  afterEach(() => {
    global.fetch = origFetch;
    HTMLCanvasElement.prototype.getContext = origGetContext;
    cleanup();
  });

  it("1 & 2. isOpen=true 시 예외 없이 렌더되고 studio-live-canvas 캔버스가 존재한다", () => {
    const { container } = render(
      <AdminImageStudioModal
        isOpen={true}
        onClose={vi.fn()}
        productId="prod-test-1"
        productImage="/products/coway_purifier.png"
        onSaveComposedImage={vi.fn()}
      />
    );

    const canvasElement = container.querySelector(".studio-live-canvas");
    expect(canvasElement).not.toBeNull();
    expect(screen.getByText("코웨이 럭셔리 공간 씬 & AI 이미지 스튜디오")).toBeDefined();
  });

  it("3. isOpen=false 시 내용이 렌더되지 않고 studio-live-canvas 캔버스가 존재하지 않는다", () => {
    const { container } = render(
      <AdminImageStudioModal
        isOpen={false}
        onClose={vi.fn()}
        productId="prod-test-1"
        productImage="/products/coway_purifier.png"
        onSaveComposedImage={vi.fn()}
      />
    );

    const canvasElement = container.querySelector(".studio-live-canvas");
    expect(canvasElement).toBeNull();
  });

  it("4. AI 누끼 실패 시 UI에 오류 문구가 렌더되고 toast.error가 호출된다", async () => {
    mockMutateAsync.mockResolvedValueOnce({
      original: { url: "https://storage.test/orig.png" },
      processed: null,
      processingError: "AI 배경 분리에 실패했습니다.",
    });

    render(
      <AdminImageStudioModal
        isOpen={true}
        onClose={vi.fn()}
        productId="prod-test-1"
        productImage="/products/coway_purifier.png"
        onSaveComposedImage={vi.fn()}
      />
    );

    const aiBtn = screen.getByRole("button", { name: /1초 AI 자동 누끼 분리/ });
    fireEvent.click(aiBtn);

    await waitFor(() => {
      expect(mockToast.error).toHaveBeenCalledWith("AI 배경 분리에 실패했습니다.");
    });
    expect(screen.getByText("AI 배경 분리에 실패했습니다.")).toBeDefined();
  });

  it("5. AI 누끼 성공 시 오류 문구 없이 버튼 텍스트가 갱신되고 toast.success가 호출된다", async () => {
    mockMutateAsync.mockResolvedValueOnce({
      original: { url: "https://storage.test/orig.png" },
      processed: { url: "https://storage.test/cutout.png" },
      processingError: null,
    });

    render(
      <AdminImageStudioModal
        isOpen={true}
        onClose={vi.fn()}
        productId="prod-test-1"
        productImage="/products/coway_purifier.png"
        onSaveComposedImage={vi.fn()}
      />
    );

    const aiBtn = screen.getByRole("button", { name: /1초 AI 자동 누끼 분리/ });
    fireEvent.click(aiBtn);

    await waitFor(() => {
      expect(mockToast.success).toHaveBeenCalledWith("AI 누끼 추출이 완료되었습니다.");
    });
    expect(screen.queryByText("AI 배경 분리에 실패했습니다.")).toBeNull();
    expect(screen.getByText("✅ AI 누끼 적용됨")).toBeDefined();
  });
});
