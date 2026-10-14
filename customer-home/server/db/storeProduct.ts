import { TRPCError } from "@trpc/server";
import { firestore } from "../_core/firestore.js";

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

  return {
    ...found,
    detailImages,
    specsTable,
    priceTable: raw.priceTable ?? found.priceTable ?? null,
    promotions: raw.promotions ?? found.promotions ?? [],
  };
}
