// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { render } from "@testing-library/react";
import { AdminHomeEditorContent } from "./AdminHomeEditor";

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock("wouter", () => ({
  Link: ({ children, href, ...props }: any) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock("@/components/admin/home-editor/useHomePreviewSync", () => ({
  useHomePreviewSync: vi.fn(),
}));

const { hoistedEditorState } = vi.hoisted(() => ({
  hoistedEditorState: {
    draft: {
      version: 1,
      sections: [
        { id: "hero", visible: true },
        { id: "categoryShortcuts", visible: true },
        { id: "best", visible: true },
        { id: "recommend", visible: true },
        { id: "productFinder", visible: true },
        { id: "review", visible: true },
        { id: "video", visible: true },
        { id: "benefit", visible: true },
        { id: "quickConsult", visible: true },
      ],
      categoryShortcuts: [],
      recommendProductIds: [],
      productFinder: { needs: {}, spaces: {} },
    },
    published: null,
    draftRevisionId: "draft-rev-1",
    publishedRevisionId: null,
    history: [],
  },
}));

vi.mock("@/lib/trpc", () => {
  const dummyQuery = (data?: any) => () => ({ data, isLoading: false, isError: false, refetch: vi.fn() });
  const dummyMutation = () => ({ mutateAsync: vi.fn(), isPending: false });
  const handler: ProxyHandler<any> = {
    get(target, prop) {
      if (prop in target) return target[prop];
      if (prop === "useQuery") return dummyQuery(undefined);
      if (prop === "useMutation") return dummyMutation;
      return new Proxy({}, handler);
    },
  };
  const baseTrpc = {
    useUtils: () => new Proxy({}, { get: () => new Proxy({}, { get: () => vi.fn() }) }),
    admin: {
      me: {
        useQuery: dummyQuery({ role: "president" }),
      },
    },
    homeLayout: {
      editorState: {
        useQuery: dummyQuery(hoistedEditorState),
      },
      saveDraft: { useMutation: dummyMutation },
      check: { useMutation: dummyMutation },
      publish: { useMutation: dummyMutation },
      rollback: { useMutation: dummyMutation },
    },
  };
  return {
    trpc: new Proxy(baseTrpc, handler),
  };
});

describe("AdminHomeEditor PL-UI1 test", () => {
  beforeEach(() => {
    window.HTMLElement.prototype.scrollIntoView = vi.fn();
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });
  });

  it("renders AdminHomeEditor with actual StoreHomeContent sections without throwing useStoreUi error", () => {
    expect(() => {
      render(<AdminHomeEditorContent />);
    }).not.toThrow();
  });
});
