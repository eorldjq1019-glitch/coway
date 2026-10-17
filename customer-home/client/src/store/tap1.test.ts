import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const INDEX_CSS_PATH = path.resolve(__dirname, "../index.css");

describe("TAP1: index.css 전역 요소 규칙 레이어 검증", () => {
  const css = fs.readFileSync(INDEX_CSS_PATH, "utf8");

  it("button:not(.all-products-wishlist-toggle) 및 table 규칙이 @layer base 안에 정의되어야 한다", () => {
    const layerBaseRegex = /@layer\s+base\s*\{([\s\S]*?)\n\}/g;
    const baseBlocks: string[] = [];
    let match: RegExpExecArray | null;
    while ((match = layerBaseRegex.exec(css)) !== null) {
      baseBlocks.push(match[1]);
    }

    const combinedBase = baseBlocks.join("\n");
    expect(combinedBase).toContain("button:not(.all-products-wishlist-toggle)");
    expect(combinedBase).toContain("table");
  });

  it("레이어 밖에는 button:not(.all-products-wishlist-toggle) 및 table 전역 규칙이 없어야 한다", () => {
    const unlayeredCss = css.replace(/@layer\s+base\s*\{[\s\S]*?\n\}/g, "");

    expect(unlayeredCss).not.toContain("button:not(.all-products-wishlist-toggle)");
    expect(unlayeredCss).not.toMatch(/(?:^|[\s;}])table\s*\{/);
  });

  it("레이어 밖에 button, input, select, table, a 요소 선택자로 시작하는 전역 규칙이 없어야 한다", () => {
    const unlayeredCss = css.replace(/@layer\s+base\s*\{[\s\S]*?\n\}/g, "");
    const cleanCss = unlayeredCss.replace(/\/\*[\s\S]*?\*\//g, "");

    // 규칙의 셀렉터 목록 파싱 (중첩 @media 등 감안)
    // 전역 요소 선택자: 셀렉터 목록의 첫 토큰이 button, input, select, table, a 로 시작하는지 (클래스/ID/속성/하위선택자 접두사 없이)
    // 예: "button {" 또는 "button:not(...) {" 또는 "button, input, select {" 또는 "@media (...) { button {"
    // 반면 ".time-slot-grid button {" 은 클래스 하위이므로 전역 요소 선택자가 아님.
    const ruleBlocks = cleanCss.split("{");
    const forbiddenElementRuleRegex = /(?:^|[\s;,])(button|input|select|table|a)(?:[:,\s]|$)/;

    const forbiddenMatches: string[] = [];

    // block의 앞부분(selector) 검사
    for (let i = 0; i < ruleBlocks.length - 1; i++) {
      const part = ruleBlocks[i];
      // 마지막 세미콜론이나 중괄호 이후가 현재 셀렉터
      const lastDelim = Math.max(part.lastIndexOf(";"), part.lastIndexOf("}"));
      const selectorText = (lastDelim >= 0 ? part.slice(lastDelim + 1) : part).trim();

      // @media, @keyframes, @layer 등 at-rule 은 제외
      if (selectorText.startsWith("@")) {
        continue;
      }

      // 쉼표로 분리된 개별 선택자들 확인
      const selectors = selectorText.split(",").map((s) => s.trim());
      for (const sel of selectors) {
        // 셀렉터가 button, input, select, table, a 로 시작하는지 확인 (예: button, button:hover, table, a)
        // 단, .class button 이나 #id a 등은 시작이 . 나 # 이므로 아님
        if (/^(button|input|select|table|a)(?:[:\s\[]|$)/.test(sel)) {
          forbiddenMatches.push(sel);
        }
      }
    }

    expect(forbiddenMatches, `레이어 밖 전역 요소 규칙 발견: ${forbiddenMatches.join(", ")}`).toEqual([]);
  });
});
