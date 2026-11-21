/** @vitest-environment jsdom */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import React from "react";
(globalThis as any).React = React;

import { AdminApiKeyPanel } from "./AdminApiKeyPanel";

const DEFAULT_PROVIDERS = [
  { provider: "gemini", name: "Google Gemini", placeholder: "AIzaSy..." },
  { provider: "openai", name: "OpenAI", placeholder: "sk-proj-..." },
  { provider: "anthropic", name: "Anthropic Claude", placeholder: "sk-ant-..." },
  { provider: "deepseek", name: "DeepSeek", placeholder: "sk-..." },
  { provider: "xai", name: "xAI Grok", placeholder: "xai-..." },
  { provider: "mistral", name: "Mistral", placeholder: "Mistral API 키" },
  { provider: "groq", name: "Groq", placeholder: "gsk_..." },
  { provider: "openrouter", name: "OpenRouter", placeholder: "sk-or-v1-..." },
  { provider: "upstage", name: "Upstage Solar", placeholder: "up_..." },
] as const;

function makeStatusList(overrides: Record<string, Partial<{ hasValue: boolean; maskedPreview: string; updatedAt: string | null }>> = {}) {
  return DEFAULT_PROVIDERS.map((p) => ({
    provider: p.provider,
    name: p.name,
    placeholder: p.placeholder,
    configKey: `llm.${p.provider}`,
    hasValue: false,
    maskedPreview: "미설정",
    updatedAt: null,
    updatedBy: null,
    ...overrides[p.provider],
  }));
}

let mockStatusData = makeStatusList();
const mockRefetch = vi.fn();
const mockSaveMutate = vi.fn();
const mockDeleteMutate = vi.fn();
const mockTestMutate = vi.fn();

vi.mock("@/lib/trpc", () => ({
  trpc: {
    llmOps: {
      getApiKeysStatus: {
        useQuery: vi.fn(() => ({
          data: mockStatusData,
          isLoading: false,
          isSuccess: true,
          refetch: mockRefetch,
        })),
      },
      deleteApiKey: {
        useMutation: vi.fn(() => ({
          mutate: mockDeleteMutate,
          mutateAsync: mockDeleteMutate,
          isPending: false,
        })),
      },
      testConnection: {
        useMutation: vi.fn(() => ({
          mutate: mockTestMutate,
          mutateAsync: mockTestMutate,
          isPending: false,
        })),
      },
    },
    systemConfigs: {
      save: {
        useMutation: vi.fn(() => ({
          mutate: mockSaveMutate,
          mutateAsync: mockSaveMutate,
          isPending: false,
        })),
      },
    },
  },
}));

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}));

describe("AdminApiKeyPanel", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockStatusData = makeStatusList();
  });

  afterEach(() => {
    cleanup();
  });

  it("저장된 키가 없으면 입력 줄 1개, 추가를 누르면 2개", () => {
    const { container } = render(<AdminApiKeyPanel />);
    expect(container.querySelectorAll('input[type="password"]').length).toBe(1);
    fireEvent.click(screen.getByRole("button", { name: /추가/ }));
    expect(container.querySelectorAll('input[type="password"]').length).toBe(2);
  });

  it("저장된 키는 가려진 값과 연결 확인·삭제만 보이고, 새 줄 회사 목록에서 빠진다", () => {
    mockStatusData = makeStatusList({
      gemini: { hasValue: true, maskedPreview: "AIza****k3Qz", updatedAt: null },
    });
    const { container } = render(<AdminApiKeyPanel />);
    expect(screen.getByText("AIza****k3Qz")).toBeTruthy();
    expect(container.querySelectorAll('input[type="password"]').length).toBe(0);

    fireEvent.click(screen.getByRole("button", { name: /추가/ }));
    const select = container.querySelector("select")!;
    const optionTexts = Array.from(select.querySelectorAll("option")).map((o) => o.textContent);
    expect(optionTexts).not.toContain("Google Gemini");
    expect(optionTexts).toContain("OpenAI");
  });

  it("회사를 안 고르고 저장하면 안내가 나오고 저장 호출 0", () => {
    render(<AdminApiKeyPanel />);
    fireEvent.click(screen.getByRole("button", { name: "저장" }));
    expect(screen.getByText("회사를 먼저 고르세요")).toBeTruthy();
    expect(mockSaveMutate).toHaveBeenCalledTimes(0);
  });

  it("키를 안 넣고 저장하면 안내가 나오고 저장 호출 0", () => {
    const { container } = render(<AdminApiKeyPanel />);
    const select = container.querySelector("select")!;
    fireEvent.change(select, { target: { value: "openai" } });
    fireEvent.click(screen.getByRole("button", { name: "저장" }));
    expect(screen.getByText("키를 붙여넣으세요")).toBeTruthy();
    expect(mockSaveMutate).toHaveBeenCalledTimes(0);
  });

  it("회사와 키를 넣고 저장하면 llm.<id> 로 비밀 저장한다", () => {
    const { container } = render(<AdminApiKeyPanel />);
    const select = container.querySelector("select")!;
    const input = container.querySelector('input[type="password"]')!;
    fireEvent.change(select, { target: { value: "openai" } });
    fireEvent.change(input, { target: { value: "sk-test-123" } });
    fireEvent.click(screen.getByRole("button", { name: "저장" }));
    expect(mockSaveMutate).toHaveBeenCalledTimes(1);
    expect(mockSaveMutate).toHaveBeenCalledWith({
      key: "llm.openai",
      valueJson: "sk-test-123",
      isSecret: 1,
    });
  });

  it("삭제는 확인창에서 예일 때만 호출한다", () => {
    mockStatusData = makeStatusList({
      gemini: { hasValue: true, maskedPreview: "AIza****k3Qz", updatedAt: null },
    });
    const confirmSpy = vi.spyOn(window, "confirm");
    render(<AdminApiKeyPanel />);

    confirmSpy.mockReturnValueOnce(false);
    fireEvent.click(screen.getByRole("button", { name: /삭제/ }));
    expect(mockDeleteMutate).toHaveBeenCalledTimes(0);

    confirmSpy.mockReturnValueOnce(true);
    fireEvent.click(screen.getByRole("button", { name: /삭제/ }));
    expect(mockDeleteMutate).toHaveBeenCalledTimes(1);
    expect(mockDeleteMutate).toHaveBeenCalledWith({ provider: "gemini" });
  });
});
