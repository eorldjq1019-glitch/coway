import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const SHARED_COPY_PAIRS = [
  "consultationCore.ts",
  "tokenHash.ts",
  "phoneHash.ts",
  "stripUndefined.ts",
  "phoneNormalize.ts",
];

describe("partners-recruiting ↔ customer-home shared copy parity", () => {
  for (const file of SHARED_COPY_PAIRS) {
    it(`verifies byte parity for ${file}`, () => {
      const partnersPath = path.join(__dirname, file);
      const customerPath = path.resolve(__dirname, "../../customer-home/shared", file);

      expect(fs.existsSync(partnersPath), `Missing in partners: ${file}`).toBe(true);
      expect(fs.existsSync(customerPath), `Missing in customer-home: ${file}`).toBe(true);

      const contentPartners = fs.readFileSync(partnersPath, "binary").replace(/\r\n/g, "\n");
      const contentCustomer = fs.readFileSync(customerPath, "binary").replace(/\r\n/g, "\n");

      expect(contentPartners === contentCustomer, `Byte parity mismatch for ${file}`).toBe(true);
    });
  }
});
