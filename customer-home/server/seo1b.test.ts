import { describe, it, expect, vi, afterEach } from "vitest";
import path from "node:path";
import fs from "node:fs";
import os from "node:os";
import { formatStaticBizFooter, buildOrganizationJsonLd } from "../scripts/staticBizInfo.mjs";
import { buildProductJsonLd } from "../client/src/components/home/ProductJsonLd";
import { renderStorePage } from "./seo/storeSeoRender.js";
import type { StoreSeoPageData } from "./seo/storeSeoData.js";
import { buildI18nShells } from "../scripts/build-i18n-shells.mjs";

describe("SEO1B 무결성 검증 (server/seo1b.test.ts)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("1. export-static-snapshot: systemConfigurations/business_info 조회 및 실패 시 exit 1", async () => {
    const docMock = vi.fn().mockReturnValue({
      get: vi.fn().mockResolvedValue({
        exists: true,
        data: () => ({ valueJson: { companyName: "테스트 상호" } }),
      }),
    });
    const colMock = vi.fn().mockReturnValue({ doc: docMock });

    vi.doMock("../server/_core/firestore.js", () => ({
      firestore: { collection: colMock },
    }));

    const { exportStaticSnapshot } = await import("../scripts/export-static-snapshot.mjs");
    const tmpFile = path.join(os.tmpdir(), `seo1b-test-${Date.now()}.json`);
    try {
      const snap = await exportStaticSnapshot(tmpFile);
      expect(colMock).toHaveBeenCalledWith("systemConfigurations");
      expect(docMock).toHaveBeenCalledWith("business_info");
      expect(snap.organization?.companyName).toBe("테스트 상호");
    } finally {
      if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
    }

    // 읽기 실패 시 exit 1 검증
    const exitSpy = vi.spyOn(process, "exit").mockImplementation((code) => {
      throw new Error(`process.exit: ${code}`);
    });
    const colFailMock = vi.fn().mockReturnValue({
      doc: vi.fn().mockReturnValue({
        get: vi.fn().mockRejectedValue(new Error("DB 접속 실패")),
      }),
    });
    vi.doMock("../server/_core/firestore.js", () => ({
      firestore: { collection: colFailMock },
    }));
    await expect(exportStaticSnapshot(tmpFile)).rejects.toThrow("process.exit: 1");
    expect(exitSpy).toHaveBeenCalledWith(1);
  });

  it("2. 셸 HTML: snapshot에 priceRanges·faq가 있어도 AggregateOffer·등록비·FAQPage 없음", async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "shell-seo1b-"));
    const distPublic = path.join(tmpDir, "dist", "public");
    fs.mkdirSync(distPublic, { recursive: true });
    fs.writeFileSync(
      path.join(distPublic, "index.html"),
      '<!DOCTYPE html><html lang="ko"><head><title>홈</title></head><body><div id="root"></div></body></html>',
      "utf8"
    );

    await buildI18nShells({
      rootDir: tmpDir,
      snapshot: {
        organization: { companyName: "코웨이 대리점" },
        faq: [{ question: "자주 묻는 질문", answer: "답변" }],
        priceRanges: [{ category: "water", minMonthlyFee: 29900, maxMonthlyFee: 39900, registrationFee: 100000 }],
      },
    });

    const koHtml = fs.readFileSync(path.join(distPublic, "ko", "index.html"), "utf8");
    expect(koHtml).not.toContain("AggregateOffer");
    expect(koHtml).not.toContain("등록비");
    expect(koHtml).not.toContain("FAQPage");
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("3. 셸 HTML: static-biz 푸터가 store-root:end 뒤에 위치", async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "shell-seo1b-footer-"));
    const distPublic = path.join(tmpDir, "dist", "public");
    fs.mkdirSync(distPublic, { recursive: true });
    fs.writeFileSync(
      path.join(distPublic, "index.html"),
      '<!DOCTYPE html><html lang="ko"><head><title>홈</title></head><body><div id="root"></div></body></html>',
      "utf8"
    );

    await buildI18nShells({ rootDir: tmpDir, snapshot: { organization: null } });
    const koHtml = fs.readFileSync(path.join(distPublic, "ko", "index.html"), "utf8");
    const endMarkerIndex = koHtml.indexOf("<!--store-root:end-->");
    const bizIndex = koHtml.indexOf("static-biz");
    expect(endMarkerIndex).toBeGreaterThan(0);
    expect(bizIndex).toBeGreaterThan(endMarkerIndex);
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("4. SSR: 제품 페이지에서 static-biz 푸터와 Organization JSON-LD 보존", () => {
    const template = `<!DOCTYPE html>
<html lang="ko"><head><title>기존</title>
<script type="application/ld+json">{"@context":"https://schema.org","@type":"Organization","name":"보존상호"}</script>
</head><body><div id="root"><!--store-root:start--><section>셸</section><!--store-root:end--><footer id="static-biz" class="static-biz">상점푸터</footer></div></body></html>`;

    const data: StoreSeoPageData = {
      type: "product",
      title: "정수기 상세",
      description: "설명",
      canonicalPath: "/product/p1",
      product: { id: "p1", name: "정수기", lowestMonthlyFee: 29900, specsTable: [], terms: [], careTypes: [] },
      categories: [],
    };

    const rendered = renderStorePage(template, data, { siteUrl: "https://coway.example.com" })!;
    expect(rendered).toContain("static-biz");
    expect(rendered).toContain("보존상호");
    expect(rendered).toContain('"@type":"Organization"');
  });

  it("5. 단위 표기: UnitPriceSpecification 에 unitCode MON 직속, referenceQuantity 부재", () => {
    const products = [{ id: "p1", name: "정수기", monthlyFee: 31900 }];
    const jsonLd = buildProductJsonLd(products);
    const spec = jsonLd[0].offers.priceSpecification;
    expect(spec["@type"]).toBe("UnitPriceSpecification");
    expect(spec.unitCode).toBe("MON");
    expect(spec.referenceQuantity).toBeUndefined();
    expect("referenceQuantity" in spec).toBe(false);

    const template = `<html><head><!--store-root:start--><!--store-root:end--></head><body><!--store-root:start--><!--store-root:end--></body></html>`;
    const data: StoreSeoPageData = {
      type: "product",
      title: "정수기",
      description: "설명",
      canonicalPath: "/product/p1",
      product: { id: "p1", name: "정수기", lowestMonthlyFee: 29900, specsTable: [], terms: [], careTypes: [] },
      categories: [],
    };
    const ssrHtml = renderStorePage(template, data, { siteUrl: "https://coway.example.com" })!;
    expect(ssrHtml).toContain('"unitCode":"MON"');
    expect(ssrHtml).not.toContain("referenceQuantity");
  });

  it("6. escapeFn 기본값: HTML 이스케이프로 < 처리", () => {
    const footer = formatStaticBizFooter({ companyName: "<script>alert(1)</script>" }, "ko");
    expect(footer).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(footer).not.toContain("<script>");
  });

  it("7. Organization JSON-LD: 빈 email 전달 시 email 키 부재", () => {
    const org = buildOrganizationJsonLd({ email: "" }, "https://coway.cowaygoodlife.kr");
    expect("email" in org).toBe(false);
    expect(org.email).toBeUndefined();

    const orgWithSpace = buildOrganizationJsonLd({ email: "   " }, "https://coway.cowaygoodlife.kr");
    expect("email" in orgWithSpace).toBe(false);
  });
});
