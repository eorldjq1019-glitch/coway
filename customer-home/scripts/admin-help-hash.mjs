import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const defaultBaseDir = path.resolve(__dirname, "..");

export function computeFilesHash(sourceFiles, baseDir = defaultBaseDir, fileReader = null) {
  if (!sourceFiles || sourceFiles.length === 0) return "";
  const sortedFiles = [...sourceFiles].sort();
  const read = fileReader || ((rel) => fs.readFileSync(path.resolve(baseDir, rel), "utf-8"));

  let concatenated = "";
  for (const rel of sortedFiles) {
    const raw = read(rel);
    const normalized = raw.replace(/\r\n/g, "\n");
    concatenated += normalized;
  }

  const hash = crypto.createHash("sha256").update(concatenated, "utf-8").digest("hex");
  return hash.slice(0, 12);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const targetId = process.argv[2];
  if (!targetId) {
    console.error("사용법: node scripts/admin-help-hash.mjs <route_or_action_id>");
    process.exit(1);
  }

  (async () => {
    try {
      const { tsImport } = await import("tsx/esm/api");
      const { pathToFileURL } = await import("node:url");
      const screensPath = pathToFileURL(path.resolve(defaultBaseDir, "client/src/lib/adminHelp/screens.ts")).href;
      const actionsPath = pathToFileURL(path.resolve(defaultBaseDir, "client/src/lib/adminHelp/actions.ts")).href;

      const screensMod = await tsImport(screensPath, import.meta.url);
      const actionsMod = await tsImport(actionsPath, import.meta.url);

      const target = screensMod.SCREEN_HELP[targetId] || actionsMod.ACTION_HELP[targetId];
      if (!target) {
        console.error(`❌ 원장에 등록되지 않은 ID입니다: ${targetId}`);
        process.exit(1);
      }

      const hash = computeFilesHash(target.sourceFiles, defaultBaseDir);
      console.log(`[admin-help-hash] ${targetId} -> ${hash}`);
    } catch (err) {
      console.error("해시 계산 중 오류:", err);
      process.exit(1);
    }
  })();
}
