import { describe, it, expect, vi } from "vitest";
import {
  planProduct,
  processImage,
  applyProduct,
  validateR2Config,
} from "./db/storeDetailsApply.js";

describe("storeDetailsApply", () => {
  describe("planProduct", () => {
    it("planProduct 31장 → 30장·http 제외·중복 제외·키 형식", () => {
      const urls: string[] = [];
      // 31 unique https urls
      for (let i = 1; i <= 31; i++) {
        urls.push(`https://mall.cowaystatic.com/image_${String(i).padStart(2, "0")}.png`);
      }
      // Add duplicates and http urls
      const detailImages = [
        "http://insecure.cowaystatic.com/ignored.png",
        urls[0], // duplicate
        ...urls,
        "http://another-insecure.com/test.jpg",
        urls[1], // duplicate
      ];

      const plan = planProduct("test-prod-1", {
        prdno: 1234,
        detailImages,
      }, { collectedAt: "2026-10-15T00:00:00.000Z" });

      expect(plan.productId).toBe("test-prod-1");
      expect(plan.prdno).toBe(1234);
      expect(plan.collectedAt).toBe("2026-10-15T00:00:00.000Z");

      // Exactly 30 images
      expect(plan.images).toHaveLength(30);

      // No http URLs
      for (const img of plan.images) {
        expect(img.sourceUrl.startsWith("https://")).toBe(true);
      }

      // Check key format: products-detail/<productId>/<nn 2자리>.webp
      expect(plan.images[0].key).toBe("products-detail/test-prod-1/01.webp");
      expect(plan.images[0].index).toBe(0);
      expect(plan.images[29].key).toBe("products-detail/test-prod-1/30.webp");
      expect(plan.images[29].index).toBe(29);

      for (const img of plan.images) {
        expect(img.key).toMatch(/^products-detail\/test-prod-1\/\d{2}\.webp$/);
      }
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
    it("applyProduct 가 update 만 호출(set 0회)·실패 이미지는 목록에서 빠지고 순서 유지", async () => {
      const updateProduct = vi.fn().mockResolvedValue(undefined);
      const setProduct = vi.fn();

      const plan = planProduct("test-prod-3", {
        prdno: 9999,
        detailImages: [
          "https://mall.cowaystatic.com/1.png",
          "https://mall.cowaystatic.com/2.png",
          "https://mall.cowaystatic.com/3.png",
        ],
        specsTable: [{ label: "색상", value: "화이트" }],
      }, { collectedAt: "2026-10-15T01:00:00.000Z" });

      const results = [
        { ok: true, url: "https://pub-r2.coway.com/products-detail/test-prod-3/01.webp", index: 0 },
        { ok: false, reason: "HTTP_404", index: 1 }, // failed image
        { ok: true, url: "https://pub-r2.coway.com/products-detail/test-prod-3/03.webp", index: 2 },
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
          "https://pub-r2.coway.com/products-detail/test-prod-3/01.webp",
          "https://pub-r2.coway.com/products-detail/test-prod-3/03.webp",
        ],
        specsTable: [{ label: "색상", value: "화이트" }],
        detailSource: {
          prdno: 9999,
          collectedAt: "2026-10-15T01:00:00.000Z",
          appliedAt: "2026-10-15T02:00:00.000Z",
        },
      });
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
