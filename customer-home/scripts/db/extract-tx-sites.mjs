import ts from "typescript";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CUSTOMER_HOME_DEFAULT = path.resolve(__dirname, "../..");
const SKIP = new Set(["node_modules", "dist", "server-dist", "_prod_batches", "__mocks__"]);
const SUBS = ["server", "shared", "api"];

function walk(d, out) {
  if (!fs.existsSync(d)) return;
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) { if (!SKIP.has(e.name)) walk(p, out); }
    else if (/\.(ts|tsx)$/.test(e.name) && !/\.d\.ts$/.test(e.name) && !/\.(test|spec)\.tsx?$/.test(e.name) && !/integration\.setup|vitest\.setup/.test(e.name)) out.push(p);
  }
}

export function extractTxSites(baseDir = CUSTOMER_HOME_DEFAULT) {
  const files = [];
  for (const s of SUBS) {
    const p = path.join(baseDir, s);
    if (fs.existsSync(p)) walk(p, files);
  }
  files.sort();

  const sites = [];
  for (const f of files) {
    const content = fs.readFileSync(f, "utf8").replace(/^\uFEFF/, "");
    const sf = ts.createSourceFile(f, content, ts.ScriptTarget.Latest, true);
    function v(n) {
      if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && n.expression.name.text === "runTransaction") {
        const line = sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1;
        const rel = path.relative(baseDir, f).replace(/\\/g, "/");
        sites.push(`${rel}:${line}`);
      }
      ts.forEachChild(n, v);
    }
    v(sf);
  }
  return sites.sort();
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const sites = extractTxSites();
  for (const s of sites) console.log(s);
  console.log(`total: ${sites.length}`);
  if (sites.length !== 74) {
    console.error(`FAIL: expected 74 runTransaction sites, got ${sites.length}`);
    process.exit(1);
  }
  process.exit(0);
}
