#!/usr/bin/env node
import { register } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const loaderCode = `
export async function resolve(specifier, context, nextResolve) {
  try { return await nextResolve(specifier, context); }
  catch (err) {
    if (specifier.endsWith(".js")) {
      try { return await nextResolve(specifier.slice(0, -3) + ".ts", context); } catch {}
    }
    throw err;
  }
}
`;
register(`data:text/javascript;base64,${Buffer.from(loaderCode).toString("base64")}`, import.meta.url);

const { seedCatalogFromManifest } = await import("../server/db/catalogSeedFromManifest.ts");

const args = process.argv.slice(2);
const isApply = args.includes("--apply");
const projectIdx = args.indexOf("--project");
const project = projectIdx >= 0 ? args[projectIdx + 1] : "coway-2026";

console.log(`[seed-catalog-from-manifest] Running in ${isApply ? "APPLY" : "DRY-RUN"} mode (project: ${project})...`);

const result = await seedCatalogFromManifest({ dryRun: !isApply, project });

console.log(`[seed-catalog-from-manifest] Summary:`);
console.log(`  Total products in manifest: ${result.newCount + result.updatedCount + result.skippedCount}`);
console.log(`  New products: ${result.newCount}`);
console.log(`  Updated existing products: ${result.updatedCount}`);
console.log(`  Skipped (unchanged) products: ${result.skippedCount}`);
console.log(`  Total variants processed (_bg excluded): ${result.totalVariants}`);

if (isApply) {
  console.log(`[seed-catalog-from-manifest] Successfully applied catalog updates to project ${project}.`);
} else {
  console.log(`[seed-catalog-from-manifest] Dry-run completed. No changes written to Firestore.`);
}
