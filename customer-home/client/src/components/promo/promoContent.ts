export const PROMO = {
  brandKey: "promo.brand",
  heroImage: "/products/coway_purifier.png",
  categoryImage: {
    purifier: "/products/coway_purifier.png",
    air: "/products/coway_air.png",
    bidet: "/products/coway_bidet.png",
    softener: "/products/coway_softener.png",
    mattress: "/products/coway_mattress.png",
    massage: "/products/coway_massage.png",
    induction: "/products/coway_induction.png",
    style: "/products/coway_style.png",
    dehumidifier: "/products/coway_dehumidifier.png",
  },
  productOrder: [
    "purifier",
    "air",
    "bidet",
    "softener",
    "mattress",
    "massage",
    "induction",
    "style",
    "dehumidifier",
  ],
  categoryMap: {
    purifier: "정수기",
    air: "공기청정기",
    bidet: "비데",
    softener: "연수기",
    mattress: "매트리스",
    massage: "안마의자",
    induction: "인덕션",
    style: "의류청정기",
    dehumidifier: "제습기",
  },
  maxPerCategory: 1,
  benefits: [
    { key: "promo.benefit.support" },
    { key: "promo.benefit.sameDay" },
    { key: "promo.benefit.freeMonths" },
    { key: "promo.benefit.bundle" },
    { key: "promo.benefit.tradeIn" },
  ],
  steps: [
    { key: "promo.step.1" },
    { key: "promo.step.2" },
    { key: "promo.step.3" },
  ],
  why: [
    "promo.why.p1",
    "promo.why.p2",
    "promo.why.p3",
  ],
  heroCollage: [
    {
      key: "purifier",
      image: "products/purifier/p-cff6d970/CHP-5700R_c-11e4ce.thumb.webp",
    },
    {
      key: "air",
      image: "products/air/p-d2da38b9/AP-1522C_c-f0960a.thumb.webp",
    },
    {
      key: "bidet",
      image: "products/bidet/p-325e1e48/BAS51-A_bg.thumb.webp",
    },
    {
      key: "mattress",
      image: "products/mattress/p-e82d78c0/CMK-SE01_c-7f1d8c.thumb.webp",
    },
  ],
} as const;

export type PromoCategoryKey = (typeof PROMO.productOrder)[number];

export function pickPromoRepresentative<
  T extends { id: string; category: string; image?: string; name: string }
>(products: T[], slug: string): T | undefined {
  const categoryLabel = (PROMO.categoryMap as Record<string, string>)[slug];
  const matched = products.filter(
    (p) => p.category === slug || (categoryLabel && p.category === categoryLabel)
  );
  if (matched.length === 0) return undefined;

  const withImage = matched.find(
    (p) => typeof p.image === "string" && p.image.trim().length > 0
  );
  return withImage ?? matched[0];
}
