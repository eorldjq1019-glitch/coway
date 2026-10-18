import fs from "node:fs";
import path from "node:path";
import { resolveColor, calculateContrastRatio, getRequiredRatio } from "./colorUtils.mjs";

export function parseCssRules(cssContent) {
  const clean = cssContent.replace(/\/\*[\s\S]*?\*\//g, "");
  const rules = [];
  const ruleRegex = /([^{}]+)\{([^{}]+)\}/g;
  let match;
  while ((match = ruleRegex.exec(clean)) !== null) {
    const rawSel = match[1].trim();
    if (!rawSel || rawSel.startsWith("@keyframes") || rawSel.startsWith("@media") || rawSel.startsWith("@import")) {
      continue;
    }
    const body = match[2];
    const colorM = body.match(/(?:^|;)\s*color\s*:\s*([^;!]+)/);
    const bgM = body.match(/(?:^|;)\s*(?:background-color|background)\s*:\s*([^;!]+)/);
    const fsM = body.match(/(?:^|;)\s*font-size\s*:\s*([^;!]+)/);
    const fwM = body.match(/(?:^|;)\s*font-weight\s*:\s*([^;!]+)/);

    rules.push({
      selector: rawSel.replace(/\s+/g, " "),
      color: colorM ? colorM[1].trim() : null,
      background: bgM ? bgM[1].trim() : null,
      fontSize: fsM ? fsM[1].trim() : null,
      fontWeight: fwM ? fwM[1].trim() : null,
    });
  }
  return rules;
}

function isNonTextSelector(selector) {
  return /::(before|after)\b/i.test(selector) ||
    /(-dot|-bar|-progress|-slider|-thumb|-divider|-separator|-knob|-spinner|-indicator|-switch-btn)\b/i.test(selector) ||
    /\.status-(on_duty|break|meeting|off_duty)\b/i.test(selector);
}

function findAncestorBackground(selector, rules) {
  const parts = selector.split(/\s+/);
  if (parts.length <= 1) return null;
  for (let i = parts.length - 1; i >= 1; i--) {
    const candidateSel = parts.slice(0, i).join(" ");
    for (const r of rules) {
      if (r.selector === candidateSel && r.background) return r.background;
    }
  }
  return null;
}

export function evaluateCssContent(cssContent, filePath, themes) {
  const rules = parseCssRules(cssContent);
  const violations = [];
  const skipped = [];

  const darkOverrideMap = new Map();
  for (const r of rules) {
    if (r.selector.includes(".admin-shell-dark")) {
      const baseSel = r.selector.replace(/\.admin-shell-dark\s*/g, "").replace(/\.admin-shell\.admin-shell-dark\s*/g, "").trim();
      darkOverrideMap.set(baseSel, r);
    }
  }

  for (const rule of rules) {
    if (isNonTextSelector(rule.selector)) {
      skipped.push({ file: filePath, selector: rule.selector, reason: "non-text element (icon/dot/bar)" });
      continue;
    }
    if (!rule.color && !rule.background) continue;

    let targetThemes = ["light", "dark", "green"];
    if (rule.selector.includes(".admin-shell-green")) targetThemes = ["green"];
    else if (rule.selector.includes(".admin-shell-dark")) targetThemes = ["dark", "green"];
    targetThemes = targetThemes.filter((t) => themes && themes[t]);

    for (const theme of targetThemes) {
      let activeRule = rule;
      if (theme !== "light" && darkOverrideMap.has(rule.selector)) {
        const ovr = darkOverrideMap.get(rule.selector);
        activeRule = {
          selector: rule.selector,
          color: ovr.color || rule.color,
          background: ovr.background || rule.background,
          fontSize: ovr.fontSize || rule.fontSize,
          fontWeight: ovr.fontWeight || rule.fontWeight,
        };
      }

      const reqRatio = getRequiredRatio(activeRule.fontSize, activeRule.fontWeight);
      const tVars = themes[theme] || {};
      let rawFg = activeRule.color;
      let rawBg = activeRule.background;

      if (!rawBg) {
        rawBg = findAncestorBackground(activeRule.selector, rules);
      }

      if (activeRule.selector.includes("sidebar") || activeRule.selector.includes("admin-shell-logo") || filePath.includes("AdminNavAccordion") || filePath.includes("adminNavGroups")) {
        if (!rawBg) rawBg = "#071f18";
      }

      if (!rawFg && rawBg) {
        rawFg = "var(--admin-text-main)";
      }

      const fgRes = resolveColor(rawFg, tVars);
      if (fgRes.reason) {
        skipped.push({ file: filePath, selector: activeRule.selector, theme, reason: `fg ${fgRes.reason}` });
        continue;
      }

      let bgCandidates = [];
      if (rawBg) {
        const bgRes = resolveColor(rawBg, tVars);
        if (bgRes.reason) {
          skipped.push({ file: filePath, selector: activeRule.selector, theme, reason: `bg ${bgRes.reason}` });
          continue;
        }
        bgCandidates.push(bgRes.hex);
      } else {
        const cardRes = resolveColor("var(--admin-card)", tVars);
        const bgRes = resolveColor("var(--admin-bg)", tVars);
        if (cardRes.hex) bgCandidates.push(cardRes.hex);
        if (bgRes.hex && bgRes.hex !== cardRes.hex) bgCandidates.push(bgRes.hex);
      }

      for (const bgHex of bgCandidates) {
        const ratio = calculateContrastRatio(fgRes.hex, bgHex);
        if (ratio !== null && ratio < reqRatio) {
          violations.push({
            id: `${filePath}::${activeRule.selector}::${theme}::${fgRes.hex}-on-${bgHex}`,
            file: filePath,
            selector: activeRule.selector,
            theme,
            fg: fgRes.hex,
            bg: bgHex,
            ratio: Number(ratio.toFixed(2)),
            requiredRatio: reqRatio,
            rawFg,
            rawBg: rawBg || "fallback(--admin-card/--admin-bg)",
          });
        }
      }
    }
  }

  return { violations, skipped, totalRules: rules.length };
}

export function scanCssFiles(baseDir, themes, filePaths) {
  const allViolations = [];
  const allSkipped = [];
  let totalRulesCount = 0;

  for (const fp of filePaths) {
    const fullPath = path.isAbsolute(fp) ? fp : path.join(baseDir, fp);
    if (!fs.existsSync(fullPath)) continue;
    const content = fs.readFileSync(fullPath, "utf-8");
    const rel = path.relative(baseDir, fullPath).replace(/\\/g, "/");
    const { violations, skipped, totalRules } = evaluateCssContent(content, rel, themes);
    allViolations.push(...violations);
    allSkipped.push(...skipped);
    totalRulesCount += totalRules;
  }

  return { violations: allViolations, skipped: allSkipped, totalRules: totalRulesCount };
}
