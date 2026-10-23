import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const CONST_MAP = {
  CONSULTATIONS: "consultationRequests", APPOINTMENTS: "appointments",
  USERS: "users", AUDIT_LOGS: "auditLogs",
};

export function loadDefinedIndexes(indexesFilePath) {
  if (!fs.existsSync(indexesFilePath)) {
    throw new Error(`firestore.indexes.json 파일을 찾을 수 없습니다: ${indexesFilePath}`);
  }
  const raw = fs.readFileSync(indexesFilePath, "utf-8");
  const data = JSON.parse(raw);
  return data.indexes || [];
}

export function findDuplicateIndexes(indexes = []) {
  const seen = new Set();
  const duplicates = [];
  for (const idx of indexes) {
    const key = `${idx.collectionGroup}|${idx.queryScope || ""}|${JSON.stringify(idx.fields || [])}`;
    if (seen.has(key)) {
      duplicates.push(idx);
    } else {
      seen.add(key);
    }
  }
  return duplicates;
}

export function extractCompositeQueries(serverDir) {
  const files = [];
  function walk(dir) {
    if (!fs.existsSync(dir)) return;
    for (const item of fs.readdirSync(dir)) {
      const full = path.join(dir, item);
      if (fs.statSync(full).isDirectory()) walk(full);
      else if (item.endsWith(".ts") && !item.endsWith(".test.ts") && !item.endsWith(".spec.ts")) {
        files.push(full);
      }
    }
  }
  walk(serverDir);

  const queries = [];

  for (const file of files) {
    const content = fs.readFileSync(file, "utf-8").replace(/\r\n/g, "\n");
    // Split into functions or code blocks
    const blocks = content.split(/(?=\n(?:export\s+)?(?:async\s+)?function|\n(?:export\s+)?const\s+[A-Za-z0-9_]+\s*=\s*(?:router|publicProcedure|firebaseAgentProcedure|procedure))/);

    for (const block of blocks) {
      const colRegex = /(?:firestore|db|ref)?\s*\.?collection\(\s*(?:["']([^"']+)["']|([A-Za-z0-9_]+))\s*\)/g;
      let colMatch;

      while ((colMatch = colRegex.exec(block)) !== null) {
        const rawCol = colMatch[1] || colMatch[2];
        const collection = CONST_MAP[rawCol] || rawCol;
        if (!collection || collection === "string" || collection === "undefined") continue;

        const preSlice = block.slice(Math.max(0, colMatch.index - 50), colMatch.index);
        const varMatch = preSlice.match(/(?:let|const|var)\s+([A-Za-z0-9_]+)(?:\s*:\s*[^=]+)?\s*=\s*$/);
        const queryVar = varMatch ? varMatch[1] : null;

        let searchScope = "";
        if (queryVar) {
          searchScope = block.slice(colMatch.index);
          const varWhereRegex = new RegExp(`\\b${queryVar}\\s*=\\s*${queryVar}\\.where\\(\\s*["']([^"']+)["']|\\b${queryVar}\\.where\\(\\s*["']([^"']+)["']`, "g");
          const varOrderRegex = new RegExp(`\\b${queryVar}\\.orderBy\\(\\s*["']([^"']+)["']`, "g");

          const wheres = [...searchScope.matchAll(varWhereRegex)].map((m) => m[1] || m[2]);
          const orders = [...searchScope.matchAll(varOrderRegex)].map((m) => m[1]);

          const uniqueW = Array.from(new Set(wheres));
          const uniqueO = Array.from(new Set(orders));

          if (uniqueW.length >= 2 || (uniqueW.length >= 1 && uniqueO.some((o) => !uniqueW.includes(o)))) {
            if (uniqueW.length >= 2 && uniqueO.length > 0) {
              for (const w of uniqueW) {
                for (const o of uniqueO) {
                  queries.push({ collection, fields: [w, o], file: path.basename(file) });
                }
              }
            } else {
              const fields = [...uniqueW];
              for (const o of uniqueO) if (!fields.includes(o)) fields.push(o);
              queries.push({ collection, fields, file: path.basename(file) });
            }
          }
        } else {
          const postSlice = block.slice(colMatch.index);
          const endIdx = postSlice.search(/(?:\.get\(\)|\.count\(\)|;|\n\s*\n)/);
          searchScope = endIdx > -1 ? postSlice.slice(0, endIdx + 10) : postSlice.slice(0, 400);

          const wheres = [...searchScope.matchAll(/\.where\(\s*["']([^"']+)["']/g)].map((m) => m[1]);
          const orders = [...searchScope.matchAll(/\.orderBy\(\s*["']([^"']+)["']/g)].map((m) => m[1]);

          const uniqueW = Array.from(new Set(wheres));
          const uniqueO = Array.from(new Set(orders));

          if (uniqueW.length >= 2 || (uniqueW.length >= 1 && uniqueO.some((o) => !uniqueW.includes(o)))) {
            const fields = [...uniqueW];
            for (const o of uniqueO) if (!fields.includes(o)) fields.push(o);
            queries.push({ collection, fields, file: path.basename(file) });
          }
        }
      }
    }
  }

  // Deduplicate identical (collection, fields) queries
  const seen = new Set();
  const deduped = [];
  for (const q of queries) {
    const key = `${q.collection}:${q.fields.join(",")}`;
    if (!seen.has(key)) {
      seen.add(key);
      deduped.push(q);
    }
  }

  return deduped;
}

export function checkIndexes(baseDir, customIndexesPath, customServerDir) {
  const rootDir = path.resolve(baseDir, "..");
  const indexesPath = customIndexesPath || path.resolve(rootDir, "firestore.indexes.json");
  const definedIndexes = loadDefinedIndexes(indexesPath);

  const duplicates = findDuplicateIndexes(definedIndexes);
  if (duplicates.length > 0) {
    const dupNames = duplicates.map(
      (d) => `${d.collectionGroup} (${d.queryScope || "COLLECTION"}): [${(d.fields || []).map((f) => f.fieldPath).join(", ")}]`
    );
    return {
      pass: false,
      error: `중복 복합 인덱스 (${duplicates.length}건): ${dupNames.join("; ")}`,
      duplicates,
    };
  }

  const serverDir = customServerDir || path.resolve(baseDir, "server");
  const extractedQueries = extractCompositeQueries(serverDir);

  const missing = [];

  for (const req of extractedQueries) {
    const hasMatch = definedIndexes.some((idx) => {
      if (idx.collectionGroup !== req.collection) return false;
      const idxFields = (idx.fields || []).map((f) => f.fieldPath);
      // All required fields must be covered in index
      return req.fields.every((rf) => idxFields.includes(rf));
    });

    if (!hasMatch) {
      missing.push(`${req.collection} -> [${req.fields.join(", ")}] (in ${req.file})`);
    }
  }

  if (missing.length > 0) {
    return {
      pass: false,
      error: `누락된 복합 인덱스 (${missing.length}건): ${missing.join("; ")}`,
      missing,
    };
  }

  return { pass: true, count: extractedQueries.length };
}

export function checkIndexesGate(baseDir) {
  try {
    const res = checkIndexes(baseDir);
    return res.pass
      ? { name: "복합 쿼리 Firestore 인덱스 정의 검사 (firestore.indexes.json)", pass: true }
      : { name: "복합 쿼리 Firestore 인덱스 정의 검사 (firestore.indexes.json)", pass: false, error: res.error };
  } catch (err) {
    return { name: "복합 쿼리 Firestore 인덱스 정의 검사 (firestore.indexes.json)", pass: false, error: err.message };
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const baseDir = path.resolve(__dirname, "../..");
  const result = checkIndexes(baseDir);
  if (result.pass) {
    console.log(`✅ [PASS] 복합 쿼리 인덱스 검증 완료 (총 ${result.count}개 코드 복합 쿼리 인덱스 일치 확인)`);
    process.exit(0);
  } else {
    console.error(`❌ [FAIL] ${result.error}`);
    process.exit(1);
  }
}
