import fs from "node:fs";
import path from "node:path";
import { resolveColor, calculateContrastRatio, getRequiredRatio } from "./colorUtils.mjs";

export function extractProperty(body, propName) {
  const regex = new RegExp(`(?:^|[,{\\s])${propName}\\s*:\\s*(?:["'\`]?([^,"'\`{}]+)["'\`]?|([^,{}]+))`);
  const match = body.match(regex);
  if (!match) return null;
  const val = (match[1] || match[2] || "").trim();
  return val.replace(/["'\`]/g, "").trim();
}

export function parseInlineStyles(tsxContent) {
  const styles = [];
  const regex = /style=\{\{([\s\S]*?)\}\}/g;
  let match;

  while ((match = regex.exec(tsxContent)) !== null) {
    const body = match[1];
    const index = match.index;
    const lineNumber = tsxContent.slice(0, index).split("\n").length;

    const color = extractProperty(body, "color");
    const bg = extractProperty(body, "background") || extractProperty(body, "backgroundColor");
    const fontSize = extractProperty(body, "fontSize");
    const fontWeight = extractProperty(body, "fontWeight");

    styles.push({
      line: lineNumber,
      color,
      background: bg,
      fontSize,
      fontWeight,
      raw: body.trim(),
    });
  }
  return styles;
}

export function evaluateTsxContent(tsxContent, filePath, themes) {
  const styles = parseInlineStyles(tsxContent);
  const violationsMap = new Map();
  const skipped = [];

  for (const item of styles) {
    const { line, color, background, fontSize, fontWeight } = item;

    // Plan: If only one is present, skipped
    if ((color && !background) || (!color && background)) {
      skipped.push({
        file: filePath,
        line,
        reason: color ? "only color specified in inline style" : "only background specified in inline style",
      });
      continue;
    }

    if (!color && !background) continue;

    const reqRatio = getRequiredRatio(fontSize, fontWeight);

    for (const theme of ["light", "dark", "green"].filter((t) => themes && themes[t])) {
      const tVars = themes[theme] || {};
      const fgRes = resolveColor(color, tVars);
      const bgRes = resolveColor(background, tVars);

      if (fgRes.reason) {
        skipped.push({ file: filePath, line, theme, reason: `inline fg ${fgRes.reason}` });
        continue;
      }
      if (bgRes.reason) {
        skipped.push({ file: filePath, line, theme, reason: `inline bg ${bgRes.reason}` });
        continue;
      }

      const ratio = calculateContrastRatio(fgRes.hex, bgRes.hex);
      if (ratio !== null && ratio < reqRatio) {
        const id = `${filePath}::${theme}::${fgRes.hex}-on-${bgRes.hex}`;
        const existing = violationsMap.get(id);
        if (existing) {
          if (!existing.lines.includes(line)) {
            existing.lines.push(line);
          }
        } else {
          violationsMap.set(id, {
            id,
            file: filePath,
            line,
            lines: [line],
            theme,
            fg: fgRes.hex,
            bg: bgRes.hex,
            ratio: Number(ratio.toFixed(2)),
            requiredRatio: reqRatio,
            rawFg: color,
            rawBg: background,
          });
        }
      }
    }
  }

  return { violations: Array.from(violationsMap.values()), skipped, totalStyles: styles.length };
}

export function scanTsxFiles(baseDir, themes, filePaths) {
  const allViolations = [];
  const allSkipped = [];
  let totalStylesCount = 0;

  for (const fp of filePaths) {
    const fullPath = path.isAbsolute(fp) ? fp : path.join(baseDir, fp);
    if (!fs.existsSync(fullPath)) continue;
    const content = fs.readFileSync(fullPath, "utf-8");
    const rel = path.relative(baseDir, fullPath).replace(/\\/g, "/");
    const { violations, skipped, totalStyles } = evaluateTsxContent(content, rel, themes);
    allViolations.push(...violations);
    allSkipped.push(...skipped);
    totalStylesCount += totalStyles;
  }

  return { violations: allViolations, skipped: allSkipped, totalStyles: totalStylesCount };
}
