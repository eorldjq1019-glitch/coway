import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

const ENTRIES = ["main.tsx", "admin-main.tsx"];

describe("DEVKEY1 진입점 배선", () => {
  for (const name of ENTRIES) {
    it(`${name} 이 installDevtoolsKeyBlock(document) 를 부른다`, () => {
      const src = fs.readFileSync(path.resolve(__dirname, "..", name), "utf-8");
      expect(src, `${name} import 없음`).toContain('import { installDevtoolsKeyBlock } from "./lib/blockDevtoolsKeys";');
      expect(src, `${name} 호출 없음`).toContain("installDevtoolsKeyBlock(document);");
    });
  }
});
