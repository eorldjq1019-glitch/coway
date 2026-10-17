import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  parseHomeBenefits,
  extractVerificationCode,
  DEFAULT_HOME_BENEFITS,
  HOME_BENEFITS_KEY,
  SITE_VERIFICATION_KEY,
} from "../shared/homeBenefits.js";
import { siteVerificationMetaTags } from "./seo/siteVerification.js";
import { renderStorePage } from "./seo/storeSeoRender.js";
import { systemConfigsRouter } from "./routers/systemConfigs.js";
import * as dbMod from "./db.js";
import type { StoreSeoPageData } from "./seo/storeSeoData.js";

describe("HB1 — 홈 혜택 및 검색엔진 소유 확인 검증", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("parseHomeBenefits: 정상 데이터 파싱", () => {
    const valid = {
      items: [
        { title: "혜택 1", desc: "설명 1", enabled: true },
        { title: "혜택 2", desc: "설명 2", enabled: false },
        { title: "혜택 3", desc: "설명 3", enabled: true },
      ],
    };
    const parsed = parseHomeBenefits(valid);
    expect(parsed).toEqual(valid.items);
  });

  it("parseHomeBenefits: 길이 3 아님 → null", () => {
    expect(parseHomeBenefits({ items: [{ title: "1", desc: "1", enabled: true }] })).toBeNull();
    expect(
      parseHomeBenefits({
        items: [
          { title: "1", desc: "1", enabled: true },
          { title: "2", desc: "2", enabled: true },
          { title: "3", desc: "3", enabled: true },
          { title: "4", desc: "4", enabled: true },
        ],
      })
    ).toBeNull();
  });

  it("parseHomeBenefits: 글자 수 초과 → null", () => {
    // title > 20자
    expect(
      parseHomeBenefits({
        items: [
          { title: "가".repeat(21), desc: "설명", enabled: true },
          { title: "정상", desc: "설명", enabled: true },
          { title: "정상", desc: "설명", enabled: true },
        ],
      })
    ).toBeNull();

    // desc > 60자
    expect(
      parseHomeBenefits({
        items: [
          { title: "정상", desc: "가".repeat(61), enabled: true },
          { title: "정상", desc: "설명", enabled: true },
          { title: "정상", desc: "설명", enabled: true },
        ],
      })
    ).toBeNull();
  });

  it("save: home_benefits 형식 오류에 BAD_REQUEST 및 firestore set 호출 0건", async () => {
    const setConfigSpy = vi.spyOn(dbMod, "setSystemConfig").mockResolvedValue(undefined as any);
    const caller = systemConfigsRouter.createCaller({
      user: { role: "president", openId: "pres-1", email: "pres@coway.kr" } as any,
    } as any);

    await expect(
      caller.save({
        key: HOME_BENEFITS_KEY,
        valueJson: { items: [{ title: "부족", desc: "설명", enabled: true }] },
        isSecret: 0,
      })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });

    expect(setConfigSpy).not.toHaveBeenCalled();
  });

  it("save: site_verification 에 \"><script> 값 → BAD_REQUEST", async () => {
    const setConfigSpy = vi.spyOn(dbMod, "setSystemConfig").mockResolvedValue(undefined as any);
    const caller = systemConfigsRouter.createCaller({
      user: { role: "president", openId: "pres-1", email: "pres@coway.kr" } as any,
    } as any);

    await expect(
      caller.save({
        key: SITE_VERIFICATION_KEY,
        valueJson: { google: '"><script>alert(1)</script>' },
        isSecret: 0,
      })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });

    expect(setConfigSpy).not.toHaveBeenCalled();
  });

  it("extractVerificationCode: 메타 태그 붙여 넣기에서 content 추출", () => {
    expect(
      extractVerificationCode('<meta name="google-site-verification" content="abcdef1234567890">')
    ).toBe("abcdef1234567890");
    expect(
      extractVerificationCode("<meta content='xyz9876543210' name=\"naver-site-verification\" />")
    ).toBe("xyz9876543210");
    expect(extractVerificationCode("rawCode1234567890")).toBe("rawCode1234567890");
    expect(extractVerificationCode("")).toBe("");
  });

  it("siteVerificationMetaTags: 정상 코드 출력 및 빈 값이면 빈 문자열", () => {
    const tags = siteVerificationMetaTags({
      google: "google_verification_code_123",
      naver: "naver_verification_code_456",
    });
    expect(tags).toContain('<meta name="google-site-verification" content="google_verification_code_123">');
    expect(tags).toContain('<meta name="naver-site-verification" content="naver_verification_code_456">');

    expect(siteVerificationMetaTags({})).toBe("");
    expect(siteVerificationMetaTags({ google: "", naver: "" })).toBe("");
    expect(siteVerificationMetaTags(null)).toBe("");
    expect(siteVerificationMetaTags({ google: "invalid<tag>" })).toBe("");
  });

  it("홈 렌더에 두 메타 포함, 제품 페이지 렌더엔 없음", () => {
    const TEMPLATE = `<!DOCTYPE html><html><head><title>기존</title></head><body><!--store-root:start--><h1>셸</h1><!--store-root:end--></body></html>`;
    const homeData: StoreSeoPageData = {
      type: "home",
      title: "홈",
      description: "설명",
      canonicalPath: "/",
      categories: [],
    };
    const productData: StoreSeoPageData = {
      type: "product",
      title: "제품",
      description: "설명",
      canonicalPath: "/product/p1",
      categories: [],
      product: { id: "p1", name: "제품", lowestMonthlyFee: null, specsTable: [], terms: [], careTypes: [] },
    };

    const tagsHtml = siteVerificationMetaTags({
      google: "google_verification_code_123",
      naver: "naver_verification_code_456",
    });

    const homeRendered = renderStorePage(TEMPLATE, homeData, {
      siteUrl: "https://coway.com",
      siteVerificationHtml: tagsHtml,
    });
    expect(homeRendered).toContain('<meta name="google-site-verification" content="google_verification_code_123">');
    expect(homeRendered).toContain('<meta name="naver-site-verification" content="naver_verification_code_456">');

    const productRendered = renderStorePage(TEMPLATE, productData, {
      siteUrl: "https://coway.com",
    });
    expect(productRendered).not.toContain("google-site-verification");
    expect(productRendered).not.toContain("naver-site-verification");
  });

  it("기본값(설정 없음)일 때 혜택 칸 enabled = [false,true,true]", () => {
    expect(DEFAULT_HOME_BENEFITS.items.map((i) => i.enabled)).toEqual([false, true, true]);
  });
});
