import ts from "typescript";

export function unwrapExpr(node) {
  let cur = node;
  while (cur && (ts.isParenthesizedExpression(cur) || ts.isAsExpression(cur) || ts.isNonNullExpression?.(cur))) {
    cur = cur.expression;
  }
  return cur;
}

export function getCallChainRoot(node) {
  let cur = unwrapExpr(node), isQuery = false, isMutation = false, hasUse = false;
  while (cur) {
    if (ts.isCallExpression(cur)) {
      const expr = unwrapExpr(cur.expression);
      if (ts.isPropertyAccessExpression(expr)) {
        if (expr.name.text === "query") isQuery = true;
        if (expr.name.text === "mutation") isMutation = true;
        if (expr.name.text === "use") hasUse = true;
        cur = unwrapExpr(expr.expression);
        continue;
      }
    } else if (ts.isPropertyAccessExpression(cur)) {
      if (cur.name.text === "query") isQuery = true;
      if (cur.name.text === "mutation") isMutation = true;
      if (cur.name.text === "use") hasUse = true;
      cur = unwrapExpr(cur.expression);
      continue;
    }
    break;
  }
  return { root: cur, isQuery, isMutation, hasUse };
}

export function findPublicProcedureProps(sf) {
  const aliases = new Set(["publicProcedure"]);
  sf.forEachChild(function checkAlias(node) {
    if (ts.isVariableStatement(node)) {
      for (const d of node.declarationList.declarations) {
        if (ts.isIdentifier(d.name) && d.initializer) {
          const init = unwrapExpr(d.initializer);
          if (ts.isIdentifier(init) && aliases.has(init.text)) aliases.add(d.name.text);
        }
      }
    }
  });

  const props = [];
  function visit(node) {
    if (ts.isPropertyAssignment(node)) {
      const name = ts.isIdentifier(node.name) || ts.isStringLiteral(node.name) ? node.name.text : null;
      if (name) {
        const { root, isQuery, isMutation } = getCallChainRoot(node.initializer);
        if (root && ts.isIdentifier(root) && aliases.has(root.text)) {
          const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
          props.push({ name, kind: isMutation ? "mutation" : isQuery ? "query" : "proc", node: node.initializer, line });
        }
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(sf);
  return props;
}

export function resolveExpressPaths(arg, constMap) {
  if (!arg) return { paths: [], unresolved: ["empty-path"] };
  const unwrapped = unwrapExpr(arg);
  if (ts.isStringLiteral(unwrapped) || ts.isNoSubstitutionTemplateLiteral(unwrapped)) return { paths: [unwrapped.text], unresolved: [] };
  if (ts.isArrayLiteralExpression(unwrapped)) {
    const paths = [], unresolved = [];
    for (const elem of unwrapped.elements) {
      const sub = resolveExpressPaths(elem, constMap);
      paths.push(...sub.paths);
      unresolved.push(...sub.unresolved);
    }
    return { paths, unresolved };
  }
  if (ts.isIdentifier(unwrapped) && constMap.has(unwrapped.text)) {
    return resolveExpressPaths(constMap.get(unwrapped.text), constMap);
  }
  if (ts.isBinaryExpression(unwrapped) && unwrapped.operatorToken.kind === ts.SyntaxKind.PlusToken) {
    const left = resolveExpressPaths(unwrapped.left, constMap), right = resolveExpressPaths(unwrapped.right, constMap);
    if (!left.paths.length || !right.paths.length) return { paths: [], unresolved: ["route-path"] };
    const paths = [];
    for (const l of left.paths) for (const r of right.paths) paths.push(l + r);
    return { paths, unresolved: [...left.unresolved, ...right.unresolved] };
  }
  if (ts.isTemplateExpression(unwrapped)) {
    let prefix = unwrapped.head.text;
    for (const span of unwrapped.templateSpans) {
      const expRes = resolveExpressPaths(span.expression, constMap);
      if (!expRes.paths.length) return { paths: [], unresolved: ["route-path"] };
      prefix = prefix + expRes.paths[0] + span.literal.text;
    }
    return { paths: [prefix], unresolved: [] };
  }
  return { paths: [], unresolved: ["route-path"] };
}

export function findExpressRoutesInFile(sf, relFile) {
  const routes = [], constMap = new Map();
  function collectConst(node) {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) {
      constMap.set(node.name.text, node.initializer);
    }
    ts.forEachChild(node, collectConst);
  }
  collectConst(sf);

  const handledLoops = new Set();

  function visit(node) {
    if (handledLoops.has(node)) return;
    if (ts.isForOfStatement(node) && ts.isVariableDeclarationList(node.initializer) && ts.isIdentifier(node.expression)) {
      const loopVar = node.initializer.declarations[0]?.name;
      const arr = constMap.get(node.expression.text);
      if (ts.isIdentifier(loopVar) && arr && ts.isArrayLiteralExpression(arr)) {
        handledLoops.add(node.statement);
        for (const elem of arr.elements) {
          const subConst = new Map(constMap);
          subConst.set(loopVar.text, elem);
          (function walkLoop(n) {
            checkCall(n, subConst);
            ts.forEachChild(n, walkLoop);
          })(node.statement);
        }
      }
    }
    checkCall(node, constMap);
    ts.forEachChild(node, visit);
  }

  function checkCall(node, cMap) {
    if (!ts.isCallExpression(node)) return;
    const expr = unwrapExpr(node.expression);
    if (!ts.isPropertyAccessExpression(expr)) return;
    const method = expr.name.text.toLowerCase();
    if (!["get", "post", "put", "patch", "delete"].includes(method)) return;
    const recv = unwrapExpr(expr.expression);
    const recvName = ts.isIdentifier(recv) ? recv.text : null;
    if (recvName !== "app" && recvName !== "router") return;
    const resolved = resolveExpressPaths(node.arguments[0], cMap);
    const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
    const handlers = [];
    for (const arg of node.arguments.slice(1)) {
      let u = unwrapExpr(arg);
      if (ts.isCallExpression(u) && ts.isIdentifier(u.expression) && u.expression.text === "wrap") {
        u = unwrapExpr(u.arguments[0]);
      }
      if (u) handlers.push(u);
    }
    for (const p of resolved.paths) {
      routes.push({ method: method.toUpperCase(), path: p, line, file: relFile, handlers, node, unresolved: resolved.unresolved });
    }
    if (!resolved.paths.length && resolved.unresolved.length) {
      routes.push({ method: method.toUpperCase(), path: "<unresolved>", line, file: relFile, handlers, node, unresolved: resolved.unresolved });
    }
  }

  visit(sf);
  return routes;
}
