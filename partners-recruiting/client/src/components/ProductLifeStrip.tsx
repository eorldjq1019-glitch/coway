import React from "react";

const PRODUCTS = [
  { image: "/life/life-purifier-kitchen.webp", caption: "엘리트 정수기" },
  { image: "/life/life-air-livingroom.webp", caption: "노블 공기청정기2" },
  { image: "/life/life-bedroom-cream.webp", caption: "맞춤 침실 패키지" },
  { image: "/life/life-softener-bath.webp", caption: "스킨플러스 연수기" },
] as const;

export function ProductLifeStrip() {
  return (
    <section className="py-14 px-4 max-w-[1168px] mx-auto" aria-label="고객에게 소개하는 코웨이 제품">
      <div className="text-center mb-8">
        <h2 className="text-xl font-bold text-foreground mb-2">
          고객에게 소개하는 코웨이 제품
        </h2>
        <p className="text-sm text-muted-foreground m-0">
          상담을 연결해 드리는 대표 제품들입니다. 이미지는 코웨이 공식 제품 이미지입니다.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {PRODUCTS.map((item) => (
          <div
            key={item.image}
            className="rounded-xl border border-border bg-card overflow-hidden"
          >
            <img
              src={item.image}
              alt={item.caption}
              width={670}
              height={480}
              loading="lazy"
              decoding="async"
              className="w-full h-auto object-cover"
            />
            <div className="p-3 text-sm font-medium text-foreground">
              {item.caption}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
