import { describe, it, expect } from "vitest";
import { resolveCategoryProducts } from "./storeCategoryResolve.js";
import type { StoreCategoryNode } from "./storeTypes.js";

describe("storeCategoryResolve", () => {
  it("resolves products to matching categories with order", () => {
    const tree: StoreCategoryNode[] = [
      {
        id: "root-water",
        slug: "water",
        name: "정수기",
        parentId: null,
        order: 0,
        visible: true,
        productCategories: ["정수기"],
        includeProductIds: [],
        excludeProductIds: [],
        children: [
          {
            id: "sub-icon",
            slug: "icon",
            name: "아이콘",
            parentId: "root-water",
            order: 0,
            visible: true,
            productCategories: ["아이콘정수기"],
            includeProductIds: ["p-inc"],
            excludeProductIds: ["p-exc"],
            children: [],
          },
        ],
      },
    ];

    const products = [
      { id: "p1", category: "아이콘정수기", sortOrder: 2 },
      { id: "p-exc", category: "아이콘정수기", sortOrder: 1 },
      { id: "p-inc", category: "기타", sortOrder: 3 },
      { id: "p2", category: "정수기", sortOrder: 0 },
    ];

    const resolved = resolveCategoryProducts(tree, products);
    const sub = resolved[0].children[0];
    expect(sub.productIds).toEqual(["p1", "p-inc"]);
    expect(sub.productIds).not.toContain("p-exc");

    const root = resolved[0];
    expect(root.productIds).toEqual(["p1", "p-inc"]);
  });

  it("handles empty tree and empty products safely", () => {
    expect(resolveCategoryProducts([], [])).toEqual([]);
    const tree: StoreCategoryNode[] = [
      {
        id: "r1",
        slug: "r1",
        name: "루트",
        parentId: null,
        order: 0,
        visible: true,
        productCategories: ["cat1"],
        includeProductIds: [],
        excludeProductIds: [],
        children: [],
      },
    ];
    const resolved = resolveCategoryProducts(tree, []);
    expect(resolved[0].productIds).toEqual([]);
  });
});
