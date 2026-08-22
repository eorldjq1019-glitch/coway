import { describe, expect, it, beforeEach, vi } from "vitest";
import { applyCatalogBulkEdit, createCatalogProduct, initialCatalog, getStoredCatalog, reorderCatalogProducts, saveStoredCatalog, clearStoredCatalog } from "./adminCatalog";

describe("admin catalog", () => {
  beforeEach(() => {
    const values = new Map<string, string>();
    vi.stubGlobal("window", { localStorage: { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => values.set(key, value), removeItem: (key: string) => values.delete(key) } });
    clearStoredCatalog();
  });

  it("starts with all six tour scenes and multiple products in the living scene", () => {
    expect(initialCatalog.scenes).toHaveLength(6);
    expect(initialCatalog.products.filter((product) => product.sceneId === "living")).toHaveLength(3);
  });

  it("creates a product with independent desktop, tablet, and mobile coordinates", () => {
    const product = createCatalogProduct("kitchen", 3);
    expect(product.positions.desktop).toEqual({ left: 50, top: 50 });
    expect(product.positions.tablet).toEqual({ left: 50, top: 50 });
    expect(product.positions.mobile).toEqual({ left: 50, top: 50 });
  });

  it("creates a product with editable rental terms", () => {
    const product = createCatalogProduct("living", 4);
    expect(product.rentalPlans).toEqual({ "3년": 19900, "5년": 19900, "7년": 19900, "9년": 19900 });
  });

  it("normalizes legacy stored products without rental plans", () => {
    const legacy = { ...initialCatalog, products: initialCatalog.products.map(({ rentalPlans: _rentalPlans, ...product }) => product) };
    saveStoredCatalog(legacy as typeof initialCatalog);
    expect(getStoredCatalog()?.products[0].rentalPlans?.["5년"]).toBe(initialCatalog.products[0].monthlyFee);
  });

  it("reorders products and increments the catalog version", () => {
    const next = reorderCatalogProducts(initialCatalog, "dehumidifier", "air-purifier");
    expect(next.products[0].id).toBe("dehumidifier");
    expect(next.version).toBe(initialCatalog.version + 1);
    expect(reorderCatalogProducts(initialCatalog, "missing", "air-purifier")).toBe(initialCatalog);
  });

  it("applies bulk price and visibility changes only to selected products", () => {
    const next = applyCatalogBulkEdit(initialCatalog, ["air-purifier", "dehumidifier"], { priceMode: "add", priceValue: 1000, visibility: "hidden" });
    expect(next.version).toBe(initialCatalog.version + 1);
    expect(next.products.find((product) => product.id === "air-purifier")?.monthlyFee).toBe(19900);
    expect(next.products.find((product) => product.id === "air-purifier")?.visible).toBe(false);
    expect(next.products.find((product) => product.id === "massage-chair")?.monthlyFee).toBe(59900);
    expect(next.products.find((product) => product.id === "massage-chair")?.visible).toBe(true);
  });

  it("persists a draft catalog for the real user preview", () => {
    saveStoredCatalog({ ...initialCatalog, version: 2 });
    expect(getStoredCatalog()?.version).toBe(2);
    clearStoredCatalog();
    expect(getStoredCatalog()).toBeNull();
  });
});
