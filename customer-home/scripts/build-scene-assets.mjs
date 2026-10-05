import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const assetsDir = path.resolve(__dirname, "../client/public/assets");
const outFile = path.resolve(__dirname, "../shared/sceneAssets.generated.json");

export function buildSceneAssets(options = {}) {
  const targetAssetsDir = options.assetsDir ?? assetsDir;
  const targetOutFile = options.outFile ?? outFile;
  const emptyAssets = [];
  const assetsMap = {};

  if (fs.existsSync(targetAssetsDir)) {
    const files = fs.readdirSync(targetAssetsDir);
    for (const file of files) {
      if (/_empty\.(jpg|jpeg|webp|png)$/i.test(file)) {
        emptyAssets.push(file);
        assetsMap[file] = true;
      }
    }
  }

  let generatedAt = options.now
    ? (options.now instanceof Date ? options.now.toISOString() : new Date(options.now).toISOString())
    : new Date().toISOString();

  if (fs.existsSync(targetOutFile)) {
    try {
      const existing = JSON.parse(fs.readFileSync(targetOutFile, "utf-8"));
      const sameEmpty = JSON.stringify(existing?.emptyAssets) === JSON.stringify(emptyAssets);
      const sameAssets = JSON.stringify(existing?.assets) === JSON.stringify(assetsMap);
      if (sameEmpty && sameAssets && typeof existing?.generatedAt === "string") {
        generatedAt = existing.generatedAt;
      }
    } catch {
      // 다르거나 파일이 없거나 JSON 이 깨졌으면 지금처럼 새 시각
    }
  }

  const result = {
    generatedAt,
    emptyAssets,
    assets: assetsMap,
  };

  fs.mkdirSync(path.dirname(targetOutFile), { recursive: true });
  fs.writeFileSync(targetOutFile, JSON.stringify(result, null, 2) + "\n", "utf-8");
  console.log(`✅ [build-scene-assets] Found ${emptyAssets.length} empty asset(s) -> ${targetOutFile}`);
  return result;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  buildSceneAssets();
}
