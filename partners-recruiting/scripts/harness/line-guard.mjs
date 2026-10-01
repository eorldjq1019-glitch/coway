import fs from "fs";
import path from "path";

export function checkLineGuard(baseDir) {
  const bp = path.join(baseDir, "scripts/harness/line-limit-baseline.json");
  if (!fs.existsSync(bp)) {
    return { pass: false, error: "line-limit-baseline.json 없음" };
  }

  let baseline;
  try {
    baseline = JSON.parse(fs.readFileSync(bp, "utf8"));
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { pass: false, error: `baseline 파싱 오류: ${msg}` };
  }

  const maxAllowed = baseline.maxOver200Files ?? baseline.count ?? 0;
  const baselineMap = new Map();
  if (Array.isArray(baseline.files)) {
    for (const f of baseline.files) {
      if (typeof f?.path === "string" && typeof f?.lines === "number") {
        baselineMap.set(f.path.replace(/\\/g, "/"), f.lines);
      }
    }
  }

  const overFiles = [];
  function scan(dir) {
    if (!fs.existsSync(dir)) return;
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory() && !["node_modules", "dist", ".git"].includes(ent.name)) {
        scan(full);
      } else if (ent.isFile() && (ent.name.endsWith(".ts") || ent.name.endsWith(".tsx"))) {
        const lines = fs.readFileSync(full, "utf8").replace(/\r?\n$/, "").split("\n").length;
        if (lines > 200) {
          overFiles.push({
            rel: path.relative(baseDir, full).replace(/\\/g, "/"),
            lines
          });
        }
      }
    }
  }

  ["client/src", "server"].forEach((d) => scan(path.join(baseDir, d)));

  const violations = [];
  for (const f of overFiles) {
    const recorded = baselineMap.get(f.rel);
    if (recorded === undefined) {
      violations.push(`신규 200줄 초과: ${f.rel} (${f.lines}줄)`);
    } else if (f.lines > recorded) {
      violations.push(`기존 초과 파일이 더 커짐: ${f.rel} (${recorded}줄 → ${f.lines}줄)`);
    }
  }

  if (overFiles.length > maxAllowed) {
    violations.push(`200줄 초과 파일 개수(${overFiles.length}개)가 baseline(${maxAllowed}개)을 초과했습니다`);
  }

  if (violations.length > 0) {
    return { pass: false, error: violations.join(" / ") };
  }

  let detail = `200줄 초과 파일 ${overFiles.length}개 / baseline ${maxAllowed}개 이하 준수`;
  const overSet = new Set(overFiles.map((f) => f.rel));
  const shrinkable = [];
  for (const [bpPath] of baselineMap) {
    if (!overSet.has(bpPath)) {
      shrinkable.push(bpPath);
    }
  }
  if (shrinkable.length > 0) {
    detail += ` (baseline 하향 가능: ${shrinkable.join(", ")})`;
  }

  return { pass: true, detail };
}
