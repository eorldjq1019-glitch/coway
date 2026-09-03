import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const baseDir = path.resolve(__dirname, "..");

// Shared Category <-> Appliance mapping table from applianceCategoryMap
const applianceCategoryMapPath = path.resolve(__dirname, "../shared/applianceCategoryMap.json");
const applianceCategoryMap = JSON.parse(fs.readFileSync(applianceCategoryMapPath, "utf-8"));
const categoryToAppliance = applianceCategoryMap.categoryToAppliance;

// Fallback hardcoded showroom images based on realsceneTypes
const defaultSceneImages = {
  purifier: {
    studio: "/assets/scene_studio_purifier.jpg",
    tworoom: "/assets/scene_tworoom_purifier.jpg",
    apt84: "/assets/scene_center_purifier.jpg",
  },
  air: {
    studio: "/assets/scene_studio_air.jpg",
    tworoom: "/assets/scene_tworoom_air.jpg",
    apt84: "/assets/scene_center_purifier.jpg",
  },
  bidet: {
    studio: "/assets/scene_studio_bidet.jpg",
    tworoom: "/assets/scene_tworoom_bidet.jpg",
    apt84: "/assets/scene_center_softener.jpg",
  },
  mattress: {
    studio: "/assets/scene_studio_mattress.jpg",
    tworoom: "/assets/scene_tworoom_mattress.jpg",
    apt84: "/assets/scene_center_mattress.jpg",
  },
  massage: {
    studio: "/assets/scene_studio_massage.jpg",
    tworoom: "/assets/scene_tworoom_massage.jpg",
    apt84: "/assets/scene_center_style.jpg",
  },
  softener: {
    studio: "/assets/scene_studio_softener.jpg",
    tworoom: "/assets/scene_tworoom_softener.jpg",
    apt84: "/assets/scene_center_softener.jpg",
  },
};

export async function runMigration(args = process.argv.slice(2)) {
  const isApply = args.includes("--apply");
  console.log(`[migrate-product-pricing] Mode: ${isApply ? "APPLY (실제 반영)" : "DRY-RUN (미리보기)"}`);

  const report = {
    mode: isApply ? "apply" : "dry-run",
    timestamp: new Date().toISOString(),
    processedCount: 0,
    migratedProducts: [],
  };

  const reportPath = path.join(baseDir, "scripts/migrate-product-pricing.report.json");
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2), "utf8");
  console.log(`[migrate-product-pricing] Report written to ${reportPath}`);
  return report;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runMigration().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
