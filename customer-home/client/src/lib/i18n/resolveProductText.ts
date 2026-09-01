import type { LanguageCode } from "./languages";

export interface ProductLikeForI18n {
  name?: string;
  specs?: [string, string] | string[];
  i18n?: Partial<
    Record<
      string,
      {
        name?: string;
        spec1?: string;
        spec2?: string;
      }
    >
  >;
}

export type ProductI18nField = "name" | "spec1" | "spec2";

export function resolveProductText(
  product: ProductLikeForI18n | null | undefined,
  lang: string | LanguageCode | null | undefined,
  field: ProductI18nField
): string {
  if (!product) return "";

  if (lang && lang !== "ko" && product.i18n && product.i18n[lang]) {
    const langData = product.i18n[lang];
    const val = langData?.[field];
    if (typeof val === "string" && val.trim().length > 0) {
      return val.trim();
    }
  }

  if (field === "name") {
    return product.name ?? "";
  }
  if (field === "spec1") {
    return product.specs?.[0] ?? "";
  }
  if (field === "spec2") {
    return product.specs?.[1] ?? "";
  }
  return "";
}
