import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const EXPECTED_COMMENT =
  "// DS 복사본 쌍: customer-home/server/ds ↔ partners-recruiting/server/ds — 바이트 동일 유지(partners copyParity.test.ts)";

const PAIRS = [
  "protocol.ts",
  "control.ts",
  "fsGuard.ts",
  "boot.ts",
  "inboxTypes.ts",
  "inboxAllow.ts",
  "inboxPg.ts",
  "inboxFs.ts",
  "inboxSubmit.ts",
];

describe("partners-recruiting ↔ customer-home copyParity", () => {
  for (const file of PAIRS) {
    it(`verifies exact byte parity and first-line comment for ${file}`, () => {
      const partnersPath = path.join(__dirname, file);
      const customerPath = path.resolve(__dirname, "../../../customer-home/server/ds", file);

      expect(fs.existsSync(partnersPath), `Missing in partners: ${partnersPath}`).toBe(true);
      expect(fs.existsSync(customerPath), `Missing in customer-home: ${customerPath}`).toBe(true);

      const partnersContent = fs.readFileSync(partnersPath, "utf-8");
      const customerContent = fs.readFileSync(customerPath, "utf-8");

      const partnersFirstLine = partnersContent.split("\n")[0].trim();
      expect(partnersFirstLine).toBe(EXPECTED_COMMENT);

      expect(partnersContent, `Parity mismatch for ${file}`).toBe(customerContent);
    });
  }
});
