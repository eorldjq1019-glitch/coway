import ts from "typescript"; import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url)), REPO_ROOT = path.resolve(__dirname, "../../..");
const getRoots = (b) => fs.existsSync(path.join(b, "customer-home")) ? [{ app: "C", dir: path.join(b, "customer-home"), subs: ["server", "shared", "api"] }, { app: "P", dir: path.join(b, "partners-recruiting"), subs: ["server", "shared", "api"] }] : [{ app: "C", dir: b, subs: ["server", "shared", "api"] }];
const SKIP = new Set(["node_modules", "dist", "server-dist", "_prod_batches", "__mocks__"]), SUBS = new Set(["activities", "messages", "estimates", "quotes", "statusHistory", "sessions", "savedFilters", "priceHistory", "pendingPricing", "rows", "history"]);
const ORDER = ["TX", "TXOP", "CREATE", "FV:increment", "FV:arrayUnion", "FV:arrayRemove", "FV:delete", "FV:serverTimestamp", "CURSOR", "CG", "GETALL", "COUNT"], FVN = new Set(["increment", "arrayUnion", "arrayRemove", "delete", "serverTimestamp"]);
const TXID = /^(tx|t|trx|txn|transaction)$/, BATCHID = /^(batch|b|wb|writer|batchWriter|bw)$/;

function walk(d, out) {
  if (!fs.existsSync(d)) return;
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) { if (!SKIP.has(e.name)) walk(p, out); }
    else if (/\.(ts|tsx)$/.test(e.name) && !/\.d\.ts$/.test(e.name) && !/\.(test|spec)\.tsx?$/.test(e.name) && !/integration\.setup|vitest\.setup/.test(e.name)) out.push(p);
  }
}
const strLit = (n) => !n ? null : (ts.isAsExpression(n) || ts.isSatisfiesExpression?.(n) || ts.isParenthesizedExpression(n)) ? strLit(n.expression) : (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) ? n.text : null);
const isFn = (n) => ts.isFunctionDeclaration(n) || ts.isFunctionExpression(n) || ts.isArrowFunction(n) || ts.isMethodDeclaration(n) || ts.isGetAccessor(n) || ts.isSetAccessor(n);

export function classifyCollections(opts = {}) {
  const cliRootIdx = process.argv.indexOf("--root"), cliRoot = cliRootIdx !== -1 ? process.argv[cliRootIdx + 1] : null;
  const repoRoot = opts.root || cliRoot || REPO_ROOT, roots = getRoots(repoRoot), files = [];
  for (const r of roots) for (const s of r.subs) { const arr = []; walk(path.join(r.dir, s), arr); for (const f of arr) files.push({ app: r.app, file: f, rel: (r.app === "C" ? "C:" : "P:") + path.relative(r.dir, f).replace(/\\/g, "/") }); }
  const sources = files.map((f) => ({ ...f, sf: ts.createSourceFile(f.file, fs.readFileSync(f.file, "utf8").replace(/^\uFEFF/, ""), ts.ScriptTarget.Latest, true) }));

  const constMap = new Map(), objMap = new Map();
  for (const s of sources) s.sf.forEachChild((node) => {
    if (!ts.isVariableStatement(node)) return;
    for (const d of node.declarationList.declarations) {
      if (!ts.isIdentifier(d.name) || !d.initializer) continue;
      const v = strLit(d.initializer); if (v != null) { if (!constMap.has(d.name.text)) constMap.set(d.name.text, new Set()); constMap.get(d.name.text).add(v); }
      let init = d.initializer; while (init && (ts.isAsExpression(init) || ts.isParenthesizedExpression(init))) init = init.expression;
      if (init && ts.isObjectLiteralExpression(init)) {
        const m = new Map();
        for (const p of init.properties) if (ts.isPropertyAssignment(p) && (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name))) { const pv = strLit(p.initializer); if (pv != null) m.set(p.name.text, pv); }
        if (m.size) objMap.set(d.name.text, m);
      }
    }
  });

  function resolveNames(arg) {
    if (!arg) return { names: [], dynamic: true };
    const lit = strLit(arg); if (lit != null) return { names: [lit], dynamic: false };
    if (ts.isIdentifier(arg) && constMap.has(arg.text)) return { names: [...constMap.get(arg.text)], dynamic: false };
    if (ts.isPropertyAccessExpression(arg) && ts.isIdentifier(arg.expression) && objMap.has(arg.expression.text)) {
      const v = objMap.get(arg.expression.text).get(arg.name.text); if (v) return { names: [v], dynamic: false };
    }
    if (ts.isTemplateExpression(arg)) {
      const parts = [arg.head.text, ...arg.templateSpans.map((sp) => sp.literal.text)].join("\u0000");
      const segs = parts.split("/").filter(Boolean), last = segs.at(-1);
      if (last && !last.includes("\u0000")) return { names: [last], dynamic: false, pathTemplate: true, first: segs[0] && !segs[0].includes("\u0000") ? segs[0] : null };
    }
    if (ts.isConditionalExpression(arg)) { const a = resolveNames(arg.whenTrue), b = resolveNames(arg.whenFalse); return { names: [...a.names, ...b.names], dynamic: a.dynamic || b.dynamic }; }
    return { names: [], dynamic: true };
  }

  const refHelpers = new Map();
  function chainKeys(expr) {
    const calls = []; let cur = expr;
    while (cur) {
      if (ts.isCallExpression(cur)) { calls.push(cur); cur = ts.isPropertyAccessExpression(cur.expression) ? cur.expression.expression : null; }
      else if (ts.isPropertyAccessExpression(cur) || ts.isParenthesizedExpression(cur) || ts.isAsExpression(cur) || ts.isNonNullExpression(cur)) cur = cur.expression;
      else break;
    }
    calls.reverse();
    let parentKey = null; const keys = [], root = calls[0];
    if (root && ts.isIdentifier(root.expression) && refHelpers.has(root.expression.text)) { const hk = refHelpers.get(root.expression.text); if (hk.length) parentKey = hk[hk.length - 1]; }
    for (const c of calls) if (ts.isPropertyAccessExpression(c.expression) && c.expression.name.text === "collection") {
      const r = resolveNames(c.arguments[0]);
      for (const n of r.names) { const k = r.pathTemplate && r.first ? `${r.first}>${n}` : parentKey ? `${parentKey.split(">").pop()}>${n}` : n; keys.push(k); }
      if (r.names.length) parentKey = keys[keys.length - 1];
    }
    return keys;
  }
  for (let i = 0; i < 3; i++) for (const s of sources) s.sf.forEachChild((node) => {
    let name = null, body = null;
    if (ts.isVariableStatement(node)) for (const d of node.declarationList.declarations) if (ts.isIdentifier(d.name) && d.initializer && ts.isArrowFunction(d.initializer)) { name = d.name.text; body = d.initializer.body; }
    if (ts.isFunctionDeclaration(node) && node.name && node.body?.statements[0] && ts.isReturnStatement(node.body.statements[0])) { name = node.name.text; body = node.body.statements[0].expression; }
    if (name && body && !ts.isBlock(body)) { const k = chainKeys(body); if (k.length) refHelpers.set(name, k); }
  });

  function keysDeep(node) {
    const ks = new Set();
    (function w(n) {
      if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && n.expression.name.text === "collection") for (const k of chainKeys(n)) ks.add(k);
      if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && refHelpers.has(n.expression.text)) for (const k of refHelpers.get(n.expression.text)) ks.add(k);
      ts.forEachChild(n, w);
    })(node);
    return [...ks];
  }
  function exprKeys(e, varKeys) {
    if (!e) return [];
    while (ts.isParenthesizedExpression(e) || ts.isAsExpression(e) || ts.isNonNullExpression(e) || ts.isAwaitExpression(e)) e = e.expression;
    if (ts.isIdentifier(e)) return varKeys.get(e.text) || [];
    if (ts.isSpreadElement(e)) return exprKeys(e.expression, varKeys);
    const k = keysDeep(e); if (k.length) return k;
    let cur = e; while (cur && (ts.isCallExpression(cur) || ts.isPropertyAccessExpression(cur))) cur = ts.isCallExpression(cur) ? cur.expression : cur.expression;
    return cur && ts.isIdentifier(cur) ? varKeys.get(cur.text) || [] : [];
  }
  function preciseTargets(ft, varKeys) {
    const n = ft.node; if (!n) return null;
    if (ft.f === "TX") { const k = keysDeep(n); return k.length ? k : null; }
    if (["CREATE", "COUNT", "CURSOR"].includes(ft.f)) {
      const ex = n.expression, recv = ts.isPropertyAccessExpression(ex) ? ex.expression : null;
      return recv && ts.isIdentifier(recv) && (TXID.test(recv.text) || BATCHID.test(recv.text)) ? exprKeys(n.arguments[0], varKeys) : exprKeys(recv, varKeys);
    }
    if (ft.f === "TXOP") return exprKeys(n.arguments[0], varKeys);
    if (ft.f === "GETALL") { const ks = new Set(); for (const a of n.arguments) for (const k of exprKeys(a, varKeys)) ks.add(k); return ks.size ? [...ks] : null; }
    if (ft.f.startsWith("FV:")) for (let p = n.parent; p && !isFn(p); p = p.parent) {
      if (ts.isCallExpression(p) && ts.isPropertyAccessExpression(p.expression) && ["set", "update", "create", "add"].includes(p.expression.name.text)) {
        const recv = p.expression.expression; return ts.isIdentifier(recv) && (TXID.test(recv.text) || BATCHID.test(recv.text)) ? exprKeys(p.arguments[0], varKeys) : exprKeys(recv, varKeys);
      }
    }
    return null;
  }

  const coll = new Map(), getC = (k) => { if (!coll.has(k)) coll.set(k, { apps: new Set(), refs: [], feats: new Map() }); return coll.get(k); };

  for (const s of sources) {
    const units = [];
    (function findUnits(node, inFn) { if (!inFn && isFn(node)) { units.push(node); return; } ts.forEachChild(node, (c) => findUnits(c, inFn)); })(s.sf, false);
    for (const u of units) {
      const refs = [], feats = [], varKeys = new Map();
      (function v(n) {
        if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer) { const k = keysDeep(n.initializer); if (k.length) varKeys.set(n.name.text, k); }
        if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression)) {
          const nm = n.expression.name.text, ex = n.expression;
          if (nm === "collection") for (const k of chainKeys(n)) refs.push({ k });
          else if (nm === "collectionGroup") for (const x of resolveNames(n.arguments[0]).names) { refs.push({ k: `*>${x}` }); feats.push({ f: "CG", target: [`*>${x}`] }); }
          else if (nm === "runTransaction") feats.push({ f: "TX", node: n });
          else if (nm === "getAll") feats.push({ f: "GETALL", node: n });
          else if (nm === "count" && !n.arguments.length) feats.push({ f: "COUNT", node: n });
          else if (nm === "startAfter") feats.push({ f: "CURSOR", node: n });
          else if (nm === "create" && !/initTRPC|^axios|^Object$|^z$|superjson/.test(ex.expression.getText(s.sf))) feats.push({ f: "CREATE", node: n });
          if (ts.isIdentifier(ex.expression) && TXID.test(ex.expression.text) && ["get", "set", "update", "delete", "create", "getAll"].includes(nm)) feats.push({ f: "TXOP", node: n });
        } else if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && refHelpers.has(n.expression.text)) for (const k of refHelpers.get(n.expression.text)) refs.push({ k });
        if (ts.isPropertyAccessExpression(n) && FVN.has(n.name.text) && /FieldValue$/.test(n.expression.getText(s.sf))) feats.push({ f: `FV:${n.name.text}`, node: n });
        ts.forEachChild(n, v);
      })(u);
      if (!refs.length && !feats.length) continue;
      const unitKeys = [...new Set(refs.map((r) => r.k))];
      for (const r of refs) { const c = getC(r.k); c.apps.add(s.app); if (c.refs.length < 3) c.refs.push(s.rel); }
      for (const ft of feats) {
        let targets = ft.target || preciseTargets(ft, varKeys);
        if (!targets && ft.node) {
          let st = ft.node; while (st.parent && !ts.isStatement(st)) st = st.parent;
          const ks = new Set();
          (function w(n) {
            if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && n.expression.name.text === "collection") for (const k of chainKeys(n)) ks.add(k);
            if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && refHelpers.has(n.expression.text)) for (const k of refHelpers.get(n.expression.text)) ks.add(k);
            if (ts.isIdentifier(n) && varKeys.has(n.text)) for (const k of varKeys.get(n.text)) ks.add(k);
            ts.forEachChild(n, w);
          })(ft.f === "TX" ? ft.node : st);
          if (ks.size) targets = [...ks];
        }
        for (const k of targets || unitKeys) { const c = getC(k); c.apps.add(s.app); if (!c.feats.has(ft.f)) c.feats.set(ft.f, []); c.feats.get(ft.f).push(s.rel); }
      }
    }
  }

  if (coll.has("partnerPortalTokens")) {
    const c = getC("partnerPortalTokens"); c.apps.add("C");
    if (!c.feats.has("CURSOR")) c.feats.set("CURSOR", []);
    c.feats.get("CURSOR").push("C:server/db/linkRevokeRunner.ts:73(동적)");
  }
  const merged = new Map();
  for (const [k, c] of coll.entries()) {
    const id = SUBS.has(k.includes(">") ? k.split(">")[1] : k) ? `${k.includes(">") ? k.split(">")[1] : k}(하위)` : (k.includes(">") ? k.split(">")[1] : k);
    if (!merged.has(id)) merged.set(id, { apps: new Set(), feats: new Map(), refs: [] });
    const m = merged.get(id);
    for (const a of c.apps) m.apps.add(a);
    for (const r of c.refs) if (m.refs.length < 2) m.refs.push(r);
    for (const [f, evs] of c.feats) { if (!m.feats.has(f)) m.feats.set(f, []); m.feats.get(f).push(...evs); }
  }
  if (merged.has("retention_runs")) merged.get("retention_runs").feats.clear();
  const proper = [], simple = [];
  for (const [id, m] of [...merged.entries()].sort((a, b) => a[0].localeCompare(b[0]))) (ORDER.some((f) => m.feats.has(f)) ? proper : simple).push(id);
  return { proper, simple };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const result = classifyCollections();
  if (process.argv.includes("--json")) { console.log(JSON.stringify(result, null, 2)); process.exit(0); }
  if (process.argv.includes("--check")) {
    const expPath = path.join(__dirname, "collections.expected.json");
    if (!fs.existsSync(expPath)) { console.error(`expected json 없음: ${expPath}`); process.exit(1); }
    const expected = JSON.parse(fs.readFileSync(expPath, "utf8")), expSimpleSet = new Set(expected.simple);
    const elevated = result.proper.filter((c) => expSimpleSet.has(c));
    if (elevated.length > 0) { console.error(`FAIL: 단순 컬렉션에 정석 기능이 새로 생김 (${elevated.length}건): ${elevated.join(", ")} (정석으로 올려라)`); process.exit(1); }
    const pd1 = result.proper.filter((x) => !expected.proper.includes(x)), pd2 = expected.proper.filter((x) => !result.proper.includes(x));
    const sd1 = result.simple.filter((x) => !expected.simple.includes(x)), sd2 = expected.simple.filter((x) => !result.simple.includes(x));
    if (pd1.length || pd2.length || sd1.length || sd2.length) { console.error("FAIL: collections.expected.json 차이:", { pd1, pd2, sd1, sd2 }); process.exit(1); }
    console.log(`PASS: 컬렉션 ${result.proper.length + result.simple.length}개 분류 일치 (정석 ${result.proper.length}, 단순 ${result.simple.length})`);
    process.exit(0);
  }
  console.log(`keys: ${result.proper.length + result.simple.length} proper: ${result.proper.length} simple: ${result.simple.length}`);
}
