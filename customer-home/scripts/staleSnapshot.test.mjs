import { describe, it, expect } from "vitest";
import { buildSnapshot, buildCategoriesTree, MEDICAL_REVIEW_HIDDEN_CATEGORIES } from "./staleSnapshot.mjs";

describe("staleSnapshot", () => {
  const fakeBaseDocs = [
    {
      id: "prod-1",
      name: "아이콘 정수기",
      category: "정수기",
      model: "CP-7210N",
      monthlyFee: 31900,
      visible: true,
      variants: [{ modelCode: "CP-7210N_WH" }],
      specsTable: [{ label: "크기", value: "180x340x385mm" }],
      detailImages: ["https://example.com/img1.jpg"],
    },
    {
      id: "prod-2",
      name: "노블 공기청정기",
      category: "공기청정기",
      model: "AP-2021A",
      monthlyFee: 38900,
      visible: true,
      variants: [{ modelCode: "AP-2021A_BR" }, { modelCode: "AP-2021A_GR" }],
      specsTable: [{ label: "면적", value: "66㎡" }],
      detailImages: ["https://example.com/img2.jpg"],
    },
    {
      id: "prod-hide",
      name: "숨겨진 제품",
      category: "비데",
      model: "BA-36A",
      monthlyFee: 20000,
      visible: true,
    },
  ];

  const fakeOfficialPrices = {
    products: {
      "prod-1": {
        name: "아이콘 정수기",
        prices: [
          { careType: "visit", termMonths: 36, monthlyFee: 34900 },
          { careType: "self", termMonths: 60, monthlyFee: 27900 },
        ],
        reviews: [
          {
            rvno: "101",
            rating: 5,
            body: "정말 조용하고 물맛이 좋습니다. 추천합니다!",
            authorMasked: "김*수",
            createdAt: "2026-10-10T12:00:00Z",
          },
          {
            rvno: "102",
            rating: 4,
            body: "배송도 빠르고 기사님이 친절하셨어요 만족합니다.",
            authorMasked: "이*영",
            createdAt: "2026-10-11T12:00:00Z",
          },
        ],
      },
      "prod-2": {
        name: "노블 공기청정기",
        prices: [
          { careType: "visit", termMonths: 72, monthlyFee: 32900 },
        ],
        reviews: [
          {
            rvno: "201",
            rating: 5,
            body: "디자인이 아주 고급스럽고 소음도 거의 없어요 최고!",
            authorMasked: "박*호",
            createdAt: "2026-10-12T12:00:00Z",
          },
        ],
      },
    },
  };

  const fakeOfficialTypes = {
    products: {
      "prod-2": {
        types: [
          {
            typeLabel: "브라운 타입",
            modelCodes: ["AP-2021A_BR"],
            prices: [{ careType: "visit", termMonths: 72, monthlyFee: 32900 }],
          },
          {
            typeLabel: "그레이 타입",
            modelCodes: ["AP-2021A_GR"],
            prices: [{ careType: "visit", termMonths: 72, monthlyFee: 32900 }],
          },
        ],
        manuals: [
          { title: "사용설명서", url: "https://coway.com/manual.pdf" },
        ],
      },
    },
  };

  const fakeHiddenIds = ["prod-hide"];

  it("가격 적용 후 priceTable 셀 존재 및 monthlyFee 매핑 검증", () => {
    const snap = buildSnapshot({
      baseDocs: fakeBaseDocs,
      officialPrices: fakeOfficialPrices,
      officialTypes: fakeOfficialTypes,
      hiddenIds: fakeHiddenIds,
    });

    const p1 = snap.catalog.find((p) => p.id === "prod-1");
    expect(p1).toBeDefined();
    expect(p1.priceTable).toBeDefined();
    expect(p1.priceTable.cells).toBeDefined();
    expect(p1.priceTable.cells["general:36:visit"].monthlyFee).toBe(34900);
    expect(p1.priceTable.cells["general:60:self"].monthlyFee).toBe(27900);
  });

  it("타입 2개 제품의 typeOptions 길이가 2이고 manuals가 존재함", () => {
    const snap = buildSnapshot({
      baseDocs: fakeBaseDocs,
      officialPrices: fakeOfficialPrices,
      officialTypes: fakeOfficialTypes,
      hiddenIds: fakeHiddenIds,
    });

    const raw2 = snap.productRaw["prod-2"];
    expect(raw2).toBeDefined();
    expect(raw2.typeOptions).toHaveLength(2);
    expect(raw2.typeOptions[0].typeLabel).toBe("브라운 타입");
    expect(raw2.typeOptions[1].typeLabel).toBe("그레이 타입");
    expect(raw2.manuals).toHaveLength(1);
    expect(raw2.manuals[0].url).toBe("https://coway.com/manual.pdf");
  });

  it("hiddenIds 에 포함된 제품은 visible 이 false 로 처리됨", () => {
    const snap = buildSnapshot({
      baseDocs: fakeBaseDocs,
      officialPrices: fakeOfficialPrices,
      officialTypes: fakeOfficialTypes,
      hiddenIds: fakeHiddenIds,
    });

    const pHide = snap.catalog.find((p) => p.id === "prod-hide");
    expect(pHide).toBeDefined();
    expect(pHide.visible).toBe(false);
  });

  it("catalog 원소가 mapDocToCatalogProduct 결과 모양(id, name, visible, priceTable 등)을 가짐", () => {
    const snap = buildSnapshot({
      baseDocs: fakeBaseDocs,
      officialPrices: fakeOfficialPrices,
      officialTypes: fakeOfficialTypes,
      hiddenIds: fakeHiddenIds,
    });

    for (const prod of snap.catalog) {
      expect(prod).toHaveProperty("id");
      expect(prod).toHaveProperty("name");
      expect(prod).toHaveProperty("visible");
      expect(prod).toHaveProperty("rentalPlans");
      expect(prod).toHaveProperty("positions");
    }
  });

  it("후기 목록에 isSample true가 없고 visible true인 공식몰 후기만 포함됨", () => {
    const snap = buildSnapshot({
      baseDocs: fakeBaseDocs,
      officialPrices: fakeOfficialPrices,
      officialTypes: fakeOfficialTypes,
      hiddenIds: fakeHiddenIds,
    });

    expect(snap.reviews.length).toBeGreaterThan(0);
    for (const r of snap.reviews) {
      expect(r.isSample).toBe(false);
      expect(r.visible).toBe(true);
      expect(r.source).toBe("coway.com");
      expect(r.createdAt).toBeTypeOf("string");
    }
  });

  it("카테고리 트리 루트가 4개 이상 (기본 5개) 존재함", () => {
    const snap = buildSnapshot({
      baseDocs: fakeBaseDocs,
      officialPrices: fakeOfficialPrices,
      officialTypes: fakeOfficialTypes,
      hiddenIds: fakeHiddenIds,
    });

    expect(snap.categories.length).toBeGreaterThanOrEqual(4);
    for (const root of snap.categories) {
      expect(root.parentId).toBeNull();
      expect(Array.isArray(root.children)).toBe(true);
    }
  });

  it("제품당 후기 수 상한이 적용됨 (기본 2건 상한)", () => {
    const baseDocsWithManyReviews = [
      {
        id: "prod-many",
        name: "제품 멀티 후기",
        category: "정수기",
        visible: true,
      },
    ];
    const pricesWithManyReviews = {
      products: {
        "prod-many": {
          name: "제품 멀티 후기",
          reviews: [
            { rvno: "m1", rating: 5, body: "후기 내용이 충분히 긴 첫 번째 후기입니다.", authorMasked: "고*객" },
            { rvno: "m2", rating: 5, body: "후기 내용이 충분히 긴 두 번째 후기입니다.", authorMasked: "고*객" },
            { rvno: "m3", rating: 5, body: "후기 내용이 충분히 긴 세 번째 후기입니다.", authorMasked: "고*객" },
            { rvno: "m4", rating: 5, body: "후기 내용이 충분히 긴 네 번째 후기입니다.", authorMasked: "고*객" },
          ],
        },
      },
    };

    const snap = buildSnapshot({
      baseDocs: baseDocsWithManyReviews,
      officialPrices: pricesWithManyReviews,
      officialTypes: { products: {} },
      hiddenIds: [],
      reviewsPerProduct: 2,
    });

    const reviewsForProd = snap.reviews.filter((r) => r.productId === "prod-many");
    expect(reviewsForProd).toHaveLength(2);
  });

  it("안마베드(의료기기) 카테고리 후기는 결과 reviews 에 없음 (visible false 로 제외)", () => {
    const baseDocsWithBed = [
      {
        id: "prod-bed",
        name: "비렉스 안마베드",
        category: "안마베드",
        visible: true,
      },
    ];
    const pricesWithBed = {
      products: {
        "prod-bed": {
          name: "비렉스 안마베드",
          reviews: [
            { rvno: "b1", rating: 5, body: "안마베드 사용 후기입니다 정말 시원하고 편안합니다.", authorMasked: "김*베" },
          ],
        },
      },
    };

    const snap = buildSnapshot({
      baseDocs: baseDocsWithBed,
      officialPrices: pricesWithBed,
      officialTypes: { products: {} },
      hiddenIds: [],
    });

    const reviewsForBed = snap.reviews.filter((r) => r.productId === "prod-bed");
    expect(reviewsForBed).toHaveLength(0);
    expect(snap.reviews.some((r) => r.productCategory === "안마베드")).toBe(false);
  });
});
