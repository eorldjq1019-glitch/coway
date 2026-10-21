import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import ts from "typescript";
import { ProjectCallGraph } from "./scan/callgraph.mjs";
import { findPublicProcedureProps, findExpressRoutesInFile, unwrapExpr } from "./scan/entrypoints.mjs";
import { buildRow, mergeCurated, compareRows } from "./scan/rows.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export async function scanPublicWrites(opts = {}) {
  const repoRoot = opts.repoRoot || path.resolve(__dirname, "../../..");
  const cHome = path.join(repoRoot, "customer-home");
  const pRecruit = path.join(repoRoot, "partners-recruiting");

  const roots = [];
  if (fs.existsSync(cHome)) roots.push({ app: "customer", dir: path.join(cHome, "server") });
  if (fs.existsSync(pRecruit)) roots.push({ app: "partners", dir: path.join(pRecruit, "server") });

  const graph = new ProjectCallGraph(roots);
  const rows = [];
  const seqMap = new Map();
  const contextReads = [];
  const commonMap = new Map();

  function addCommonWrite(app, entryName, trace) {
    if (!trace.writes || !trace.writes.length) return;
    for (const w of trace.writes) {
      const parts = w.split(":");
      const wTargetFile = parts[0];
      const fnName = path.basename(wTargetFile, path.extname(wTargetFile));
      const key = `${app}:${wTargetFile}#${fnName}`;
      if (!commonMap.has(key)) {
        commonMap.set(key, { app, file: wTargetFile, fn: fnName, trace: { writes: [w], chain: trace.chain, unresolved: trace.unresolved, viaBestEffort: trace.viaBestEffort }, entries: new Set([entryName]) });
      } else {
        const item = commonMap.get(key);
        if (!item.trace.writes.includes(w)) item.trace.writes.push(w);
        item.entries.add(entryName);
        if (trace.viaBestEffort) item.trace.viaBestEffort = true;
      }
    }
  }

  for (const [, fe] of graph.files) {
    if (fe.relPath.includes(".test.") || fe.relPath.includes(".spec.")) continue;

    // 1. tRPC public procedures
    const isRouter = fe.relPath.includes("/routers/") || fe.relPath.endsWith("/routers.ts") || fe.relPath.endsWith("/systemRouter.ts");
    if (isRouter) {
      const base = path.basename(fe.relPath, path.extname(fe.relPath));
      const routerName = base.replace(/Router$/, "");
      const props = findPublicProcedureProps(fe.sf);
      for (const p of props) {
        const trace = graph.traceWritesAndCalls(p.node, fe, 2);
        const shouldInclude = p.kind === "mutation" || (p.kind === "query" && trace.writes.length > 0) || (p.kind === "proc" && trace.writes.length > 0);
        if (shouldInclude) {
          rows.push(buildRow({ type: "trpc", app: fe.app, routerName, name: p.name, file: fe.relPath, line: p.line }, trace));
        }
      }
    }

    // 2. Express routes
    const expressRoutes = findExpressRoutesInFile(fe.sf, fe.relPath);
    for (const er of expressRoutes) {
      const key = `${fe.app}:${er.method} ${er.path}@${er.file}`;
      const seq = (seqMap.get(key) || 0) + 1;
      seqMap.set(key, seq);
      let combinedTrace = { writes: [], unresolved: er.unresolved || [], chain: [], viaBestEffort: false };
      for (const h of er.handlers) {
        const t = graph.traceWritesAndCalls(h, fe, 2);
        combinedTrace.writes.push(...t.writes);
        combinedTrace.unresolved.push(...t.unresolved);
        combinedTrace.chain.push(...t.chain);
        if (t.viaBestEffort) combinedTrace.viaBestEffort = true;
      }
      combinedTrace.writes = [...new Set(combinedTrace.writes)].sort();
      const isMutation = ["POST", "PUT", "PATCH", "DELETE"].includes(er.method);
      if (isMutation || combinedTrace.writes.length > 0) {
        rows.push(buildRow({ type: "express", app: fe.app, method: er.method, path: er.path, file: er.file, line: er.line, seq, unresolved: er.unresolved }, combinedTrace));
      }
    }

    // 3. Common paths (createContext, t.middleware, onError, app.use)
    function checkCommon(node) {
      if (ts.isFunctionDeclaration(node) && node.name?.text === "createContext") {
        contextReads.push(...graph.findContextReads(node, fe));
        addCommonWrite(fe.app, "createContext", graph.traceWritesAndCalls(node, fe, 2));
      }
      if (ts.isCallExpression(node)) {
        const expr = unwrapExpr(node.expression);
        if (ts.isPropertyAccessExpression(expr)) {
          if (expr.name.text === "middleware") {
            const h = node.arguments[0];
            if (h) addCommonWrite(fe.app, "t.middleware", graph.traceWritesAndCalls(h, fe, 2));
          } else if (expr.name.text === "use" && ts.isIdentifier(expr.expression) && expr.expression.text === "app") {
            for (const arg of node.arguments) {
              const u = unwrapExpr(arg);
              if (ts.isArrowFunction(u) || ts.isFunctionExpression(u) || ts.isIdentifier(u)) {
                addCommonWrite(fe.app, "app.use", graph.traceWritesAndCalls(u, fe, 2));
              }
            }
          }
        }
        if (ts.isIdentifier(expr) && expr.text === "createExpressMiddleware" && node.arguments[0] && ts.isObjectLiteralExpression(node.arguments[0])) {
          for (const prop of node.arguments[0].properties) {
            if (ts.isPropertyAssignment(prop) && ts.isIdentifier(prop.name) && prop.name.text === "onError") {
              addCommonWrite(fe.app, "onError", graph.traceWritesAndCalls(prop.initializer, fe, 2));
            }
          }
        }
      }
      ts.forEachChild(node, checkCommon);
    }
    checkCommon(fe.sf);
  }

  for (const [, item] of commonMap) {
    rows.push(buildRow({ type: "common", app: item.app, writeTargetFile: item.file, writeTargetFn: item.fn, file: item.file, line: 1, entries: [...item.entries] }, item.trace));
  }

  rows.sort((a, b) => a.id.localeCompare(b.id));
  contextReads.sort((a, b) => a.id.localeCompare(b.id));

  return { rows, contextReads };
}

// CLI 실행 지원
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename)) {
  const isWrite = process.argv.includes("--write");
  const isCheck = process.argv.includes("--check");
  const repoRoot = path.resolve(__dirname, "../../..");
  const outPath = path.join(repoRoot, "customer-home", "docs", "design", "dual-store", "public-writes.json");

  scanPublicWrites({ repoRoot }).then(({ rows, contextReads }) => {
    let oldJson = { meta: { specRows: 55, provisionalMax: 0, rowCount: 0, reviewedUnresolved: [], allowedDuplicates: [] }, rows: [], contextReads: [], pending: { bestEffort: [], contextReads: [] } };
    if (fs.existsSync(outPath)) {
      try { oldJson = JSON.parse(fs.readFileSync(outPath, "utf8")); } catch {}
    }

    const mergedRows = mergeCurated(rows, oldJson.rows || []);
    const provCount = mergedRows.filter((r) => r.provisional).length;
    const bestEffortPending = mergedRows.filter((r) => ["읽기 계속 + 쓰기 분리", "생략(흡수)", "생략(무음)"].includes(r.class) && !r.viaBestEffort).map((r) => r.id);
    const contextReadPending = contextReads.filter((r) => !r.wrappedBy).map((r) => r.id);

    const result = {
      meta: {
        specRows: 55,
        provisionalMax: Math.max(oldJson.meta?.provisionalMax ?? 0, provCount),
        rowCount: mergedRows.length,
        reviewedUnresolved: oldJson.meta?.reviewedUnresolved || [],
        allowedDuplicates: oldJson.meta?.allowedDuplicates || [],
      },
      rows: mergedRows,
      contextReads,
      pending: {
        bestEffort: bestEffortPending,
        contextReads: contextReadPending,
      },
    };

    if (isWrite) {
      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      fs.writeFileSync(outPath, JSON.stringify(result, null, 2) + "\n", "utf8");
      console.log(`✅ [WRITE] public-writes.json 갱신 완료 (총 ${mergedRows.length}행, provisional: ${provCount}개)`);
    } else if (isCheck) {
      const diffs = compareRows(mergedRows, oldJson.rows || []);
      if (diffs.length > 0) {
        console.error(`❌ [FAIL] public-writes 불일치 발견 (${diffs.length}건):\n  ` + diffs.join("\n  "));
        process.exit(1);
      }
      console.log(`✅ [PASS] public-writes 구조 일치 (총 ${mergedRows.length}행)`);
    }
  }).catch((err) => {
    console.error("스캐너 실행 중 에러:", err);
    process.exit(1);
  });
}
