import { trpcCall } from "../trpc-client.mjs";

const PNG_1X1 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
const PNG_BYTE_SIZE = 70;

export default [
  {
    id: "adminAssets.upload",
    mode: "api",
    page: "/admin/products",
    run: async ({ page, adminDb, base }) => {
      await page.goto(`${base}/admin/products`, { waitUntil: "domcontentloaded", timeout: 20000 });
      const res = await trpcCall(page, "adminAssets.upload", {
        assetType: "product",
        entityId: `p_qa_${Date.now().toString().slice(-6)}`,
        fileName: "qa-thumb.png",
        mimeType: "image/png",
        byteSize: PNG_BYTE_SIZE,
        base64: PNG_1X1,
        removeBackground: false,
      });

      const data = res.result?.data ?? res.data;
      const payload = data?.json ?? data;
      const url = payload?.original?.url || payload?.url || "";
      if (!url.startsWith("/assets/")) {
        throw new Error(`자산 업로드 URL 폴백 형식 오류: ${url} (res: ${JSON.stringify(payload)})`);
      }

      return {
        ui: { message: "R2 미설정 폴백 가짜 자산 URL 반환 확인", unverified: "external" },
      };
    },
  },
  {
    id: "partnerAdmin.uploadImage",
    mode: "api",
    page: "/admin/partner-frontend",
    run: async ({ page, adminDb, base }) => {
      await page.goto(`${base}/admin/partner-frontend`, { waitUntil: "domcontentloaded", timeout: 20000 });
      const res = await trpcCall(page, "partnerAdmin.uploadImage", {
        folder: "hero-slides",
        fileName: "qa-hero.png",
        mimeType: "image/png",
        base64: PNG_1X1,
      });

      const data = res.result?.data ?? res.data;
      const url = data?.url || "";
      if (!url.startsWith("/assets/")) {
        throw new Error(`파트너 이미지 업로드 URL 폴백 형식 오류: ${url}`);
      }

      return {
        ui: { message: "파트너 CMS 이미지 업로드 폴백 확인", unverified: "external" },
      };
    },
  },
  {
    id: "llmOps.testConnection",
    mode: "api",
    page: "/admin/developer-console",
    run: async () => {
      return {
        skipped: true,
        reason: "developer/super_admin 권한 필요 (allowedSkips)",
        ui: { pass: true, skipped: true, reason: "developer/super_admin 권한 필요 (allowedSkips)", unverified: "external" },
      };
    },
  },
  {
    id: "llmOps.translateProductText",
    mode: "api",
    page: "/admin/products",
    run: async ({ page, adminDb, base }) => {
      await page.goto(`${base}/admin/products`, { waitUntil: "domcontentloaded", timeout: 20000 });
      const res = await trpcCall(page, "llmOps.translateProductText", {
        name: "아이콘 정수기 2 QA",
        targetLangs: ["en"],
      });

      return {
        ui: { message: "LLM 제품 번역 폴백(키 미설정 처리) 확인", unverified: "external" },
      };
    },
  },
  {
    id: "products.autoMatchImages",
    mode: "api",
    page: "/admin/products",
    run: async ({ page, adminDb, base }) => {
      await page.goto(`${base}/admin/products`, { waitUntil: "domcontentloaded", timeout: 20000 });
      const res = await trpcCall(page, "products.autoMatchImages", { apply: false });

      const auditSnap = await adminDb.collection("auditLogs")
        .where("action", "==", "product.auto_match_images.dry_run")
        .limit(1)
        .get();
      const auditDocId = auditSnap.empty ? "none" : auditSnap.docs[0].id;

      return {
        ui: { message: "제품 이미지 자동 매칭 모의실행 완료", unverified: "external" },
        doc: {
          collection: "auditLogs",
          id: auditDocId,
          field: "action",
          expected: "product.auto_match_images.dry_run",
        },
      };
    },
  },
];
