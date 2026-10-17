import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import postcss, { type Container, type Node } from "postcss";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const INDEX_CSS_PATH = path.resolve(__dirname, "../index.css");

/**
 * 특정 AST 노드가 @layer 안에 속해 있는지 판별 (부모 체인 탐색)
 */
function isInsideLayer(node: Node): boolean {
  let parent: Container | undefined = node.parent;
  while (parent) {
    if (parent.type === "atrule" && (parent as { name?: string }).name === "layer") {
      return true;
    }
    parent = parent.parent;
  }
  return false;
}

/**
 * @keyframes / @-webkit-keyframes 내부인지 판별 (0%, 100%, from, to 등)
 */
function isInsideKeyframes(node: Node): boolean {
  let parent: Container | undefined = node.parent;
  while (parent) {
    if (
      parent.type === "atrule" &&
      ((parent as { name?: string }).name === "keyframes" ||
        (parent as { name?: string }).name === "-webkit-keyframes")
    ) {
      return true;
    }
    parent = parent.parent;
  }
  return false;
}

const FORBIDDEN_ELEMENT_PATTERN =
  /^(button|input|select|textarea|table|a|img)(?:[:\s\[,>]|$)/i;

/**
 * CSS 문자열을 파싱하여 @layer 밖에서 금지된 요소 선택자로 시작하는 규칙 위반 목록을 수집
 */
function findUnlayeredElementViolations(cssString: string): string[] {
  const root = postcss.parse(cssString);
  const violations: string[] = [];

  root.walkRules((rule) => {
    if (isInsideLayer(rule) || isInsideKeyframes(rule)) {
      return;
    }

    const selectors = rule.selector.split(",").map((s) => s.trim());
    for (const sel of selectors) {
      if (FORBIDDEN_ELEMENT_PATTERN.test(sel)) {
        violations.push(sel);
      }
    }
  });

  return violations;
}

describe("TAP1 / TAP1B: index.css 전역 요소 규칙 레이어 파싱 검증", () => {
  const css = fs.readFileSync(INDEX_CSS_PATH, "utf8");

  it("button:not(.all-products-wishlist-toggle) 및 table 규칙이 @layer base 안에 정의되어야 한다", () => {
    const root = postcss.parse(css);
    const baseRuleSelectors: string[] = [];

    root.walkRules((rule) => {
      if (isInsideLayer(rule)) {
        baseRuleSelectors.push(rule.selector);
      }
    });

    const joinedSelectors = baseRuleSelectors.join("\n");
    expect(joinedSelectors).toContain("button:not(.all-products-wishlist-toggle)");
    expect(joinedSelectors).toContain("table");
  });

  it("깨뜨려서 확인: 3가지 가짜 CSS 케이스 자가 시험 검증", () => {
    // ① @layer base { .x{} } 뒤 레이어 밖 button{min-height:40px} → 위반 1
    const fake1 = "@layer base { .x{} }\nbutton{min-height:40px}";
    const fake1Violations = findUnlayeredElementViolations(fake1);
    expect(fake1Violations).toEqual(["button"]);

    // ② 한 줄 @layer base;(선언문) 뒤 레이어 밖 table{} → 위반 1
    const fake2 = "@layer base;\ntable{}";
    const fake2Violations = findUnlayeredElementViolations(fake2);
    expect(fake2Violations).toEqual(["table"]);

    // ③ @layer base { @media (max-width:640px) { button{} } } → 위반 0
    const fake3 = "@layer base { @media (max-width:640px) { button{} } }";
    const fake3Violations = findUnlayeredElementViolations(fake3);
    expect(fake3Violations).toEqual([]);
  });

  it("실제 index.css: 레이어 밖에 금지된 요소 선택자(button, input, select, textarea, table, a, img) 전역 규칙이 없어야 한다", () => {
    const violations = findUnlayeredElementViolations(css);
    expect(
      violations,
      `레이어 밖 전역 요소 규칙 발견: ${violations.join(", ")}`
    ).toEqual([]);
  });
});
