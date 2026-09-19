import { trpcCall } from "../trpc-client.mjs";

export default [
  {
    id: "pricingRules.expirePromotions",
    mode: "api",
    page: "/admin/pricing-rules",
    run: async ({ page, adminDb, base }) => {
      await page.goto(`${base}/admin/pricing-rules`, { waitUntil: "domcontentloaded", timeout: 20000 });
      const pId = `qa-prod-promo-${Date.now()}`;
      await adminDb.collection("products").doc(pId).set({
        name: "QA프로모션제품",
        promotions: [
          {
            id: "promo-old",
            to: new Date(Date.now() - 86400000).toISOString(),
            status: "active",
          },
        ],
        updatedAt: new Date(),
      });

      await trpcCall(page, "pricingRules.expirePromotions");
      return {
        ui: "만료 프로모션 자동 만료 완료",
        doc: {
          collection: "products",
          id: pId,
          field: "promotions.0.status",
          expected: "expired",
        },
      };
    },
  },
  {
    id: "pricingRules.importPriceTables",
    mode: "api",
    page: "/admin/pricing-rules",
    run: async ({ page, adminDb, base }) => {
      await page.goto(`${base}/admin/pricing-rules`, { waitUntil: "domcontentloaded", timeout: 20000 });
      const csv = "productId,productName,channel,term,careType,monthlyFee,autoDebitIncluded,version\n";
      await trpcCall(page, "pricingRules.importPriceTables", { csv, dryRun: true });

      const auditSnap = await adminDb.collection("auditLogs")
        .where("action", "==", "pricing_rules.import_csv")
        .limit(1)
        .get();
      const auditDocId = auditSnap.empty ? "none" : auditSnap.docs[0].id;

      return {
        ui: "가격표 일괄 가져오기 검증 완료",
        doc: {
          collection: "auditLogs",
          id: auditDocId,
          field: "action",
          expected: "pricing_rules.import_csv",
        },
      };
    },
  },
  {
    id: "pricingRules.applyScheduled",
    mode: "api",
    page: "/admin/pricing-rules",
    run: async ({ page, adminDb, base }) => {
      await page.goto(`${base}/admin/pricing-rules`, { waitUntil: "domcontentloaded", timeout: 20000 });
      await trpcCall(page, "pricingRules.applyScheduled");

      const auditSnap = await adminDb.collection("auditLogs")
        .where("action", "==", "pricing_rules.apply_scheduled")
        .limit(1)
        .get();
      const auditDocId = auditSnap.empty ? "none" : auditSnap.docs[0].id;

      return {
        ui: "예약 가격 정책 적용 완료",
        doc: {
          collection: "auditLogs",
          id: auditDocId,
          field: "action",
          expected: "pricing_rules.apply_scheduled",
        },
      };
    },
  },
  {
    id: "products.seedManifest",
    mode: "api",
    page: "/admin/products",
    run: async ({ page, adminDb, base }) => {
      await page.goto(`${base}/admin/products`, { waitUntil: "domcontentloaded", timeout: 20000 });
      await trpcCall(page, "products.seedManifest", { reason: "QA 매니페스트 동기화", apply: false });

      const auditSnap = await adminDb.collection("auditLogs")
        .where("action", "==", "catalog.seed_manifest")
        .limit(1)
        .get();
      const auditDocId = auditSnap.empty ? "none" : auditSnap.docs[0].id;

      return {
        ui: "카탈로그 매니페스트 시드 검증 완료",
        doc: {
          collection: "auditLogs",
          id: auditDocId,
          field: "action",
          expected: "catalog.seed_manifest",
        },
      };
    },
  },
  {
    id: "sceneAnchors.deleteCategory",
    mode: "api",
    page: "/admin/scenes",
    run: async ({ page, adminDb, base }) => {
      await page.goto(`${base}/admin/scenes`, { waitUntil: "domcontentloaded", timeout: 20000 });
      const slug = `qa-cat-del-${Date.now()}`;
      await adminDb.collection("sceneCategories").doc(slug).set({
        slug,
        name: "QA임시카테고리",
        active: true,
        createdAt: new Date(),
      });

      await trpcCall(page, "sceneAnchors.deleteCategory", { slug });
      return {
        ui: "장면 카테고리 삭제 완료",
        doc: {
          collection: "sceneCategories",
          id: slug,
          field: "slug",
          expected: "__absent__",
        },
      };
    },
  },
  {
    id: "systemConfigs.saveIntakeSchema",
    mode: "api",
    page: "/admin/system",
    run: async ({ page, adminDb, base }) => {
      await page.goto(`${base}/admin/system`, { waitUntil: "domcontentloaded", timeout: 20000 });
      await trpcCall(page, "systemConfigs.saveIntakeSchema", {
        version: 1,
        contractorTypes: ["individual"],
        fields: [
          {
            key: "contractorName",
            label: "계약자명",
            type: "text",
            required: { individual: true, soleProprietor: true, corporate: true, nonProfit: true },
            hqOrder: 1,
          },
        ],
      });

      return {
        ui: "접수 스키마 저장 완료",
        doc: {
          collection: "systemConfigs",
          id: "intakeSchema",
          field: "version",
          expected: 2,
        },
      };
    },
  },
  {
    id: "systemConfigs.save",
    mode: "api",
    page: "/admin/system",
    run: async ({ page, adminDb, base }) => {
      await page.goto(`${base}/admin/system`, { waitUntil: "domcontentloaded", timeout: 20000 });
      const configKey = `qa_cfg_${Date.now()}`;
      await trpcCall(page, "systemConfigs.save", {
        key: configKey,
        valueJson: { qaTest: "passed" },
        isSecret: 0,
      });

      return {
        ui: "시스템 설정값 저장 완료",
        doc: {
          collection: "systemConfigurations",
          id: configKey,
          field: "key",
          expected: configKey,
        },
      };
    },
  },
];
