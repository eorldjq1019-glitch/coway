import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { ALL_GUIDES } from "./index.js";

const FORBIDDEN_WORDS = ["[확인 필요]", "파트너스", "최저가", "1위"];

const DRAFT_FILES: Record<string, string> = {
  "rental-basics": "01_rental-basics.md",
  "total-cost": "02_total-cost.md",
  "visit-vs-self": "03_visit-vs-self.md",
  "direct-water-guide": "04_direct-water-guide.md",
  "hot-cold-ice": "05_hot-cold-ice.md",
  capacity: "06_capacity.md",
  "install-space": "07_install-space.md",
  "before-contract": "08_before-contract.md",
};

function getDraftDir(): string {
  const currentDir = path.dirname(fileURLToPath(import.meta.url));
  const candidate1 = path.resolve(currentDir, "../../../_prod_batches/seo_guides_draft");
  if (fs.existsSync(candidate1)) return candidate1;
  const candidate2 = path.resolve(process.cwd(), "../_prod_batches/seo_guides_draft");
  if (fs.existsSync(candidate2)) return candidate2;
  const candidate3 = path.resolve(process.cwd(), "_prod_batches/seo_guides_draft");
  if (fs.existsSync(candidate3)) return candidate3;
  throw new Error("Cannot find _prod_batches/seo_guides_draft directory");
}

function normalizeWhitespace(text: string): string {
  return text.replace(/\r\n/g, "\n").trim();
}

describe("guides content test (원고 대조 및 품질 검증)", () => {
  const draftDir = getDraftDir();

  it("8편 모두 ALL_GUIDES에 등록되어 있고 published: true", () => {
    expect(ALL_GUIDES.length).toBe(8);
    for (const guide of ALL_GUIDES) {
      expect(guide.published).toBe(true);
    }
  });

  it("01~04 본문에 '구매' 및 '저수조' 없음", () => {
    const earlySlugs = ["rental-basics", "total-cost", "visit-vs-self", "direct-water-guide"];
    for (const slug of earlySlugs) {
      const guide = ALL_GUIDES.find((g) => g.slug === slug);
      expect(guide).toBeDefined();
      expect(guide!.bodyMd).not.toContain("구매");
      expect(guide!.bodyMd).not.toContain("저수조");
    }
  });

  for (const [slug, fileName] of Object.entries(DRAFT_FILES)) {
    describe(`가이드: ${slug} (${fileName})`, () => {
      const guide = ALL_GUIDES.find((g) => g.slug === slug);

      it("가이드가 등록부에 존재함", () => {
        expect(guide).toBeDefined();
      });

      it("bodyMd가 원고 md의 해당 구간(프론트매터 다음부터 FAQ 전까지)과 공백 정규화 후 일치함", () => {
        expect(guide).toBeDefined();
        const draftPath = path.join(draftDir, fileName);
        const draftRaw = fs.readFileSync(draftPath, "utf-8");

        const parts = draftRaw.split(/---\r?\n/);
        const afterFm = parts.slice(2).join("---");
        const expectedBody = afterFm.split(/## 자주 묻는 질문/)[0];

        expect(normalizeWhitespace(guide!.bodyMd)).toBe(normalizeWhitespace(expectedBody));
      });

      it("faq 개수가 원고의 Q 개수와 일치함", () => {
        expect(guide).toBeDefined();
        const draftPath = path.join(draftDir, fileName);
        const draftRaw = fs.readFileSync(draftPath, "utf-8");
        const qMatches = draftRaw.match(/\*\*Q\./g) ?? [];
        expect(guide!.faq.length).toBe(qMatches.length);
        expect(guide!.faq.length).toBeGreaterThan(0);
      });

      it("본문에 금지어('[확인 필요]', '파트너스', '최저가', '1위') 없음", () => {
        expect(guide).toBeDefined();
        for (const word of FORBIDDEN_WORDS) {
          expect(guide!.bodyMd).not.toContain(word);
        }
      });
    });
  }
});
