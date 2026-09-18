import { describe, it, expect } from "vitest";
import { selectTargets, resolveMode, TARGET_COLLECTIONS } from "./prod-cleanup.mjs";

describe("prod-cleanup pure helper functions", () => {
  it("excludes documents whose field value does not start with prefix", () => {
    const docs = [
      { id: "doc-1", data: { name: "QA_20260919_alpha" } },
      { id: "doc-2", data: { name: "PROD_20260919_beta" } },
      { id: "doc-3", data: { name: "regular_product_name" } },
    ];
    const results = selectTargets(docs, "QA_");
    expect(results).toHaveLength(1);
    expect(results[0].id).toBe("doc-1");
  });

  it("excludes documents missing the target field", () => {
    const docs = [
      { id: "doc-valid", data: { name: "QA_target" } },
      { id: "doc-empty-data", data: {} },
      { id: "doc-other-field", data: { description: "QA_target" } },
      { id: "doc-null-field", data: { name: null } },
      { id: "doc-undefined-field", data: { name: undefined } },
    ];
    const results = selectTargets(docs, "QA_");
    expect(results).toHaveLength(1);
    expect(results[0].id).toBe("doc-valid");
  });

  it("resolves mode to 'list' when confirm is not provided or false", () => {
    expect(resolveMode({ prefix: "QA_x" })).toBe("list");
    expect(resolveMode({ prefix: "QA_x", confirm: false })).toBe("list");
  });

  it("resolves mode to 'delete' when confirm is true", () => {
    expect(resolveMode({ prefix: "QA_x", confirm: true })).toBe("delete");
  });

  it("throws an error when prefix is missing or empty", () => {
    expect(() => resolveMode({})).toThrow("Missing required prefix");
    expect(() => resolveMode({ prefix: "" })).toThrow("Missing required prefix");
    expect(() => resolveMode({ prefix: "   " })).toThrow("Missing required prefix");
    expect(() => resolveMode(null)).toThrow("Missing required prefix");
  });
});
