import { buildOfficialPriceCsv } from "./officialPriceCsv.mjs";
import { buildTypeOptionsDoc } from "./officialTypeDocs.mjs";
import { buildOfficialReviewDocs } from "./officialReviewDocs.mjs";
import { resolveCategoryAlias } from "../shared/categoryLabels.ts";
import { mapDocToCatalogProduct } from "../server/db/catalog.ts";
import { buildSeedCategories } from "../server/db/storeSeed.ts";
import { applyOfficialReplacement } from "../server/db/storeReviews.ts";

export { splitCsvLine } from "../server/db/pricingBulk.ts";

export function buildCategoriesTree() {
  const list = buildSeedCategories().filter((c) => c.visible === true);
  list.sort((a, b) => a.order - b.order || a.slug.localeCompare(b.slug));

  const roots = list.filter((c) => !c.parentId);
  return roots.map((root) => {
    const children = list
      .filter((c) => c.parentId === root.id)
      .map((c) => ({ ...c, children: [] }));
    return { ...root, children };
  });
}

export const MEDICAL_REVIEW_HIDDEN_CATEGORIES = ["안마베드"];

export function buildSnapshot({
  baseDocs,
  officialPrices,
  officialTypes,
  hiddenIds,
  now = new Date(),
  reviewsPerProduct = 2,
}) {
  const hiddenSet = new Set();
  if (hiddenIds) {
    if (hiddenIds instanceof Set) {
      for (const id of hiddenIds) hiddenSet.add(id);
    } else if (Array.isArray(hiddenIds)) {
      for (const item of hiddenIds) {
        if (typeof item === "string") hiddenSet.add(item);
        else if (item && typeof item.id === "string") hiddenSet.add(item.id);
      }
    }
  }

  // 1. 가격 변환
  const nameById = {};
  for (const d of baseDocs) {
    if (d && d.name) nameById[d.id] = d.name;
  }
  const { rows } = buildOfficialPriceCsv(officialPrices, { nameById });

  const cellsByProduct = new Map();
  for (const r of rows) {
    const parts = r.split(",");
    const productId = parts[0];
    const channel = parts[2];
    const term = parts[3];
    const careType = parts[4];
    const fee = Number(parts[5]);
    if (!cellsByProduct.has(productId)) cellsByProduct.set(productId, {});
    cellsByProduct.get(productId)[`${channel}:${term}:${careType}`] = { monthlyFee: fee };
  }

  // 2. 타입 & 설명서 & 숨김 & catalog 매핑 & productRaw
  const officialTypesProds = officialTypes?.products || {};
  const catalog = [];
  const productRaw = {};

  for (const bDoc of baseDocs) {
    const doc = JSON.parse(JSON.stringify(bDoc));

    if (cellsByProduct.has(doc.id)) {
      const existingPt = doc.priceTable || { version: 1, cells: {} };
      doc.priceTable = {
        ...existingPt,
        cells: {
          ...(existingPt.cells || {}),
          ...cellsByProduct.get(doc.id),
        },
      };
    }

    if (officialTypesProds[doc.id]) {
      const { typeOptions, manuals } = buildTypeOptionsDoc(officialTypesProds[doc.id], doc.variants || []);
      doc.typeOptions = typeOptions;
      doc.manuals = manuals;
    }

    if (hiddenSet.has(doc.id)) {
      doc.visible = false;
    }

    const catProd = mapDocToCatalogProduct(doc.id, doc, new Map(), new Map());
    catalog.push(catProd);

    // storeProduct getPublicProduct loader cache shape
    const detailImages = Array.isArray(doc.detailImages)
      ? doc.detailImages.filter((img) => typeof img === "string" && img.startsWith("https://")).slice(0, 30)
      : [];

    const rawSpecs = Array.isArray(doc.specsTable) ? doc.specsTable : [];
    const specsTable = rawSpecs
      .filter((s) => s && typeof s.label === "string" && typeof s.value === "string")
      .map((s) => ({
        label: s.label.slice(0, 40),
        value: s.value.slice(0, 200),
      }))
      .slice(0, 60);

    const rawTypeOptions = Array.isArray(doc.typeOptions) ? doc.typeOptions : [];
    const typeOptions = rawTypeOptions
      .filter(
        (to) =>
          to &&
          typeof to === "object" &&
          to.priceTable &&
          to.priceTable.cells &&
          typeof to.priceTable.cells === "object"
      )
      .map((to) => ({
        typeLabel: typeof to.typeLabel === "string" ? to.typeLabel.slice(0, 40) : null,
        variantModelCodes: Array.isArray(to.variantModelCodes)
          ? to.variantModelCodes.filter((c) => typeof c === "string").slice(0, 30)
          : [],
        officialModelCodes: Array.isArray(to.officialModelCodes)
          ? to.officialModelCodes.filter((c) => typeof c === "string").slice(0, 30)
          : [],
        priceTable: to.priceTable,
      }))
      .slice(0, 10);

    const rawManuals = Array.isArray(doc.manuals) ? doc.manuals : [];
    const manuals = rawManuals
      .filter((m) => m && typeof m.url === "string" && m.url.startsWith("https://"))
      .map((m) => ({
        title: typeof m.title === "string" ? m.title.slice(0, 80) : "",
        url: m.url,
      }))
      .slice(0, 10);

    productRaw[doc.id] = {
      detailImages,
      specsTable,
      priceTable: doc.priceTable ?? null,
      promotions: doc.promotions ?? [],
      typeOptions,
      manuals,
    };
  }

  // 3. 후기
  const productsMap = {};
  for (const doc of baseDocs) {
    productsMap[doc.id] = { category: resolveCategoryAlias(doc.category) };
  }
  const { docs: rawReviewDocs } = buildOfficialReviewDocs(officialPrices, productsMap, { perProduct: reviewsPerProduct });
  const mappedReviews = rawReviewDocs
    .map((d) => {
      const data = { ...d.data };
      if (data.productCategory && MEDICAL_REVIEW_HIDDEN_CATEGORIES.includes(data.productCategory)) {
        data.visible = false;
      }
      return {
        ...data,
        id: d.id,
        createdAt: typeof data.createdAt === "string" ? data.createdAt : new Date(0).toISOString(),
      };
    })
    .filter((r) => r.isSample === false && r.visible === true);
  const reviews = applyOfficialReplacement(mappedReviews);

  // 4. 카테고리 트리
  const categories = buildCategoriesTree();

  return {
    catalog,
    productRaw,
    reviews,
    categories,
    banners: [],
    sysconf: [],
  };
}
