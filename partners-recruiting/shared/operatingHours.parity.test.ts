import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

describe("operatingHours byte parity between customer-home and partners-recruiting", () => {
  it("verifies byte parity for operatingHours.ts (after \\r\\n -> \\n normalization)", () => {
    const partnersPath = path.join(__dirname, "operatingHours.ts");
    const customerPath = path.resolve(__dirname, "../../customer-home/shared/operatingHours.ts");

    expect(fs.existsSync(partnersPath), "operatingHours.ts must exist in partners-recruiting").toBe(true);
    expect(fs.existsSync(customerPath), "operatingHours.ts must exist in customer-home").toBe(true);

    const partnersContent = fs.readFileSync(partnersPath, "utf-8").replace(/\r\n/g, "\n");
    const customerContent = fs.readFileSync(customerPath, "utf-8").replace(/\r\n/g, "\n");

    expect(partnersContent).toBe(customerContent);
  });
});
