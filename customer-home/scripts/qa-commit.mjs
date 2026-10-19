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
  return /(?:^|\/)(?:customer-home\/)?(client|server|shared|scripts)\//.test(norm);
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
