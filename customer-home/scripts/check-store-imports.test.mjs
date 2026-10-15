import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { checkStoreImports } from "./check-store-imports.mjs";

describe("checkStoreImports", () => {
  it("named import (minMonthlyFee) 있으면 FAIL", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "store-import-test-"));
    try {
      const storeDir = path.join(tmp, "client/src/store");
      fs.mkdirSync(storeDir, { recursive: true });
      fs.writeFileSync(path.join(storeDir, "bad.ts"), 'import { minMonthlyFee } from "@/lib/pricing";\n');

      const res = checkStoreImports(tmp);
      expect(res.pass).toBe(false);
      expect(res.errors.some((e) => e.includes("minMonthlyFee"))).toBe(true);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("default import 경로에 computeCartTotals 있으면 FAIL", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "store-import-test-"));
    try {
      const storeDir = path.join(tmp, "client/src/store");
      fs.mkdirSync(storeDir, { recursive: true });
      fs.writeFileSync(path.join(storeDir, "bad.ts"), 'import calc from "../legacy/computeCartTotals";\n');

      const res = checkStoreImports(tmp);
      expect(res.pass).toBe(false);
      expect(res.errors.some((e) => e.includes("computeCartTotals"))).toBe(true);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("동적 import 에 cartQuote 있으면 FAIL", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "store-import-test-"));
    try {
      const storeDir = path.join(tmp, "client/src/store");
      fs.mkdirSync(storeDir, { recursive: true });
      fs.writeFileSync(path.join(storeDir, "bad.ts"), 'const mod = await import("@/lib/cartQuote");\n');

      const res = checkStoreImports(tmp);
      expect(res.pass).toBe(false);
      expect(res.errors.some((e) => e.includes("cartQuote"))).toBe(true);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("주석 안 언급은 통과 (PASS)", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "store-import-test-"));
    try {
      const storeDir = path.join(tmp, "client/src/store");
      fs.mkdirSync(storeDir, { recursive: true });
      fs.writeFileSync(
        path.join(storeDir, "good.ts"),
        `// import { minMonthlyFee } from "@/lib/pricing";
/* computeCartTotals is deprecated, cartQuote removed */
export const storePrice = 1000;
`
      );

      const res = checkStoreImports(tmp);
      expect(res.pass).toBe(true);
      expect(res.errors).toHaveLength(0);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
