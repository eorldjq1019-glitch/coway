import { TRPCError } from "@trpc/server";
import { firestore } from "../_core/firestore.js";
import { cachedPublicRead } from "./publicReadCache.js";

export type StoreProductDetail = {
  id: string;
  name: string;
  category: string;
  model: string;
  monthlyFee: number | null;
  detailImages: string[];
  specsTable: Array<{ label: string; value: string }>;
  priceTable?: any;
  promotions?: any;
  variants?: any[];
  [key: string]: any;
};

export async function getPublicProduct(id: string, publishedList: any[]): Promise<StoreProductDetail> {
  const found = publishedList.find((p) => p.id === id);
  if (!found) {
    throw new TRPCError({ code: "NOT_FOUND", message: "제품을 찾을 수 없습니다." });
  }

  const rawFields = await cachedPublicRead(
    "product:" + id,
    async () => {
      const snap = await firestore.collection("products").doc(id).get();
      const raw = snap.exists ? snap.data() || {} : {};

      const detailImages: string[] = Array.isArray(raw.detailImages)
        ? raw.detailImages.filter((img: any) => typeof img === "string" && img.startsWith("https://")).slice(0, 30)
        : [];

      const rawSpecs = Array.isArray(raw.specsTable) ? raw.specsTable : [];
      const specsTable = rawSpecs
        .filter((s: any) => s && typeof s.label === "string" && typeof s.value === "string")
        .map((s: any) => ({
          label: s.label.slice(0, 40),
          value: s.value.slice(0, 200),
        }))
        .slice(0, 60);

      const rawTypeOptions = Array.isArray(raw.typeOptions) ? raw.typeOptions : [];
      const typeOptions = rawTypeOptions
        .filter((to: any) => to && typeof to === "object" && to.priceTable && to.priceTable.cells && typeof to.priceTable.cells === "object")
        .map((to: any) => ({
          typeLabel: typeof to.typeLabel === "string" ? to.typeLabel.slice(0, 40) : null,
          variantModelCodes: Array.isArray(to.variantModelCodes)
            ? to.variantModelCodes.filter((c: any) => typeof c === "string").slice(0, 30)
            : [],
          officialModelCodes: Array.isArray(to.officialModelCodes)
            ? to.officialModelCodes.filter((c: any) => typeof c === "string").slice(0, 30)
            : [],
          priceTable: to.priceTable,
        }))
        .slice(0, 10);

      const rawManuals = Array.isArray(raw.manuals) ? raw.manuals : [];
      const manuals = rawManuals
        .filter((m: any) => m && typeof m.url === "string" && m.url.startsWith("https://"))
        .map((m: any) => ({
          title: typeof m.title === "string" ? m.title.slice(0, 80) : "",
          url: m.url,
        }))
        .slice(0, 10);

      return {
        detailImages,
        specsTable,
        priceTable: raw.priceTable ?? null,
        promotions: raw.promotions ?? [],
        typeOptions,
        manuals,
      };
    },
    { redisSec: 300 }
  );

  return {
    ...found,
    detailImages: rawFields.detailImages,
    specsTable: rawFields.specsTable,
    priceTable: rawFields.priceTable ?? found.priceTable ?? null,
    promotions: rawFields.promotions ?? found.promotions ?? [],
    typeOptions: rawFields.typeOptions,
    manuals: rawFields.manuals,
  };
}

