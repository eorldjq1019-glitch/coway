import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

export async function runDsGates(baseDir, gatesDirOverride) {
  const gatesDir = gatesDirOverride || path.join(baseDir, "scripts/harness/ds");

  if (!fs.existsSync(gatesDir)) {
    return [
      {
        name: "ds-gates loader",
        pass: false,
        error: `Directory not found: ${gatesDir}`,
      },
    ];
  }

  const files = fs
    .readdirSync(gatesDir)
    .filter((f) => f.endsWith(".gate.mjs"))
    .sort();

  const results = [];
  const seenNames = new Set();

  for (const file of files) {
    const fullPath = path.join(gatesDir, file);
    try {
      const fileUrl = pathToFileURL(fullPath).href;
      const mod = await import(fileUrl);
      const gateName = mod.name;

      if (!gateName || typeof gateName !== "string") {
        results.push({
          name: `ds-gate (${file})`,
          pass: false,
          error: `[${file}] export const name is missing or not a string`,
        });
        continue;
      }

      if (seenNames.has(gateName)) {
        results.push({
          name: `ds-gate (${file})`,
          pass: false,
          error: `[${file}] Duplicate gate name: "${gateName}"`,
        });
        continue;
      }
      seenNames.add(gateName);

      if (typeof mod.run !== "function") {
        results.push({
          name: gateName,
          pass: false,
          error: `[${file}] export async function run is missing or not a function`,
        });
        continue;
      }

      const res = await mod.run(baseDir);
      results.push({
        name: gateName,
        pass: Boolean(res?.pass),
        error: res?.error,
      });
    } catch (err) {
      results.push({
        name: `ds-gate (${file})`,
        pass: false,
        error: `[${file}] Import error: ${err.message}`,
      });
    }
  }

  return results;
}
