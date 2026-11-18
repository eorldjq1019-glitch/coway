import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
const root = path.resolve(__dirname, "..");
const FILES = ["client/index.html", "client/src/lib/i18n/seoMeta.ts", "server/seo/storeSeoData.ts", "server/seo/storeSeoRender.ts", "shared/storeTitles.ts", "client/public/llms.txt"];
describe("SEO-NB1 검색 노출 문구에 코웨이·쇼룸 없음", () => {
  for (const f of FILES) {
    it(`NB ${f}`, () => {
      const raw = fs.readFileSync(path.join(root, f), "utf8");
      expect(raw).not.toContain("코웨이");
      expect(raw).not.toContain("Coway");
      expect(raw).not.toContain("쇼룸");
    });
  }
});
