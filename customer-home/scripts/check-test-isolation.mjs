import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const defaultBaseDir = path.resolve(__dirname, "..");

function findSeedCalls(content) {
  const calls = [];
  const regex = /\bseedCatalogFromManifest\s*\(/g;
  let match;
  while ((match = regex.exec(content)) !== null) {
    const start = match.index + match[0].length;
    let depth = 1;
    let i = start;
    while (i < content.length && depth > 0) {
      if (content[i] === "(") depth++;
      else if (content[i] === ")") depth--;
      i++;
    }
    const argText = content.slice(start, i - 1);
    calls.push({ argText, index: match.index });
  }
  return calls;
}

export function checkFileIsolation(filePath, content) {
  const violations = [];
  const normPath = filePath.replace(/\\/g, "/");

  const importsFirestore = /(?:import\s+[\s\S]*?from\s+["'][^"']*_core\/firestore|import\s*\(\s*["'][^"']*_core\/firestore)/.test(content);
  const hasViMock = /vi\.mock\s*\(\s*["'][^"']*_core\/firestore/.test(content);
  if (importsFirestore && !hasViMock) {
    violations.push({
      file: normPath,
      rule: "UNMOCKED_FIRESTORE_IMPORT",
      message: "Direct import of _core/firestore without vi.mock",
    });
  }

  const seedCalls = findSeedCalls(content);
  for (let idx = 0; idx < seedCalls.length; idx++) {
    const { argText } = seedCalls[idx];
    const hasCreds = /\bhasCredentials\b/.test(argText);
    const hasFs = /\bfirestore\b/.test(argText);
    if (!hasCreds && !hasFs) {
      violations.push({
        file: normPath,
        rule: "UNISOLATED_SEED_CALL",
        message: `seedCatalogFromManifest call #${idx + 1} missing both hasCredentials and firestore`,
      });
    }
  }

  return violations;
}

function findTestFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.name === "node_modules" || ent.name.startsWith(".")) continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      results.push(...findTestFiles(full));
    } else if (ent.isFile() && (ent.name.endsWith(".test.ts") || ent.name.endsWith(".test.tsx"))) {
      results.push(full);
    }
  }
  return results;
}

export function checkTestIsolation(baseDir = defaultBaseDir, options = {}) {
  const serverDir = path.join(baseDir, "server");
  const clientDir = path.join(baseDir, "client", "src");
  const testFiles = options.testFiles ?? [...findTestFiles(serverDir), ...findTestFiles(clientDir)];

  const baselinePath = options.baselinePath ?? path.join(baseDir, "scripts", "harness", "test-isolation-baseline.json");
  const baselineSet = new Set();
  if (fs.existsSync(baselinePath)) {
    try {
      const data = JSON.parse(fs.readFileSync(baselinePath, "utf-8"));
      const list = Array.isArray(data.violations) ? data.violations : [];
      list.forEach((p) => baselineSet.add(p.replace(/\\/g, "/")));
    } catch {}
  }

  const allViolations = [];
  const newViolations = [];

  for (const f of testFiles) {
    const rel = (options.resolveRelative ? options.resolveRelative(f) : path.relative(baseDir, f)).replace(/\\/g, "/");
    const content = options.fileContents?.[f] ?? (fs.existsSync(f) ? fs.readFileSync(f, "utf-8") : "");
    const fileViolations = checkFileIsolation(rel, content);
    for (const v of fileViolations) {
      allViolations.push(v);
      if (!baselineSet.has(rel)) {
        newViolations.push(v);
      }
    }
  }

  return { allViolations, newViolations, baselineSet };
}

export async function checkTestIsolationGate(baseDir = defaultBaseDir) {
  const { newViolations } = checkTestIsolation(baseDir);
  if (newViolations.length === 0) {
    return { name: "테스트 Firestore 격리 검증 (check-test-isolation)", pass: true };
  }
  const details = newViolations.map((v) => `  - ${v.file}: ${v.message} (${v.rule})`).join("\n");
  return {
    name: "테스트 Firestore 격리 검증 (check-test-isolation)",
    pass: false,
    error: `새로운 테스트 Firestore 격리 위반 ${newViolations.length}건 발견:\n${details}`,
  };
}

if (process.argv[1] && process.argv[1].endsWith("check-test-isolation.mjs")) {
  const { newViolations, allViolations } = checkTestIsolation();
  if (newViolations.length === 0) {
    console.log(`✅ [check-test-isolation] PASS: 테스트 Firestore 격리 검증 통과 (전체 위반: ${allViolations.length}건, 신규 위반: 0건)`);
    process.exit(0);
  } else {
    console.error(`❌ [check-test-isolation] FAIL: 신규 테스트 격리 위반 ${newViolations.length}건 발견:`);
    for (const v of newViolations) {
      console.error(`  - ${v.file}: ${v.message} (${v.rule})`);
    }
    process.exit(1);
  }
}
