/** @vitest-environment jsdom */
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import React from "react";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { AdminNavAccordion } from "./AdminNavAccordion";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function getLuminance(r: number, g: number, b: number): number {
  const [rs, gs, bs] = [r, g, b].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
}

function getContrast(rgb1: [number, number, number], rgb2: [number, number, number]): number {
  const l1 = getLuminance(...rgb1);
  const l2 = getLuminance(...rgb2);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

describe("AdminNavAccordion subheadings & contrast (FIX10)", () => {
  const tsxPath = path.resolve(__dirname, "AdminNavAccordion.tsx");
  const cssPath = path.resolve(__dirname, "AdminNavAccordion.css");

  it("AdminNavAccordion.tsx uses admin-nav-section-title and var(--admin-text-muted)", () => {
    const tsx = fs.readFileSync(tsxPath, "utf-8");
    expect(tsx).toContain('className="admin-nav-section-title"');
    expect(tsx).toContain('color: "var(--admin-text-muted)"');
    expect(tsx).not.toMatch(/color:\s*["']var\(--admin-(accent|success|danger|warning)\)["']/);
  });

  it("AdminNavAccordion.css defines scoped --admin-text-muted: #a6a6a6 and .admin-nav-section-title", () => {
    const css = fs.readFileSync(cssPath, "utf-8");
    expect(css).toMatch(/\.admin-nav-accordion[\s\S]*?--admin-text-muted:\s*#a6a6a6;/);
    expect(css).toContain(".admin-nav-section-title");
  });

  it("Contrast of #a6a6a6 on sidebar background #111111 is >= 4.5:1 (WCAG AA)", () => {
    const sidebarBg: [number, number, number] = [17, 17, 17];
    const textMutedDark: [number, number, number] = [166, 166, 166];
    const ratio = getContrast(textMutedDark, sidebarBg);
    expect(ratio).toBeGreaterThanOrEqual(4.5);
    expect(ratio).toBeGreaterThan(7.0); // Passes even AAA
  });

  it("renders section titles with admin-nav-section-title class and var(--admin-text-muted) color", () => {
    render(
      <AdminNavAccordion
        currentPath="/admin"
        userRole="president"
        onNavigate={() => {}}
      />
    );

    const sectionEl = screen.getByText("상담");
    expect(sectionEl).toBeDefined();
    expect(sectionEl.className).toContain("admin-nav-section-title");
    expect(sectionEl.getAttribute("style")).toContain("var(--admin-text-muted)");
  });
});
