export const LOGIN_MARKERS = [
  "관리자 로그인",
  "관리자 공간으로 들어가기",
  "RENTAL OPERATIONS",
];

export function classifyPageState({ hasShell, bodyText } = {}) {
  if (hasShell) {
    return "admin";
  }
  const text = typeof bodyText === "string" ? bodyText : "";
  if (LOGIN_MARKERS.some((marker) => text.includes(marker))) {
    return "login";
  }
  return "unknown";
}

export async function getPageState(page) {
  try {
    const { hasShell, bodyText } = await page.evaluate(() => {
      const hasShell = Boolean(document.querySelector(".admin-shell"));
      const bodyText = document.body ? document.body.innerText || "" : "";
      return { hasShell, bodyText };
    });
    return classifyPageState({ hasShell, bodyText });
  } catch {
    return "unknown";
  }
}

export async function ensureAdminSession({
  page,
  base,
  login,
  targetUrl,
  routePath,
  theme,
  viewport,
}) {
  let state = await getPageState(page);
  if (state === "login") {
    if (typeof login === "function") {
      try {
        await login(page, base);
        await page.goto(targetUrl, { waitUntil: "domcontentloaded", timeout: 20000 });
        await page.waitForTimeout(1800);
        state = await getPageState(page);
      } catch {
        // If login or navigation fails, state stays login or unknown
      }
    }
    if (state === "login") {
      return {
        ok: false,
        sessionLost: true,
        violation: {
          kind: "session_lost",
          route: routePath,
          theme,
          viewport,
        },
      };
    }
  }
  return { ok: true, state };
}

export function summarizeUxSweep(results) {
  let total = 0;
  let contrast = 0;
  let clip = 0;
  let overlap = 0;
  let consoleErrors = 0;
  let timeOnly = 0;
  let english = 0;
  let navFail = 0;
  let sessionLost = 0;
  const items = [];
  const measuredKeys = [];

  for (const [key, v] of Object.entries(results || {})) {
    total++;
    measuredKeys.push(key);
    if (v.kind === "session_lost" || v.sessionLost) {
      sessionLost++;
      items.push({
        key,
        kind: "session_lost",
        route: v.route,
        theme: v.theme,
        viewport: v.viewport,
        contrast: 0,
        low: [],
        clip: [],
        overlap: [],
        timeOnly: [],
        english: [],
        consoleErrors: [],
      });
      continue;
    }
    if (v.error) {
      navFail++;
      items.push({
        key,
        error: v.error,
        contrast: 0,
        low: [],
        clip: [],
        overlap: [],
        timeOnly: [],
        english: [],
        consoleErrors: [],
      });
      continue;
    }

    const c = Math.max(v.contrast || 0, 0);
    const low = v.low || [];
    const cl = v.clip || [];
    const ov = v.overlap || [];
    const to = v.timeOnly || [];
    const en = v.eng || v.english || [];
    const ce = v.consoleErrors || [];

    contrast += c;
    clip += cl.length;
    overlap += ov.length;
    consoleErrors += ce.length;
    timeOnly += to.length;
    english += en.length;

    const hasIssue = c > 0 || cl.length > 0 || ov.length > 0 || ce.length > 0 || to.length > 0 || en.length > 0;
    if (hasIssue) {
      items.push({
        key,
        contrast: c,
        low,
        clip: cl,
        overlap: ov,
        timeOnly: to,
        english: en,
        consoleErrors: ce,
      });
    }
  }

  return {
    total,
    contrast,
    clip,
    overlap,
    consoleErrors,
    timeOnly,
    english,
    navFail,
    sessionLost,
    items,
    measuredKeys,
  };
}
