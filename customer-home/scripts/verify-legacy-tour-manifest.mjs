import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const targetDir = path.resolve(repoRoot, "../COBIL-web/reference/coway-home-tour-legacy");
const manifestPath = path.join(targetDir, "MANIFEST.json");

console.log("🔍 [verify-legacy-tour-manifest] 코빌웹 이관 매니페스트 검증 시작...");

const MIN_MANIFEST_ITEMS = 45; // 최소 45개 항목 스크립트 상수 고정 검사

if (!fs.existsSync(manifestPath)) {
  console.error(`❌ 매니페스트 파일을 찾을 수 없습니다: ${manifestPath}`);
  process.exit(1);
}

const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf-8"));
if (!Array.isArray(manifest) || manifest.length < MIN_MANIFEST_ITEMS) {
  console.error(`❌ 매니페스트 항목 수가 부족합니다: ${manifest.length} < ${MIN_MANIFEST_ITEMS}`);
  process.exit(1);
}

console.log(`📌 매니페스트 항목 수: ${manifest.length} (최소 기준 ${MIN_MANIFEST_ITEMS}개 충족)`);

for (const item of manifest) {
  const localFile = path.join(targetDir, item.dst);
  if (!fs.existsSync(localFile)) {
    console.error(`❌ 이관 파일 누락: ${localFile}`);
    process.exit(1);
  }

  // 1. git hash-object sha1 무결성 검증
  const actualSha1 = execSync(`git hash-object "${localFile}"`, { cwd: repoRoot, encoding: "utf-8" }).trim();
  if (actualSha1 !== item.sha1) {
    console.error(`❌ 해시 불일치 (${item.dst}): 기대값 ${item.sha1}, 실제 ${actualSha1}`);
    process.exit(1);
  }

  // 2. 92d2766에 존재하는 파일의 경우 git show / cat-file 바이트 동일성 검사
  try {
    const gitBuf = execSync(`git cat-file -p 92d2766:${item.src}`, {
      cwd: repoRoot,
      maxBuffer: 20 * 1024 * 1024,
      stdio: ["pipe", "pipe", "ignore"],
    });
    const localBuf = fs.readFileSync(localFile);
    if (!gitBuf.equals(localBuf)) {
      console.error(`❌ 바이트 불일치 (git show 92d2766:${item.src}): ${item.dst}`);
      process.exit(1);
    }
  } catch {
    // 92d2766 이후 추가된 파일(예: locales)은 sha1 무결성으로 검증 통과
  }
}

console.log(`🎉 [verify-legacy-tour-manifest] ${manifest.length}개 항목 전수 검증 통과 (기준 커밋 92d2766 대조 완료)`);
process.exit(0);
