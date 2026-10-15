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

describe("storeProduct - typeOptions and manuals", () => {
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
    },
  ];

  it("typeOptions·manuals가 있는 문서 → 응답에 정리돼 나온다", async () => {
    store.products = {
      "prod-1": {
        typeOptions: [
          {
            typeLabel: "냉온정수기",
            variantModelCodes: ["CHP-7211N-W"],
            officialModelCodes: ["CHP-7211N-W_BG"],
            priceTable: { cells: { "general:60:visit": { monthlyFee: 31900 } } },
          },
        ],
        manuals: [
          { title: "사용설명서", url: "https://coway.com/manual.pdf" },
        ],
      },
    };

    const res = await getPublicProduct("prod-1", samplePublishedList);
    expect(res.typeOptions).toHaveLength(1);
    expect(res.typeOptions[0].typeLabel).toBe("냉온정수기");
    expect(res.typeOptions[0].variantModelCodes).toEqual(["CHP-7211N-W"]);
    expect(res.typeOptions[0].officialModelCodes).toEqual(["CHP-7211N-W_BG"]);
    expect(res.typeOptions[0].priceTable).toEqual({
      cells: { "general:60:visit": { monthlyFee: 31900 } },
    });

    expect(res.manuals).toHaveLength(1);
    expect(res.manuals[0]).toEqual({
      title: "사용설명서",
      url: "https://coway.com/manual.pdf",
    });
  });

  it("http url 설명서는 제외된다", async () => {
    store.products = {
      "prod-1": {
        manuals: [
          { title: "보안 취약", url: "http://coway.com/insecure.pdf" },
          { title: "안전", url: "https://coway.com/secure.pdf" },
        ],
      },
    };

    const res = await getPublicProduct("prod-1", samplePublishedList);
    expect(res.manuals).toHaveLength(1);
    expect(res.manuals[0].url).toBe("https://coway.com/secure.pdf");
  });

  it("cells 없는 typeOption은 제외된다", async () => {
    store.products = {
      "prod-1": {
        typeOptions: [
          {
            typeLabel: "잘못된 타입 1",
            priceTable: null,
          },
          {
            typeLabel: "잘못된 타입 2",
            priceTable: { cells: null },
          },
          {
            typeLabel: "정상 타입",
            priceTable: { cells: { "general:60:visit": { monthlyFee: 30000 } } },
          },
        ],
      },
    };

    const res = await getPublicProduct("prod-1", samplePublishedList);
    expect(res.typeOptions).toHaveLength(1);
    expect(res.typeOptions[0].typeLabel).toBe("정상 타입");
  });

  it("필드 없는 문서 → 빈 배열 반환", async () => {
    store.products = {
      "prod-1": {},
    };

    const res = await getPublicProduct("prod-1", samplePublishedList);
    expect(res.typeOptions).toEqual([]);
    expect(res.manuals).toEqual([]);
  });

  it("11개 항목 입력 시 최대 10개로 제한된다", async () => {
    const rawTypeOptions = Array.from({ length: 12 }, (_, i) => ({
      typeLabel: `타입-${i + 1}`,
      variantModelCodes: [`VM-${i}`],
      officialModelCodes: [`OM-${i}`],
      priceTable: { cells: { "general:60:visit": { monthlyFee: 30000 } } },
    }));

    const rawManuals = Array.from({ length: 12 }, (_, i) => ({
      title: `설명서-${i + 1}`,
      url: `https://coway.com/manual-${i + 1}.pdf`,
    }));

    store.products = {
      "prod-1": {
        typeOptions: rawTypeOptions,
        manuals: rawManuals,
      },
    };

    const res = await getPublicProduct("prod-1", samplePublishedList);
    expect(res.typeOptions).toHaveLength(10);
    expect(res.typeOptions[9].typeLabel).toBe("타입-10");
    expect(res.manuals).toHaveLength(10);
    expect(res.manuals[9].title).toBe("설명서-10");
  });
});
