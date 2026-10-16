import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const defaultBaseDir = path.resolve(__dirname, "..");
const defaultBaselinePath = path.resolve(defaultBaseDir, "scripts/harness/hooks-order-baseline.json");

export function getHookName(node) {
  if (!node) return null;
  if (ts.isCallExpression(node)) {
    const expr = node.expression;
    if (ts.isIdentifier(expr) && /^use[A-Z]/.test(expr.text)) return expr.text;
    if (ts.isPropertyAccessExpression(expr) && /^use[A-Z]/.test(expr.name.text)) return expr.name.text;
  }
  return null;
}

function isFunctionBoundary(node) {
  return (
    ts.isFunctionDeclaration(node) ||
    ts.isFunctionExpression(node) ||
    ts.isArrowFunction(node) ||
    ts.isMethodDeclaration(node) ||
    ts.isGetAccessor(node) ||
    ts.isSetAccessor(node)
  );
}

export function getTopLevelHookInStatement(stmt) {
  let hook = null;
  function walk(node) {
    if (hook) return;
    if (node !== stmt && isFunctionBoundary(node)) return;
    const h = getHookName(node);
    if (h) {
      hook = h;
      return;
    }
    ts.forEachChild(node, walk);
  }
  walk(stmt);
  return hook;
}

export function hasReturn(stmt) {
  let found = false;
  function walk(node) {
    if (found) return;
    if (ts.isReturnStatement(node)) {
      found = true;
      return;
    }
    if (node !== stmt && isFunctionBoundary(node)) return;
    ts.forEachChild(node, walk);
  }
  walk(stmt);
  return found;
}

export function checkComponentBlock(name, body, sf, fileRel = "") {
  if (!body || !ts.isBlock(body) || (!/^[A-Z]/.test(name) && name !== "default")) return [];
  const violations = [];
  let sawReturn = false;
  for (const stmt of body.statements) {
    if (!sawReturn) {
      if (hasReturn(stmt)) sawReturn = true;
    } else {
      const hookName = getTopLevelHookInStatement(stmt);
      if (hookName) {
        const { line } = sf.getLineAndCharacterOfPosition(stmt.getStart(sf));
        violations.push({
          file: fileRel,
          component: name,
          hook: hookName,
          line: line + 1,
        });
      }
    }
  }
  return violations;
}

function unwrapFunction(expr) {
  let curr = expr;
  while (curr && ts.isCallExpression(curr) && curr.arguments.length > 0) {
    curr = curr.arguments[0];
  }
  if (curr && (ts.isArrowFunction(curr) || ts.isFunctionExpression(curr))) {
    return curr;
  }
  return null;
}

export function findViolationsInSource(content, filePath = "anonymous.tsx", fileRel = filePath) {
  const sf = ts.createSourceFile(filePath, content, ts.ScriptTarget.Latest, true);
  const violations = [];

  function visit(node) {
    if (ts.isFunctionDeclaration(node)) {
      if (node.name && /^[A-Z]/.test(node.name.text)) {
        violations.push(...checkComponentBlock(node.name.text, node.body, sf, fileRel));
      } else if (node.modifiers?.some((m) => m.kind === ts.SyntaxKind.DefaultKeyword)) {
        const compName = node.name && /^[A-Z]/.test(node.name.text) ? node.name.text : "default";
        violations.push(...checkComponentBlock(compName, node.body, sf, fileRel));
      }
    } else if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && /^[A-Z]/.test(node.name.text)) {
      const fn = unwrapFunction(node.initializer);
      if (fn) {
        violations.push(...checkComponentBlock(node.name.text, fn.body, sf, fileRel));
      }
    } else if (ts.isExportAssignment(node)) {
      const fn = unwrapFunction(node.expression);
      if (fn) {
        const compName = fn.name && /^[A-Z]/.test(fn.name.text) ? fn.name.text : "default";
        violations.push(...checkComponentBlock(compName, fn.body, sf, fileRel));
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(sf);
  return violations;
}

export function scanTsxFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory() && !["node_modules", "dist", ".git"].includes(ent.name)) {
      scanTsxFiles(full, out);
    } else if (ent.isFile() && ent.name.endsWith(".tsx") && !ent.name.includes(".test.")) {
      out.push(full);
    }
  }
  return out;
}

export function checkHooksOrder(baseDir = defaultBaseDir, options = {}) {
  const targetDir = path.resolve(baseDir, "client/src");
  const files = scanTsxFiles(targetDir);
  const allViolations = [];

  for (const fullPath of files) {
    const rel = path.relative(baseDir, fullPath).replace(/\\/g, "/");
    const content = fs.readFileSync(fullPath, "utf8");
    allViolations.push(...findViolationsInSource(content, fullPath, rel));
  }

  const baselinePath = options.baseline ?? (fs.existsSync(defaultBaselinePath) ? defaultBaselinePath : null);
  let baseline = [];
  if (baselinePath && fs.existsSync(baselinePath)) {
    baseline = JSON.parse(fs.readFileSync(baselinePath, "utf8"));
  }

  const isBaselined = (v) =>
    baseline.some(
      (b) =>
        b.file.replace(/\\/g, "/") === v.file.replace(/\\/g, "/") &&
        b.component === v.component &&
        b.hook === v.hook
    );

  const newViolations = allViolations.filter((v) => !isBaselined(v));
  return {
    pass: newViolations.length === 0,
    allViolations,
    newViolations,
    baselineViolations: allViolations.filter(isBaselined),
  };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  let baselineArg = null;
  const idx = process.argv.indexOf("--baseline");
  if (idx !== -1 && process.argv[idx + 1]) {
    baselineArg = path.resolve(process.cwd(), process.argv[idx + 1]);
  }
  const result = checkHooksOrder(defaultBaseDir, { baseline: baselineArg });
  if (result.pass) {
    console.log(`✅ [check-hooks-order] PASS (총 위반: ${result.allViolations.length}건, 신규 위반: 0건)`);
    process.exit(0);
  } else {
    console.error(`❌ [check-hooks-order] FAIL: 신규 훅 순서 위반 ${result.newViolations.length}건 발견:`);
    for (const v of result.newViolations) {
      console.error(`  ${v.file}:${v.line} [${v.component}] ${v.hook} (조기 반환 뒤 최상위 훅 호출 금지)`);
    }
    process.exit(1);
  }
}
