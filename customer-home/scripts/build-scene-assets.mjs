import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const assetsDir = path.resolve(__dirname, "../client/public/assets");
const outFile = path.resolve(__dirname, "../shared/sceneAssets.generated.json");

export function buildSceneAssets() {
  const emptyAssets = [];
  const assetsMap = {};

  if (fs.existsSync(assetsDir)) {
    const files = fs.readdirSync(assetsDir);
    for (const file of files) {
      if (/_empty\.(jpg|jpeg|webp|png)$/i.test(file)) {
        emptyAssets.push(file);
        assetsMap[file] = true;
      }
    }
  }

  const result = {
    generatedAt: new Date().toISOString(),
    emptyAssets,
    assets: assetsMap,
  };

  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, JSON.stringify(result, null, 2) + "\n", "utf-8");
  console.log(`✅ [build-scene-assets] Found ${emptyAssets.length} empty asset(s) -> ${outFile}`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  buildSceneAssets();
}
