import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

describe("PL-CS1 noOfficialWords gate", () => {
  it("index.html title has 장팀장렌탈 and no 공식/대리점", () => {
    const indexPath = path.resolve(__dirname, "../../index.html");
    const content = fs.readFileSync(indexPath, "utf-8");
    const titleMatch = content.match(/<title>(.*?)<\/title>/);
    expect(titleMatch).toBeTruthy();
    const title = titleMatch ? titleMatch[1] : "";
    expect(title).toContain("장팀장렌탈");
    expect(title).not.toMatch(/공식|대리점/);
  });

  it("customer-facing files and ko.json customer keys have 0 instances of 공식 or 대리점", () => {
    const root = path.resolve(__dirname, "../../../..");
    const files = [
      "customer-home/client/src/components/home/ProductJsonLd.tsx",
      "customer-home/client/src/components/home/ReferralBanner.tsx",
      "customer-home/client/src/components/home/SiteFooter.tsx",
      "customer-home/client/src/lib/i18n/seoMeta.ts",
      "customer-home/client/src/lib/pdfEstimateUtils.ts",
      "customer-home/client/src/lib/productFormTexts.ts",
      "customer-home/client/src/lib/quoteImage.ts",
      "customer-home/client/src/pages/LegalPage.tsx",
      "customer-home/client/src/store/storeTexts.ts",
      "customer-home/server/agent/agentConfirmSms.ts",
      "customer-home/server/db/legalDefaults.privacy.ts",
      "customer-home/server/db/legalDefaults.terms.ts",
      "customer-home/server/seo/guideSeo.ts",
      "customer-home/server/seo/storeSeoData.ts",
      "customer-home/server/seo/storeSeoRender.ts",
      "customer-home/shared/guides/beforeContract.ts",
      "customer-home/shared/guides/capacity.ts",
      "customer-home/shared/guides/directWaterGuide.ts",
      "customer-home/shared/guides/hotColdIce.ts",
      "customer-home/shared/guides/index.ts",
      "customer-home/shared/guides/installSpace.ts",
      "customer-home/shared/guides/rentalBasics.ts",
      "customer-home/shared/guides/totalCost.ts",
      "customer-home/shared/guides/visitVsSelf.ts",
      "customer-home/shared/homeBenefits.ts",
      "customer-home/shared/storeTitles.ts"
    ];

    for (const f of files) {
      const fullPath = path.resolve(root, f);
      const content = fs.readFileSync(fullPath, "utf-8");
      const lines = content.split("\n");
      lines.forEach((line, idx) => {
        if (/공식|대리점/.test(line)) {
          throw new Error(`Forbidden term found in ${f}:${idx + 1}: ${line}`);
        }
      });
    }

    const koJsonPath = path.resolve(root, "customer-home/client/src/locales/ko.json");
    const koJson = JSON.parse(fs.readFileSync(koJsonPath, "utf-8"));
    for (const [k, v] of Object.entries(koJson)) {
      if (k.startsWith("admin.")) continue;
      if (typeof v === "string" && /공식|대리점/.test(v)) {
        throw new Error(`Forbidden term found in ko.json key ${k}: ${v}`);
      }
    }
  });
});
