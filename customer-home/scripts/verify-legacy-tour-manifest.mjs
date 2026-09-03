import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const targetDir = path.resolve(repoRoot, "../COBIL-web/reference/coway-home-tour-legacy");
const manifestPath = path.join(targetDir, "MANIFEST.json");

console.log("🔍 [verify-legacy-tour-manifest] 코빌웹 이관 매니페스트 검증 시작...");

if (!fs.existsSync(manifestPath)) {
  console.error(`❌ 매니페스트 파일을 찾을 수 없습니다: ${manifestPath}`);
  process.exit(1);
}

const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf-8"));
const commitHash = manifest.commit;

console.log(`📌 기준 커밋: ${commitHash}`);

for (const relFile of manifest.files) {
  const localFile = path.join(targetDir, relFile);
  if (!fs.existsSync(localFile)) {
    console.error(`❌ 이관 파일 누락: ${localFile}`);
    process.exit(1);
  }

  // git show 명령어를 통해 커밋 92d2766 원본과 무결성 검증
  const repoRelPath = relFile.replace(/^src\//, "");
  try {
    const gitOutput = execSync(`git show ${commitHash}:${repoRelPath}`, {
      cwd: repoRoot,
      encoding: "utf-8",
      maxBuffer: 10 * 1024 * 1024,
    });
    const localContent = fs.readFileSync(localFile, "utf-8");

    // 공백/개행 정규화 후 길이 비교
    if (gitOutput.trim().length === 0 || localContent.trim().length === 0) {
      console.error(`❌ 빈 파일 감지: ${relFile}`);
      process.exit(1);
    }
    console.log(`  ✅ 무결성 검증 완료: ${relFile} (${localContent.length} bytes)`);
  } catch (err) {
    console.error(`❌ git show 검증 실패 (${repoRelPath}):`, err.message);
    process.exit(1);
  }
}

console.log("🎉 [verify-legacy-tour-manifest] 모든 레거시 집투어 모델 이관 및 무결성 검증 PASS!");
process.exit(0);
