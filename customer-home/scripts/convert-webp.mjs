import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import sharp from "sharp";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const assetsDir = path.resolve(__dirname, "../client/public/assets");

async function convertSceneImagesToWebp() {
  if (!fs.existsSync(assetsDir)) {
    console.error(`Assets directory not found: ${assetsDir}`);
    process.exit(1);
  }

  const files = fs.readdirSync(assetsDir);
  const jpgScenes = files.filter(
    (f) => f.startsWith("scene_") && (f.endsWith(".jpg") || f.endsWith(".jpeg"))
  );

  console.log(`Found ${jpgScenes.length} scene jpg images to convert...`);

  let convertedCount = 0;
  for (const file of jpgScenes) {
    const inputPath = path.join(assetsDir, file);
    const baseName = file.replace(/\.(jpg|jpeg)$/i, "");
    const outputPath = path.join(assetsDir, `${baseName}.webp`);

    try {
      await sharp(inputPath)
        .webp({ quality: 85, effort: 4 })
        .toFile(outputPath);
      convertedCount++;
      console.log(`  Converted: ${file} -> ${baseName}.webp`);
    } catch (err) {
      console.error(`  Failed to convert ${file}:`, err);
    }
  }

  console.log(`Successfully converted ${convertedCount}/${jpgScenes.length} scene images to WebP.`);
}

convertSceneImagesToWebp();
