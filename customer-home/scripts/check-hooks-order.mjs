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
  return ts.isFunctionDeclaration(node) || ts.isFunctionExpression(node) || ts.isArrowFunction(node) ||
    ts.isMethodDeclaration(node) || ts.isGetAccessor(node) || ts.isSetAccessor(node);
}

function normalizeExpr(s) {
  return s.replace(/\s+/g, "").replace(/^\(+/, "").replace(/\)+$/, "").replace(/\?\./g, ".");
}

export function getTopLevelHookInStatement(stmt) {
  let hook = null;
  function walk(node) {
    if (hook || (node !== stmt && isFunctionBoundary(node))) return;
    const h = getHookName(node);
    if (h) { hook = h; return; }
    ts.forEachChild(node, walk);
  }
  walk(stmt);
  return hook;
}

export function hasReturn(stmt) {
  let found = false;
  function walk(node) {
    if (found || (node !== stmt && isFunctionBoundary(node))) return;
    if (ts.isReturnStatement(node)) { found = true; return; }
    ts.forEachChild(node, walk);
  }
  walk(stmt);
  return found;
}

const isTargetName = (name) => typeof name === "string" && (/^(?:[A-Z]|use[A-Z])/.test(name) || name === "default");

export function checkComponentBlock(name, body, sf, fileRel = "") {
  if (!body || !ts.isBlock(body) || !isTargetName(name)) return [];
  const violations = [];
  let sawReturn = false;

  function walk(node, inCond, guarded = []) {
    if (!node || isFunctionBoundary(node)) return;

    const hook = getHookName(node);
    if (hook) {
      const { line } = sf.getLineAndCharacterOfPosition(node.getStart(sf));
      let effectiveCond = inCond;
      if (effectiveCond && ts.isCallExpression(node) && guarded.length > 0) {
        const callee = normalizeExpr(node.expression.getText(sf));
        if (guarded.some((g) => callee === g || callee.startsWith(g + "."))) {
          effectiveCond = false;
        }
      }
      if (effectiveCond) {
        violations.push({ file: fileRel, component: name, hook, line: line + 1, kind: "conditional" });
        return;
      }
      if (sawReturn) {
        violations.push({ file: fileRel, component: name, hook, line: line + 1, kind: "after-return" });
        return;
      }
    }

    if (ts.isIfStatement(node)) {
      walk(node.expression, inCond, guarded);
      walk(node.thenStatement, true, []);
      if (node.elseStatement) walk(node.elseStatement, true, []);
      return;
    }
    if (ts.isSwitchStatement(node)) {
      walk(node.expression, inCond, guarded);
      walk(node.caseBlock, true, []);
      return;
    }
    if (ts.isTryStatement(node)) {
      walk(node.tryBlock, true, []);
      if (node.catchClause) walk(node.catchClause, true, []);
      if (node.finallyBlock) walk(node.finallyBlock, true, []);
      return;
    }
    if (ts.isForStatement(node) || ts.isForInStatement(node) || ts.isForOfStatement(node) || ts.isWhileStatement(node) || ts.isDoStatement(node)) {
      ts.forEachChild(node, (child) => walk(child, true, []));
      return;
    }
    if (ts.isConditionalExpression(node)) {
      walk(node.condition, inCond, guarded);
      const condStr = normalizeExpr(node.condition.getText(sf));
      walk(node.whenTrue, true, inCond ? [] : [condStr, ...guarded]);
      walk(node.whenFalse, true, []);
      return;
    }
    if (ts.isBinaryExpression(node)) {
      const op = node.operatorToken.kind;
      if (op === ts.SyntaxKind.AmpersandAmpersandToken) {
        walk(node.left, inCond, guarded);
        const leftStr = normalizeExpr(node.left.getText(sf));
        walk(node.right, true, inCond ? [] : [leftStr, ...guarded]);
        return;
      }
      if (op === ts.SyntaxKind.BarBarToken || op === ts.SyntaxKind.QuestionQuestionToken) {
        walk(node.left, inCond, guarded);
        walk(node.right, true, []);
        return;
      }
    }
    ts.forEachChild(node, (child) => walk(child, inCond, guarded));
  }

  for (const stmt of body.statements) {
    walk(stmt, false, []);
    if (!sawReturn && hasReturn(stmt)) sawReturn = true;
  }
  return violations;
}

function unwrapFunction(expr) {
  let curr = expr;
  while (curr && ts.isCallExpression(curr) && curr.arguments.length > 0) curr = curr.arguments[0];
  return curr && (ts.isArrowFunction(curr) || ts.isFunctionExpression(curr)) ? curr : null;
}

export function findViolationsInSource(content, filePath = "anonymous.tsx", fileRel = filePath) {
  const sf = ts.createSourceFile(filePath, content, ts.ScriptTarget.Latest, true);
  const violations = [];
  function visit(node) {
    if (ts.isFunctionDeclaration(node)) {
      const compName = node.name && isTargetName(node.name.text) ? node.name.text : node.modifiers?.some((m) => m.kind === ts.SyntaxKind.DefaultKeyword) ? "default" : null;
      if (compName) violations.push(...checkComponentBlock(compName, node.body, sf, fileRel));
    } else if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && isTargetName(node.name.text)) {
      const fn = unwrapFunction(node.initializer);
      if (fn) violations.push(...checkComponentBlock(node.name.text, fn.body, sf, fileRel));
    } else if (ts.isExportAssignment(node)) {
      const fn = unwrapFunction(node.expression);
      if (fn) violations.push(...checkComponentBlock(fn.name && isTargetName(fn.name.text) ? fn.name.text : "default", fn.body, sf, fileRel));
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
    if (ent.isDirectory() && !["node_modules", "dist", ".git"].includes(ent.name)) scanTsxFiles(full, out);
    else if (ent.isFile() && (ent.name.endsWith(".tsx") || ent.name.endsWith(".ts")) && !ent.name.includes(".test.") && !ent.name.endsWith(".d.ts")) out.push(full);
  }
  return out;
}

export function checkHooksOrder(baseDir = defaultBaseDir, options = {}) {
  const files = scanTsxFiles(path.resolve(baseDir, "client/src"));
  const allViolations = [];
  for (const fullPath of files) {
    const rel = path.relative(baseDir, fullPath).replace(/\\/g, "/");
    allViolations.push(...findViolationsInSource(fs.readFileSync(fullPath, "utf8"), fullPath, rel));
  }
  const baselinePath = options.baseline ?? (fs.existsSync(defaultBaselinePath) ? defaultBaselinePath : null);
  const baseline = baselinePath && fs.existsSync(baselinePath) ? JSON.parse(fs.readFileSync(baselinePath, "utf8")) : [];
  const isBaselined = (v) => baseline.some((b) => b.file.replace(/\\/g, "/") === v.file.replace(/\\/g, "/") && b.component === v.component && b.hook === v.hook);
  const newViolations = allViolations.filter((v) => !isBaselined(v));
  return { pass: newViolations.length === 0, allViolations, newViolations, baselineViolations: allViolations.filter(isBaselined) };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const idx = process.argv.indexOf("--baseline");
  const baselineArg = idx !== -1 && process.argv[idx + 1] ? path.resolve(process.cwd(), process.argv[idx + 1]) : null;
  const result = checkHooksOrder(defaultBaseDir, { baseline: baselineArg });
  if (result.pass) {
    console.log(`✅ [check-hooks-order] PASS (총 위반: ${result.allViolations.length}건, 신규 위반: 0건)`);
    process.exit(0);
  }
  console.error(`❌ [check-hooks-order] FAIL: 신규 훅 순서 위반 ${result.newViolations.length}건 발견:`);
  for (const v of result.newViolations) {
    console.error(`  ${v.file}:${v.line} [${v.component}] ${v.hook} (${v.kind === "conditional" ? "조건부 훅 호출 금지" : "조기 반환 뒤 최상위 훅 호출 금지"})`);
  }
  process.exit(1);
}
