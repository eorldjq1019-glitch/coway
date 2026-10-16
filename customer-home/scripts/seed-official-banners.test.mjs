/**
 * customer-home/scripts/seed-official-banners.test.mjs
 * 공식 배너 등록 계획 및 ID 생성 단위 시험 (vitest)
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import { officialBannerId, planOfficialBanners } from "./seedOfficialBannerPlan.mjs";

describe("seedOfficialBannerPlan", () => {
  it("officialBannerId는 order가 없거나 숫자가 아니면 throw", () => {
    expect(() => officialBannerId({ kind: "hero" })).toThrow();
    expect(() => officialBannerId({ kind: "hero", order: "1" })).toThrow();
    expect(() => officialBannerId(null)).toThrow();
    expect(officialBannerId({ kind: "recommend", order: 2 })).toBe("official-recommend-2");
    expect(officialBannerId({ kind: "hero", order: 0 })).toBe("official-hero-0");
  });

  it("같은 rawNumber·다른 order 2건 -> ID 2개 생성", () => {
    const banners = [
      { rawNumber: "2590", order: 4, kind: "hero", title: "배너 1" },
      { rawNumber: "2590", order: 5, kind: "hero", title: "배너 2" },
    ];
    const { upserts } = planOfficialBanners(banners, new Map());
    expect(upserts).toHaveLength(2);
    expect(upserts[0].id).toBe("official-hero-4");
    expect(upserts[1].id).toBe("official-hero-5");
    expect(upserts[0].id).not.toBe(upserts[1].id);
  });

  it("같은 kind·order 2건 -> throw", () => {
    const banners = [
      { rawNumber: "100", order: 1, kind: "hero", title: "배너 1" },
      { rawNumber: "200", order: 1, kind: "hero", title: "배너 2" },
    ];
    expect(() => planOfficialBanners(banners, new Map())).toThrow(/배너 ID 중복/);
  });

  it("기존 공식 문서 official-176-recommend(예전 형식)가 있고 이번 입력에 없으면 deletes에 포함", () => {
    const existingDocs = new Map([
      ["official-176-recommend", { source: "official-coway", title: "구 배너" }],
    ]);
    const banners = [
      { order: 0, kind: "hero", title: "새 배너" },
    ];
    const { deletes, upserts } = planOfficialBanners(banners, existingDocs, { allowMassDelete: true });
    expect(upserts).toHaveLength(1);
    expect(upserts[0].id).toBe("official-hero-0");
    expect(deletes).toContain("official-176-recommend");
  });

  it("source가 다른 문서와 겹치면 skippedForeign·deletes에 없음", () => {
    const existingDocs = new Map([
      ["official-hero-0", { source: "user-owner", title: "사장님 배너" }],
    ]);
    const banners = [
      { order: 0, kind: "hero", title: "공식 배너" },
    ];
    const { upserts, deletes, skippedForeign } = planOfficialBanners(banners, existingDocs);
    expect(skippedForeign).toContain("official-hero-0");
    expect(upserts).toHaveLength(0);
    expect(deletes).not.toContain("official-hero-0");
    expect(deletes).toHaveLength(0);
  });

  it("실제 17건 파일 로드 시 upserts 17건 및 ID 17개 고유", () => {
    const filePath = "c:/tmp/coway-scrape/official_banners.filtered.uploaded.json";
    if (!fs.existsSync(filePath)) {
      return;
    }
    const raw = JSON.parse(fs.readFileSync(filePath, "utf-8"));
    const banners = raw.banners || [];
    expect(banners).toHaveLength(17);
    const { upserts } = planOfficialBanners(banners, new Map());
    expect(upserts).toHaveLength(17);
    const idSet = new Set(upserts.map((u) => u.id));
    expect(idSet.size).toBe(17);
  });
});
