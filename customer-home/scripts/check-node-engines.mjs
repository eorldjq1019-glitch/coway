import fs from "node:fs";
import path from "node:path";

export function minMajor(spec) {
  if (typeof spec !== "string") return null;
  const trimmed = spec.trim();
  if (!trimmed) return null;

  if (trimmed.includes("||")) {
    const parts = trimmed
      .split("||")
      .map((p) => minMajor(p))
      .filter((m) => m !== null);
    if (parts.length === 0) return null;
    return Math.min(...parts);
  }

  const normalized = trimmed.replace(/(>=|<=|>|<|=|~|\^)\s+/g, "$1");
  const tokens = normalized.split(/\s+/).filter(Boolean);
  const lowerBounds = [];

  for (let token of tokens) {
    token = token.trim();
    if (!token) continue;
    token = token.replace(/^(>=|<=|>|<|=|~|\^)?v(?=\d)/, "$1");

    if (/^<[=]?\d/.test(token)) {
      continue;
    }

    const gteMatch = token.match(/^>=(\d+)/);
    if (gteMatch) {
      lowerBounds.push(parseInt(gteMatch[1], 10));
      continue;
    }

    const gtMatch = token.match(/^>(\d+)/);
    if (gtMatch) {
      lowerBounds.push(parseInt(gtMatch[1], 10));
      continue;
    }

    const caretMatch = token.match(/^\^(\d+)/);
    if (caretMatch) {
      lowerBounds.push(parseInt(caretMatch[1], 10));
      continue;
    }

    const tildeMatch = token.match(/^~(\d+)/);
    if (tildeMatch) {
      lowerBounds.push(parseInt(tildeMatch[1], 10));
      continue;
    }

    const xMatch = token.match(/^=?(\d+)\.(?:x|X|\*)/);
    if (xMatch) {
      lowerBounds.push(parseInt(xMatch[1], 10));
      continue;
    }

    const exactMatch = token.match(/^=?(\d+)(?:\.\d+)*(?:-[0-9A-Za-z.-]+)?$/);
    if (exactMatch) {
      lowerBounds.push(parseInt(exactMatch[1], 10));
      continue;
    }
  }

  if (lowerBounds.length === 0) return null;
  return Math.max(...lowerBounds);
}

export function checkNodeEngines(appDir) {
  const gateName = "Node 엔진 호환 (check-node-engines)";
  const pkgPath = path.join(appDir, "package.json");
  if (!fs.existsSync(pkgPath)) {
    return {
      name: gateName,
      pass: false,
      error: `package.json 미발견: ${pkgPath}`,
    };
  }

  let pkg;
  try {
    pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
  } catch (err) {
    return {
      name: gateName,
      pass: false,
      error: `package.json 파싱 실패: ${err.message}`,
    };
  }

  const appNodeSpec = pkg.engines?.node;
  if (!appNodeSpec || typeof appNodeSpec !== "string") {
    return {
      name: gateName,
      pass: false,
      error: "engines.node 미지정 — Vercel 이 임의 Node 로 실행",
    };
  }

  const appMajor = minMajor(appNodeSpec);
  if (appMajor === null) {
    return {
      name: gateName,
      pass: false,
      error: `engines.node 해석 불가: ${appNodeSpec}`,
    };
  }

  const violations = [];
  const deps = pkg.dependencies || {};

  for (const depName of Object.keys(deps)) {
    const depPkgPath = path.join(appDir, "node_modules", ...depName.split("/"), "package.json");
    if (!fs.existsSync(depPkgPath)) {
      continue;
    }

    try {
      const depPkg = JSON.parse(fs.readFileSync(depPkgPath, "utf8"));
      const depNodeSpec = depPkg.engines?.node;
      if (!depNodeSpec || typeof depNodeSpec !== "string") {
        continue;
      }
      const depMajor = minMajor(depNodeSpec);
      if (depMajor !== null && depMajor > appMajor) {
        violations.push(`${depName}@${depPkg.version || "unknown"}(${depNodeSpec})`);
      }
    } catch {
      continue;
    }
  }

  if (violations.length > 0) {
    return {
      name: gateName,
      pass: false,
      error: `의존성이 요구하는 Node 최소 버전이 앱 설정보다 높음 (앱: ${appNodeSpec} [major ${appMajor}]):\n` +
        violations.map((v) => `  - ${v}`).join("\n"),
      violations,
    };
  }

  return {
    name: gateName,
    pass: true,
  };
}

export const checkNodeEnginesGate = checkNodeEngines;

const isCLI = process.argv[1] && (
  path.basename(process.argv[1]) === "check-node-engines.mjs" ||
  path.basename(process.argv[1]) === "check-node-engines"
);

if (isCLI) {
  const targetDir = process.argv[2] ? path.resolve(process.cwd(), process.argv[2]) : process.cwd();
  const res = checkNodeEngines(targetDir);
  if (res.pass) {
    console.log(`✅ [check-node-engines] PASS: ${res.name} (${targetDir})`);
    process.exit(0);
  } else {
    console.error(`❌ [check-node-engines] FAIL: ${res.name} (${targetDir})`);
    if (res.error) console.error(res.error);
    process.exit(1);
  }
}
