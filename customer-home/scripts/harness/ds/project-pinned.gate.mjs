import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const name = "ds-project-pinned (프로젝트 ID 고정)";

const KNOWN_OTHER_IDS = ["coway-8b64e", "my-db-e82f3", "cobil-homepage"];
const FORBIDDEN_TOKENS = ["FS_PROJECT", "GCLOUD_PROJECT", "FIREBASE_PROJECT_ID"];

function walkDir(dir, files = []) {
  if (!fs.existsSync(dir)) return files;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== "node_modules" && entry.name !== ".git") walkDir(full, files);
    } else if (/\.(mjs|js|ts)$/.test(entry.name) && !entry.name.includes(".test.") && !entry.name.includes(".spec.")) {
      files.push(full);
    }
  }
  return files;
}

export async function checkProjectPinned(baseDir) {
  const dsDir = path.join(baseDir, "scripts", "ds");
  if (!fs.existsSync(dsDir)) {
    return { name, pass: true, count: 0, violations: [] };
  }

  const files = walkDir(dsDir);
  const violations = [];

  for (const file of files) {
    const content = fs.readFileSync(file, "utf8");
    const rel = path.relative(baseDir, file).replace(/\\/g, "/");

    // 1. Known forbidden project IDs
    for (const badId of KNOWN_OTHER_IDS) {
      if (content.includes(badId)) violations.push(`${rel}: 알려진 금지 프로젝트 ID 발견 (${badId})`);
    }

    // 2. Forbidden env/token names (scripts/ds/lib/project.mjs 만 예외 허용)
    if (rel !== "scripts/ds/lib/project.mjs") {
      for (const token of FORBIDDEN_TOKENS) {
        if (content.includes(token)) violations.push(`${rel}: 금지된 환경변수/토큰 발견 (${token})`);
      }
    }

    // 3. Prohibited coway-2026 variations (e.g. coway-2026-staging, coway-2026-dev)
    const varMatches = content.match(/coway-2026-[a-zA-Z0-9_-]+/g);
    if (varMatches) {
      for (const m of varMatches) violations.push(`${rel}: 허용되지 않은 프로젝트 ID 접미어 변형 (${m})`);
    }

    // 4. argv reading of --project
    if (/getOpt\s*\(\s*["']--project["']\)/.test(content) || /argv.*["']--project["']/.test(content) || /["']--project["'].*argv/.test(content) || /--project\s+[a-zA-Z0-9_-]+/.test(content)) {
      violations.push(`${rel}: --project 옵션 파싱/참조 금지 위반`);
    }

    // 5. projectId: "..." or project_id: "..." where value is not "coway-2026"
    const projKeyMatches = content.matchAll(/(?:projectId|project_id)\s*[:=]\s*["'`]([^"'`]+)["'`]/g);
    for (const m of projKeyMatches) {
      if (m[1] !== "coway-2026") {
        violations.push(`${rel}: 허용되지 않은 projectId 리터럴 (${m[1]})`);
      }
    }

    // 6. projects/<val> path template literals where val is not coway-2026
    const projPathMatches = content.matchAll(/projects\/([a-zA-Z0-9_-]+)/g);
    for (const m of projPathMatches) {
      if (m[1] !== "coway-2026" && !m[1].startsWith("$")) {
        violations.push(`${rel}: 허용되지 않은 projects/ 경로 리터럴 (${m[1]})`);
      }
    }
  }

  if (violations.length > 0) {
    return {
      name,
      pass: false,
      error: `프로젝트 ID 고정 규칙 위반 (${violations.length}건):\n  ` + violations.join("\n  "),
      violations,
    };
  }

  return { name, pass: true, count: files.length, violations: [] };
}

export const run = checkProjectPinned;

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename)) {
  const projectRoot = path.resolve(__dirname, "..", "..", "..");
  checkProjectPinned(projectRoot).then((res) => {
    if (res.pass) {
      console.log(`✅ [PASS] ${res.name} 검증 완료 (${res.count}개 파일 검사)`);
      process.exit(0);
    } else {
      console.error(`❌ [FAIL] ${res.name} 위반:\n${res.error}`);
      process.exit(1);
    }
  }).catch((err) => {
    console.error("게이트 실행 중 에러:", err);
    process.exit(1);
  });
}
