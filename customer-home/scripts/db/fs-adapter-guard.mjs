import ts from "typescript";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CUSTOMER_HOME_DEFAULT = path.resolve(__dirname, "../..");
const FORBIDDEN = new Set([
  "runTransaction", "create", "FieldValue", "startAfter", "startAt", "endAt", "endBefore",
  "count", "aggregate", "getAll", "collectionGroup", "increment", "arrayUnion", "arrayRemove", "serverTimestamp"
]);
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

export function importsFsdocs(sf) {
  for (const st of sf.statements) {
    if (ts.isImportDeclaration(st) && st.moduleSpecifier && ts.isStringLiteral(st.moduleSpecifier)) {
      const spec = st.moduleSpecifier.text;
      if (/(^|[/\\])_core\/fsdocs(\.js)?$/.test(spec) || /(^|[/\\])fsdocs(\.js)?$/.test(spec)) return true;
    }
  }
  return false;
}

export function scanFileViolations(filePath, content, allowlist = new Set()) {
  const sf = ts.createSourceFile(filePath, content.replace(/^\uFEFF/, ""), ts.ScriptTarget.Latest, true);
  if (!importsFsdocs(sf)) return [];
  const violations = [];
  function add(node, type, detail) {
    const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
    const key = `${filePath}:${line}`;
    if (!allowlist.has(key)) violations.push({ file: filePath, line, type, detail, key });
  }

  function v(n) {
    if (ts.isPropertyAccessExpression(n)) {
      if (FORBIDDEN.has(n.name.text)) {
        const isCallApply = n.parent && ts.isPropertyAccessExpression(n.parent) && ["call", "apply"].includes(n.parent.name.text);
        add(n, isCallApply ? "call_apply" : "property_access", n.name.text);
      }
    }
    if (ts.isElementAccessExpression(n)) {
      const arg = n.argumentExpression;
      if (arg && (ts.isStringLiteral(arg) || ts.isNoSubstitutionTemplateLiteral(arg))) {
        if (FORBIDDEN.has(arg.text)) add(n, "dynamic_access", arg.text);
      } else if (arg && !ts.isNumericLiteral(arg)) {
        add(n, "dynamic_access", `non-literal: ${arg.getText(sf)}`);
      }
    }
    if (ts.isBindingElement(n)) {
      if (n.propertyName) {
        if (ts.isIdentifier(n.propertyName) && FORBIDDEN.has(n.propertyName.text)) add(n, "destructuring", n.propertyName.text);
        else if (ts.isStringLiteral(n.propertyName) && FORBIDDEN.has(n.propertyName.text)) add(n, "destructuring", n.propertyName.text);
        else if (ts.isComputedPropertyName(n.propertyName)) add(n, "destructuring", `computed: ${n.propertyName.getText(sf)}`);
      } else if (ts.isIdentifier(n.name) && FORBIDDEN.has(n.name.text)) {
        add(n, "destructuring", n.name.text);
      }
    }
    if (ts.isCallExpression(n)) {
      const ex = n.expression;
      if (ts.isPropertyAccessExpression(ex)) {
        if (ex.expression.getText(sf) === "Reflect" && ex.name.text === "get") {
          const propArg = n.arguments[1];
          if (propArg && (ts.isStringLiteral(propArg) || ts.isNoSubstitutionTemplateLiteral(propArg))) {
            if (FORBIDDEN.has(propArg.text)) add(n, "reflect_get", propArg.text);
          } else if (propArg) {
            add(n, "reflect_get", `non-literal: ${propArg.getText(sf)}`);
          }
        }
        if (["call", "apply"].includes(ex.name.text) && ts.isPropertyAccessExpression(ex.expression) && FORBIDDEN.has(ex.expression.name.text)) {
          add(n, "call_apply", `${ex.expression.name.text}.${ex.name.text}`);
        }
      }
    }
    ts.forEachChild(n, v);
  }
  v(sf);
  return violations;
}

export function runSelftest() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "fsdocs-guard-selftest-"));
  const header = `import { db } from "./server/_core/fsdocs";\n`;
  const cases = {
    as_any: `${header}(db as any).runTransaction();`,
    alias: `${header}const c = (db as any).create;`,
    dynamic: `${header}const k = "runTransaction"; (db as any)[k]();`,
    destructure: `${header}const { runTransaction } = db as any;`,
    reflect: `${header}Reflect.get(db, "runTransaction");`,
    call_apply: `${header}(db as any).create.call(db);`,
  };
  const results = {};
  try {
    for (const [name, code] of Object.entries(cases)) {
      const p = path.join(tmpDir, `${name}.ts`);
      fs.writeFileSync(p, code);
      const v = scanFileViolations(p, code);
      results[name] = v.length > 0;
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
  const allPassed = Object.values(results).every(Boolean);
  return { pass: allPassed, results };
}

export function runGuardCheck(baseDir = CUSTOMER_HOME_DEFAULT, allowlist = new Set()) {
  const files = [];
  for (const s of SUBS) {
    const p = path.join(baseDir, s);
    if (fs.existsSync(p)) walk(p, files);
  }
  const allViolations = [];
  for (const f of files) {
    const content = fs.readFileSync(f, "utf8");
    const v = scanFileViolations(f, content, allowlist);
    if (v.length > 0) allViolations.push(...v);
  }
  return { pass: allViolations.length === 0, violations: allViolations };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  if (process.argv.includes("--selftest")) {
    const st = runSelftest();
    if (!st.pass) {
      console.error("FAIL: fs-adapter-guard selftest 실패:", st.results);
      process.exit(1);
    }
    console.log("PASS: fs-adapter-guard selftest 6형태 우회 차단 성공:", st.results);
    process.exit(0);
  }
  const res = runGuardCheck();
  if (!res.pass) {
    console.error(`FAIL: fs-adapter-guard 위반 ${res.violations.length}건 발견:`);
    for (const v of res.violations) console.error(`  ${v.key} [${v.type}] ${v.detail}`);
    process.exit(1);
  }
  console.log("PASS: fs-adapter-guard 정상 통과 (위반 0건)");
  process.exit(0);
}
