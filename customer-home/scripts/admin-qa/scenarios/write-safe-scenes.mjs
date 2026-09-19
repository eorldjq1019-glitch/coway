import { trpcCall } from "../trpc-client.mjs";

export default [
  {
    id: "sceneAnchors.save",
    mode: "api",
    page: "/admin/scenes",
    run: async ({ page, adminDb, base }) => {
      await page.goto(`${base}/admin/scenes`, { waitUntil: "domcontentloaded", timeout: 20000 });
      const res = await trpcCall(page, "sceneAnchors.save", {
        key: "studio-water",
        anchor: { bottomY: 70, centerX: 45, widthPct: 25 },
      });
      return {
        ui: res?.result?.data?.success ? "앵커 저장 성공" : "응답 수신",
        doc: { collection: "sceneAnchors", id: "studio-water", field: "centerX", expected: 45 },
      };
    },
  },
  {
    id: "sceneAnchors.saveCategory",
    mode: "api",
    page: "/admin/scenes",
    run: async ({ page, adminDb, base }) => {
      await page.goto(`${base}/admin/scenes`, { waitUntil: "domcontentloaded", timeout: 20000 });
      const res = await trpcCall(page, "sceneAnchors.saveCategory", {
        slug: "testcat",
        label: "QA카테고리",
        order: 99,
        active: true,
      });
      return {
        ui: res?.result?.data?.success ? "카테고리 저장 성공" : "응답 수신",
        doc: { collection: "sceneCategories", id: "testcat", field: "label", expected: "QA카테고리" },
      };
    },
  },
  {
    id: "sceneAnchors.saveProductScale",
    mode: "api",
    page: "/admin/scenes",
    run: async ({ page, adminDb, base }) => {
      await page.goto(`${base}/admin/scenes`, { waitUntil: "domcontentloaded", timeout: 20000 });
      const prodSnap = await adminDb.collection("products").limit(1).get();
      let pid = "CHP-264L";
      if (prodSnap.empty) {
        await adminDb.collection("products").doc(pid).set({ name: "테스트 제품", sizeScale: 1.0 });
      } else {
        pid = prodSnap.docs[0].id;
      }
      const res = await trpcCall(page, "sceneAnchors.saveProductScale", {
        productId: pid,
        sizeScale: 1.15,
      });
      return {
        ui: res?.result?.data?.success ? "크기 배율 저장 성공" : "응답 수신",
        doc: { collection: "products", id: pid, field: "sizeScale", expected: 1.15 },
      };
    },
  },
];
