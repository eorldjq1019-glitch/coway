import sharp from "sharp";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const assetsDir = path.resolve(__dirname, "../client/public/assets");

import { SCENE_CROPS } from "../shared/sceneCrops.ts";

const SCENE_KEYS = ["studio", "tworoom", "84a"];

export async function cropSceneCenter() {
  console.log("📸 [crop-scene-center] Starting scene image cropping with sharp...");

  for (const key of SCENE_KEYS) {
    const crop = SCENE_CROPS[key];
    if (!crop) {
      console.warn(`[crop-scene-center] No crop definition for: ${key}`);
      continue;
    }

    const inputPath = path.join(assetsDir, `plan_${key}.jpg`);
    const outJpgPath = path.join(assetsDir, `plan_${key}_center.jpg`);
    const outWebpPath = path.join(assetsDir, `plan_${key}_center.webp`);

    console.log(`Cropping ${key} with box:`, crop);

    // Save JPG with quality 82
    await sharp(inputPath)
      .extract({
        left: crop.left,
        top: crop.top,
        width: crop.width,
        height: crop.height,
      })
      .jpeg({ quality: 82 })
      .toFile(outJpgPath);

    // Save WebP with quality 82
    await sharp(inputPath)
      .extract({
        left: crop.left,
        top: crop.top,
        width: crop.width,
        height: crop.height,
      })
      .webp({ quality: 82 })
      .toFile(outWebpPath);

    console.log(`✅ Generated: plan_${key}_center.jpg & .webp`);
  }

  console.log("🎉 [crop-scene-center] Cropping completed successfully.");
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  cropSceneCenter().catch((err) => {
    console.error("❌ [crop-scene-center] Failed:", err);
    process.exit(1);
  });
}
