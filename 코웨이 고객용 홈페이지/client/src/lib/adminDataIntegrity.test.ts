import { describe, expect, it } from "vitest";
import { serializeCatalogRows, validateCatalogRows } from "./adminDataIntegrity";

describe("admin data integrity", () => {
  it("rejects missing and duplicate catalog rows", () => {
    const result = validateCatalogRows([{ id: "p1", name: "정수기" }, { id: "p1", name: "" }]);
    expect(result.valid).toBe(false);
    expect(result.errors).toHaveLength(2);
  });
  it("serializes values safely for CSV export", () => {
    expect(serializeCatalogRows([{ id: "p1", name: "A, B", tags: ["clean"] }])).toContain('"A, B"');
  });
});
