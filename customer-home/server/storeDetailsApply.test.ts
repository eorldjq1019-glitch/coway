import { describe, it, expect, vi } from "vitest";
import {
  planProduct,
  processImage,
  applyProduct,
  validateR2Config,
} from "./db/storeDetailsApply.js";

describe("storeDetailsApply", () => {
  describe("planProduct", () => {
    it("planProduct 85장 → 80장·http 제외·중복 제외·pc 및 m 키 형식", () => {
      const pcUrls: string[] = [];
      for (let i = 1; i <= 85; i++) {
        pcUrls.push(`https://mall.cowaystatic.com/pc_${String(i).padStart(2, "0")}.png`);
      }
      const mobileUrls: string[] = [];
      for (let i = 1; i <= 85; i++) {
        mobileUrls.push(`https://mall.cowaystatic.com/m_${String(i).padStart(2, "0")}.png`);
      }

      const detailImages = [
        "http://insecure.cowaystatic.com/ignored.png",
        pcUrls[0], // duplicate
        ...pcUrls,
        "http://another-insecure.com/test.jpg",
        pcUrls[1], // duplicate
      ];
      const detailImagesMobile = [
        "http://insecure.cowaystatic.com/m-ignored.png",
        mobileUrls[0], // duplicate
        ...mobileUrls,
        mobileUrls[1], // duplicate
      ];

      const plan = planProduct("test-prod-1", {
        prdno: 1234,
        detailImages,
        detailImagesMobile,
      }, { collectedAt: "2026-10-15T00:00:00.000Z" });

      expect(plan.productId).toBe("test-prod-1");
      expect(plan.prdno).toBe(1234);
      expect(plan.collectedAt).toBe("2026-10-15T00:00:00.000Z");

      // Exactly 80 PC + 80 Mobile = 160 images
      expect(plan.images).toHaveLength(160);

      // No http URLs
      for (const img of plan.images) {
        expect(img.sourceUrl.startsWith("https://")).toBe(true);
      }

      // Check key formats
      expect(plan.images[0].key).toBe("products-detail/test-prod-1/pc/01-44ccce06e3.webp");
      expect(plan.images[0].index).toBe(0);
      expect(plan.images[79].key).toBe("products-detail/test-prod-1/pc/80-95cf10d6d7.webp");
      expect(plan.images[79].index).toBe(79);

      expect(plan.images[80].key).toBe("products-detail/test-prod-1/m/01-706b85c9bc.webp");
      expect(plan.images[80].index).toBe(80);
      expect(plan.images[159].key).toBe("products-detail/test-prod-1/m/80-15df36a930.webp");
      expect(plan.images[159].index).toBe(159);
    });

    it("R2 키 버전: 원본 URL 이 바뀌면 키가 바뀜, 같으면 같음", () => {
      const plan1 = planProduct("p1", {
        detailImages: ["https://example.com/a.png"],
        detailImagesMobile: ["https://example.com/b.png"],
      });
      const plan2 = planProduct("p1", {
        detailImages: ["https://example.com/a.png"],
        detailImagesMobile: ["https://example.com/c.png"],
      });
      const plan3 = planProduct("p1", {
        detailImages: ["https://example.com/changed.png"],
        detailImagesMobile: ["https://example.com/b.png"],
      });

      // 동일한 원본 URL -> 동일한 키
      expect(plan1.images[0].key).toBe(plan2.images[0].key);
      expect(plan1.images[1].key).toBe(plan3.images[1].key);

      // 원본 URL 변경 -> 키 변경
      expect(plan1.images[0].key).not.toBe(plan3.images[0].key);
      expect(plan1.images[1].key).not.toBe(plan2.images[1].key);
    });


    it("specs 61행 → 60·긴 label 자름", () => {
      const longLabel = "A".repeat(50);
      const longValue = "B".repeat(250);

      const specsTable: Array<{ label: string; value: string }> = [
        { label: "   ", value: "non-empty" }, // empty label -> excluded
        { label: "valid", value: "   " }, // empty value -> excluded
        { label: longLabel, value: longValue }, // long label & value
      ];

      for (let i = 2; i <= 65; i++) {
        specsTable.push({ label: `Label ${i}`, value: `Value ${i}` });
      }

      const plan = planProduct("test-prod-2", {
        specsTable,
      });

      // Max 60 rows
      expect(plan.specsTable).toHaveLength(60);

      // Label trimmed to 40, value trimmed to 200
      expect(plan.specsTable[0].label).toHaveLength(40);
      expect(plan.specsTable[0].label).toBe("A".repeat(40));
      expect(plan.specsTable[0].value).toHaveLength(200);
      expect(plan.specsTable[0].value).toBe("B".repeat(200));
    });
  });

  describe("processImage", () => {
    it("processImage: head 있으면 fetch 0회", async () => {
      const head = vi.fn().mockResolvedValue(true);
      const fetchMock = vi.fn();
      const put = vi.fn();

      const res = await processImage(
        { sourceUrl: "https://mall.cowaystatic.com/img1.png", key: "products-detail/p1/01.webp" },
        {
          head,
          fetch: fetchMock,
          put,
          publicUrl: "https://pub-r2.coway.com",
        },
      );

      expect(head).toHaveBeenCalledWith("products-detail/p1/01.webp");
      expect(fetchMock).toHaveBeenCalledTimes(0);
      expect(put).toHaveBeenCalledTimes(0);
      expect(res).toEqual({
        ok: true,
        url: "https://pub-r2.coway.com/products-detail/p1/01.webp",
        index: undefined,
        key: "products-detail/p1/01.webp",
      });
    });

    it("fetch 404 → ok:false·put 0회", async () => {
      const head = vi.fn().mockResolvedValue(false);
      const fetchMock = vi.fn().mockResolvedValue({
        status: 404,
        ok: false,
        arrayBuffer: async () => new ArrayBuffer(0),
      });
      const put = vi.fn();

      const res = await processImage(
        { sourceUrl: "https://mall.cowaystatic.com/not-found.png", key: "products-detail/p1/02.webp" },
        {
          head,
          fetch: fetchMock,
          put,
          publicUrl: "https://pub-r2.coway.com",
        },
      );

      expect(head).toHaveBeenCalledWith("products-detail/p1/02.webp");
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(put).toHaveBeenCalledTimes(0);
      expect(res.ok).toBe(false);
      expect(res.reason).toBe("HTTP_404");
    });

    it("성공 → put 1회·webp contentType", async () => {
      const head = vi.fn().mockResolvedValue(false);
      const fetchMock = vi.fn().mockResolvedValue({
        status: 200,
        ok: true,
        arrayBuffer: async () => Buffer.from("dummy-image-data").buffer,
      });
      const put = vi.fn().mockResolvedValue(undefined);
      const transform = vi.fn().mockResolvedValue(Buffer.from("webp-data"));

      const res = await processImage(
        { sourceUrl: "https://mall.cowaystatic.com/success.png", key: "products-detail/p1/03.webp", index: 2 },
        {
          head,
          fetch: fetchMock,
          put,
          publicUrl: "https://pub-r2.coway.com/",
          transform,
        },
      );

      expect(head).toHaveBeenCalledWith("products-detail/p1/03.webp");
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(transform).toHaveBeenCalledTimes(1);
      expect(put).toHaveBeenCalledTimes(1);
      expect(put).toHaveBeenCalledWith("products-detail/p1/03.webp", Buffer.from("webp-data"), "image/webp");
      expect(res.ok).toBe(true);
      expect(res.url).toBe("https://pub-r2.coway.com/products-detail/p1/03.webp");
    });
  });

  describe("applyProduct", () => {
    it("applyProduct: 이미지 실패 시 throw(update 0회) — 전부 아니면 아무것도(P1)", async () => {
      const updateProduct = vi.fn().mockResolvedValue(undefined);
      const plan = planProduct("test-prod-fail", {
        prdno: 9999,
        detailImages: ["https://mall.cowaystatic.com/1.png", "https://mall.cowaystatic.com/2.png"],
      });
      const results = [
        { ok: true, url: "https://pub-r2.coway.com/products-detail/test-prod-fail/pc/01.webp", key: "products-detail/test-prod-fail/pc/01.webp", index: 0 },
        { ok: false, reason: "HTTP_404", key: "products-detail/test-prod-fail/pc/02.webp", index: 1 },
      ];
      await expect(applyProduct(plan, results, { updateProduct })).rejects.toThrow(/APPLY_PRODUCT_FAILED/);
      expect(updateProduct).toHaveBeenCalledTimes(0);
    });

    it("applyProduct: 전원 성공 시 update 1회(set 0회)·순서 유지 및 detailImagesMobile 저장", async () => {
      const updateProduct = vi.fn().mockResolvedValue(undefined);
      const setProduct = vi.fn();

      const plan = planProduct("test-prod-3", {
        prdno: 9999,
        detailImages: [
          "https://mall.cowaystatic.com/1.png",
          "https://mall.cowaystatic.com/2.png",
        ],
        detailImagesMobile: [
          "https://mall.cowaystatic.com/m1.png",
        ],
        specsTable: [{ label: "색상", value: "화이트" }],
      }, { collectedAt: "2026-10-15T01:00:00.000Z" });

      const results = [
        { ok: true, url: "https://pub-r2.coway.com/products-detail/test-prod-3/pc/01.webp", key: "products-detail/test-prod-3/pc/01.webp", index: 0 },
        { ok: true, url: "https://pub-r2.coway.com/products-detail/test-prod-3/pc/02.webp", key: "products-detail/test-prod-3/pc/02.webp", index: 1 },
        { ok: true, url: "https://pub-r2.coway.com/products-detail/test-prod-3/m/01.webp", key: "products-detail/test-prod-3/m/01.webp", index: 2 },
      ];

      await applyProduct(plan, results, {
        updateProduct,
        appliedAt: "2026-10-15T02:00:00.000Z",
        // @ts-expect-error verifying no set call
        setProduct,
      });

      expect(setProduct).toHaveBeenCalledTimes(0);
      expect(updateProduct).toHaveBeenCalledTimes(1);
      expect(updateProduct).toHaveBeenCalledWith("test-prod-3", {
        detailImages: [
          "https://pub-r2.coway.com/products-detail/test-prod-3/pc/01.webp",
          "https://pub-r2.coway.com/products-detail/test-prod-3/pc/02.webp",
        ],
        detailImagesMobile: [
          "https://pub-r2.coway.com/products-detail/test-prod-3/m/01.webp",
        ],
        specsTable: [{ label: "색상", value: "화이트" }],
        detailSource: {
          prdno: 9999,
          collectedAt: "2026-10-15T01:00:00.000Z",
          appliedAt: "2026-10-15T02:00:00.000Z",
        },
      });
    });

    it("403 2장 섞인 상품 + --drop-missing → 나머지로 갱신·결과에 본사에 없음 2", async () => {
      const updateProduct = vi.fn().mockResolvedValue(undefined);
      const plan = planProduct("test-prod-drop", {
        prdno: 8888,
        detailImages: [
          "https://mall.cowaystatic.com/ok1.png",
          "https://mall.cowaystatic.com/fail403_1.png",
          "https://mall.cowaystatic.com/ok2.png",
          "https://mall.cowaystatic.com/fail403_2.png",
        ],
      });
      const results = [
        { ok: true, url: "https://pub-r2.coway.com/products-detail/test-prod-drop/pc/01.webp", key: "products-detail/test-prod-drop/pc/01.webp", index: 0 },
        { ok: false, reason: "HTTP_403", key: "products-detail/test-prod-drop/pc/02.webp", index: 1 },
        { ok: true, url: "https://pub-r2.coway.com/products-detail/test-prod-drop/pc/03.webp", key: "products-detail/test-prod-drop/pc/03.webp", index: 2 },
        { ok: false, reason: "HTTP_403", key: "products-detail/test-prod-drop/pc/04.webp", index: 3 },
      ];

      const res = await applyProduct(plan, results, { updateProduct }, { dropMissing: true });
      expect(updateProduct).toHaveBeenCalledTimes(1);
      expect(updateProduct).toHaveBeenCalledWith("test-prod-drop", expect.objectContaining({
        detailImages: [
          "https://pub-r2.coway.com/products-detail/test-prod-drop/pc/01.webp",
          "https://pub-r2.coway.com/products-detail/test-prod-drop/pc/03.webp",
        ],
      }));
      expect(res.updated).toBe(true);
      expect(res["본사에 없음"]).toBe(2);
      expect(res.missingCount).toBe(2);
      expect(res.reasons["본사에 없음"]).toBe(2);
    });

    it("403 2장 섞인 상품 + 옵션 없으면 미갱신(지금 동작)", async () => {
      const updateProduct = vi.fn().mockResolvedValue(undefined);
      const plan = planProduct("test-prod-nodrop", {
        prdno: 8888,
        detailImages: [
          "https://mall.cowaystatic.com/ok1.png",
          "https://mall.cowaystatic.com/fail403_1.png",
          "https://mall.cowaystatic.com/ok2.png",
          "https://mall.cowaystatic.com/fail403_2.png",
        ],
      });
      const results = [
        { ok: true, url: "https://pub-r2.coway.com/products-detail/test-prod-nodrop/pc/01.webp", key: "products-detail/test-prod-nodrop/pc/01.webp", index: 0 },
        { ok: false, reason: "HTTP_403", key: "products-detail/test-prod-nodrop/pc/02.webp", index: 1 },
        { ok: true, url: "https://pub-r2.coway.com/products-detail/test-prod-nodrop/pc/03.webp", key: "products-detail/test-prod-nodrop/pc/03.webp", index: 2 },
        { ok: false, reason: "HTTP_403", key: "products-detail/test-prod-nodrop/pc/04.webp", index: 3 },
      ];

      await expect(applyProduct(plan, results, { updateProduct })).rejects.toThrow(/APPLY_PRODUCT_FAILED/);
      expect(updateProduct).toHaveBeenCalledTimes(0);
    });

    it("500 이 섞이면 옵션이 있어도 미갱신", async () => {
      const updateProduct = vi.fn().mockResolvedValue(undefined);
      const plan = planProduct("test-prod-500", {
        prdno: 7777,
        detailImages: [
          "https://mall.cowaystatic.com/ok1.png",
          "https://mall.cowaystatic.com/fail403.png",
          "https://mall.cowaystatic.com/fail500.png",
        ],
      });
      const results = [
        { ok: true, url: "https://pub-r2.coway.com/products-detail/test-prod-500/pc/01.webp", key: "products-detail/test-prod-500/pc/01.webp", index: 0 },
        { ok: false, reason: "HTTP_403", key: "products-detail/test-prod-500/pc/02.webp", index: 1 },
        { ok: false, reason: "HTTP_500", key: "products-detail/test-prod-500/pc/03.webp", index: 2 },
      ];

      await expect(applyProduct(plan, results, { updateProduct }, { dropMissing: true })).rejects.toThrow(/APPLY_PRODUCT_FAILED/);
      expect(updateProduct).toHaveBeenCalledTimes(0);
    });

    it("전부 403 이면 건너뜀", async () => {
      const updateProduct = vi.fn().mockResolvedValue(undefined);
      const plan = planProduct("test-prod-all403", {
        prdno: 6666,
        detailImages: [
          "https://mall.cowaystatic.com/fail403_1.png",
          "https://mall.cowaystatic.com/fail403_2.png",
        ],
      });
      const results = [
        { ok: false, reason: "HTTP_403", key: "products-detail/test-prod-all403/pc/01.webp", index: 0 },
        { ok: false, reason: "HTTP_403", key: "products-detail/test-prod-all403/pc/02.webp", index: 1 },
      ];

      const res = await applyProduct(plan, results, { updateProduct }, { dropMissing: true });
      expect(updateProduct).toHaveBeenCalledTimes(0);
      expect(res.updated).toBe(false);
      expect(res.skipped).toBe(true);
      expect(res["본사에 없음"]).toBe(2);
      expect(res.missingCount).toBe(2);
    });

    it("PC·모바일 짝 규칙: 모바일 403 시 PC로 대체, PC 403 시 모바일로 대체", async () => {
      const updateProduct = vi.fn().mockResolvedValue(undefined);
      const plan = planProduct("test-prod-pair", {
        prdno: 5555,
        detailImages: [
          "https://mall.cowaystatic.com/1.png",
          "https://mall.cowaystatic.com/2.png",
          "https://mall.cowaystatic.com/3.png",
        ],
        detailImagesMobile: [
          "https://mall.cowaystatic.com/1-m.png",
          "https://mall.cowaystatic.com/2-m.png",
          "https://mall.cowaystatic.com/3-m.png",
        ],
      });
      const results = [
        { ok: true, url: "https://pub-r2/pc/01.webp", key: "products-detail/test-prod-pair/pc/01.webp", index: 0 },
        { ok: false, reason: "HTTP_403", key: "products-detail/test-prod-pair/pc/02.webp", index: 1 },
        { ok: false, reason: "HTTP_403", key: "products-detail/test-prod-pair/pc/03.webp", index: 2 },
        { ok: false, reason: "HTTP_403", key: "products-detail/test-prod-pair/m/01.webp", index: 3 },
        { ok: true, url: "https://pub-r2/m/02.webp", key: "products-detail/test-prod-pair/m/02.webp", index: 4 },
        { ok: false, reason: "HTTP_403", key: "products-detail/test-prod-pair/m/03.webp", index: 5 },
      ];

      const res = await applyProduct(plan, results, { updateProduct }, { dropMissing: true });
      expect(updateProduct).toHaveBeenCalledTimes(1);
      expect(updateProduct).toHaveBeenCalledWith("test-prod-pair", expect.objectContaining({
        detailImages: [
          "https://pub-r2/pc/01.webp",
          "https://pub-r2/m/02.webp",
        ],
        detailImagesMobile: [
          "https://pub-r2/pc/01.webp",
          "https://pub-r2/m/02.webp",
        ],
      }));
      expect(res.updated).toBe(true);
      expect(res.missingCount).toBe(4);
      expect(res["본사에 없음"]).toBe(4);
    });

    it("0장 + clearEmpty → [] 갱신 1회(options 또는 deps)", async () => {
      const updateProduct = vi.fn().mockResolvedValue(undefined);
      const plan = planProduct("test-prod-empty-clear", {
        prdno: 4441,
        detailImages: [],
        detailImagesMobile: [],
      });
      const results: any[] = [];

      const res = await applyProduct(plan, results, { updateProduct }, { clearEmpty: true });
      expect(updateProduct).toHaveBeenCalledTimes(1);
      expect(updateProduct).toHaveBeenCalledWith("test-prod-empty-clear", expect.objectContaining({
        detailImages: [],
        detailImagesMobile: [],
      }));
      expect(res.updated).toBe(true);
      expect(res.skipped).toBe(false);
      expect(res.detailImages).toEqual([]);
      expect(res.detailImagesMobile).toEqual([]);
    });

    it("0장 + 기본 → 갱신 0회 및 skipped:true", async () => {
      const updateProduct = vi.fn().mockResolvedValue(undefined);
      const plan = planProduct("test-prod-empty-default", {
        prdno: 4442,
        detailImages: [],
        detailImagesMobile: [],
      });
      const results: any[] = [];

      const res = await applyProduct(plan, results, { updateProduct });
      expect(updateProduct).toHaveBeenCalledTimes(0);
      expect(res.updated).toBe(false);
      expect(res.skipped).toBe(true);
    });

    it("drop-missing 으로 0장 + clearEmpty → [] 갱신 1회", async () => {
      const updateProduct = vi.fn().mockResolvedValue(undefined);
      const plan = planProduct("test-prod-drop-clear", {
        prdno: 4443,
        detailImages: [
          "https://mall.cowaystatic.com/fail403.png",
        ],
      });
      const results = [
        { ok: false, reason: "HTTP_403", key: "products-detail/test-prod-drop-clear/pc/01.webp", index: 0 },
      ];

      const res = await applyProduct(
        plan,
        results,
        { updateProduct },
        { dropMissing: true, clearEmpty: true },
      );
      expect(updateProduct).toHaveBeenCalledTimes(1);
      expect(updateProduct).toHaveBeenCalledWith("test-prod-drop-clear", expect.objectContaining({
        detailImages: [],
        detailImagesMobile: [],
      }));
      expect(res.updated).toBe(true);
      expect(res.skipped).toBe(false);
      expect(res["본사에 없음"]).toBe(1);
      expect(res.missingCount).toBe(1);
    });

    it("drop-missing 으로 0장 + 기본 → 갱신 0회(기존 동작 유지)", async () => {
      const updateProduct = vi.fn().mockResolvedValue(undefined);
      const plan = planProduct("test-prod-drop-default", {
        prdno: 4444,
        detailImages: [
          "https://mall.cowaystatic.com/fail403.png",
        ],
      });
      const results = [
        { ok: false, reason: "HTTP_403", key: "products-detail/test-prod-drop-default/pc/01.webp", index: 0 },
      ];

      const res = await applyProduct(
        plan,
        results,
        { updateProduct },
        { dropMissing: true },
      );
      expect(updateProduct).toHaveBeenCalledTimes(0);
      expect(res.updated).toBe(false);
      expect(res.skipped).toBe(true);
      expect(res["본사에 없음"]).toBe(1);
    });

    it("deps 에 clearEmpty:true 지정 시에도 [] 갱신 동작", async () => {
      const updateProduct = vi.fn().mockResolvedValue(undefined);
      const plan = planProduct("test-prod-deps-clear", {
        prdno: 4445,
        detailImages: [],
      });
      const results: any[] = [];

      const res = await applyProduct(plan, results, { updateProduct, clearEmpty: true });
      expect(updateProduct).toHaveBeenCalledTimes(1);
      expect(updateProduct).toHaveBeenCalledWith("test-prod-deps-clear", expect.objectContaining({
        detailImages: [],
        detailImagesMobile: [],
      }));
      expect(res.updated).toBe(true);
      expect(res.skipped).toBe(false);
    });
  });


  describe("R2 config validation", () => {
    it("스크립트 인자: R2 미설정이면 실패(가짜 R2 env 없이 함수 단위로)", () => {
      expect(() => validateR2Config({})).toThrow(/R2_CONFIG_MISSING/);
      expect(() => validateR2Config({ R2_ACCOUNT_ID: "acc" })).toThrow(/R2_CONFIG_MISSING/);
      expect(() => validateR2Config({
        R2_ACCOUNT_ID: "acc",
        R2_ACCESS_KEY_ID: "key",
        R2_SECRET_ACCESS_KEY: "sec",
      })).toThrow(/R2_PUBLIC_URL/);

      const valid = validateR2Config({
        R2_ACCOUNT_ID: "acc-123",
        R2_ACCESS_KEY_ID: "key-123",
        R2_SECRET_ACCESS_KEY: "sec-123",
        R2_BUCKET_NAME: "my-bucket",
        R2_PUBLIC_URL: "https://cdn.example.com/",
      });

      expect(valid).toEqual({
        accountId: "acc-123",
        accessKeyId: "key-123",
        secretAccessKey: "sec-123",
        bucket: "my-bucket",
        publicUrl: "https://cdn.example.com",
      });
    });
  });
});
