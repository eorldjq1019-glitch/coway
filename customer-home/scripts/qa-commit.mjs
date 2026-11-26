import path from "node:path";
import { fileURLToPath } from "node:url";
import { execSync } from "node:child_process";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const defaultBaseDir = path.resolve(__dirname, "..");

export function currentHead(baseDir = defaultBaseDir) {
  try {
    return execSync("git rev-parse HEAD", {
      cwd: baseDir,
      encoding: "utf8",
      stdio: ["pipe", "pipe", "pipe"],
    }).trim();
  } catch {
    return "";
  }
}

export function isCodePath(filePath) {
  const norm = filePath.replace(/\\/g, "/");
  if (!/(?:^|\/)(?:customer-home\/)?(client|server|shared|scripts)\//.test(norm)) return false;
  // QAHANG1: 관리자 QA 결과에 안 담기는 파일은 QA 재실행을 요구하지 않는다.
  // 단위 시험(*.test.*·*.spec.*)은 빼되, 통합 시험은 QA --integration 이 돌리므로 코드로 둔다.
  if (/\.(test|spec)\.[^/]+$/.test(norm) && !/\.integration\.test\.[^/]+$/.test(norm)) return false;
  // scripts 바로 밑 check-*.mjs 게이트는 결과를 판정만 한다(admin-qa/check-integration.mjs 는 코드로 남음).
  if (/(?:^|\/)scripts\/check-[^/]+\.mjs$/.test(norm)) return false;
  return true;
}

export function isFactsCurrent(factsCommit, baseDir = defaultBaseDir) {
  if (!factsCommit || typeof factsCommit !== "string" || !factsCommit.trim()) {
    return false;
  }
  const targetCommit = factsCommit.trim();
  const head = currentHead(baseDir);
  if (!head) {
    return false;
  }
  if (targetCommit === head) {
    return true;
  }

  try {
    const out = execSync(`git diff --name-only ${targetCommit} HEAD`, {
      cwd: baseDir,
      encoding: "utf8",
      stdio: ["pipe", "pipe", "pipe"],
    });
    const changedFiles = out
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (changedFiles.length === 0) {
      return true;
    }

    const hasCodeChanges = changedFiles.some(isCodePath);
    return !hasCodeChanges;
  } catch {
    return false;
  }
}
