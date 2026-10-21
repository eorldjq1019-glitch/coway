import ts from "typescript";
import fs from "fs";
import path from "path";
import { inspectWritesInNode, isEnclosedInWithReadDeadline } from "./writes.mjs";

export class ProjectCallGraph {
  constructor(roots) {
    this.roots = roots;
    this.files = new Map();
    this.loadAll();
  }

  loadAll() {
    for (const r of this.roots) {
      if (fs.existsSync(r.dir)) this.walk(path.resolve(r.dir), r.app, path.resolve(r.dir));
    }
  }

  walk(dir, app, baseDir) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.resolve(dir, e.name);
      if (e.isDirectory()) {
        if (!["node_modules", "dist", "server-dist", "_prod_batches", "coverage"].includes(e.name)) this.walk(p, app, baseDir);
      } else if (/\.(ts|js|mjs)$/.test(e.name) && !/\.(test|spec)\./.test(e.name)) {
        const code = fs.readFileSync(p, "utf8").replace(/^\uFEFF/, "");
        const sf = ts.createSourceFile(p, code, ts.ScriptTarget.Latest, true);
        const relPath = path.relative(path.resolve(baseDir, ".."), p).replace(/\\/g, "/");
        this.files.set(path.normalize(p), { sf, relPath, app, code, abs: p });
      }
    }
  }

  resolveFile(fromAbs, importPath) {
    const dir = path.dirname(fromAbs), res = path.resolve(dir, importPath), stripped = res.replace(/\.(js|mjs|ts|tsx)$/, "");
    const cands = [res, stripped + ".ts", stripped + ".tsx", stripped + ".js", stripped + ".mjs", path.join(stripped, "index.ts"), path.join(stripped, "index.js")];
    for (const c of cands) {
      const norm = path.normalize(c);
      if (this.files.has(norm)) return this.files.get(norm);
    }
    return null;
  }

  findFunctionInFile(fileEntry, fnName, visitedFiles = new Set()) {
    if (!fileEntry || visitedFiles.has(fileEntry.abs)) return null;
    const currentVisited = new Set(visitedFiles).add(fileEntry.abs);
    let target = null;
    fileEntry.sf.forEachChild((node) => {
      if (target) return;
      if (ts.isFunctionDeclaration(node) && node.name?.text === fnName) target = { node, fileEntry };
      if (ts.isClassDeclaration(node)) {
        for (const m of node.members) if (m.name && ts.isIdentifier(m.name) && m.name.text === fnName) target = { node: m, fileEntry };
      }
      if (ts.isVariableStatement(node)) {
        for (const d of node.declarationList.declarations) if (ts.isIdentifier(d.name) && d.name.text === fnName && d.initializer) target = { node: d.initializer, fileEntry };
      }
      if (ts.isExportDeclaration(node)) {
        if (node.exportClause && ts.isNamedExports(node.exportClause)) {
          for (const el of node.exportClause.elements) {
            if ((el.name.text === fnName || el.propertyName?.text === fnName) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
              const sub = this.resolveFile(fileEntry.abs, node.moduleSpecifier.text);
              if (sub) target = this.findFunctionInFile(sub, el.propertyName?.text || el.name.text, currentVisited);
            }
          }
        } else if (!node.exportClause && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
          const sub = this.resolveFile(fileEntry.abs, node.moduleSpecifier.text);
          if (sub) target = this.findFunctionInFile(sub, fnName, currentVisited) || target;
        }
      }
    });
    return target;
  }

  resolveImportedSymbol(fileEntry, symbolName) {
    if (!fileEntry) return null;
    let resolved = null;
    fileEntry.sf.forEachChild((node) => {
      if (resolved || !ts.isImportDeclaration(node) || !node.moduleSpecifier || !ts.isStringLiteral(node.moduleSpecifier)) return;
      const targetFile = this.resolveFile(fileEntry.abs, node.moduleSpecifier.text);
      if (!targetFile) return;
      const clause = node.importClause;
      if (!clause) return;
      if (clause.name && clause.name.text === symbolName) resolved = this.findFunctionInFile(targetFile, "default");
      if (clause.namedBindings) {
        if (ts.isNamespaceImport(clause.namedBindings) && clause.namedBindings.name.text === symbolName) resolved = { isNamespace: true, fileEntry: targetFile };
        else if (ts.isNamedImports(clause.namedBindings)) {
          for (const el of clause.namedBindings.elements) {
            if (el.name.text === symbolName) {
              const orig = el.propertyName ? el.propertyName.text : el.name.text;
              resolved = this.findFunctionInFile(targetFile, orig) || { fileEntry: targetFile };
            }
          }
        }
      }
    });
    return resolved;
  }

  traceWritesAndCalls(startNode, startFileEntry, maxDepth = 2) {
    const writes = new Set(), unresolved = new Set(), chain = [], visited = new Set();
    let viaBestEffort = false, rootNode = startNode, rootFileEntry = startFileEntry;
    if (ts.isIdentifier(startNode)) {
      const res = this.findFunctionInFile(startFileEntry, startNode.text) || this.resolveImportedSymbol(startFileEntry, startNode.text);
      if (res?.node) { rootNode = res.node; rootFileEntry = res.fileEntry || startFileEntry; }
    }

    const trace = (node, fileEntry, depth, currentChain) => {
      const inspect = inspectWritesInNode(node, fileEntry.sf, fileEntry.relPath);
      for (const w of inspect.writes) writes.add(w);
      if (inspect.viaBestEffort) viaBestEffort = true;
      if (depth >= maxDepth) return;

      const checkCalls = (n) => {
        if (ts.isCallExpression(n)) {
          if (n.expression.kind === ts.SyntaxKind.ImportKeyword) { unresolved.add("dynamic-import"); return; }
          let expr = n.expression;
          while (ts.isParenthesizedExpression(expr) || ts.isAsExpression(expr)) expr = expr.expression;
          let target = null;
          if (ts.isIdentifier(expr)) target = this.findFunctionInFile(fileEntry, expr.text) || this.resolveImportedSymbol(fileEntry, expr.text);
          else if (ts.isPropertyAccessExpression(expr) && ts.isIdentifier(expr.expression)) {
            const imp = this.resolveImportedSymbol(fileEntry, expr.expression.text);
            if (imp) { const tFile = imp.isNamespace ? imp.fileEntry : imp.fileEntry || imp; if (tFile) target = this.findFunctionInFile(tFile, expr.name.text); }
          }
          if (target && target.node) {
            const key = `${target.fileEntry.relPath}:${n.getStart()}`;
            if (!visited.has(key)) {
              visited.add(key);
              currentChain.push(ts.isIdentifier(expr) ? expr.text : expr.name?.text || "fn");
              trace(target.node, target.fileEntry, depth + 1, currentChain);
            }
          }
        }
        ts.forEachChild(n, checkCalls);
      };
      checkCalls(node);
    };

    trace(rootNode, rootFileEntry, 0, chain);
    return { writes: [...writes].sort(), unresolved: [...unresolved], chain, viaBestEffort };
  }

  findContextReads(contextNode, fileEntry, maxDepth = 2) {
    const reads = [], visited = new Set();
    const walk = (node, fEntry, depth) => {
      const checkNode = (n) => {
        if (ts.isCallExpression(n)) {
          let expr = n.expression;
          while (ts.isParenthesizedExpression(expr) || ts.isAsExpression(expr)) expr = expr.expression;
          const fnName = ts.isIdentifier(expr) ? expr.text : ts.isPropertyAccessExpression(expr) ? expr.name.text : null;
          if (fnName === "getUserByOpenId" || fnName === "isSessionValid") {
            const line = fEntry.sf.getLineAndCharacterOfPosition(n.getStart(fEntry.sf)).line + 1;
            const wrapped = isEnclosedInWithReadDeadline(n);
            reads.push({ id: `read:${fEntry.app}:${fEntry.relPath}:${line}#${fnName}`, file: fEntry.relPath, line, fn: fnName, wrappedBy: wrapped ? "withReadDeadline" : null });
          }
          if (depth < maxDepth) {
            let target = null;
            if (ts.isIdentifier(expr)) target = this.findFunctionInFile(fEntry, expr.text) || this.resolveImportedSymbol(fEntry, expr.text);
            else if (ts.isPropertyAccessExpression(expr) && ts.isIdentifier(expr.expression)) {
              const imp = this.resolveImportedSymbol(fEntry, expr.expression.text);
              if (imp) { const tFile = imp.isNamespace ? imp.fileEntry : imp.fileEntry || imp; if (tFile) target = this.findFunctionInFile(tFile, expr.name.text); }
            }
            if (target && target.node) {
              const key = `${target.fileEntry.relPath}:${n.getStart()}`;
              if (!visited.has(key)) { visited.add(key); walk(target.node, target.fileEntry, depth + 1); }
            }
          }
        }
        ts.forEachChild(n, checkNode);
      };
      checkNode(node);
    };
    walk(contextNode, fileEntry, 0);
    return reads;
  }
}
