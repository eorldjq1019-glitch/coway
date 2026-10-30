// @vitest-environment jsdom
import React from "react";
(globalThis as any).React = React;
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { STORE_TEXT } from "./storeTexts";

const mockUiState = {
  isCartOpen: false,
  closeCart: vi.fn(),
  cartLines: [],
  removeFromCart: vi.fn(),
  openConsult: vi.fn(),
  isMobileMenuOpen: false,
  closeMobileMenu: vi.fn(),
  isConsultOpen: false,
  closeConsult: vi.fn(),
  consultItem: null,
};

vi.mock("./StoreUiContext", () => ({ useStoreUi: () => mockUiState }));
vi.mock("./StoreLayout", () => ({
  StoreLayout: ({ children }: { children: React.ReactNode }) =>
    React.createElement("div", { "data-layout": "store" }, children),
}));
vi.mock("@/lib/i18n/useI18n", () => ({ useI18n: () => ({ t: (k: string) => k, language: "ko" }) }));
vi.mock("wouter", () => ({
  useRoute: () => [false, {}],
  useLocation: () => ["/", vi.fn()],
  Link: ({ children, href, ...rest }: any) => React.createElement("a", { href, ...rest }, children),
}));
vi.mock("@/lib/trpc", () => ({
  trpc: {
    systemConfigs: { public: { useQuery: () => ({ data: [] }) } },
    store: {
      categories: { useQuery: () => ({ data: [] }) },
      product: { useQuery: () => ({ data: null, isLoading: false, isError: false }) },
    },
    products: { published: { useQuery: () => ({ data: [] }) } },
    pricingRules: { get: { useQuery: () => ({ data: null }) } },
    consultations: { create: { useMutation: () => ({ mutateAsync: vi.fn() }) } },
    useQueries: () => [],
  },
}));

import { StoreCartDrawer } from "./StoreCartDrawer";
import { StoreMobileMenu } from "./StoreMobileMenu";
import { StoreConsultModal } from "./StoreConsultModal";
import { StoreSearch } from "./pages/StoreSearch";
import { buildFallbackCategories } from "./StoreHeader";
import Promo from "@/pages/Promo";
import { StoreProductBody } from "./pages/StoreProductBody";
import { StoreCategory } from "./pages/StoreCategory";

describe("store a11y & dialog focus trap (PL-B8b-2)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUiState.isCartOpen = false;
    mockUiState.isMobileMenuOpen = false;
    mockUiState.isConsultOpen = false;
  });
  afterEach(() => {
    cleanup();
    document.body.innerHTML = "";
    document.head.innerHTML = "";
  });

  it("StoreCartDrawer: opens with focus on close button, aria-label='장바구니', closes on Escape", () => {
    mockUiState.isCartOpen = true;
    render(React.createElement(StoreCartDrawer));
    expect(screen.getByRole("dialog").getAttribute("aria-label")).toBe("장바구니");
    const closeBtn = screen.getByRole("button", { name: STORE_TEXT.close });
    expect(document.activeElement).toBe(closeBtn);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(mockUiState.closeCart).toHaveBeenCalledTimes(1);
  });

  it("StoreMobileMenu: opens with focus on close button, aria-label='메뉴', closes on Escape", () => {
    mockUiState.isMobileMenuOpen = true;
    render(React.createElement(StoreMobileMenu));
    expect(screen.getByRole("dialog").getAttribute("aria-label")).toBe("메뉴");
    const closeBtn = screen.getByRole("button", { name: STORE_TEXT.close });
    expect(document.activeElement).toBe(closeBtn);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(mockUiState.closeMobileMenu).toHaveBeenCalledTimes(1);
  });

  it("StoreConsultModal: name and phone inputs are linked to labels via htmlFor/id", () => {
    mockUiState.isConsultOpen = true;
    render(React.createElement(StoreConsultModal));
    expect(screen.getByLabelText(STORE_TEXT.nameLabel).id).toBe("store-consult-name");
    expect(screen.getByLabelText(STORE_TEXT.phoneLabel).id).toBe("store-consult-phone");
  });

  it("StoreSearch: search input has aria-label='상품 검색'", () => {
    render(React.createElement(StoreSearch));
    expect(screen.getByLabelText("상품 검색")).toBeTruthy();
  });
});

describe("noindex meta tag (PL-B8b-3)", () => {
  afterEach(() => {
    cleanup();
    document.body.innerHTML = "";
    document.head.innerHTML = "";
  });
  it("StoreSearch renders noindex meta tag", () => {
    render(React.createElement(StoreSearch));
    expect(document.querySelector('meta[name="robots"][content="noindex"]')).not.toBeNull();
  });
  it("Promo renders noindex meta tag", () => {
    render(React.createElement(Promo));
    expect(document.querySelector('meta[name="robots"][content="noindex"]')).not.toBeNull();
  });
  it("StoreProductBody does not render noindex meta tag", () => {
    render(React.createElement(StoreProductBody));
    expect(document.querySelector('meta[name="robots"][content="noindex"]')).toBeNull();
  });
  it("StoreCategory does not render noindex meta tag", () => {
    render(React.createElement(StoreCategory));
    expect(document.querySelector('meta[name="robots"][content="noindex"]')).toBeNull();
  });
});

describe("buildFallbackCategories (PL-B8b-4)", () => {
  it("builds fallback categories with href starting with /search?q=", () => {
    const products = [{ category: "정수기" }, { category: "공기청정기" }, { category: "정수기" }];
    const fallback = buildFallbackCategories(products);
    expect(fallback).toHaveLength(2);
    expect(fallback[0].href).toBe(`/search?q=${encodeURIComponent("정수기")}`);
    expect(fallback[0].href.startsWith("/search?q=")).toBe(true);
    expect(fallback[1].href.startsWith("/search?q=")).toBe(true);
  });
  it("returns empty array for empty products", () => {
    expect(buildFallbackCategories()).toEqual([]);
    expect(buildFallbackCategories([])).toEqual([]);
  });
});

describe("locales dealer badge and marketing body (PL-B8b-6)", () => {
  const locales = [
    { code: "ko", badge: "장팀장렌탈", oldWord: "파트너" },
    { code: "en", badge: "Jangtimjang Rental", oldWord: "Partner" },
    { code: "id", badge: "Jangtimjang Rental", oldWord: "Mitra" },
    { code: "ja", badge: "Jangtimjang Rental", oldWord: "パートナー" },
    { code: "ms", badge: "Jangtimjang Rental", oldWord: "Rakan Kongsi" },
    { code: "th", badge: "Jangtimjang Rental", oldWord: "พันธมิตร" },
    { code: "vi", badge: "Jangtimjang Rental", oldWord: "Đối tác" },
    { code: "zh", badge: "Jangtimjang Rental", oldWord: "合作伙伴" },
  ];

  for (const { code, badge, oldWord } of locales) {
    it(`locale ${code} has badge ${badge} and no ${oldWord}`, async () => {
      const fs = await import("node:fs");
      const path = await import("node:path");
      const p = path.resolve(__dirname, `../locales/${code}.json`);
      const content = JSON.parse(fs.readFileSync(p, "utf8"));
      expect(content["footer.officialPartnerBadge"]).toBe(badge);
      const mb = content["legal.consent.marketing.body"];
      expect(mb).toContain(badge);
      expect(mb).not.toContain(oldWord);
    });
  }
});
