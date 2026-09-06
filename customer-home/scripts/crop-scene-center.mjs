import sharp from "sharp";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const assetsDir = path.resolve(__dirname, "../client/public/assets");

/**
 * 중앙 세대 외벽 바운딩 박스 (외벽 기준 측정치)
 */
export const SCENE_OUTER_WALL_BBOX = {
  studio: { left: 278, top: 12, width: 1378, height: 988 },
  tworoom: { left: 140, top: 24, width: 1640, height: 952 },
  "84a": { left: 60, top: 32, width: 1800, height: 960 },
};

/**
 * 외벽 바운딩 박스 바깥 4% 여백을 포함한 최종 크롭 박스 (0~1920, 0~1071 클램핑)
 */
export const SCENE_CROPS = {
  studio: { left: 223, top: 0, width: 1488, height: 1068 },
  tworoom: { left: 74, top: 0, width: 1772, height: 1028 },
  "84a": { left: 0, top: 0, width: 1920, height: 1036 },
};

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
