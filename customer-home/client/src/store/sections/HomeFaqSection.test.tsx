// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { HomeFaqSection } from "./HomeFaqSection";
import { STORE_FAQ, STORE_FAQ_TITLE, STORE_FAQ_NOTE } from "../storeFaq";

function getDraftFilePath(): string {
  const currentDir = path.dirname(fileURLToPath(import.meta.url));
  const candidate1 = path.resolve(currentDir, "../../../../../_prod_batches/PRELAUNCH_C6_FAQ_DRAFT.md");
  if (fs.existsSync(candidate1)) return candidate1;
  const candidate2 = path.resolve(process.cwd(), "../_prod_batches/PRELAUNCH_C6_FAQ_DRAFT.md");
  if (fs.existsSync(candidate2)) return candidate2;
  const candidate3 = path.resolve(process.cwd(), "_prod_batches/PRELAUNCH_C6_FAQ_DRAFT.md");
  if (fs.existsSync(candidate3)) return candidate3;
  throw new Error("Cannot find PRELAUNCH_C6_FAQ_DRAFT.md");
}

describe("HomeFaqSection", () => {
  it("질문 5개 렌더", () => {
    const { container } = render(<HomeFaqSection />);

    expect(screen.getByRole("heading", { level: 2, name: STORE_FAQ_TITLE })).toBeDefined();

    const detailsElements = container.querySelectorAll("details");
    expect(detailsElements.length).toBe(5);

    STORE_FAQ.forEach((item) => {
      expect(screen.getByText(item.q)).toBeDefined();
    });

    expect(screen.getByText(STORE_FAQ_NOTE)).toBeDefined();
  });

  it("각 질문 펼치면 답과 출처 링크(href https://www.coway.com/cs/faq, rel noopener)", () => {
    const { container } = render(<HomeFaqSection />);

    const detailsElements = container.querySelectorAll("details");
    expect(detailsElements.length).toBe(5);

    STORE_FAQ.forEach((item, idx) => {
      const details = detailsElements[idx];
      const summary = details.querySelector("summary");
      expect(summary).not.toBeNull();
      if (summary) {
        fireEvent.click(summary);
      }
      details.open = true;

      expect(details.textContent).toContain(item.a);

      const link = details.querySelector("a");
      expect(link).not.toBeNull();
      expect(link?.getAttribute("href")).toBe("https://www.coway.com/cs/faq");
      expect(link?.getAttribute("target")).toBe("_blank");

      const rel = link?.getAttribute("rel") ?? "";
      expect(rel).toContain("noopener");
      expect(rel).toContain("noreferrer");

      expect(link?.textContent).toContain(item.sourceLabel);
    });
  });

  it("문안이 초안과 같음(storeFaq.ts 의 q 5개가 초안 파일의 ### N. 제목과 일치)", () => {
    const draftPath = getDraftFilePath();
    const draftContent = fs.readFileSync(draftPath, "utf-8");

    const headingMatches = Array.from(draftContent.matchAll(/^###\s+\d+\.\s*(.+)$/gm));
    const draftQuestions = headingMatches.map((m) => m[1].trim());

    expect(draftQuestions.length).toBe(5);
    const storeQuestions = STORE_FAQ.map((item) => item.q);
    expect(storeQuestions).toEqual(draftQuestions);
  });
});
