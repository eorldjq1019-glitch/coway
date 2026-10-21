import fs from "node:fs";
import path from "node:path";

export function getPlan({ baseDir = process.cwd(), policy, expected } = {}) {
  let pol = policy;
  if (!pol) {
    const policyPath = path.join(baseDir, "scripts/db/ds-policy.json");
    pol = JSON.parse(fs.readFileSync(policyPath, "utf8"));
  }

  let exp = expected;
  if (!exp) {
    const expPath = path.join(baseDir, "scripts/db/collections.expected.json");
    exp = JSON.parse(fs.readFileSync(expPath, "utf8"));
  }

  const allKeys = [...exp.proper, ...exp.simple];

  return allKeys.map((key) => {
    const isGroup = key.includes("(하위)");
    const collectionName = key.replace("(하위)", "");
    const item = pol[key] || {};
    return {
      key,
      collectionName,
      isGroup,
      grade: item.grade || "B",
      copy: item.copy || "full",
      excludeFields: item.excludeFields || [],
      tsField: item.tsField ?? null,
      tsType: item.tsType ?? null,
      note: item.note || "",
    };
  });
}
