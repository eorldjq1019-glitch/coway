import { describe, it, expect } from "vitest";
import {
  extractLinkUrl,
  prdnoFromUrl,
  classifyBanner,
  endAtFromTitle,
  slugifyBannerFile,
  toStoreBannerDoc,
} from "./officialBanners.mjs";

describe("officialBanners pure helpers", () => {
  describe("extractLinkUrl", () => {
    it("extracts url from uriEncoding javascript call", () => {
      const href = "javascript:uriEncoding('https://www.coway.com/event/package_promo', '_self');";
      expect(extractLinkUrl(href)).toBe("https://www.coway.com/event/package_promo");
    });

    it("returns raw url if not javascript uriEncoding", () => {
      expect(extractLinkUrl("https://www.coway.com/product/detail?prdno=123")).toBe(
        "https://www.coway.com/product/detail?prdno=123"
      );
      expect(extractLinkUrl("/product/detail?prdno=123")).toBe("/product/detail?prdno=123");
      expect(extractLinkUrl(null)).toBeNull();
    });
  });

  describe("prdnoFromUrl", () => {
    it("extracts prdno number from full or relative url", () => {
      expect(prdnoFromUrl("https://www.coway.com/product/detail?prdno=1566")).toBe(1566);
      expect(prdnoFromUrl("/product/detail?prdno=4&optno=1")).toBe(4);
    });

    it("returns null if no prdno", () => {
      expect(prdnoFromUrl("https://www.coway.com/event/package_promo")).toBeNull();
      expect(prdnoFromUrl(null)).toBeNull();
    });
  });

  describe("classifyBanner", () => {
    it("removes PC_메인_ and MO_메인_ prefix", () => {
      const res = classifyBanner({
        alt: "PC_메인_10월 패키지 혜택전",
        linkUrl: "https://www.coway.com/event/package_promo",
        defaultKind: "hero",
      });
      expect(res).toEqual({
        title: "10월 패키지 혜택전",
        kind: "hero",
      });
    });

    it("excludes banned keywords: 사업자 라운지, 코디매칭, 로그인, 파트너스", () => {
      expect(classifyBanner({ alt: "PC_메인_코웨이 사업자 라운지", linkUrl: "/event/342" })).toBeNull();
      expect(classifyBanner({ alt: "PC_메인_스마트 코디매칭 서비스", linkUrl: "/event/342" })).toBeNull();
      expect(classifyBanner({ alt: "PC_메인_회원 로그인 혜택", linkUrl: "/event/342" })).toBeNull();
      expect(classifyBanner({ alt: "PC_메인_파트너스 모집 안내", linkUrl: "/event/342" })).toBeNull();
    });

    it("excludes coway service/cs pages", () => {
      expect(classifyBanner({ alt: "고객 지원 안내", linkUrl: "https://www.coway.com/customer/faq" })).toBeNull();
      expect(classifyBanner({ alt: "로그인 바로가기", linkUrl: "https://www.coway.com/login" })).toBeNull();
    });
  });

  describe("endAtFromTitle", () => {
    it("calculates last day 23:59:59 KST ISO for month in title", () => {
      const now = new Date("2026-10-15T00:00:00.000Z");
      const endAt = endAtFromTitle("10월 패키지 혜택전", now);
      // 2026-10-31 23:59:59 KST = 2026-10-31 14:59:59 UTC
      expect(endAt).toBe("2026-10-31T14:59:59.000Z");
    });

    it("returns null if no month mentioned", () => {
      const endAt = endAtFromTitle("더매너 비데 플러스 특가");
      expect(endAt).toBeNull();
    });
  });

  describe("slugifyBannerFile", () => {
    it("generates deterministic slugified name with index and alphanumeric title", () => {
      expect(slugifyBannerFile("Promotion 2026", 1)).toBe("banner-01-promotion-2026");
      expect(slugifyBannerFile("한글 배너", 5)).toBe("banner-05");
    });
  });

  describe("toStoreBannerDoc", () => {
    it("maps to product url when ourProductId is provided", () => {
      const now = new Date("2026-10-15T00:00:00.000Z");
      const banner = {
        title: "아이콘 정수기 3",
        kind: "recommend",
        pcSrc: "https://mall.cowaystatic.com/sample.jpg",
        order: 1,
      };
      const doc = toStoreBannerDoc(banner, "mf-p-12345", now);
      expect(doc.linkUrl).toBe("/product/mf-p-12345");
      expect(doc.kind).toBe("recommend");
      expect(doc.order).toBe(1);
      expect(doc.visible).toBe(true);
    });

    it("maps to /benefits when ourProductId is null and it is an event", () => {
      const now = new Date("2026-10-15T00:00:00.000Z");
      const banner = {
        title: "10월 패키지 혜택전",
        kind: "hero",
        officialLink: "https://www.coway.com/event/package_promo",
        pcSrc: "https://mall.cowaystatic.com/sample.jpg",
      };
      const doc = toStoreBannerDoc(banner, null, now);
      expect(doc.linkUrl).toBe("/benefits");
      expect(doc.endAt).toBe("2026-10-31T14:59:59.000Z");
    });
  });
});
