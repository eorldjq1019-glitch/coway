/** @vitest-environment jsdom */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import React from "react";
(globalThis as any).React = React;
import { AdminProductFormI18n } from "./AdminProductFormI18n";
import { DEFAULT_FORM, type ProductFormData } from "./AdminProductFormTypes";

let currentRole = "president";
const recordedApiKeysOptions: any[] = [];

vi.mock("@/lib/trpc", () => ({
  trpc: {
    auth: {
      me: {
        useQuery: vi.fn(() => ({
          data: { role: currentRole },
          isLoading: false,
        })),
      },
    },
    llmOps: {
      getApiKeysStatus: {
        useQuery: vi.fn((_input: any, options: any) => {
          recordedApiKeysOptions.push(options);
          return {
            data: [],
            isLoading: false,
          };
        }),
      },
      translateProductText: {
        useMutation: vi.fn(() => ({
          mutateAsync: vi.fn(),
          isPending: false,
        })),
      },
    },
  },
}));

vi.mock("@/lib/i18n/useI18n", () => ({
  useI18n: () => ({
    t: (key: string) => {
      if (key === "productForm.i18n.developerOnly") return "번역 기능은 개발자 권한에서만 사용 가능합니다";
      return key;
    },
  }),
}));

describe("AdminProductFormI18n Component", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    recordedApiKeysOptions.length = 0;
  });

  afterEach(() => {
    cleanup();
  });

  const baseFormData: ProductFormData = {
    ...DEFAULT_FORM,
    name: "아이콘 정수기",
  };

  it("president 권한으로 렌더 시 getApiKeysStatus가 enabled: false로 호출되고 개발자 전용 안내가 표시된다", () => {
    currentRole = "president";
    const updateFn = vi.fn();

    render(<AdminProductFormI18n formData={baseFormData} update={updateFn} />);

    // getApiKeysStatus.useQuery options must have enabled: false
    expect(recordedApiKeysOptions.length).toBeGreaterThan(0);
    const lastOpts = recordedApiKeysOptions[recordedApiKeysOptions.length - 1];
    expect(lastOpts?.enabled).toBe(false);

    // 안내 문구가 렌더링되어야 함
    expect(screen.getByText("번역 기능은 개발자 권한에서만 사용 가능합니다")).toBeTruthy();
  });

  it("developer 권한으로 렌더 시 getApiKeysStatus가 enabled: true로 활성화된다", () => {
    currentRole = "developer";
    const updateFn = vi.fn();

    render(<AdminProductFormI18n formData={baseFormData} update={updateFn} />);

    expect(recordedApiKeysOptions.length).toBeGreaterThan(0);
    const lastOpts = recordedApiKeysOptions[recordedApiKeysOptions.length - 1];
    expect(lastOpts?.enabled).toBe(true);

    // 개발자 권한에서는 developerOnly 안내 문구가 보이지 않아야 함
    expect(screen.queryByText("번역 기능은 개발자 권한에서만 사용 가능합니다")).toBeNull();
  });
});
