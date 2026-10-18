import ts from "typescript";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "../../..");
const ROOTS = [path.join(REPO_ROOT, "customer-home"), path.join(REPO_ROOT, "partners-recruiting")];
const SKIP = new Set(["node_modules", "dist", "server-dist", "_prod_batches", "__mocks__", ".git"]);

function walk(d, out) {
  if (!fs.existsSync(d)) return;
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) { if (!SKIP.has(e.name)) walk(p, out); }
    else if (/\.(ts|tsx)$/.test(e.name) && !/\.d\.ts$/.test(e.name) && !/\.(test|spec)\.tsx?$/.test(e.name)) out.push(p);
  }
}

export function extractQueriedFields(simpleBase, rootDirs = ROOTS) {
  const fieldsByCol = new Map();
  for (const c of simpleBase) fieldsByCol.set(c, new Set());

  const files = [];
  for (const r of rootDirs) for (const sub of ["server", "shared", "api"]) walk(path.join(r, sub), files);

  for (const f of files) {
    const content = fs.readFileSync(f, "utf8");
    const sf = ts.createSourceFile(f, content, ts.ScriptTarget.Latest, true);
    function v(n) {
      if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression)) {
        const nm = n.expression.name.text;
        if ((nm === "where" || nm === "orderBy") && n.arguments[0] && ts.isStringLiteral(n.arguments[0])) {
          const fieldName = n.arguments[0].text;
          let cur = n.expression.expression;
          while (cur && (ts.isCallExpression(cur) || ts.isPropertyAccessExpression(cur))) {
            if (ts.isCallExpression(cur) && ts.isPropertyAccessExpression(cur.expression) && cur.expression.name.text === "collection") {
              const arg = cur.arguments[0];
              if (arg && ts.isStringLiteral(arg) && simpleBase.has(arg.text)) {
                fieldsByCol.get(arg.text).add(fieldName);
              }
            }
            cur = ts.isCallExpression(cur) ? cur.expression.expression : cur.expression;
          }
        }
      }
      ts.forEachChild(n, v);
    }
    v(sf);
  }
  return fieldsByCol;
}

export function generateFsSchema() {
  const expPath = path.join(__dirname, "collections.expected.json");
  const expected = JSON.parse(fs.readFileSync(expPath, "utf8"));
  const simpleCols = expected.simple.slice().sort();
  const simpleBaseMap = new Map();
  for (const raw of simpleCols) {
    const base = raw.replace(/\(하위\)$/, "");
    simpleBaseMap.set(base, raw);
  }
  const simpleBaseSet = new Set(simpleBaseMap.keys());

  const queriedFields = extractQueriedFields(simpleBaseSet);

  let indexesJson = { indexes: [] };
  const idxPath = path.join(REPO_ROOT, "firestore.indexes.json");
  if (fs.existsSync(idxPath)) indexesJson = JSON.parse(fs.readFileSync(idxPath, "utf8"));

  const lines = [
    "-- Generated fs.docs schema and partition DDL for 56 simple collections",
    "-- SPEC §4 · 3판 §3 형식",
    "create schema if not exists fs;",
    "create table if not exists fs.docs (",
    '  collection  text collate "C" not null,',
    "  parent_path text collate \"C\" not null default '',",
    '  id          text collate "C" not null,',
    "  data        jsonb   not null,",
    "  create_us   bigint  not null,",
    "  update_us   bigint  not null,",
    "  primary key (collection, parent_path, id)",
    ") partition by list (collection);",
    "create table if not exists fs.docs_default partition of fs.docs default;",
    "create table if not exists fs.meta (key text primary key, value jsonb not null);",
    "",
  ];

  for (const base of [...simpleBaseSet].sort()) {
    const raw = simpleBaseMap.get(base);
    lines.push(`-- [${raw}]`);
    lines.push(`create table if not exists fs."p_${base}" partition of fs.docs for values in ('${base}');`);
    lines.push(`create index if not exists "idx_${base}_createdAt" on fs."p_${base}" (parent_path, (data->>'createdAt'), id);`);

    const qFields = queriedFields.get(base) || new Set();
    for (const f of [...qFields].sort()) {
      if (f === "createdAt") continue;
      const safeF = f.replace(/[^a-zA-Z0-9_]/g, "_");
      lines.push(`create index if not exists "idx_${base}_${safeF}" on fs."p_${base}" (parent_path, (data->>'${f}'), id);`);
    }

    const matchingIdx = indexesJson.indexes.filter((i) => i.collectionGroup === base);
    for (const idx of matchingIdx) {
      const idxNameParts = idx.fields.map((f) => f.fieldPath.replace(/[^a-zA-Z0-9_]/g, "_"));
      const idxName = `idx_${base}_comp_${idxNameParts.join("_")}`.slice(0, 63);
      const cols = idx.fields.map((f) => `(data->>'${f.fieldPath}')${f.order === "DESCENDING" ? " desc" : ""}`).join(", ");
      lines.push(`create index if not exists "${idxName}" on fs."p_${base}" (parent_path, ${cols}, id);`);
    }
    lines.push("");
  }

  return lines.join("\n");
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const ddl = generateFsSchema();
  process.stdout.write(ddl);
}
