import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");
const DEFAULT_BASELINE = path.join(__dirname, "css-classes.baseline.json");

// 스타일이 아니라 표식(상태/그룹/테마)으로 쓰이는 클래스 — PLAN.md 명시 목록
export const IGNORED_CLASSES = new Set(["group", "peer", "dark", "admin-dark", "sr-only"]);

export function extractClassesFromCss(cssText) {
  const clean = cssText.replace(/\/\*[\s\S]*?\*\//g, "");
  const set = new Set();
  const re = /(?<!\\)\.((?:[a-zA-Z0-9_-]|\\.)+)/g;
  let m;
  while ((m = re.exec(clean)) !== null) set.add(m[1].replace(/\\(.)/g, "$1"));
  return set;
}

export function extractClassesFromTsx(code, filePath) {
  const sf = ts.createSourceFile(filePath, code, ts.ScriptTarget.Latest, true);
  const items = [];

  function addToken(str, pos) {
    if (!str || typeof str !== "string") return;
    for (const t of str.trim().split(/\s+/).filter(Boolean)) {
      if (IGNORED_CLASSES.has(t) || t.startsWith("-") || t.endsWith("-")) continue;
      items.push({ line: sf.getLineAndCharacterOfPosition(pos).line + 1, className: t });
    }
  }

  function extractTmpl(tmpl) {
    if (tmpl.head?.text) {
      const parts = tmpl.head.text.split(/\s+/);
      if (!/\s$/.test(tmpl.head.text)) parts.pop();
      for (const p of parts) addToken(p, tmpl.head.getStart(sf));
    }
    for (const span of tmpl.templateSpans || []) {
      if (span.literal?.text) {
        const parts = span.literal.text.split(/\s+/);
        if (!/^\s/.test(span.literal.text)) parts.shift();
        if (!/\s$/.test(span.literal.text)) parts.pop();
        for (const p of parts) addToken(p, span.literal.getStart(sf));
      }
    }
  }

  function visit(node) {
    if (ts.isJsxAttribute(node) && node.name.text === "className" && node.initializer) {
      if (ts.isStringLiteral(node.initializer)) {
        addToken(node.initializer.text, node.initializer.getStart(sf));
      } else if (ts.isJsxExpression(node.initializer) && node.initializer.expression) {
        const expr = node.initializer.expression;
        if (ts.isStringLiteral(expr) || ts.isNoSubstitutionTemplateLiteral(expr)) addToken(expr.text, expr.getStart(sf));
        else if (ts.isTemplateExpression(expr)) extractTmpl(expr);
      }
    }
    if (ts.isCallExpression(node)) {
      const txt = node.expression.getText(sf);
      if (txt === "cn" || txt === "clsx" || txt.endsWith(".cn") || txt.endsWith(".clsx")) {
        for (const arg of node.arguments) {
          if (ts.isStringLiteral(arg) || ts.isNoSubstitutionTemplateLiteral(arg)) addToken(arg.text, arg.getStart(sf));
          else if (ts.isTemplateExpression(arg)) extractTmpl(arg);
        }
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(sf);
  return items;
}

function findCssFiles(baseDir) {
  const dirs = [path.join(baseDir, "dist", "public", "assets"), path.join(baseDir, "dist", "assets"), path.join(baseDir, "dist")];
  for (const d of dirs) {
    if (fs.existsSync(d)) {
      const files = fs.readdirSync(d).filter((f) => f.endsWith(".css")).map((f) => path.join(d, f));
      if (files.length > 0) return files;
    }
  }
  return [];
}

function findTsxFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const files = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) files.push(...findTsxFiles(full));
    else if (e.isFile() && e.name.endsWith(".tsx")) files.push(full);
  }
  return files;
}

export async function runCheckCssClasses(baseDir = rootDir, options = {}) {
  const cssFiles = options.cssFiles || findCssFiles(baseDir);
  if (cssFiles.length === 0) {
    return { name: "정의 안 된 CSS 클래스 게이트 (check-css-classes)", pass: false, error: "빌드 CSS 가 없습니다 (빌드 먼저: npm run build)" };
  }

  let totalCss = "";
  for (const f of cssFiles) totalCss += fs.readFileSync(f, "utf8") + "\n";
  const cssClassSet = extractClassesFromCss(totalCss);

  const srcDir = options.srcDir || (fs.existsSync(path.join(baseDir, "client", "src")) ? path.join(baseDir, "client", "src") : baseDir);
  const tsxFiles = options.tsxFiles || findTsxFiles(srcDir);

  const violations = [];
  for (const f of tsxFiles) {
    const rel = path.relative(baseDir, f).replace(/\\/g, "/");
    for (const c of extractClassesFromTsx(fs.readFileSync(f, "utf8"), f)) {
      if (!cssClassSet.has(c.className)) violations.push({ file: rel, line: c.line, className: c.className });
    }
  }

  const baselinePath = options.baselinePath || DEFAULT_BASELINE;
  const currentKeys = new Set(violations.map((v) => `${v.file}:${v.className}`));

  if (options.updateBaseline) {
    const sorted = Array.from(currentKeys).sort();
    fs.writeFileSync(baselinePath, JSON.stringify(sorted, null, 2) + "\n", "utf8");
    return { name: "정의 안 된 CSS 클래스 게이트 (check-css-classes)", pass: true, updated: sorted.length };
  }

  const baselineSet = new Set(fs.existsSync(baselinePath) ? JSON.parse(fs.readFileSync(baselinePath, "utf8")) : []);
  const newViolations = violations.filter((v) => !baselineSet.has(`${v.file}:${v.className}`));
  const reduced = [...baselineSet].filter((k) => !currentKeys.has(k));
  if (reduced.length > 0) console.log(`ℹ️ [check-css-classes] 기존 위반 ${reduced.length}개 줄었음(해결됨)`);

  if (newViolations.length > 0) {
    const list = newViolations.slice(0, 10).map((v) => `${v.file}:${v.line} (.${v.className})`).join("\n  ");
    const more = newViolations.length > 10 ? `\n  ... 외 ${newViolations.length - 10}건` : "";
    return {
      name: "정의 안 된 CSS 클래스 게이트 (check-css-classes)",
      pass: false,
      error: `정의 안 된 CSS 클래스 ${newViolations.length}건 발견:\n  ${list}${more}`,
      newViolations,
      violations,
    };
  }

  return { name: "정의 안 된 CSS 클래스 게이트 (check-css-classes)", pass: true, totalViolations: violations.length, baselineCount: baselineSet.size };
}

export const checkCssClassesGate = runCheckCssClasses;

if (process.argv[1] && process.argv[1].endsWith("check-css-classes.mjs")) {
  const update = process.argv.includes("--update-baseline");
  runCheckCssClasses(rootDir, { updateBaseline: update }).then((res) => {
    if (res.pass) {
      if (res.updated) console.log(`✅ [check-css-classes] 기준선 갱신 완료 (${res.updated}건)`);
      else console.log(`✅ [check-css-classes] PASS (위반 ${res.totalViolations}건 기준선 일치)`);
      process.exit(0);
    } else {
      console.error(`❌ [check-css-classes] FAIL:\n${res.error}`);
      process.exit(1);
    }
  }).catch((err) => {
    console.error("❌ [check-css-classes] Error:", err);
    process.exit(1);
  });
}
