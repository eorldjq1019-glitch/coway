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
  detailImagesMobile?: string[];
  specsTable: Array<{ label: string; value: string }>;
  priceTable?: any;
  promotions?: any;
  variants?: any[];
  updatedAt?: string;
  [key: string]: any;
};

function toIsoDateString(val: any): string | undefined {
  if (val === null || val === undefined || val === "") return undefined;
  if (typeof val === "string") {
    const trimmed = val.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }
  if (typeof val?.toDate === "function") {
    try {
      const d = val.toDate();
      if (d instanceof Date && !Number.isNaN(d.getTime())) {
        return d.toISOString();
      }
    } catch {
      return undefined;
    }
    return undefined;
  }
  if (val instanceof Date) {
    return !Number.isNaN(val.getTime()) ? val.toISOString() : undefined;
  }
  if (typeof val?._seconds === "number" && Number.isFinite(val._seconds)) {
    const d = new Date(val._seconds * 1000);
    return !Number.isNaN(d.getTime()) ? d.toISOString() : undefined;
  }
  if (typeof val?.seconds === "number" && Number.isFinite(val.seconds)) {
    const d = new Date(val.seconds * 1000);
    return !Number.isNaN(d.getTime()) ? d.toISOString() : undefined;
  }
  return undefined;
}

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
        ? raw.detailImages.filter((img: any) => typeof img === "string" && img.startsWith("https://")).slice(0, 80)
        : [];

      const detailImagesMobile: string[] = Array.isArray(raw.detailImagesMobile)
        ? raw.detailImagesMobile.filter((img: any) => typeof img === "string" && img.startsWith("https://")).slice(0, 80)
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

      const updatedAt =
        toIsoDateString(raw.priceTable?.updatedAt) ??
        toIsoDateString(raw.updatedAt) ??
        toIsoDateString(raw.typeOptionsSource?.collectedAt);

      return {
        detailImages,
        detailImagesMobile,
        specsTable,
        priceTable: raw.priceTable ?? null,
        promotions: raw.promotions ?? [],
        typeOptions,
        manuals,
        ...(updatedAt ? { updatedAt } : {}),
      };
    },
    { redisSec: 300 }
  );

  const resolvedUpdatedAt = rawFields.updatedAt ?? toIsoDateString(found.updatedAt);

  const result: StoreProductDetail = {
    ...found,
    detailImages: rawFields.detailImages,
    detailImagesMobile: rawFields.detailImagesMobile,
    specsTable: rawFields.specsTable,

    priceTable: rawFields.priceTable ?? found.priceTable ?? null,
    promotions: rawFields.promotions ?? found.promotions ?? [],
    typeOptions: rawFields.typeOptions,
    manuals: rawFields.manuals,
  };

  if (resolvedUpdatedAt) {
    result.updatedAt = resolvedUpdatedAt;
  } else {
    delete (result as any).updatedAt;
  }

  return result;
}

