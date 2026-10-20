import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { runCheckCssClasses, extractClassesFromCss, extractClassesFromTsx } from "./check-css-classes.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");

describe("QAH2 check-css-classes gate tests", () => {
  let tempDir;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "qah2-css-test-"));
  });

  afterEach(() => {
    if (tempDir && fs.existsSync(tempDir)) {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it("extractClassesFromCss parses plain and escaped Tailwind classes", () => {
    const css = `
      .defined-class { color: red; }
      .hover\\:bg-x:hover { background: blue; }
      .w-\\[24px\\] { width: 24px; }
      .gap-1\\.5 { gap: 0.375rem; }
    `;
    const set = extractClassesFromCss(css);
    expect(set.has("defined-class")).toBe(true);
    expect(set.has("hover:bg-x")).toBe(true);
    expect(set.has("w-[24px]")).toBe(true);
    expect(set.has("gap-1.5")).toBe(true);
    expect(set.has("non-existent")).toBe(false);
  });

  it("extractClassesFromTsx collects static classes and skips dynamic ones", () => {
    const tsx = `
      import React from "react";
      import { cn } from "@/lib/utils";
      export function TestComponent({ dynamicClass, dynamicPrefix }: any) {
        return (
          <div className="defined-class hover:bg-x w-[24px]">
            <span className={\`defined-class \${dynamicClass} foo-\${dynamicPrefix}\`} />
            <p className={dynamicClass} />
            <button className={cn("defined-class", dynamicClass && "ignored-dynamic")} />
            <span className="group dark admin-dark sr-only peer" />
          </div>
        );
      }
    `;
    const classes = extractClassesFromTsx(tsx, "TestComponent.tsx");
    const names = classes.map((c) => c.className);
    expect(names).toContain("defined-class");
    expect(names).toContain("hover:bg-x");
    expect(names).toContain("w-[24px]");
    // Dynamic parts and ignored marker classes must not be collected
    expect(names).not.toContain("dynamicClass");
    expect(names).not.toContain("group");
    expect(names).not.toContain("dark");
    expect(names).not.toContain("admin-dark");
    expect(names).not.toContain("sr-only");
    expect(names).not.toContain("peer");
  });

  it("tests 6 core requirements in temp directory fixture", async () => {
    // 1. Setup CSS fixture
    const distAssets = path.join(tempDir, "dist", "public", "assets");
    fs.mkdirSync(distAssets, { recursive: true });
    fs.writeFileSync(
      path.join(distAssets, "main.css"),
      `.defined-class { color: red; }\n.hover\\:bg-x { display: flex; }\n.w-\\[24px\\] { width: 24px; }\n`,
      "utf8"
    );

    // 2. Setup 2 TSX files
    const srcDir = path.join(tempDir, "client", "src");
    fs.mkdirSync(srcDir, { recursive: true });

    // TSX 1: Defined classes + Tailwind escapes + dynamic classes
    fs.writeFileSync(
      path.join(srcDir, "Comp1.tsx"),
      `export function Comp1({ dyn }: any) { return <div className="defined-class hover:bg-x w-[24px]" className2={\`defined-class \${dyn} foo-\${dyn}\`} />; }`,
      "utf8"
    );

    // TSX 2: Undefined classes
    fs.writeFileSync(
      path.join(srcDir, "Comp2.tsx"),
      `export function Comp2() { return <div className="undefined-class-one undefined-class-two"><span className="defined-class" /></div>; }`,
      "utf8"
    );

    const baselinePath = path.join(tempDir, "baseline.json");

    // ① 정의된 클래스 통과 + ② 정의 안 된 클래스 위반 + ③ Tailwind 이스케이프 + ④ 동적 건너뜀
    const initialCheck = await runCheckCssClasses(tempDir, { baselinePath });
    expect(initialCheck.pass).toBe(false);
    expect(initialCheck.newViolations?.length).toBe(2);
    const violatedNames = initialCheck.newViolations?.map((v) => v.className) || [];
    expect(violatedNames).toContain("undefined-class-one");
    expect(violatedNames).toContain("undefined-class-two");
    expect(violatedNames).not.toContain("defined-class");
    expect(violatedNames).not.toContain("hover:bg-x");
    expect(violatedNames).not.toContain("w-[24px]");

    // ⑤ 기준선에 있는 위반은 통과, 새 위반은 실패
    fs.writeFileSync(baselinePath, JSON.stringify(["client/src/Comp2.tsx:undefined-class-one"]), "utf8");
    const partialBaselineCheck = await runCheckCssClasses(tempDir, { baselinePath });
    expect(partialBaselineCheck.pass).toBe(false);
    expect(partialBaselineCheck.newViolations?.length).toBe(1);
    expect(partialBaselineCheck.newViolations?.[0].className).toBe("undefined-class-two");

    // Full baseline update -> PASS
    await runCheckCssClasses(tempDir, { baselinePath, updateBaseline: true });
    const fullBaselineCheck = await runCheckCssClasses(tempDir, { baselinePath });
    expect(fullBaselineCheck.pass).toBe(true);

    // ⑥ 빌드 CSS 없음 -> 실패
    const noCssDir = path.join(tempDir, "empty-project");
    fs.mkdirSync(noCssDir, { recursive: true });
    const noCssCheck = await runCheckCssClasses(noCssDir, { baselinePath });
    expect(noCssCheck.pass).toBe(false);
    expect(noCssCheck.error).toContain("빌드 CSS 가 없습니다");
  });

  it("verifies gate passes on real repo, and breaks/fails when an undeclared class is added", async () => {
    // Real repo baseline check passes
    const realCheck = await runCheckCssClasses(rootDir);
    expect(realCheck.pass).toBe(true);

    // Break it by creating a temporary TSX file with an unstyled class
    const tempFixturePath = path.join(rootDir, "client", "src", "_test_break_fixture_qah2.tsx");
    try {
      fs.writeFileSync(
        tempFixturePath,
        `export function BreakFixture() { return <div className="totally-non-existent-class-12345" />; }\n`,
        "utf8"
      );
      const breakCheck = await runCheckCssClasses(rootDir);
      expect(breakCheck.pass).toBe(false);
      expect(breakCheck.error).toContain("totally-non-existent-class-12345");
    } finally {
      if (fs.existsSync(tempFixturePath)) {
        fs.unlinkSync(tempFixturePath);
      }
    }

    // Verify it passes again after cleanup
    const cleanCheck = await runCheckCssClasses(rootDir);
    expect(cleanCheck.pass).toBe(true);
  }, 30000);
});
