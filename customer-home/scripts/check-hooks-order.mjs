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

export function getTopLevelHookInStatement(stmt) {
  if (ts.isVariableStatement(stmt)) {
    for (const decl of stmt.declarationList.declarations) {
      const h = getHookName(decl.initializer);
      if (h) return h;
    }
  } else if (ts.isExpressionStatement(stmt)) {
    return getHookName(stmt.expression);
  }
  return null;
}

export function hasReturn(stmt) {
  if (ts.isReturnStatement(stmt)) return true;
  if (ts.isIfStatement(stmt)) {
    const then = stmt.thenStatement;
    if (ts.isReturnStatement(then)) return true;
    if (ts.isBlock(then) && then.statements.some((s) => ts.isReturnStatement(s))) return true;
  }
  return false;
}

export function checkComponentBlock(name, body, sf, fileRel = "") {
  if (!body || !ts.isBlock(body) || !/^[A-Z]/.test(name)) return [];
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

export function findViolationsInSource(content, filePath = "anonymous.tsx", fileRel = filePath) {
  const sf = ts.createSourceFile(filePath, content, ts.ScriptTarget.Latest, true);
  const violations = [];

  function visit(node) {
    if (ts.isFunctionDeclaration(node) && node.name && /^[A-Z]/.test(node.name.text)) {
      violations.push(...checkComponentBlock(node.name.text, node.body, sf, fileRel));
    } else if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && /^[A-Z]/.test(node.name.text)) {
      let init = node.initializer;
      if (init && ts.isCallExpression(init) && init.arguments.length > 0) {
        const arg = init.arguments[0];
        if (ts.isArrowFunction(arg) || ts.isFunctionExpression(arg)) init = arg;
      }
      if (init && (ts.isArrowFunction(init) || ts.isFunctionExpression(init))) {
        violations.push(...checkComponentBlock(node.name.text, init.body, sf, fileRel));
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
