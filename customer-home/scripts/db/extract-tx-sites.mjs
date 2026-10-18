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

function getCallExprName(callExpr) {
  const expr = callExpr.expression;
  if (ts.isIdentifier(expr)) return expr.text;
  if (ts.isPropertyAccessExpression(expr)) {
    const parts = [];
    let cur = expr;
    while (ts.isPropertyAccessExpression(cur)) {
      parts.unshift(cur.name.text);
      cur = cur.expression;
    }
    if (ts.isIdentifier(cur)) {
      parts.unshift(cur.text);
      return parts.join(".");
    }
    return parts.join(".") || expr.name.text;
  }
  return "call";
}

function getEnclosingPath(runTxNode, sf) {
  const segments = [];
  let cur = runTxNode.parent;
  const namedVarsOrProps = new Set();
  let hasProp = false;

  while (cur && cur !== sf) {
    if (ts.isFunctionDeclaration(cur)) {
      segments.unshift(cur.name ? cur.name.text : "<anon>");
    } else if (ts.isMethodDeclaration(cur) || ts.isGetAccessor(cur) || ts.isSetAccessor(cur)) {
      segments.unshift(cur.name ? cur.name.getText(sf) : "<anon>");
    } else if (ts.isConstructorDeclaration(cur)) {
      segments.unshift("constructor");
    } else if (ts.isArrowFunction(cur) || ts.isFunctionExpression(cur)) {
      const p = cur.parent;
      if (ts.isVariableDeclaration(p) && p.initializer === cur && p.name) {
        const name = p.name.getText(sf);
        segments.unshift(name);
        namedVarsOrProps.add(p);
      } else if (ts.isPropertyAssignment(p) && p.initializer === cur && p.name) {
        const name = p.name.getText(sf);
        segments.unshift(name);
        namedVarsOrProps.add(p);
        hasProp = true;
      } else if (ts.isCallExpression(p)) {
        const argIdx = p.arguments.indexOf(cur);
        segments.unshift(`${getCallExprName(p)}@${argIdx}`);
      } else {
        segments.unshift("<anon>");
      }
    } else if (ts.isPropertyAssignment(cur) && cur.name) {
      if (!namedVarsOrProps.has(cur) && !hasProp) {
        segments.unshift(cur.name.getText(sf));
        hasProp = true;
      }
    } else if (ts.isVariableDeclaration(cur) && cur.name) {
      if (!namedVarsOrProps.has(cur) && !hasProp) {
        let isTop = false, p = cur.parent;
        while (p && !ts.isFunctionLike(p)) {
          if (ts.isSourceFile(p)) { isTop = true; break; }
          p = p.parent;
        }
        if (isTop) {
          segments.unshift(cur.name.getText(sf));
        }
      }
    }
    cur = cur.parent;
  }
  return segments.join(".") || "<root>";
}

export function extractTxSites(baseDir = CUSTOMER_HOME_DEFAULT, opts = {}) {
  const files = [];
  for (const s of SUBS) {
    const p = path.join(baseDir, s);
    if (fs.existsSync(p)) walk(p, files);
  }
  files.sort();

  const entries = [];
  const counts = new Map();
  for (const f of files) {
    const content = fs.readFileSync(f, "utf8").replace(/^\uFEFF/, "");
    const sf = ts.createSourceFile(f, content, ts.ScriptTarget.Latest, true);
    const rel = path.relative(baseDir, f).replace(/\\/g, "/");
    function v(n) {
      if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && n.expression.name.text === "runTransaction") {
        const line = sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1;
        const fnPath = getEnclosingPath(n, sf);
        const prefix = `${rel}#${fnPath}`;
        const count = (counts.get(prefix) || 0) + 1;
        counts.set(prefix, count);
        const site = `${prefix}#${count}`;
        entries.push({ site, line, file: rel, fnPath, n: count });
      }
      ts.forEachChild(n, v);
    }
    v(sf);
  }
  entries.sort((a, b) => a.site.localeCompare(b.site));
  return opts.detailed ? entries : entries.map((e) => e.site);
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
