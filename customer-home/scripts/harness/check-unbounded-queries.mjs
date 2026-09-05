import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const CONST_MAP = {
  CONSULTATIONS: "consultationRequests",
  APPOINTMENTS: "appointments",
  USERS: "users",
  AUDIT_LOGS: "auditLogs",
};

export function loadAllowlist(allowlistPath) {
  if (!fs.existsSync(allowlistPath)) return [];
  try {
    const raw = fs.readFileSync(allowlistPath, "utf-8");
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

export function scanUnboundedQueries(serverDir, allowlist) {
  const allowSet = new Set(allowlist);
  const violations = [];

  function walk(dir) {
    if (!fs.existsSync(dir)) return;
    for (const item of fs.readdirSync(dir)) {
      const full = path.join(dir, item);
      if (fs.statSync(full).isDirectory()) walk(full);
      else if (item.endsWith(".ts") && !item.endsWith(".test.ts") && !item.endsWith(".spec.ts")) {
        checkFile(full);
      }
    }
  }

  function checkFile(filePath) {
    const code = fs.readFileSync(filePath, "utf-8");
    const blocks = code.split(/(?=\n(?:export\s+)?(?:async\s+)?function|\n(?:export\s+)?const\s+[A-Za-z0-9_]+\s*=\s*(?:router|publicProcedure|firebaseAgentProcedure|procedure))/);

    for (const block of blocks) {
      const colRegex = /(?:firestore|db|ref)?\s*\.?collection\(\s*(?:["']([^"']+)["']|([A-Za-z0-9_]+))\s*\)/g;
      let colMatch;

      while ((colMatch = colRegex.exec(block)) !== null) {
        const rawCol = colMatch[1] || colMatch[2];
        const collection = CONST_MAP[rawCol] || rawCol;
        if (!collection || collection === "string" || collection === "undefined") continue;

        const postSlice = block.slice(colMatch.index);
        const getIdx = postSlice.indexOf(".get()");
        if (getIdx === -1) continue;

        const chain = postSlice.slice(0, getIdx);
        // If chain spans too many lines/characters, skip to avoid cross-statement false positives
        if (chain.length > 500) continue;

        const preSlice = block.slice(Math.max(0, colMatch.index - 40), colMatch.index);
        const hasSafeLimit = preSlice.includes("safeLimit(") || chain.includes("safeLimit(");
        const isBounded = chain.includes(".limit(") || chain.includes(".count(") || chain.includes(".doc(") || hasSafeLimit;
        if (!isBounded && !allowSet.has(collection)) {
          violations.push({
            collection,
            file: path.basename(filePath),
            relPath: path.relative(serverDir, filePath).replace(/\\/g, "/"),
          });
        }
      }
    }
  }

  walk(serverDir);
  return violations;
}

export function checkUnboundedQueriesGate(baseDir) {
  const allowlistPath = path.resolve(baseDir, "scripts/harness/allowUnbounded.json");
  const serverDir = path.resolve(baseDir, "server");
  const allowlist = loadAllowlist(allowlistPath);
  const violations = scanUnboundedQueries(serverDir, allowlist);

  if (violations.length > 0) {
    const details = violations.map((v) => `${v.collection} in ${v.relPath}`).join(", ");
    return {
      name: "비용 가드: 비제한 쿼리 방지 (check-unbounded-queries)",
      pass: false,
      error: `비제한 쿼리 감지 (${violations.length}건): ${details}`,
    };
  }

  return {
    name: "비용 가드: 비제한 쿼리 방지 (check-unbounded-queries)",
    pass: true,
  };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const baseDir = path.resolve(__dirname, "../..");
  const result = checkUnboundedQueriesGate(baseDir);
  if (result.pass) {
    console.log("✅ [PASS] 모든 Firestore 쿼리가 제한(limit/count)되었거나 허용 목록에 등록되어 있습니다.");
    process.exit(0);
  } else {
    console.error(`❌ [FAIL] ${result.error}`);
    process.exit(1);
  }
}
