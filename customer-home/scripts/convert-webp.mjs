import fs from "fs";
import path from "path";

try {
  const sharp = (await import("sharp")).default;
  const assetsDir = path.resolve(import.meta.dirname, "../client/public/assets");
  if (fs.existsSync(assetsDir)) {
    const files = fs.readdirSync(assetsDir).filter((f) => f.startsWith("scene_") && f.endsWith(".jpg"));
    for (const file of files) {
      const jpgPath = path.join(assetsDir, file);
      const webpPath = path.join(assetsDir, file.replace(/\.jpg$/, ".webp"));
      await sharp(jpgPath).webp({ quality: 82 }).toFile(webpPath);
      console.log(`Converted ${file} -> .webp`);
    }
  }
} catch {
  console.log(`[convert-webp] sharp not installed, skipping WebP image conversion as per PLAN.md specification.`);
}
