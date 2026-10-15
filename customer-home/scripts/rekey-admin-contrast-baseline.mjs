import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const LIGHT_COLOR_MAP = {
  "#f6f7f5": "#f6f6f6",
  "#1c2a22": "#111111",
  "#5b6b60": "#5f5f5f",
  "#047857": "#111111",
  "#10b981": "#111111",
  "#071f18": "#ffffff",
  "#e3e6e2": "#e5e5e5",
};

export const DARK_COLOR_MAP = {
  "#0b0d0c": "#0b0b0b",
  "#171a19": "#171717",
  "#eceeed": "#f0f0f0",
  "#a6adaa": "#a6a6a6",
  "#6ee7b7": "#f5f5f5",
  "#10b981": "#f5f5f5",
};

export function rekeyId(id) {
  if (typeof id !== "string") return null;
  const match = id.match(/^(.*)::(light|dark|green)::(.*)$/);
  if (!match) return id;

  const prefix = match[1];
  const theme = match[2];
  const colorPart = match[3];

  if (theme === "green") {
    return null;
  }

  const map = theme === "light" ? LIGHT_COLOR_MAP : DARK_COLOR_MAP;
  const newColorPart = colorPart.replace(/#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g, (hex) => {
    return map[hex.toLowerCase()] || hex;
  });

  return `${prefix}::${theme}::${newColorPart}`;
}

export function dedupeList(list) {
  const result = [];
  const seen = new Set();
  for (const item of list) {
    const rekeyed = rekeyId(item);
    if (rekeyed && !seen.has(rekeyed)) {
      seen.add(rekeyed);
      result.push(rekeyed);
    }
  }
  return result;
}

export function rekeyBaseline(baselineData) {
  const violationsBefore = baselineData.violations ? baselineData.violations.length : 0;
  const deferredBefore = baselineData.deferred ? baselineData.deferred.length : 0;

  const newViolations = dedupeList(baselineData.violations || []);
  const newDeferred = dedupeList(baselineData.deferred || []);

  return {
    updated: {
      ...baselineData,
      generatedAt: new Date().toISOString(),
      violations: newViolations,
      deferred: newDeferred,
    },
    counts: {
      violationsBefore,
      violationsAfter: newViolations.length,
      deferredBefore,
      deferredAfter: newDeferred.length,
    },
  };
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const baselinePath = path.resolve(__dirname, "admin-contrast-baseline.json");
  const raw = fs.readFileSync(baselinePath, "utf-8");
  const parsed = JSON.parse(raw);

  const { updated, counts } = rekeyBaseline(parsed);

  fs.writeFileSync(baselinePath, JSON.stringify(updated, null, 2) + "\n", "utf-8");

  console.log(`[rekey-admin-contrast-baseline] 완료:`);
  console.log(`  violations: ${counts.violationsBefore} -> ${counts.violationsAfter}`);
  console.log(`  deferred: ${counts.deferredBefore} -> ${counts.deferredAfter}`);
}
