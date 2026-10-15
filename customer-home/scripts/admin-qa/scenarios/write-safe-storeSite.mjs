import { trpcCall } from "../trpc-client.mjs";

const QA_CAT_SLUG = "qa-store-test-cat";

export default [
  {
    id: "storeAdmin.categoryUpsert",
    mode: "api",
    page: "/admin/store-site",
    run: async ({ page, adminDb, base }) => {
      await page.goto(`${base}/admin/store-site`, { waitUntil: "domcontentloaded", timeout: 20000 });
      const res = await trpcCall(page, "storeAdmin.categoryUpsert", {
        slug: QA_CAT_SLUG,
        name: "QA소분류",
        parentId: null,
        visible: true,
        productCategories: ["water"],
        includeProductIds: [],
        excludeProductIds: [],
      });
      return {
        ui: res?.result?.data?.id ? "카테고리 생성 성공" : "응답 수신",
        doc: { collection: "storeCategories", id: QA_CAT_SLUG, field: "name", expected: "QA소분류" },
      };
    },
  },
  {
    id: "storeAdmin.categoryReorder",
    mode: "api",
    page: "/admin/store-site",
    run: async ({ page, adminDb, base }) => {
      await page.goto(`${base}/admin/store-site`, { waitUntil: "domcontentloaded", timeout: 20000 });
      const snap = await adminDb.collection("storeCategories").where("parentId", "==", null).get();
      const ids = snap.docs.map((d) => d.id);
      const reordered = ids.length > 1 ? [ids[1], ids[0], ...ids.slice(2)] : ids;
      const res = await trpcCall(page, "storeAdmin.categoryReorder", {
        parentId: null,
        orderedIds: reordered,
      });
      return {
        ui: res?.result?.data?.success ? "카테고리 순서 변경 성공" : "응답 수신",
      };
    },
  },
  {
    id: "storeAdmin.bannerUpsert",
    mode: "api",
    page: "/admin/store-site",
    run: async ({ page, adminDb, base }) => {
      await page.goto(`${base}/admin/store-site`, { waitUntil: "domcontentloaded", timeout: 20000 });
      const res = await trpcCall(page, "storeAdmin.bannerUpsert", {
        kind: "hero",
        title: "QA테스트배너",
        imageUrl: "https://cdn.coway.com/qa-hero.jpg",
        linkUrl: "/store",
        visible: false,
      });
      const bannerId = res?.result?.data?.id;
      return {
        ui: bannerId ? "배너 등록 성공" : "응답 수신",
        doc: { collection: "storeBanners", id: bannerId, field: "title", expected: "QA테스트배너" },
      };
    },
  },
  {
    id: "storeAdmin.categoryDelete",
    mode: "api",
    page: "/admin/store-site",
    run: async ({ page, adminDb, base }) => {
      await page.goto(`${base}/admin/store-site`, { waitUntil: "domcontentloaded", timeout: 20000 });
      const res = await trpcCall(page, "storeAdmin.categoryDelete", {
        id: QA_CAT_SLUG,
      });
      return {
        ui: res?.result?.data?.success ? "카테고리 삭제 성공" : "응답 수신",
        doc: { collection: "storeCategories", id: QA_CAT_SLUG, field: "name", expected: "__absent__" },
      };
    },
  },
  {
    id: "store.reviews",
    mode: "api",
    page: "/admin/store-site",
    run: async ({ page, adminDb, base }) => {
      await page.goto(`${base}/admin/store-site`, { waitUntil: "domcontentloaded", timeout: 20000 });
      const sampleReviewId = "qa-sample-review-01";
      await adminDb.collection("storeReviews").doc(sampleReviewId).set({
        productCategory: "water",
        productId: null,
        rating: 5,
        authorMasked: "테스트***",
        body: "임시 리뷰 샘플 내용입니다.",
        isSample: true,
        visible: true,
        createdAt: new Date(),
      });
      const json = await page.evaluate(async () => {
        const r = await fetch("/api/trpc/store.reviews?input=" + encodeURIComponent(JSON.stringify({ json: {} })));
        return r.json();
      });
      const items = json?.result?.data?.json?.items || json?.result?.data?.items || [];
      const hasSample = items.some((r) => r.isSample === true || r.id === sampleReviewId);
      if (hasSample) {
        throw new Error("store.reviews returned sample review document");
      }
      return {
        ui: "임시 리뷰 0건 미노출 확인",
        doc: { collection: "storeReviews", id: sampleReviewId, field: "isSample", expected: true },
      };
    },
  },
];
