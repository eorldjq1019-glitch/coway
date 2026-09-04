import { describe, expect, it, vi, beforeEach } from "vitest";
import { computeAutoMatchCandidates, autoMatchProductImages } from "./db/catalogMutations.js";

const mockBatchUpdate = vi.fn();
const mockBatchCommit = vi.fn().mockResolvedValue(undefined);

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn(() => ({
      get: vi.fn().mockResolvedValue({ docs: [] }),
      doc: vi.fn(() => ({})),
    })),
    batch: vi.fn(() => ({
      update: mockBatchUpdate,
      commit: mockBatchCommit,
    })),
  },
}));

describe("products.autoMatchImages 테스트", () => {
  const mockManifest = {
    baseUrl: "https://r2.coway.example.com",
    categories: {
      purifier: {
        products: [
          {
            name: "아이콘 정수기 2",
            modelCodes: ["CHP-7211N"],
            images: [
              {
                modelCode: "CHP-7211N",
                colorName: "스노우 화이트",
                full: "products/purifier/p-1/CHP-7211N_wh.full.webp",
                thumb: "products/purifier/p-1/CHP-7211N_wh.thumb.webp",
              },
            ],
          },
          {
            name: "노블 정수기",
            modelCodes: ["CHP-8200N"],
            images: [
              {
                modelCode: "CHP-8200N",
                colorName: "포슬린 화이트",
                full: "products/purifier/p-2/CHP-8200N_wh.full.webp",
                thumb: "products/purifier/p-2/CHP-8200N_wh.thumb.webp",
              },
              {
                modelCode: "CHP-8200N",
                colorName: "마호가니 브라운",
                full: "products/purifier/p-2/CHP-8200N_br.full.webp",
                thumb: "products/purifier/p-2/CHP-8200N_br.thumb.webp",
              },
            ],
          },
        ],
      },
    },
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("모델코드 일치: 정확히 1개 매칭 시 matched로 분류", () => {
    const products = [
      {
        id: "prod-1",
        name: "아이콘 정수기 2",
        variants: [
          { id: "v1", modelCode: "CHP-7211N", colorName: "화이트", productImage: "" },
        ],
      },
    ];

    const result = computeAutoMatchCandidates(products, mockManifest);
    expect(result.matched.length).toBe(1);
    expect(result.matched[0].imageKey).toBe("products/purifier/p-1/CHP-7211N_wh.full.webp");
    expect(result.ambiguous.length).toBe(0);
    expect(result.unmatched.length).toBe(0);
  });

  it("모호(2개): 모델코드는 같으나 색상 미지정으로 2개 이상 후보가 있을 때 ambiguous로 분류", () => {
    const products = [
      {
        id: "prod-2",
        name: "노블 정수기",
        variants: [
          { id: "v2", modelCode: "CHP-8200N", colorName: "", productImage: "" },
        ],
      },
    ];

    const result = computeAutoMatchCandidates(products, mockManifest);
    expect(result.matched.length).toBe(0);
    expect(result.ambiguous.length).toBe(1);
    expect(result.ambiguous[0].candidates.length).toBe(2);
    expect(result.unmatched.length).toBe(0);
  });

  it("불일치: 매니페스트에 없는 모델코드인 경우 unmatched로 분류", () => {
    const products = [
      {
        id: "prod-3",
        name: "미지의 정수기",
        variants: [
          { id: "v3", modelCode: "UNKNOWN-9999", colorName: "블랙", productImage: "" },
        ],
      },
    ];

    const result = computeAutoMatchCandidates(products, mockManifest);
    expect(result.matched.length).toBe(0);
    expect(result.ambiguous.length).toBe(0);
    expect(result.unmatched.length).toBe(1);
    expect(result.unmatched[0].reason).toBe("no_manifest_match");
  });

  it("dry-run 기본: apply=false 시 DB 저장(batch.commit)을 호출하지 않음", async () => {
    const products = [
      {
        id: "prod-1",
        name: "아이콘 정수기 2",
        variants: [
          { id: "v1", modelCode: "CHP-7211N", colorName: "화이트", productImage: "" },
        ],
      },
    ];

    const result = await autoMatchProductImages({
      apply: false,
      products,
      manifestData: mockManifest,
    });

    expect(result.matched.length).toBe(1);
    expect(mockBatchCommit).not.toHaveBeenCalled();
    expect(mockBatchUpdate).not.toHaveBeenCalled();
  });

  it("apply=true: matched 항목이 있을 때 batch.update 및 batch.commit 호출", async () => {
    const products = [
      {
        id: "prod-1",
        name: "아이콘 정수기 2",
        variants: [
          { id: "v1", modelCode: "CHP-7211N", colorName: "화이트", productImage: "" },
        ],
      },
    ];

    const result = await autoMatchProductImages({
      apply: true,
      products,
      manifestData: mockManifest,
    });

    expect(result.matched.length).toBe(1);
    expect(mockBatchUpdate).toHaveBeenCalled();
    expect(mockBatchCommit).toHaveBeenCalled();
  });
});
