import ts from "typescript";

const TXID = /^(tx|t|trx|txn|transaction)$/;
const BATCHID = /^(batch|b|wb|writer|batchWriter|bw)$/;
const NON_FS_RECEIVERS = new Set(["map", "set", "cache", "sessionStorage", "headers", "res", "req", "url", "searchParams", "params", "list"]);

export function isFirestoreReceiver(node) {
  if (!node) return false;
  if (ts.isIdentifier(node)) {
    if (TXID.test(node.text) || BATCHID.test(node.text)) return true;
    if (NON_FS_RECEIVERS.has(node.text)) return false;
    return /^(docRef|ref|collection|col|writer|db|firestore)$/i.test(node.text);
  }
  if (ts.isCallExpression(node)) {
    const expr = node.expression;
    if (ts.isPropertyAccessExpression(expr)) {
      const nm = expr.name.text;
      if (["doc", "collection", "collectionGroup", "batch", "runTransaction"].includes(nm)) return true;
      return isFirestoreReceiver(expr.expression);
    }
  }
  if (ts.isPropertyAccessExpression(node)) {
    return isFirestoreReceiver(node.expression);
  }
  return false;
}

export function isEnclosedInBestEffort(node) {
  let cur = node;
  while (cur) {
    if (ts.isCallExpression(cur)) {
      let callExpr = cur.expression;
      while (ts.isParenthesizedExpression(callExpr) || ts.isAsExpression(callExpr)) callExpr = callExpr.expression;
      if (ts.isIdentifier(callExpr) && callExpr.text === "bestEffortWrite") return true;
      if (ts.isPropertyAccessExpression(callExpr) && callExpr.name.text === "bestEffortWrite") return true;
    }
    cur = cur.parent;
  }
  return false;
}

export function isEnclosedInWithReadDeadline(node) {
  let cur = node;
  while (cur) {
    if (ts.isCallExpression(cur)) {
      let callExpr = cur.expression;
      while (ts.isParenthesizedExpression(callExpr) || ts.isAsExpression(callExpr)) callExpr = callExpr.expression;
      if (ts.isIdentifier(callExpr) && callExpr.text === "withReadDeadline") return true;
      if (ts.isPropertyAccessExpression(callExpr) && callExpr.name.text === "withReadDeadline") return true;
    }
    cur = cur.parent;
  }
  return false;
}

export function inspectWritesInNode(node, sf, relPath) {
  const writes = [];
  let viaBestEffort = false;

  function visit(n) {
    if (ts.isCallExpression(n)) {
      let expr = n.expression;
      while (ts.isParenthesizedExpression(expr) || ts.isAsExpression(expr)) expr = expr.expression;
      if (ts.isPropertyAccessExpression(expr)) {
        const method = expr.name.text;
        const recv = expr.expression;
        if (["set", "update", "create", "delete", "add"].includes(method)) {
          if (isFirestoreReceiver(recv)) {
            const line = sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1;
            writes.push(`${relPath}:${line}:${method}`);
            if (isEnclosedInBestEffort(n)) viaBestEffort = true;
          }
        } else if (["runTransaction", "batch"].includes(method) && isFirestoreReceiver(recv)) {
          const line = sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1;
          writes.push(`${relPath}:${line}:${method}`);
          if (isEnclosedInBestEffort(n)) viaBestEffort = true;
        }
      }
    }
    ts.forEachChild(n, visit);
  }

  visit(node);
  return { writes, viaBestEffort };
}
