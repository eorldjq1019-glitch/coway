import { describe, it, expect } from "vitest";
import { buildTabs } from "./adminProductTabs";
import { resolveCategoryProducts } from "@shared/storeCategoryResolve";
import type { StoreCategoryNode } from "@shared/storeTypes";

describe("adminProductTabs - buildTabs", () => {
  const sampleTree: StoreCategoryNode[] = [
    {
      id: "cat-purifier",
      slug: "purifier",
      name: "정수기",
      parentId: null,
      order: 0,
      visible: true,
      productCategories: ["정수기"],
      includeProductIds: [],
      excludeProductIds: ["p-exc"],
      children: [
        {
          id: "sub-icon",
          slug: "icon",
          name: "아이콘",
          parentId: "cat-purifier",
          order: 0,
          visible: true,
          productCategories: ["아이콘정수기"],
          includeProductIds: ["p-inc"],
          excludeProductIds: [],
          children: [],
        },
        {
          id: "sub-hidden",
          slug: "hidden-sub",
          name: "비공개라인",
          parentId: "cat-purifier",
          order: 1,
          visible: false,
          productCategories: ["비공개정수기"],
          includeProductIds: [],
          excludeProductIds: [],
          children: [],
        },
      ],
    },
    {
      id: "cat-style",
      slug: "style",
      name: "의류청정기",
      parentId: null,
      order: 1,
      visible: true,
      productCategories: ["의류청정기"],
      includeProductIds: [],
      excludeProductIds: [],
      children: [],
    },
    {
      id: "cat-hidden-root",
      slug: "hidden-root",
      name: "숨김대분류",
      parentId: null,
      order: 2,
      visible: false,
      productCategories: ["숨김카테"],
      includeProductIds: [],
      excludeProductIds: [],
      children: [],
    },
  ];

  const sampleProducts = [
    { id: "p1", name: "아이콘 정수기 1", category: "아이콘정수기", sortOrder: 2, visible: true },
    { id: "p2-hidden", name: "아이콘 정수기 2 (숨김)", category: "아이콘정수기", sortOrder: 1, visible: false },
    { id: "p-inc", name: "수동 포함 제품", category: "기타", sortOrder: 3, visible: true },
    { id: "p-exc", name: "제외 제품", category: "정수기", sortOrder: 4, visible: true },
    { id: "p3-style", name: "스타일러 구버전", category: "의류관리기", sortOrder: 5, visible: true },
    { id: "p4-hidden-sub", name: "비공개라인 제품", category: "비공개정수기", sortOrder: 6, visible: true },
    { id: "p5-case-diff", name: "대소문자 다른 제품", category: "Purifier", sortOrder: 7, visible: true },
    { id: "p6-no-cat", name: "분류 없는 제품", category: "", sortOrder: 8, visible: true },
    { id: "p7-null-cat", name: "null 카테고리", category: null, sortOrder: 9, visible: true },
  ];

  it("1. 분류 일치: 같은 트리·제품을 서버 resolveCategoryProducts 결과와 buildTabs 결과에 넣어 productIds가 일치", () => {
    // Client-side buildTabs applies resolveCategoryAlias and includes both visible/hidden
    const tabs = buildTabs(sampleTree, sampleProducts);
    const purifierTab = tabs.find((t) => t.id === "cat-purifier");
    expect(purifierTab).toBeDefined();

    // Comparing with server resolveCategoryProducts when given the alias-resolved products
    const aliasResolvedProducts = sampleProducts.map((p) => ({
      ...p,
      category: p.category === "의류관리기" ? "의류청정기" : p.category,
    }));
    const serverResolved = resolveCategoryProducts(sampleTree, aliasResolvedProducts);
    const serverPurifier = serverResolved.find((n) => n.id === "cat-purifier");

    // All productIds for the main category must match
    expect(purifierTab?.productIds).toEqual(serverPurifier?.productIds);

    // Subcategory productIds must match
    const iconSubTab = purifierTab?.subTabs.find((s) => s.id === "sub-icon");
    const serverIconSub = serverPurifier?.children.find((c) => c.id === "sub-icon");
    expect(iconSubTab?.productIds).toEqual(serverIconSub?.productIds);

    // In customer site, hidden products are filtered out from published products,
    // but in admin buildTabs, hidden products are included.
    expect(purifierTab?.productIds).toContain("p2-hidden");
    const visibleOnlyIds = purifierTab?.products.filter((p) => p.visible).map((p) => p.id);
    expect(visibleOnlyIds).not.toContain("p2-hidden");
  });

  it("2. 별칭('의류관리기' -> '의류청정기' 탭)", () => {
    const tabs = buildTabs(sampleTree, sampleProducts);
    const styleTab = tabs.find((t) => t.id === "cat-style");
    expect(styleTab).toBeDefined();
    expect(styleTab?.productIds).toContain("p3-style");
  });

  it("3. includeProductIds · excludeProductIds 반영", () => {
    const tabs = buildTabs(sampleTree, sampleProducts);
    const purifierTab = tabs.find((t) => t.id === "cat-purifier");
    const iconSubTab = purifierTab?.subTabs.find((s) => s.id === "sub-icon");

    expect(iconSubTab?.productIds).toContain("p-inc");
    expect(iconSubTab?.productIds).not.toContain("p-exc");
    expect(purifierTab?.productIds).not.toContain("p-exc");
  });

  it("4. 분류 없음 탭: 어느 분류에도 안 걸린 제품들이 모임 (고객에게 안 보임)", () => {
    const tabs = buildTabs(sampleTree, sampleProducts);
    const unclassifiedTab = tabs.find((t) => t.id === "unclassified");
    expect(unclassifiedTab).toBeDefined();
    expect(unclassifiedTab?.label).toBe("분류 없음");
    expect(unclassifiedTab?.productIds).toContain("p5-case-diff");
    expect(unclassifiedTab?.productIds).toContain("p6-no-cat");
    expect(unclassifiedTab?.productIds).toContain("p7-null-cat");
    expect(unclassifiedTab?.productIds).toContain("p-exc"); // excluded from all tabs
    expect(unclassifiedTab?.productIds).not.toContain("p1");
  });

  it("5. 빈 소분류 0개 및 빈 상태", () => {
    const emptyTree: StoreCategoryNode[] = [
      {
        id: "cat-empty",
        slug: "empty",
        name: "빈카테고리",
        parentId: null,
        order: 0,
        visible: true,
        productCategories: ["non-existent"],
        includeProductIds: [],
        excludeProductIds: [],
        children: [
          {
            id: "sub-empty",
            slug: "sub-empty",
            name: "빈소분류",
            parentId: "cat-empty",
            order: 0,
            visible: true,
            productCategories: ["non-existent-sub"],
            includeProductIds: [],
            excludeProductIds: [],
            children: [],
          },
        ],
      },
    ];
    const tabs = buildTabs(emptyTree, sampleProducts);
    const emptyTab = tabs.find((t) => t.id === "cat-empty");
    expect(emptyTab?.count).toBe(0);
    expect(emptyTab?.products).toEqual([]);
    expect(emptyTab?.subTabs[0]?.count).toBe(0);
    expect(emptyTab?.subTabs[0]?.products).toEqual([]);
  });

  it("6. 트리 비면 평면 탭으로 후퇴 (null / empty array)", () => {
    const tabsFromEmpty = buildTabs([], sampleProducts);
    expect(tabsFromEmpty.length).toBeGreaterThan(0);
    expect(tabsFromEmpty[0].id).toBe("all");
    expect(tabsFromEmpty[0].name).toBe("전체");
    expect(tabsFromEmpty[0].count).toBe(sampleProducts.length);

    const tabsFromNull = buildTabs(null, sampleProducts);
    expect(tabsFromNull[0].id).toBe("all");
    expect(tabsFromNull.some((t) => t.id === "unclassified")).toBe(true);
  });

  it("7. 제품 0개 입력 시 안전하게 동작", () => {
    const tabs = buildTabs(sampleTree, []);
    expect(tabs.length).toBe(sampleTree.length + 1); // roots + unclassified
    expect(tabs.every((t) => t.count === 0)).toBe(true);
  });

  it("8. category 빈 문자열 · null 처리 안전성", () => {
    const prods = [
      { id: "e1", name: "빈문자열", category: "" },
      { id: "e2", name: "null값", category: null },
      { id: "e3", name: "공백만", category: "   " },
    ];
    const tabs = buildTabs(sampleTree, prods);
    const unclassified = tabs.find((t) => t.id === "unclassified");
    expect(unclassified?.count).toBe(3);
  });

  it("9. 이름 같은 소분류 두 개(id로 구분)", () => {
    const dupNameTree: StoreCategoryNode[] = [
      {
        id: "root-dup",
        slug: "dup",
        name: "중복이름부모",
        parentId: null,
        order: 0,
        visible: true,
        productCategories: [],
        includeProductIds: [],
        excludeProductIds: [],
        children: [
          {
            id: "sub-id-1",
            slug: "sub-slug-1",
            name: "일반형",
            parentId: "root-dup",
            order: 0,
            visible: true,
            productCategories: ["type1"],
            includeProductIds: [],
            excludeProductIds: [],
            children: [],
          },
          {
            id: "sub-id-2",
            slug: "sub-slug-2",
            name: "일반형", // Same name!
            parentId: "root-dup",
            order: 1,
            visible: true,
            productCategories: ["type2"],
            includeProductIds: [],
            excludeProductIds: [],
            children: [],
          },
        ],
      },
    ];
    const prods = [
      { id: "t1", category: "type1", sortOrder: 0 },
      { id: "t2", category: "type2", sortOrder: 0 },
    ];
    const tabs = buildTabs(dupNameTree, prods);
    const rootTab = tabs.find((t) => t.id === "root-dup");
    expect(rootTab?.subTabs.length).toBe(2);
    expect(rootTab?.subTabs[0].id).toBe("sub-id-1");
    expect(rootTab?.subTabs[0].productIds).toEqual(["t1"]);
    expect(rootTab?.subTabs[1].id).toBe("sub-id-2");
    expect(rootTab?.subTabs[1].productIds).toEqual(["t2"]);
  });

  it("10. 한 제품 여러 분류에 속할 수 있음", () => {
    const multiTree: StoreCategoryNode[] = [
      {
        id: "c1",
        slug: "c1",
        name: "카테1",
        parentId: null,
        order: 0,
        visible: true,
        productCategories: ["shared-cat"],
        includeProductIds: [],
        excludeProductIds: [],
        children: [],
      },
      {
        id: "c2",
        slug: "c2",
        name: "카테2",
        parentId: null,
        order: 1,
        visible: true,
        productCategories: ["shared-cat"],
        includeProductIds: [],
        excludeProductIds: [],
        children: [],
      },
    ];
    const prods = [{ id: "shared-prod", category: "shared-cat" }];
    const tabs = buildTabs(multiTree, prods);
    expect(tabs.find((t) => t.id === "c1")?.productIds).toContain("shared-prod");
    expect(tabs.find((t) => t.id === "c2")?.productIds).toContain("shared-prod");
    expect(tabs.find((t) => t.id === "unclassified")?.productIds).not.toContain("shared-prod");
  });

  it("11. category 대소문자 다름('Purifier') -> 서버와 같이 분류 없음", () => {
    const caseTree: StoreCategoryNode[] = [
      {
        id: "c-lower",
        slug: "c-lower",
        name: "소문자",
        parentId: null,
        order: 0,
        visible: true,
        productCategories: ["purifier"],
        includeProductIds: [],
        excludeProductIds: [],
        children: [],
      },
    ];
    const prods = [{ id: "p-upper", category: "Purifier" }];
    const tabs = buildTabs(caseTree, prods);
    expect(tabs.find((t) => t.id === "c-lower")?.count).toBe(0);
    expect(tabs.find((t) => t.id === "unclassified")?.productIds).toContain("p-upper");
  });

  it("12. visible=false 제품과 분류 표시 (숨김 분류는 '(숨김)' 레이블)", () => {
    const tabs = buildTabs(sampleTree, sampleProducts);
    const hiddenRoot = tabs.find((t) => t.id === "cat-hidden-root");
    expect(hiddenRoot?.label).toBe("숨김대분류 (숨김)");

    const purifierTab = tabs.find((t) => t.id === "cat-purifier");
    const hiddenSub = purifierTab?.subTabs.find((s) => s.id === "sub-hidden");
    expect(hiddenSub?.label).toBe("비공개라인 (숨김)");
  });
});
