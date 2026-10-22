// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { STORE_NOT_FOUND_TITLE, STORE_HOME_TITLE } from "@shared/storeTitles";
import { HOME_TOP_TEXT } from "./sections/homeTopTexts";
import { STORE_TEXT } from "./storeTexts";

const mockState = {
  routeParams: { id: "p1", slug: "cat-1" },
  searchLocation: "?q=정수기",
  productQuery: { data: null as any, isLoading: false, isError: false, refetch: vi.fn() },
  pricingQuery: { data: null as any, isLoading: false, isError: false, refetch: vi.fn() },
  categoriesQuery: { data: null as any, isLoading: false, isError: false, refetch: vi.fn() },
  publishedQuery: { data: null as any, isLoading: false, isError: false, refetch: vi.fn() },
};

vi.mock("wouter", () => ({
  useRoute: (pattern: string) => {
    if (pattern.includes("/product/")) return [true, { id: mockState.routeParams.id }];
    if (pattern.includes("/c/")) return [true, { slug: mockState.routeParams.slug }];
    return [false, {}];
  },
  useLocation: () => ["/", vi.fn()],
  Link: ({ children, href, ...rest }: any) => <a href={href} {...rest}>{children}</a>,
}));

vi.mock("./StoreUiContext", () => ({
  useStoreUi: () => ({
    openConsult: vi.fn(),
    addToCart: vi.fn(),
    openCart: vi.fn(),
    isCartOpen: false,
    closeCart: vi.fn(),
    cartLines: [],
    removeFromCart: vi.fn(),
    isMobileMenuOpen: false,
    closeMobileMenu: vi.fn(),
  }),
}));

vi.mock("./StoreLayout", () => ({
  StoreLayout: ({ children }: { children: React.ReactNode }) => <div data-layout="store">{children}</div>,
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    store: {
      product: { useQuery: () => mockState.productQuery },
      categories: { useQuery: () => mockState.categoriesQuery },
    },
    pricingRules: {
      get: { useQuery: () => mockState.pricingQuery },
    },
    products: {
      published: { useQuery: () => mockState.publishedQuery },
    },
    systemConfigs: {
      public: { useQuery: () => ({ data: [] }) },
    },
  },
}));

import { StoreProductBody } from "./pages/StoreProductBody";
import { StoreCategory } from "./pages/StoreCategory";
import { StoreSearch } from "./pages/StoreSearch";

describe("StoreQueryError screen integration", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    document.title = "";
    mockState.productQuery = { data: null, isLoading: false, isError: false, refetch: vi.fn() };
    mockState.pricingQuery = { data: null, isLoading: false, isError: false, refetch: vi.fn() };
    mockState.categoriesQuery = { data: null, isLoading: false, isError: false, refetch: vi.fn() };
    mockState.publishedQuery = { data: null, isLoading: false, isError: false, refetch: vi.fn() };
  });

  afterEach(() => {
    cleanup();
    document.body.innerHTML = "";
  });

  describe("StoreProductBody", () => {
    it("renders StoreQueryError when product query fails and calls refetch on retry", () => {
      mockState.productQuery.isError = true;
      render(<StoreProductBody />);

      expect(screen.getByText(HOME_TOP_TEXT.generalError)).toBeTruthy();
      expect(document.title).not.toBe(STORE_NOT_FOUND_TITLE);

      const retryBtn = screen.getByRole("button", { name: HOME_TOP_TEXT.retry });
      fireEvent.click(retryBtn);
      expect(mockState.productQuery.refetch).toHaveBeenCalledTimes(1);
    });

    it("renders StoreQueryError when pricingRules query fails", () => {
      mockState.productQuery.data = { id: "p1", name: "아이콘", model: "CP-7210N", variants: [] };
      mockState.pricingQuery.isError = true;
      render(<StoreProductBody />);

      expect(screen.getByText(HOME_TOP_TEXT.generalError)).toBeTruthy();
      expect(document.title).not.toBe(STORE_NOT_FOUND_TITLE);

      const retryBtn = screen.getByRole("button", { name: HOME_TOP_TEXT.retry });
      fireEvent.click(retryBtn);
      expect(mockState.pricingQuery.refetch).toHaveBeenCalledTimes(1);
    });

    it("renders StoreNotFound when all queries succeed and product is null", () => {
      mockState.productQuery.data = null;
      render(<StoreProductBody />);

      expect(screen.getByText(STORE_TEXT.notFoundTitle)).toBeTruthy();
      expect(document.title).toBe(STORE_NOT_FOUND_TITLE);
    });
  });

  describe("StoreCategory", () => {
    it("renders StoreQueryError when categories query fails and calls refetch", () => {
      mockState.categoriesQuery.isError = true;
      render(<StoreCategory />);

      expect(screen.getByText(HOME_TOP_TEXT.generalError)).toBeTruthy();
      expect(document.title).not.toBe(STORE_NOT_FOUND_TITLE);

      const retryBtn = screen.getByRole("button", { name: HOME_TOP_TEXT.retry });
      fireEvent.click(retryBtn);
      expect(mockState.categoriesQuery.refetch).toHaveBeenCalledTimes(1);
    });

    it("renders StoreNotFound when all queries succeed but category not found in tree", () => {
      mockState.categoriesQuery.data = [];
      mockState.publishedQuery.data = [];
      render(<StoreCategory />);

      expect(screen.getByText(STORE_TEXT.notFoundTitle)).toBeTruthy();
      expect(document.title).toBe(STORE_NOT_FOUND_TITLE);
    });
  });

  describe("StoreSearch", () => {
    it("renders StoreQueryError when published query fails and calls refetch", () => {
      mockState.publishedQuery.isError = true;
      render(<StoreSearch />);

      expect(screen.getByText(HOME_TOP_TEXT.generalError)).toBeTruthy();
      const retryBtn = screen.getByRole("button", { name: HOME_TOP_TEXT.retry });
      fireEvent.click(retryBtn);
      expect(mockState.publishedQuery.refetch).toHaveBeenCalledTimes(1);
    });
  });
});
