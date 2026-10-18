import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it, expect } from "vitest";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const goldenPath = path.join(__dirname, "golden.json");

describe("SU3: Firestore Emulator Golden Recording Validation", () => {
  it("golden.json exists and is valid JSON", () => {
    expect(fs.existsSync(goldenPath)).toBe(true);
    const raw = fs.readFileSync(goldenPath, "utf8");
    const parsed = JSON.parse(raw);
    expect(parsed).toHaveProperty("recordedAt");
    expect(parsed).toHaveProperty("firebaseToolsVersion");
    expect(Array.isArray(parsed.scenarios)).toBe(true);
  });

  it("contains at least 25 scenarios", () => {
    const data = JSON.parse(fs.readFileSync(goldenPath, "utf8"));
    expect(data.scenarios.length).toBeGreaterThanOrEqual(25);
  });

  it("every scenario has name, input, and result", () => {
    const data = JSON.parse(fs.readFileSync(goldenPath, "utf8"));
    for (const s of data.scenarios) {
      expect(typeof s.name).toBe("string");
      expect(s.name.length).toBeGreaterThan(0);
      expect("input" in s).toBe(true);
      expect("result" in s).toBe(true);
    }
  });

  const requiredNames = [
    "where_eq",
    "where_in_3",
    "where_range_inequality",
    "where_not_equal_null",
    "orderby_asc",
    "orderby_desc",
    "orderby_default_doc_id",
    "orderby_inequality_combo",
    "limit_query",
    "select_fields",
    "set_merge_nested",
    "set_overwrite",
    "update_dot_path",
    "update_nonexistent_doc_error",
    "delete_then_get",
    "add_auto_id_format",
    "batch_multiple_writes",
    "subcollection_path",
    "data_types_roundtrip",
    "timestamp_roundtrip",
    "max_safe_integer",
    "where_in_31_error",
    "batch_501_error",
    "nonexistent_doc_get",
    "query_snapshot_properties",
  ];

  it.each(requiredNames)("contains required scenario: %s", (name) => {
    const data = JSON.parse(fs.readFileSync(goldenPath, "utf8"));
    const found = data.scenarios.find((s) => s.name === name);
    expect(found, `Scenario '${name}' not found in golden.json`).toBeDefined();
  });

  it("verifies key behavioral properties in recorded results", () => {
    const data = JSON.parse(fs.readFileSync(goldenPath, "utf8"));
    const map = new Map(data.scenarios.map((s) => [s.name, s.result]));

    expect(map.get("where_eq")?.size).toBe(2);
    expect(map.get("where_in_3")?.size).toBe(3);
    expect(map.get("where_not_equal_null")?.size).toBe(1);

    const defaultOrderDocs = map.get("orderby_default_doc_id")?.docs;
    expect(defaultOrderDocs?.map((d) => d.id)).toEqual(["a_doc", "m_doc", "z_doc"]);

    const updateErr = map.get("update_nonexistent_doc_error")?.error;
    expect(updateErr?.code).toBe(5);

    const setMergeNestedData = map.get("set_merge_nested")?.data;
    expect(setMergeNestedData?.profile?.name).toBe("Kim");
    expect(setMergeNestedData?.profile?.meta?.established).toBe(1989);
    expect(setMergeNestedData?.profile?.meta?.city).toBe("Guro");
    expect(setMergeNestedData?.profile?.lead).toBe("Lee");
    expect(setMergeNestedData?.count).toBe(10);
    expect(setMergeNestedData?.status).toBe("active");

    expect(map.get("delete_then_get")?.exists).toBe(false);

    const addRes = map.get("add_auto_id_format");
    expect(addRes?.idLength).toBe(20);
    expect(addRes?.isAlphanumeric).toBe(true);

    const tsRes = map.get("timestamp_roundtrip")?.data?.eventAt;
    expect(tsRes?.seconds).toBe(1700000000);
    expect(tsRes?.nanoseconds).toBe(123000000);

    const safeInt = map.get("max_safe_integer")?.data;
    expect(safeInt?.maxSafe).toBe(Number.MAX_SAFE_INTEGER);
    expect(safeInt?.minSafe).toBe(Number.MIN_SAFE_INTEGER);

    expect(map.get("where_in_31_error")?.error).toBeDefined();
    const batch501 = map.get("batch_501_error");
    expect(batch501).toBeDefined();
    expect(Boolean(batch501?.error || batch501?.count === 501)).toBe(true);
    expect(map.get("nonexistent_doc_get")?.exists).toBe(false);
  });
});
