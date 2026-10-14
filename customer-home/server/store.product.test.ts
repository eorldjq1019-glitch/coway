import { describe, it, expect, beforeEach, vi } from "vitest";
import { TRPCError } from "@trpc/server";

const store: Record<string, Record<string, any>> = {};

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (colName: string) => ({
      doc: (docId: string) => ({
        get: async () => {
          const exists = Boolean(store[colName]?.[docId]);
          return {
            exists,
            id: docId,
            data: () => (exists ? JSON.parse(JSON.stringify(store[colName][docId])) : undefined),
          };
        },
      }),
    }),
  },
}));

import { getPublicProduct } from "./db/storeProduct.js";

describe("storeProduct", () => {
  beforeEach(() => {
    for (const k of Object.keys(store)) delete store[k];
  });

  const samplePublishedList = [
    {
      id: "prod-1",
      name: "아이콘 정수기 2",
      category: "정수기",
      model: "CHP-7211N",
      monthlyFee: 31900,
      variants: [{ id: "v1", modelCode: "CHP-7211N-W", colorName: "화이트", thumbUrl: "", imageUrl: "" }],
    },
  ];

  it("공개 제품 단건 조회 시 published 가공 값에 detailImages, specsTable, priceTable, promotions가 병합된다", async () => {
    store.products = {
      "prod-1": {
        detailImages: ["https://cdn.coway.test/img1.jpg", "https://cdn.coway.test/img2.jpg"],
        specsTable: [
          { label: "정수 방식", value: "나노트랩" },
          { label: "크기", value: "180 x 340 x 385 mm" },
        ],
        priceTable: { terms: [36, 60] },
        promotions: [{ id: "promo-1", name: "봄맞이 할인" }],
      },
    };

    const result = await getPublicProduct("prod-1", samplePublishedList);
    expect(result.id).toBe("prod-1");
    expect(result.name).toBe("아이콘 정수기 2");
    expect(result.detailImages).toEqual([
      "https://cdn.coway.test/img1.jpg",
      "https://cdn.coway.test/img2.jpg",
    ]);
    expect(result.specsTable).toEqual([
      { label: "정수 방식", value: "나노트랩" },
      { label: "크기", value: "180 x 340 x 385 mm" },
    ]);
    expect(result.priceTable).toEqual({ terms: [36, 60] });
    expect(result.promotions).toEqual([{ id: "promo-1", name: "봄맞이 할인" }]);
  });

  it("http 이미지는 제외되고, 31개째 이미지는 잘려 최대 30개까지만 유지된다", async () => {
    const rawImages = [
      "http://insecure.test/insecure.jpg",
      ...Array.from({ length: 35 }, (_, i) => `https://cdn.coway.test/img-${i + 1}.jpg`),
    ];

    const rawSpecs = Array.from({ length: 70 }, (_, i) => ({
      label: `L`.repeat(50), // > 40 chars
      value: `V`.repeat(250), // > 200 chars
    }));

    store.products = {
      "prod-1": {
        detailImages: rawImages,
        specsTable: rawSpecs,
      },
    };

    const result = await getPublicProduct("prod-1", samplePublishedList);
    expect(result.detailImages).toHaveLength(30);
    expect(result.detailImages.every((img) => img.startsWith("https://"))).toBe(true);
    expect(result.detailImages).not.toContain("http://insecure.test/insecure.jpg");
    expect(result.detailImages[29]).toBe("https://cdn.coway.test/img-30.jpg");

    expect(result.specsTable).toHaveLength(60);
    expect(result.specsTable[0].label).toHaveLength(40);
    expect(result.specsTable[0].value).toHaveLength(200);
  });

  it("published 목록에 없는 id는 NOT_FOUND 에러를 던진다", async () => {
    store.products = {
      "non-published": { name: "비공개 제품" },
    };

    await expect(getPublicProduct("non-published", samplePublishedList)).rejects.toThrowError(
      TRPCError
    );
  });
});
