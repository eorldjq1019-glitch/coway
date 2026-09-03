import fs from "fs";
import path from "path";

export async function checkLineLimit(baseDir) {
  const baselinePath = path.join(baseDir, "scripts/harness/line-limit-baseline.json");
  if (!fs.existsSync(baselinePath)) {
    return {
      name: "200줄 단일 책임 원칙 준수(래칫)",
      pass: false,
      error: "scripts/harness/line-limit-baseline.json 파일이 존재하지 않습니다."
    };
  }

  let baselineData;
  try {
    baselineData = JSON.parse(fs.readFileSync(baselinePath, "utf8"));
  } catch (err) {
    return {
      name: "200줄 단일 책임 원칙 준수(래칫)",
      pass: false,
      error: "baseline 파싱 오류: " + (err instanceof Error ? err.message : String(err))
    };
  }

  const baselineMap = new Map();
  if (Array.isArray(baselineData.files)) {
    for (const f of baselineData.files) {
      if (f.path && typeof f.lines === "number") {
        baselineMap.set(f.path.replace(/\\/g, "/"), f.lines);
      }
    }
  }

  const targets = ["client/src", "server", "shared", "api"];
  const scannedFiles = [];

  function scanDir(dir) {
    if (!fs.existsSync(dir)) return;
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const ent of entries) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) {
        if (!["node_modules", "dist", ".git", ".next"].includes(ent.name)) {
          scanDir(full);
        }
      } else if (ent.isFile()) {
        const rel = path.relative(baseDir, full).split(path.sep).join("/");
        const isClient = rel.startsWith("client/src/");
        const isTargetExt = isClient ? (rel.endsWith(".ts") || rel.endsWith(".tsx")) : rel.endsWith(".ts");
        const isTest = rel.endsWith(".test.ts") || rel.endsWith(".test.tsx") || rel.endsWith(".spec.ts") || rel.endsWith(".spec.tsx");
        if (isTargetExt && !isTest) {
          scannedFiles.push({ full, rel });
        }
      }
    }
  }

  for (const t of targets) {
    scanDir(path.join(baseDir, t));
  }

  const violations = [];
  const decreased = [];

  for (const item of scannedFiles) {
    const rawContent = fs.readFileSync(item.full, "utf8");
    const lines = rawContent.replace(/\r?\n$/, "").split("\n").length;
    const isOver = lines > 200;
    const baseLines = baselineMap.get(item.rel);

    if (isOver && baseLines === undefined) {
      violations.push({ file: item.rel, reason: "신규 200줄 초과 (" + lines + "줄, baseline에 없음)" });
    } else if (baseLines !== undefined) {
      if (lines > baseLines) {
        violations.push({ file: item.rel, reason: "기존 200줄 초과 파일 줄 수 증가 (" + baseLines + "줄 -> " + lines + "줄)" });
      } else if (lines < baseLines) {
        decreased.push({ file: item.rel, lines, baseLines });
      }
    }
  }

  if (decreased.length > 0) {
    console.log("  ℹ️  줄었으면 baseline을 수동으로 낮추세요: " + decreased.map((d) => d.file + " (" + d.baseLines + " -> " + d.lines + ")").join(", "));
  }

  if (violations.length === 0) {
    return { name: "200줄 단일 책임 원칙 준수(래칫)", pass: true };
  }

  return {
    name: "200줄 단일 책임 원칙 준수(래칫)",
    pass: false,
    error: violations.map((v) => v.file + ": " + v.reason).join("; ")
  };
}
